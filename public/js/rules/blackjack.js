// 21 點（四人）。大家各自跟莊家比，打完看誰的籌碼最多。籌碼只在這一場裡用，跟學分無關。
// 牌 = 點數*4+花色，點數 0＝A … 12＝K，用四副牌。
import { must, shuffle, clone } from './util.js';
export const meta = { id: 'blackjack', name: '21 點', seats: 4 };
export const START = 1000, MIN = 10, MAX = 500, LOAN = 300;
const N = [0, 1, 2, 3], worth = (c) => Math.min((c >> 2) + 1, 10);
/** 手牌點數。soft 代表有一張 A 當 11 用 */
export function total(cards) {
  const n = cards.reduce((a, c) => a + worth(c), 0), soft = cards.some((c) => c >> 2 === 0) && n + 10 <= 21;
  return { n: soft ? n + 10 : n, soft };
}
const natural = (h) => h.c.length === 2 && !h.split && total(h.c).n === 21;
export const limit = (chips) => Math.min(MAX, Math.floor(chips / 10) * 10);
function open(s) {
  s.phase = 'bet'; s.bets = [0, 0, 0, 0]; s.hands = [[], [], [], []]; s.dealer = []; s.ready = []; s.turn = -1; s.hi = 0; s.delta = null;
  // 輸光了就借學貸，結算時要扣掉
  for (const i of N) if (s.chips[i] < MIN) { s.chips[i] += LOAN; s.debt[i] += LOAN; }
  s.from = [...s.chips];
}
export function create(rng, opt = {}) {
  const s = { opt: { rounds: 8, ...opt }, round: 1, chips: [START, START, START, START], debt: [0, 0, 0, 0], scores: [START, START, START, START], shoe: [], log: null, over: null };
  open(s); return s;
}
export const actors = (s) => (s.over ? [] : s.phase === 'bet' ? N.filter((i) => !s.bets[i]) : s.phase === 'between' ? N.filter((i) => !s.ready.includes(i)) : [s.turn]);
export const result = (s) => s.over;
export function view(s) {
  const v = clone(s); delete v.shoe;
  if (s.phase === 'play') v.dealer = [s.dealer[0], -1]; // 莊家的暗牌
  return v;
}
/** 現在這一手可以做什麼 */
export function options(s, seat) {
  if (s.phase !== 'play' || s.turn !== seat) return [];
  const h = s.hands[seat][s.hi], two = h.c.length === 2, rich = s.chips[seat] >= h.bet;
  return ['hit', 'stand', two && rich && 'double', two && rich && s.hands[seat].length === 1 && h.c[0] >> 2 === h.c[1] >> 2 && 'split'].filter(Boolean);
}
const draw = (s) => s.shoe.pop();
const closed = (h) => h.stay || h.c.length >= 5 || total(h.c).n >= 21;
/** 找下一手還沒打完的；都打完就換莊家 */
function advance(s) {
  for (const i of N) for (let k = 0; k < s.hands[i].length; k++) if (!closed(s.hands[i][k])) { s.turn = i; s.hi = k; return; }
  settle(s);
}
function settle(s) {
  const all = s.hands.flat(), live = all.some((h) => total(h.c).n <= 21 && !natural(h) && h.c.length < 5), house = natural({ c: s.dealer });
  if (live) while (total(s.dealer).n < 17) s.dealer.push(draw(s));
  const d = total(s.dealer).n;
  for (const i of N) for (const h of s.hands[i]) {
    const n = total(h.c).n;
    const [r, x] = n > 21 ? ['bust', 0] : natural(h) ? (house ? ['push', 1] : ['bj', 2.5]) : house ? ['lose', 0] : h.c.length >= 5 ? ['five', 3] : d > 21 || n > d ? ['win', 2] : n === d ? ['push', 1] : ['lose', 0];
    h.r = r; s.chips[i] += h.bet * x;
  }
  s.delta = s.chips.map((x, i) => x - s.from[i]); s.scores = s.chips.map((x, i) => x - s.debt[i]);
  s.phase = 'between'; s.turn = -1; s.ready = [];
  if (s.round >= s.opt.rounds) { const b = Math.max(...s.scores); s.over = { winners: N.filter((i) => s.scores[i] === b), reason: `${s.opt.rounds} 局結束`, scores: s.scores }; }
}
export function act(s, seat, m, rng) {
  must(actors(s).includes(seat), '還沒輪到你');
  if (s.phase === 'between') { s.ready.push(seat); if (s.ready.length === 4) { s.round++; open(s); } return; }
  if (s.phase === 'bet') {
    must(Number.isInteger(m?.bet) && m.bet % 10 === 0 && m.bet >= MIN, `至少押 ${MIN}，以 10 為單位`); must(m.bet <= limit(s.chips[seat]), '籌碼不夠，或超過上限');
    s.bets[seat] = m.bet; s.chips[seat] -= m.bet;
    if (s.bets.some((b) => !b)) return;
    if (s.shoe.length < 80) s.shoe = shuffle(Array.from({ length: 208 }, (_, i) => i % 52), rng);
    s.hands = N.map((i) => [{ c: [draw(s), draw(s)], bet: s.bets[i] }]); s.dealer = [draw(s), draw(s)]; s.log = null;
    s.phase = 'play';
    return natural({ c: s.dealer }) ? settle(s) : advance(s);
  }
  const h = s.hands[seat][s.hi];
  must(options(s, seat).includes(m?.do), '現在不能這樣做');
  if (m.do === 'stand') h.stay = true;
  if (m.do === 'hit') h.c.push(draw(s));
  if (m.do === 'double') { s.chips[seat] -= h.bet; h.bet *= 2; h.dbl = true; h.c.push(draw(s)); h.stay = true; }
  if (m.do === 'split') { s.chips[seat] -= h.bet; const [a, b] = h.c; s.hands[seat] = [{ c: [a, draw(s)], bet: h.bet, split: true }, { c: [b, draw(s)], bet: h.bet, split: true }]; }
  s.log = { seat, do: m.do, n: total(h.c).n };
  advance(s);
}
/** style：brave 押多大、careful 怕不怕爆、slip 恍神 */
export function bot(v, seat, rng = Math.random, style = {}) {
  const { brave = 0.4, careful = 0.5, slip = 0 } = style;
  if (v.phase === 'between') return {};
  if (v.phase === 'bet') return { bet: Math.max(MIN, Math.min(limit(v.chips[seat]), Math.round(v.chips[seat] * (0.04 + brave * 0.18) * (0.7 + rng() * 0.6) / 10) * 10)) };
  const can = options(v, seat), h = v.hands[seat][v.hi], { n, soft } = total(h.c), up = v.dealer[0] >> 2 === 0 ? 11 : worth(v.dealer[0]);
  if (slip && rng() < slip) return { do: n < 17 && rng() < 0.5 ? 'hit' : 'stand' };
  if (can.includes('split') && [0, 7].includes(h.c[0] >> 2)) return { do: 'split' };
  if (can.includes('double') && !soft && (n === 11 || (n === 10 && up < 10))) return { do: 'double' };
  if (h.c.length === 4 && n <= 15 && brave > 0.3) return { do: 'hit' }; // 拚過五關
  if (soft) return { do: n <= 17 || (n === 18 && up >= 9) ? 'hit' : 'stand' };
  if (n <= 11) return { do: 'hit' };
  if (n >= 17) return { do: 'stand' };
  if (careful >= 1 && n >= 14) return { do: 'stand' };
  return { do: up >= 7 || (n === 12 && up <= 3) ? 'hit' : 'stand' };
}
