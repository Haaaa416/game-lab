// 西洋棋。格子 0＝a8 … 63＝h1；正數白、負數黑：1兵 2騎士 3主教 4城堡 5皇后 6國王。座位 0 是白方（先手）。
// 規則含入堡、吃過路兵、升變、逼和、三次重複、五十步、子力不足。
import { must, clone } from './util.js';
export const meta = { id: 'chess', name: '西洋棋', seats: 2 };
export const NAMES = ['', '士兵', '騎士', '主教', '城堡', '皇后', '國王'];
const BACK = [4, 2, 3, 5, 6, 3, 2, 4];
const key = (s) => `${s.b.join()}|${s.turn}|${s.cr.join('')}|${s.ep}`;
export function create(rng, opt = {}) {
  const b = Array(64).fill(0);
  BACK.forEach((p, i) => { b[i] = -p; b[8 + i] = -1; b[48 + i] = 1; b[56 + i] = p; });
  const s = { opt, b, turn: 0, cr: [1, 1, 1, 1], ep: -1, half: 0, n: 0, last: null, check: false, taken: [], hist: [], over: null };
  s.hist.push(key(s)); return s;
}
export const actors = (s) => (s.over ? [] : [s.turn]);
export const result = (s) => s.over;
export const view = (s) => clone(s);

