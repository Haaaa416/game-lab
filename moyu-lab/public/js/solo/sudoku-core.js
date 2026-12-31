// 數獨：產生唯一解的題目。
import { shuffle } from '../rules/util.js';
const PEERS = Array.from({ length: 81 }, (_, i) => { const x = i % 9, y = (i / 9) | 0, s = new Set(); for (let k = 0; k < 9; k++) { s.add(y * 9 + k); s.add(k * 9 + x); s.add(((y / 3) | 0) * 27 + ((x / 3) | 0) * 3 + ((k / 3) | 0) * 9 + (k % 3)); } s.delete(i); return [...s]; });
export const peers = (i) => PEERS[i];
/** 找解，最多找到 limit 個；回傳個數，解寫回 g */
export function solve(g, limit = 1, rng = null) {
  let found = 0, keep = null;
  const rec = () => {
    let at = -1, opts = null;
    for (let i = 0; i < 81; i++) if (!g[i]) {
      const used = new Set(PEERS[i].map((p) => g[p])), o = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => !used.has(v));
      if (!opts || o.length < opts.length) { at = i; opts = o; if (o.length < 2) break; }
    }
    if (at < 0) { found++; keep ||= g.slice(); return found >= limit; }
    if (rng) shuffle(opts, rng);
    for (const v of opts) { g[at] = v; if (rec()) return true; }
    g[at] = 0; return false;
  };
  rec();
  if (keep) keep.forEach((v, i) => { g[i] = v; });
  return found;
}
export const CLUES = [40, 33, 27];
export function generate(level, rng = Math.random) {
  const full = Array(81).fill(0); solve(full, 1, rng);
  const q = full.slice();
  let left = 81;
  for (const i of shuffle([...Array(81).keys()], rng)) {
    if (left <= CLUES[level]) break;
    const v = q[i]; q[i] = 0;
    if (solve(q.slice(), 2) === 1) left--; else q[i] = v;
  }
  return { q, a: full };
}
