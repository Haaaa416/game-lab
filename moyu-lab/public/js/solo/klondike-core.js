// 接龍（Klondike）。牌 = 點數*4+花色；點數 0＝A，花色 梅花 方塊 紅心 黑桃。
import { shuffle } from '../rules/util.js';
const red = (c) => (c & 3) === 1 || (c & 3) === 2;
export function create(draw = 1, rng = Math.random) {
  const d = shuffle(Array.from({ length: 52 }, (_, i) => i), rng), cols = [];
  for (let i = 0; i < 7; i++) { const a = d.splice(0, i + 1); cols.push({ up: [a.pop()], down: a }); }
  return { draw, stock: d, waste: [], home: [0, 0, 0, 0], cols, moves: 0 };
}
/** 堆名：'w' 棄牌、'h0'…'h3' 收牌區、'c0'…'c6' 牌堆；n 是從上面數來拿幾張 */
export function take(g, from, n = 1) {
  if (from === 'w') return g.waste.length ? [g.waste.at(-1)] : [];
  if (from[0] === 'h') { const u = +from[1]; return g.home[u] ? [(g.home[u] - 1) * 4 + u] : []; }
  const up = g.cols[+from[1]].up; return up.length >= n ? up.slice(-n) : [];
}
export function fits(g, cards, to) {
  if (!cards.length) return false;
  const c = cards[0];
  if (to[0] === 'h') return cards.length === 1 && (c & 3) === +to[1] && c >> 2 === g.home[c & 3];
  const col = g.cols[+to[1]], t = col.up.at(-1);
  return t === undefined ? !col.down.length && c >> 2 === 12 : red(t) !== red(c) && t >> 2 === (c >> 2) + 1;
}
export function move(g, from, n, to) {
  const cs = take(g, from, n);
  if (from === to || !fits(g, cs, to)) return false;
  if (from === 'w') g.waste.pop(); else if (from[0] === 'h') g.home[+from[1]]--; else { const c = g.cols[+from[1]]; c.up.splice(-n); if (!c.up.length && c.down.length) c.up.push(c.down.pop()); }
  if (to[0] === 'h') g.home[+to[1]]++; else g.cols[+to[1]].up.push(...cs);
  g.moves++; return true;
}
export function deal(g) {
  if (g.stock.length) g.waste.push(...g.stock.splice(-g.draw).reverse()); else if (g.waste.length) { g.stock = g.waste.reverse(); g.waste = []; } else return false;
  g.moves++; return true;
}
/** 點一下自動找位置：先收牌區，再找牌堆（不做沒有意義的搬動） */
export function auto(g, from, n) {
  const cs = take(g, from, n);
  if (!cs.length) return null;
  if (n === 1 && from[0] !== 'h' && fits(g, cs, 'h' + (cs[0] & 3))) return 'h' + (cs[0] & 3);
  const own = from[0] === 'c' ? g.cols[+from[1]] : null, all = own && own.up.length === n && !own.down.length;
  const o = [0, 1, 2, 3, 4, 5, 6].map((i) => 'c' + i).filter((t) => t !== from && fits(g, cs, t) && !(all && !g.cols[+t[1]].up.length));
  return o.sort((a, b) => g.cols[+b[1]].up.length - g.cols[+a[1]].up.length)[0] || null;
}
export const won = (g) => g.home.every((n) => n === 13);
export const canFinish = (g) => !won(g) && !g.stock.length && !g.waste.length && g.cols.every((c) => !c.down.length);
export function finishStep(g) { for (let i = 0; i < 7; i++) { const c = g.cols[i].up.at(-1); if (c !== undefined && move(g, 'c' + i, 1, 'h' + (c & 3))) return true; } return false; }

