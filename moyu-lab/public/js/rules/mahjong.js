// 台灣十六張麻將。
// 牌以種類編號：0–8 萬、9–17 筒、18–26 條、27–30 東南西北、31–33 中發白、34–41 花（春夏秋冬梅蘭竹菊）。
// 流程：turn(摸打) → claim(吃碰槓胡) → … → between(算台) → 下一局；莊家胡牌或流局連莊，最多連二。
import { must, shuffle, clone } from './util.js';

export const meta = { id: 'mahjong', name: '台灣麻將', seats: 4 };
export const WINDS = ['東', '南', '西', '北'];
const NUM = '一二三四五六七八九';
export const tileName = (t) => (t < 27 ? NUM[t % 9] + '萬筒條'[(t / 9) | 0] : t < 34 ? '東南西北中發白'[t - 27] : '春夏秋冬梅蘭竹菊'[t - 34]);
const BASE = 3, KEEP = 16, MAX_STREAK = 2;
const count = (a) => { const c = Array(34).fill(0); for (const t of a) c[t]++; return c; };
const canRun = (t) => t < 27 && t % 9 <= 6;

// ---- 胡牌判定 ----
function eatSets(c, need, i = 0) {
  if (!need) return true;
  while (i < 34 && !c[i]) i++;
  if (i >= 34) return false;
  if (c[i] >= 3) { c[i] -= 3; const ok = eatSets(c, need - 1, i); c[i] += 3; if (ok) return true; }
  if (canRun(i) && c[i + 1] && c[i + 2]) {
    c[i]--; c[i + 1]--; c[i + 2]--;
    const ok = eatSets(c, need - 1, i);
    c[i]++; c[i + 1]++; c[i + 2]++;
    if (ok) return true;
  }
  return false;
}
export function isWin(c, need) {
  for (let p = 0; p < 34; p++) if (c[p] >= 2) {
    c[p] -= 2; const ok = eatSets(c, need); c[p] += 2;
    if (ok) return true;
  }
  return false;
}
export function waits(hand, need) {
  const c = count(hand), out = [];
  for (let t = 0; t < 34; t++) if (c[t] < 4) { c[t]++; if (isWin(c, need)) out.push(t); c[t]--; }
  return out;
}
function decompose(c, need) {
  const out = [];
  const rec = (i, sets, pair) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { if (sets.length === need) out.push({ pair, sets: [...sets] }); return; }
    if (sets.length >= need) return;
    if (c[i] >= 3) { c[i] -= 3; sets.push({ k: 'pong', i }); rec(i, sets, pair); sets.pop(); c[i] += 3; }
    if (canRun(i) && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ k: 'chi', i });
      rec(i, sets, pair);
      sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
  };
  for (let p = 0; p < 34; p++) if (c[p] >= 2) { c[p] -= 2; rec(0, [], p); c[p] += 2; }
  return out;
}

