import * as rules from '../rules/abguess.js';
import { tableGame } from './table.js';
import { h, put, sfx, toast } from '../ui.js';
export const game = {
  rules, title: '1A2B', noUndo: true, sideName: ['先猜', '後猜'],
  intro: '兩個人各藏四個不重複的數字，輪流猜，先猜中的贏。可以跟電腦、同一台裝置的朋友，或開房間連線對戰。',
  help: ['數字和位置都對是 A，數字對但位置錯是 B。例如答案 1234，猜 1356 是 1A1B。', '先猜的人猜中時，後猜的人還有最後一次機會；也猜中就算平手。', '同一台裝置玩的時候，藏數字那一步請對方先轉過去。', '電腦不會偷看你的數字，它也是用猜的。'],
  paint({ el, view: v, seat, players, act, ui, note, turn, shared }) {
    const pick = v.phase === 'pick', mine = turn.includes(seat), foe = players[1 - seat].name;
    // 換人或換階段時清掉打到一半的數字，免得被下一個人看到
    const stage = `${v.phase}${seat}${v.g[seat].length}`;
    if (ui.stage !== stage) { ui.stage = stage; ui.text = ''; ui.peek = false; }
    const inp = h('input.code', { id: 'abin', maxLength: 4, inputMode: 'numeric', autocomplete: 'off', placeholder: '四個數字', 'aria-label': '四個不重複的數字', value: ui.text, oninput: () => { ui.text = inp.value = inp.value.replace(/\D/g, ''); sync(); }, onkeydown: (e) => { if (e.key === 'Enter') go(); } });
    const go = () => { if (!rules.valid(ui.text)) return toast('要四個不重複的數字'); act({ n: ui.text }); };
    const keys = '1234567890'.split('').map((d) => h('button', { onclick: () => { if (ui.text.length < 4 && !ui.text.includes(d)) { ui.text += d; inp.value = ui.text; sfx('tap'); sync(); } } }, d));
    const ok = h('button.primary', { onclick: go }, pick ? '藏好了' : '猜');
    function sync() { ok.disabled = !rules.valid(ui.text); keys.forEach((k) => { k.disabled = ui.text.includes(k.textContent) || ui.text.length > 3; }); }
    const back = h('button', { onclick: () => { ui.text = ui.text.slice(0, -1); inp.value = ui.text; sync(); } }, '退格');
    const list = (t, sub, a) => h('div.ablist', h('h3', t), h('small', sub), a.map(([g, r], i) => h('p', { cls: r === '4A0B' ? 'hit' : '' }, h('span', String(i + 1)), h('b', g), h('em', r))));
    const secret = h('small', `你藏的是 ${shared && !ui.peek && !v.over ? '••••' : v.secret[seat] || ''}`);
    const lists = !pick && h('div.abcols', list('你猜的', v.over ? `${foe}藏的是 ${v.secret[1 - seat] || '（沒有公開）'}` : `${foe}藏著四個數字`, v.g[seat]), list(`${foe}猜的`, secret, v.g[1 - seat]));
    put(el, h('div.ab', mine && [h('div.row.center', inp, ok, pick && h('button', { onclick: () => { ui.text = rules.ALL[Math.floor(Math.random() * rules.ALL.length)]; inp.value = ui.text; sync(); } }, '隨便幫我想')), h('div.abkeys', keys, back)], lists,
      shared && !pick && !v.over && h('div.row.center', h('button.small', { onclick: () => { ui.peek = !ui.peek; secret.textContent = `你藏的是 ${ui.peek ? v.secret[seat] : '••••'}`; } }, '偷看一下自己的數字'))));
    sync();
    if (mine && matchMedia('(pointer: fine)').matches) inp.focus({ preventScroll: true });
    note(pick ? (mine ? `${shared ? `${players[seat].name}，` : ''}藏一組四個不重複的數字${shared ? '（另一位請轉過去）' : ''}` : `等${foe}藏好數字`) : mine ? (v.last && seat === 1 ? `${foe}已經猜中了，這是你最後一次機會！` : `${shared ? players[seat].name : '輪到你'}，猜${foe}的數字`) : `${foe}思考中`);
  },
};
export const mount = tableGame(game);
