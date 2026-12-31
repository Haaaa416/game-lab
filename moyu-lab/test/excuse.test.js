import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES } from '../public/js/rules/index.js';
import { SCENES, WORDS, appraise } from '../public/js/solo/excuses.js';
import { seeded } from '../public/js/rules/util.js';
import { Rooms } from '../server/rooms.js';
const X = RULES.excuse;
test('藉口鑑定所：投完票之前看不到作者，計分正確', () => {
  const s = X.create(seeded(2), { n: 3, rounds: 1 }), w = WORDS[s.word], T = ['第一個人說謊', `因為${w}的關係`, '第三個人的理由'];
  assert.throws(() => X.act(s, 0, { text: ' \n ' })); assert.throws(() => X.act(s, 0, { vote: [0, 0] }));
  X.act(s, 0, { text: '先亂寫' }); X.act(s, 0, { text: T[0] }); X.act(s, 1, { text: T[1] });
  assert.ok(!JSON.stringify(X.view(s, 2)).includes(T[0])); assert.deepEqual(X.view(s, 2).done, [0, 1]); assert.equal(X.view(s, 0).text, T[0]);
  X.act(s, 2, { text: T[2] }, seeded(1)); assert.equal(s.phase, 'vote');
  const v = X.view(s, 0); assert.ok(v.list.every((x) => !('seat' in x) && !('by' in x)) && !('order' in v) && !('texts' in v) && !v.gain.length); assert.equal(v.list.filter((x) => x.mine).length, 1);
  const at = (i) => s.order.indexOf(i);
  assert.throws(() => X.act(s, 0, { vote: [at(0), at(1)] }), /自己/); assert.throws(() => X.act(s, 0, { vote: [9, 0] })); assert.throws(() => X.act(s, 0, { text: '太晚' }));
  X.act(s, 0, { vote: [at(1), at(2)] }); X.act(s, 1, { vote: [at(0), at(0)] }); X.act(s, 2, { vote: [at(1), at(1)] });
  assert.equal(s.phase, 'reveal'); assert.deepEqual(s.scores, [20, 35, 10]); assert.deepEqual(X.view(s, 0).list.find((x) => x.seat === 1).by, [[0, 2], [2]]);
  for (const i of [0, 1, 2]) X.act(s, i, { ready: 1 });
  assert.deepEqual(s.over.winners, [1]); assert.equal(X.view(s, 0).best.text, T[1]);
});
test('藉口鑑定所：控制字元、長度、沒人寫、有人離開', () => {
  const s = X.create(seeded(4), { n: 4, rounds: 2 }); X.act(s, 0, { text: 'a\u202e\u0000b' + '長'.repeat(99) }); assert.equal([...s.texts[0]].length, 40); assert.ok(!/\u202e|\u0000/.test(s.texts[0]));
  X.timeout(s); assert.equal(s.phase, 'reveal'); X.timeout(s); X.timeout(s); assert.equal(s.phase, 'reveal'); // 第二題沒有人寫
  const t = X.create(seeded(4), { n: 4, rounds: 2 }); for (const i of [0, 1, 2]) X.act(t, i, { text: '理由' + i }); X.leave(t, 3); assert.equal(t.phase, 'vote'); X.leave(t, 2); X.leave(t, 1); assert.ok(t.over);
});
test('藉口鑑定所：內容不重複；鑑定結果固定；嚴肅的事不開玩笑', () => {
  assert.equal(new Set(SCENES).size, SCENES.length); assert.equal(new Set(WORDS).size, WORDS.length); assert.ok(WORDS.length >= 8);
  assert.deepEqual(appraise('貓坐在我的硬碟上'), appraise('貓坐在我的硬碟上'));
  for (const t of ['阿公過世了', '我在急診']) assert.ok(appraise(t).serious);
  for (const t of ['塞車', '我被外星人抓走，牠們借我的報告去看，看完說寫得不錯所以多留了兩個小時', '忘了', '睡過頭了真的很抱歉']) { const a = appraise(t); assert.ok(a.trust > 0 && a.trust < 100 && a.fresh > 0 && a.heard >= 0 && a.note && a.stamp); }
});
test('藉口鑑定所：房間要三個人才能開，時間會自己走到結束', { timeout: 15e3 }, async () => {
  const R = new Rooms({ opt: { rounds: 2, ms: { write: 60, vote: 60, reveal: 40 } } }), a = R.create('excuse', { name: 'A' }), b = R.join(a.code, { name: 'B' }); let last;
  assert.throws(() => R.start(a.code, a.token), /3/); const c = R.join(a.code, { name: 'C' });
  R.connect(a.code, a.token, (m) => { last = m; }); R.start(a.code, a.token);
  R.move(a.code, a.token, { text: '甲' }); R.move(a.code, b.token, { text: '乙' });
  for (let i = 0; i < 300 && !last.view.over; i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(last.view.over); for (const p of [a, b, c]) R.leave(a.code, p.token); R.map.forEach((r) => R.close(r));
});
