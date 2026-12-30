import { h, put, award, sfx, restart } from '../ui.js';
import { db, update, best, count } from '../store.js';
import { banner, burst, shake } from '../fx.js';
import * as P from '../solo/paper-core.js';
export function mount(root) {
  let s = db.saves.paper || null; const el = h('div.wrap.page.ppr'); root.append(el);
  const save = () => update((d) => { if (s && !s.end) d.saves.paper = s; else delete d.saves.paper; });
  const go = (f, name) => { const r = s.rejects; f(); sfx(s.rejects > r ? 'bad' : name); if (s.rejects > r) shake(el); save(); if (s.end) finish(); else draw(); };
  function start() { s = P.create(); save(); sfx('card'); draw(); }
  function intro() { put(el, h('h1', '論文投稿模擬器'), h('p.lead', '你有一篇論文、一百點理智和兩年時間。把它投到有人收為止。'), h('ul', ['品質越高，越容易送審和被接受。補實驗最有用，也最傷身。', '審稿人的意見要回覆。有些回法很爽，但是審稿人會記得。', '理智歸零，或過了兩年還沒上，就結束了。', '期刊越好分數越高；越快上、理智剩越多，也會加分。'].map((t) => h('li', t))), h('div.row', h('button.primary', { onclick: start }, '開始投稿')), db.stats.paper?.best > 0 && h('p', `最高 ${db.stats.paper.best} 分，上過 ${db.stats.paper.win || 0} 篇。`)); }
  const bar = (n, v, t, low) => h('span', { cls: low ? 'low' : '' }, h('b', n), t, h('div.meter', h('i', { style: { width: v + '%' } })));
  const top = () => [h('p.dim', '論文題目'), h('h2.pprt', s.title), h('div.pprs', bar('品質', s.q, s.q), bar('理智', s.s, s.s, s.s < 30), bar('時間', s.w / P.LIMIT * 100, `第 ${s.w} 週`, s.w > 80), h('span', h('b', '退稿'), `${s.rejects} 次`))];
  function draw() {
    if (s.phase === 'desk') put(el, top(), h('p.pprmsg', { role: 'status' }, s.msg), h('h3', '先改一改'), h('div.pprgrid', Object.entries(P.ACTIONS).map(([k, [n, d, w, x]]) => h('button.pprcard', { onclick: () => go(() => P.work(s, k), k === 'rest' ? 'turn' : 'place') }, h('b', n), h('span', d), h('small', `${w} 週・理智 ${x > 0 ? '+' : '−'}${Math.abs(x)}`)))), h('h3', '投出去'), h('div.pprgrid', P.JOURNALS.map((j) => { const no = s.tried.includes(j.id); return h('button.pprcard', { disabled: no, onclick: () => go(() => P.submit(s, j.id), 'turn') }, h('b', j.name), h('span', no ? '這一家已經退過你了' : j.desc), h('small', `${j.pts} 分・審 ${j.weeks} 週・送審機會${((c) => (c < 1 ? '渺茫' : `約 ${c} 成`))(Math.round(P.chance(s, j) * 10))}`)); })), h('div.row', restart('放棄這篇，寫新的', '這篇論文會被刪掉。', start)));
    else { const c = P.COMMENTS[s.list[s.i]]; put(el, top(), h('p.pprmsg', { role: 'status' }, s.msg), h('div.pprletter', h('small', `${P.JOURNALS.find((j) => j.id === s.j).name}　意見 ${s.i + 1}／${s.list.length}${s.round ? '（第二輪）' : ''}`), h('b', `審稿人 ${c.who}`), h('p', c.text)), h('div.lxopts', c.o.map((o, k) => h('button', { onclick: () => go(() => P.reply(s, k), 'card') }, o.t)))); }
    scrollTo(0, 0);
  }
  function finish() {
    const [t, d] = P.ENDS[s.end], n = P.score(s), ok = s.end === 'accept'; count('paper', ok ? 'win' : 'play'); if (ok) { update((x) => { x.stats.paper.play = (x.stats.paper.play || 0) + 1; }); banner('Accepted', '', 'win', 1600); burst(3); } sfx(ok ? 'jackpot' : 'bad'); const rec = best('paper', 'best', n); award(ok ? 4 + Math.floor(n / 25) : 1, ok ? '論文被接受了' : '至少有努力過');
    put(el, top(), h('div.xcert', h('h1', t), h('p', d), ok && h('p.xbest', P.JOURNALS.find((j) => j.id === s.j).name), h('p.lxnum', h('b', n), ' 分', rec && '　新紀錄')), h('div.row.center', h('button.primary', { onclick: start }, '再寫一篇'), h('a.btn', { href: '#' }, '回課表'))); scrollTo(0, 0); s = null;
  }
  if (s) draw(); else intro();
}
