import * as rules from '../rules/othello.js';
import { tableGame } from './table.js';
import { h, put, sfx } from '../ui.js';
export const game = {
  rules, title: '黑白棋', sideName: ['黑棋・先手', '白棋・後手'],
  tag: (v, i) => `${i ? '白棋' : '黑棋'}　${rules.tally(v.b)[i]} 顆`,
  intro: '用自己的棋夾住對方，夾到的都翻成你的。最後棋多的贏。',
  help: ['橫、直、斜都可以夾，至少要翻到一顆才能下。', '沒有地方可以下就自動跳過，雙方都不能下就結算。', '角落的棋永遠不會被翻，先搶角；角落旁邊的格子盡量別碰。'],
  paint({ el, view: v, seat, act, note, turn }) {
    const mine = turn.includes(seat), can = mine ? rules.moves(v.b, seat + 1) : [];
    put(el, h('div.gridboard.oth', { style: { '--n': 8 } }, v.b.map((c, p) => h('button.sq', { disabled: !can.includes(p), 'aria-label': `第 ${(p >> 3) + 1} 列第 ${(p % 8) + 1} 欄${c ? (c === 1 ? '黑' : '白') : ''}`, cls: can.includes(p) ? 'mv' : '', onclick: () => act({ p }) }, c ? h('i.disc', { cls: (c === 1 ? 'b' : 'w') + (p === v.last ? ' last' : '') }) : null))));
    note((v.skipped ? '對方沒地方下，跳過。' : '') + (mine ? `輪到${seat ? '白' : '黑'}棋，亮點都可以下` : '對手思考中'));
  },
};
export const mount = tableGame(game);
