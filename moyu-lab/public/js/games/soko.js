import { h, put, award, spend, sfx, avatar, toast, confirmBox } from '../ui.js';
import { burst } from '../fx.js';
import { db, update, me, count } from '../store.js';
import { SOKO } from '../solo/puzzles.js';
import { parse, step, solved, solve } from '../solo/soko-core.js';
import { listen, blocked } from '../loop.js';
const HINT = 1, ANSWER = 3;
// done[n] 是推數紀錄：用過提示的加 0.5（不算金色），看答案完成的記 SEEN（之後自己解開還是有學分）
const SEEN = 999;
export function mount(root) {
  const st = () => db.stats.soko || {}, done = () => st().done || {}, paid = (i) => !!st().paid?.[i];
  let n = db.saves.soko?.n ?? null, s = null, hist = [], timer = null, help = 0;
  const el = h('div.wrap.game'); root.append(el);
  const halt = () => { clearInterval(timer); timer = null; };
  const open = (i) => { halt(); n = i; s = parse(SOKO[i].rows); hist = []; help = 0; update((d) => { d.saves.soko = { n }; }); draw(); };
  function finish() {
    const old = done()[n], first = !old || old === SEEN, v = help === 2 ? SEEN : s.pushes + (help ? 0.5 : 0);
    update((d) => { const k = (d.stats.soko ||= {}), o = (k.done ||= {}); o[n] = Math.min(o[n] || SEEN, v); k.best = Object.values(o).filter((x) => x < SEEN).length; delete d.saves.soko; });
    halt(); sfx('win'); if (help < 2) burst(s.pushes <= SOKO[n].pushes ? 1.8 : 1);
    if (help < 2) { count('soko', 'win'); if (first) award(2 + (n >= 12 ? 1 : 0), `第 ${n + 1} 戶搬完`); }
  }
  function go(dx, dy) {
    if (!s || solved(s)) return;
    const t = step(s, dx, dy); if (!t) return;
    hist.push(s); sfx(t.pushes > s.pushes ? 'place' : 'tap'); s = t;
    if (solved(s)) finish();
    draw();
  }
  const mine = (dx, dy) => { halt(); go(dx, dy); };
  /** 算不出解代表已經卡死，這時不收學分 */
  const path = () => { const p = solve(s); if (!p) toast('這個狀況已經救不回來了，先退幾步或重來（不扣學分）'); return p; };
  function hint() {
    halt(); const p = path(); if (!p || !spend(HINT, '下一步提示')) return;
    help = Math.max(help, 1);
    const from = s.pushes; for (const m of p) { go(...m); if (s.pushes > from) break; }
  }
  async function answer() {
    halt(); if (!path()) return;
    if (!paid(n)) {
      if (!await confirmBox('要看答案嗎？', `會扣 ${ANSWER} 學分（你有 ${db.credits}），從目前的位置一步一步演給你看。這一關的答案之後都可以免費重看。看答案完成的不給學分，但之後自己解開還是有。`, `花 ${ANSWER} 學分看`)) return;
      if (!spend(ANSWER, `第 ${n + 1} 戶的答案`)) return;
      update((d) => { ((d.stats.soko ||= {}).paid ||= {})[n] = 1; });
    }
    const p = solve(s); help = 2;
    timer = setInterval(() => { if (blocked()) return; const m = p.shift(); if (m) go(...m); else halt(); }, 300); draw();
  }
  function draw() {
    if (n === null) return put(el, h('div.page', h('h1', '搬家公司'), h('p.lead', '把箱子推到記號上。只能推、不能拉，推到牆角就要叫客人自己來搬了。'), h('div.levels', SOKO.map((l, i) => { const v = done()[i]; return h('button', { cls: !v ? '' : v === SEEN ? 'seen' : v <= l.pushes ? 'gold' : 'got', onclick: () => open(i) }, h('b', String(i + 1)), h('small', !v ? '　' : v === SEEN ? '看過答案' : `${Math.floor(v)} 推`)); })), h('p.dim', '金色代表沒用提示，而且用最少的推數完成。')));
    const win = solved(s), least = SOKO[n].pushes;
    put(el, h('p.note', { role: 'status' }, win ? (help === 2 ? `答案示範完畢，共推 ${s.pushes} 次。重來一次自己解，還是可以拿學分` : `搬完了！推了 ${s.pushes} 次${s.pushes <= least ? '，是最少的次數，專業' : `，最少可以 ${least} 次`}`) : timer ? `示範中　推 ${s.pushes} 次` : `第 ${n + 1} 戶　推 ${s.pushes} 次（最少 ${least}）　走 ${s.moves} 步`),
      h('div.gridboard.soko', { style: { '--n': s.w, 'max-width': `min(${s.w * 62}px, 100%)` } }, s.wall.map((w, i) => h('div.sq', { cls: (w ? 'wl ' : '') + (s.goal.includes(i) ? 'goal' : '') }, s.box.includes(i) ? h('i.box', { cls: s.goal.includes(i) ? 'ok' : '' }) : s.me === i ? avatar(me().img, 48) : null))),
      h('div.pad.show', [['↑', 0, -1], ['←', -1, 0], ['↓', 0, 1], ['→', 1, 0]].map(([t, x, y]) => h('button', { 'aria-label': t, onclick: () => mine(x, y) }, t))),
      h('div.row.center', h('button', { disabled: !hist.length || win, onclick: () => { halt(); s = hist.pop(); draw(); } }, '退一步'), h('button', { onclick: () => open(n) }, '重來'), win && n + 1 < SOKO.length && h('button.primary', { onclick: () => open(n + 1) }, '下一戶'), h('button', { onclick: () => { halt(); n = null; update((d) => { delete d.saves.soko; }); draw(); } }, '選關')),
      !win && h('div.row.center', { style: { 'margin-top': '10px' } }, timer ? h('button.claim', { onclick: () => { halt(); draw(); } }, '停止示範，我自己來') : [h('button', { onclick: hint }, `提示下一步（${HINT} 學分）`), h('button', { onclick: answer }, paid(n) ? '再看一次答案（免費）' : `看答案（${ANSWER} 學分）`)], h('span.dim', `你有 ${db.credits} 學分`)));
  }
  if (n !== null && SOKO[n]) open(n); else { n = null; draw(); }
  const K = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  const off = listen({ keydown: (e) => { if (blocked() || n === null) return; if (K[e.key]) { e.preventDefault(); mine(...K[e.key]); } else if (e.key === 'z' && hist.length && !solved(s)) { halt(); s = hist.pop(); draw(); } else if (e.key === 'r') open(n); } });
  return () => { halt(); off(); };
}
