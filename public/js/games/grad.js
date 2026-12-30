import { h, put, avatar, award, sfx, restart } from '../ui.js';
import { burst } from '../fx.js';
import { db, update, me, count } from '../store.js';
import * as G from '../solo/grad-core.js';
const eff = (e, names) => h('span.eff', Object.entries(e || {}).filter(([, v]) => v).map(([k, v]) => h('i', { cls: (v > 0 ? 'plus' : 'minus') }, `${names[k]} ${v > 0 ? '+' : ''}${v}`)));

export function mount(root) {
  let g = db.saves.grad || null, role = g?.role || me().role, plan = [null, null, null], note = null;
  const el = h('div.wrap.page.g-grad'); root.append(el);
  const keep = () => update((d) => { if (!g || g.phase === 'end') delete d.saves.grad; else d.saves.grad = g; });
  function intro() {
    const R = G.ROLES[role], got = Object.keys(G.ENDINGS[role]).filter((k) => db.endings.includes(G.endKey(role, k))).length;
    put(el, h('h1', '學海生存記'), h('h3', '你現在是'),
      h('div.roles', Object.entries(G.ROLES).map(([k, r]) => h('button.role', { 'aria-pressed': String(k === role), onclick: () => { role = k; update(() => { me().role = k; }); sfx('tap'); intro(); } }, h('b', r.name), h('small', r.lead)))),
      h('p.lead', `${R.last + 1} 個階段，每階段從七張卡裡挑三張，排進${R.slots.join('、')}。順序很重要：有些卡接在一起會出事，有些會起飛。最後把${R.goal}推到 100，闖過${R.final}。`),
      h('h3', R.pick), h('div.cards', R.openers.map((k) => { const a = G.ADVISORS[k]; return h('button.gcard', { onclick: () => { g = G.create(role, k); plan = [null, null, null]; note = null; keep(); sfx('turn'); draw(); } }, h('b', a.name), h('span', a.desc), eff(a.eff, R.stats)); })),
      h('p.dim', `${R.title}已解鎖結局 ${got}／${Object.keys(G.ENDINGS[role]).length}`));
  }
  const R = () => G.roleOf(g), fx = (e) => eff(e, R().stats);
  const meters = () => h('div.stats', avatar(me().img, 56), Object.entries(R().stats).map(([k, n]) => h('div', { cls: g.st[k] < 20 && k !== 'p' ? 'low' : '' }, h('span', n, h('b', String(g.st[k]))), h('div.meter', h('i', { style: { width: g.st[k] + '%' } })))));
  const road = () => h('div.road', R().stages.slice(0, Math.max(R().last + 1, g.stage + 1)).map((s, i) => h('span', { cls: i < g.stage ? 'past' : i === g.stage ? 'now' : '' }, s)));
  function draw() {
    if (!g) return intro();
    const body = [];
    if (g.phase === 'plan') {
      const prevOf = (i) => (i ? plan[i - 1] : g.prev);
      body.push(h('h2', `${R().stages[g.stage]}：排出這段時間的計畫`),
        h('div.slots', R().slots.map((n, i) => { const id = plan[i]; const r = id && G.cardEffect(g, id, prevOf(i)); return h('button.slot', { cls: id ? 'full' : '', disabled: !id, onclick: () => { plan[i] = null; sfx('tap'); draw(); } }, h('small', n), id ? [h('b', G.CARDS[id].name), fx(r.total), r.link && h('em', r.link.text)] : h('span.dim', '選一張卡')); })),
        h('div.row.center', h('button.primary', { disabled: plan.includes(null), onclick: () => { G.commit(g, [...plan]); plan = [null, null, null]; note = null; keep(); draw(); } }, '就照這樣過'), h('span.dim', g.prev ? `上一段最後做的是「${G.CARDS[g.prev].name}」，會影響第一格` : '點卡片放進格子，再點一次格子可以收回')),
        h('div.cards', g.hand.map((id) => { const c = G.CARDS[id], i = plan.indexOf(null), r = G.cardEffect(g, id, i < 0 ? null : prevOf(i)), used = plan.includes(id); return h('button.gcard', { disabled: used || i < 0, cls: r.link && !used ? (Object.values(r.link.eff).reduce((a, b) => a + b) > 0 ? 'good' : 'bad') : '', onclick: () => { plan[i] = id; sfx('place'); draw(); } }, h('b', c.name), h('span', c.desc), fx(r.base), r.link && !used && h('em', '連動：' + r.link.text)); })));
    } else if (g.phase === 'card') {
      const id = g.plan[g.step], r = G.cardEffect(g, id, g.prev);
      body.push(note, h('div.scene', h('small', `${R().stages[g.stage]}・${R().slots[g.step]}`), h('h2', G.CARDS[id].name), h('p', G.CARDS[id].desc), r.link && h('p', h('em', r.link.text)), fx(r.total),
        h('div.row', h('button.primary', { onclick: () => { G.playCard(g); note = null; sfx('place'); after(); } }, '就這麼做'))));
    } else if (g.phase === 'event') {
      const e = G.EVENTS[g.ev];
      body.push(h('div.scene.event', h('small', '突發狀況'), h('h2', e.t), h('div.row', ['a', 'b'].map((s) => h('button.choice', { onclick: () => { const r = G.choose(g, s); note = h('p.after', r.text, ' ', fx(r.eff)); sfx('turn'); after(); } }, e[s][0])))));
    } else if (g.phase === 'defense') {
      const D = G.DEFENSE[g.role || 'ms'], d = D[g.step];
      body.push(h('div.scene.event', h('small', `${R().final}　${g.step + 1}／${D.length}`), h('h2', d.t), h('div.row', ['a', 'b'].map((s) => h('button.choice', { onclick: () => { G.choose(g, s); sfx('turn'); after(); } }, d[s][0])))));
    } else {
      const [n, t] = G.ENDINGS[g.role || 'ms'][g.end];
      body.push(note, h('div.scene.end', avatar(me().img, 112), h('small', `${R().title}・結局`), h('h1', n), h('p', t), h('div.log', g.log.map((l) => h('span', { cls: l.link ? 'link' : '', title: l.link || '' }, G.CARDS[l.card].name))), h('div.row', h('button.primary', { onclick: () => { g = null; draw(); } }, '再來一次'), h('a.btn', { href: '#card' }, '看結局收集'))));
    }
    put(el, meters(), road(), g.phase === 'plan' ? note : null, body, g.phase !== 'end' && h('div.row', { style: { 'margin-top': '24px' } }, restart('重新玩', '目前的進度會清掉，回到選身分的地方。', () => { g = null; plan = [null, null, null]; note = null; keep(); draw(); })));
  }
  function after() {
    keep();
    if (g.phase === 'end') {
      const key = G.endKey(g.role || 'ms', g.end), first = !db.endings.includes(key);
      if (first) update((d) => { d.endings.push(key); });
      const grad = !['sea', 'chicken', 'swap', 'quit'].includes(g.end);
      count('grad', 'play'); if (grad) count('grad', 'win');
      sfx(grad ? 'jackpot' : 'bad'); if (grad) burst(2); award((grad ? 6 : 3) + (first ? 4 : 0), first ? '解鎖新結局' : '');
    }
    draw(); scrollTo({ top: 0 });
  }
  draw();
}