/** 算台：回傳 [[名稱, 台數], …]。hand 為含胡牌張的手牌。 */
export function scoreHand({ hand, melds, flowers, win, self, seatWind, roundWind = 0, robKong, onKong, lastTile }) {
  const need = 5 - melds.length, c = count(hand), rest = hand.slice();
  rest.splice(rest.indexOf(win), 1);
  const wt = waits(rest, need);
  const open = melds.filter((m) => m.k !== 'ankong');
  let best = null;
  for (const d of decompose(c, need)) {
    const L = [], add = (n, t) => L.push([n, t]);
    const all = [...d.sets, ...melds.map((m) => ({ k: m.k === 'chi' ? 'chi' : 'pong', i: m.i }))];
    const pongs = all.filter((x) => x.k === 'pong').map((x) => x.i);
    const has = (i) => pongs.includes(i);
    const kinds = [...hand, ...melds.map((m) => m.i)];
    const suits = new Set(kinds.filter((t) => t < 27).map((t) => (t / 9) | 0)), honor = kinds.some((t) => t >= 27);
    const full = !open.length;
    if (full && self) add('門清自摸', 3); else if (full) add('門清', 1); else if (self) add('自摸', 1);
    // 大牌
    const dragons = [31, 32, 33].filter(has).length, winds = [27, 28, 29, 30].filter(has).length;
    if (!suits.size) add('字一色', 16);
    else if (suits.size === 1) add(honor ? '混一色' : '清一色', honor ? 4 : 8);
    if (dragons === 3) add('大三元', 8);
    else if (dragons === 2 && d.pair >= 31) add('小三元', 4);
    else for (const i of [31, 32, 33]) if (has(i)) add(tileName(i), 1);
    if (winds === 4) add('大四喜', 16);
    else if (winds === 3 && d.pair >= 27 && d.pair <= 30) add('小四喜', 8);
    else {
      if (has(27 + roundWind)) add('圈風' + WINDS[roundWind], 1);
      if (has(27 + seatWind)) add('門風' + WINDS[seatWind], 1);
    }
    if (pongs.length === 5) add('碰碰胡', 4);
    // 暗刻：放槍胡進來的那張若只能補成刻子，不算暗刻
    let dark = d.sets.filter((x) => x.k === 'pong').length + melds.filter((m) => m.k === 'ankong').length;
    if (!self && d.sets.some((x) => x.k === 'pong' && x.i === win) && !d.sets.some((x) => x.k === 'chi' && win >= x.i && win <= x.i + 2)) dark--;
    if (dark >= 3) add(['三暗刻', '四暗刻', '五暗刻'][dark - 3], [2, 5, 8][dark - 3]);
    // 平胡：全順子、無字無花、非自摸、兩面聽
    const two = d.sets.some((x) => x.k === 'chi' && ((x.i === win && x.i % 9 !== 6) || (x.i + 2 === win && x.i % 9 !== 0)));
    if (!pongs.length && !honor && !flowers.length && !self && two && wt.length >= 2) add('平胡', 2);
    if (open.length === 5 && !self) add('全求人', 2); else if (wt.length === 1) add('獨聽', 1);
    for (const [a, n] of [[34, '四季花槓'], [38, '四君子花槓']]) {
      if ([0, 1, 2, 3].every((k) => flowers.includes(a + k))) add(n, 2);
      else if (flowers.includes(a + seatWind)) add('正花' + tileName(a + seatWind), 1);
    }
    if (robKong) add('搶槓', 1);
    if (onKong && self) add('槓上開花', 1);
    if (lastTile) add(self ? '海底撈月' : '河底撈魚', 1);
    const sum = L.reduce((a, x) => a + x[1], 0);
    if (!best || sum > best.sum) best = { sum, list: L };
  }
  return best;
}

// ---- 牌局流程 ----
function deal(s, rng) {
  const wall = [];
  for (let t = 0; t < 34; t++) for (let k = 0; k < 4; k++) wall.push(t);
  for (let t = 34; t < 42; t++) wall.push(t);
  shuffle(wall, rng);
  Object.assign(s, {
    wall, hands: [[], [], [], []], melds: [[], [], [], []], flowers: [[], [], [], []], rivers: [[], [], [], []],
    turn: s.dealer, phase: 'turn', drawn: null, drew: false, onKong: false, last: null, claims: null, end: null, ready: [], note: null,
  });
  for (let i = 0; i < 4; i++) s.hands[i] = wall.splice(0, 16);
  for (let k = 0; k < 4; k++) {
    const p = (s.dealer + k) % 4;
    for (let i = 0; i < s.hands[p].length;) {
      if (s.hands[p][i] >= 34) { s.flowers[p].push(s.hands[p][i]); s.hands[p][i] = wall.pop(); } else i++;
    }
    s.hands[p].sort((a, b) => a - b);
  }
  draw(s, s.dealer);
}
export function create(rng, opt = {}) {
  const s = { opt, dealer: 0, streak: 0, handNo: 1, scores: [0, 0, 0, 0], over: null };
  deal(s, rng);
  return s;
}
function draw(s, p, fromBack = false) {
  if (s.wall.length <= KEEP) return drawGame(s);
  let t = fromBack ? s.wall.pop() : s.wall.shift();
  while (t >= 34) {
    s.flowers[p].push(t);
    if (s.wall.length <= KEEP) return drawGame(s);
    t = s.wall.pop();
  }
  s.hands[p].push(t);
  Object.assign(s, { turn: p, phase: 'turn', drawn: t, drew: true, onKong: fromBack, claims: null });
}
function drawGame(s) { s.end = { draw: true, delta: [0, 0, 0, 0] }; endHand(s, true); }
function endHand(s, dealerStays) {
  s.phase = 'between'; s.ready = []; s.claims = null;
  s.scores = s.scores.map((x, i) => x + s.end.delta[i]);
  s.stay = dealerStays && s.streak < MAX_STREAK;
  if (!s.stay && s.dealer === 3) {
    const best = Math.max(...s.scores);
    s.over = { winners: [0, 1, 2, 3].filter((i) => s.scores[i] === best), reason: '東風圈結束', scores: s.scores };
  }
}
function win(s, p, tile, from, robKong = false) {
  const self = from === p;
  const hand = self ? s.hands[p] : [...s.hands[p], tile];
  const r = scoreHand({
    hand, melds: s.melds[p], flowers: s.flowers[p], win: tile, self, seatWind: (p - s.dealer + 4) % 4,
    robKong, onKong: s.onKong, lastTile: s.wall.length <= KEEP,
  });
  const extra = 1 + 2 * s.streak, delta = [0, 0, 0, 0];
  for (const q of self ? [0, 1, 2, 3].filter((i) => i !== p) : [from]) {
    const v = BASE + r.sum + (p === s.dealer || q === s.dealer ? extra : 0);
    delta[q] -= v; delta[p] += v;
  }
  const list = [...r.list];
  if (p === s.dealer || self || from === s.dealer) list.push([s.streak ? `莊家連${s.streak}拉${s.streak}` : '莊家', extra, p === s.dealer ? '' : '只算莊家付的部分']);
  if (!self) { s.hands[p].push(tile); s.hands[p].sort((a, b) => a - b); }
  s.end = { winner: p, from, tile, list, delta, self };
  endHand(s, p === s.dealer);
}

