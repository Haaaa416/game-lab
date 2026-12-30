import * as rules from '../rules/quiz.js';
import { TRIVIA } from '../solo/trivia.js';
import { h, put, award, sfx } from '../ui.js';
import { db, count, best } from '../store.js';
import { frame, faces, nextBtn, nameOf, lobby, solo, mix } from '../party.js';
export const game = {
  rules, title: '搶答大賽', noBots: true,
  paint(c) {
    const { view: v, seat, players, act, ui, note } = c, nm = nameOf(players, seat), open = v.phase !== 'ask';
    frame(c, { head: `第 ${v.no + 1}／${v.rounds} 題`, scene: v.q, beep: !open, small: (i) => (open ? (i === v.first ? '最快' : '') : v.done.includes(i) ? '按了' : '') });
    note(!open && v.pick !== null ? '送出了，等其他人。' : v.over ? '' : v.note || '');
    if (v.over) { const m = Math.max(...v.hits); return put(ui.body, h('div.xcert', h('h2', '答對最多'), h('p.xbest', v.hits.flatMap((x, i) => (x === m ? [nm(i)] : [])).join('、')), h('p', `${v.rounds} 題對了 ${m} 題`))); }
    put(ui.body, h('div.lxopts.xquiz', v.opts.map((t, k) => h('button', { disabled: open || v.pick !== null, cls: open ? (k === v.right ? 'right' : k === v.pick ? 'wrong' : '') : v.pick === k ? 'picked' : '', onclick: () => { sfx('place'); act({ a: k }); } }, h('span', t), open && v.picks.includes(k) && faces('', v.picks.flatMap((x, i) => (x === k ? [i] : [])), players)))), open && nextBtn(v, seat, act, v.no + 1 < v.rounds ? '下一題' : '看結果'));
  },
};
export function mount(root) {
  let stop = () => {};
  const home = () => { stop(); put(root, lobby('quiz', '搶答大賽', '台灣冷知識加實驗室常識，看誰手快又答對。', '2 到 8 人同時作答，一場 12 題，大約五分鐘。', [['一個人', `10 題，每題 14 秒，越快分數越高。${db.stats.quiz?.best ? `最高 ${db.stats.quiz.best} 分。` : ''}`, h('button', { onclick: one }, '自己考自己')]], ['每題 14 秒，選了就不能改。', '答對 10 分，越快加越多，第一個答對再加 3 分。', '答錯不扣分，所以不知道也請猜。'])); };
  const one = () => { stop = solo(root, { id: 'quiz', seconds: 14, qs: mix(TRIVIA).slice(0, 10).map(([q, ...r]) => ({ top: q, opts: r.slice(0, 4), right: r[0], note: r[4] })), done: ({ hit, total }) => { count('quiz', 'play'); best('quiz', 'best', total); award(Math.floor(hit / 2), '博學多聞'); sfx('win'); put(root, h('div.wrap.page.setup', h('h1', `${total} 分`), h('p.lead', `10 題對了 ${hit} 題。最高紀錄 ${db.stats.quiz?.best || 0} 分。`), h('div.row', h('button.primary', { onclick: one }, '再來一輪'), h('button', { onclick: home }, '回上一頁')))); } }); };
  home(); return () => stop();
}
