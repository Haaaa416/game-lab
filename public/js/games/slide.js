import { h, put, award, sfx, avatar } from '../ui.js';
import { burst } from '../fx.js';
import { db, update, me, count } from '../store.js';
import { face, sprite } from '../sprites.js';
import { listen, blocked } from '../loop.js';
const near = (n, a, b) => Math.abs((a % n) - (b % n)) + Math.abs(((a / n) | 0) - ((b / n) | 0)) === 1;
export function mount(root) {
  let s = db.saves.slide || null;
  const el = h('div.wrap.game'); root.append(el);
  const keep = () => update((d) => { if (!s || s.end) delete d.saves.slide; else d.saves.slide = s; });
  const start = (n) => { const b = [...Array(n * n).keys()]; let e = n * n - 1, last = -1; for (let i = 0; i < n * n * 40; i++) { const o = b.map((_, k) => k).filter((k) => near(n, k, e) && k !== last), k = o[Math.floor(Math.random() * o.length)]; b[e] = b[k]; b[k] = n * n - 1; last = e; e = k; } s = { n, b, moves: 0, end: false }; keep(); draw(); };
  function push(i) {
    const e = s.b.indexOf(s.n ** 2 - 1); if (s.end || !near(s.n, i, e)) return;
    s.b[e] = s.b[i]; s.b[i] = s.n ** 2 - 1; s.moves++; sfx('place');
    if (s.b.every((v, k) => v === k)) { s.end = true; count('slide', 'win'); update((d) => { const k = 'low' + s.n; if (!(d.stats.slide[k] <= s.moves)) d.stats.slide[k] = s.moves; }); award(s.n, '拼好了'); sfx('jackpot'); burst(1.4); }
    keep(); draw();
  }
  function draw() {
    if (!s) return put(el, h('div.page', h('h1', '滑塊拼圖'), h('p.lead', '拼的是你自己的角色。上傳照片之後，這款會變得很荒謬。'), avatar(me().img, 160), h('div.row', { style: { 'margin-top': '16px' } }, [3, 4, 5].map((n) => h('button.big', { cls: n === 3 ? 'primary' : '', onclick: () => start(n) }, `${n}×${n}`, h('small', db.stats.slide?.['low' + n] ? `最少 ${db.stats.slide['low' + n]} 步` : '還沒拼過')))), h('p', h('a', { href: '#card' }, '換一個角色來拼'))));
    const n = s.n, url = face(me().img);
    put(el, h('p.note', { role: 'status' }, s.end ? `拼好了！${s.moves} 步` : `${s.moves} 步`), h('div.gridboard.slide', { style: { '--n': n } }, s.b.map((v, i) => (v === n * n - 1 && !s.end ? h('span.sq.gap') : h('button.sq', { 'aria-label': `第 ${v + 1} 塊`, onclick: () => push(i), style: { 'background-image': `url("${url}")`, 'background-size': `${n * 100}% ${n * 100}%`, 'background-position': `${(v % n) / (n - 1) * 100}% ${((v / n) | 0) / (n - 1) * 100}%` } }, !s.end && h('small', String(v + 1)))))), h('div.row.center', { style: { 'margin-top': '12px' } }, h('button', { cls: s.end ? 'primary' : '', onclick: () => { s = null; keep(); draw(); } }, '重新選'), avatar(me().img, 56)));
  }
  draw();
  return listen({ keydown: (e) => { const d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d || !s || s.end || blocked()) return; e.preventDefault(); const g = s.b.indexOf(s.n ** 2 - 1), x = g % s.n + d[0], y = ((g / s.n) | 0) + d[1]; if (x >= 0 && x < s.n && y >= 0 && y < s.n) push(y * s.n + x); } });
}
