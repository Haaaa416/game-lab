import { h, put, award, sfx, copy } from '../ui.js';
import { db, update, count, today } from '../store.js';
import { JOKES, LIVE, jokeOf } from '../solo/laughs.js';
import { shake } from '../fx.js';
const REACT = [['ha', '笑了', '收進下面的清單了'], ['cold', '好冷', '冷到了，去喝點熱的'], ['hurt', '中槍', '這不是笑話，是紀錄片']];
export function mount(root) {
  const day = today(), first = jokeOf(day), card = h('div.lxjoke'), list = h('div'); let i = first, bag = [];
  root.append(h('div.wrap.page', h('h1', '每日一笑'), card, list));
  function show(open = false) {
    const [q, a] = JOKES[i];
    put(card, h('div.lxtop', h('span', i === first ? '今日份' : '加點的'), h('span', `第 ${LIVE.indexOf(i) + 1}／${LIVE.length} 則`)), h('p.lxq', q), open ? h('p.lxa', a) : h('button.primary', { onclick: () => { sfx('card'); show(true); } }, '然後呢？'),
      open && h('div.row.center', REACT.map(([k, n, t]) => h('button', { onclick: () => react(k, t) }, n))), open && h('div.row.center', h('button.small', { onclick: () => copy(`${q}\n……\n${a}`) }, '複製給朋友')));
  }
  function react(k, t) {
    sfx(k === 'ha' ? 'coin' : k === 'cold' ? 'bad' : 'hit'); if (k === 'hurt') shake(card);
    update((d) => { if (k === 'ha' && !d.fun.likes.includes(i)) d.fun.likes.unshift(i); });
    count('laugh', 'play');
    if (db.fun.laughDay !== day) { update((d) => { d.fun.laughDay = day; }); award(1, '今天有笑（或有冷到）'); }
    put(card, h('p.lxq', t), h('button.primary', { onclick: next }, '再來一則')); likes();
  }
  function next() { if (!bag.length) bag = LIVE.filter((n) => n !== i).sort(() => Math.random() - 0.5); i = bag.pop(); sfx('card'); show(); }
  function likes() { put(list, db.fun.likes.length > 0 && [h('h2', `笑過的 ${db.fun.likes.length} 則`), h('div.lxlikes', db.fun.likes.map((n) => h('details', h('summary', JOKES[n][0]), h('p', JOKES[n][1]))))]); }
  show(); likes();
}
