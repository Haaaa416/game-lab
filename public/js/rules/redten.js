// 撿紅點（四人）。A–9 湊十，10JQK 湊同點。牌 = 點數*4+花色；點數 0＝A，花色 梅花 方塊 紅心 黑桃。
import { must, shuffle, clone } from './util.js';
export const meta = { id: 'redten', name: '撿紅點', seats: 4 };
export const PAR = 70;
const red = (c) => (c & 3) === 1 || (c & 3) === 2;
export function points(c) {
  const r = (c >> 2) + 1;
  if (!red(c)) return r === 1 ? ((c & 3) === 3 ? 30 : 40) : 0;
  return r === 1 ? 20 : r >= 9 ? 10 : r;
}
export const pairs = (a, b) => { const x = (a >> 2) + 1, y = (b >> 2) + 1; return x > 9 || y > 9 ? x === y : x + y === 10; };
function deal(s, rng) {
  let d;
  // 桌面若有三張以上只能跟自己配對的同點牌會撿不完，照慣例重發
  do d = shuffle(Array.from({ length: 52 }, (_, i) => i), rng); while ([4, 9, 10, 11, 12].some((r) => d.slice(24, 28).filter((c) => c >> 2 === r).length > 2));
  s.hands = [0, 1, 2, 3].map((i) => d.slice(i * 6, i * 6 + 6).sort((a, b) => a - b));
  Object.assign(s, { table: d.slice(24, 28), stock: d.slice(28), won: [[], [], [], []], turn: (s.round - 1) % 4, phase: 'play', pend: null, ready: [], log: [] });
}
export function create(rng, opt = {}) {
  const s = { opt: { rounds: 4, ...opt }, round: 1, scores: [0, 0, 0, 0], delta: null, over: null };
  deal(s, rng); return s;
}
export const actors = (s) => (s.over ? [] : s.phase === 'between' ? [0, 1, 2, 3].filter((i) => !s.ready.includes(i)) : [s.turn]);
export const result = (s) => s.over;
export function view(s, seat) {
  const v = clone(s);
  v.counts = s.hands.map((h) => h.length); v.stock = s.stock.length;
  if (s.phase !== 'between') v.hands = v.hands.map((h, i) => (i === seat ? h : null));
  return v;
}
export const targets = (table, c) => table.filter((t) => pairs(t, c));
function lay(s, seat, c, take, flip) {
  if (take === null) s.table.push(c); else { s.table = s.table.filter((x) => x !== take); s.won[seat].push(c, take); }
  s.log.push({ seat, c, take, flip }); if (s.log.length > 8) s.log.shift();
}
function next(s) {
  s.pend = null; s.phase = 'play'; s.turn = (s.turn + 1) % 4;
  if (s.hands.some((h) => h.length)) return;
  const sum = s.won.map((w) => w.reduce((a, c) => a + points(c), 0));
  s.sum = sum; s.delta = sum.map((x) => x - PAR);
  s.scores = s.scores.map((x, i) => x + s.delta[i]);
  s.phase = 'between'; s.ready = [];
  if (s.round >= s.opt.rounds) { const b = Math.max(...s.scores); s.over = { winners: [0, 1, 2, 3].filter((i) => s.scores[i] === b), reason: `${s.opt.rounds} 局結束`, scores: s.scores }; }
}
export function act(s, seat, m, rng) {
  must(actors(s).includes(seat), '還沒輪到你');
  if (s.phase === 'between') { s.ready.push(seat); if (s.ready.length === 4) { s.round++; deal(s, rng); } return; }
  const pick = (c) => { const o = targets(s.table, c); if (!o.length) return null; if (o.length === 1) return o[0]; must(o.includes(m?.take), '要選一張來配'); return m.take; };
  if (s.phase === 'pick') { lay(s, seat, s.pend, pick(s.pend), true); return next(s); }
  must(s.hands[seat].includes(m?.c), '你沒有這張牌');
  const take = pick(m.c);
  s.hands[seat] = s.hands[seat].filter((c) => c !== m.c);
  lay(s, seat, m.c, take, false);
  const c = s.stock.shift(), o = targets(s.table, c);
  if (o.length > 1) { s.pend = c; s.phase = 'pick'; return; }
  lay(s, seat, c, o[0] ?? null, true);
  next(s);
}
/** style：careful 不留紅牌給別人撿（0–1）、slip 恍神的機率 */
export function bot(v, seat, rng = Math.random, style = {}) {
  const { careful = 0.5, slip = 0 } = style;
  if (v.phase === 'between') return {};
  const top = (c) => targets(v.table, c).sort((a, b) => points(b) - points(a))[0];
  if (v.phase === 'pick') return { take: top(v.pend) };
  // 撿得到就撿最值錢的；撿不到就丟最沒價值、又不好配的
  const val = (c) => { const t = top(c); return t === undefined ? -20 - points(c) * careful * 2 : points(c) + points(t); };
  if (slip && rng() < slip) { const c = v.hands[seat][Math.floor(rng() * v.hands[seat].length)]; return { c, take: top(c) }; }
  const c = [...v.hands[seat]].sort((a, b) => val(b) - val(a))[0];
  return { c, take: top(c) };
}
