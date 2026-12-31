// 1A2B：兩人各藏四個不重複的數字，輪流猜。先手先猜中時，後手還有最後一次機會，兩邊次數才公平。
import { must, clone } from './util.js';
export const meta = { id: 'abguess', name: '1A2B', seats: 2 };
export const valid = (n) => typeof n === 'string' && /^\d{4}$/.test(n) && new Set(n).size === 4;
export const ALL = Array.from({ length: 10000 }, (_, i) => String(i).padStart(4, '0')).filter(valid);
export function judge(ans, g) {
  let a = 0, b = 0;
  for (let i = 0; i < 4; i++) if (g[i] === ans[i]) a++; else if (ans.includes(g[i])) b++;
  return `${a}A${b}B`;
}
export const create = (rng, opt = {}) => ({ opt, secret: [null, null], ready: [false, false], g: [[], []], turn: 0, phase: 'pick', last: false, over: null });
export const actors = (s) => (s.over ? [] : s.phase === 'pick' ? [0, 1].filter((i) => !s.ready[i]) : [s.turn]);
export const result = (s) => s.over;
export function view(s, seat) { const v = clone(s); if (!s.over) v.secret = v.secret.map((x, i) => (i === seat ? x : null)); return v; }
export function act(s, seat, m) {
  must(actors(s).includes(seat), '還沒輪到你');
  must(valid(m?.n), '要四個不重複的數字');
  if (s.phase === 'pick') { s.secret[seat] = m.n; s.ready[seat] = true; if (s.ready.every(Boolean)) s.phase = 'guess'; return; }
  const r = judge(s.secret[1 - seat], m.n), hit = r === '4A0B', n = s.g[seat].length + 1;
  s.g[seat].push([m.n, r]);
  if (seat === 1) {
    if (hit) s.over = s.last ? { winners: [], reason: `兩邊都用 ${n} 次猜中，平手` } : { winners: [1], reason: `${n} 次猜中` };
    else if (s.last) s.over = { winners: [0], reason: `${n} 次猜中` };
  } else if (hit) s.last = true;
  s.turn = 1 - seat;
}
export function resign(s, seat) { if (!s.over) s.over = { winners: [1 - seat], reason: '對手認輸' }; }
export function bot(v, seat, rng = Math.random) {
  const rnd = (a) => a[Math.floor(rng() * a.length)], mine = v.g[seat], lv = v.opt?.level ?? 1;
  if (v.phase === 'pick' || !mine.length) return { n: rnd(ALL) };
  const left = ALL.filter((c) => mine.every(([g, r]) => judge(c, g) === r));
  if (lv === 0 && rng() < 0.45) return { n: rnd(ALL) };
  if (lv < 2 || left.length < 3) return { n: rnd(left) };
  // 認真：挑一個「最壞情況下剩最少可能」的猜法
  let best = Infinity, pick = left[0];
  for (let k = 0; k < Math.min(60, left.length); k++) {
    const g = rnd(left), cnt = {};
    let worst = 0;
    for (const c of left) { const r = judge(c, g); worst = Math.max(worst, cnt[r] = (cnt[r] || 0) + 1); }
    if (worst < best) { best = worst; pick = g; }
  }
  return { n: pick };
}
