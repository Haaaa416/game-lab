// 存檔：全部放在瀏覽器 localStorage 的一個 JSON，可匯出、匯入，也可換成伺服器存檔碼。
import { ITEMS, FREE } from './market.js';
import { JOKES } from './solo/laughs.js';
import { valid } from './solo/days.js';
/** 用 SSO 登入時，同一台電腦上每個帳號各有一份進度；沒登入是空字串 */
export const uid = /(?:^|;\s*)moyu_uid=([0-9a-f]{24})(?:;|$)/.exec(globalThis.document?.cookie || '')?.[1] || '';
const GUEST = 'moyu-lab-save', own = (k) => (uid ? `${k}:${uid}` : k);
const KEY = own(GUEST), BACK = own('moyu-lab-backup'), BROKEN = own('moyu-lab-broken'), KEEP_DAYS = 3;
const fresh = () => ({
  app: 'moyu-lab', v: 1, credits: 0, earned: 0, // credits 可以花，earned 是累積、決定職等
  chars: [{ id: 'c1', name: '摸魚生', img: 'sprite:cat', role: 'ms' }], active: 'c1',
  stats: {}, saves: {}, endings: [], perks: {}, fame: 0, sound: true,
  fortune: { days: 0, last: '' }, room: null,
  own: [...FREE], wear: { back: 'back0', felt: 'felt0', pool: 'pool0', title: 'title0' }, daily: { day: '', done: [], full: '', streak: 0 },
  fun: { likes: [], days: [], medals: {}, laughDay: '', fishDay: '', fishN: 0, oops: true, oopsDay: '', oopsN: 0, oopsAt: 0 }, // 課間休息
  old: {}, // 規則改版後接不上的舊進度，收在這裡，不刪掉
});
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const okImg = (s) => typeof s === 'string' && s.length <= 60000 && /^(data:image\/png;base64,[A-Za-z0-9+/=]+|sprite:[a-z0-9]+)$/.test(s);

// 看不懂的欄位也留著：可能是比較新或比較舊的版本存的，丟掉就找不回來了
const extra = (d, raw) => { for (const k of Object.keys(raw)) if (!Object.hasOwn(d, k) && /^[a-z][a-zA-Z0-9]{0,20}$/.test(k) && !(k in {}) && raw[k] !== undefined && JSON.stringify(raw[k]).length <= 2e5) d[k] = raw[k]; };
/**
 * 任何來源的存檔都經過這裡：缺欄位補預設，型別不對就用預設值。
 * 更新遊戲時的規矩：舊資料只能補、只能搬到 old，不能刪。
 */
