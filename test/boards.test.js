import test from 'node:test';
import assert from 'node:assert/strict';
import { seeded } from '../public/js/rules/util.js';
import { RULES } from '../public/js/rules/index.js';
const { othello, connect4, darkchess, sevens, redten, abguess } = RULES;
function self(R, seed, opt, each) {
  const rng = seeded(seed), s = R.create(rng, opt);
  for (let n = 0; !R.result(s); n++) { assert.ok(n < 5000, '沒有結束'); const [a] = R.actors(s); R.act(s, a, R.bot(R.view(s, a), a, rng), rng); each?.(s); }
  return s;
}
/** 強的一方輪流先後手，回傳勝場減敗場 */
function duel(R, games, hi, lo) {
  let w = 0;
  for (let i = 0; i < games; i++) {
    const rng = seeded(i), s = R.create(rng, {});
    while (!s.over) { const [t] = R.actors(s); s.opt.level = t === i % 2 ? hi : lo; R.act(s, t, R.bot(R.view(s, t), t, rng), rng); }
    if (s.over.winners.length) w += s.over.winners[0] === i % 2 ? 1 : -1;
  }
  return w;
}
test('黑白棋：perft 與公認數字相符', () => {
  const perft = (b, c, d) => { const ms = othello.moves(b, c); if (d === 1) return ms.length; return ms.reduce((n, p) => { const x = b.slice(); for (const q of [p, ...othello.flips(b, p, c)]) x[q] = c; return n + perft(x, 3 - c, d - 1); }, 0); };
  assert.deepEqual([1, 2, 3, 4, 5].map((d) => perft(othello.create().b, 1, d)), [4, 12, 56, 244, 1396]);
});
test('黑白棋、四子棋：強的電腦贏弱的', () => {
  assert.ok(duel(othello, 6, 2, 1) >= 4);
  assert.ok(duel(connect4, 6, 2, 0) >= 3);
});
test('四子棋：直線連四、滿欄不能下', () => {
  const s = connect4.create();
  for (const x of [0, 1, 0, 1, 0, 1, 0]) connect4.act(s, s.turn, { x });
  assert.deepEqual(s.over.winners, [0]);
  const t = connect4.create(); for (let i = 0; i < 6; i++) connect4.act(t, t.turn, { x: 2 });
  assert.throws(() => connect4.act(t, t.turn, { x: 2 }));
});
const M = (o) => { const b = Array(32).fill(0); for (const [i, p] of Object.entries(o)) b[i] = p; return b; };
const go = (b, f) => darkchess.movesOf(b, Math.sign(b[f])).filter((m) => m.f === f).map((m) => m.t).sort((a, c) => a - c);
test('暗棋：大小、將卒相剋、包要隔一顆', () => {
  assert.deepEqual(go(M({ 0: 1, 1: -7 }), 0), [8]); // 將不能吃卒
  assert.deepEqual(go(M({ 0: 7, 1: -1 }), 0), [1, 8]); // 卒可以吃將
  assert.deepEqual(go(M({ 0: 5, 1: -4, 8: -3 }), 0), [1]);
  assert.deepEqual(go(M({ 0: 6, 1: -7 }), 0), [8]); // 包不能吃隔壁
  assert.deepEqual(go(M({ 0: 6, 2: 99, 5: -1 }), 0), [1, 5, 8]);
  assert.deepEqual(go(M({ 0: 6, 2: 99, 5: 99 }), 0), [1, 8]);
  assert.deepEqual(go(M({ 7: 6, 6: -7, 8: -1 }), 7), [15]); // 不能跨列
});
test('暗棋：蓋著的棋不會洩漏、電腦自打都會結束、強弱有別', () => {
  const s = darkchess.create(seeded(1)); assert.ok(darkchess.view(s).b.every((x) => x === 99));
  for (let i = 0; i < 25; i++) self(darkchess, i, { level: 1 });
  const w = duel(darkchess, 16, 2, 1); assert.ok(w > 0, `淨勝 ${w}`);
});
test('排七：牌數守恆、扣分正確、不洩漏', () => {
  for (let i = 0; i < 30; i++) self(sevens, i, {}, (s) => {
    const on = s.row.reduce((a, w) => a + (w ? w[1] - w[0] + 1 : 0), 0);
    assert.equal(on + s.hands.flat().length + s.covered.flat().length, 52);
  });
  const s = sevens.create(seeded(2)); s.covered[0] = [5]; const v = sevens.view(s, 1);
  assert.deepEqual(v.covered[0], [-1]); assert.equal(v.hands[0], null);
  assert.throws(() => sevens.act(s, s.turn, { c: s.hands[s.turn].find((c) => c !== 27) }));
});
test('撿紅點：總分 280、桌面會撿完、零和', () => {
  assert.equal(Array.from({ length: 52 }, (_, i) => redten.points(i)).reduce((a, b) => a + b), 280);
  assert.ok(redten.pairs(0, 32) && redten.pairs(16, 17) && redten.pairs(48, 50) && !redten.pairs(36, 0));
  for (let i = 0; i < 80; i++) {
    const s = self(redten, i, {}, (g) => { if (g.phase === 'between') { assert.equal(g.table.length, 0); assert.equal(g.sum.reduce((a, b) => a + b), 280); } });
    assert.equal(s.scores.reduce((a, b) => a + b), 0);
  }
  assert.equal(typeof redten.view(redten.create(seeded(1)), 0).stock, 'number');
});
test('1A2B：判定、藏數字不洩漏、後手有最後一次機會', () => {
  assert.equal(abguess.judge('1234', '1356'), '1A1B'); assert.equal(abguess.ALL.length, 5040);
  const s = abguess.create();
  assert.throws(() => abguess.act(s, 0, { n: '1123' }));
  abguess.act(s, 1, { n: '5678' }); assert.throws(() => abguess.act(s, 1, { n: '5678' }));
  assert.equal(abguess.view(s, 0).secret[1], null); assert.deepEqual(abguess.actors(abguess.view(s, 0)), [0]);
  abguess.act(s, 0, { n: '1234' });
  abguess.act(s, 0, { n: '5678' }); assert.equal(s.over, null);
  const t = structuredClone(s);
  abguess.act(s, 1, { n: '1234' }); assert.deepEqual(s.over.winners, []);
  abguess.act(t, 1, { n: '1235' }); assert.deepEqual(t.over.winners, [0]);
});
test('1A2B：電腦自打會結束，認真的比讓讓我的強', () => {
  for (let i = 0; i < 20; i++) self(abguess, i, { level: 1 });
  const w = duel(abguess, 24, 2, 0); assert.ok(w > 4, `淨勝 ${w}`);
});
