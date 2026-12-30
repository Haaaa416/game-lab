// 象棋。座位 0＝紅方（先手，在棋盤下方），座位 1＝黑方。
// 棋子以整數表示：正＝紅、負＝黑；1帥 2仕 3相 4傌 5俥 6炮 7兵。
import { must, clone } from './util.js';

export const meta = { id: 'xiangqi', name: '象棋', seats: 2 };
export const NAMES = { 1: '帥', 2: '仕', 3: '相', 4: '傌', 5: '俥', 6: '炮', 7: '兵', '-1': '將', '-2': '士', '-3': '象', '-4': '馬', '-5': '車', '-6': '包', '-7': '卒' };

const START = (() => {
  const b = Array(90).fill(0), back = [5, 4, 3, 2, 1, 2, 3, 4, 5];
  back.forEach((t, x) => { b[x] = -t; b[81 + x] = t; });
  for (const x of [1, 7]) { b[18 + x] = -6; b[63 + x] = 6; }
  for (const x of [0, 2, 4, 6, 8]) { b[27 + x] = -7; b[54 + x] = 7; }
  return b;
})();

export function create(rng, opt = {}) {
  const s = { opt, b: START.slice(), turn: 0, last: null, check: false, quiet: 0, hist: [], taken: [], over: null };
  s.hist.push({ k: key(s.b, 0), c: false });
  return s;
}
export const actors = (s) => (s.over ? [] : [s.turn]);
export const result = (s) => s.over;
export const view = (s) => clone(s);
const key = (b, t) => b.join() + '|' + t;

const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const HORSE = [[1, 0, 2, 1], [1, 0, 2, -1], [-1, 0, -2, 1], [-1, 0, -2, -1], [0, 1, 1, 2], [0, 1, -1, 2], [0, -1, 1, -2], [0, -1, -1, -2]];
const inside = (x, y) => x >= 0 && x < 9 && y >= 0 && y < 10;
const palace = (x, y, red) => x >= 3 && x <= 5 && (red ? y >= 7 && y <= 9 : y >= 0 && y <= 2);

/** 產生偽合法走法（未檢查走完是否自己被將軍）；王見王以「將可直接吃對面的帥」表示 */
function pseudo(b, sg, out = []) {
  const red = sg > 0;
  for (let f = 0; f < 90; f++) {
    const p = b[f] * sg;
    if (p <= 0) continue;
    const x = f % 9, y = (f / 9) | 0;
    const add = (xx, yy) => { if (inside(xx, yy)) { const t = yy * 9 + xx; if (b[t] * sg <= 0) out.push(f * 90 + t); } };
    if (p === 1) {
      for (const [dx, dy] of ORTH) if (palace(x + dx, y + dy, red)) add(x + dx, y + dy);
      for (let yy = y - sg; yy >= 0 && yy < 10; yy -= sg) {
        const q = b[yy * 9 + x];
        if (q) { if (q * sg === -1) out.push(f * 90 + yy * 9 + x); break; }
      }
    } else if (p === 2) {
      for (const [dx, dy] of DIAG) if (palace(x + dx, y + dy, red)) add(x + dx, y + dy);
    } else if (p === 3) {
      for (const [dx, dy] of DIAG) {
        const yy = y + dy * 2;
        if (!inside(x + dx * 2, yy) || (red ? yy < 5 : yy > 4) || b[(y + dy) * 9 + x + dx]) continue;
        add(x + dx * 2, yy);
      }
    } else if (p === 4) {
      for (const [lx, ly, dx, dy] of HORSE) if (inside(x + dx, y + dy) && !b[(y + ly) * 9 + x + lx]) add(x + dx, y + dy);
    } else if (p === 5 || p === 6) {
      for (const [dx, dy] of ORTH) {
        let xx = x + dx, yy = y + dy, jumped = false;
        while (inside(xx, yy)) {
          const t = yy * 9 + xx, q = b[t];
          if (!jumped) {
            if (!q) out.push(f * 90 + t);
            else if (p === 5) { if (q * sg < 0) out.push(f * 90 + t); break; } else jumped = true;
          } else if (q) { if (q * sg < 0) out.push(f * 90 + t); break; }
          xx += dx; yy += dy;
        }
      }
    } else {
      add(x, y - sg);
      if (red ? y <= 4 : y >= 5) { add(x - 1, y); add(x + 1, y); }
    }
  }
  return out;
}
export function inCheck(b, sg) {
  const k = b.indexOf(sg);
  if (k < 0) return true;
  return pseudo(b, -sg).some((m) => m % 90 === k);
}
function legalCodes(b, sg) {
  return pseudo(b, sg).filter((m) => {
    const f = (m / 90) | 0, t = m % 90, c = b[t];
    b[t] = b[f]; b[f] = 0;
    const ok = !inCheck(b, sg);
    b[f] = b[t]; b[t] = c;
    return ok;
  });
}
export function legal(s) {
  return s.over ? [] : legalCodes(s.b.slice(), s.turn ? -1 : 1).map((m) => ({ f: (m / 90) | 0, t: m % 90 }));
}

