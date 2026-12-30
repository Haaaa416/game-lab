import test from 'node:test';
import assert from 'node:assert/strict';
import { seeded } from '../public/js/rules/util.js';
import * as gomoku from '../public/js/rules/gomoku.js';
import * as xiangqi from '../public/js/rules/xiangqi.js';
import * as bigtwo from '../public/js/rules/bigtwo.js';
import * as mahjong from '../public/js/rules/mahjong.js';

/** 讓電腦自己跟自己打完一整場，每一步都用只看得到自己牌的 view */
function selfPlay(R, rng, opt, max = 20000, each) {
  const s = R.create(rng, opt);
  let n = 0;
  while (!R.result(s)) {
    assert.ok(++n < max, '牌局沒有結束');
    const [seat] = R.actors(s);
    assert.notEqual(seat, undefined, '沒有人能行動');
    R.act(s, seat, R.bot(R.view(s, seat), seat, rng), rng);
    each?.(s);
  }
  return s;
}
const T = (str) => str.split(' ').flatMap((g) => {
  const z = { 東: 27, 南: 28, 西: 29, 北: 30, 中: 31, 發: 32, 白: 33 };
  const u = { m: 0, p: 9, s: 18 }[g.at(-1)];
  return u === undefined ? [...g].map((c) => z[c]) : [...g.slice(0, -1)].map((c) => u + +c - 1);
});
const tai = (r) => Object.fromEntries(r.list);

test('五子棋：連五獲勝、不能重複落子', () => {
  const s = gomoku.create();
  for (let i = 0; i < 4; i++) { gomoku.act(s, 0, { p: i }); gomoku.act(s, 1, { p: 30 + i }); }
  assert.throws(() => gomoku.act(s, 0, { p: 0 }));
  assert.throws(() => gomoku.act(s, 1, { p: 100 }));
  gomoku.act(s, 0, { p: 4 });
  assert.deepEqual(s.over.winners, [0]);
});
test('五子棋：邊界不會跨行連線', () => {
  const s = gomoku.create();
  [12, 13, 14, 15, 16].forEach((p, i) => { gomoku.act(s, 0, { p }); if (i < 4) gomoku.act(s, 1, { p: 100 + i * 2 }); });
  assert.equal(s.over, null);
});
test('五子棋：電腦會擋活四、會收尾', () => {
  for (const level of [1, 2]) {
    const s = gomoku.create(null, { level });
    for (const p of [112, 0, 113, 2, 114, 4, 115]) gomoku.act(s, s.turn, { p });
    assert.ok([111, 116].includes(gomoku.bot(s, 1).p));
  }
});
test('五子棋：強的電腦對弱的電腦佔優', () => {
  let w = 0;
  for (let g = 0; g < 4; g++) {
    const s = gomoku.create(), rng = seeded(g), strong = g % 2;
    while (!s.over) { s.opt.level = s.turn === strong ? 2 : 0; gomoku.act(s, s.turn, gomoku.bot(s, s.turn, rng)); }
    if (s.over.winners[0] === strong) w++;
  }
  assert.ok(w >= 3, `只贏 ${w} 盤`);
});

