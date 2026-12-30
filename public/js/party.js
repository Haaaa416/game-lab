// 多人同樂共用的畫面零件：版面、排行、開房間、人數選擇、寫字框。
import { h, put, avatar, toast, sfx, confirmBox } from './ui.js';
import { update, count } from './store.js';
import { createRoom, typed } from './net.js';
import { clock } from './clock.js';
import { mark } from './medals.js';
export const mix = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
export const nameOf = (players, seat) => (i) => (i === seat ? '你' : players[i]?.name || '離開了');
/** 左邊主畫面、右邊排行。每次更新呼叫，回傳這次是不是換了一個階段 */
export function frame({ el, view: v, seat, players, ui }, { head, scene, small, beep, key = `${v.no}${v.phase}`, on = () => false }) {
  if (!ui.root) {
    ui.clock = clock(ui); ui.head = h('b'); ui.scene = h('p.xscene'); ui.body = h('div'); ui.list = h('ul.rank');
    ui.root = h('div.excuse', h('div', h('div.topline', ui.head, ui.clock.el), ui.clock.meter, ui.scene, ui.body), h('div.side', ui.list));
  }
  if (!el.contains(ui.root)) el.replaceChildren(ui.root);
  const fresh = ui.key !== key; ui.key = key;
  if (ui.v !== v) { ui.v = v; ui.until = Date.now() + v.left; ui.span = v.span; ui.beep = !!beep; }
  ui.clock.el.hidden = ui.clock.meter.hidden = !!v.over; if (!v.over) ui.clock.run();
  ui.head.textContent = v.over ? '最後結果' : head; ui.scene.hidden = !scene || !!v.over; ui.scene.textContent = scene || '';
  const nm = nameOf(players, seat);
  put(ui.list, v.scores.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]).map(([n, i]) => h('li', { cls: (v.done.includes(i) ? 'got ' : on(i) ? 'on ' : '') + (v.gone[i] ? 'gone' : '') }, avatar(players[i]?.img, 32), h('span', h('b', nm(i)), h('small', v.gone[i] ? '離開了' : players[i]?.away ? '斷線中' : small?.(i) || '')), h('b.pts', n), v.gain?.[i] > 0 && !v.over && h('em', `+${v.gain[i]}`))));
  return fresh;
}
/** 一行輸入框；別人的動作不會重建它，所以不會打斷輸入 */
export function writer({ max, hint, send, label = '交出去', value = '' }) {
  const box = h('input', { maxLength: max, placeholder: hint, autocomplete: 'off', value, 'aria-label': hint }), n = h('small'), btn = h('button.primary', { type: 'submit' }, label), count = () => { n.textContent = `${[...box.value].length}／${max}`; };
  box.oninput = count; count();
  const el = h('form.xpen', { onsubmit: (e) => { e.preventDefault(); const t = box.value.trim(); if (t) send(t); else toast('寫點什麼再交'); } }, box, h('div.row', btn, n));
  return { el, box, btn, count, focus() { if (matchMedia('(hover: hover)').matches) box.focus({ preventScroll: true }); } };
}
export const faces = (label, by, players) => h('span.xby', label, by.length ? by.map((j) => avatar(players[j]?.img, 24, players[j]?.name || '')) : '沒有人');
export const nextBtn = (v, seat, act, text, m = { ready: 1 }) => h('div.row.center', h('button.primary', { disabled: v.done.includes(seat), onclick: () => act(m) }, v.done.includes(seat) ? '等其他人看完' : text));
export const remember = (r) => update((d) => { d.room = { code: r.code, token: r.token, ...(r.p2p ? { p2p: true } : {}) }; });
/** 開一個這款遊戲的房間 */
let opening = false;
export async function openRoom(game) {
  if (opening) return; opening = true; toast('正在開房間……');
  try { const r = await createRoom(game); remember(r); mark('host'); location.hash = 'room-' + r.code; } catch (e) { toast(e.message); } finally { opening = false; }
}
/** 輸入房號就進房間 */
export function codeForm(label = '輸入朋友給的房號') {
  const box = h('input.code', { maxLength: 4, placeholder: '房號', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': '四碼房號' });
  return h('form.joinbox', { onsubmit: (e) => { e.preventDefault(); const c = box.value.trim().toUpperCase(); if (!/^[A-Z0-9]{4}$/.test(c)) return toast('房號是四個英文或數字'); typed.code = c; location.hash = 'room-' + c; } }, h('b', label), box, h('button.primary', { type: 'submit' }, '加入'));
}
export function counter(n, min, max) { const num = h('b.num', `${n} 人`), set = (d) => { n = Math.max(min, Math.min(max, n + d)); num.textContent = `${n} 人`; sfx('tap'); }; return { get n() { return n; }, el: [h('button.small', { onclick: () => set(-1), 'aria-label': '少一人' }, '－'), num, h('button.small', { onclick: () => set(1), 'aria-label': '多一人' }, '＋')] }; }
/** 說明頁。parts: [標題, 說明, 按鈕…]，第一塊固定是開房間 */
export const lobby = (id, title, lead, room, parts, rules) => h('div.wrap.page.setup', h('h1', title), h('p.lead', lead), h('div.ways', h('section', h('h3', '揪朋友或實驗室'), h('p', room), h('div.row', h('button.primary', { onclick: () => openRoom(id) }, '開一個房間'), h('a.btn', { href: '#online' }, '輸入房號'))), parts.map(([t, d, ...k]) => h('section', h('h3', t), h('p', d), h('div.row', ...k)))), h('details', h('summary', '規則'), h('ul', rules.map((t) => h('li', t)))));
/** 一個人的選擇題：qs = [{top, main, opts, right, note}] */
export function solo(root, { id, qs, seconds, home, done, wrongNote = '答錯了' }) {
  let n = 0, hit = 0, total = 0, stop = () => {};
  const ask = () => {
    const q = qs[n], order = mix(q.opts), ui = { until: Date.now() + (seconds || 0) * 1e3, span: (seconds || 1) * 1e3, beep: true }, c = seconds && clock(ui), foot = h('div.row.center'); let shut = false;
    const pick = (t) => {
      if (shut) return; shut = true; c?.stop(); n++; const ok = t === q.right, left = seconds ? Math.max(0, ui.until - Date.now()) / ui.span : 0; hit += ok; total += ok ? 10 + Math.round(left * 10) : 0; sfx(ok ? 'coin' : 'bad');
      for (const b of box.children) { b.disabled = true; if (b.textContent === q.right) b.classList.add('right'); else if (b.textContent === t) b.classList.add('wrong'); }
      put(foot, h('span', ok ? '答對了' : t ? wrongNote : '時間到', q.note ? `。${q.note}` : ''), h('button.primary', { onclick: n < qs.length ? ask : () => done({ hit, total }) }, n < qs.length ? '下一題' : '看結果')); foot.lastChild.focus({ preventScroll: true });
    };
    const box = h('div.lxopts', order.map((t) => h('button', { onclick: () => pick(t) }, t)));
    ui.root = h('div.wrap.page.lxguard', h('div.topline', h('b', `第 ${n + 1}／${qs.length} 題`), c ? c.el : h('b', `答對 ${hit}`)), c && c.meter, q.top && h('p.xscene', q.top), q.main, box, foot);
    put(root, ui.root); if (c) { ui.onZero = () => pick(null); c.run(); } stop = () => c?.stop();
  };
  count(id, 'try'); ask();
  return () => stop();
}
export const askQuit = async (home) => { if (await confirmBox('不玩了嗎？', '這一場的分數會清掉。', '離開')) home(); };