const needOf = (s, p) => 5 - s.melds[p].length;
/** 某座位目前能做的動作 */
export function options(s, p) {
  if (s.over) return [];
  if (s.phase === 'between') return s.ready.includes(p) ? [] : [{ t: 'next' }];
  const h = s.hands[p];
  if (s.phase === 'turn') {
    if (p !== s.turn) return [];
    const o = [], c = count(h);
    if (s.drew) {
      if (isWin(c, needOf(s, p))) o.push({ t: 'hu' });
      if (s.wall.length > KEEP) for (let i = 0; i < 34; i++) {
        if (c[i] === 4) o.push({ t: 'ankong', i });
        if (c[i] && s.melds[p].some((m) => m.k === 'pong' && m.i === i)) o.push({ t: 'addkong', i });
      }
    }
    for (let i = 0; i < 34; i++) if (c[i]) o.push({ t: 'discard', i });
    return o;
  }
  return s.claims?.opts[p] && !s.claims.ans[p] ? s.claims.opts[p] : [];
}
export const actors = (s) => (s.over ? [] : s.phase === 'turn' ? [s.turn] : [0, 1, 2, 3].filter((p) => options(s, p).length));
export const result = (s) => s.over;

function openClaims(s, from, tile, robOnly) {
  const opts = [null, null, null, null];
  for (let k = 1; k < 4; k++) {
    const p = (from + k) % 4, c = count(s.hands[p]), o = [];
    c[tile]++;
    if (isWin(c, needOf(s, p))) o.push({ t: 'hu' });
    c[tile]--;
    if (!robOnly && s.wall.length > KEEP) {
      if (c[tile] >= 2) o.push({ t: 'pong' });
      if (c[tile] === 3) o.push({ t: 'kong' });
      if (k === 1 && tile < 27) for (let a = tile - 2; a <= tile; a++) {
        if (a >= 0 && canRun(a) && ((a / 9) | 0) === ((tile / 9) | 0) && [a, a + 1, a + 2].every((x) => x === tile || c[x])) o.push({ t: 'chi', i: a });
      }
    }
    if (o.length) opts[p] = [...o, { t: 'pass' }];
  }
  return opts.some(Boolean) ? { from, tile, opts, ans: [null, null, null, null], rob: robOnly } : null;
}
function resolve(s) {
  const { from, tile, opts, ans, rob } = s.claims;
  const order = [1, 2, 3].map((k) => (from + k) % 4), rank = { hu: 3, kong: 2, pong: 2, chi: 1, pass: 0 };
  // 還有人沒回應，而且他的選項可能優先於已知的回應時要等
  const bestKnown = Math.max(0, ...ans.map((a) => (a ? rank[a.t] : 0)));
  if (order.some((p) => opts[p] && !ans[p] && Math.max(...opts[p].map((o) => rank[o.t])) >= bestKnown)) return;
  s.claims = null;
  let p = order.find((q) => ans[q]?.t === 'hu');
  if (p !== undefined) {
    if (rob) { const m = s.melds[from].find((x) => x.k === 'kong' && x.i === tile); m.k = 'pong'; } else s.rivers[from].pop();
    return win(s, p, tile, from, !!rob);
  }
  if (rob) return draw(s, from, true);
  p = order.find((q) => rank[ans[q]?.t] === 2) ?? order.find((q) => ans[q]?.t === 'chi');
  if (p === undefined) return draw(s, order[0]);
  const a = ans[p], h = s.hands[p];
  s.rivers[from].pop();
  const take = a.t === 'chi' ? [a.i, a.i + 1, a.i + 2].filter((x) => x !== tile) : Array(a.t === 'kong' ? 3 : 2).fill(tile);
  for (const x of take) h.splice(h.indexOf(x), 1);
  s.melds[p].push({ k: a.t, i: a.t === 'chi' ? a.i : tile, from, got: tile });
  s.note = { p, t: a.t, n: (s.note?.n || 0) + 1 };
  if (a.t === 'kong') return draw(s, p, true);
  Object.assign(s, { turn: p, phase: 'turn', drawn: null, drew: false, onKong: false });
}

