// 連線：動作用 POST，畫面更新用 EventSource（斷線會自動重連）。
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
export const EMOTES = ['快一點啦', '讚喔', '我去裝水', '等我一下', '哭啊', '運氣而已', '再來一場', '謝謝你的牌'];
