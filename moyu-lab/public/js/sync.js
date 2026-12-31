// 用 SSO 登入時，把進度同步到帳號。沒有登入或沒有伺服器時什麼都不做。
import { db, uid, isNew, guest, exportable, replaceAll, stash, onChange, update } from './store.js';
import { online, get } from './net.js';
import { dialog, toast, h } from './ui.js';
const META = `moyu-lab-sync:${uid}`;
export const account = { sso: false, user: null, login: '', title: '', state: '' };
const meta = () => { try { const m = JSON.parse(localStorage.getItem(META)); return { rev: Number.isInteger(m?.rev) ? m.rev : 0, dirty: !!m?.dirty }; } catch { return { rev: 0, dirty: false }; } };
const setMeta = (m) => { try { localStorage.setItem(META, JSON.stringify({ ...meta(), ...m })); } catch { /* 存不了就下次再比對 */ } };
let live = false, timer = 0, sending = null, turn = 0, asking = false;
const text = (d) => JSON.stringify({ ...d, room: null });
const put = (base, save, last) => { const body = JSON.stringify({ user: uid, base, save }); return fetch('api/me/save', { method: 'PUT', headers: { 'X-Moyu': '1' }, body, keepalive: !!last && body.length < 60000 }); };
const useServer = (r) => { const room = db.room; if (!replaceAll({ ...r.save, room })) return false; setMeta({ rev: r.rev, dirty: false }); return true; };

async function push(last) {
  if (sending) { await sending; if (!meta().dirty) return; }
  if (!live || asking) return;
  const mine = turn, base = meta().rev, save = exportable();
  sending = (async () => {
    const r = await put(base, save, last), j = await r.json().catch(() => ({}));
    if (r.ok) { setMeta({ rev: j.rev, ...(mine === turn ? { dirty: false } : {}) }); account.state = ''; if (mine !== turn) soon(); return; }
    if (r.status === 401) { live = false; account.user = null; toast('登入過期了。進度先存在這台裝置，重新登入後會自動同步'); return; }
    if (r.status !== 409) throw new Error(j.error);
    if (meta().rev !== base) return soon(); // 另一個分頁剛存過，用新的版本再試
    if (j.save && text(j.save) === text(save)) return setMeta({ rev: j.rev, dirty: false });
    if (await choose(j)) location.reload();
  })().catch(() => { account.state = '目前連不上，連上後會自動同步'; soon(20e3); }).finally(() => { sending = null; });
  return sending;
}
const soon = (ms = 3000) => { clearTimeout(timer); timer = setTimeout(push, ms); };
/** 兩邊都有新的進度：問要留哪一份，另一份放進自動備份。回傳畫面是不是要重新載入 */
async function choose(r) {
  asking = true;
  try {
    const line = (d) => `累積 ${Number(d.earned) || 0} 學分，${Array.isArray(d.chars) ? d.chars.length : 0} 個角色`;
    const cloud = await dialog({ title: '兩邊都有新的進度', body: h('div', h('p', '你在別的裝置也玩過。要用哪一份？沒選到的會放進學生證頁面的「自動備份」，不會不見。'), h('p', h('b', '帳號裡的：'), line(r.save)), h('p', h('b', '這台裝置的：'), line(db))), actions: [['用這台裝置的', 'local'], ['用帳號裡的', 'cloud', 'primary']] });
    if (cloud === 'local') { stash(r.save); setMeta({ rev: r.rev, dirty: true }); asking = false; soon(10); return false; }
    stash(db); return useServer(r);
  } finally { asking = false; }
}
/** 開站時先跟帳號對一次；回傳有沒有換掉畫面上的進度 */
export async function start() {
  if (!await online()) return false;
  const j = await get('me').catch(() => null);
  if (!j?.sso) return false;
  Object.assign(account, { sso: true, user: j.user, login: j.login, title: j.title });
  if (new URLSearchParams(location.search).has('sso')) history.replaceState(null, '', location.pathname + location.hash);
  if (!j.user || j.user.id !== uid) return false;
  let changed = false;
  try {
    const r = await get('me/save'), m = meta();
    if (!r.save) {
      if (isNew) {
        const g = guest(), rich = g && (g.earned > 0 || Object.keys(g.stats).length > 0);
        if (rich && await dialog({ title: '要帶上之前的進度嗎？', body: h('div', h('p', `這台裝置上有一份沒登入時玩的進度（累積 ${g.earned} 學分）。`), h('p', '如果是別人玩的，請選「重新開始」。那一份會留在原本的地方，不會動到。')), actions: [['重新開始', false], ['帶進我的帳號', true, 'primary']] })) replaceAll({ ...g, room: null });
        else if (j.user.name) update((d) => { d.chars[0].name = j.user.name; });
        changed = true;
      }
      setMeta({ rev: r.rev, dirty: true });
    } else if (isNew || !m.dirty) { if (isNew || r.rev !== m.rev) changed = useServer(r); } else if (r.rev !== m.rev) changed = await choose(r);
  } catch { account.state = '目前連不上，連上後會自動同步'; }
  live = true; onChange(() => { turn++; if (!asking) { setMeta({ dirty: true }); soon(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && meta().dirty) { clearTimeout(timer); push(true); } });
  addEventListener('online', () => { if (meta().dirty) soon(500); });
  if (meta().dirty) soon(800);
  return changed;
}
/** 登出前先把進度存好 */
export async function logout() { clearTimeout(timer); if (live && meta().dirty) await push(); await fetch('logout', { method: 'POST', headers: { 'X-Moyu': '1' } }).catch(() => {}); location.href = './'; }