export function act(s, p, m, rng) {
  const o = options(s, p).find((x) => x.t === m?.t && (x.i === undefined || x.i === m.i));
  must(o, '現在不能這樣做');
  const h = s.hands[p];
  if (o.t === 'next') {
    s.ready.push(p);
    if (s.ready.length === 4) {
      if (s.stay) s.streak++; else { s.dealer++; s.streak = 0; }
      s.handNo++;
      deal(s, rng);
    }
  } else if (s.phase === 'claim') {
    s.claims.ans[p] = o;
    resolve(s);
  } else if (o.t === 'hu') win(s, p, s.drawn, p);
  else if (o.t === 'discard') {
    h.splice(h.lastIndexOf(o.i), 1);
    h.sort((a, b) => a - b);
    s.rivers[p].push(o.i);
    s.last = { p, tile: o.i };
    Object.assign(s, { drawn: null, drew: false, onKong: false });
    s.claims = openClaims(s, p, o.i, false);
    if (s.claims) s.phase = 'claim'; else draw(s, (p + 1) % 4);
  } else if (o.t === 'ankong') {
    s.hands[p] = h.filter((x) => x !== o.i).sort((a, b) => a - b);
    s.melds[p].push({ k: 'ankong', i: o.i });
    s.note = { p, t: 'ankong', n: (s.note?.n || 0) + 1 };
    draw(s, p, true);
  } else {
    h.splice(h.indexOf(o.i), 1); h.sort((a, b) => a - b);
    s.melds[p].find((x) => x.k === 'pong' && x.i === o.i).k = 'kong';
    s.note = { p, t: 'addkong', n: (s.note?.n || 0) + 1 };
    s.drawn = null; s.drew = false;
    s.claims = openClaims(s, p, o.i, true);
    if (s.claims) s.phase = 'claim'; else draw(s, p, true);
  }
}

export function view(s, seat) {
  const v = clone(s);
  v.wall = s.wall.length - KEEP;
  v.counts = s.hands.map((h) => h.length);
  v.legal = options(s, seat);
  if (v.claims) v.claims = { from: s.claims.from, tile: s.claims.tile, rob: s.claims.rob };
  if (s.phase !== 'between') {
    v.hands = v.hands.map((h, i) => (i === seat ? h : null));
    if (s.turn !== seat) v.drawn = null;
    v.melds = v.melds.map((ms, i) => ms.map((m) => (m.k === 'ankong' && i !== seat ? { k: 'ankong', i: -1 } : m)));
  }
  return v;
}