const sum = (g) => g.home.reduce((a, b) => a + b), hidden = (g) => g.cols.reduce((n, c) => n + c.down.length, 0);
const dup = (g) => ({ draw: g.draw, stock: g.stock.slice(), waste: g.waste.slice(), home: g.home.slice(), cols: g.cols.map((c) => ({ up: c.up.slice(), down: c.down.slice() })), moves: 0 });
// 一次翻一張時，翻到第幾張不影響之後拿得到什麼，所以不算進局面裡，要看的局面少很多
const key = (g) => `${[...g.waste, ...g.stock.slice().reverse()].join()}${g.draw > 1 ? '/' + g.waste.length : ''}|${g.home}|${g.cols.map((c) => c.up.join()).sort().join('|')}`;
/** 收了不會後悔的牌：另外兩個異色都已經收到差不多的點數 */
const safe = (g, c) => { const r = c >> 2, o = red(c) ? [0, 3] : [1, 2]; return r < 2 || o.every((u) => g.home[u] >= r); };
function moves(g, w = true) {
  const o = [], to = [0, 1, 2, 3, 4, 5, 6].map((i) => 'c' + i);
  const add = (from, n) => { const cs = take(g, from, n); if (n === 1 && from[0] !== 'h' && fits(g, cs, 'h' + (cs[0] & 3))) o.push([from, 1, 'h' + (cs[0] & 3)]); let empty = false; for (const t of to) { if (t === from || !fits(g, cs, t)) continue; if (!g.cols[+t[1]].up.length) { if (empty || (from[0] === 'c' && !g.cols[+from[1]].down.length && g.cols[+from[1]].up.length === n)) continue; empty = true; } o.push([from, n, t]); } };
  g.cols.forEach((c, i) => { for (let n = c.up.length; n > 0; n--) add('c' + i, n); });
  if (w && g.waste.length) add('w', 1);
  for (let u = 0; u < 4; u++) if (g.home[u]) add('h' + u, 1);
  return o;
}
const unroll = (p) => { const o = []; for (; p; p = p[1]) o.unshift(...p[0]); return o; };
/**
 * 提示：往前找最近的「有進展」——翻開一張蓋著的牌，或多收一張牌。
 * 回傳 { path: 每一步是 [從, 幾張, 到] 或 'deal', why: 'open'|'home' }。中途可能要先把收好的牌拿下來，所以要照整條路走完，不要每步重算。
 * 確定沒有路時回傳 { dead: true }，太複雜看不出來回傳 null
 */
export function hint(g, cap = 25000) {
  if (won(g)) return null;
  for (const m of moves(g)) if (m[2][0] === 'h' && safe(g, take(g, m[0])[0])) return { path: [m], why: 'home' };
  const home0 = sum(g), down0 = hidden(g), seen = new Set([key(g)]); let level = [[dup(g), null]], far = 0, spare = null;
  while (level.length) {
    far++; const next = [];
    for (const [s, first] of level) {
      const go = (from, m, deals) => {
        const t = dup(from); if (!move(t, ...m)) return null;
        const path = [[...Array(deals).fill('deal'), m], first]; // 倒著串起來，找到了再展開
        if (hidden(t) < down0) return { path: unroll(path), why: 'open' };
        if (sum(t) > home0) { spare ||= { path: unroll(path), why: 'home', at: far }; return null; } // 能多收一張也算，但先看看有沒有辦法翻牌
        const k = key(t); if (!seen.has(k)) { seen.add(k); next.push([t, path]); } return null;
      };
      for (const m of moves(s, false)) { const r = go(s, m, 0); if (r) return r; }
      // 把牌堆翻一輪，看看哪幾張拿得出來用
      const d = dup(s), n = s.stock.length + s.waste.length; let k0 = null;
      for (let k = 0; k <= n * 2 + 2; k++) {
        if (k && !deal(d)) break;
        const pos = d.waste.length; if (k && pos === k0) break; k0 ??= pos;
        if (pos) { const c = [d.waste[pos - 1]]; for (const to of ['h' + (c[0] & 3), 'c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6']) if (fits(d, c, to)) { const r = go(d, ['w', 1, to], k); if (r) return r; } }
      }
    }
    if (spare && far >= spare.at + 2) return spare;
    if (seen.size > cap) return spare;
    level = next;
  }
  return spare || { dead: true };
}
