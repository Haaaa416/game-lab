import { h, put, avatar, sfx } from '../ui.js';
import { db, me, badge, nextTitle, today } from '../store.js';
import { fish } from '../sprites.js';
import { GAMES, CATS } from '../catalog.js';
import { picks, state, streak, EACH, ALL } from '../daily.js';
import { JOKES, jokeOf } from '../solo/laughs.js';
import { until, inUnit } from '../solo/days.js';
import { mark } from '../medals.js';
import { codeForm } from '../party.js';
import { ROLES, roleOf, TOTAL_ENDINGS } from '../solo/grad-core.js';

function progress(g) {
  const s = db.stats[g.id] || {}, sv = db.saves[g.id];
  if (g.id === 'fortune') return db.fortune.last === today() ? '今天抽過了' : '今天還沒抽';
  if (g.id === 'grad') return sv ? `存檔：${roleOf(sv).name} ${roleOf(sv).stages[sv.stage] || ''}` : db.endings.length ? `結局 ${db.endings.length}／${TOTAL_ENDINGS}` : '';
  if (sv) return '存檔：' + (g.save?.(sv) || '玩到一半');
  if (g.prog) return g.prog(s);
  if (s.best) return g.best ? g.best(s.best) : `最高 ${s.best} ${g.unit || '分'}`;
  return s.play ? `${s.win || 0} 勝／${s.play} 場` : s.win ? `完成 ${s.win} 次` : '';
}
let cat = '', rolls = 0;
export function mount(root) {
  const c = me(), nx = nextTitle(db.earned), dl = state(), days = streak();
  const pool = [['#ff6a45', '#d8431f', 8, 62, 96, 26], ['#ffd23f', '#d9a410', 34, 74, 72, 34], ['#ffffff', '#cfe6ea', 58, 16, 60, 40], ['#ff8fa3', '#e0607a', 78, 82, 84, 30], ['#12303b', '#0a1f27', 46, 44, 48, 22]];
  const resume = GAMES.find((g) => db.saves[g.id]);
  // 分類篩選：記在這次瀏覽裡，回首頁時還在
  const list = h('div'), chips = h('div.seg');
  const course = (g) => h('a.course', { href: '#' + g.id, cls: g.tone }, h('span.code', `${g.code}　${g.course}`), h('b', g.name), h('span.blurb', g.blurb), h('span.foot', h('span', `${g.time} 分鐘${g.online ? '・可連線' : ''}`), h('span', progress(g))));
  function fill() {
    put(chips, [['', '全部'], ...Object.entries(CATS).map(([k, [n]]) => [k, n])].map(([k, n]) => h('button', { 'aria-pressed': String(cat === k), onclick: () => { cat = k; sfx('tap'); fill(); } }, n)));
    put(list, Object.entries(CATS).filter(([k]) => !cat || cat === k).map(([k, [n, d]]) => [h('h3.cat', n, h('small', d)), h('div.courses', GAMES.filter((g) => g.cat === k).map(course))]));
  }
  fill();
  const any = () => { const o = GAMES.filter((g) => g.id !== 'fortune' && !g.group); if (++rolls >= 5) mark('fickle'); location.hash = o[Math.floor(Math.random() * o.length)].id; };
  const [jq, ja] = JOKES[jokeOf(today())], joke = h('div.lxtoday', h('b', '今日一笑'), h('span', jq), h('button.small', { onclick: () => { sfx('card'); put(joke, h('b', '今日一笑'), h('span', jq, h('strong', ja)), h('a.btn.small', { href: '#laugh' }, '再來一則')); } }, '然後呢？'));
  // 最近的一個倒數放在首頁，每天換一種單位
  const due = db.fun.days.map((x) => [until(x.date, today()), x]).filter(([n]) => n >= 0).sort((a, b) => a[0] - b[0])[0], unit = due && inUnit(due[0], Math.floor(Date.now() / 864e5));
  const left = due && h('a.lxtoday.cdhome', { href: '#countdown' }, h('b', '倒數'), h('span', due[0] ? `離${due[1].name}還有 ${due[0]} 天，大約 ${unit.num} ${unit.name}` : `今天就是${due[1].name}，加油`));
  root.append(
    h('section.pool',
      pool.map(([a, b, x, y, w, t], i) => h('img.fish', { src: fish(a, b), alt: '', width: w, style: { left: x + '%', top: y + '%', '--t': t + 's', '--d': -i * 5 + 's' } })),
      h('div.wrap',
        h('div.hero',
          h('h1', '摸魚研究所'),
          h('p', '選一門課，進度會自動存起來。'),
          h('div.row', resume ? h('a.btn.primary', { href: '#' + resume.id }, `繼續上次的${resume.name}`) : h('a.btn.primary', { href: '#fortune' }, '先抽今日運勢'), h('a.btn', { href: '#online' }, '開房間找朋友'), h('a.btn', { href: '#market' }, '福利社'), h('button', { onclick: any }, '隨機加選')), codeForm('朋友給你房號？')),
        h('a.idcard', { href: '#card' },
          h('div.idtop', '摸魚研究所　學生證'),
          h('div.idbody', avatar(c.img, 96), h('div', h('b', c.name), h('span', `身分：${ROLES[c.role].name}`), h('span', `${db.wear.title === 'title0' ? '職等' : '稱號'}：${badge()}`), h('span', `${db.credits} 學分可用`))),
          h('div.meter', h('i', { style: { width: (nx ? Math.min(100, db.earned / nx[0] * 100) : 100) + '%' } })),
          h('small', nx ? `累積再 ${nx[0] - db.earned} 學分升「${nx[1]}」` : '已達最高職等，恭喜所長')))),
    h('section.daily', h('div.wrap', h('div.row', h('h2', '今日推薦'), h('span', dl.done.length === 3 ? `三門全修了，連續 ${days} 天，明天見` : `玩完一門加 ${EACH} 學分，三門全修再加 ${ALL}${days ? `・已連續 ${days} 天` : ''}`)),
      h('div.courses', picks().map((g) => { const ok = dl.done.includes(g.id); return h('a.course.rec', { href: '#' + g.id, cls: ok ? 'done' : g.tone }, h('b', g.name), h('span.blurb', g.blurb), h('span.foot', h('span', `${g.time} 分鐘`), h('span', ok ? '已完成' : `＋${EACH} 學分`)), ok && h('i.stamp', '已修')); })))),
    h('section.table', h('div.wrap', joke, left, h('div.row.pickbar', h('h2', `本學期課表（${GAMES.length} 門）`), h('span.grow'), chips), list)),
  );
}
