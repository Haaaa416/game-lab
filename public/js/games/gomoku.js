import * as rules from '../rules/gomoku.js';
import { tableGame } from './table.js';
import { svg } from '../ui.js';
const { N } = rules, S = 40, P = 24, W = P * 2 + S * (N - 1);
const LINES = Array.from({ length: N }, (_, i) => `M${P} ${P + i * S}H${W - P}M${P + i * S} ${P}V${W - P}`).join('');
const stone = (p, c, extra = '') => `<circle cx="${P + (p % N) * S}" cy="${P + ((p / N) | 0) * S}" r="17" fill="${c === 1 ? '#12303b' : '#fff'}" stroke="#12303b" stroke-width="2" ${extra}/>`;

export const game = {
  rules, title: '五子棋', sideName: ['黑子・先手', '白子・後手'], side: ['black', 'white'],
  intro: '橫、直、斜先連成五顆就贏。',
  help: ['黑子先下，沒有禁手，連超過五顆也算贏。', '「認真」模式的電腦會往後看幾步，放著活三不管通常會輸。', '跟電腦下可以悔棋。'],
  paint({ el, view, seat, act, turn }) {
    const last = view.moves.at(-1), line = view.over?.line || [], mine = turn.includes(seat);
    const s = svg(`<svg class="board" viewBox="0 0 ${W} ${W}" role="img" aria-label="五子棋盤，已下 ${view.moves.length} 手"><rect width="${W}" height="${W}" rx="10" fill="#ffd98a"/><path d="${LINES}" stroke="#a8742a" stroke-width="1.6"/>${[[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]].map(([x, y]) => `<circle cx="${P + x * S}" cy="${P + y * S}" r="5" fill="#a8742a"/>`).join('')}<g class="ghost"></g>${view.b.map((c, p) => (c ? stone(p, c) : '')).join('')}${last !== undefined ? `<circle cx="${P + (last % N) * S}" cy="${P + ((last / N) | 0) * S}" r="6" fill="#ff5a3c"/>` : ''}${line.map((p) => `<circle cx="${P + (p % N) * S}" cy="${P + ((p / N) | 0) * S}" r="18" fill="none" stroke="#ff5a3c" stroke-width="5"/>`).join('')}</svg>`);
    if (mine) {
      const at = (e) => { const r = s.getBoundingClientRect(), x = Math.round(((e.clientX - r.left) / r.width * W - P) / S), y = Math.round(((e.clientY - r.top) / r.height * W - P) / S); return x >= 0 && x < N && y >= 0 && y < N && !view.b[y * N + x] ? y * N + x : -1; };
      const g = s.querySelector('.ghost');
      s.style.cursor = 'pointer';
      s.onpointermove = (e) => { const p = at(e); g.replaceChildren(); if (p >= 0 && e.pointerType === 'mouse') g.append(...svg(`<svg>${stone(p, seat + 1, 'opacity=".45"')}</svg>`).childNodes); };
      s.onclick = (e) => { const p = at(e); if (p >= 0) act({ p }); };
    }
    el.replaceChildren(s);
  },
};
const _p = game.paint;
game.paint = (c) => { _p(c); c.note(c.turn.includes(c.seat) ? `輪到${c.seat ? '白' : '黑'}子` : '對手思考中'); };
export const mount = tableGame(game);
