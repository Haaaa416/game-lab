// SSO：別的系統（例如實驗室管理系統）登入後，發一張 60 秒內有效、只能用一次的簽名通行證（JWT HS256），這裡驗證後直接登入。
// 沒有設定 SSO_SECRET 時整個功能關閉。串接方式見 docs/sso.md。
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { must } from '../public/js/rules/util.js';

const AUD = 'moyu-lab', MAX_TTL = 300, SKEW = 30;
const b64 = (x) => Buffer.from(x).toString('base64url'), mac = (key, t) => createHmac('sha256', key).update(t).digest();
const same = (a, b) => a.length === b.length && timingSafeEqual(a, b);
const obj = (t) => { try { const o = JSON.parse(Buffer.from(t, 'base64url').toString()); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } };
const now = () => Math.floor(Date.now() / 1e3);
export const uidOf = (sub) => createHash('sha256').update(`moyu:${sub}`).digest('hex').slice(0, 24);
/** 產生通行證（測試用；正式的由你的系統產生，格式一樣） */
export function sign(secret, claims, ttl = 60) { const t = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify({ aud: AUD, jti: randomUUID(), exp: now() + ttl, ...claims }))}`; return `${t}.${mac(secret, t).toString('base64url')}`; }

export function config(env = process.env) {
  const secret = env.SSO_SECRET || '';
  if (!secret) return null;
  if (secret.length < 32) throw new Error('SSO_SECRET 太短，至少要 32 個字。可以用這行產生：node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  const web = (k) => { const v = env[k] || ''; if (v && !/^https?:\/\/[^\s"'<>;,]+$/.test(v)) throw new Error(`${k} 要是 http:// 或 https:// 開頭的網址`); return v; };
  return { secret, login: web('SSO_LOGIN_URL'), frame: web('SSO_FRAME_ORIGIN') && new URL(env.SSO_FRAME_ORIGIN).origin, issuer: env.SSO_ISSUER || '', required: env.SSO_REQUIRED === 'true', hours: Math.min(720, Math.max(1, +env.SSO_HOURS || 12)), title: (env.SSO_NAME || '原本的系統').slice(0, 30) };
}

export function sso(cfg, dataDir) {
  const key = mac(cfg.secret, 'moyu session'), used = new Map(), busy = new Map(), dir = join(dataDir, 'users');
  /** 驗證通行證，回傳 { sub, name } */
  function verify(token) {
    for (const [k, e] of used) if (e < now() - SKEW) used.delete(k);
    const p = String(token || '').split('.'), bad = '登入連結不正確，請回系統重新點一次';
    must(p.length === 3 && token.length < 4096 && obj(p[0])?.alg === 'HS256' && same(mac(cfg.secret, `${p[0]}.${p[1]}`), Buffer.from(p[2], 'base64url')), bad);
    const c = obj(p[1]);
    must(c && (Array.isArray(c.aud) ? c.aud.includes(AUD) : c.aud === AUD) && (!cfg.issuer || c.iss === cfg.issuer), bad);
    const sub = typeof c.sub === 'number' ? String(c.sub) : c.sub;
    must(typeof sub === 'string' && sub && sub.length <= 200 && typeof c.jti === 'string' && c.jti && c.jti.length <= 200, bad);
    must(Number.isFinite(c.exp) && c.exp <= now() + MAX_TTL + SKEW, bad);
    must(c.exp > now() - SKEW && !used.has(c.jti), '登入連結過期或用過了，請回系統重新點一次');
    used.set(c.jti, c.exp);
    return { sub, name: String(c.name || '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim() };
  }
  const cookies = (req, uid, name) => {
    // 掛在別的網站的 iframe 裡時，瀏覽器只收 SameSite=None + Secure 的 cookie
    const https = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https', attr = (cfg.frame && https ? '; SameSite=None' : '; SameSite=Lax') + (https ? '; Secure' : '');
    if (!uid) return [`moyu_sso=; Max-Age=0; HttpOnly${attr}`, `moyu_uid=; Max-Age=0${attr}`];
    const t = b64(JSON.stringify({ u: uid, n: [...name].slice(0, 12).join(''), e: now() + cfg.hours * 3600 }));
    // 不寫 Path：放在子路徑（例如 /game/sso）時，cookie 才會剛好限在那個子路徑
    return [`moyu_sso=${t}.${mac(key, t).toString('base64url')}; Max-Age=${cfg.hours * 3600}; HttpOnly${attr}`, `moyu_uid=${uid}; Max-Age=15552000${attr}`];
  };
  function user(req) {
    const m = /(?:^|;\s*)moyu_sso=([\w-]+)\.([\w-]+)/.exec(req.headers.cookie || '');
    if (!m || !same(mac(key, m[1]), Buffer.from(m[2], 'base64url'))) return null;
    const s = obj(m[1]); return s && s.e > now() ? { id: s.u, name: s.n } : null;
  }
  const path = (id) => join(dir, `${id}.json`);
  const read = async (id) => { let t; try { t = await readFile(path(id), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { rev: 0, save: null }; throw e; } return JSON.parse(t); };
  /** 同一個人的寫入排隊；版本對不上就不寫，回傳現在的版本 */
  function write(id, base, save) {
    const run = async () => { const old = await read(id); if (old.rev !== base) return { conflict: true, ...old }; await mkdir(dir, { recursive: true }); const tmp = `${path(id)}.tmp`; await writeFile(tmp, JSON.stringify({ rev: base + 1, at: new Date().toISOString(), save })); await rename(tmp, path(id)); return { rev: base + 1 }; };
    const p = (busy.get(id) || Promise.resolve()).then(run, run); busy.set(id, p); p.catch(() => {}).finally(() => { if (busy.get(id) === p) busy.delete(id); }); return p;
  }
  async function api(req, sub, body) {
    const u = user(req);
    if (sub === '') return [200, { sso: true, required: cfg.required, login: cfg.login, title: cfg.title, user: u }];
    must(sub === '/save', '沒有這個位址');
    if (!u) return [401, { error: '登入過期了' }];
    if (req.method === 'GET') { const r = await read(u.id); return [200, { rev: r.rev, save: r.save }]; }
    // 自訂標頭：別的網站沒辦法替使用者送出這個請求
    must(req.method === 'PUT' && req.headers['x-moyu'] === '1', '不支援的操作');
    const b = await body();
    if (b.user !== u.id) return [401, { error: '已經換成另一個帳號了' }];
    must(b.save?.app === AUD && Number.isInteger(b.base) && b.base >= 0, '這不是摸魚研究所的存檔');
    const r = await write(u.id, b.base, b.save); return r.conflict ? [409, { error: '帳號裡有比較新的進度', rev: r.rev, save: r.save }] : [200, r];
  }
  return { cfg, verify, user, api, enter: (req, token) => { const c = verify(token); return cookies(req, uidOf(c.sub), c.name); }, leave: (req) => cookies(req) };
}
