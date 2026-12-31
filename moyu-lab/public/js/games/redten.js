import * as rules from '../rules/redten.js';
import { tableGame } from './table.js';
import { h, put, sfx } from '../ui.js';
import { card, spot, scorePanel } from '../cards.js';
export const game = {
  rules, title: '撿紅點', intro: '過年必玩。用手上的牌去湊桌上的牌，湊成十就撿走，紅色的才有分。打四局。',
  help: ['A 到 9 要湊成 10（例如 3 配 7），10、J、Q、K 要配一樣的。', '每回合先出一張手牌，再翻一張牌堆，兩次都可以撿。撿不到就留在桌上。', '紅色牌：A 是 20 分，9 到 K 各 10 分，其他照點數。', '黑色牌只有黑桃 A（30 分）和梅花 A（40 分）有分。', '全部 280 分，每人平均 70 分，超過的算贏、不足的算輸。'],
  paint({ el, view: v, seat, players, act, ui, note, redraw }) {
    const hand = v.hands[seat] || [], my = !v.over && v.turn === seat && v.phase !== 'between', pick = v.phase === 'pick', between = v.phase === 'between';
    if (!my || !hand.includes(ui.sel)) ui.sel = null;
    const src = pick && my ? v.pend : ui.sel, tos = src === null || src === undefined ? [] : rules.targets(v.table, src);
    const sum = (i) => v.won[i].reduce((a, c) => a + rules.points(c), 0);
    const sub = (i) => `手牌 ${v.counts[i]}・撿 ${sum(i)} 點・共 ${v.scores[i]}`;
    const got = (i) => h('div.shown', v.won[i].filter((c) => rules.points(c)).slice(between ? 0 : -6).map((c) => card(c, { cls: 'mini' })));
    const lastC = v.log.at(-1)?.c, prevC = v.log.at(-2)?.c;
    put(el, h('div.felt', h('div.foes', [1, 2, 3].map((k) => (seat + k) % 4).map((i) => spot(players[i], !between && v.turn === i, sub(i), got(i)))),
      !between && h('div.mat', h('div.stock', card(-1), h('small', `剩 ${v.stock} 張`)), h('div.lay', v.table.map((c) => card(c, { cls: (tos.includes(c) ? 'ok ' : '') + (c === lastC || c === prevC ? 'top' : ''), onclick: my && tos.includes(c) ? () => { ui.sel = null; act(pick ? { take: c } : { c: src, take: c }); } : undefined }))), pick && h('div.stock', card(v.pend, { cls: 'top' }), h('small', '翻到這張'))),
      h('div.mine', spot(players[seat], my, sub(seat), got(seat))),
      between ? scorePanel('這局撿完了', v, players, seat, act, h('p', players.map((p, i) => `${p.name} ${v.sum[i]} 點`).join('　'))) : h('div.hand', hand.map((c) => { const n = rules.targets(v.table, c).length; return card(c, { cls: (ui.sel === c ? 'up ' : '') + (my && !pick && n ? 'ok' : ''), onclick: () => {
        if (!my || pick) return;
        if (ui.sel === c && n < 2) { ui.sel = null; return act({ c }); }
        ui.sel = ui.sel === c ? null : c; sfx('tap'); redraw();
      } }); }))));
    const l = v.log.slice(-2).map((x) => `${players[x.seat].name}${x.flip ? '翻' : '出'}${['♣', '♦', '♥', '♠'][x.c & 3]}${'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')[x.c >> 2]}${x.take === null ? '' : '撿走一對'}`).join('，');
    note(between ? '' : pick && my ? '翻到的牌可以配兩張以上，選一張' : my ? (src == null ? '輪到你，亮的牌撿得到' : tos.length ? '點桌上亮起來的牌撿走' : '這張撿不到，再點一次放到桌上') : l || `等 ${players[v.turn].name}`);
  },
};
export const mount = tableGame(game);
