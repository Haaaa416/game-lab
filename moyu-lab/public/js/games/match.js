import { h, put, award, sfx } from '../ui.js';
import { db, update, best, count } from '../store.js';
import * as M from '../solo/match-core.js';
import { sprite, FOODS } from '../sprites.js';
import { burst, banner } from '../fx.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export function mount(root) {
  let s = db.saves.match || null, sel = null, busy = false, dead = false, combo = 0, tip = null, touch = null;
  const info = h('p.note', { role: 'status' }), grid = h('div.gridboard.bento', { style: { '--n': 8 } }), meter = h('div.meter'), tools = h('div.row.center');
  root.append(h('div.wrap.game', info, h('div.mwrap', meter), grid, tools, h('p.dim.center', '交換相鄰的兩格，三個以上連成一線就吃掉。連四個會變成清一排的特餐，連五個變成便當王，跟誰換就吃光誰。')));
  const fresh = (lv = 1) => { s = { lv, b: M.create(), score: 0, moves: M.MOVES, total: lv === 1 ? 0 : s.total }; };
  const keep = () => { if (!dead) update((d) => { d.saves.match = s; }); };
  function draw(hit = []) {
    const g = M.goal(s.lv);
    info.textContent = `第 ${s.lv} 份便當　${s.score}／${g} 分　剩 ${s.moves} 步${combo > 1 ? `　${combo} 連吃！` : ''}`;
    put(meter, h('i', { style: { width: Math.min(100, s.score / g * 100) + '%' } }));
    put(grid, s.b.map((v, i) => h('button.sq', { cls: [hit.includes(i) ? 'boom' : '', sel === i ? 'sel' : '', tip?.includes(i) ? 'tip' : '', v >= 10 ? 'sp' + ((v / 10) | 0) : ''].join(' '), 'aria-label': v >= 30 ? '便當王' : FOODS[v % 10] || '空',
      onclick: () => pick(i), onpointerdown: (e) => { touch = [i, e.clientX, e.clientY]; } }, v < 0 ? null : v >= 30 ? h('b', '王') : h('img', { src: sprite(FOODS[v % 10]), alt: '', draggable: false }))));
    put(tools, h('button', { disabled: busy, onclick: () => { tip = M.hint(s.b); draw(); } }, '提示'), h('button', { disabled: busy, onclick: () => { fresh(); combo = 0; keep(); draw(); } }, '從第一份重來'));
  }
  function pick(i) { if (busy) return; tip = null; if (sel !== null && M.adjacent(sel, i)) { const a = sel; sel = null; return go(a, i); } sel = sel === i ? null : i; sfx('tap'); draw(); }
  async function go(i, j) {
    if (busy) return;
    if (!M.legal(s.b, i, j)) { sfx('bad'); return draw(); }
    busy = true; s.moves--; combo = 0;
    let { b, seed } = M.trade(s.b, i, j);
    s.b = b; draw(); await wait(120);
    for (let w; (w = M.wave(s.b, seed, [i, j]));) {
      if (dead) return;
      seed = null; combo++; s.score += w.hit.length * 10 * combo + w.made * 40; sfx('eat'); draw(w.hit); await wait(210);
      s.b = M.drop(w.b); draw(); await wait(130);
    }
    if (dead) return;
    if (!M.hint(s.b)) s.b = M.create();
    busy = false;
    if (s.score >= M.goal(s.lv)) {
      const bonus = s.moves * 50; s.total += s.score + bonus; best('match', 'best', s.lv); award(1 + (s.lv % 3 === 0 ? 2 : 0), `第 ${s.lv} 份便當完成`); sfx('win'); burst(1); banner(`第 ${s.lv} 份便當完成！`, bonus ? `剩餘步數加 ${bonus} 分` : '', 'win', 1300);
      const t = s.total; fresh(s.lv + 1); s.total = t;
    } else if (s.moves <= 0) {
      count('match', 'play'); sfx('bad'); const lv = s.lv, t = s.total + s.score; update((d) => { delete d.saves.match; });
      combo = 0; draw(); put(tools, h('b', `吃不下了。做到第 ${lv} 份便當，共 ${t} 分`), h('button.primary', { onclick: () => { fresh(); keep(); draw(); } }, '再來一份')); busy = true; tools.querySelector('button').addEventListener('click', () => { busy = false; draw(); }); return;
    }
    combo = 0; keep(); draw();
  }
  const up = (e) => { if (!touch) return; const [i, x, y] = touch, dx = e.clientX - x, dy = e.clientY - y; touch = null; if (Math.hypot(dx, dy) < 22 || busy) return; const j = Math.abs(dx) > Math.abs(dy) ? i + Math.sign(dx) : i + 8 * Math.sign(dy); if (j >= 0 && j < 64 && M.adjacent(i, j)) { sel = null; tip = null; go(i, j); } };
  addEventListener('pointerup', up);
  if (!s) fresh();
  draw();
  return () => { dead = true; removeEventListener('pointerup', up); };
}
