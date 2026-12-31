// 撲克牌元件與四人牌局共用的版面。這裡的牌 = 點數*4+花色，點數 0＝A … 12＝K。
import { h, avatar } from './ui.js';
export const SUIT = ['♣', '♦', '♥', '♠'];
export const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const isRed = (c) => (c & 3) === 1 || (c & 3) === 2;
export function card(c, o = {}) {
  if (c < 0) return h('span.card.down', { cls: o.cls || '', 'aria-label': '蓋著的牌' });
  return h(o.onclick ? 'button.card' : 'span.card', { ...o, cls: (isRed(c) ? 'red ' : '') + (o.cls || ''), 'aria-label': SUIT[c & 3] + RANK[c >> 2] }, h('b', RANK[c >> 2]), h('i', SUIT[c & 3]));
}
/** 四人牌局的一個座位：sub 是名字下面的小字，body 是座位裡的內容 */
export const spot = (p, on, sub, body) => h('div.spot', { cls: on ? 'on' : '' }, h('div.who', avatar(p.img, 36), h('div', h('b', p.name), h('small', sub + (p.away ? '・斷線' : '')))), body);
export const scorePanel = (title, view, players, seat, act, extra) => h('div.panel', h('h2', title), extra,
  h('div.scores', players.map((p, i) => h('span', p.name, h('b', (view.delta[i] > 0 ? '+' : '') + view.delta[i]), h('small', `共 ${view.scores[i]}`)))),
  !view.over && (view.ready.includes(seat) ? h('p', '等其他人……') : h('button.primary', { onclick: () => act({}) }, `第 ${view.round + 1} 局`)));
