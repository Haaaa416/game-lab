import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES } from '../public/js/rules/index.js';
import { LIST, norm } from '../public/js/rules/words.js';
import { seeded } from '../public/js/rules/util.js';
import { Rooms } from '../server/rooms.js';
import * as L from '../public/js/solo/laughs.js';
const { chess: C, sketch: S } = RULES;
const sq = (n) => 'abcdefgh'.indexOf(n[0]) + (8 - +n[1]) * 8;
function fen(f) {
  const [b, t, c, e] = f.split(' '), s = C.create();
  s.b = b.split('/').flatMap((r) => [...r].flatMap((x) => (/\d/.test(x) ? Array(+x).fill(0) : [(x === x.toUpperCase() ? 1 : -1) * (' pnbrqk'.indexOf(x.toLowerCase()))])));
  s.turn = t === 'w' ? 0 : 1; s.cr = [...'KQkq'].map((x) => +c.includes(x)); s.ep = e === '-' ? -1 : sq(e); s.hist = []; return s;
}
const perft = (s, d) => { let n = 0; for (const m of C.legal(s)) { if (d === 1) { n++; continue; } const c = structuredClone(s); C.act(c, c.turn, m); c.over = null; n += perft(c, d - 1); } return n; };
test('西洋棋：perft 與公認數字相符（含入堡、過路兵、升變）', () => {
  assert.deepEqual([1, 2, 3].map((d) => perft(C.create(), d)), [20, 400, 8902]);
  assert.deepEqual([1, 2].map((d) => perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), d)), [48, 2039]);
  assert.deepEqual([1, 2, 3, 4].map((d) => perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), d)), [14, 191, 2812, 43238]);
  assert.deepEqual([1, 2, 3].map((d) => perft(fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -'), d)), [6, 264, 9467]);
  assert.deepEqual([1, 2, 3].map((d) => perft(fen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -'), d)), [44, 1486, 62379]);
});
test('西洋棋：將死、逼和、重複、子力不足', () => {
  const s = C.create(); for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) C.act(s, s.turn, { f: sq(m.slice(0, 2)), t: sq(m.slice(2)) });
  assert.deepEqual(s.over, { winners: [1], reason: '將死' });
  let t = fen('7k/5Q2/8/8/8/8/8/K7 w - -'); C.act(t, 0, { f: sq('f7'), t: sq('g6') }); assert.match(t.over.reason, /逼和/);
  t = C.create(); for (let i = 0; i < 8 && !t.over; i++) { const [f, to] = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']][i % 4]; C.act(t, t.turn, { f: sq(f), t: sq(to) }); } assert.match(t.over.reason, /重複/);
  t = fen('k7/8/8/8/8/8/1p6/K1N5 w - -'); C.act(t, 0, { f: sq('a1'), t: sq('b2') }); assert.match(t.over.reason, /子力不足/);
});
test('西洋棋：電腦找得到兩步殺，強的贏弱的', () => {
  const s = fen('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - -'); s.opt = { level: 1 }; C.act(s, 0, C.bot(s, 0)); assert.equal(s.over?.reason, '將死');
  let w = 0; for (let g = 0; g < 2; g++) { const r = seeded(g), t = C.create(); for (let n = 0; !t.over && n < 160; n++) { t.opt.level = t.turn === g ? 1 : 0; C.act(t, t.turn, C.bot(t, t.turn, r)); } if (t.over?.winners[0] === g) w++; }
  assert.ok(w >= 1, String(w));
});

test('題庫：沒有重複，猜法會忽略空白、標點和臺／台', () => {
  assert.ok(LIST.length > 180); assert.equal(new Set(LIST.map((x) => x.word)).size, LIST.length);
  assert.equal(norm(' 臺灣 黑熊！'), '台灣黑熊');
});
const wordOf = (s) => LIST[s.word].word;
test('你畫我猜：不洩題、計分、輪流、結束', () => {
  const s = S.create(seeded(1), { n: 3, rounds: 1 });
  assert.equal(s.drawer, 0); assert.equal(S.view(s, 1).choices.length, 0); assert.equal(S.view(s, 0).choices.length, 3);
  assert.throws(() => S.act(s, 1, { pick: s.choices[0] }));
  S.act(s, 0, { pick: s.choices[0] });
  const hidden = S.view(s, 1); assert.equal(hidden.word, null); assert.ok(!JSON.stringify(hidden).includes(wordOf(s))); assert.ok(!('start' in hidden)); assert.deepEqual(hidden.used, []);
  assert.equal(S.view(s, 0).word, wordOf(s));
  assert.throws(() => S.live(s, 1, { ink: [{ c: 0, w: 0, p: [1, 1] }] })); assert.throws(() => S.live(s, 0, { ink: [{ c: 0, w: 0, p: [1, 99999] }] })); assert.throws(() => S.live(s, 0, { say: 'x' }));
  S.live(s, 0, { ink: [{ c: 2, w: 1, p: [1, 2, 3, 4] }, { k: 1, p: [5, 6] }] }); assert.deepEqual(s.ink, [{ c: 2, w: 1, p: [1, 2, 3, 4, 5, 6] }]);
  assert.ok(S.live(s, 1, { say: '亂猜一通' }).say);
  assert.equal(S.live(s, 1, { say: `是${wordOf(s)}嗎` }), null); S.act(s, 1, { say: `是${wordOf(s)}嗎` });
  assert.ok(!JSON.stringify(S.view(s, 2)).includes(wordOf(s))); assert.equal(S.view(s, 1).word, wordOf(s)); assert.throws(() => S.live(s, 1, { say: '我知道' }));
  S.act(s, 2, { say: wordOf(s) }); assert.equal(s.phase, 'reveal'); assert.ok(s.scores[1] > s.scores[2] && s.scores[0] > 0);
  S.timeout(s); assert.equal(s.drawer, 1); S.timeout(s); assert.equal(s.phase, 'draw');
  S.act(s, 1, { skip: 1 }); S.timeout(s); S.leave(s, 2); assert.ok(s.over); assert.deepEqual(s.over.winners, [1]);
});
test('你畫我猜：房間裡時間會自己走，提示會翻字，畫的人離開會換人', { timeout: 20e3 }, async () => {
  const R = new Rooms({ opt: { rounds: 1, ms: { pick: 60, draw: 400, reveal: 60 } } }), last = {}, live = [];
  const a = R.create('sketch', { name: 'A' }); assert.throws(() => R.start(a.code, a.token), /至少/);
  const ps = [a, R.join(a.code, { name: 'B' }), R.join(a.code, { name: 'C' })];
  ps.forEach((p, i) => R.connect(a.code, p.token, (m) => { if (m.type === 'live') live.push([i, m.d]); else last[i] = m; }));
  const until = async (f) => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 10)); } assert.fail('等太久'); };
  R.start(a.code, a.token); assert.throws(() => R.join(a.code, { name: 'D' }), /開始/);
  await until(() => last[1].view.phase === 'draw');
  R.move(a.code, a.token, { ink: [{ c: 0, w: 0, p: [1, 1, 2, 2] }] }); assert.deepEqual(live.map((x) => x[0]), [0, 1, 2]);
  if (last[1].view.mask.length > 1) await until(() => last[1].view.mask.some(Boolean));
  await until(() => last[1].view.drawer === 1); R.leave(a.code, ps[1].token); await until(() => last[2].view.drawer === 2);
  await until(() => last[0].view.over);
  R.join(a.code, { name: 'D' }); R.start(a.code, a.token); await until(() => last[0].view.n === 3); assert.equal(last[2].me, 1);
  for (const p of [a, ps[2]]) R.leave(a.code, p.token);
  R.map.forEach((r) => R.close(r));
});
test('你畫我猜：猜法寬鬆但不能亂槍打鳥', () => {
  const s = S.create(seeded(3), { n: 2 }), i = LIST.findIndex((x) => x.word === '小雞'); s.choices[0] = i; S.act(s, 0, { pick: i });
  for (const t of ['炸雞排', '貓狗雞牛羊', '小雞大象長頸鹿企鵝']) assert.ok(S.live(s, 1, { say: t }), t);
  for (const t of ['雞', '是一隻雞嗎', '小雞！', '這是小雞吧']) assert.equal(S.live(s, 1, { say: t }), null, t);
});
test('課間休息：內容格式正確、不重複，每日笑話輪完才重複', () => {
  assert.equal(new Set(L.JOKES.map((j) => j[0])).size, L.JOKES.length); assert.ok(L.JOKES.length >= 50 && L.JOKES.every((j) => j.length === 2 && j[0] && j[1]));
  const days = Array.from({ length: L.LIVE.length }, (_, i) => L.jokeOf(new Date(Date.UTC(2026, 11, 24 + i)).toISOString().slice(0, 10)));
  assert.equal(new Set(days).size, L.LIVE.length); assert.equal(L.LIVE[0], 55); assert.match(L.JOKES[0][0], /0\.051/); assert.ok(days.every((n) => n >= 55));
  assert.ok(L.TALK.every((t) => t.length === 5 && new Set(t.slice(2)).size === 3));
  assert.deepEqual(Object.keys(L.BREAK), Object.keys(L.SPOT));
  const lines = [...Object.values(L.BREAK).flat(), ...L.KIND]; assert.equal(new Set(lines).size, lines.length);
  const r = seeded(5); for (const role of ['ug', 'ms', 'phd', 'pd']) for (let h = 0; h < 24; h++) for (let dow = 0; dow < 7; dow++) { const t = L.oops({ mins: h, game: '接龍', hour: h, min: 5, dow, date: 25, month: 12, role, credits: 50, plays: 30 }, r); assert.ok(t && !/undefined|NaN/.test(t), t); }
  for (const k in L.KNOCK) assert.ok(L.knock(k, r));
});
