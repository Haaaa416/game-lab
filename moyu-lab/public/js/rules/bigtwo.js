// 大老二（台灣玩法）。牌編號 0–51：點數 = c>>2（0 是 3 … 12 是 2），花色 = c&3（梅花<方塊<紅心<黑桃）。
import { must, shuffle, clone } from './util.js';

export const meta = { id: 'bigtwo', name: '大老二', seats: 4 };
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const SUITS = ['♣', '♦', '♥', '♠'];
export const TYPES = { single: '單張', pair: '對子', straight: '順子', full: '葫蘆', four: '鐵支', sf: '同花順' };
const rk = (c) => c >> 2;
// 由小到大：A2345、34567 … 10JQKA、23456
const STRAIGHTS = [[11, 12, 0, 1, 2], ...Array.from({ length: 8 }, (_, r) => [r, r + 1, r + 2, r + 3, r + 4]), [0, 1, 2, 3, 12]];

export function classify(cards) {
  const c = [...cards].sort((a, b) => a - b), n = c.length;
  if (n === 1) return { type: 'single', key: c[0] };
  if (n === 2) return rk(c[0]) === rk(c[1]) ? { type: 'pair', key: c[1] } : null;
  if (n !== 5) return null;
  const cnt = {};
  for (const x of c) cnt[rk(x)] = (cnt[rk(x)] || 0) + 1;
  const ent = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
  if (ent[0][1] === 4) return { type: 'four', key: +ent[0][0] };
  if (ent[0][1] === 3 && ent[1][1] === 2) return { type: 'full', key: +ent[0][0] };
  if (ent.length !== 5) return null;
  const i = STRAIGHTS.findIndex((s) => s.every((r) => cnt[r]));
  if (i < 0) return null;
  const top = c.find((x) => rk(x) === STRAIGHTS[i][4]);
  return { type: c.every((x) => (x & 3) === (c[0] & 3)) ? 'sf' : 'straight', key: i * 4 + (top & 3) };
}
export function beats(a, b) {
  if (!a) return false;
  if (!b) return true;
  if (a.type === b.type) return a.key > b.key;
  if (a.type === 'sf') return true;
  return a.type === 'four' && b.type !== 'sf';
}

function deal(s, rng) {
  const d = shuffle(Array.from({ length: 52 }, (_, i) => i), rng);
  s.hands = [0, 1, 2, 3].map((i) => d.slice(i * 13, i * 13 + 13).sort((a, b) => a - b));
  s.turn = s.hands.findIndex((h) => h.includes(0));
  Object.assign(s, { last: null, passes: 0, first: true, seen: [], phase: 'play', shown: [null, null, null, null], ready: [] });
}
export function create(rng, opt = {}) {
  const s = { opt: { rounds: 3, ...opt }, round: 1, scores: [0, 0, 0, 0], delta: null, over: null };
  deal(s, rng);
  return s;
}
export const actors = (s) => (s.over ? [] : s.phase === 'between' ? [0, 1, 2, 3].filter((i) => !s.ready.includes(i)) : [s.turn]);
export const result = (s) => s.over;
export function view(s, seat) {
  const v = clone(s);
  v.counts = s.hands.map((h) => h.length);
  if (s.phase === 'play') v.hands = v.hands.map((h, i) => (i === seat ? h : null));
  return v;
}
export function act(s, seat, m, rng) {
  must(actors(s).includes(seat), '還沒輪到你');
  if (s.phase === 'between') {
    s.ready.push(seat);
    if (s.ready.length === 4) { s.round++; deal(s, rng); }
    return;
  }
  if (m?.pass) {
    must(s.last, '這一輪由你先出，不能 PASS');
    s.shown[seat] = 'pass';
    if (++s.passes === 3) { s.last = null; s.passes = 0; s.shown = [null, null, null, null]; }
    s.turn = (seat + 1) % 4;
    return;
  }
  const cards = m?.cards;
  must(Array.isArray(cards) && cards.length && new Set(cards).size === cards.length && cards.every((c) => s.hands[seat].includes(c)), '選的牌不對');
  const k = classify(cards);
  must(k, '這不是能出的牌型');
  must(!s.first || cards.includes(0), '第一手要包含梅花 3');
  must(beats(k, s.last?.k), '壓不過桌上的牌');
  s.hands[seat] = s.hands[seat].filter((c) => !cards.includes(c));
  s.last = { seat, cards: [...cards].sort((a, b) => a - b), k };
  s.shown[seat] = s.last.cards;
  (s.seen ||= []).push(...cards);
  s.passes = 0; s.first = false;
  s.turn = (seat + 1) % 4;
  if (!s.hands[seat].length) finish(s, seat);
}
function finish(s, w) {
  const pen = s.hands.map((h) => h.length * (h.length === 13 ? 3 : h.length >= 10 ? 2 : 1));
  s.delta = pen.map((p) => -p);
  s.delta[w] = pen.reduce((a, b) => a + b, 0);
  s.scores = s.scores.map((x, i) => x + s.delta[i]);
  s.roundWinner = w;
  s.phase = 'between'; s.ready = [];
  if (s.round >= s.opt.rounds) {
    const best = Math.max(...s.scores);
    s.over = { winners: [0, 1, 2, 3].filter((i) => s.scores[i] === best), reason: `${s.opt.rounds} 局結束`, scores: s.scores };
  }
}

