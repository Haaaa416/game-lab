// 趕公車的規則：跳、二段跳、蹲、碰撞。畫面在 games/runner.js。y 是腳離地的高度（往上為正）。
export const W = 760, X = 104, HEAD = 62, LOW = 34;
export const FIRST = 11.2, SECOND = 11, GRAV = 0.62; // 一段最高約 100，二段最高約 195
export const OB = {
  cone: { w: 26, h: 34 }, scooter: { w: 52, h: 46 }, puddle: { w: 74, h: 8 }, box: { w: 40, h: 58 }, typhoon: { w: 46, h: 46, fly: 44 },
  tower: { w: 44, h: 122, two: true }, van: { w: 132, h: 94, two: true }, // 這兩個一段跳過不去（貨車在速度很快時勉強可以）
};
export const create = () => ({ d: 0, y: 0, vy: 0, jumps: 0, spin: 0, want: 0, duck: false, v: 5.4, obs: [], coins: [], got: 0, next: 60, t: 0, taught: false, over: false, ev: [] });
/** 回傳這次是第幾段；0 表示已經跳滿，先記著，落地後馬上補跳 */
export function jump(s) {
  if (s.jumps >= 2) { s.want = 8; return 0; }
  s.jumps++; s.vy = s.jumps === 1 ? FIRST : SECOND; s.duck = false;
  if (s.jumps === 2) s.spin = 1;
  s.ev.push(s.jumps === 1 ? 'jump' : 'double');
  return s.jumps;
}
const NEAR = ['cone', 'puddle'], MID = ['cone', 'puddle', 'scooter', 'box', 'tower'], FAR = ['cone', 'puddle', 'scooter', 'box', 'typhoon', 'typhoon', 'tower', 'tower', 'van'];
function spawn(s, rng) {
  let k;
  if (s.d < 40) k = NEAR[Math.floor(rng() * 2)]; else if (!s.taught) { k = 'tower'; s.taught = true; } else { const l = s.d < 160 ? MID : s.d < 320 ? FAR.slice(0, -1) : FAR; k = l[Math.floor(rng() * l.length)]; }
  const o = { k, x: W + 20, ...OB[k], tip: k === 'tower' && s.d < 160 };
  s.obs.push(o);
  s.next = 46 + rng() * 52 + s.v * 2.2 + (o.two ? 34 : 0);
  if (rng() < 0.65 || o.two) {
    const high = o.two || (s.d > 60 && k !== 'typhoon' && rng() < 0.35), y = o.fly ? 24 : high ? 215 : 104 + rng() * 40;
    for (let i = 0; i < 3; i++) s.coins.push({ x: o.x + o.w / 2 + (i - 1) * 34, y: high && i !== 1 ? y - 14 : y, big: high });
  }
}
export function step(s, rng = Math.random) {
  if (s.over) return;
  s.t++; s.v = Math.min(12.5, 5.4 + s.t / 900); s.d += s.v / 28;
  if (s.y > 0 || s.vy > 0) {
    s.vy -= s.duck && s.y > 0 ? 1.5 : GRAV; s.y += s.vy;
    if (s.y <= 0) { s.y = 0; s.vy = 0; s.jumps = 0; s.spin = 0; s.ev.push('land'); if (s.want > 0) { s.want = 0; jump(s); } }
  }
  if (s.want > 0) s.want--;
  if (s.spin > 0) s.spin = Math.max(0, s.spin - 1 / 26);
  if (--s.next <= 0) spawn(s, rng);
  for (const o of s.obs) o.x -= s.v * (o.fly ? 1.18 : 1); for (const c of s.coins) c.x -= s.v;
  s.obs = s.obs.filter((o) => o.x > -160);
  const top = s.y + (s.duck ? LOW : HEAD);
  s.coins = s.coins.filter((c) => { if (Math.abs(c.x - X) < 30 && c.y < top + 16 && c.y > s.y - 8) { s.got += c.big ? 3 : 1; s.ev.push(c.big ? 'big' : 'coin'); return false; } return c.x > -20; });
  for (const o of s.obs) if (o.x < X + 14 && o.x + o.w > X - 14 && s.y < (o.fly || 0) + o.h - 5 && top > (o.fly || -9) + 2) { s.over = true; s.ev.push('over'); return; }
}
export const score = (s) => Math.floor(s.d) + s.got * 2;
