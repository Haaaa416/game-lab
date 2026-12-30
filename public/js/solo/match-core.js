// 便當消消樂的核心。格子 = 種類 + 特殊*10（1 橫排、2 直排、3 全同色）；-1 是空格。
export const W = 8, KINDS = 6;
const kind = (v) => (v < 0 || v >= 30 ? -9 : v % 10);
const rnd = (r) => Math.floor(r() * KINDS);
export function runs(b) {
  const out = [];
  for (const [step, line] of [[1, W], [W, 1]]) for (let k = 0; k < W; k++) {
    for (let i = 0; i < W;) {
      const at = (j) => k * line + j * step, v = kind(b[at(i)]);
      let j = i + 1;
      while (j < W && kind(b[at(j)]) === v) j++;
      if (v >= 0 && j - i >= 3) out.push({ cells: Array.from({ length: j - i }, (_, q) => at(i + q)), dir: step === 1 ? 1 : 2, k: v });
      i = j;
    }
  }
  return out;
}
const swap = (b, i, j) => { const n = b.slice(); [n[i], n[j]] = [n[j], n[i]]; return n; };
export const adjacent = (i, j) => Math.abs((i % W) - (j % W)) + Math.abs(((i / W) | 0) - ((j / W) | 0)) === 1;
export const legal = (b, i, j) => adjacent(i, j) && (b[i] >= 30 || b[j] >= 30 || runs(swap(b, i, j)).length > 0);
export function hint(b) { for (let i = 0; i < W * W; i++) for (const j of [i + 1, i + W]) if (j < W * W && legal(b, i, j)) return [i, j]; return null; }
export function create(r = Math.random) {
  for (;;) {
    const b = [];
    for (let i = 0; i < W * W; i++) { let v; do v = rnd(r); while ((i % W > 1 && b[i - 1] === v && b[i - 2] === v) || (i >= 2 * W && b[i - W] === v && b[i - 2 * W] === v)); b.push(v); }
    if (hint(b)) return b;
  }
}
/** 交換後的第一波消除；之後反覆呼叫 wave 直到沒有連線 */
export function trade(b, i, j) {
  const n = swap(b, i, j), special = [i, j].find((x) => n[x] >= 30);
  if (special === undefined) return { b: n, seed: null };
  const other = n[special === i ? j : i], k = kind(other);
  return { b: n, seed: other >= 30 ? n.map((_, x) => x) : [special, ...n.flatMap((v, x) => (kind(v) === k ? [x] : []))] };
}
/** 一波：找連線、引爆特殊格、產生新的特殊格。回傳 null 表示穩定了 */
export function wave(b, seed, moved = []) {
  const rs = runs(b);
  if (!rs.length && !seed) return null;
  const hit = new Set(seed || []), make = new Map();
  for (const r of rs) {
    r.cells.forEach((c) => hit.add(c));
    if (r.cells.length > 3) make.set(r.cells.find((c) => moved.includes(c)) ?? r.cells[1], r.cells.length > 4 ? 30 : r.k + r.dir * 10);
  }
  for (const c of hit) { const s = b[c] < 0 || b[c] >= 30 ? 0 : (b[c] / 10) | 0; if (s === 1) for (let x = 0; x < W; x++) hit.add(((c / W) | 0) * W + x); if (s === 2) for (let y = 0; y < W; y++) hit.add(y * W + (c % W)); }
  const n = b.map((v, i) => (make.has(i) ? make.get(i) : hit.has(i) ? -1 : v));
  return { hit: [...hit], b: n, made: make.size };
}
export function drop(b, r = Math.random) {
  const n = b.slice();
  for (let x = 0; x < W; x++) {
    const col = []; for (let y = W - 1; y >= 0; y--) if (n[y * W + x] >= 0) col.push(n[y * W + x]);
    for (let y = W - 1; y >= 0; y--) n[y * W + x] = col[W - 1 - y] ?? rnd(r);
  }
  return n;
}
export const goal = (lv) => 1500 + lv * 350;
export const MOVES = 22;
