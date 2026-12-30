import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../public/js/solo/grad-core.js';
import { seeded, shuffle } from '../public/js/rules/util.js';

test('學海生存記：每種身分的卡片、連動、開局與結局都接得起來', () => {
  for (const [id, r] of Object.entries(G.ROLES)) {
    assert.equal(r.stages.length, r.last + 3, id);
    for (const o of r.openers) assert.ok(G.ADVISORS[o], o);
    for (const c of r.cards) assert.ok(G.CARDS[c], c);
    assert.equal(new Set(r.cards).size, r.cards.length);
    assert.equal(G.DEFENSE[id].length, 3);
    assert.deepEqual(Object.keys(G.ENDINGS[id]).sort(), Object.keys(G.ENDINGS.ms).sort());
  }
  for (const [k, c] of Object.entries(G.CARDS)) {
    assert.ok(Object.values(G.ROLES).some((r) => r.cards.includes(k)), `${k} 沒有人用`);
    for (const a of Object.keys(c.after || {})) assert.ok(G.CARDS[a], `${k} 連動到不存在的 ${a}`);
  }
});
export function play(role, seed, smart) {
  const r = seeded(seed), R = G.ROLES[role], g = G.create(role, R.openers[seed % R.openers.length], r);
  const val = (e) => { let v = (e.p || 0) * 1.2; for (const k of ['s', 'w', 'f']) v += (e[k] || 0) * (g.st[k] < 25 ? 2.6 : g.st[k] < 45 ? 1.1 : 0.35); return v; };
  for (let n = 0; g.phase !== 'end'; n++) {
    assert.ok(n < 200, '沒有結束');
    if (g.phase === 'plan') {
      assert.equal(g.hand.length, 7);
      let best = shuffle([...g.hand], r).slice(0, 3);
      if (smart) { let top = -1e9; for (const a of g.hand) for (const b of g.hand) for (const c of g.hand) if (a !== b && b !== c && a !== c) { const v = val(G.cardEffect(g, a, g.prev).total) + val(G.cardEffect(g, b, a).total) + val(G.cardEffect(g, c, b).total); if (v > top) { top = v; best = [a, b, c]; } } }
      G.commit(g, best);
    } else if (g.phase === 'card') G.playCard(g);
    else if (g.phase === 'defense') G.choose(g, smart || r() < 0.5 ? 'a' : 'b', r);
    else { const e = G.EVENTS[g.ev]; assert.ok(e.who.includes({ ug: 'u', ms: 'm', phd: 'p', pd: 'd' }[role])); G.choose(g, (smart ? val(e.a[2]) >= val(e.b[2]) : r() < 0.5) ? 'a' : 'b', r); }
  }
  return g.end;
}
test('學海生存記：四種身分都玩得完，用心玩多半能過關', () => {
  for (const role of Object.keys(G.ROLES)) {
    const good = ['honor', 'phd', 'soul', 'poor', 'normal', 'laugh', 'late'];
    let ok = 0;
    for (let i = 0; i < 200; i++) { play(role, i, false); if (good.includes(play(role, i, true))) ok++; }
    assert.ok(ok > 150, `${role} 只有 ${ok}/200`);
  }
});
