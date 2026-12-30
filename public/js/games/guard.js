import { h, put, award, sfx, copy, avatar } from '../ui.js';
import { db, me, best, count } from '../store.js';
import { BREAK, KIND, SPOT, JOKES, LIVE, personal } from '../solo/laughs.js';
import { shake, burst } from '../fx.js';
import { mark } from '../medals.js';
const mix = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const HIT = { 0: '沒感覺', 6: '有點痛', 15: '破防了' }, N = 12;
export const plays = () => Object.values(db.stats).reduce((n, s) => n + (s.play || s.win || 0), 0);
export function mount(root) {
  const el = h('div.wrap.page.lxguard'); root.append(el);
  function home() {
    put(el, h('h1', '不破防挑戰'), h('p.lead', '破防：心裡那道牆被一句話打穿。'), h('div.ways',
      h('section', h('h3', '一個人測'), h('p', `${N} 句話，一句一句來，誠實回答痛不痛。最後會告訴你罩門在哪裡。`), h('div.row', h('button.primary', { onclick: solo }, '開始測'))),
      h('section', h('h3', '兩個人對決'), h('p', '面對面坐好，輪流唸給對方聽。笑出來或破防就扣一顆心，三顆扣完就輸。'), h('div.row', h('button', { onclick: duel }, '開始對決')))));
  }
  function solo() {
    const per = mix(personal({ role: me().role, plays: plays(), credits: db.credits })).slice(0, 2), qs = mix([...per, ...Object.entries(BREAK).flatMap(([k, l]) => mix(l).slice(0, 2).map((t) => [k, t]))]).slice(0, N), hurt = {}, worst = [];
    let hp = 100, n = 0, row = 0;
    const ask = () => {
      const [k, t] = qs[n];
      put(el, h('div.lxhp', avatar(me().img, 48), h('div', h('b', `防禦力 ${hp}`), h('div.meter', h('i', { style: { width: hp + '%' } }))), h('span', `${n + 1}／${N}`)), h('p.lxline', t), h('div.row.center', Object.entries(HIT).map(([d, w]) => h('button', { onclick: () => hit(k, t, +d) }, w))));
    };
    const hit = (k, t, d) => {
      hp = Math.max(0, hp - d); hurt[k] = (hurt[k] || 0) + d; if (d === 15) worst.push(t);
      row = d === 15 ? row + 1 : 0; if (row === 5) mark('crack');
      sfx(d === 15 ? 'boom' : d ? 'hit' : 'tap'); if (d) shake(el);
      if (++n >= N || !hp) last(); else ask();
    };
    // 不管前面撐不撐得住，最後都會收到一句好話
    const last = () => { const k = KIND[Math.floor(Math.random() * KIND.length)]; put(el, h('p.dim.center', '最後一句'), h('p.lxline.kind', k), h('div.row.center', h('button', { onclick: () => done(k, false) }, '沒感覺'), h('button.primary', { onclick: () => done(k, true) }, '好啦，破防了'))); };
    const done = (k, soft) => {
      const [spot, d] = Object.entries(hurt).sort((a, b) => b[1] - a[1])[0], name = hp === 100 ? '銅牆鐵壁' : hp >= 70 ? '外冷內熱' : hp >= 40 ? '正常人類' : hp > 0 ? '玻璃心收藏家' : '全面淪陷';
      count('guard', 'play'); best('guard', 'best', hp); award(2, '誠實面對自己'); sfx('win'); if (soft) burst(1);
      const text = d ? `罩門是「${SPOT[spot][0]}」。${SPOT[spot][1]}` : '找不到罩門。你是看開了，還是根本沒有在看？';
      put(el, h('div.lxcert', h('span', '摸魚研究所　防禦力檢測報告'), avatar(me().img, 80), h('h1', name), h('p.lxnum', h('b', hp), '／100'), h('p', n < N ? `撐到第 ${n} 句` : `${N} 句全部聽完`), h('p', text), worst.length > 0 && h('details', h('summary', `打穿你的 ${worst.length} 句`), worst.map((w) => h('p', w))), h('p.kind', soft ? '最後倒在一句好話上，很多人都這樣。' : '', h('br'), k)),
        h('div.row.center', h('button.primary', { onclick: solo }, '再測一次'), h('button', { onclick: () => copy(`【摸魚研究所 防禦力檢測】\n${me().name}：${name}（${hp}／100）\n${text}`) }, '複製給朋友'), h('button', { onclick: home }, '回上一頁')));
    };
    ask();
  }
  function duel() {
    const pool = mix([...Object.values(BREAK).flat(), ...LIVE.map((n) => JOKES[n].join('\n'))]), life = [3, 3], who = ['左邊的人', '右邊的人']; let n = 0;
    const turn = () => {
      const t = n % 2, o = 1 - t;
      put(el, h('div.lxduel', [0, 1].map((i) => h('span', { cls: i === t ? 'on' : '' }, who[i], h('b', { 'aria-label': `剩 ${life[i]} 顆心` }, '♥'.repeat(life[i]) + '♡'.repeat(3 - life[i]))))), h('p.dim.center', `${who[t]}看著${who[o]}的眼睛，慢慢唸`), h('p.lxline', pool[n % pool.length]),
        h('div.row.center', h('button', { onclick: () => { sfx('tap'); n++; turn(); } }, `${who[o]}撐住了`), h('button.primary', { onclick: () => { life[o]--; sfx('hit'); shake(el); n++; if (life[o]) turn(); else over(t); } }, `${who[o]}笑了`)));
    };
    const over = (w) => { count('guard', 'play'); award(2, '對決結束'); sfx('win'); burst(2); put(el, h('h1', `${who[w]}獲勝`), h('p.lead', `${who[1 - w]}已經沒有防線了，記得請他喝飲料。`), h('div.row', h('button.primary', { onclick: duel }, '再來一局'), h('button', { onclick: home }, '回上一頁'))); };
    turn();
  }
  home();
}
