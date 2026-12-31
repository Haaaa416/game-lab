// 暗棋（台灣半盤）：8×4，32 顆棋全部蓋著。輪到你可以翻一顆，或走一步自己的棋。
// 棋子編號與象棋相同：1將 2士 3象 4馬 5車 6包 7卒，正紅負黑。
import { must, shuffle, clone } from './util.js';
export const meta = { id: 'darkchess', name: '暗棋', seats: 2 };
export const HIDDEN = 99;
const RANK = { 1: 7, 2: 6, 3: 5, 5: 4, 4: 3, 6: 2, 7: 1 };
export const VALUE = { 1: 60, 2: 50, 3: 25, 5: 14, 4: 9, 6: 22, 7: 5 };
export function create(rng, opt = {}) {
  const set = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 7, 7, 7];
  return { opt, b: shuffle([...set, ...set.map((x) => -x)], rng), h: Array(32).fill(true), color: 0, turn: 0, last: null, taken: [], quiet: 0, n: 0, over: null };
}
export const actors = (s) => (s.over ? [] : [s.turn]);
export const result = (s) => s.over;
export function view(s) { const v = clone(s); if (!s.over) v.b = v.b.map((p, i) => (s.h[i] ? HIDDEN : p)); return v; }
/** 某座位的顏色：1 紅、-1 黑、0 還沒決定 */
export const sideOf = (s, seat) => (seat ? -s.color : s.color);
const near = (i) => { const x = i % 8, o = []; if (x) o.push(i - 1); if (x < 7) o.push(i + 1); if (i > 7) o.push(i - 8); if (i < 24) o.push(i + 8); return o; };
const beats = (a, d) => { a = Math.abs(a); d = Math.abs(d); if (a === 1) return d !== 7; if (a === 7) return d === 1 || d === 7; return RANK[a] >= RANK[d]; };
/** b 裡蓋著的棋以 HIDDEN 表示 */
export function movesOf(b, sg) {
  const out = [];
  for (let i = 0; i < 32; i++) {
    const p = b[i];
    if (!p || p === HIDDEN || p * sg < 0) continue;
    for (const j of near(i)) { const q = b[j]; if (!q) out.push({ f: i, t: j }); else if (q !== HIDDEN && q * sg < 0 && Math.abs(p) !== 6 && beats(p, q)) out.push({ f: i, t: j }); }
    if (Math.abs(p) === 6) for (const d of [1, -1, 8, -8]) {
      let j = i, seen = 0;
      for (;;) {
        if ((d === 1 && j % 8 === 7) || (d === -1 && j % 8 === 0)) break;
        j += d;
        if (j < 0 || j > 31) break;
        if (!b[j]) continue;
        if (++seen === 2) { if (b[j] !== HIDDEN && b[j] * sg < 0) out.push({ f: i, t: j }); break; }
      }
    }
  }
  return out;
}
const masked = (s) => s.b.map((p, i) => (s.h[i] ? HIDDEN : p));
export function act(s, seat, m) {
  must(!s.over && seat === s.turn, '還沒輪到你');
  if (Number.isInteger(m?.flip)) {
    must(s.h[m.flip], '這顆已經翻開了');
    s.h[m.flip] = false; s.quiet = 0; s.last = { flip: m.flip };
    if (!s.color) s.color = Math.sign(s.b[m.flip]) * (seat ? -1 : 1);
  } else {
    must(s.color && movesOf(masked(s), sideOf(s, seat)).some((x) => x.f === m?.f && x.t === m?.t), '這步不合規則');
    if (s.b[m.t]) { s.taken.push(s.b[m.t]); s.quiet = 0; } else s.quiet++;
    s.b[m.t] = s.b[m.f]; s.b[m.f] = 0; s.last = { f: m.f, t: m.t };
  }
  s.n++; s.turn = 1 - seat;
  const foe = sideOf(s, 1 - seat);
  if (!s.b.some((p) => p * foe > 0)) s.over = { winners: [seat], reason: '對方的棋被吃光了' };
  else if (!s.h.some(Boolean) && !movesOf(s.b, foe).length) s.over = { winners: [seat], reason: '對方無路可走' };
  else if (s.quiet >= 50) s.over = { winners: [], reason: '連續五十步沒有吃子也沒有翻棋，和局' };
}
export function resign(s, seat) { if (!s.over) s.over = { winners: [1 - seat], reason: '對手認輸' }; }

function evalB(b, sg) {
  let v = 0;
  for (const p of b) if (p && p !== HIDDEN) v += VALUE[Math.abs(p)] * Math.sign(p) * sg;
  return v;
}
/** 把「翻別的棋」當成可以隨時停手的選項，所以下限是目前的靜態分數 */
function search(b, sg, d, al, be, canFlip) {
  const ev = evalB(b, sg);
  if (!d) return ev;
  const ms = movesOf(b, sg).sort((x, y) => (b[y.t] ? VALUE[Math.abs(b[y.t])] : 0) - (b[x.t] ? VALUE[Math.abs(b[x.t])] : 0));
  if (canFlip) { al = Math.max(al, ev); if (al >= be) return al; } else if (!ms.length) return -5000;
  for (const m of ms) {
    const c = b[m.t]; b[m.t] = b[m.f]; b[m.f] = 0;
    al = Math.max(al, -search(b, -sg, d - 1, -be, -al, canFlip));
    b[m.f] = b[m.t]; b[m.t] = c;
    if (al >= be) break;
  }
  return al;
}
export function bot(v, seat, rng = Math.random) {
  const b = v.b.slice(), hid = v.h.flatMap((x, i) => (x ? [i] : [])), rnd = (a) => a[Math.floor(rng() * a.length)], sg = sideOf(v, seat), lv = v.opt?.level ?? 1;
  if (!sg) return { flip: rnd(hid) };
  const now = evalB(b, sg), d = [1, 3, 5][lv];
  // 往最近的、吃得到的對手靠近；大棋不要自己走到剋星旁邊。只看最近的目標，才不會被兩個目標拉在中間繞圈
  const pull = (i, p) => {
    let k = 99, run = 0;
    b.forEach((q, j) => {
      if (!q || q === HIDDEN || q * sg > 0) return;
      const dist = Math.abs((i % 8) - (j % 8)) + Math.abs((i >> 3) - (j >> 3));
      if (Math.abs(p) !== 6 && beats(p, q)) k = Math.min(k, dist);
      if (dist < 3 && Math.abs(q) !== 6 && beats(q, p) && !beats(p, q)) run += 0.8;
    });
    return (k === 99 ? 0 : -k * 0.6) - run;
  };
  let best = -Infinity, pick = null;
  for (const m of movesOf(b, sg)) {
    const c = b[m.t], p = b[m.f], pre = pull(m.f, p); b[m.t] = p; b[m.f] = 0;
    const s = -search(b, -sg, d, -Infinity, Infinity, hid.length > 0) + (pull(m.t, p) - pre) + rng() * (lv ? 1 : 12);
    b[m.f] = p; b[m.t] = c;
    if (s > best) { best = s; pick = m; }
  }
  if (!hid.length) return pick;
  // 不動的話會不會被吃：若走一步明顯比較好就走，否則翻棋
  const stay = -search(b, -sg, d, -Infinity, Infinity, true);
  if (pick && best > stay + 3 && (best > now + 3 || stay < now - 3)) return pick;
  const safe = hid.filter((i) => !near(i).some((j) => b[j] && b[j] !== HIDDEN && b[j] * sg > 0 && Math.abs(b[j]) <= 2));
  return { flip: rnd(safe.length ? safe : hid) };
}
