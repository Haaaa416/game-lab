import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, KINDS } from '../public/js/market.js';
import { PERSONAS, IDS, line } from '../public/js/personas.js';
import { normalize } from '../public/js/store.js';
import { picks } from '../public/js/daily.js';
import { drama } from '../public/js/drama.js';
import { RULES } from '../public/js/rules/index.js';
import { seeded } from '../public/js/rules/util.js';
import { color } from '../public/js/sprites.js';

test('福利社：商品資料完整，配件圖畫得進 16×16', () => {
  for (const [k, i] of Object.entries(ITEMS)) {
    assert.ok(KINDS[i.kind], k); assert.ok(i.price >= 0 && i.desc);
    if (i.kind === 'acc') { assert.ok(i.y + i.half.length <= 16, k); for (const r of i.half) { assert.equal(r.length, 8, k); for (const c of r) assert.ok(c === '.' || color(c), `${k} ${c}`); } }
  }
});
test('存檔：舊存檔的學分變成累積學分，沒買的東西穿不上去', () => {
  const c = { id: 'a', name: 'A', img: 'sprite:cat' };
  const d = normalize({ app: 'moyu-lab', credits: 40, chars: [c], wear: { back: 'backGold', felt: 'feltWine' }, own: ['feltWine', 'xx', '__proto__'], saves: { shop: { day: 3 } } });
  assert.equal(d.earned, 40); assert.equal(d.wear.back, 'back0'); assert.equal(d.wear.felt, 'feltWine'); assert.ok(!d.own.includes('__proto__')); assert.equal(d.saves.shop, undefined); assert.deepEqual(d.old.shop, { day: 3 });
  assert.equal(normalize({ app: 'moyu-lab', credits: 3, earned: 90, chars: [c] }).earned, 90);
});
test('今日推薦：同一天固定、三門來自不同分類、不同天會換', () => {
  const days = Array.from({ length: 40 }, (_, i) => `2027-01-${i}`);
  for (const d of days) { const p = picks(d); assert.equal(new Set(p.map((g) => g.cat)).size, 3); assert.deepEqual(p, picks(d)); }
  assert.ok(new Set(days.flatMap((d) => picks(d).map((g) => g.id))).size > 20);
});
test('對手個性：台詞齊全，打法真的不同', () => {
  for (const k of IDS) for (const ev of ['hi', 'claim', 'big', 'win', 'lose', 'hurt', 'idle']) assert.ok(line(k, ev), `${k} ${ev}`);
  const R = RULES.mahjong, n = {}; for (const k of IDS) n[k] = { pong: 0, gun: 0, hands: 0 };
  for (let i = 0; i < 36; i++) {
    const r = seeded(i), who = IDS.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((x) => x[1]), s = R.create(r, {});
    let note = 0, end = null;
    while (!s.over) { const [a] = R.actors(s); R.act(s, a, R.bot(R.view(s, a), a, r, PERSONAS[who[a]].style), r); if (s.note && s.note.n !== note) { note = s.note.n; if (s.note.t === 'pong') n[who[s.note.p]].pong++; } if (!s.note) note = 0; if (s.end && s.end !== end) { end = s.end; who.forEach((w) => n[w].hands++); if (!end.draw && !end.self) n[who[end.from]].gun++; } }
  }
  const f = (k, x) => n[k][x] / n[k].hands;
  assert.ok(f('granny', 'pong') > 3 * f('senior', 'pong')); assert.ok(f('uncle', 'gun') > f('senior', 'gun'));
});
test('演出：所有對戰遊戲從頭到尾都不會出錯，結束時一定有橫幅', () => {
  for (const [id, R] of Object.entries(RULES)) if (!R.meta.min) for (let g = 0; g < 4; g++) {
    const r = seeded(g), s = R.create(r, { level: 0 }), ps = Array.from({ length: R.meta.seats }, (_, i) => ({ name: 'P' + i }));
    let a = null, last = null;
    for (;;) { const b = R.view(s, 0); last = drama(id, a, b, 0, ps); for (const [i, ev] of last.talk) { assert.ok(ps[i], id); assert.ok(line('granny', ev)); } if (b.over) break; a = b; const [p] = R.actors(s); R.act(s, p, R.bot(R.view(s, p), p, r), r); }
    assert.ok(last.banner, id);
  }
});
