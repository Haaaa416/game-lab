import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES } from '../public/js/rules/index.js';
import { seeded } from '../public/js/rules/util.js';
import { PERSONAS, IDS } from '../public/js/personas.js';
const { blackjack: J, bingo: B } = RULES;
const C = (r, s = 0) => 'A23456789TJQK'.indexOf(r) * 4 + s, cs = (t) => [...t].map((r) => C(r));
/** 指定牌：四人各兩張、莊家兩張、之後依序補的牌 */
function rig(hands, dealer, next = '', bet = 100) {
  const s = J.create(seeded(1)); for (const i of [0, 1, 2]) J.act(s, i, { bet });
  s.shoe = [...Array(100).fill(C('2')), ...cs([...hands, dealer].join('') + next).reverse()]; J.act(s, 3, { bet }); return s;
}
test('21 點：算點、賠率、莊家補牌', () => {
  assert.deepEqual(J.total(cs('AK')), { n: 21, soft: true }); assert.deepEqual(J.total(cs('AA9')), { n: 21, soft: true }); assert.deepEqual(J.total(cs('A9K')), { n: 20, soft: false });
  const s = rig(['AK', 'T9', 'T7', '88'], 'T6', '5T3');
  assert.equal(s.turn, 1, '天生 21 點不用再動作'); assert.deepEqual(J.view(s, 1).dealer, [C('T'), -1]); assert.ok(!('shoe' in J.view(s, 1)));
  J.act(s, 1, { do: 'stand' }); J.act(s, 2, { do: 'stand' });
  assert.ok(J.options(s, 3).includes('split')); J.act(s, 3, { do: 'split' }); assert.equal(s.hands[3].length, 2); // 8+5、8+T
  J.act(s, 3, { do: 'stand' }); J.act(s, 3, { do: 'stand' }); // 莊家 16 補 3 = 19
  assert.deepEqual(s.hands.map((h) => h.map((x) => x.r)), [['bj'], ['push'], ['lose'], ['lose', 'lose']]); assert.deepEqual(s.delta, [150, 0, -100, -200]);
});
test('21 點：爆掉、過五關、加倍、莊家天生 21 點', () => {
  let s = rig(['T6', '22', '56', 'T9'], 'T7', 'K232T');
  J.act(s, 0, { do: 'hit' }); assert.equal(s.turn, 1); for (let i = 0; i < 3; i++) J.act(s, 1, { do: 'hit' });
  assert.equal(s.turn, 2, '五張自動停'); J.act(s, 2, { do: 'double' }); J.act(s, 3, { do: 'stand' });
  assert.deepEqual(s.hands.map((h) => h[0].r), ['bust', 'five', 'win', 'win']); assert.deepEqual(s.delta, [-100, 200, 200, 100]);
  s = rig(['AK', 'T9', '99', '55'], 'AK'); assert.equal(s.phase, 'between'); assert.deepEqual(s.hands.map((h) => h[0].r), ['push', 'lose', 'lose', 'lose']);
  assert.throws(() => rig(['AK', 'T9', '99', '55'], 'AK', '', 15)); assert.throws(() => rig(['AK', 'T9', '99', '55'], 'AK', '', 600));
});
test('21 點：電腦打完整場，籌碼對得起來，輸光會借錢', () => {
  for (let g = 0; g < 300; g++) {
    const r = seeded(g), s = J.create(r), st = [0, 1, 2, 3].map((i) => PERSONAS[IDS[(g + i) % 6]].style); let n = 0;
    while (!s.over && n++ < 2000) { const i = J.actors(s)[0]; J.act(s, i, J.bot(J.view(s, i), i, r, st[i]), r); assert.ok(s.chips.every((x) => x >= 0)); }
    assert.ok(s.over && s.round === 8); assert.deepEqual(s.scores, s.chips.map((x, i) => x - s.debt[i]));
  }
  const s = rig(['T6', 'T9', 'T9', 'T9'], 'T9', 'K', 100); s.chips[0] = 0; J.act(s, 0, { do: 'hit' }); for (const i of [1, 2, 3]) J.act(s, i, { do: 'stand' });
  for (const i of [0, 1, 2, 3]) J.act(s, i, {}); assert.equal(s.phase, 'bet'); assert.equal(s.chips[0], 300); assert.equal(s.debt[0], 300);
});
test('賓果：排卡、喊號碼、連線、不洩漏別人的卡', () => {
  assert.equal(B.LINES.length, 12); const s = B.create(seeded(2)), b = Array.from({ length: 25 }, (_, i) => i + 1);
  assert.throws(() => B.act(s, 0, { board: b.map(() => 1) })); for (const i of [0, 1, 2, 3]) B.act(s, i, { board: i ? B.fresh(seeded(i)) : b });
  const v = B.view(s, 0); assert.deepEqual(v.boards[0], b); assert.deepEqual(v.boards[1], []); assert.deepEqual(B.actors(v), [s.turn]);
  for (const n of [1, 2, 3, 4, 5]) B.act(s, s.turn, { n }); assert.equal(s.lines[0], 1); assert.throws(() => B.act(s, s.turn, { n: 5 }));
  for (let g = 0; g < 100; g++) { const r = seeded(g), t = B.create(r); while (!t.over) { const i = B.actors(t)[0]; B.act(t, i, B.bot(B.view(t, i), i, r, {}), r); } assert.ok(t.over.winners.length && t.called.length <= 25); assert.equal(B.view(t, 0).boards[2].length, 25); }
});
test('房主重新整理：房間存起來再還原，座位、牌局、電腦都接得上', async () => {
  const { Rooms } = await import('../public/js/rooms.js');
  const A = new Rooms({ botDelay: 0 }), a = A.create('bingo', { name: 'A' }), b = A.join(a.code, { name: 'B' }); A.connect(a.code, a.token, () => {}); A.connect(b.code, b.token, () => {}); A.start(a.code, a.token);
  A.move(a.code, a.token, { board: Array.from({ length: 25 }, (_, i) => i + 1) }); const d = JSON.parse(JSON.stringify(A.dump(a.code))); A.close(A.get(a.code));
  const R = new Rooms({ botDelay: 0 }); let last; R.restore(d); R.connect(a.code, a.token, (m) => { last = m; }); R.connect(a.code, b.token, () => {});
  assert.equal(last.view.boards[0][24], 25); assert.equal(last.players.length, 4); R.move(a.code, b.token, { board: Array.from({ length: 25 }, (_, i) => 25 - i) });
  await new Promise((r) => setTimeout(r, 50)); assert.equal(last.view.phase, 'call'); assert.throws(() => R.move(a.code, 'x', { n: 1 })); R.close(R.get(a.code));
});
