// 連線。有伺服器就走伺服器：動作用 POST，畫面更新用 EventSource；沒有的話由房主的瀏覽器當伺服器（p2p.js）。
import { me } from './store.js';
let known = null;
export function online() {
  known ||= fetch('api/health').then((r) => r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null).then((j) => !!j?.ok).catch(() => false);
  return known;
}
export const recheck = () => { known = null; return online(); };
export async function post(path, body) {
  let r;
  try { r = await fetch('api/' + path, { method: 'POST', body: JSON.stringify(body) }); } catch { throw new Error('連不上伺服器'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '伺服器沒有回應');
  return j;
}
export async function get(path) {
  const r = await fetch('api/' + path).catch(() => { throw new Error('連不上伺服器'); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '伺服器沒有回應');
  return j;
}
export const player = () => ({ name: me().name, img: me().img.length <= 40000 ? me().img : 'sprite:cat' });
const p2p = () => import('./p2p.js');
export async function createRoom(game) { return await online() ? post('rooms', { game, player: player() }) : { ...await (await p2p()).create(game, player()), p2p: true }; }
export async function joinRoom(code) { return await online() ? post(`rooms/${code}/join`, { player: player() }) : { ...await (await p2p()).join(code, player()), p2p: true }; }
/** 剛剛親手輸入的房號，進去時就不用再問一次 */
export const typed = { code: '' };
/** 進到房間：on(訊息)、state('up'|'down'|'gone', 說明)。回傳 { send, close, own } */
export async function enterRoom(cred, on, state) {
  if (cred.p2p) { const m = await p2p(); return { ...m.enter(cred, on, state), own: m.mine(cred.code) }; }
  let es = null, over = false, retry = null, bad = false;
  // 斷線時先問伺服器房間還在不在：確定不在才離開，只是網路不穩就重連
  const lost = () => {
    if (over || retry) return;
    if (!bad) state('down');
    if (es.readyState !== 2) { bad = true; return; }
    retry = setTimeout(async () => {
      retry = null; if (over) return;
      const r = await fetch(`api/rooms/${cred.code}/ping`, { method: 'POST', body: JSON.stringify({ token: cred.token }) }).catch(() => null);
      if (over) return;
      if (r?.status === 400) state('gone', '房間已經結束了'); else go();
    }, bad ? 3000 : 300);
    bad = true;
  };
  const go = () => {
    es?.close(); es = new EventSource(`api/rooms/${cred.code}/events?token=${encodeURIComponent(cred.token)}`);
    es.onopen = () => { bad = false; state('up'); }; es.onerror = lost; es.onmessage = (e) => on(JSON.parse(e.data));
  };
  go();
  return { send: (op, b = {}) => post(`rooms/${cred.code}/${op}`, { token: cred.token, ...b }), close() { over = true; es?.close(); }, own: false };
}
export const EMOTES = ['快一點啦', '讚喔', '我去裝水', '等我一下', '哭啊', '運氣而已', '再來一場', '謝謝你的牌'];
