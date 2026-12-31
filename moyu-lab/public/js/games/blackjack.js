import * as rules from '../rules/blackjack.js';
import { tableGame } from './table.js';
import { h, put, sfx } from '../ui.js';
import { card, spot, scorePanel } from '../cards.js';
const R = { bust: '爆了', lose: '輸', push: '平手', win: '贏', bj: '21 點！', five: '過五關！' };
const DO = { hit: '補牌', stand: '停牌', double: '加倍', split: '分牌' };
const points = (c) => { const t = rules.total(c); return `${t.n} 點`; };
export const game = {
  rules, title: '21 點', intro: '跟莊家比誰接近 21 點，超過就爆。打八局，籌碼最多的贏。',
  help: ['每人 1,000 籌碼，每局押 10 到 500。籌碼只在這一場裡用，跟學分無關。', 'J、Q、K 算 10 點，A 可以當 1 或 11。', '補牌：再拿一張。停牌：不拿了。加倍：賭注變兩倍，但只能再拿一張。', '分牌：頭兩張點數一樣時，可以拆成兩手各打各的，每局一次。', '莊家不到 17 點一定要補，17 點以上一定要停。', '贏了賠一倍，頭兩張就是 21 點賠一倍半，拿到五張還沒爆（過五關）賠兩倍，平手退回。', '籌碼不到 10 會自動借 300 學貸，結算時扣掉。'],
  paint({ el, view: v, seat, players, act, ui, note, redraw }) {
    const between = v.phase === 'between', bet = v.phase === 'bet', my = v.phase === 'play' && v.turn === seat;
    const sub = (i) => `籌碼 ${v.chips[i]}${v.debt[i] ? `・學貸 ${v.debt[i]}` : ''}`;
    const hands = (i, big) => h('div.bjhands', v.hands[i].map((x, k) => h('div.bjhand', { cls: (v.turn === i && v.hi === k ? 'now ' : '') + (x.r ? 'r-' + x.r : '') },
      h('div.bjcards', x.c.map((c) => card(c, { cls: big ? '' : 'mini' }))), h('small', `${points(x.c)}・押 ${x.bet}`), x.r && h('b.bjres', R[x.r]))));
    const idle = (i) => h('p.bjwait', v.bets[i] ? `押 ${v.bets[i]}` : '下注中');
    if (bet && ui.round !== v.round) { ui.round = v.round; ui.bet = Math.min(ui.last || 50, rules.limit(v.chips[seat])); }
    const max = rules.limit(v.chips[seat]), set = (n) => { ui.bet = Math.max(rules.MIN, Math.min(max, n)); sfx('coin'); redraw(); };
    put(el, h('div.felt', h('div.foes', [1, 2, 3].map((k) => (seat + k) % 4).map((i) => spot(players[i], v.turn === i, sub(i), bet ? idle(i) : hands(i)))),
      h('div.bjhouse', h('b', '莊家'), v.dealer.length ? h('div.bjcards', v.dealer.map((c) => card(c))) : h('div.bjcards', card(-1), card(-1)), h('small', !v.dealer.length ? '等大家下注' : between ? (rules.total(v.dealer).n > 21 ? `${points(v.dealer)}，爆了` : points(v.dealer)) : `亮著的牌 ${points([v.dealer[0]])}`)),
      h('div.mine', spot(players[seat], my, sub(seat), bet ? null : hands(seat, true))),
      bet && (v.bets[seat] ? h('p.bjwait', `你押了 ${v.bets[seat]}，等其他人`) : h('div.bjbet', h('b.bjnum', ui.bet), h('div.row.center', [-50, -10, 10, 50, 100].map((d) => h('button.small', { disabled: d < 0 ? ui.bet <= rules.MIN : ui.bet >= max, onclick: () => set(ui.bet + d) }, d > 0 ? '+' + d : '－' + -d)), h('button.small', { onclick: () => set(max) }, '押到上限')), h('button.primary', { onclick: () => { ui.last = ui.bet; act({ bet: ui.bet }); } }, '下注'))),
      my && h('div.actions', rules.options(v, seat).map((k) => h('button', { cls: k === 'hit' ? 'primary' : '', onclick: () => act({ do: k }) }, DO[k]))),
      between && scorePanel(v.delta[seat] > 0 ? '這局賺了' : v.delta[seat] < 0 ? '這局賠了' : '這局打平', v, players, seat, act, v.debt.some(Boolean) && h('p', '總數已經扣掉學貸'))));
    const l = v.log;
    note(between ? '' : bet ? `第 ${v.round}／${v.opt.rounds} 局${v.bets[seat] ? '' : '，決定要押多少'}` : my ? (v.hands[seat].length > 1 ? `輪到你，第 ${v.hi + 1} 手` : '輪到你，要補牌嗎？') : l ? `${players[l.seat].name}${DO[l.do]}，現在輪到${players[v.turn].name}` : `等 ${players[v.turn].name}`);
  },
};
export const mount = tableGame(game);
