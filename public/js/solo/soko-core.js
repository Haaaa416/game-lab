// 搬家公司（推箱子）的規則。
export function parse(rows) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length, wall = [], goal = [], box = [];
  let me = 0;
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = r[x] || '#', i = y * w + x; wall[i] = c === '#'; if ('.*+'.includes(c)) goal.push(i); if ('$*'.includes(c)) box.push(i); if ('@+'.includes(c)) me = i; } });
  return { w, h, wall, goal, box, me, moves: 0, pushes: 0 };
}
/** 走一步，回傳新的狀態；走不動回傳 null */
export function step(s, dx, dy) {
  const d = dx + dy * s.w, to = s.me + d, k = s.box.indexOf(to);
  if (s.wall[to]) return null;
  if (k < 0) return { ...s, me: to, moves: s.moves + 1 };
  const b = to + d;
  if (s.wall[b] || s.box.includes(b)) return null;
  const box = s.box.slice(); box[k] = b;
  return { ...s, me: to, box, moves: s.moves + 1, pushes: s.pushes + 1 };
}
export const solved = (s) => s.goal.every((g) => s.box.includes(g));

/** 從目前的位置找推數最少的解法，回傳每一步的方向；救不回來就回傳 null */
export function solve(s0, cap = 200000) {
  if (solved(s0)) return [];
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], { w, wall, goal } = s0;
  // 不是目標的牆角：箱子進去就出不來
  const dead = wall.map((x, i) => !x && !goal.includes(i) && (wall[i - 1] || wall[i + 1]) && (wall[i - w] || wall[i + w]));
  const reach = (me, box) => { const from = new Map([[me, null]]), q = [me]; for (const c of q) for (const d of D) { const t = c + d[0] + d[1] * w; if (!wall[t] && !box.includes(t) && !from.has(t)) { from.set(t, [c, d]); q.push(t); } } return from; };
  const key = (box, r) => box.join() + '|' + Math.min(...r.keys());
  const b0 = [...s0.box].sort((a, b) => a - b), nodes = [{ box: b0, me: s0.me, up: -1 }], seen = new Set([key(b0, reach(s0.me, b0))]);
  for (let i = 0; i < nodes.length && nodes.length < cap; i++) {
    const { box, me } = nodes[i], r = reach(me, box);
    for (const b of box) for (const d of D) {
      const v = d[0] + d[1] * w, to = b + v;
      if (!r.has(b - v) || wall[to] || dead[to] || box.includes(to)) continue;
      const nb = box.map((x) => (x === b ? to : x)).sort((x, y) => x - y), k = key(nb, reach(b, nb));
      if (seen.has(k)) continue;
      seen.add(k); nodes.push({ box: nb, me: b, up: i, at: b - v, d });
      if (!goal.every((g) => nb.includes(g))) continue;
      // 倒著把每次推的站位串回來，中間用走的補滿
      const chain = []; for (let j = nodes.length - 1; j > 0; j = nodes[j].up) chain.unshift(nodes[j]);
      const out = [];
      for (const n of chain) { const p = nodes[n.up], from = reach(p.me, p.box), walk = []; for (let c = n.at; from.get(c); c = from.get(c)[0]) walk.unshift(from.get(c)[1]); out.push(...walk, n.d); }
      return out;
    }
  }
  return null;
}
