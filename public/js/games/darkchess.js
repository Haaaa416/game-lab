import * as rules from '../rules/darkchess.js';
import { NAMES } from '../rules/xiangqi.js';
import { tableGame } from './table.js';
import { h, put, sfx } from '../ui.js';
const col = (v, i) => { const c = rules.sideOf(v, i); return c ? (c > 0 ? '紅方' : '黑方') : '還沒決定顏色'; };
export const game = {
  rules, title: '暗棋', noUndo: true, sideName: ['先手', '後手'], tag: (v, i) => col(v, i),
  intro: '台灣人的半盤暗棋。32 顆棋全部蓋著，翻到什麼看運氣，翻完怎麼活看本事。',
  help: ['第一個翻棋的人，翻到什麼顏色就是那一方。', '每回合翻一顆，或把自己的棋走一格（上下左右）。', '大吃小：將 > 士 > 象 > 車 > 馬 > 包 > 卒，同級可以互吃。例外是卒可以吃將，將不能吃卒。', '包（炮）平常走一格，吃子要隔著剛好一顆棋跳過去，距離不限、什麼都能吃，但不能吃隔壁的。', '蓋著的棋不能吃，但可以當包的砲台。', '吃光對方就贏；翻完後對方無路可走也贏。連續五十步沒吃沒翻算和局。', '不能悔棋，因為翻開就是翻開了。'],
  paint({ el, view: v, seat, act, ui, redraw, note, turn }) {
    const mine = turn.includes(seat), sg = rules.sideOf(v, seat);
    if (!mine || ui.n !== v.n) ui.sel = null;
    ui.n = v.n;
    const ms = mine && sg ? rules.movesOf(v.b, sg) : [], to = ms.filter((m) => m.f === ui.sel).map((m) => m.t);
    const cell = (p, i) => h('button.sq', {
      disabled: !mine, cls: [to.includes(i) ? 'to' : '', ui.sel === i ? 'sel' : '', v.last && (v.last.t === i || v.last.f === i || v.last.flip === i) ? 'was' : ''].join(' '), 'aria-label': p === 99 ? '蓋著的棋' : p ? NAMES[p] : '空格',
      onclick: () => {
        if (to.includes(i)) { const f = ui.sel; ui.sel = null; return act({ f, t: i }); }
        if (p === 99) { ui.sel = null; return act({ flip: i }); }
        ui.sel = p && p * sg > 0 && ui.sel !== i ? i : null; sfx('tap'); redraw();
      },
    }, p ? h('i.pc', { cls: p === 99 ? 'hid' : p > 0 ? 'r' : 'k' }, p === 99 ? '' : NAMES[p]) : null);
    const lost = (c) => h('div.lost', v.taken.filter((p) => p * c > 0).sort((a, b) => Math.abs(a) - Math.abs(b)).map((p) => h('i.pc.mini', { cls: p > 0 ? 'r' : 'k' }, NAMES[p])));
    put(el, h('div.gridboard.dark', { style: { '--n': 8 } }, v.b.map(cell)), h('div.losts', lost(1), lost(-1)));
    note(mine ? (sg ? `你是${sg > 0 ? '紅' : '黑'}方，翻一顆或走一步` : '翻一顆，決定你是哪一方') : '對手思考中');
  },
};
export const mount = tableGame(game);
