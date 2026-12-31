import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES } from '../public/js/rules/index.js';
import { TERMS } from '../public/js/solo/terms.js';
import { PAIRS, CASES } from '../public/js/solo/pairs.js';
import { TRIVIA } from '../public/js/solo/trivia.js';
import { seeded } from '../public/js/rules/util.js';
import { Rooms } from '../server/rooms.js';
const { bluff: B, spy: S, relay: R, quiz: Q } = RULES;
test('多人題庫：不重複、格式完整', () => {
  for (const [l, len] of [[TERMS, 4], [PAIRS, 2]]) { assert.equal(new Set(l.map((x) => x[0])).size, l.length); for (const x of l) assert.equal(new Set(x).size, len, x[0]); }
  for (const t of TRIVIA) { assert.ok(t.length === 5 || t.length === 6, t[0]); assert.equal(new Set(t.slice(1, 5)).size, 4, t[0]); }
  assert.ok(TRIVIA.length >= 65); assert.equal(new Set(TRIVIA.map((t) => t[0])).size, TRIVIA.length); assert.ok(TERMS.every((t) => t.every((x) => [...x].length <= 24)), TERMS.flat().filter((x) => [...x].length > 24).join());
  for (const c of CASES) assert.ok(c.length === 5 && c[2].length === 3);
});
test('誰在唬爛：不洩漏正解，計分正確，太接近正解要重寫', () => {
  const s = B.create(seeded(3), { n: 3, rounds: 1 }), truth = TERMS[s.term][1];
  assert.throws(() => B.act(s, 0, { text: truth + '。' }), /接近/); for (const i of [0, 1, 2]) B.act(s, i, { text: '假的' + i }, seeded(1));
  assert.equal(s.phase, 'vote'); const v = B.view(s, 0); assert.ok(v.list.every((x) => !('kind' in x) && !('by' in x))); assert.equal(v.list.length, 4);
  const at = (t) => s.list.findIndex((x) => x.text === t); assert.throws(() => B.act(s, 0, { vote: at('假的0') }));
  B.act(s, 0, { vote: at(truth) }); B.act(s, 1, { vote: at('假的0') }); B.act(s, 2, { vote: at('假的0') });
  assert.deepEqual(s.scores, [40, 0, 0]); for (const i of [0, 1, 2]) B.act(s, i, { ready: 1 }); assert.deepEqual(s.over.winners, [0]);
});
test('誰是臥底：不知道自己的身分；抓到、沒抓到、逃跑', () => {
  const start = (n, seed) => S.create(seeded(seed), { n, games: 1 });
  let s = start(5, 1); const v = S.view(s, s.spy); assert.ok(!('spy' in v) && !('pair' in v)); assert.equal(v.word, s.pair[1]);
  assert.throws(() => S.act(s, s.spy, { text: '就是' + s.pair[1] }), /不能直接/);
  const talk = () => { for (let i = 0; i < s.n; i++) if (s.alive[i]) S.act(s, i, { text: '圓圓的' }); }, vote = (t) => { for (let i = 0; i < s.n; i++) if (s.alive[i] && s.phase === 'vote') S.act(s, i, { vote: i === t ? s.alive.findIndex((a, k) => a && k !== i) : t }); };
  talk(); assert.equal(s.phase, 'vote'); vote(s.spy); assert.equal(s.win, 'civ'); assert.equal(s.scores.reduce((a, b) => a + b), 4 * 15);
  s = start(5, 2); const civ = [0, 1, 2, 3, 4].filter((i) => i !== s.spy); talk(); vote(civ[0]); assert.equal(s.phase, 'out'); assert.ok(!('spy' in S.view(s, civ[0]))); S.timeout(s); assert.throws(() => S.act(s, civ[0], { text: '我還在' })); talk(); vote(civ[1]); S.timeout(s); talk(); vote(civ[2]); assert.equal(s.win, 'spy'); assert.ok(s.scores[s.spy] >= 25);
  s = start(4, 3); S.leave(s, s.spy); assert.equal(s.win, 'civ');
  s = start(6, 5); for (let k = 0; k < 40 && !s.over; k++) S.timeout(s, seeded(k)); assert.ok(s.over); // 全部的人都放著不管
});
test('傳話畫畫：每本輪過每個人，中途只看得到上一步，翻頁與按讚', () => {
  for (const n of [3, 4, 8]) {
    const s = R.create(seeded(n), { n }), ink = [{ c: 0, w: 0, p: [1, 1, 5, 5] }];
    for (let k = 0; k < s.steps; k++) for (let i = 0; i < n; i++) { const v = R.view(s, i); assert.ok(!('book' in v) && !('books' in v)); R.act(s, i, { step: k, ...(k % 2 ? { ink } : { text: `第${k}步${i}` }) }); }
    assert.equal(s.phase, 'show'); for (const b of s.books) assert.equal(new Set(b.map((e) => e.seat)).size, s.steps);
    const e = s.books[0][0]; R.act(s, (e.seat + 1) % n, { like: [0, 0] }); assert.throws(() => R.act(s, e.seat, { like: [0, 0] })); assert.throws(() => R.act(s, 0, { like: [0, 1] })); assert.equal(s.scores[e.seat], 10);
    R.act(s, 0, { flip: 0 }); R.act(s, 1, { flip: 0 }); assert.equal(R.pages(s), 1); while (!s.over) R.act(s, 0, { flip: R.pages(s) }); assert.deepEqual(s.over.winners, [e.seat]);
  }
  const s = R.create(seeded(1), { n: 3 }); assert.throws(() => R.act(s, 0, { step: 1, ink: [] })); R.timeout(s); assert.throws(() => R.act(s, 0, { step: 1, ink: [{ c: 0, w: 0, p: [1, 9999] }] })); R.timeout(s); R.timeout(s); assert.equal(s.phase, 'show');
});
test('搶答大賽：答案不外洩，先答對的分數高', () => {
  const s = Q.create(seeded(1), { n: 2, rounds: 2 }), r = s.order.indexOf(1); assert.ok(!('right' in Q.view(s, 0)) && !Q.view(s, 0).gain.length);
  Q.act(s, 0, { a: r }); assert.ok(!('picks' in Q.view(s, 1))); assert.throws(() => Q.act(s, 0, { a: 0 })); Q.act(s, 1, { a: (r + 1) % 4 }); assert.equal(s.phase, 'show'); assert.ok(s.scores[0] >= 20 && s.scores[1] === 0); Q.timeout(s, seeded(2)); Q.timeout(s); Q.timeout(s); assert.deepEqual(s.over.winners, [0]);
});
test('多人四款：放著不管也會自己走到結束', { timeout: 30e3 }, async () => {
  for (const g of ['bluff', 'spy', 'relay', 'quiz']) {
    const ms = Object.fromEntries(['write', 'vote', 'reveal', 'talk', 'out', 'end', 'make', 'show', 'ask'].map((k) => [k, 5])), Rm = new Rooms({ opt: { rounds: 2, games: 2, ms } }), a = Rm.create(g, { name: 'A' }); let last;
    for (const n of ['B', 'C', 'D']) Rm.join(a.code, { name: n }); Rm.connect(a.code, a.token, (m) => { last = m; }); Rm.start(a.code, a.token);
    for (let i = 0; i < 400 && !last.view.over; i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(last.view.over, g); Rm.map.forEach((r) => Rm.close(r));
  }
});
test('房間裡同名加編號、同頭像換顏色', async () => {
  const { Rooms } = await import('../public/js/rooms.js');
  const R = new Rooms(), a = R.create('quiz', { name: '小安', img: 'sprite:cat' });
  for (let i = 0; i < 7; i++) R.join(a.code, { name: '小安', img: i % 2 ? 'sprite:cat' : 'sprite:cat3' });
  const s = R.get(a.code).seats; assert.equal(new Set(s.map((p) => p.name)).size, 8); assert.equal(new Set(s.map((p) => p.img)).size, 8); assert.equal(s[0].img, 'sprite:cat'); assert.ok(s.every((p) => /^sprite:cat[1-7]?$/.test(p.img))); R.close(R.get(a.code));
});