const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], OR = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DG, ...OR];
// 事先算好每格往各方向走得到哪裡，搜尋時快很多
const step = (dirs) => Array.from({ length: 64 }, (_, i) => dirs.map(([dx, dy]) => [(i & 7) + dx, (i >> 3) + dy]).filter(([x, y]) => x >= 0 && x < 8 && y >= 0 && y < 8).map(([x, y]) => y * 8 + x));
const ray = (dirs) => Array.from({ length: 64 }, (_, i) => dirs.map(([dx, dy]) => { const o = []; for (let x = (i & 7) + dx, y = (i >> 3) + dy; x >= 0 && x < 8 && y >= 0 && y < 8; x += dx, y += dy) o.push(y * 8 + x); return o; }).filter((r) => r.length));
const KNIGHT = step(KN), KING = step(ALL), DIAG = ray(DG), ORTH = ray(OR);
export function attacked(b, i, by) {
  for (const j of KNIGHT[i]) if (b[j] === 2 * by) return true;
  for (const j of KING[i]) if (b[j] === 6 * by) return true;
  const x = i & 7, y = (i >> 3) + by; // by=1（白）的兵從下面往上吃
  if (y >= 0 && y < 8) { if (x > 0 && b[y * 8 + x - 1] === by) return true; if (x < 7 && b[y * 8 + x + 1] === by) return true; }
  for (const r of DIAG[i]) for (const j of r) if (b[j]) { if (b[j] === 3 * by || b[j] === 5 * by) return true; break; }
  for (const r of ORTH[i]) for (const j of r) if (b[j]) { if (b[j] === 4 * by || b[j] === 5 * by) return true; break; }
  return false;
}
/** 偽合法走法：f + t*64 + 升變*4096 */
function pseudo(s, caps) {
  const { b, cr, ep } = s, sg = s.turn ? -1 : 1, out = [];
  for (let f = 0; f < 64; f++) {
    const p = b[f] * sg;
    if (p <= 0) continue;
    if (p === 1) {
      const x = f & 7, y = f >> 3, to = f - 8 * sg, last = sg > 0 ? 1 : 6, home = sg > 0 ? 6 : 1;
      const add = (t) => { if (y === last) for (const q of caps ? [5] : [5, 2, 4, 3]) out.push(f + t * 64 + q * 4096); else out.push(f + t * 64); };
      if (!b[to] && (!caps || y === last)) { add(to); if (!caps && y === home && !b[to - 8 * sg]) out.push(f + (to - 8 * sg) * 64); }
      if (x > 0 && (b[to - 1] * sg < 0 || to - 1 === ep)) add(to - 1);
      if (x < 7 && (b[to + 1] * sg < 0 || to + 1 === ep)) add(to + 1);
    } else if (p === 2 || p === 6) {
      for (const t of p === 2 ? KNIGHT[f] : KING[f]) if (b[t] * sg < 0 || (!b[t] && !caps)) out.push(f + t * 64);
      if (p === 6 && !caps) {
        const k = s.turn * 2;
        if (cr[k] && !b[f + 1] && !b[f + 2] && !attacked(b, f, -sg) && !attacked(b, f + 1, -sg)) out.push(f + (f + 2) * 64);
        if (cr[k + 1] && !b[f - 1] && !b[f - 2] && !b[f - 3] && !attacked(b, f, -sg) && !attacked(b, f - 1, -sg)) out.push(f + (f - 2) * 64);
      }
    } else for (const rs of p === 3 ? [DIAG[f]] : p === 4 ? [ORTH[f]] : [DIAG[f], ORTH[f]]) for (const r of rs) for (const t of r) { if (b[t]) { if (b[t] * sg < 0) out.push(f + t * 64); break; } if (!caps) out.push(f + t * 64); }
  }
  return out;
}
const CORNER = { 63: 0, 56: 1, 7: 2, 0: 3 };
/** 直接改局面，回傳還原用的資料 */
function make(s, m) {
  const f = m & 63, t = (m >> 6) & 63, q = m >> 12, { b } = s, sg = s.turn ? -1 : 1, p = b[f], a = Math.abs(p), u = { f, t, p, c: b[t], ep: s.ep, cr: s.cr, epc: -1, rook: null };
  b[t] = q ? q * sg : p; b[f] = 0;
  if (a === 1 && t === s.ep) { u.epc = t + 8 * sg; b[u.epc] = 0; }
  if (a === 6 && Math.abs(t - f) === 2) { u.rook = t > f ? [f + 3, f + 1] : [f - 4, f - 1]; b[u.rook[1]] = b[u.rook[0]]; b[u.rook[0]] = 0; }
  if (a === 6 || f in CORNER || t in CORNER) { s.cr = s.cr.slice(); if (a === 6) s.cr[s.turn * 2] = s.cr[s.turn * 2 + 1] = 0; if (f in CORNER) s.cr[CORNER[f]] = 0; if (t in CORNER) s.cr[CORNER[t]] = 0; }
  s.ep = a === 1 && Math.abs(t - f) === 16 ? (f + t) / 2 : -1;
  s.turn = 1 - s.turn;
  return u;
}
function undo(s, u) {
  const { b } = s; s.turn = 1 - s.turn; s.ep = u.ep; s.cr = u.cr;
  b[u.f] = u.p; b[u.t] = u.c;
  if (u.epc >= 0) b[u.epc] = s.turn ? 1 : -1;
  if (u.rook) { b[u.rook[0]] = b[u.rook[1]]; b[u.rook[1]] = 0; }
}
const safe = (s, m) => { const sg = s.turn ? -1 : 1, u = make(s, m), ok = !attacked(s.b, s.b.indexOf(6 * sg), -sg); undo(s, u); return ok; };
const work = (s) => ({ b: s.b.slice(), turn: s.turn, cr: s.cr.slice(), ep: s.ep });
const legalCodes = (s) => pseudo(s, false).filter((m) => safe(s, m));
export const legal = (s) => (s.over ? [] : legalCodes(work(s)).map((m) => ({ f: m & 63, t: (m >> 6) & 63, ...(m >> 12 ? { p: m >> 12 } : {}) })));
/** 雙方都不可能將死對方 */
function bare(b) {
  const l = b.flatMap((p, i) => (p && Math.abs(p) !== 6 ? [[Math.abs(p), ((i & 7) + (i >> 3)) & 1]] : []));
  return !l.length || (l.length === 1 && (l[0][0] === 2 || l[0][0] === 3)) || l.every(([p, c]) => p === 3 && c === l[0][1]);
}
export function act(s, seat, m) {
  must(!s.over && seat === s.turn, '還沒輪到你');
  must(legal(s).some((l) => l.f === m?.f && l.t === m?.t && l.p === m?.p), '這步不合規則');
  const pawn = Math.abs(s.b[m.f]) === 1, u = make(s, m.f + m.t * 64 + (m.p || 0) * 4096), cap = u.c || (u.epc >= 0 ? (seat ? 1 : -1) : 0), sg = s.turn ? -1 : 1;
  if (cap) s.taken.push(cap);
  s.half = pawn || cap ? 0 : s.half + 1; if (!s.half) s.hist = [];
  s.last = { f: m.f, t: m.t }; s.n++;
  s.check = attacked(s.b, s.b.indexOf(6 * sg), -sg);
  s.hist.push(key(s));
  if (!legalCodes(work(s)).length) s.over = s.check ? { winners: [seat], reason: '將死' } : { winners: [], reason: '逼和，對方沒有合法步' };
  else if (bare(s.b)) s.over = { winners: [], reason: '子力不足，和局' };
  else if (s.half >= 100) s.over = { winners: [], reason: '五十步沒有吃子或動兵，和局' };
  else if (s.hist.filter((k) => k === s.hist.at(-1)).length >= 3) s.over = { winners: [], reason: '局面重複三次，和局' };
}
export function resign(s, seat) { if (!s.over) s.over = { winners: [1 - seat], reason: '對手認輸' }; }

