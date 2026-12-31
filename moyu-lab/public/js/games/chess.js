import * as rules from '../rules/chess.js';
import { tableGame } from './table.js';
import { h, svg, sfx } from '../ui.js';
const S = 60, P = 22, W = P * 2 + S * 8;
const BASE = 'M13 53h34v-6H13z';
// 每種棋子畫在 60×60 的格子裡
const SHAPE = [null,
  `<circle cx="30" cy="20" r="8.5"/><path d="M22 28h16l-3 4c1 7 4 11 7 15H18c3-4 6-8 7-15z"/><path d="${BASE}"/>`,
  `<path d="M19 47c0-10 9-13 9-21-4 0-7 4-11 4-3 0-5-3-4-6l8-11 1-8 7 5c11 1 17 11 16 23 0 6-1 10-2 14z"/><path d="M36 16c5 6 6 14 5 24" fill="none"/><circle cx="24" cy="18" r="1.6" class="i"/><path d="${BASE}"/>`,
  `<circle cx="30" cy="8.5" r="3.6"/><path d="M30 12c10 7 12 15 6 22H24c-6-7-4-15 6-22z"/><path d="M30 17v10M25.5 21.5h9" fill="none"/><path d="M23 34h14l2 4-2 2 4 7H19l4-7-2-2z"/><path d="${BASE}"/>`,
  `<path d="M15 10h8v5h4v-5h6v5h4v-5h8v12l-6 5v14l4 6H17l4-6V27l-6-5z"/><path d="M21 27h18M21 41h18" fill="none"/><path d="${BASE}"/>`,
  `<path d="M11 18l8 13 3-19 8 17 8-17 3 19 8-13-6 29H17z"/><path d="M18 40h24" fill="none"/><circle cx="11" cy="16" r="3.4"/><circle cx="22" cy="10" r="3.4"/><circle cx="38" cy="10" r="3.4"/><circle cx="49" cy="16" r="3.4"/><path d="${BASE}"/>`,
  `<path d="M28 3h4v4h5v4h-5v6h-4v-6h-5V7h5z"/><path d="M30 20c5-7 19-5 18 6-1 6-7 10-9 14v7H21v-7c-2-4-8-8-9-14-1-11 13-13 18-6z"/><path d="M30 20v18M21 40h18" fill="none"/><path d="${BASE}"/>`];
