import { h, put, award, sfx } from '../ui.js';
import { burst, shake } from '../fx.js';
import { db, update, count } from '../store.js';
const LV = [[9, 9, 10, '悠閒'], [12, 14, 28, '普通'], [16, 16, 48, '眼睛痠']];
export function mount(root) {
  let s = db.saves.mines || null, lv = s?.lv ?? 0, flag = false, clock = null, hold = null;
  const info = h('p.note', { role: 'status' }), grid = h('div'), tools = h('div.row.center'); root.append(h('div.wrap.game', info, grid, tools, h('p.dim.center', '數字代表周圍八格有幾封未讀信。右鍵或長按插旗，點已翻開的數字可以一次翻開周圍。第一下一定安全。')));
  const nb = (i) => { const x = i % s.w, y = (i / s.w) | 0, o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < s.w && y + b >= 0 && y + b < s.h) o.push((y + b) * s.w + x + a); return o; };
  const num = (i) => nb(i).filter((j) => s.mine[j]).length;
  const fresh = () => { const [w, hh, m] = LV[lv]; s = { lv, w, h: hh, m, mine: null, open: Array(w * hh).fill(0), t: 0, end: '' }; flag = false; draw(); };
  const keep = () => update((d) => { if (s.end || !s.mine) delete d.saves.mines; else d.saves.mines = s; });
  function dig(i) {
    if (s.end || s.open[i] === 2) return;
    if (!s.mine) { const safe = new Set([i, ...nb(i)]), pool = s.open.map((_, k) => k).filter((k) => !safe.has(k)); s.mine = Array(s.w * s.h).fill(false); for (let k = 0; k < s.m; k++) s.mine[pool.splice(Math.floor(Math.random() * pool.length), 1)[0]] = true; }
    let q = [i];
    if (s.open[i] === 1) { const a = nb(i); if (a.filter((j) => s.open[j] === 2).length !== num(i)) return; q = a.filter((j) => !s.open[j]); }
    for (const c of q) { if (s.open[c]) continue; s.open[c] = 1; if (s.mine[c]) s.end = 'lose'; else if (!num(c)) q.push(...nb(c).filter((j) => !s.open[j])); }
    if (!s.end && s.open.every((o, k) => o === 1 || s.mine[k])) s.end = 'win';
    if (s.end) { count('mines', 'play'); sfx(s.end === 'win' ? 'jackpot' : 'boom'); if (s.end === 'win') burst(1.4); else shake(); if (s.end === 'win') { count('mines', 'win'); update((d) => { const k = 'low' + s.lv, st = d.stats.mines; if (!(st[k] <= s.t)) st[k] = s.t; }); award(2 + s.lv * 2, '信箱清空'); } } else sfx('place');
    keep(); draw();
  }
  const mark = (i) => { if (s.end || s.open[i] === 1) return; s.open[i] = s.open[i] ? 0 : 2; sfx('tap'); keep(); draw(); };
  function text() { const best = db.stats.mines?.['low' + s.lv]; info.textContent = s.end === 'win' ? `信箱清空了！${s.t} 秒${best ? `，最快 ${best} 秒` : ''}` : s.end ? '你點開了一封「有空嗎？」' : `還有 ${s.m - s.open.filter((o) => o === 2).length} 封未讀　${s.t} 秒`; }
  function draw() {
    text();
    put(grid, h('div.gridboard.mines', { style: { '--n': s.w } }, s.open.map((o, i) => { const bomb = s.end && s.mine[i], n = o === 1 && !s.mine[i] ? num(i) : 0; return h('button.sq', { cls: (o === 1 ? 'op ' : '') + (bomb ? 'bomb ' : '') + (n ? 'n' + n : ''), 'aria-label': o === 2 ? '旗子' : o ? String(n) : '未翻開',
      onclick: () => { if (hold === 'done') { hold = null; return; } flag && s.open[i] !== 1 ? mark(i) : dig(i); }, oncontextmenu: (e) => { e.preventDefault(); if (hold !== 'done') mark(i); },
      onpointerdown: (e) => { if (e.pointerType !== 'mouse') hold = setTimeout(() => { hold = 'done'; mark(i); }, 380); }, onpointerup: () => { if (hold !== 'done') clearTimeout(hold); }, onpointerleave: () => { if (hold !== 'done') clearTimeout(hold); } }, bomb ? '信' : o === 2 ? h('i.flag') : n ? String(n) : ''); })));
    put(tools, h('button', { 'aria-pressed': String(flag), cls: flag ? 'claim' : '', onclick: () => { flag = !flag; draw(); } }, flag ? '插旗模式：開' : '插旗模式：關'), h('div.seg', LV.map(([, , , n], i) => h('button', { 'aria-pressed': String(i === lv), onclick: () => { lv = i; fresh(); } }, n))), h('button', { cls: s.end ? 'primary' : '', onclick: fresh }, '新的一局'));
  }
  if (s) draw(); else fresh();
  clock = setInterval(() => { if (s.mine && !s.end && !document.hidden) { s.t++; text(); if (s.t % 5 === 0) keep(); } }, 1000);
  return () => { clearInterval(clock); keep(); };
}
