import * as rules from '../rules/bingo.js';
import { tableGame } from './table.js';
import { h, put, sfx } from '../ui.js';
import { spot } from '../cards.js';
export const game = {
  rules, title: '賓果', intro: '把 1 到 25 排進格子，輪流喊號碼，先連成三條線的贏。',
  help: ['開始前每個人排自己的卡，可以用隨機排好的，也可以自己填。', '輪到你時喊一個號碼，所有人都要把那個號碼劃掉。', '橫、直、斜五格都劃掉就是一條線，先有三條線的贏。', '同時連到三條時，線比較多的贏；一樣多就一起贏。', '別人的卡要到結束才看得到，只會顯示他有幾條線。'],
  paint({ el, view: v, seat, players, act, ui, note, redraw }) {
    const fill = v.phase === 'fill', mineSet = v.filled[seat], my = !v.over && !fill && v.turn === seat, last = v.called.at(-1);
    ui.b ||= rules.fresh();
    const b = mineSet ? v.boards[seat] : ui.b, n = b.filter(Boolean).length;
    const grid = (bd, small) => { const hit = new Set(rules.done(bd, v.called).flat()); return h('div.bng', { cls: small ? 'mini' : '' }, bd.map((x, p) => {
      const on = v.called.includes(x), cls = (on ? 'on ' : '') + (hit.has(p) ? 'hit ' : '') + (x === last ? 'new' : '');
      if (small) return h('span', { cls }, x);
      if (!mineSet) return h('button', { disabled: !ui.own || !!x, 'aria-label': x ? String(x) : '空格', onclick: () => { ui.b[p] = n + 1; sfx('place'); redraw(); } }, x || '');
      return h('button', { cls, disabled: !my || on, 'aria-label': `${x}${on ? '，劃掉了' : ''}`, onclick: () => act({ n: x }) }, x);
    })); };
    put(el, h('div.felt', h('div.foes', [1, 2, 3].map((k) => (seat + k) % 4).map((i) => spot(players[i], !v.over && !fill && v.turn === i, fill ? (v.filled[i] ? '排好了' : '排卡中') : `${v.lines[i]}／${rules.NEED} 條線`, v.over ? grid(v.boards[i], true) : null))),
      h('div.bngmine', h('div.mine', spot(players[seat], my, fill ? (mineSet ? '排好了' : '排你的卡') : `${v.lines[seat]}／${rules.NEED} 條線`)), grid(b),
        fill && !mineSet && h('div.actions', ui.own ? [h('button.primary', { disabled: n < 25, onclick: () => act({ board: ui.b }) }, n < 25 ? `點格子放 ${n + 1}` : '就用這張'), h('button', { onclick: () => { ui.own = false; ui.b = rules.fresh(); redraw(); } }, '改用隨機')] : [h('button.primary', { onclick: () => act({ board: ui.b }) }, '就用這張'), h('button', { onclick: () => { ui.b = rules.fresh(); sfx('card'); redraw(); } }, '重新排'), h('button', { onclick: () => { ui.own = true; ui.b = Array(25).fill(0); redraw(); } }, '自己填')])),
      v.called.length > 0 && h('p.bngcalls', '喊過的：', v.called.join('、'))));
    const who = v.by.at(-1);
    note(fill ? (mineSet ? '等其他人排好' : ui.own ? '從 1 開始，依序點格子放進去' : '這張可以嗎？') : (last ? `${who === seat ? '你' : players[who].name}喊了 ${last}。` : '') + (my ? '輪到你，點一個號碼' : `等 ${players[v.turn].name}`));
  },
};
export const mount = tableGame(game);