// ---- 電腦：向聽數 + 進張數 ----
const memo = new Map();
/** 一門花色的最佳拆法：結果[有無將眼][面子數] = 最多搭子數（-1 表示做不到） */
function suitTable(c, run) {
  const k = c.join('') + run;
  const hit = memo.get(k);
  if (hit) return hit;
  const best = [Array(6).fill(-1), Array(6).fill(-1)];
  const a = c.slice(), n = a.length;
  const rec = (i, m, t, pr) => {
    while (i < n && !a[i]) i++;
    if (m <= 5 && t > best[pr][m]) best[pr][m] = t;
    if (i >= n) return;
    if (a[i] >= 3 && m < 5) { a[i] -= 3; rec(i, m + 1, t, pr); a[i] += 3; }
    if (run && i + 2 < n && a[i + 1] && a[i + 2] && m < 5) { a[i]--; a[i + 1]--; a[i + 2]--; rec(i, m + 1, t, pr); a[i]++; a[i + 1]++; a[i + 2]++; }
    if (a[i] >= 2) { a[i] -= 2; rec(i, m, t + 1, pr); if (!pr) rec(i, m, t, 1); a[i] += 2; }
    if (run && i + 1 < n && a[i + 1]) { a[i]--; a[i + 1]--; rec(i, m, t + 1, pr); a[i]++; a[i + 1]++; }
    if (run && i + 2 < n && a[i + 2]) { a[i]--; a[i + 2]--; rec(i, m, t + 1, pr); a[i]++; a[i + 2]++; }
    const z = a[i]; a[i] = 0; rec(i + 1, m, t, pr); a[i] = z;
  };
  rec(0, 0, 0, 0);
  if (memo.size > 60000) memo.clear();
  memo.set(k, best);
  return best;
}
/** 向聽數：-1 胡、0 聽 */
export function shanten(c, need) {
  let cur = [[0, -1, -1, -1, -1, -1], [-1, -1, -1, -1, -1, -1]];
  for (const [a, b, run] of [[0, 9, 1], [9, 18, 1], [18, 27, 1], [27, 34, 0]]) {
    const tb = suitTable(c.slice(a, b), run), nx = [Array(6).fill(-1), Array(6).fill(-1)];
    for (let p = 0; p < 2; p++) for (let m = 0; m < 6; m++) if (cur[p][m] >= 0) {
      for (let q = 0; p + q < 2; q++) for (let k = 0; m + k < 6; k++) if (tb[q][k] >= 0) nx[p + q][m + k] = Math.max(nx[p + q][m + k], cur[p][m] + tb[q][k]);
    }
    cur = nx;
  }
  let best = 99;
  for (let p = 0; p < 2; p++) for (let m = 0; m <= need; m++) if (cur[p][m] >= 0) best = Math.min(best, 2 * (need - m) - Math.min(cur[p][m], need - m) - p);
  return best;
}
function visible(v, seat) {
  const c = count(v.hands[seat]);
  v.rivers.flat().forEach((t) => c[t]++);
  for (const m of v.melds.flat()) {
    if (m.i < 0) continue;
    if (m.k === 'chi') { c[m.i]++; c[m.i + 1]++; c[m.i + 2]++; } else c[m.i] += m.k === 'pong' ? 3 : 4;
  }
  return c;
}
/** 建議打哪一張；玩家的「提示」按鈕也用這個 */
export function bestDiscard(hand, need, seen) {
  const c = count(hand);
  let best = null;
  for (let t = 0; t < 34; t++) {
    if (!c[t]) continue;
    c[t]--;
    const sh = shanten(c, need);
    if (!best || sh <= best.sh) {
      let uke = 0;
      for (let d = 0; d < 34; d++) {
        const left = 4 - seen[d];
        if (left <= 0) continue;
        c[d]++; if (shanten(c, need) < sh) uke += left; c[d]--;
      }
      const edge = t >= 27 ? 3 : Math.abs((t % 9) - 4) / 2;
      const val = uke + edge * 0.3;
      if (!best || sh < best.sh || val > best.val) best = { t, sh, val, uke };
    }
    c[t]++;
  }
  return best;
}
/** 這張牌有多危險（0–1.3）：有人打過、或場上幾乎看光的牌比較安全 */
export function danger(v, t, seen) {
  if (v.rivers.some((r) => r.slice(-6).includes(t)) || seen[t] >= 4) return 0;
  const base = t >= 27 ? 1.1 : [0, 8].includes(t % 9) ? 0.7 : [1, 7].includes(t % 9) ? 0.95 : 1.2;
  return base * (1 - (seen[t] - 1) * 0.25);
}
/** 有沒有人看起來快胡了：亮出三組以上，或牌快摸完了 */
const alarm = (v, seat) => Math.max(...v.melds.map((m, i) => (i === seat ? 0 : m.length >= 4 ? 1 : m.length === 3 ? 0.75 : m.length === 2 ? 0.4 : 0)), v.wall < 24 ? 0.7 : 0);
/**
 * style（0–1，全部可省略）：claim 愛吃碰、defend 會防守、big 愛做同一門花色的大牌、slip 恍神亂打的機率
 */
