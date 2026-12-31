// 摸魚研究所伺服器：靜態檔案 + 連線房間（SSE 推送、POST 動作）+ 雲端存檔碼。沒有任何外部相依套件。
import http from 'node:http';
import { readFile, writeFile, mkdir, readdir, rename } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { Rooms } from './rooms.js';
import { feedback } from './feedback.js';
import { mailConfig } from './mail.js';
import { config as ssoConfig, sso } from './sso.js';
import { RuleError, must } from '../public/js/rules/util.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const headers = (frame) => ({
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'" + (frame ? ` ${frame}` : ''),
});
const MAX_SAVES = 5000;

async function body(req, limit) {
  let size = 0;
  const parts = [];
  for await (const c of req) { size += c.length; must(size <= limit, '內容太大了'); parts.push(c); }
  try { return JSON.parse(Buffer.concat(parts).toString() || '{}'); } catch { throw new RuleError('格式錯誤'); }
}
/** 每個 IP 的簡單節流 */
function limiter(perMin) {
  const hits = new Map();
  setInterval(() => hits.clear(), 60e3).unref();
  return (ip) => { const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); must(n <= perMin, '太快了，休息一下'); };
}

export function createServer({ dataDir = process.env.DATA_DIR || './data', rooms = new Rooms(), mail, ssoCfg = ssoConfig() } = {}) {
  const auth = ssoCfg && sso(ssoCfg, dataDir), HEADERS = headers(ssoCfg?.frame);
  const limitMove = limiter(3000), limitNew = limiter(30), limitTalk = limiter(5), receive = feedback({ dataDir, ...mail });
  const saves = join(dataDir, 'saves');
  const json = (res, code, o) => { res.writeHead(code, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };

  async function api(req, res, url) {
    const ip = req.socket.remoteAddress, path = url.pathname.slice(5), post = req.method === 'POST';
    if (path === 'health') return json(res, 200, { ok: true, rooms: rooms.map.size });
    if (path === 'me' || path.startsWith('me/')) { if (!auth) return json(res, 200, { sso: false }); limitMove(ip); const [code, o] = await auth.api(req, path.slice(2), () => body(req, 1.1e6)); return json(res, code, o); }
    if (auth?.cfg.required && !auth.user(req)) return json(res, 401, { error: `請先從${auth.cfg.title}登入` });
    if (path === 'rooms' && post) { limitNew(ip); const b = await body(req, 60e3); return json(res, 200, rooms.create(b.game, b.player)); }
    let m = path.match(/^rooms\/([A-Za-z0-9]{4})\/(\w+)$/);
    if (m) {
      const [, code, op] = m;
      if (op === 'events' && !post) {
        const send = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
        const token = url.searchParams.get('token');
        rooms.who(code, token);
        res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
        const off = rooms.connect(code, token, send);
        const ping = setInterval(() => res.write(': ping\n\n'), 20e3);
        res.on('close', () => { clearInterval(ping); off(); });
        return;
      }
      must(post, '不支援的操作');
      (op === 'join' ? limitNew : limitMove)(ip);
      const b = await body(req, 60e3);
      if (op === 'join') return json(res, 200, rooms.join(code, b.player));
      if (op === 'start') rooms.start(code, b.token);
      else if (op === 'move') rooms.move(code, b.token, b.move);
      else if (op === 'emote') rooms.emote(code, b.token, b.i);
      else if (op === 'ping') rooms.who(code, b.token);
      else if (op === 'leave') rooms.leave(code, b.token);
      else throw new RuleError('不支援的操作');
      return json(res, 200, { ok: true });
    }
    if (path === 'feedback' && post) { limitTalk(ip); await receive(await body(req, 20e3)); return json(res, 200, { ok: true }); }
    if (path === 'saves' && post) {
      limitNew(ip);
      const b = await body(req, 1e6);
      must(b && b.app === 'moyu-lab', '這不是摸魚研究所的存檔');
      await mkdir(saves, { recursive: true });
      must((await readdir(saves)).length < MAX_SAVES, '伺服器存檔已滿');
      const code = Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');
      await writeFile(join(saves, code + '.tmp'), JSON.stringify(b));
      await rename(join(saves, code + '.tmp'), join(saves, code + '.json'));
      return json(res, 200, { code });
    }
    m = path.match(/^saves\/([a-z0-9]{12})$/);
    if (m) {
      limitNew(ip);
      const t = await readFile(join(saves, m[1] + '.json'), 'utf8').catch(() => null);
      return t ? json(res, 200, JSON.parse(t)) : json(res, 404, { error: '找不到這個存檔碼' });
    }
    return json(res, 404, { error: '沒有這個位址' });
  }

  const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const page = (res, code, msg) => { res.writeHead(code, { ...HEADERS, 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' }); res.end(`<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>摸魚研究所</title><body style="font:18px/1.7 sans-serif;max-width:32em;margin:15vh auto;padding:0 20px"><h1>還沒登入</h1><p>${esc(msg)}</p>${auth.cfg.login ? `<p><a href="${esc(auth.cfg.login)}">從${esc(auth.cfg.title)}登入</a></p>` : ''}</body></html>`); };
  const go = (res, to, cookie) => { res.writeHead(303, { ...HEADERS, Location: to, 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) }); res.end(); };
  /** SSO 相關的網址；處理掉了就回傳 true */
  function gate(req, res, url) {
    if (url.pathname === '/sso' && req.method === 'GET') { try { limitNew(req.socket.remoteAddress); go(res, './?sso=ok', auth.enter(req, url.searchParams.get('token') || '')); } catch (e) { if (!(e instanceof RuleError)) throw e; page(res, 403, e.message); } return true; }
    if (url.pathname === '/logout' && req.method === 'POST' && req.headers['x-moyu'] === '1') { res.writeHead(200, { ...HEADERS, 'Set-Cookie': auth.leave(req) }); res.end('{}'); return true; }
    if (!auth.cfg.required || !['/', '/index.html'].includes(url.pathname) || auth.user(req)) return false;
    // 剛登入完卻沒有帶 cookie 回來，代表被瀏覽器擋掉了；這時不能再轉回去，不然會一直繞圈
    if (url.searchParams.has('sso')) page(res, 401, '登入成功了，但是瀏覽器擋住了 cookie。請把遊戲開在新分頁，或允許這個網站使用 cookie。'); else if (auth.cfg.login) go(res, auth.cfg.login); else page(res, 401, `請從${auth.cfg.title}進入。`);
    return true;
  }

  async function file(res, url) {
    let p;
    try { p = normalize(join(PUBLIC, decodeURIComponent(url.pathname))); } catch { return json(res, 400, { error: '網址錯誤' }); }
    if (!p.startsWith(PUBLIC)) return json(res, 403, { error: '禁止存取' });
    if (p.endsWith(sep)) p += 'index.html';
    try {
      const data = await readFile(p);
      res.writeHead(200, { ...HEADERS, 'Content-Type': MIME[extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    } catch { json(res, 404, { error: '找不到檔案' }); }
  }

  const sweeper = setInterval(() => rooms.sweep(), 60e3);
  sweeper.unref();
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (auth && gate(req, res, url)) return;
      if (url.pathname.startsWith('/api/')) await api(req, res, url); else await file(res, url);
    } catch (e) {
      if (!(e instanceof RuleError)) console.error(e);
      if (!res.headersSent) json(res, e instanceof RuleError ? 400 : 500, { error: e instanceof RuleError ? e.message : '伺服器出錯了' });
      else res.end();
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = +process.env.PORT || 8080, server = createServer();
  server.listen(port, () => {
    console.log(`摸魚研究所開張了：http://localhost:${port}`);
    if (ssoConfig()) console.log(`SSO 已開啟${ssoConfig().required ? '，要登入才能玩' : ''}`);
    if (!mailConfig()) console.log('回饋會存在 data/feedback.jsonl。想同時寄到信箱，請設定 SMTP_HOST、SMTP_USER、SMTP_PASS、FEEDBACK_TO。');
  });
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(); server.closeAllConnections(); process.exit(0); });
}
