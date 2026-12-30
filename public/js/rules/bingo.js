// 賓果（四人）。各自把 1–25 排進 5×5，輪流喊一個號碼，大家一起劃掉，先連成三條線的贏。
import { must, shuffle, clone } from './util.js';
export const meta = { id: 'bingo', name: '賓果', seats: 4 };
export const NEED = 3;
const N = [0, 1, 2, 3], five = [0, 1, 2, 3, 4];
export const LINES = [...five.map((r) => five.map((c) => r * 5 + c)), ...five.map((c) => five.map((r) => r * 5 + c)), five.map((i) => i * 6), five.map((i) => (i + 1) * 4)];
export const fresh = (rng = Math.random) => shuffle(Array.from({ length: 25 }, (_, i) => i + 1), rng);
/** 已經連成的線 */
export const done = (board, called) => LINES.filter((l) => l.every((p) => called.includes(board[p])));
export const create = (rng, opt = {}) => ({ opt, phase: 'fill', boards: [null, null, null, null], called: [], by: [], lines: [0, 0, 0, 0], turn: Math.floor(rng() * 4), over: null });
export const actors = (s) => (s.over ? [] : s.phase === 'fill' ? N.filter((i) => !s.boards[i]) : [s.turn]);
export const result = (s) => s.over;
export function view(s, seat) {
  const v = clone(s); v.filled = s.boards.map(Boolean);
  // 用 filled 取代別人的內容，讓 actors 仍然算得出來
  if (!s.over) v.boards = s.boards.map((b, i) => (i === seat || !b ? b : [])); return v;
}
export function act(s, seat, m) {
  must(actors(s).includes(seat), '還沒輪到你');
  if (s.phase === 'fill') {
    must(Array.isArray(m?.board) && m.board.length === 25 && new Set(m.board).size === 25 && m.board.every((n) => Number.isInteger(n) && n >= 1 && n <= 25), '1 到 25 都要填，不能重複');
    s.boards[seat] = [...m.board]; if (s.boards.every(Boolean)) s.phase = 'call'; return;
  }
  must(Number.isInteger(m?.n) && m.n >= 1 && m.n <= 25, '沒有這個號碼'); must(!s.called.includes(m.n), '這個號碼喊過了');
  s.called.push(m.n); s.by.push(seat);
  s.lines = s.boards.map((b) => done(b, s.called).length);
  if (s.lines.some((n) => n >= NEED)) { const top = Math.max(...s.lines); s.over = { winners: N.filter((i) => s.lines[i] === top), reason: `喊了 ${s.called.length} 個號碼，連成 ${top} 條線` }; }
  s.turn = (s.turn + 1) % 4;
}
export function bot(v, seat, rng = Math.random, style = {}) {
  if (v.phase === 'fill') return { board: fresh(rng) };
  const b = v.boards[seat], left = b.filter((n) => !v.called.includes(n));
  if (style.slip && rng() < style.slip * 2) return { n: left[Math.floor(rng() * left.length)] };
  const has = (p) => v.called.includes(b[p]);
  // 越接近完成的線越值得喊
  const val = (n) => LINES.filter((l) => l.includes(b.indexOf(n))).reduce((a, l) => a + 6 ** l.filter(has).length, 0) + rng();
  return { n: left.map((n) => [val(n), n]).sort((x, y) => y[0] - x[0])[0][1] };
}