export function bot(v, seat, rng = Math.random, style = {}) {
  const { claim = 0, defend = 0.35, big = 0, slip = 0 } = style, L = v.legal;
  if (L[0]?.t === 'next') return L[0];
  const hu = L.find((o) => o.t === 'hu');
  if (hu) return hu;
  const hand = v.hands[seat], need = 5 - v.melds[seat].length, c = count(hand);
  // 主花色：手牌加上亮出來的牌裡最多的那一門
  const suits = [0, 0, 0];
  for (const t of [...hand, ...v.melds[seat].flatMap((m) => [m.i, m.i, m.i])]) if (t < 27) suits[(t / 9) | 0]++;
  const main = suits.indexOf(Math.max(...suits)), going = big > 0 && suits[main] >= 9.5 - big * 1.5;
  const off = (t) => t < 27 && ((t / 9) | 0) !== main;
  if (v.phase === 'turn') {
    const ds = L.filter((o) => o.t === 'discard');
    if (slip && rng() < slip) return ds[Math.floor(rng() * ds.length)];
    const seen = visible(v, seat), b = bestDiscard(hand, need, seen);
    for (const o of L) if (o.t === 'ankong' || o.t === 'addkong') {
      const d = c.slice(); d[o.i] = o.t === 'ankong' ? 0 : d[o.i] - 1;
      if (shanten(d, need - (o.t === 'ankong' ? 1 : 0)) <= b.sh) return o;
    }
    const risk = alarm(v, seat) * defend;
    if (!going && risk < 0.1) return { t: 'discard', i: b.t };
    // 向聽數、進張、危險度、花色一起打分數
    let best = -Infinity, pick = b.t;
    for (const { i } of ds) {
      c[i]--;
      const sh = shanten(c, need);
      let uke = 0;
      if (sh <= b.sh + (going ? 2 : 0)) for (let t = 0; t < 34; t++) { const left = 4 - seen[t]; if (left > 0) { c[t]++; if (shanten(c, need) < sh) uke += left; c[t]--; } }
      c[i]++;
      const s = -sh * (going ? 30 - 15 * big : 30) + uke - danger(v, i, seen) * risk * (b.sh <= 0 ? 10 + 40 * defend * defend : b.sh === 1 ? 70 : 130) + (going && off(i) ? 32 * big : 0);
      if (s > best) { best = s; pick = i; }
    }
    return { t: 'discard', i: pick };
  }
  const now = shanten(c, need), x = v.claims.tile;
  // 死守型：離聽牌還遠就不亮牌，留著安全牌
  if (!claim && now > 1) return { t: 'pass' };
  let pick = { t: 'pass' }, best = now;
  for (const o of L) {
    if (o.t === 'pass' || (going && off(x))) continue;
    const d = c.slice();
    if (o.t === 'chi') { for (const k of [o.i, o.i + 1, o.i + 2]) if (k !== x) d[k]--; } else d[x] -= o.t === 'pong' ? 2 : 3;
    let sh = 99;
    if (o.t === 'kong') sh = shanten(d, need - 1);
    else for (let t = 0; t < 34; t++) if (d[t]) { d[t]--; sh = Math.min(sh, shanten(d, need - 1)); d[t]++; }
    // 愛碰的人就算沒有比較快也會碰
    const itch = o.t === 'pong' && sh <= now + (claim > 0.7 ? 1 : 0) && rng() < claim;
    if (sh < best || (o.t === 'kong' && sh <= best) || (itch && pick.t === 'pass')) { best = Math.min(best, sh); pick = o; }
  }
  return pick;
}
