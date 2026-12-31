import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/solo/run.js';
import { seeded } from '../public/js/rules/util.js';
const peak = (n, wait) => { const s = R.create(); s.next = 1e9; R.jump(s); let m = 0; for (let i = 0; i < 200 && (s.y > 0 || i < 2); i++) { if (n > 1 && i === wait) assert.equal(R.jump(s), 2); R.step(s); m = Math.max(m, s.y); } return m; };
test('趕公車：一段過不了紙箱塔，二段可以', () => {
  assert.ok(peak(1) < R.OB.tower.h - 5, String(peak(1))); assert.ok(peak(2, 17) > R.OB.tower.h + 50, String(peak(2, 17)));
  const s = R.create(); R.jump(s); R.step(s); R.jump(s); assert.equal(R.jump(s), 0); s.y = 1; s.vy = -5; R.step(s); assert.equal(s.jumps, 1); // 落地前按的會補跳
});
/** 照規則玩的自動玩家：double 決定會不會用二段跳 */
function play(seed, double) {
  const r = seeded(seed), s = R.create();
  while (!s.over && s.d < 1500) {
    const o = s.obs.find((x) => x.x + x.w > R.X - 14), gap = o ? o.x - R.X - 14 : 999, v = s.v * (o?.fly ? 1.18 : 1);
    s.duck = !!o?.fly && gap < 40 && s.y === 0;
    if (o && !o.fly) { if (s.y === 0 && gap < v * (o.two ? 26 : 9)) R.jump(s); else if (double && o.two && s.jumps === 1 && s.vy < 2 && gap < v * 12) R.jump(s); }
    R.step(s, r);
  }
  return s.d;
}
test('趕公車：會二段跳的人跑得完，不會的卡在第一座塔', () => {
  const a = Array.from({ length: 30 }, (_, i) => play(i, true)), b = Array.from({ length: 30 }, (_, i) => play(i, false));
  assert.ok(a.filter((d) => d >= 1500).length >= 20, a.map(Math.round).join()); assert.ok(Math.max(...b) < 100, b.map(Math.round).join());
});