const draw = (p, x, y) => `<g class="${p > 0 ? 'w' : 'b'}" transform="translate(${x} ${y})">${SHAPE[Math.abs(p)]}</g>`;
const WORTH = [0, 1, 3, 3, 5, 9, 0];
const lead = (v, i) => v.b.reduce((n, p) => n + Math.sign(p) * WORTH[Math.abs(p)], 0) * (i ? -1 : 1);
export const game = {
  rules, title: '西洋棋', sideName: ['白方・先手', '黑方・後手'],
  tag: (v, i) => `${i ? '黑方' : '白方'}${lead(v, i) > 0 ? `　子力 +${lead(v, i)}` : ''}`,
  intro: '把對方的國王將死。電腦有三種強度，也能開房間找朋友下。',
  help: ['點自己的棋子，再點亮起來的位置。', '士兵往前走一格，第一步可以走兩格，吃子要斜著吃；走到底線可以升變。', '入堡：國王和城堡都沒動過、中間沒有棋子，國王沒被將軍也不會經過被攻擊的格子時，點國王再點往旁邊兩格的位置。', '吃過路兵：對方的兵剛走兩格、停在你的兵旁邊，下一步可以斜走到它身後把它吃掉。', '和局：對方沒被將軍但無路可走、同一局面出現三次、五十回合沒吃子也沒動兵、雙方剩下的子力都將不死人。'],
  paint({ el, view, seat, act, ui, redraw, note, turn }) {
    const mine = turn.includes(seat), flip = seat === 1, xy = (i) => { const x = i & 7, y = i >> 3; return flip ? [P + (7 - x) * S, P + (7 - y) * S] : [P + x * S, P + y * S]; };
    if (!mine || ui.n !== view.n) { ui.sel = null; ui.promo = null; }
    ui.n = view.n;
    const legal = mine ? rules.legal(view) : [], tos = [...new Set(legal.filter((m) => m.f === ui.sel).map((m) => m.t))], king = view.check ? view.b.indexOf(view.turn ? -6 : 6) : -1;
    const mark = (i, c, o = 1) => { const [x, y] = xy(i); return `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${c}" opacity="${o}"/>`; };
    const cells = Array.from({ length: 64 }, (_, i) => mark(i, ((i & 7) + (i >> 3)) & 1 ? '#6fb3bf' : '#f3fbfc')).join('');
    const label = Array.from({ length: 8 }, (_, k) => { const c = P + k * S + S / 2; return `<text x="${c}" y="${W - 6}">${'abcdefgh'[flip ? 7 - k : k]}</text><text x="11" y="${c + 5}">${flip ? k + 1 : 8 - k}</text>`; }).join('');
    const s = svg(`<svg class="board chess" viewBox="0 0 ${W} ${W}" role="img" aria-label="西洋棋盤"><rect width="${W}" height="${W}" rx="10" fill="#12303b"/><g font-size="14" font-weight="700" fill="#bfe8ec" text-anchor="middle">${label}</g>${cells}${view.last ? mark(view.last.f, '#ffd23f', 0.55) + mark(view.last.t, '#ffd23f', 0.75) : ''}${king >= 0 ? mark(king, '#ff5a3c') : ''}${ui.sel !== null && ui.sel !== undefined ? mark(ui.sel, '#ff9a3c') : ''}${view.b.map((p, i) => (p ? draw(p, ...xy(i)) : '')).join('')}${tos.map((i) => { const [x, y] = xy(i); return view.b[i] ? `<rect x="${x + 3}" y="${y + 3}" width="${S - 6}" height="${S - 6}" rx="6" fill="none" stroke="#ff5a3c" stroke-width="6"/>` : `<circle cx="${x + S / 2}" cy="${y + S / 2}" r="10" fill="#0b5f6b"/>`; }).join('')}</svg>`);
    if (mine) s.onclick = (e) => {
      const r = s.getBoundingClientRect();
      let x = Math.floor(((e.clientX - r.left) / r.width * W - P) / S), y = Math.floor(((e.clientY - r.top) / r.height * W - P) / S);
      if (x < 0 || x > 7 || y < 0 || y > 7) return;
      if (flip) { x = 7 - x; y = 7 - y; }
      const i = y * 8 + x;
      if (tos.includes(i)) {
        const f = ui.sel;
        if (legal.some((m) => m.f === f && m.t === i && m.p)) { ui.promo = { f, t: i }; sfx('tap'); return redraw(); }
        ui.sel = null; return act({ f, t: i });
      }
      ui.promo = null; ui.sel = view.b[i] * (seat ? -1 : 1) > 0 && i !== ui.sel ? i : null; sfx('tap'); redraw();
    };
    el.replaceChildren(s);
    if (ui.promo) el.append(h('div.promo', { role: 'group', 'aria-label': '選擇升變' }, h('b', '升變成'), [5, 4, 3, 2].map((p) => h('button', { onclick: () => { const m = ui.promo; ui.promo = ui.sel = null; act({ ...m, p }); } }, svg(`<svg class="chess" viewBox="0 0 60 60" width="44" height="44" aria-hidden="true">${draw(seat ? -p : p, 0, 0)}</svg>`), rules.NAMES[p]))));
    note(ui.promo ? '選一個要升變的棋子' : (view.check ? '將軍！　' : '') + (mine ? `輪到${seat ? '黑' : '白'}方` : '對手思考中'));
  },
};
export const mount = tableGame(game);
