import * as rules from '../rules/sevens.js';
import { tableGame } from './table.js';
import { h, put } from '../ui.js';
import { card, spot, scorePanel, SUIT } from '../cards.js';
export const game = {
  rules, title: '排七', intro: '從 7 開始往兩邊接。接不上去就要蓋牌，蓋的牌點數就是扣分。打三局。',
  help: ['有黑桃 7 的人先出，而且第一張一定要出它。', '之後可以出任何一張 7，或接在桌上同花色的兩端。', '有牌可以出就一定要出；完全接不上才蓋一張，蓋掉的牌不公開。', '手牌全部出完後，蓋掉的牌 A 扣 1 分、K 扣 13 分，扣最少的贏。', '卡住 6 或 8 不放很惡毒，也很有效。'],
  paint({ el, view: v, seat, players, act, note }) {
    const hand = v.hands[seat] || [], mine = v.phase === 'play' && !v.over && v.turn === seat, can = mine ? rules.playable(hand, v.row, v.first) : [], cover = mine && !can.length;
    const pen = (i) => v.covered[i].reduce((a, c) => a + (c >> 2) + 1, 0), between = v.phase === 'between';
    const sub = (i) => `剩 ${v.counts[i]} 張・蓋 ${v.covered[i].length} 張・${v.scores[i]} 分`;
    const shown = (i) => h('div.shown', between ? v.covered[i].map((c) => card(c, { cls: 'mini' })) : v.last?.seat === i ? (v.last.cover ? [card(v.last.c, { cls: 'mid' }), h('em', '蓋牌')] : card(v.last.c, { cls: 'mid top' })) : null);
    put(el, h('div.felt', h('div.foes', [1, 2, 3].map((k) => (seat + k) % 4).map((i) => spot(players[i], !between && v.turn === i, sub(i), shown(i)))),
      h('div.rows7', [3, 2, 1, 0].map((u) => h('div.row7', h('b', { cls: u === 1 || u === 2 ? 'red' : '' }, SUIT[u]), Array.from({ length: 13 }, (_, r) => { const w = v.row[u], on = w && r >= w[0] && r <= w[1]; return h('span.c7', { cls: (on ? 'on ' : '') + (on && v.last && !v.last.cover && v.last.c === r * 4 + u ? 'fresh' : '') + (u === 1 || u === 2 ? ' red' : '') }, 'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')[r]); })))),
      h('div.mine', spot(players[seat], mine, sub(seat) + (between ? '' : `・目前扣 ${pen(seat)}`), null)),
      between ? scorePanel('這局結束，看看大家蓋了什麼', v, players, seat, act) : h('div.hand', hand.map((c) => card(c, { cls: can.includes(c) ? 'ok' : mine && !cover ? 'dimc' : '', onclick: () => act({ c }) })))));
    note(between ? '' : cover ? '接不上去，選一張蓋掉（點數就是扣分）' : mine ? '輪到你，亮起來的可以出' : `第 ${v.round}／${v.opt.rounds} 局，等 ${players[v.turn].name}`);
  },
};
export const mount = tableGame(game);
