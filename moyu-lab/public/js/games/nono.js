import { h, put, award, sfx } from '../ui.js';
import { burst } from '../fx.js';
import { db, update, count } from '../store.js';
import { NONO } from '../solo/puzzles.js';
import { clues, lineDone } from '../solo/nono-core.js';
import { halfRows, sprite, color } from '../sprites.js';
const answer = (p) => halfRows(p.id).map((r) => [...r].map((c) => (p.on.includes(c) ? 1 : 0)));
export function mount(root) {
  let k = null, a = null, c = null, g = null, x = false, paint = null;
  const el = h('div.wrap.game'); root.append(el);
  const done = () => db.stats.nono?.done || {};
  const open = (i) => { k = i; a = answer(NONO[i]); c = clues(a); g = db.saves.nono?.k === i ? db.saves.nono.g : a.map((r) => r.map(() => 0)); draw(); };
  const keep = () => update((d) => { d.saves.nono = { k, g }; });
  // 每一行都符合提示就算完成（題目保證只有一解）
  const won = () => g.every((r, y) => lineDone(r, c.rows[y])) && c.cols.every((q, i) => lineDone(g.map((r) => r[i]), q));
  function set(y, i, v) { if (g[y][i] === v) return; g[y][i] = v; sfx('tap'); keep(); if (won()) { const first = !done()[NONO[k].id]; update((d) => { const s = (d.stats.nono ||= {}); (s.done ||= {})[NONO[k].id] = 1; s.best = Object.keys(s.done).length; delete d.saves.nono; }); count('nono', 'win'); paint = null; sfx('jackpot'); burst(1.4); if (first) award(3, `畫出${NONO[k].name}`); } draw(); }
  function draw() {
    if (k === null) return put(el, h('div.page', h('h1', '像素數織'), h('p.lead', '旁邊的數字代表這一行連續塗黑的格數。照著推理，會畫出一張像素圖。每一題都不用猜。'), h('div.levels.pic', NONO.map((p, i) => h('button', { cls: done()[p.id] ? 'got' : '', onclick: () => open(i) }, done()[p.id] ? h('img', { src: sprite(p.id), alt: '', width: 56, height: 56 }) : h('b', '？'), h('small', done()[p.id] ? p.name : `第 ${i + 1} 題`))))));
    const win = won(), rows = halfRows(NONO[k].id);
    put(el, h('p.note', { role: 'status' }, win ? `是${NONO[k].name}！` : `第 ${k + 1} 題　${x ? '打叉模式' : '塗色模式'}`),
      h('div.nono', { onpointerleave: () => { paint = null; } }, h('span'), c.cols.map((q, i) => h('span.cc', { cls: lineDone(g.map((r) => r[i]), q) ? 'ok' : '' }, q.map((n) => h('u', String(n))))), g.map((r, y) => [h('span.rc', { cls: lineDone(r, c.rows[y]) ? 'ok' : '' }, c.rows[y].join(' ')),
        r.map((v, i) => h('button.nc', { 'data-p': `${y},${i}`, cls: (v === 1 ? 'on ' : v < 0 ? 'no ' : '') + (i % 4 === 3 ? 'rb ' : '') + (y % 4 === 3 ? 'bb' : ''), style: win ? { background: rows[y][i] === '.' ? '#d3f0f4' : color(rows[y][i]) } : {}, disabled: win, 'aria-label': `${y + 1} 列 ${i + 1} 行` }))])),
      h('div.row.center', !win && h('button', { cls: x ? 'claim' : '', 'aria-pressed': String(x), onclick: () => { x = !x; draw(); } }, x ? '改成塗色' : '改成打叉'), !win && h('button', { onclick: () => { g = a.map((r) => r.map(() => 0)); keep(); draw(); } }, '清空'), win && k + 1 < NONO.length && h('button.primary', { onclick: () => open(k + 1) }, '下一題'), h('button', { onclick: () => { k = null; draw(); } }, '選題')), h('p.dim.center', '可以按住拖曳連續塗。電腦上按右鍵直接打叉。'));
  }
  const at = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('.nc')?.dataset.p?.split(',').map(Number);
  const down = (e) => { const p = at(e); if (!p || k === null || won()) return; e.preventDefault(); const m = x || e.button === 2 ? -1 : 1, cur = g[p[0]][p[1]]; paint = { v: cur === m ? 0 : m, from: cur }; set(...p, paint.v); };
  const mv = (e) => { if (!paint) return; const p = at(e); if (p && g[p[0]][p[1]] === paint.from) set(...p, paint.v); };
  const up = () => { paint = null; }, ctx = (e) => { if (e.target.closest?.('.nono')) e.preventDefault(); };
  el.addEventListener('pointerdown', down); addEventListener('pointermove', mv); addEventListener('pointerup', up); el.addEventListener('contextmenu', ctx);
  if (db.saves.nono && NONO[db.saves.nono.k]) open(db.saves.nono.k); else draw();
  return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
}
