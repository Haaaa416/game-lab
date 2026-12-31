import { h, put, award, sfx } from '../ui.js';
import { burst } from '../fx.js';
import { db, update, count } from '../store.js';
import { face } from '../sprites.js';
import { shuffle } from '../rules/util.js';
const POOL = ['cat', 'frog', 'bear', 'ghost', 'robot', 'granny', 'onigiri', 'duck', 'tofu', 'boba', 'sausage', 'egg', 'broccoli', 'shrimp', 'dango', 'cactus', 'monday', 'typhoon'].map((x) => 'sprite:' + x);
export function mount(root) {
  let s = null, timer = null;
  const el = h('div.wrap.game'); root.append(el);
  const start = (n, two) => { const own = db.chars.map((c) => c.img).filter((x) => x.startsWith('data:')), p = [...own, ...shuffle([...POOL])].slice(0, n); s = { c: shuffle([...p, ...p]), got: [], up: [], tries: 0, two, turn: 0, pts: [0, 0], n }; draw(); };
  function flip(i) {
    if (timer || s.got.includes(i) || s.up.includes(i)) return;
    s.up.push(i); sfx('tap');
    if (s.up.length === 2) {
      s.tries++; const [a, b] = s.up, hit = s.c[a] === s.c[b];
      if (hit) { s.got.push(a, b); s.pts[s.turn]++; s.up = []; sfx('eat'); } else timer = setTimeout(() => { timer = null; s.up = []; if (s.two) s.turn = 1 - s.turn; draw(); }, 850);
      if (s.got.length === s.c.length) { sfx('jackpot'); burst(1.4); count('memory', 'win'); if (!s.two) update((d) => { const k = 'low' + s.n; if (!(d.stats.memory[k] <= s.tries)) d.stats.memory[k] = s.tries; }); award(s.n > 10 ? 3 : 2, '全部配對'); }
    }
    draw();
  }
  function draw() {
    if (!s) return put(el, h('div.page', h('h1', '翻牌配對'), h('p.lead', '測試你今天的短期記憶還剩多少。你上傳過的角色也會混進去。'), h('h3', '一個人玩'), h('div.row', [[8, '4×4'], [10, '5×4'], [18, '6×6']].map(([n, t]) => h('button.big', { cls: n === 8 ? 'primary' : '', onclick: () => start(n, false) }, t, h('small', db.stats.memory?.['low' + n] ? `最少 ${db.stats.memory['low' + n]} 次` : '還沒玩過')))), h('h3', '同一台裝置兩個人'), h('div.row', h('button', { onclick: () => start(10, true) }, '5×4 對戰'), h('button', { onclick: () => start(18, true) }, '6×6 對戰'))));
    const end = s.got.length === s.c.length;
    put(el, h('p.note', { role: 'status' }, s.two ? (end ? (s.pts[0] === s.pts[1] ? '平手' : `${s.pts[0] > s.pts[1] ? '左邊' : '右邊'}的人贏了`) : `輪到${s.turn ? '右邊' : '左邊'}的人`) + `　${s.pts[0]}：${s.pts[1]}` : end ? `完成！翻了 ${s.tries} 次` : `翻了 ${s.tries} 次`),
      h('div.gridboard.mem', { style: { '--n': s.n === 8 ? 4 : s.n === 10 ? 5 : 6 } }, s.c.map((c, i) => { const on = s.got.includes(i) || s.up.includes(i); return h('button.sq', { cls: (on ? 'on ' : '') + (s.got.includes(i) ? 'ok' : ''), 'aria-label': on ? '已翻開' : '蓋著', onclick: () => flip(i) }, on ? h('img', { src: face(c), alt: '', draggable: false }) : '？'); })),
      h('div.row.center', { style: { 'margin-top': '12px' } }, h('button', { cls: end ? 'primary' : '', onclick: () => { clearTimeout(timer); timer = null; s = null; draw(); } }, end ? '再來一次' : '重新選')));
  }
  draw();
  return () => clearTimeout(timer);
}
