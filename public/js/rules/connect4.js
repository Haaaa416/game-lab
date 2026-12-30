// 四子棋：7 欄 × 6 列，棋子從上面掉下來，先連成四顆獲勝。
import { must, clone } from './util.js';
export const meta = { id: 'connect4', name: '四子棋', seats: 2 };
export const C = 7, R = 6;
const LINES = [];
for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  if (x + dx * 3 < C && y + dy * 3 < R && y + dy * 3 >= 0) LINES.push([0, 1, 2, 3].map((k) => (y + dy * k) * C + x + dx * k));
}
export const create = (rng, opt = {}) => ({ opt, b: Array(C * R).fill(0), turn: 0, last: null, n: 0, over: null });
export const actors = (s) => (s.over ? [] : [s.turn]);
export const result = (s) => s.over;
export const view = (s) => clone(s);
/** 該欄會掉到哪一格；滿了回傳 -1（第 0 列在最上面） */
export const landing = (b, x) => { for (let y = R - 1; y >= 0; y--) if (!b[y * C + x]) return y * C + x; return -1; };
const winLine = (b, c) => LINES.find((l) => l.every((p) => b[p] === c));
export function act(s, seat, m) {
  must(!s.over && seat === s.turn, '還沒輪到你');
  must(Number.isInteger(m?.x) && m.x >= 0 && m.x < C, '沒有這一欄');
  const p = landing(s.b, m.x);
  must(p >= 0, '這一欄滿了');
  s.b[p] = seat + 1; s.last = p; s.n++;
  const line = winLine(s.b, seat + 1);
  if (line) s.over = { winners: [seat], reason: '四子連線', line };
  else if (s.n === C * R) s.over = { winners: [], reason: '下滿了，和局' };
  s.turn = 1 - seat;
}
export function resign(s, seat) { if (!s.over) s.over = { winners: [1 - seat], reason: '對手認輸' }; }
const V = [0, 1, 8, 50, 100000];
function evalB(b, c) {
  let v = 0;
  for (const l of LINES) { let a = 0, o = 0; for (const p of l) { if (b[p] === c) a++; else if (b[p]) o++; } if (!o) v += V[a]; else if (!a) v -= V[o]; }
  return v;
}
const ORDER = [3, 2, 4, 1, 5, 0, 6];
function search(b, c, d, al, be) {
  if (winLine(b, 3 - c)) return -100000 - d;
  if (!d) return evalB(b, c);
  let any = false;
  for (const x of ORDER) {
    const p = landing(b, x);
    if (p < 0) continue;
    any = true; b[p] = c; const s = -search(b, 3 - c, d - 1, -be, -al); b[p] = 0;
    if (s > al) al = s;
    if (al >= be) break;
  }
  return any ? al : 0;
}
export function bot(v, seat, rng = Math.random) {
  const b = v.b.slice(), c = seat + 1, d = [1, 3, 6][v.opt?.level ?? 1];
  let best = -Infinity, pick = 3;
  for (const x of ORDER) {
    const p = landing(b, x);
    if (p < 0) continue;
    b[p] = c; const s = -search(b, 3 - c, d, -Infinity, Infinity) + rng() * (d === 1 ? 20 : 2); b[p] = 0;
    if (s > best) { best = s; pick = x; }
  }
  return { x: pick };
}
