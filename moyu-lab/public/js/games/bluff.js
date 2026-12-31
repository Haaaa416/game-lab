import * as rules from '../rules/bluff.js';
import { TERMS } from '../solo/terms.js';
import { h, put, avatar, award, sfx } from '../ui.js';
import { db, count, best } from '../store.js';
import { frame, writer, faces, nextBtn, nameOf, lobby, solo, mix } from '../party.js';
const { MAX, RIGHT, FOOL } = rules;
export const game = {
  rules, title: '誰在唬爛', noBots: true,
  paint(c) {
    const { view: v, seat, players, act, ui, note } = c, nm = nameOf(players, seat);
    const fresh = frame(c, { head: `第 ${v.no + 1}／${v.rounds} 個詞`, scene: `「${v.term}」是什麼意思？`, beep: v.phase !== 'reveal', small: (i) => (v.phase === 'write' ? (v.done.includes(i) ? '編好了' : '在編') : v.phase === 'vote' ? (v.done.includes(i) ? '投了' : '在想') : '') });
    note('');
    if (v.phase === 'write') {
      if (fresh || !ui.pen) { ui.pen = writer({ max: MAX, hint: '編一個假的意思，越像真的越好', value: v.text, send: (t) => act({ text: t }) }); ui.sent = h('p.dim', { role: 'status' }); put(ui.body, ui.pen.el, ui.sent); ui.pen.focus(); }
      ui.pen.btn.textContent = v.text ? '改成這個' : '交出去'; ui.sent.textContent = v.text ? `已交出：「${v.text}」。時間到之前都可以改。` : `真的意思會混在裡面。騙到一個人 +${FOOL}。`;
    } else if (v.phase === 'vote') {
      put(ui.body, h('div.xlist', v.list.map((x, k) => h('button.xpick', { disabled: x.mine, 'aria-pressed': String(v.vote === k), onclick: () => { sfx('tap'); act({ vote: k }); } }, x.text, x.mine && h('small', '這是你編的')))));
      note(v.vote === null ? `哪一個才是真的？猜對 +${RIGHT}。` : '投好了，時間到之前可以改。');
    } else if (v.phase === 'reveal') {
      put(ui.body, h('div.xlist', [...v.list].sort((a, b) => (b.kind === 'true') - (a.kind === 'true') || b.voters.length - a.voters.length).map((x) => h('article', { cls: x.kind === 'true' ? 'xtrue' : x.by.includes(seat) ? 'xown' : '' }, h('div.xwho', x.kind === 'true' ? h('b', '真的') : x.kind === 'house' ? h('b', '本所編的') : [x.by.map((i) => avatar(players[i]?.img, 32)), h('b', x.by.map(nm).join('、'))]), h('p', x.text), h('div.row', faces(x.kind === 'true' ? '猜對：' : '被騙：', x.voters, players))))), nextBtn(v, seat, act, v.no + 1 < v.rounds ? '下一個詞' : '看結果'));
    } else { const m = Math.max(...v.fooled); put(ui.body, h('div.xcert', h('h2', '本場唬爛王'), m ? [h('p.xbest', v.fooled.flatMap((x, i) => (x === m ? [nm(i)] : [])).join('、')), h('p', `總共騙到 ${m} 人次。以後他說的話請先查證。`)] : h('p', '從缺。沒有人被騙到，各位太清醒了。'))); }
  },
};
export function mount(root) {
  let stop = () => {};
  const home = () => { stop(); put(root, lobby('bluff', '誰在唬爛', '給你一個冷門詞，每個人編一個假的意思，混進真的裡面投票。', '3 到 8 人，各用各的手機或電腦。一場五個詞，大約十分鐘。', [['一個人', `三個解釋裡面只有一個是真的，另外兩個是本所編的。一輪 8 題。${db.stats.bluff?.best ? `最高答對 ${db.stats.bluff.best} 題。` : ''}`, h('button', { onclick: one }, '考考我')]], [`有 75 秒可以編，最多 ${MAX} 個字。如果剛好寫到正解，會請你重寫。`, `猜中真的 +${RIGHT}；每騙到一個人 +${FOOL}。`, '人不夠多時，本所會偷偷放幾個自己編的進去。', '投票結束前，看不到是誰寫的。'])); };
  const one = () => { stop = solo(root, { id: 'bluff', qs: mix(TERMS).slice(0, 8).map(([w, t, ...f]) => ({ top: `「${w}」是什麼意思？`, opts: [t, ...f], right: t })), wrongNote: '被唬到了', done: ({ hit }) => { count('bluff', 'play'); best('bluff', 'best', hit); award(Math.floor(hit / 2), '沒有被唬到'); sfx('win'); put(root, h('div.wrap.page.setup', h('h1', `答對 ${hit}／8`), h('p.lead', hit >= 7 ? '你平常就在讀字典嗎？' : hit >= 4 ? '一半靠實力，一半靠猜。' : '本所的唬爛技術得到肯定。'), h('div.row', h('button.primary', { onclick: one }, '再來一輪'), h('button', { onclick: home }, '回上一頁')))); } }); };
  home(); return () => stop();
}
