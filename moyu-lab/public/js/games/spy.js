import * as rules from '../rules/spy.js';
import { PAIRS, CASES } from '../solo/pairs.js';
import { h, put, avatar, award, sfx } from '../ui.js';
import { db, count, best } from '../store.js';
import { frame, writer, faces, nextBtn, nameOf, lobby, solo, mix, counter, askQuit } from '../party.js';
import { burst } from '../fx.js';
const { MAX, ROUNDS } = rules;
export const game = {
  rules, title: '誰是臥底', noBots: true,
  paint(c) {
    const { view: v, seat, players, act, ui, note } = c, nm = nameOf(players, seat), live = v.alive[seat], open = v.phase === 'end';
    const fresh = frame(c, { key: `${v.no}${v.phase}${v.r}`, head: `第 ${v.no + 1}／${v.games} 局　第 ${v.r} 輪`, scene: open ? `平民是「${v.pair[0]}」，臥底是「${v.pair[1]}」` : `你的詞：${v.word}`, beep: v.phase === 'talk' || v.phase === 'vote', small: (i) => (!v.alive[i] ? '出局' : v.phase === 'talk' ? (v.done.includes(i) ? '說好了' : '在想') : v.phase === 'vote' ? (v.done.includes(i) ? '投了' : '在想') : '') });
    note('');
    // 每個人說過的話放在一起，方便比對
    const said = (extra) => h('div.xlist', v.alive.map((a, i) => { const t = v.talk.filter((x) => x.seat === i); return (t.length || extra) && h('article', { cls: a ? '' : 'xout' }, h('div.xwho', avatar(players[i]?.img, 32), h('b', nm(i)), !a && h('small', '出局')), t.map((x) => h('p', x.text)), extra?.(i)); }));
    if (v.phase === 'talk') {
      if (fresh || !ui.pen) { ui.pen = live ? writer({ max: MAX, hint: '描述你的詞，不要太明顯', value: v.text, send: (t) => act({ text: t }) }) : null; ui.sent = h('p.dim', { role: 'status' }); put(ui.body, ui.pen?.el, ui.sent, v.talk.length > 0 && [h('h3', '前面說過的'), said()]); ui.pen?.focus(); }
      if (ui.pen) ui.pen.btn.textContent = v.text ? '改成這個' : '交出去';
      ui.sent.textContent = !live ? '你出局了，安靜看戲。' : v.text ? `已交出：「${v.text}」。` : '你也可能是臥底，沒有人會告訴你。講太清楚會被臥底學走。';
    } else if (v.phase === 'vote') { put(ui.body, said((i) => live && v.alive[i] && i !== seat && h('div.row', h('button.small', { 'aria-pressed': String(v.vote === i), onclick: () => { sfx('tap'); act({ vote: i }); } }, v.vote === i ? '就是他' : '懷疑他')))); note(live ? '誰的描述怪怪的？' : '你出局了，不能投票。'); } else if (v.phase === 'out') {
      put(ui.body, h('div.xcert', v.out === null ? [h('h2', '平手，沒有人出局'), h('p', '再講一輪，請講清楚一點。')] : [avatar(players[v.out]?.img, 72), h('h2', `${nm(v.out)} 出局`), h('p', '他是平民。臥底還在你們之中。')], h('div.row.center', v.alive.map((_, i) => { const by = (v.last || []).flatMap((x, j) => (x === i ? [j] : [])); return by.length > 0 && faces(`投${nm(i)}：`, by, players); }))), nextBtn(v, seat, act, '繼續'));
    } else if (open) put(ui.body, h('div.xcert', avatar(players[v.spy]?.img, 80), h('h2', v.win === 'civ' ? `抓到臥底：${nm(v.spy)}` : `臥底 ${nm(v.spy)} 逃過一劫`), h('p', v.win === 'civ' ? '平民各 +10，投中臥底的每次再 +5。' : '臥底 +25。他自己可能也很驚訝。')), said(), nextBtn(v, seat, act, v.no + 1 < v.games ? '下一局' : '看結果'));
    else put(ui.body, h('div.xcert', h('h2', '任務結束'), h('p', '記得把投錯的人請回來，好好道歉。')));
  },
};
export function mount(root) {
  let stop = () => {};
  const page = (...k) => put(root, h('div.wrap.page.setup', ...k)), num = counter(5, 3, 10);
  const home = () => { stop(); put(root, lobby('spy', '誰是臥底', '大家拿到同一個詞，只有一個人不一樣，而且他自己不知道。', '3 到 8 人，打字描述、投票抓人。五個人以上最好玩。', [['圍著同一台裝置', '輪流偷看自己的詞，然後用嘴巴描述。聚餐很適合。', num.el, h('button', { onclick: () => party(num.n) }, '開始')], ['一個人', `四個人各說一句話，找出誰拿到不一樣的詞。一輪 8 題。${db.stats.spy?.best ? `最高抓到 ${db.stats.spy.best} 個。` : ''}`, h('button', { onclick: one }, '我來抓')]], [`每一輪同時寫一句描述，最多 ${MAX} 個字，不能直接講出那個詞。`, '寫完一起公布，再投票。最高票的人出局，平手就沒有人出局。', `抓到臥底，平民贏。過了 ${ROUNDS} 輪還沒抓到，或只剩兩個人，臥底贏。`, '平民贏各得 10 分，臥底贏得 25 分。每次投中臥底再加 5 分。'])); };
  const one = () => { const who = ['cat', 'frog', 'bear', 'robot']; stop = solo(root, { id: 'spy', wrongNote: '抓錯人了', qs: mix(CASES).slice(0, 8).map(([a, , say, odd, why]) => { const names = ['小貓', '小蛙', '小熊', '機器人'], lines = mix([...say, odd]); return { top: `大家的詞是「${a}」，誰是臥底？`, main: h('div.xlist', lines.map((t, i) => h('article', h('div.xwho', avatar('sprite:' + who[i], 32), h('b', names[i])), h('p', t)))), opts: names, right: names[lines.indexOf(odd)], note: why }; }), done: ({ hit }) => { count('spy', 'play'); best('spy', 'best', hit); award(Math.floor(hit / 2), '火眼金睛'); sfx('win'); page(h('h1', `抓到 ${hit}／8 個`), h('p.lead', hit >= 7 ? '沒有人騙得了你，朋友有點怕你。' : hit >= 4 ? '有在觀察，只是偶爾相信人性。' : '你太容易相信別人了，出門小心。'), h('div.row', h('button.primary', { onclick: one }, '再來一輪'), h('button', { onclick: home }, '回上一頁'))); } }); };
  let bag = mix(PAIRS);
  function party(n) {
    if (!bag.length) bag = mix(PAIRS);
    const pair = Math.random() < 0.5 ? bag.pop() : [...bag.pop()].reverse(), spy = Math.floor(Math.random() * n), alive = Array(n).fill(true), nm = (i) => `${i + 1} 號`, quit = h('button', { onclick: () => askQuit(home) }, '離開');
    const peek = (i) => page(h('h1', `把裝置交給 ${nm(i)}`), h('p.lead', '其他人不要偷看。'), h('div.row', h('button.primary', { onclick: () => { sfx('card'); page(h('h1', nm(i)), h('p.xscene', `你的詞：${pair[i === spy ? 1 : 0]}`), h('p', '記住它，不要唸出來。'), h('div.row', h('button.primary', { onclick: () => { if (i + 1 < n) peek(i + 1); else vote('輪流用一句話描述自己的詞，講完一輪再投票。'); } }, '記住了，藏起來'))); } }, `我是 ${nm(i)}，看我的詞`), quit));
    const vote = (msg) => page(h('h1', '誰是臥底？'), h('p.lead', msg), h('p', '點下得票最高的人。平手就再講一輪。'), h('div.row', alive.map((a, i) => h('button.big', { disabled: !a, onclick: () => out(i) }, nm(i)))), h('div.row', quit));
    const out = (i) => { alive[i] = false; const left = alive.filter(Boolean).length; if (i === spy) return end(true); if (left <= 2) return end(false); sfx('bad'); vote(`${nm(i)} 是平民，冤枉人了。剩下的人再描述一輪。`); };
    const end = (civ) => { sfx(civ ? 'win' : 'boom'); if (civ) burst(2); count('spy', 'play'); award(2, '任務結束'); page(h('h1', civ ? `抓到了！臥底是 ${nm(spy)}` : `臥底 ${nm(spy)} 贏了`), h('p.lead', `平民是「${pair[0]}」，臥底是「${pair[1]}」。`), h('div.row', h('button.primary', { onclick: () => party(n) }, '再來一局'), h('button', { onclick: home }, '回上一頁'))); };
    peek(0);
  }
  home(); return () => stop();
}
