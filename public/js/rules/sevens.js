// 排七（接龍）。牌 = 點數*4+花色；點數 0＝A … 12＝K，花色 梅花 方塊 紅心 黑桃。
import { must, shuffle, clone } from './util.js';
export const meta = { id: 'sevens', name: '排七', seats: 4 };
const S7 = 27;
function deal(s, rng) {
  const d = shuffle(Array.from({ length: 52 }, (_, i) => i), rng);
  s.hands = [0, 1, 2, 3].map((i) => d.slice(i * 13, i * 13 + 13).sort((a, b) => (a & 3) - (b & 3) || a - b));
  Object.assign(s, { row: [null, null, null, null], covered: [[], [], [], []], turn: s.hands.findIndex((h) => h.includes(S7)), first: true, phase: 'play', ready: [], last: null });
}
export function create(rng, opt = {}) {
  const s = { opt: { rounds: 3, ...opt }, round: 1, scores: [0, 0, 0, 0], delta: null, over: null };
  deal(s, rng); return s;
}
export const actors = (s) => (s.over ? [] : s.phase === 'between' ? [0, 1, 2, 3].filter((i) => !s.ready.includes(i)) : [s.turn]);
export const result = (s) => s.over;
export function view(s, seat) {
  const v = clone(s);
  v.counts = s.hands.map((h) => h.length);
  if (s.phase === 'play') { v.hands = v.hands.map((h, i) => (i === seat ? h : null)); v.covered = v.covered.map((c, i) => (i === seat ? c : c.map(() => -1))); if (v.last?.cover && v.last.seat !== seat) v.last.c = -1; }
  return v;
}
export function playable(hand, row, first) {
  if (first) return hand.filter((c) => c === S7);
  return hand.filter((c) => { const r = c >> 2, w = row[c & 3]; return r === 6 || (w && (r === w[0] - 1 || r === w[1] + 1)); });
}
export function act(s, seat, m, rng) {
  must(actors(s).includes(seat), '還沒輪到你');
  if (s.phase === 'between') { s.ready.push(seat); if (s.ready.length === 4) { s.round++; deal(s, rng); } return; }
  const h = s.hands[seat], can = playable(h, s.row, s.first), c = m?.c;
  must(h.includes(c), '你沒有這張牌');
  if (can.length) {
    must(can.includes(c), s.first ? '第一張要出黑桃 7' : '這張接不上去');
    const r = c >> 2, u = c & 3;
    s.row[u] = s.row[u] ? [Math.min(s.row[u][0], r), Math.max(s.row[u][1], r)] : [r, r];
    s.last = { seat, c }; s.first = false;
  } else { s.covered[seat].push(c); s.last = { seat, c, cover: true }; }
  s.hands[seat] = h.filter((x) => x !== c);
  s.turn = (seat + 1) % 4;
  if (s.hands.every((x) => !x.length)) {
    s.delta = s.covered.map((x) => 0 - x.reduce((a, k) => a + (k >> 2) + 1, 0));
    s.scores = s.scores.map((x, i) => x + s.delta[i]);
    s.phase = 'between'; s.ready = [];
    if (s.round >= s.opt.rounds) { const b = Math.max(...s.scores); s.over = { winners: [0, 1, 2, 3].filter((i) => s.scores[i] === b), reason: `${s.opt.rounds} 局結束`, scores: s.scores }; }
  }
}
/** style：mean 愛卡牌不放（0–1）、slip 恍神的機率 */
export function bot(v, seat, rng = Math.random, style = {}) {
  const { mean = 0.5, slip = 0 } = style;
  if (v.phase === 'between') return {};
  const h = v.hands[seat], can = playable(h, v.row, v.first);
  if (!can.length) return { c: [...h].sort((a, b) => (a >> 2) - (b >> 2))[0] };
  if (slip && rng() < slip) return { c: can[Math.floor(rng() * can.length)] };
  // 優先出後面還接著自己牌的；幫別人開路的（自己這個方向沒有牌）最後才出
  const worth = (c) => {
    const r = c >> 2, u = c & 3, mine = h.filter((x) => (x & 3) === u && x !== c).map((x) => x >> 2);
    const up = mine.filter((x) => x > r), dn = mine.filter((x) => x < r);
    const far = (r >= 6 ? up.reduce((a, x) => a + x - r, 0) : 0) + (r <= 6 ? dn.reduce((a, x) => a + r - x, 0) : 0);
    return far * 2 + (r === 0 || r === 12 ? 6 : 0) - (far ? 0 : 10 * mean);
  };
  return { c: can.sort((a, b) => worth(b) - worth(a))[0] };
}
