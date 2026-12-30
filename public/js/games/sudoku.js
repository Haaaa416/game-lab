import { h, put, award, sfx, toast } from '../ui.js';
import { burst } from '../fx.js';
import { db, update, count } from '../store.js';
import { generate, peers } from '../solo/sudoku-core.js';
import { listen, blocked } from '../loop.js';
const LV = ['簡單', '普通', '困難'];
export function mount(root) {
  let s = db.saves.sudoku || null, sel = null, note = false;
  const el = h('div.wrap.game'); root.append(el);
  const keep = () => update((d) => { if (!s || s.end) delete d.saves.sudoku; else d.saves.sudoku = s; });
  const start = (lv) => { const { q, a } = generate(lv); s = { lv, q, a, v: q.slice(), n: Array(81).fill(0), miss: 0, hint: 0, t: 0, end: false, undo: [] }; sel = null; keep(); draw(); };
  const bad = (i) => s.v[i] && peers(i).some((p) => s.v[p] === s.v[i]);
  function enter(v) {
    if (sel === null || s.end || s.q[sel]) return;
    s.undo.push([sel, s.v[sel], s.n[sel]]); if (s.undo.length > 100) s.undo.shift();
    if (note && v) { if (!s.v[sel]) s.n[sel] ^= 1 << v; } else { s.v[sel] = s.v[sel] === v ? 0 : v; if (s.v[sel]) for (const p of peers(sel)) s.n[p] &= ~(1 << v); }
    sfx('tap');
    if (s.v.every((x, i) => x === s.a[i])) { s.end = true; count('sudoku', 'play'); count('sudoku', 'win'); sfx('jackpot'); burst(1.4); award([3, 5, 8][s.lv] - Math.min(2, s.hint), '數獨完成'); }
    keep(); draw();
  }
  function draw() {
    if (!s) return put(el, h('div.page', h('h1', '數獨'), h('p.lead', '每一列、每一行、每個九宮格都放進 1 到 9。每一題都只有一個答案，不用猜。'), h('div.row', LV.map((n, i) => h('button.big', { cls: i ? '' : 'primary', onclick: () => start(i) }, n)))));
    const cur = sel === null ? 0 : s.v[sel], ps = sel === null ? [] : peers(sel);
    put(el, h('p.note', { role: 'status' }, s.end ? '完成了！腦袋洗得很乾淨。' : `${LV[s.lv]}　還剩 ${s.v.filter((x) => !x).length} 格`),
      h('div.gridboard.sudo', { style: { '--n': 9 } }, s.v.map((v, i) => h('button.sq', { 'aria-label': `第 ${((i / 9) | 0) + 1} 列第 ${(i % 9) + 1} 行${v || '空'}`, cls: [i === sel ? 'sel' : ps.includes(i) ? 'peer' : cur && v === cur ? 'same' : '', s.q[i] ? 'fix' : '', bad(i) ? 'bad' : '', i % 3 === 2 && i % 9 < 8 ? 'rb' : '', [2, 5].includes((i / 9) | 0) ? 'bb' : ''].join(' '), onclick: () => { sel = i; draw(); } }, v || (s.n[i] ? h('small.pen', [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => h('u', s.n[i] >> k & 1 ? String(k) : ''))) : '')))),
      h('div.keys', [1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => h('button', { disabled: s.v.filter((x) => x === v).length >= 9, onclick: () => enter(v) }, String(v)))),
      h('div.row.center', h('button', { cls: note ? 'claim' : '', 'aria-pressed': String(note), onclick: () => { note = !note; draw(); } }, note ? '筆記：開' : '筆記：關'), h('button', { onclick: () => enter(0) }, '清除'), h('button', { disabled: !s.undo.length || s.end, onclick: () => { const [i, v, n] = s.undo.pop(); s.v[i] = v; s.n[i] = n; sel = i; keep(); draw(); } }, '復原'),
        h('button', { disabled: s.end, onclick: () => { if (sel === null || s.q[sel]) return toast('先選一個空格'); s.hint++; note = false; if (s.v[sel] !== s.a[sel]) enter(s.a[sel]); } }, '提示這格'), h('button', { cls: s.end ? 'primary' : '', onclick: () => { s = null; keep(); draw(); } }, '換一題')));
  }
  draw();
  return listen({ keydown: (e) => { if (!s || blocked()) return; if (/^[1-9]$/.test(e.key)) enter(+e.key); else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') enter(0); else if (e.key === 'n') { note = !note; draw(); } else if (e.key.startsWith('Arrow') && sel !== null) { e.preventDefault(); const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key]; if (sel + d >= 0 && sel + d < 81) { sel += d; draw(); } } } });
}
