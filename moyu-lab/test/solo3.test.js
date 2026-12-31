import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../public/js/solo/paper-core.js';
import * as M from '../public/js/solo/meeting-core.js';
import * as T from '../public/js/solo/typing-core.js';
import { seeded } from '../public/js/rules/util.js';
test('論文投稿：會玩的人比亂按的人好，每一場都會結束', () => {
  const run = (seed, smart) => { const r = seeded(seed), s = P.create(r); let n = 0; while (!s.end && n++ < 300) { if (s.phase === 'review') { const o = P.COMMENTS[s.list[s.i]].o; let k = Math.floor(r() * 3); if (smart) k = o.map((x, i) => [x.q * 1.2 + x.m * 2.5 + (s.s < 35 ? x.s * 1.5 : x.s * 0.4) - x.w * 0.6, i]).sort((a, b) => b[0] - a[0])[0][1]; P.reply(s, k, r); } else if (smart) { if (s.s < 40) P.work(s, 'rest', r); else if (s.q < 70 && s.w < 45) P.work(s, s.q < 60 ? 'exp' : 'write', r); else { const l = P.JOURNALS.filter((j) => !s.tried.includes(j.id)); P.submit(s, (l.find((j) => P.chance(s, j) > 0.45) || l.at(-1)).id, r); } } else if (r() < 0.5) P.work(s, Object.keys(P.ACTIONS)[Math.floor(r() * 4)], r); else { const l = P.JOURNALS.filter((j) => !s.tried.includes(j.id)); P.submit(s, l[Math.floor(r() * l.length)].id, r); } } assert.ok(s.end, 'stuck'); return P.score(s); };
  const avg = (f) => Array.from({ length: 200 }, (_, i) => f(i)).reduce((a, b) => a + b) / 200, a = avg((i) => run(i, true)), b = avg((i) => run(i, false)); assert.ok(a > b + 15 && a < 140, `${a} ${b}`);
  assert.equal(P.COMMENTS.every((c) => c.o.length === 3 && c.o.every((o) => o.r && Number.isFinite(o.w))), true);
});
test('meeting：混著用會贏，只用一招會出事', () => {
  const run = (seed, f) => { const r = seeded(seed), s = M.create(r); while (!s.end) M.answer(s, f(s), r); return s; }, rate = (f) => Array.from({ length: 200 }, (_, i) => run(i, f)).filter((s) => s.end === 'ok').length / 200;
  const mixd = rate((s) => (s.last !== 2 && s.s < 45 ? 2 : M.risk(s) < 0.3 ? 1 : s.last === 2 ? 0 : 2)), out = [rate(() => 0), rate(() => 1), rate(() => 2)]; assert.ok(mixd > 0.7, `${mixd}`); assert.ok(out.every((x) => x < 0.45), out.join()); assert.ok(M.ASKS.every((a) => a.length === 4 && a.slice(1).every((x) => x.length === 2)));
});
test('打字：打對擊退、漏接扣信箱、廣告信不扣', () => {
  for (const lang of ['zh', 'en']) { const r = seeded(4), s = T.create(lang); let c = 0; while (!s.over && s.t < 600) { T.step(s, 0.05, r); s.ev.length = 0; if ((c += 0.05) > 2.2) { const m = s.mails.filter((x) => x.word).sort((a, b) => b.y - a.y)[0]; if (m) { assert.ok(T.type(s, m.word + (lang === 'zh' ? '' : '!'))); c = 0; } } } assert.ok(s.over && s.kills > 25 && s.t > 60, `${lang} ${s.kills} ${s.t}`); }
  const s = T.create(); s.wait = false; while (!s.over) T.step(s, 0.05, seeded(1)); assert.ok(s.t > 20 && s.t < 90, String(s.t)); assert.equal(T.type(T.create(), ''), null);
  assert.equal(new Set(T.ZH.map((x) => x[2])).size, T.ZH.length); assert.equal(new Set(T.EN.map((x) => x[2])).size, T.EN.length);
});
import { until, inUnit, UNITS, valid } from '../public/js/solo/days.js';
import { normalize } from '../public/js/store.js';
test('倒數：天數、單位、存檔檢查', () => {
  assert.equal(until('2027-01-01', '2026-12-25'), 7); assert.equal(until('2026-12-20', '2026-12-25'), -5); assert.equal(until('2028-03-01', '2028-02-28'), 2);
  for (let k = 0; k < UNITS.length * 2; k++) { const u = inUnit(214, k); assert.ok(u.num && u.name && !/NaN/.test(u.num)); } assert.ok(!valid({ name: 'x', date: 'abc' }));
  const d = normalize({ app: 'moyu-lab', fun: { days: [{ name: '畢業', date: '2027-06-30' }, { name: 3 }, null], medals: { first: '2026-12-25', '<b>': 'x', bad: 5 }, oops: false } });
  assert.deepEqual(d.fun.days, [{ name: '畢業', date: '2027-06-30' }]); assert.deepEqual(d.fun.medals, { first: '2026-12-25' }); assert.equal(d.fun.oops, false); assert.deepEqual(normalize({ app: 'moyu-lab', fun: { days: 5, medals: [] } }).fun.medals, {});
});
import * as K from '../public/js/solo/klondike-core.js';
test('接龍提示：每一步都合法、照著做一定會停，說沒有路就真的動不了', () => {
  let wins = 0, dead = 0, lost = 0, worst = 0; const N = 40;
  for (let seed = 0; seed < N; seed++) for (const draw of [1, 3]) {
    const g = K.create(draw, seeded(seed)); let n = 0;
    while (!K.won(g) && n++ < 1500) { const t0 = performance.now(), t = K.hint(g); worst = Math.max(worst, performance.now() - t0); if (!t || t.dead) { dead += !!t; lost += !t; break; } for (const m of t.path) assert.ok(m === 'deal' ? K.deal(g) : K.move(g, ...m), JSON.stringify(t)); }
    assert.ok(n < 1500, `繞圈 ${seed}/${draw}`); wins += K.won(g);
  }
  assert.ok(wins >= N * 2 * 0.25, `${wins}`); console.log(`# 提示照做 ${wins}/${N * 2} 局收完，最慢 ${Math.round(worst)}ms，死局 ${dead}，看不出來 ${lost}`);
  const g = { draw: 1, stock: [], waste: [], home: [0, 0, 0, 0], cols: [{ up: [48], down: [0] }, ...[50, 51, 46, 45, 41, 42].map((c) => ({ up: [c], down: [1] }))], moves: 0 }; assert.deepEqual(K.hint({ ...g, cols: g.cols.map((c, i) => ({ up: [[48, 49, 50, 51, 40, 41, 42][i]], down: [4 + i] })) }), { dead: true });
});
test('打字：第一封會等人，指得出現在該打哪一封', () => {
  const s = T.create(); for (let i = 0; i < 2000; i++) T.step(s, 0.05, seeded(2)); assert.equal(s.mails.length, 1); assert.equal(s.life, 5); assert.equal(T.aim(s, '').id, s.mails[0].id); assert.equal(T.aim(s, [...s.mails[0].word][0]).id, s.mails[0].id);
  T.type(s, s.mails[0].word); const r = seeded(3); while (s.mails.length < 2) T.step(s, 0.05, r); const low = [...s.mails].sort((a, b) => b.y - a.y)[0]; assert.equal(T.aim(s, '').id, low.id); const o = s.mails.find((m) => m !== low); assert.equal(T.aim(s, o.word).id, o.id);
});