test('象棋：開局 44 種走法', () => assert.equal(xiangqi.legal(xiangqi.create()).length, 44));
test('象棋：perft(2)、perft(3) 與公認數字相符', () => {
  const perft = (s, d) => {
    let n = 0;
    for (const m of xiangqi.legal(s)) {
      if (d === 1) { n++; continue; }
      const c = structuredClone(s); xiangqi.act(c, c.turn, m); n += c.over ? 0 : perft(c, d - 1);
    }
    return n;
  };
  assert.equal(perft(xiangqi.create(), 2), 1920);
  assert.equal(perft(xiangqi.create(), 3), 79666);
});
const board = (o) => { const s = xiangqi.create(); s.b.fill(0); for (const [i, p] of Object.entries(o)) s.b[i] = p; s.hist = []; return s; };
test('象棋：王不見王，擋在中間的俥只能直走', () => {
  const s = board({ 4: -1, 85: 1, 49: 5 });
  const m = xiangqi.legal(s).filter((x) => x.f === 49);
  assert.ok(m.length && m.every((x) => x.t % 9 === 4));
});
test('象棋：電腦找得到一步致勝', () => {
  for (const level of [1, 2]) {
    const s = board({ 4: -1, 84: 1, 9: 5, 80: 5 }); // 雙俥錯
    s.opt = { level };
    xiangqi.act(s, 0, xiangqi.bot(s, 0));
    assert.deepEqual(s.over?.winners, [0]);
  }
});
test('象棋：重複局面會結束', () => {
  const s = xiangqi.create();
  const loop = [[81, 72], [0, 9], [72, 81], [9, 0]];
  for (let i = 0; i < 20 && !s.over; i++) { const [f, t] = loop[i % 4]; xiangqi.act(s, s.turn, { f, t }); }
  assert.deepEqual(s.over.winners, []);
});
test('象棋：單方長將判負', () => {
  const s = board({ 4: -1, 84: 1, 80: 5, 27: -7 });
  const loop = [[8, 17], [13, 4], [17, 8], [4, 13]];
  xiangqi.act(s, 0, { f: 80, t: 8 }); xiangqi.act(s, 1, { f: 4, t: 13 });
  for (let i = 0; i < 20 && !s.over; i++) { const [f, t] = loop[i % 4]; xiangqi.act(s, s.turn, { f, t }); }
  assert.equal(s.over.reason, '長將判負');
  assert.deepEqual(s.over.winners, [1]);
});
test('象棋：電腦對電腦能下完', () => { selfPlay(xiangqi, seeded(5), { level: 0 }); });

const C = (s) => s.split(' ').map((x) => bigtwo.RANKS.indexOf(x.slice(1)) * 4 + 'CDHS'.indexOf(x[0]));
const K = (s) => bigtwo.classify(C(s));
test('大老二：牌型與大小', () => {
  assert.equal(K('C3 D3').type, 'pair');
  assert.equal(K('C3 D4'), null);
  assert.equal(K('C3 D3 H3'), null);
  assert.equal(K('C3 D3 H3 C9 D9').type, 'full');
  assert.equal(K('C3 D3 H3 S3 D9').type, 'four');
  assert.equal(K('CJ DQ HK SA D2'), null);
  assert.equal(K('C3 C5 C7 C9 CJ'), null);
  assert.equal(K('C10 CJ CQ CK CA').type, 'sf');
  const gt = (a, b) => assert.ok(bigtwo.beats(K(a), K(b)) && !bigtwo.beats(K(b), K(a)), `${a} > ${b}`);
  gt('S3', 'H3'); gt('C2', 'SA'); gt('S9 C9', 'H9 D9');
  gt('C2 D3 H4 S5 D6', 'D10 CJ CQ CK CA');
  gt('C3 D4 H5 S6 D7', 'CA D2 H3 S4 D5');
  gt('C3 D3 H3 S3 D9', 'S2');
  gt('C3 C4 C5 C6 C7', 'C2 D2 H2 S2 C3');
  assert.ok(!bigtwo.beats(K('C3 D3 H3 C9 D9'), K('CA D2 H3 S4 D5')));
});
test('大老二：電腦自打 60 場，零和且不洩漏手牌', () => {
  for (let i = 0; i < 60; i++) {
    const s = selfPlay(bigtwo, seeded(i));
    assert.equal(s.scores.reduce((a, b) => a + b), 0);
  }
  const v = bigtwo.view(bigtwo.create(seeded(1)), 2);
  assert.deepEqual(v.hands.map(Boolean), [false, false, true, false]);
});