export function act(s, seat, m) {
  must(!s.over && seat === s.turn, '還沒輪到你');
  must(legal(s).some((l) => l.f === m?.f && l.t === m?.t), '這步不合規則');
  const cap = s.b[m.t], foe = seat ? 1 : -1;
  s.b[m.t] = s.b[m.f]; s.b[m.f] = 0;
  s.last = { f: m.f, t: m.t };
  if (cap) { s.taken.push(cap); s.quiet = 0; s.hist = []; } else s.quiet++;
  s.turn = 1 - seat;
  s.check = inCheck(s.b, foe);
  s.hist.push({ k: key(s.b, s.turn), c: s.check });
  if (!legalCodes(s.b, foe).length) { s.over = { winners: [seat], reason: s.check ? '將死' : '困斃' }; return; }
  if (s.quiet >= 120) { s.over = { winners: [], reason: '六十回合無吃子，和局' }; return; }
  // 同一局面第三次出現：單方長將判負，否則和局
  const k = s.hist.at(-1).k, seen = s.hist.flatMap((h, i) => (h.k === k ? [i] : []));
  if (seen.length >= 3) {
    const cyc = s.hist.slice(seen[0] + 1), n = cyc.length;
    const mine = cyc.filter((_, i) => (n - 1 - i) % 2 === 0), his = cyc.filter((_, i) => (n - 1 - i) % 2 === 1);
    const a = mine.every((h) => h.c), b = his.every((h) => h.c);
    s.over = a && !b ? { winners: [1 - seat], reason: '長將判負' } : b && !a ? { winners: [seat], reason: '長將判負' } : { winners: [], reason: '局面重複三次，和局' };
  }
}
export function resign(s, seat) { if (!s.over) s.over = { winners: [1 - seat], reason: '對手認輸' }; }

// ---- 電腦：迭代加深 alpha-beta ----
const VAL = [0, 100000, 200, 200, 420, 950, 470, 90];
function worth(p, i) {
  const t = Math.abs(p), red = p > 0, x = i % 9, y = red ? (i / 9) | 0 : 9 - ((i / 9) | 0), c = 4 - Math.abs(4 - x);
  let v = VAL[t];
  if (t === 7) v += y <= 4 ? 70 + c * 12 - (y === 0 ? 50 : 0) : 0;
  else if (t === 4) v += c * 6 + (y < 7 ? 20 : 0) - (y === 9 ? 15 : 0);
  else if (t === 5) v += (y < 9 ? 14 : 0) + c * 3;
  else if (t === 6) v += x === 4 ? 22 : c * 2;
  else if (t === 1) v -= (9 - y) * 25;
  return red ? v : -v;
}
const score = (b, sg) => { let v = 0; for (let i = 0; i < 90; i++) if (b[i]) v += worth(b[i], i); return v * sg; };

export function bot(v, seat, rng = Math.random) {
  const b = v.b.slice(), sg = seat ? -1 : 1, level = v.opt?.level ?? 1;
  const [maxD, ms] = [[1, 200], [3, 450], [8, 1100]][level];
  const end = Date.now() + ms;
  let nodes = 0;
  const STOP = Symbol('stop');
  const order = (ms_) => ms_.map((m) => [b[m % 90] ? VAL[Math.abs(b[m % 90])] * 10 - VAL[Math.abs(b[(m / 90) | 0])] / 100 : 0, m]).sort((a, c) => c[0] - a[0]).map((a) => a[1]);
  const ab = (side, d, al, be, ev, q) => {
    if ((++nodes & 511) === 0 && Date.now() > end) throw STOP;
    if (d <= 0) {
      if (ev >= be || q === 0) return ev;
      if (ev > al) al = ev;
    }
    let best = d <= 0 ? ev : -Infinity;
    for (const m of order(pseudo(b, side))) {
      const f = (m / 90) | 0, t = m % 90, c = b[t];
      if (d <= 0 && !c) break;
      if (Math.abs(c) === 1) return 90000 + d;
      const p = b[f], ne = ev + (worth(p, t) - worth(p, f) - (c ? worth(c, t) : 0)) * side;
      b[t] = p; b[f] = 0;
      let r;
      try { r = -ab(-side, d - 1, -be, -al, -ne, d <= 0 ? q - 1 : q); } finally { b[f] = p; b[t] = c; }
      if (r > best) best = r;
      if (r > al) al = r;
      if (al >= be) break;
    }
    return best;
  };
  let moves = legalCodes(b, sg).map((m) => ({ m, s: 0, j: rng() * (level === 0 ? 90 : 8) }));
  const seen = (m) => { const f = (m / 90) | 0, t = m % 90, c = b[t]; b[t] = b[f]; b[f] = 0; const k = key(b, 1 - seat); b[f] = b[t]; b[t] = c; return v.hist.filter((h) => h.k === k).length; };
  for (const x of moves) x.j -= seen(x.m) * 120;
  const base = score(b, sg);
  let pick = moves[0];
  try {
    for (let d = 1; d <= maxD; d++) {
      let al = -Infinity, cur = null;
      for (const x of moves) {
        const f = (x.m / 90) | 0, t = x.m % 90, c = b[t], p = b[f];
        b[t] = p; b[f] = 0;
        const ne = base + (worth(p, t) - worth(p, f) - (c ? worth(c, t) : 0)) * sg;
        try { x.s = -ab(-sg, d - 1, -Infinity, -(al - 100), -ne, 4) + x.j; } finally { b[f] = p; b[t] = c; }
        if (x.s > al) { al = x.s; cur = x; }
      }
      pick = cur;
      moves.sort((a, c) => c.s - a.s);
      if (al > 80000) break;
    }
  } catch (e) { if (e !== STOP) throw e; }
  return { f: (pick.m / 90) | 0, t: pick.m % 90 };
}
