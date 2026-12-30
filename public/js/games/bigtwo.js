import * as rules from '../rules/bigtwo.js';
import { tableGame } from './table.js';
import { h, put, avatar, sfx } from '../ui.js';
const SUIT = ['♣', '♦', '♥', '♠'];
const card = (c, o = {}) => h(o.onclick ? 'button.card' : 'span.card', { ...o, cls: ((c & 3) === 1 || (c & 3) === 2 ? 'red ' : '') + (o.cls || ''), 'aria-label': SUIT[c & 3] + rules.RANKS[c >> 2] }, h('b', rules.RANKS[c >> 2]), h('i', SUIT[c & 3]));

export const game = {
  rules, title: '大老二', intro: '四個人，手上十三張，先出完的贏。打三局算總分，另外三位由電腦上場。',
  help: ['大小：3 最小、2 最大；同點數比花色，黑桃 > 紅心 > 方塊 > 梅花。', '牌型：單張、對子、順子、葫蘆、鐵支、同花順。沒有單獨的三條，也沒有普通同花。', '順子由 A2345 最小、23456 最大；JQKA2 不算順子。', '鐵支可以壓任何非同花順的牌，同花順可以壓任何牌。', '有梅花 3 的人先出，而且第一手要包含它。PASS 之後輪到你還是可以再出。', '計分：剩一張扣 1 分，剩 10 張以上加倍，一張都沒出三倍，贏家全收。'],
  paint({ el, view, seat, players, act, ui, note, redraw }) {
    const hand = view.hands[seat] || [], mine = view.phase === 'play' && !view.over && view.turn === seat;
    ui.sel = (ui.sel || []).filter((c) => hand.includes(c));
    const order = [1, 2, 3].map((k) => (seat + k) % 4);
    const spot = (i) => h('div.spot', { cls: view.turn === i && view.phase === 'play' ? 'on' : '' },
      h('div.who', avatar(players[i].img, 36), h('div', h('b', players[i].name), h('small', `剩 ${view.counts[i]} 張・${view.scores[i]} 分${players[i].away ? '・斷線' : ''}`))),
      h('div.shown', view.phase === 'between' ? (view.hands[i].length ? view.hands[i].map((c) => card(c, { cls: 'mini' })) : h('em', '出完了')) : view.shown[i] === 'pass' ? h('em', 'PASS') : (view.shown[i] || []).map((c) => card(c, { cls: 'mid' + (view.last?.seat === i ? ' top' : '') }))));
    const k = ui.sel.length ? rules.classify(ui.sel) : null, ok = mine && k && rules.beats(k, view.last?.k) && (!view.first || ui.sel.includes(0));
    const sorted = ui.bySuit ? [...hand].sort((a, b) => (a & 3) - (b & 3) || a - b) : hand;
    put(el, h('div.felt', h('div.foes', order.map(spot)), h('div.mine', spot(seat)),
      view.phase === 'between' ? h('div.panel', h('h2', `${players[view.roundWinner].name} 先出完了`), h('div.scores', players.map((p, i) => h('span', p.name, h('b', (view.delta[i] > 0 ? '+' : '') + view.delta[i])))),
        !view.over && (view.ready.includes(seat) ? h('p', '等其他人……') : h('button.primary', { onclick: () => act({}) }, `第 ${view.round + 1} 局`)))
        : [h('div.hand', sorted.map((c) => card(c, { cls: ui.sel.includes(c) ? 'up' : '', onclick: () => { ui.sel = ui.sel.includes(c) ? ui.sel.filter((x) => x !== c) : [...ui.sel, c]; sfx('tap'); redraw(); } }))),
          h('div.row.center', h('button.primary', { disabled: !ok, onclick: () => { const c = ui.sel; ui.sel = []; ui.tip = 0; act({ cards: c }); } }, k ? `出牌（${rules.TYPES[k.type]}）` : '出牌'), h('button', { disabled: !mine || !view.last, onclick: () => { ui.sel = []; ui.tip = 0; act({ pass: true }); } }, 'PASS'),
            h('button', { disabled: !mine, onclick: () => { const l = rules.ranked(hand, view.last, view.first); if (!l.length) { note('沒有牌壓得過，只能 PASS'); return; } ui.sel = l[(ui.tip = ((ui.tip ?? -1) + 1) % l.length)].cards; redraw(); } }, '提示'),
            h('button', { onclick: () => { ui.bySuit = !ui.bySuit; redraw(); } }, ui.bySuit ? '依點數排' : '依花色排'))]));
    note(view.phase === 'between' ? '' : mine ? (view.last ? `輪到你，要壓過${rules.TYPES[view.last.k.type]}` : view.first ? '你有梅花 3，由你開始' : '輪到你，隨便出') : `第 ${view.round}／${view.opt.rounds} 局，等 ${players[view.turn].name}`);
  },
};
export const mount = tableGame(game);