/** 列出手牌中能出的牌組（五張牌型取代表性的組合，不窮舉每一種花色） */
export function plays(hand, last, first) {
  const h = [...hand].sort((a, b) => a - b), by = Array.from({ length: 13 }, () => []);
  for (const c of h) by[rk(c)].push(c);
  const out = h.map((c) => [c]);
  for (const g of by) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) out.push([g[i], g[j]]);
  for (const s of STRAIGHTS) {
    if (s.every((r) => by[r].length)) for (const top of by[s[4]]) out.push([...s.slice(0, 4).map((r) => by[r][0]), top]);
    for (let u = 0; u < 4; u++) if (s.every((r) => h.includes(r * 4 + u))) out.push(s.map((r) => r * 4 + u));
  }
  for (const g of by) {
    if (g.length >= 3) for (const p of by) if (p !== g && p.length >= 2) out.push([...g.slice(0, 3), p[0], p[1]]);
    if (g.length === 4) for (const p of by) if (p !== g && p.length) out.push([...g, p[0]]);
  }
  return out.map((cards) => ({ cards, k: classify(cards) }))
    .filter((p) => p.k && beats(p.k, last?.k) && (!first || p.cards.includes(0)));
}
/** 依「拆牌代價」排序，最划算的在前；提示按鈕也用這個 */
export function ranked(hand, last, first) {
  const cnt = Array(13).fill(0);
  for (const c of hand) cnt[rk(c)]++;
  const cost = ({ cards, k }) => {
    let v = 0;
    const used = {};
    for (const c of cards) { used[rk(c)] = (used[rk(c)] || 0) + 1; v += rk(c) === 12 ? 9 : rk(c) === 11 ? 3 : rk(c) * 0.25; }
    for (const [r, n] of Object.entries(used)) if (cnt[r] > n) v += cnt[r] === 4 ? 12 : 4;
    if (k.type === 'four' || k.type === 'sf') v += 14;
    return v - cards.length * (last ? 0 : 3.2);
  };
  return plays(hand, last, first).map((p) => ({ ...p, cost: cost(p) })).sort((a, b) => a.cost - b.cost || a.k.key - b.k.key);
}
/** style：brave 敢搶（0–1，愈高愈捨得出大牌）、memory 會記牌、slip 恍神的機率 */
export function bot(v, seat, rng = Math.random, style = {}) {
  const { brave = 0.4, memory = 0, slip = 0 } = style;
  if (v.phase === 'between') return {};
  const hand = v.hands[seat], list = ranked(hand, v.last, v.first);
  const win = list.find((p) => p.cards.length === hand.length);
  if (win) return { cards: win.cards };
  if (!list.length) return { pass: true };
  if (slip && rng() < slip) return v.last && rng() < 0.4 ? { pass: true } : { cards: list[Math.floor(rng() * Math.min(5, list.length))].cards };
  if (memory && v.last && v.seen) {
    // 記牌：這手出下去沒有人壓得過，等於拿回出牌權，比較值得
    const out = Array.from({ length: 52 }, (_, i) => i).filter((c) => !v.seen.includes(c) && !hand.includes(c)), top = Math.max(-1, ...out);
    for (const p of list) if (p.cards.length < 3 && p.k.key > top) p.cost -= 7 * memory;
    list.sort((a, b) => a.cost - b.cost);
  }
  const danger = Math.min(...v.counts.filter((_, i) => i !== seat));
  const next = v.counts[(seat + 1) % 4];
  // 下家剩一張時，單張一定頂最大
  if (next === 1 && (!v.last || v.last.k.type === 'single')) {
    const multi = v.last ? null : list.find((p) => p.cards.length > 1);
    if (multi) return { cards: multi.cards };
    const s = list.filter((p) => p.cards.length === 1).sort((a, b) => b.k.key - a.k.key)[0];
    if (s) return { cards: s.cards };
  }
  if (v.last && danger > 4 && hand.length > 5 && list[0].cost > 7 + brave * 10) return { pass: true };
  return { cards: list[0].cards };
}
