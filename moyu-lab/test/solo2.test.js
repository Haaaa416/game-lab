import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { seeded } from '../public/js/rules/util.js';
import { generate, solve, CLUES } from '../public/js/solo/sudoku-core.js';
import * as K from '../public/js/solo/klondike-core.js';
import * as M from '../public/js/solo/match-core.js';
import { SOKO, NONO } from '../public/js/solo/puzzles.js';
import { parse, step, solved, solve as solveSoko } from '../public/js/solo/soko-core.js';
import { clues, solveLines } from '../public/js/solo/nono-core.js';
import { halfRows } from '../public/js/sprites.js';
import * as F from '../public/js/solo/fish-core.js';
import * as S from '../public/js/solo/shop-core.js';
import { GAMES, CATS } from '../public/js/catalog.js';
import { RULES } from '../public/js/rules/index.js';

test('課表：代號不重複、檔案都在、可連線的都有規則', () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  assert.equal(new Set(GAMES.map((g) => g.code)).size, GAMES.length);
  for (const g of GAMES) { assert.ok(CATS[g.cat]); assert.ok(existsSync(new URL(`../public/js/games/${g.id}.js`, import.meta.url)), g.id); }
  assert.deepEqual(GAMES.filter((g) => g.online).map((g) => g.id).sort(), Object.keys(RULES).sort());
});
test('數獨：每種難度都只有一個解', () => {
  for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 4; i++) {
    const { q, a } = generate(lv, seeded(i + lv * 10));
    assert.equal(solve(q.slice(), 2), 1);
    assert.ok(q.every((v, k) => !v || v === a[k]));
    assert.ok(q.filter(Boolean).length <= CLUES[lv] + 3);
  }
});
test('接龍：隨便亂玩牌也不會多或少，自動收牌可以收完', () => {
  let wins = 0;
  for (let i = 0; i < 60; i++) {
    const r = seeded(i), g = K.create(i % 2 ? 3 : 1, r), all = () => [...g.stock, ...g.waste, ...g.home.flatMap((n, u) => Array.from({ length: n }, (_, k) => k * 4 + u)), ...g.cols.flatMap((c) => [...c.down, ...c.up])];
    for (let n = 0; n < 500 && !K.won(g); n++) {
      if (K.canFinish(g)) { while (K.finishStep(g)); assert.ok(K.won(g)); break; }
      let done = false;
      for (const f of ['w', 'c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6']) { const len = f === 'w' ? 1 : g.cols[+f[1]].up.length, t = K.auto(g, f, len) || K.auto(g, f, 1); if (t && r() < 0.8 && (K.move(g, f, len, t) || K.move(g, f, 1, t))) { done = true; break; } }
      if (!done) K.deal(g);
      const a = all(); assert.equal(a.length, 52); assert.equal(new Set(a).size, 52);
    }
    if (K.won(g)) wins++;
  }
  assert.ok(wins > 3, `贏 ${wins}`);
});
test('消消樂：開局沒有現成連線且有步可走，連鎖一定會停', () => {
  for (let i = 0; i < 40; i++) {
    const r = seeded(i); let b = M.create(r); assert.equal(M.runs(b).length, 0);
    for (let n = 0; n < 30; n++) {
      const h = M.hint(b); if (!h) { b = M.create(r); continue; }
      let { b: x, seed } = M.trade(b, ...h), k = 0;
      for (let w; (w = M.wave(x, seed, h)); seed = null) { assert.ok(++k < 100); assert.ok(w.hit.length >= 3); x = M.drop(w.b, r); }
      assert.ok(k >= 1); assert.ok(x.every((v) => v >= 0)); b = x;
    }
  }
});
test('搬家公司：每一關都解得開，最少推數正確', () => {
  for (const [n, l] of SOKO.entries()) {
    const s0 = parse(l.rows); assert.equal(s0.box.length, s0.goal.length);
    const reach = (s) => { const seen = new Set([s.me]), q = [s.me]; for (const c of q) for (const d of [1, -1, s.w, -s.w]) { const t = c + d; if (!s.wall[t] && !s.box.includes(t) && !seen.has(t)) { seen.add(t); q.push(t); } } return seen; };
    const key = (s, r) => [...s.box].sort((a, b) => a - b).join() + '|' + Math.min(...r);
    let front = [s0], d = 0, ok = false; const seen = new Set([key(s0, reach(s0))]);
    while (front.length && !ok) {
      d++; const nx = [];
      for (const s of front) { const r = reach(s); for (const b of s.box) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const from = b - dx - dy * s.w; if (!r.has(from)) continue; const t = step({ ...s, me: from }, dx, dy); if (!t) continue; const k = key(t, reach(t)); if (seen.has(k)) continue; seen.add(k); if (solved(t)) ok = true; nx.push(t); } }
      front = nx;
    }
    assert.ok(ok, `第 ${n + 1} 關無解`); assert.equal(d, l.pushes, `第 ${n + 1} 關`);
  }
});
test('數織：每一題都不用猜就能解', () => {
  for (const p of NONO) assert.ok(solveLines(clues(halfRows(p.id).map((r) => [...r].map((c) => (p.on.includes(c) ? 1 : 0))))).done, p.name);
});
test('摸魚池：24 種都釣得到，解鎖門檻到得了', () => {
  assert.equal(Object.keys(F.FISH).length, 24);
  const got = new Set(), r = seeded(1);
  for (const s of Object.keys(F.SPOTS)) for (const h of [2, 14, 22]) for (let i = 0; i < 4000; i++) { const f = F.roll(s, 0, h, r); got.add(f.id); assert.ok(f.cm >= F.FISH[f.id].w[0] && f.cm <= F.FISH[f.id].w[1]); assert.ok(F.price(f.id, f.q) > 0); }
  assert.equal(got.size, 24);
  const at = (s) => Object.values(F.FISH).filter((f) => f.s === s).length;
  assert.ok(at('pool') >= F.SPOTS.creek.need && at('pool') + at('creek') >= F.SPOTS.harbor.need);
});
test('飲料店：十四天內結束，擋掉不合理的計畫', () => {
  for (let i = 0; i < 200; i++) {
    const r = seeded(i), s = S.create(r); let n = 0;
    while (!['end', 'bust'].includes(s.phase)) { assert.ok(++n < 40); if (s.phase === 'plan') S.open(s, { price: 50, prep: Math.min(60, Math.max(0, Math.floor(s.cash / S.unit(s, 'boba')))), promo: 'none', menu: 'boba' }, r); else S.answer(s, r() < 0.5 ? 'a' : 'b', r); }
    assert.ok(Number.isInteger(s.cash));
  }
  assert.throws(() => S.open(S.create(), { price: -5, prep: 10, promo: 'none', menu: 'tea' }));
  assert.throws(() => S.open(S.create(), { price: 50, prep: 5.5, promo: 'none', menu: 'tea' }));
});
test('搬家公司：看答案的解法走得通而且推數最少，卡死時回報無解', () => {
  for (const [n, l] of SOKO.entries()) {
    let s = parse(l.rows);
    const t = Date.now(), p = solveSoko(s);
    assert.ok(Date.now() - t < 1500, `第 ${n + 1} 關算太久`);
    for (const m of p) { s = step(s, ...m); assert.ok(s); }
    assert.ok(solved(s)); assert.equal(s.pushes, l.pushes);
  }
  assert.equal(solveSoko(parse(['#####', '#$  #', '# @.#', '#####'])), null);
});
test('飲料店：固定一招開不成名店，會看客群的才行', () => {
  const run = (plan, buy) => { let t = 0; for (let i = 0; i < 80; i++) { const r = seeded(i), s = S.create(r); while (!['end', 'bust'].includes(s.phase)) { if (s.phase === 'plan') { if (buy) for (const k of ['sign', 'cat', 'leaf', 'sealer', 'app']) if (s.day < 8 && !s.ups.includes(k) && s.cash > S.UPS[k].price + 3500) S.buyUp(s, k); const p = plan(s); p.prep = Math.min(p.prep, Math.max(0, Math.floor((s.cash - S.PROMO[p.promo][1]) / S.unit(s, p.menu)))); if (S.PROMO[p.promo][1] > s.cash) p.promo = 'none'; S.open(s, p, r); } else S.answer(s, 'a', r); } t += s.cash; } return t / 80; };
  const fixed = run(() => ({ price: 50, prep: 60, promo: 'none', menu: 'boba' }));
  const smart = run((s) => { let top = -1e9, o; for (const menu in S.MENU) for (const promo in S.PROMO) for (let price = 30; price <= 80; price += 5) { const g = S.guess(s, { price, menu, promo }), d = Math.min((g[0] + g[1]) / 2, S.cap(s)), prep = Math.max(0, Math.round(d - s.stock)), v = d * price * (promo === 'bogo' ? 0.76 : 1) - prep * S.unit(s, menu) - S.PROMO[promo][1]; if (v > top) { top = v; o = { price, prep, promo, menu }; } } return o; }, true);
  assert.ok(fixed < 8000 && smart > 28000, `固定 ${fixed} 聰明 ${smart}`);
});
