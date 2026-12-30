import { h, put, award, sfx, dialog } from '../ui.js';
import { db, update, best, count } from '../store.js';
import { burst, banner } from '../fx.js';
import { LEVELS, spawn, slide, stuck } from '../solo/merge-core.js';
const TONE = ['', '#e4f4f6', '#bfe8ec', '#8fd8df', '#4fc3cf', '#19b3c6', '#ffd23f', '#ffb52e', '#ff9440', '#ff6a45', '#e8432e', '#b92e5d', '#7a3fa0', '#12303b'];

export function mount(root) {
  let s = db.saves.merge || null, undo = null;
  const info = h('p.note', { role: 'status' }), grid = h('div.merge'), tools = h('div.row.center');
  const fresh = () => ({ b: spawn(spawn(Array(16).fill(0))), score: 0, top: 1, undos: 2 });
  const keep = () => update((d) => { d.saves.merge = s; });
  function draw(pop = []) {
    const dead = stuck(s.b);
    put(grid, s.b.map((v, i) => h('div.cell', { cls: (pop.includes(i) ? 'pop' : ''), style: v ? { background: TONE[v], color: [1, 2, 3, 6, 7].includes(v) ? '#12303b' : v === 4 || v === 5 || v === 8 ? '#0a1f27' : '#fff' } : {} }, LEVELS[v])));
    info.textContent = dead ? `畢不了業了。最高學歷：${LEVELS[s.top]}，${s.score} 分` : `${s.score} 分　最高 ${db.stats.merge?.best || 0}　目前最高學歷：${LEVELS[s.top]}`;
    put(tools, h('button', { disabled: !undo || !s.undos, onclick: () => { const left = s.undos - 1; s = undo; s.undos = left; undo = null; keep(); draw(); } }, `重修一次（剩 ${s.undos}）`), h('button', { cls: dead ? 'primary' : '', onclick: () => { s = fresh(); undo = null; keep(); draw(); } }, '重新入學'));
  }
  async function move(dir) {
    const r = slide(s.b, dir);
    if (!r) return;
    undo = JSON.parse(JSON.stringify(s));
    s.b = r.b; s.score += r.gain; spawn(s.b); sfx(r.gain ? 'eat' : 'place');
    const top = Math.max(...s.b), up = top > s.top; s.top = Math.max(top, s.top);
    best('merge', 'best', s.score); keep(); draw(r.merged);
    if (stuck(s.b)) { count('merge', 'play'); award(Math.max(1, s.top - 4), LEVELS[s.top]); sfx('bad'); const done = s; undo = null; update((d) => { delete d.saves.merge; }); s = done; }
    if (up && top > 5) { burst(top / 6); if (top !== 7 && top !== 13) banner(`升上${LEVELS[top]}！`, '', 'win', 1100); }
    if (up && top === 7) await dialog({ title: '恭喜取得博士學位', body: '兩個碩士疊起來真的會變成博士。可以繼續往院士邁進。', actions: [['繼續唸', 1, 'primary']] });
    if (up && top === 13) await dialog({ title: '你合成了校狗', body: '沒有人比牠更受歡迎，也沒有人比牠更不用開會。這就是終點。', actions: [['汪', 1, 'primary']] });
  }
  const K = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3, a: 0, w: 1, d: 2, s: 3 };
  const key = (e) => { if (e.key in K && !document.querySelector('dialog[open]')) { e.preventDefault(); move(K[e.key]); } };
  let t = null;
  grid.addEventListener('pointerdown', (e) => { t = [e.clientX, e.clientY]; });
  const up = (e) => { if (!t) return; const dx = e.clientX - t[0], dy = e.clientY - t[1]; t = null; if (Math.hypot(dx, dy) > 24) move(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 2) : dy < 0 ? 1 : 3); };
  addEventListener('keydown', key); addEventListener('pointerup', up);
  root.append(h('div.wrap.game.g-merge', info, grid, tools, h('p.dim.center', '方向鍵或滑動。相同學歷會合併升級：' + LEVELS.slice(1, 13).join(' → '))));
  if (!s) { s = fresh(); }
  draw();
  return () => { removeEventListener('keydown', key); removeEventListener('pointerup', up); };
}