// ---- 電腦：迭代加深 alpha-beta + 吃子延伸 ----
const VAL = [0, 100, 320, 330, 500, 900, 20000];
const mid = (x, y) => 3.5 - Math.max(Math.abs(3.5 - x), Math.abs(3.5 - y));
const PST = [1, 2, 3, 4, 5, 6].reduce((o, p) => { o[p] = Array.from({ length: 64 }, (_, i) => { const x = i & 7, y = i >> 3, c = mid(x, y); return p === 1 ? (y === 1 ? 60 : (6 - y) * 6) + (x > 2 && x < 5 && y < 6 ? 14 - Math.abs(y - 4) * 3 : 0) - (y === 6 && x > 2 && x < 5 ? 16 : 0) : p === 2 ? c * 16 - 28 : p === 3 ? c * 9 - (y === 7 ? 14 : 0) : p === 4 ? (y === 1 ? 14 : 0) + (x > 2 && x < 5 ? 5 : 0) : p === 5 ? c * 4 : (y === 7 ? (x === 6 || x === 2 ? 26 : x === 4 ? 4 : 8) : -14 * (7 - y)); }); return o; }, []);
function evaluate(s) {
  let v = 0, heavy = 0, wk = 0, bk = 0;
  for (let i = 0; i < 64; i++) { const p = s.b[i]; if (!p) continue; const a = p > 0 ? p : -p; if (a > 1 && a < 6) heavy += VAL[a]; if (a === 6) { if (p > 0) wk = i; else bk = i; continue; } v += p > 0 ? VAL[a] + PST[a][i] : -VAL[a] - PST[a][i ^ 56]; }
  // 殘局時國王要走到中間，並把對方的國王逼到邊上
  if (heavy < 2600) { v += (mid(wk & 7, wk >> 3) - mid(bk & 7, bk >> 3)) * 14; if (Math.abs(v) > 350) { const far = Math.abs((wk & 7) - (bk & 7)) + Math.abs((wk >> 3) - (bk >> 3)); v += Math.sign(v) * ((14 - far) * 5 + (3.5 - mid(...(v > 0 ? [bk & 7, bk >> 3] : [wk & 7, wk >> 3]))) * 12); } } else v += PST[6][wk] - PST[6][bk ^ 56];
  return s.turn ? -v : v;
}
export function bot(v, seat, rng = Math.random) {
  const s = work(v), lv = v.opt?.level ?? 1, [maxD, ms] = [[1, 200], [3, 500], [9, 1100]][lv], end = Date.now() + ms, STOP = Symbol('stop');
  let nodes = 0;
  const order = (l, first) => l.map((m) => { const c = Math.abs(s.b[(m >> 6) & 63]); return [m === first ? 1e6 : (c ? VAL[c] * 10 - VAL[Math.abs(s.b[m & 63])] / 10 : 0) + (m >> 12) * 100, m]; }).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const ab = (d, al, be, q, ply) => {
    if ((++nodes & 1023) === 0 && Date.now() > end) throw STOP;
    const sg = s.turn ? -1 : 1, chk = attacked(s.b, s.b.indexOf(6 * sg), -sg);
    if (chk && d <= 0 && ply < 12) d = 1;
    if (d <= 0) { const e = evaluate(s); if (e >= be || !q) return e; if (e > al) al = e; }
    let any = false, best = d <= 0 ? al : -Infinity;
    for (const m of order(pseudo(s, d <= 0))) {
      const u = make(s, m);
      if (attacked(s.b, s.b.indexOf(6 * sg), -sg)) { undo(s, u); continue; }
      any = true;
      let r; try { r = -ab(d - 1, -be, -al, d <= 0 ? q - 1 : q, ply + 1); } finally { undo(s, u); }
      if (r > best) best = r; if (r > al) al = r; if (al >= be) break;
    }
    if (!any && d > 0) return chk ? -90000 + ply : 0;
    return best;
  };
  const jit = lv === 0 ? 120 : 12, seen = (m) => { const u = make(s, m), k = key(s); undo(s, u); return v.hist.filter((h) => h === k).length; };
  const root = legalCodes(s).map((m) => ({ m, s: 0, j: rng() * jit - seen(m) * 60 }));
  let pick = root[0];
  try {
    for (let d = 1; d <= maxD; d++) {
      let al = -Infinity, cur = null;
      for (const x of root) { const u = make(s, x.m); try { x.s = -ab(d - 1, -Infinity, -(al - 200), 5, 1) + x.j; } finally { undo(s, u); } if (x.s > al) { al = x.s; cur = x; } }
      pick = cur; root.sort((a, b) => b.s - a.s);
      if (al > 80000) break;
    }
  } catch (e) { if (e !== STOP) throw e; }
  return { f: pick.m & 63, t: (pick.m >> 6) & 63, ...(pick.m >> 12 ? { p: pick.m >> 12 } : {}) };
}
