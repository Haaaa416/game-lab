// 五子棋：15×15，無禁手，連成五子（含以上）獲勝。
import { must, clone } from './util.js';

export const N = 15;
export const meta = { id: 'gomoku', name: '五子棋', seats: 2 };

const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const WINDOWS = [];
const THROUGH = Array.from({ length: N * N }, () => []);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of DIRS) {
  const ex = x + dx * 4, ey = y + dy * 4;
  if (ex < 0 || ex >= N || ey < 0 || ey >= N) continue;
  const w = [0, 1, 2, 3, 4].map((k) => (y + dy * k) * N + x + dx * k);
  for (const p of w) THROUGH[p].push(WINDOWS.length);
  WINDOWS.push(w);
}

export function create(rng, opt = {}) {
  return { opt, b: Array(N * N).fill(0), turn: 0, moves: [], over: null };
}
export const actors = (s) => (s.over ? [] : [s.turn]);
export const result = (s) => s.over;
export const view = (s) => clone(s);

function fiveAt(b, p) {
  const c = b[p], x0 = p % N, y0 = (p / N) | 0;
  for (const [dx, dy] of DIRS) {
    const line = [p];
    for (const d of [1, -1]) {
      let x = x0 + dx * d, y = y0 + dy * d;
      while (x >= 0 && x < N && y >= 0 && y < N && b[y * N + x] === c) {
        line.push(y * N + x); x += dx * d; y += dy * d;
      }
    }
    if (line.length >= 5) return line;
  }
  return null;
}

export function act(s, seat, m) {
  must(!s.over && seat === s.turn, '還沒輪到你');
  must(Number.isInteger(m?.p) && m.p >= 0 && m.p < N * N && s.b[m.p] === 0, '這裡不能下');
  s.b[m.p] = seat + 1;
  s.moves.push(m.p);
  const line = fiveAt(s.b, m.p);
  if (line) s.over = { winners: [seat], reason: '五子連線', line };
  else if (s.moves.length === N * N) s.over = { winners: [], reason: '棋盤下滿，和局' };
  s.turn = 1 - seat;
}
export function resign(s, seat) { if (!s.over) s.over = { winners: [1 - seat], reason: '對手認輸' }; }

// ---- 電腦 ----
const W = [0, 1, 12, 130, 1500, 1e6];
function evaluate(b, me) {
  let v = 0;
  for (const w of WINDOWS) {
    let a = 0, o = 0;
    for (let k = 0; k < 5; k++) { const c = b[w[k]]; if (c === me) a++; else if (c) o++; }
    if (a && !o) v += W[a]; else if (o && !a) v -= W[o] * 1.15;
  }
  return v;
}
/** 在 p 落子的價值：自己連線的收益 + 擋住對手的收益 */
function spot(b, p, me) {
  let atk = 0, def = 0;
  for (const i of THROUGH[p]) {
    let a = 0, o = 0;
    for (const q of WINDOWS[i]) { const c = b[q]; if (c === me) a++; else if (c) o++; }
    if (!o) atk += W[a + 1]; 
    if (!a) def += W[o + 1];
  }
  return atk + def * 0.9;
}
function candidates(b, me, limit) {
  const out = [];
  for (let p = 0; p < N * N; p++) {
    if (b[p]) continue;
    const x = p % N, y = (p / N) | 0;
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && xx < N && yy >= 0 && yy < N && b[yy * N + xx]) { near = true; break; }
    }
    if (near) out.push([spot(b, p, me), p]);
  }
  return out.sort((a, c) => c[0] - a[0]).slice(0, limit);
}
function search(b, me, depth, alpha, beta) {
  if (depth === 0) return evaluate(b, me);
  let best = -Infinity;
  for (const [, p] of candidates(b, me, 8)) {
    b[p] = me;
    const v = fiveAt(b, p) ? 1e7 + depth : -search(b, 3 - me, depth - 1, -beta, -alpha);
    b[p] = 0;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? 0 : best;
}
export function bot(v, seat, rng = Math.random) {
  const b = v.b.slice(), me = seat + 1, level = v.opt?.level ?? 1;
  if (!v.moves.length) return { p: 7 * N + 7 };
  const cs = candidates(b, me, level === 2 ? 10 : 8);
  if (!cs.length) return { p: b.indexOf(0) };
  if (level === 0) {
    const top = cs[0][0] >= 1e6 ? cs.slice(0, 1) : cs.slice(0, 4);
    return { p: top[Math.floor(rng() * top.length)][1] };
  }
  if (level === 1) {
    const top = cs.filter((c) => c[0] >= cs[0][0] * 0.97);
    return { p: top[Math.floor(rng() * top.length)][1] };
  }
  let best = -Infinity, pick = cs[0][1];
  for (const [, p] of cs) {
    b[p] = me;
    const val = fiveAt(b, p) ? Infinity : -search(b, 3 - me, 3, -Infinity, -best);
    b[p] = 0;
    if (val > best) { best = val; pick = p; }
  }
  return { p: pick };
}
