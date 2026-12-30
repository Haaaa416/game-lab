import * as rules from '../rules/connect4.js';
import { tableGame } from './table.js';
import { h, put } from '../ui.js';
const { C } = rules;
export const game = {
  rules, title: '四子棋', sideName: ['橘子・先手', '黃瓜・後手'],
  intro: '選一欄把棋子丟下去，先連成四顆的贏。',
  help: ['橫、直、斜連成四顆都算。', '棋子會掉到那一欄的最底，所以要想清楚你幫對方墊了哪一格。', '下滿還沒分出勝負就是和局。'],
  paint({ el, view: v, seat, act, note, turn }) {
    const mine = turn.includes(seat), line = v.over?.line || [];
    put(el, h('div.gridboard.c4', { style: { '--n': 7 } }, v.b.map((c, p) => h('button.sq', { disabled: !mine || rules.landing(v.b, p % C) < 0, 'aria-label': `第 ${(p % C) + 1} 欄`, onclick: () => act({ x: p % C }) }, h('i.disc', { cls: (c ? (c === 1 ? 'o' : 'g') : 'hole') + (p === v.last ? ' last drop' : '') + (line.includes(p) ? ' win' : '') })))));
    note(mine ? `輪到${seat ? '黃瓜' : '橘子'}，點任一格就會丟進那一欄` : '對手思考中');
  },
};
export const mount = tableGame(game);
