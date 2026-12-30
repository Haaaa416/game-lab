import * as rules from '../rules/xiangqi.js';
import { tableGame } from './table.js';
import { svg, sfx } from '../ui.js';
const S = 60, P = 38, W = P * 2 + S * 8, H = P * 2 + S * 9;
const LINES = (() => {
  let d = '';
  for (let y = 0; y < 10; y++) d += `M${P} ${P + y * S}H${W - P}`;
  for (let x = 0; x < 9; x++) d += x === 0 || x === 8 ? `M${P + x * S} ${P}V${H - P}` : `M${P + x * S} ${P}V${P + 4 * S}M${P + x * S} ${P + 5 * S}V${H - P}`;
  for (const y of [0, 7]) d += `M${P + 3 * S} ${P + y * S}l${2 * S} ${2 * S}M${P + 5 * S} ${P + y * S}l${-2 * S} ${2 * S}`;
  return d;
})();
export const game = {
  rules, title: '象棋', sideName: ['紅方・先手', '黑方・後手'], side: ['red', 'black'],
  intro: '將死對方的帥，或讓他無路可走。',
  help: ['點自己的棋子，再點亮起來的位置。', '王不能見王；馬會被拐腳，象會被塞象眼，象和士不能過界。', '沒有合法走法（困斃）判負。', '同一局面第三次出現時，單方一直將軍判負，其他情況和局；六十回合沒有吃子也算和局。'],
  paint({ el, view, seat, act, ui, redraw, note, turn }) {
    const mine = turn.includes(seat), flip = seat === 1, xy = (i) => { const x = i % 9, y = (i / 9) | 0; return flip ? [P + (8 - x) * S, P + (9 - y) * S] : [P + x * S, P + y * S]; };
    if (!mine || !view.b[ui.sel] || ui.n !== view.hist.length + view.taken.length * 1000) ui.sel = null;
    ui.n = view.hist.length + view.taken.length * 1000;
    const legal = mine ? rules.legal(view) : [], tos = legal.filter((m) => m.f === ui.sel).map((m) => m.t);
    const kingAt = view.check ? view.b.indexOf(view.turn ? -1 : 1) : -1;
    const piece = (p, i) => { const [x, y] = xy(i), c = p > 0 ? '#d5321d' : '#12303b'; return `<g><circle cx="${x}" cy="${y}" r="26" fill="#fff6e0" stroke="${c}" stroke-width="${i === ui.sel ? 6 : 3}"/><circle cx="${x}" cy="${y}" r="21" fill="${i === ui.sel ? '#ffe58a' : 'none'}" stroke="${c}" stroke-width="1.2"/><text x="${x}" y="${y}" dy=".36em" text-anchor="middle" font-size="28" font-weight="800" fill="${c}">${rules.NAMES[p]}</text></g>`; };
    const s = svg(`<svg class="board xq" viewBox="0 0 ${W} ${H}" role="img" aria-label="象棋盤"><rect width="${W}" height="${H}" rx="10" fill="#ffd98a"/><path d="${LINES}" stroke="#a8742a" stroke-width="2" fill="none"/><g font-size="30" font-weight="700" fill="#b98436" text-anchor="middle"><text x="${P + 2 * S}" y="${P + 4.5 * S}" dy=".36em">楚 河</text><text x="${P + 6 * S}" y="${P + 4.5 * S}" dy=".36em">漢 界</text></g>${view.last ? [view.last.f, view.last.t].map((i) => { const [x, y] = xy(i); return `<rect x="${x - 29}" y="${y - 29}" width="58" height="58" rx="8" fill="#19b3c6" opacity=".45"/>`; }).join('') : ''}${kingAt >= 0 ? `<circle cx="${xy(kingAt)[0]}" cy="${xy(kingAt)[1]}" r="31" fill="#ff5a3c"/>` : ''}${view.b.map((p, i) => (p ? piece(p, i) : '')).join('')}${tos.map((i) => { const [x, y] = xy(i); return view.b[i] ? `<circle cx="${x}" cy="${y}" r="29" fill="none" stroke="#19b3c6" stroke-width="6"/>` : `<circle cx="${x}" cy="${y}" r="10" fill="#0f8d9d"/>`; }).join('')}</svg>`);
    if (mine) s.onclick = (e) => {
      const r = s.getBoundingClientRect();
      let x = Math.round(((e.clientX - r.left) / r.width * W - P) / S), y = Math.round(((e.clientY - r.top) / r.height * H - P) / S);
      if (x < 0 || x > 8 || y < 0 || y > 9) return;
      if (flip) { x = 8 - x; y = 9 - y; }
      const i = y * 9 + x;
      if (tos.includes(i)) { const f = ui.sel; ui.sel = null; return act({ f, t: i }); }
      ui.sel = view.b[i] * (seat ? -1 : 1) > 0 && i !== ui.sel ? i : null; sfx('tap'); redraw();
    };
    el.replaceChildren(s);
    note((view.check ? '將軍！　' : '') + (mine ? `輪到${seat ? '黑' : '紅'}方` : '對手思考中'));
  },
};
export const mount = tableGame(game);