export function normalize(raw) {
  const d = fresh();
  if (!isObj(raw) || raw.app !== 'moyu-lab') return null;
  extra(d, raw);
  for (const k of ['stats', 'saves', 'perks', 'fortune', 'daily', 'old']) if (isObj(raw[k])) d[k] = { ...d[k], ...raw[k] };
  const shelve = (k) => { d.old[k] = d.saves[k]; delete d.saves[k]; };
  // 1A2B 改成對戰版之前的存檔格式不同，留著會打不開
  if (d.saves.abguess && !d.saves.abguess.state) shelve('abguess');
  if (isObj(raw.fun)) extra(d.fun, raw.fun);
  if (isObj(raw.fun)) for (const k in d.fun) if (typeof d.fun[k] !== 'object' && typeof raw.fun[k] === typeof d.fun[k]) d.fun[k] = raw.fun[k];
  if (Array.isArray(raw.fun?.likes)) d.fun.likes = [...new Set(raw.fun.likes.filter((n) => Number.isInteger(n) && n >= 0 && n < JOKES.length))];
  if (Array.isArray(raw.fun?.days)) d.fun.days = raw.fun.days.filter(valid).slice(0, 6).map((x) => ({ name: x.name.slice(0, 12), date: x.date }));
  if (isObj(raw.fun?.medals)) for (const [k, v] of Object.entries(raw.fun.medals).slice(0, 200)) if (/^[a-z0-9]{1,12}$/.test(k) && typeof v === 'string') d.fun.medals[k] = v.slice(0, 10);
  if (!Array.isArray(d.daily.done)) d.daily.done = [];
  // 飲料店重新平衡後規則不同，舊的那家店開不下去了
  if (d.saves.shop && d.saves.shop.v !== 2) shelve('shop');
  for (const k of ['credits', 'fame']) if (Number.isFinite(raw[k])) d[k] = Math.max(0, Math.floor(raw[k]));
  d.earned = Math.max(d.credits, Number.isFinite(raw.earned) ? Math.floor(raw.earned) : 0);
  if (Array.isArray(raw.own)) d.own = [...new Set([...FREE, ...raw.own.filter((k) => typeof k === 'string' && /^[a-zA-Z0-9]{1,20}$/.test(k) && !(k in {})).slice(0, 300)])];
  if (isObj(raw.wear)) for (const k in d.wear) if (d.own.includes(raw.wear[k]) && ITEMS[raw.wear[k]]?.kind === k) d.wear[k] = raw.wear[k];
  if (Array.isArray(raw.endings)) d.endings = raw.endings.filter((x) => typeof x === 'string').slice(0, 100);
  if (Array.isArray(raw.chars)) {
    const cs = raw.chars.filter(isObj).slice(0, 8).map((c, i) => ({ id: String(c.id || 'c' + i).slice(0, 20), name: String(c.name || '無名氏').slice(0, 12), img: okImg(c.img) ? c.img : 'sprite:cat', role: ['ug', 'ms', 'phd', 'pd'].includes(c.role) ? c.role : 'ms', ...(okImg(c.base) && ITEMS[c.acc]?.kind === 'acc' ? { base: c.base, acc: c.acc } : {}) }));
    if (cs.length) d.chars = cs;
  }
  d.active = d.chars.some((c) => c.id === raw.active) ? raw.active : d.chars[0].id;
  d.sound = raw.sound !== false;
  if (isObj(raw.room) && typeof raw.room.code === 'string' && typeof raw.room.token === 'string') d.room = { code: raw.room.code, token: raw.room.token, ...(raw.room.p2p === true ? { p2p: true } : {}) };
  return d;
}
const parse = (t) => { try { return normalize(JSON.parse(t)); } catch { return null; } };
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** 自動備份，新的在前：[{ day, data }] */
export function backups() { try { const l = JSON.parse(localStorage.getItem(BACK)); return Array.isArray(l) ? l.filter((b) => isObj(b) && typeof b.day === 'string' && typeof b.data === 'string') : []; } catch { return []; } }
function keep(l) { for (let n = Math.min(l.length, KEEP_DAYS); n > 0; n--) try { localStorage.setItem(BACK, JSON.stringify(l.slice(0, n))); return; } catch { /* 空間不夠就少留一天 */ } }
/** 每天第一次打開時，先把上次的進度備份起來，再開始用。讀不出來時不會直接蓋掉，會先試備份 */
function load() {
  let t = null; try { t = localStorage.getItem(KEY); } catch { return fresh(); }
  if (t === null) return fresh();
  const d = parse(t), l = backups();
  if (d) { if (l[0]?.day !== ymd()) keep([{ day: ymd(), data: t }, ...l]); return d; }
  try { localStorage.setItem(BROKEN, t); } catch { /* 沒空間就算了 */ }
  for (const b of l) { const o = parse(b.data); if (o) return o; }
  return fresh();
}
/** 這個帳號第一次在這台裝置打開 */
export const isNew = (() => { try { return localStorage.getItem(KEY) === null; } catch { return true; } })();
/** 沒登入時玩的那一份 */
export const guest = () => { try { return parse(localStorage.getItem(GUEST)); } catch { return null; } };
export let db = load();
const subs = new Set();
export const onChange = (f) => { subs.add(f); return () => subs.delete(f); };
export let persistent = true;
export function save() {
  const t = JSON.stringify(db);
  try { localStorage.setItem(KEY, t); persistent = true; } catch { try { localStorage.removeItem(BACK); localStorage.setItem(KEY, t); persistent = true; } catch { persistent = false; } } // 進度比備份重要
  subs.forEach((f) => f(db));
}
export const update = (f) => { f(db); save(); };
export function replaceAll(raw) { const d = normalize(raw); if (!d) return false; db = d; save(); return true; }
/** 換回某一天的備份；現在的進度會放進那一格，反悔可以再換回來 */
export function restore(i) { const l = backups(), b = l[i], d = b && parse(b.data); if (!d) return false; l[i] = { day: b.day, data: JSON.stringify(db) }; db = d; save(); keep(l); return true; }
/** 把一份進度放進自動備份 */
export const stash = (d) => keep([{ day: `${ymd()} 沒選到的`, data: JSON.stringify(d) }, ...backups()]);
export function reset() { db = fresh(); try { localStorage.removeItem(BACK); localStorage.removeItem(BROKEN); } catch { /* 沒有就算了 */ } save(); }
// 同時開兩個分頁時，跟著另一頁的進度走，才不會用舊的蓋掉新的
if (globalThis.window) addEventListener('storage', (e) => { if (e.key !== KEY || !e.newValue) return; const d = parse(e.newValue); if (d) { db = d; subs.forEach((f) => f(db)); } });
/** 還在用預設名字的人，進來時要先取名 */
export const unnamed = () => ['摸魚生', '新同學', '無名氏'].includes(me().name);
export const me = () => db.chars.find((c) => c.id === db.active) || db.chars[0];
/** 匯出時不帶房間憑證 */
export const exportable = () => ({ ...db, room: null });
export const today = () => ymd();

export const TITLES = [[0, '旁聽生'], [10, '大一新鮮人'], [30, '選課系統倖存者'], [60, '期中考隱形人'], [100, '資深摸魚生'], [160, '摸魚碩士'], [250, '摸魚博士候選人'], [400, '摸魚博士'], [600, '摸魚研究所所長']];
export const title = (c) => TITLES.filter((t) => c >= t[0]).at(-1)[1];
/** 顯示在名字下面的稱號：有買就用買的，不然看累積學分 */
export const badge = () => ITEMS[db.wear.title]?.name || title(db.earned);
export const nextTitle = (c) => TITLES.find((t) => c < t[0]);
/** 有人想知道「玩完一場」時就掛在這裡（每日推薦用） */
export const finishers = new Set();
export function count(game, key, n = 1) { update((d) => { const s = (d.stats[game] ||= {}); s[key] = (s[key] || 0) + n; }); if (key === 'play' || key === 'win') finishers.forEach((f) => f(game)); }
export function best(game, key, v) { let hit = false; update((d) => { const s = (d.stats[game] ||= {}); if (!(s[key] >= v)) { s[key] = v; hit = true; } }); return hit; }