test('麻將：胡牌與向聽', () => {
  const c = (h) => { const a = Array(34).fill(0); T(h).forEach((t) => a[t]++); return a; };
  assert.ok(mahjong.isWin(c('123456789m 123p 東東東 55s'), 5));
  assert.ok(!mahjong.isWin(c('123456789m 124p 東東東 55s'), 5));
  assert.equal(mahjong.shanten(c('123456789m 123p 東東東 55s'), 5), -1);
  assert.equal(mahjong.shanten(c('123456789m 12p 東東東 55s'), 5), 0);
  assert.equal(mahjong.shanten(c('123456789m 12p 東東 55s 9s'), 5), 1);
  assert.deepEqual(mahjong.waits(T('123456789m 23p 東東東 55s'), 5), [9, 12]);
});
test('麻將：向聽數與胡牌判定一致（隨機 3000 手）', () => {
  const rng = seeded(9);
  for (let n = 0; n < 3000; n++) {
    const a = Array(34).fill(0);
    if (n % 2) { // 一半用隨機組好的胡牌
      for (let k = 0; k < 5; k++) { const i = Math.floor(rng() * 34); if (i < 27 && i % 9 < 7 && rng() < 0.6) { a[i]++; a[i + 1]++; a[i + 2]++; } else a[i] += 3; }
      a[Math.floor(rng() * 34)] += 2;
      if (a.some((x) => x > 4)) continue;
    } else for (let k = 0; k < 17;) { const i = Math.floor(rng() * 18); if (a[i] < 4) { a[i]++; k++; } }
    assert.equal(mahjong.shanten(a, 5) === -1, mahjong.isWin(a, 5), a.join(''));
  }
});
const base = { melds: [], flowers: [], seatWind: 1 };
test('麻將：台數', () => {
  let r = tai(mahjong.scoreHand({ ...base, hand: T('123456m 234p 456789s 55p'), win: 10, self: false }));
  assert.deepEqual(r, { 門清: 1, 平胡: 2 });
  r = tai(mahjong.scoreHand({ ...base, hand: T('111333555777999m').concat(T('22m')), win: 0, self: true }));
  assert.equal(r.清一色, 8); assert.equal(r.碰碰胡, 4); assert.equal(r.五暗刻, 8); assert.equal(r.門清自摸, 3);
  r = tai(mahjong.scoreHand({ ...base, hand: T('111333555777999m').concat(T('22m')), win: 0, self: false }));
  assert.equal(r.四暗刻, 5);
  r = tai(mahjong.scoreHand({ ...base, hand: T('中中中發發發白白 123456789m'), win: 0, self: false }));
  assert.equal(r.小三元, 4); assert.equal(r.混一色, 4); assert.equal(r.中, undefined);
  r = tai(mahjong.scoreHand({ ...base, hand: T('南南南東東東 123m 456p 789s 55s'), win: 27, self: false, flowers: [35] }));
  assert.equal(r.圈風東, 1); assert.equal(r.門風南, 1); assert.equal(r.正花夏, 1);
  const open = [0, 3, 9, 12, 18].map((i) => ({ k: 'chi', i }));
  r = tai(mahjong.scoreHand({ ...base, hand: T('55s'), melds: open, win: 22, self: false }));
  assert.equal(r.全求人, 2); assert.equal(r.門清, undefined);
});
test('麻將：電腦自打 40 場，牌數守恆、零和、不洩漏', () => {
  let wins = 0, draws = 0;
  for (let i = 0; i < 40; i++) {
    let prev = null;
    const s = selfPlay(mahjong, seeded(i), {}, 20000, (g) => {
      const melds = g.melds.flat().reduce((a, m) => a + (m.k.includes('kong') ? 4 : 3), 0);
      // 搶槓時被搶的那張由加槓者移到胡家，張數仍守恆
      assert.equal(g.wall.length + g.hands.flat().length + melds + g.flowers.flat().length + g.rivers.flat().length, 144);
      if (g.end && g.end !== prev) { prev = g.end; g.end.draw ? draws++ : wins++; }
    });
    assert.equal(s.scores.reduce((a, b) => a + b), 0);
  }
  assert.ok(wins > draws, `胡 ${wins} 流局 ${draws}`);
  const s = mahjong.create(seeded(3)), v = JSON.stringify(mahjong.view(s, 1));
  assert.ok(!v.includes(JSON.stringify(s.hands[0])));
  assert.equal(typeof mahjong.view(s, 1).wall, 'number');
});
