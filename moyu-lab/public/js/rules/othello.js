// 黑白棋 8×8。沒有合法步時自動跳過；雙方都不能下就結算。
import { must, clone } from './util.js';
export const meta = { id: 'othello', name: '黑白棋', seats: 2 };
const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function create(rng, opt = {}) {
  const b = Array(64).fill(0);
  b[27] = b[36] = 2; b[28] = b[35] = 1;
  return { opt, b, turn: 0, last: null, skipped: false, n: 0, over: null };
}
export const actors = (s) => (s.over ? [] : [s.turn]);
export const result = (s) => s.over;
export const view = (s) => clone(s);
export function flips(b, p, c) {
  if (b[p]) return [];
  const out = [], x0 = p % 8, y0 = p >> 3;
  for (const [dx, dy] of D) {
    const line = [];
    let x = x0 + dx, y = y0 + dy;
    while (x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === 3 - c) { line.push(y * 8 + x); x += dx; y += dy; }
    if (line.length && x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === c) out.push(...line);
  }
  return out;
}
export const moves = (b, c) => { const o = []; for (let p = 0; p < 64; p++) if (!b[p] && flips(b, p, c).length) o.push(p); return o; };
export const tally = (b) => [b.filter((x) => x === 1).length, b.filter((x) => x === 2).length];
export function act(s, seat, m) {
  must(!s.over && seat === s.turn, '還沒輪到你');
  const f = Number.isInteger(m?.p) && m.p >= 0 && m.p < 64 ? flips(s.b, m.p, seat + 1) : [];
  must(f.length, '這裡夾不到對方的棋');
  for (const q of [m.p, ...f]) s.b[q] = seat + 1;
  s.last = m.p; s.n++; s.turn = 1 - seat; s.skipped = false;
  if (!moves(s.b, s.turn + 1).length) {
    if (moves(s.b, seat + 1).length) { s.turn = seat; s.skipped = true; } else {
      const [a, b] = tally(s.b);
      s.over = { winners: a === b ? [] : [a > b ? 0 : 1], reason: `黑 ${a}：白 ${b}` };
    }
  }
}
export function resign(s, seat) { if (!s.over) s.over = { winners: [1 - seat], reason: '對手認輸' }; }
const W = [120, -20, 20, 5, 5, 20, -20, 120, -20, -40, -5, -5, -5, -5, -40, -20, 20, -5, 15, 3, 3, 15, -5, 20, 5, -5, 3, 3, 3, 3, -5, 5];
const w = (p) => W[(p >> 3) < 4 ? p : 63 - p];
function evalB(b, c) {
  let v = 0, a = 0, o = 0;
  for (let p = 0; p < 64; p++) if (b[p]) { if (b[p] === c) { v += w(p); a++; } else { v -= w(p); o++; } }
  if (a + o === 64) return (a - o) * 1000;
  return v + (moves(b, c).length - moves(b, 3 - c).length) * 8;
}
function search(b, c, d, al, be, passed) {
  if (d <= 0) return evalB(b, c);
  const ms = moves(b, c).sort((x, y) => w(y) - w(x));
  if (!ms.length) { if (passed) { const [x, y] = tally(b); return (c === 1 ? x - y : y - x) * 1000; } return -search(b, 3 - c, d - 1, -be, -al, true); }
  for (const p of ms) {
    const n = b.slice(); for (const q of [p, ...flips(b, p, c)]) n[q] = c;
    al = Math.max(al, -search(n, 3 - c, d - 1, -be, -al, false));
    if (al >= be) break;
  }
  return al;
}
export function bot(v, seat, rng = Math.random) {
  const c = seat + 1, lv = v.opt?.level ?? 1, left = v.b.filter((x) => !x).length, ms = moves(v.b, c);
  if (lv === 0) return { p: ms[Math.floor(rng() * ms.length)] };
  const d = lv === 1 ? 1 : left <= 9 ? 9 : 4;
  let best = -Infinity, pick = ms[0];
  for (const p of ms) {
    const n = v.b.slice(); for (const q of [p, ...flips(v.b, p, c)]) n[q] = c;
    // 視窗要留出隨機分數的餘裕，不然被剪掉的爛步會靠運氣超車
    const s = -search(n, 3 - c, d, -Infinity, -(best - 20), false) + rng() * (lv === 1 ? 14 : 2);
    if (s > best) { best = s; pick = p; }
  }
  return { p: pick };
}
