// 數織（Nonogram）：提示數字與逐行推理。
const runs = (a) => { const o = []; let n = 0; for (const v of [...a, 0]) { if (v === 1) n++; else if (n) { o.push(n); n = 0; } } return o.length ? o : [0]; };
export const clues = (g) => ({ rows: g.map(runs), cols: g[0].map((_, x) => runs(g.map((r) => r[x]))) });
export const lineDone = (line, clue) => runs(line).join() === clue.join();
/** 一行的所有可能取交集；known：0 未知、1 填、-1 空 */
function squeeze(clue, known) {
  const n = known.length, yes = Array(n).fill(0), cur = Array(n).fill(-1), c = clue[0] ? clue : [];
  let total = 0;
  const rec = (i, k) => {
    if (k === c.length) { for (let j = i; j < n; j++) if (known[j] === 1) return; total++; cur.forEach((v, j) => { if (v === 1) yes[j]++; }); return; }
    const rest = c.slice(k + 1).reduce((a, b) => a + b + 1, 0);
    for (let s = i; s + c[k] + rest <= n; s++) {
      let ok = true;
      for (let j = s; j < s + c[k]; j++) if (known[j] === -1) ok = false;
      if (known[s + c[k]] === 1) ok = false;
      if (ok) { for (let j = s; j < s + c[k]; j++) cur[j] = 1; rec(s + c[k] + 1, k + 1); for (let j = s; j < s + c[k]; j++) cur[j] = -1; }
      if (known[s] === 1) break;
    }
  };
  rec(0, 0);
  return known.map((v, j) => v || (yes[j] === total ? 1 : yes[j] === 0 ? -1 : 0));
}
/** 只用逐行推理解題；done 表示不必猜就能唯一解出 */
export function solveLines({ rows, cols }) {
  const g = rows.map(() => Array(cols.length).fill(0));
  let steps = 0;
  for (let moved = true; moved;) {
    moved = false; steps++;
    rows.forEach((c, y) => { const n = squeeze(c, g[y]); if (n.join() !== g[y].join()) { g[y] = n; moved = true; } });
    cols.forEach((c, x) => { const old = g.map((r) => r[x]), n = squeeze(c, old); if (n.join() !== old.join()) { n.forEach((v, y) => { g[y][x] = v; }); moved = true; } });
  }
  return { done: g.every((r) => r.every(Boolean)), g, steps };
}
