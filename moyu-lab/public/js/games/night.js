import { h, put, avatar, award, sfx, toast, restart } from '../ui.js';
import { burst, shake } from '../fx.js';
import { db, update, me, count, best } from '../store.js';
import { sprite } from '../sprites.js';
import * as N from '../solo/night-core.js';
const NODE = { fight: ['普通攤位', '打一場，賺點錢'], elite: ['生意很好的攤', '比較難，但會掉寶物'], shop: ['雜貨攤', '花錢買寶物和吃的'], rest: ['廟口階梯', '回復 35% 體力'], event: ['人潮聚集處', '不知道在看什麼'], boss: ['路被擋住了', '頭目戰，躲不掉'] };

export function mount(root) {
  let g = db.saves.night || null;
  const el = h('div.wrap.page.g-night'); root.append(el);
  const keep = () => update((d) => { if (!g || g.phase === 'dead' || g.phase === 'win') delete d.saves.night; else d.saves.night = g; });
  const run = (f) => { try { f(); } catch (e) { return toast(e.message); } if (g.phase === 'dead' || g.phase === 'win') finish(); keep(); draw(); };
  function finish() {
    const win = g.phase === 'win', f = N.fame(g);
    count('night', 'play'); if (win) count('night', 'win');
    best('night', 'floor', g.floor); update((d) => { d.fame += f; });
    sfx(win ? 'jackpot' : 'bad'); if (win) burst(2.5); award(win ? 10 : Math.floor(g.floor / 2), win ? '打敗星期一' : '逛得很認真');
  }
  function intro() {
    put(el, h('h1', '夜市傳說'), h('p.lead', `${me().name}只是想出來買個宵夜。前面有十二攤，每四攤有一個頭目，最後等著你的是星期一。`),
      h('h3', '選一種逛法'), h('div.cards', Object.entries(N.CLASSES).map(([k, c]) => h('button.gcard', { onclick: () => { g = N.create(k, db.perks); keep(); sfx('turn'); draw(); } }, h('b', c.name), h('span', c.desc), h('small', `體力 ${c.hp}　攻擊 ${c.atk}　防禦 ${c.def}　爆擊 ${c.crit}%`)))),
      h('h3', `永久強化（名聲 ${db.fame}）`), h('p.dim', '每次逛完不管輸贏都會累積名聲。'),
      h('div.row', Object.entries(N.PERKS).map(([k, p]) => { const n = db.perks[k] || 0, cost = p.cost(n), full = n >= p.max; return h('button.big', { disabled: full || db.fame < cost, onclick: () => { update((d) => { d.fame -= cost; d.perks[k] = n + 1; }); sfx('eat'); intro(); } }, `${p.name} ${n}／${p.max}`, h('small', p.desc), h('small', full ? '已練滿' : `${cost} 名聲`)); })));
  }
  const bar = (v, m, c) => h('div.meter', { cls: c || '' }, h('i', { style: { width: Math.max(0, v / m * 100) + '%' } }), h('b', `${v}／${m}`));
  const status = () => h('div.hud', avatar(me().img, 56), h('div.grow', h('b', `${me().name}・${N.CLASSES[g.cls].name}`), bar(g.hp, g.max), h('small', `攻擊 ${g.atk}　防禦 ${g.def}　爆擊 ${g.crit}%　${g.coins} 元`)), h('div.floor', h('small', '第'), h('b', String(g.floor)), h('small', `攤／${N.LAST}`)));
  const bag = () => g.relics.length > 0 && h('div.bag', g.relics.map((r) => h('span', { title: N.RELICS[r].desc }, N.RELICS[r].name)));
  const msgs = () => g.msg.length > 0 && h('div.msgs', { role: 'status' }, g.msg.map((m) => h('p', m)));
  function draw() {
    if (!g) return intro();
    let b;
    if (g.phase === 'map') b = [msgs(), h('h2', '接下來往哪走？'), h('div.cards', g.paths.map((p) => h('button.gcard', { cls: 'n-' + p, onclick: () => run(() => { N.enter(g, p); sfx('tap'); }) }, h('b', NODE[p][0]), h('span', NODE[p][1]))))];
    else if (g.phase === 'fight') {
      const f = g.foe, c = N.CLASSES[g.cls], a = (k) => () => { const hp = f.hp; const me0 = g.hp; run(() => N.fight(g, k)); const hitFoe = g.foe && g.foe.hp < hp, hurt = g.hp < me0; sfx(hitFoe ? 'hit' : 'tap'); el.querySelector('.fighter.foe .mon')?.classList.toggle('struck', !!hitFoe); if (hurt) el.querySelector('.fighter:not(.foe) .mon')?.classList.add('struck'); if (g.msg.some((m) => m.includes('爆擊'))) shake(el.querySelector('.arena') || undefined); };
      b = [h('div.arena', h('div.fighter', h('img.mon', { src: avatarSrc(), alt: me().name }), g.focus && h('small.tag', '蓄力中')), h('div.fighter.foe', h('div.bubble', { cls: f.next === 'heavy' ? 'danger' : '' }, N.INTENT[f.next]), h('img.mon', { cls: f.boss ? 'bossmon' : '', src: sprite(f.id), alt: '' }), h('b', f.name), bar(f.hp, f.max, 'foebar'), h('small', `攻擊 ${f.atk}　防禦 ${f.def}`))), msgs(),
        h('div.moves', h('button.primary', { onclick: a('hit') }, '攻擊'), h('button', { disabled: g.cd > 0, onclick: a('skill') }, c.skill, h('small', g.cd ? `冷卻 ${g.cd}` : '技能')), h('button', { onclick: a('guard') }, '防禦', h('small', '傷害剩 35%，下一擊 1.5 倍')), Object.entries(N.FOOD).map(([k, i]) => g.food[k] > 0 && h('button', { onclick: a(k) }, `${i.name} ×${g.food[k]}`, h('small', i.desc))))];
    } else if (g.phase === 'loot') b = [msgs(), h('h2', '挑一樣帶走'), h('div.cards', g.loot.map((l, i) => { const [n, d] = l.startsWith('relic:') ? [N.RELICS[l.slice(6)].name, N.RELICS[l.slice(6)].desc] : N.LOOT[l]; return h('button.gcard', { cls: l.startsWith('relic:') ? 'good' : '', onclick: () => run(() => { N.takeLoot(g, i); sfx('eat'); }) }, h('b', n), h('span', d)); }))];
    else if (g.phase === 'shop') {
      const item = (k, n, d, price, sold) => h('button.gcard', { disabled: sold || g.coins < price, onclick: () => run(() => { N.buy(g, k); sfx('eat'); }) }, h('b', n), h('span', d), h('small', sold ? '已買' : `${price} 元`));
      b = [h('h2', `雜貨攤（你有 ${g.coins} 元）`), h('div.cards', g.stock.map((s) => item(s.k, N.RELICS[s.k].name, N.RELICS[s.k].desc, s.price, s.sold)), Object.entries(N.FOOD).map(([k, f]) => item(k, `${f.name}（有 ${g.food[k]}）`, f.desc, f.price))), h('div.row', h('button.primary', { onclick: () => run(() => N.leave(g)) }, '謝謝老闆，走囉'))];
    } else if (g.phase === 'event') { const e = N.EVENTS[g.ev]; b = [h('div.scene.event', h('h2', e.t), h('div.row', ['a', 'b'].map((s) => h('button.choice', { onclick: () => run(() => { N.answer(g, s); sfx('turn'); }) }, e[s][0]))))]; } else if (g.phase === 'told') b = [msgs(), h('div.row', h('button.primary', { onclick: () => run(() => N.leave(g)) }, '繼續逛'))];
    else b = [msgs(), h('div.scene.end', h('img.mon', { src: g.phase === 'win' ? avatarSrc() : sprite(g.foe.id), alt: '' }), h('h1', g.phase === 'win' ? '星期一被你打敗了' : `倒在第 ${g.floor} 攤`), h('p', g.phase === 'win' ? '你提著兩袋宵夜走回家。明天是星期二，還行。' : `${g.foe.name}看著你，遞來一張衛生紙。獲得 ${N.fame(g)} 名聲，可以拿去換永久強化。`), h('button.primary', { onclick: () => { g = null; draw(); } }, '再逛一次'))];
    put(el, status(), bag(), b, g.phase !== 'dead' && g.phase !== 'win' && h('div.row', { style: { 'margin-top': '24px' } }, restart('重新玩', '這一趟會直接結束，不會拿到名聲。', () => { g = null; keep(); draw(); })));
  }
  const avatarSrc = () => avatar(me().img).src;
  draw();
}
