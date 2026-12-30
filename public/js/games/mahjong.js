import * as rules from '../rules/mahjong.js';
import { tableGame } from './table.js';
import { h, put, avatar, sfx } from '../ui.js';
import { tile } from '../tiles.js';
const { WINDS, tileName } = rules;
const SAY = { chi: '吃', pong: '碰', kong: '槓', ankong: '暗槓', addkong: '加槓', hu: '胡', pass: '過' };

const meldTiles = (m) => (m.k === 'chi' ? [m.i, m.i + 1, m.i + 2] : m.k === 'pong' ? [m.i, m.i, m.i] : m.k === 'ankong' ? [-1, m.i, m.i, -1] : [m.i, m.i, m.i, m.i]);
const melds = (ms) => ms.map((m) => h('span.meld', meldTiles(m).map((t) => tile(t))));

export const game = {
  rules, title: '台灣麻將', intro: '十六張麻將，打東風一圈。湊成五組面子加一對眼睛就胡牌，台數自動算，三位電腦陪你。',
  help: ['點一下手牌選取，再點一次打出；也可以按「幫我想」看建議。', '只有下家可以吃，碰槓不限位置，同時有人要胡以離放槍者最近的優先（攔胡）。', '底 3 台外加：放槍的人付一家，自摸三家都付。莊家輸贏多 1 台，連莊連 N 拉 N。', '莊家胡牌或流局連莊。為了控制在三十分鐘內，最多連二，這點跟一般牌桌不同。', '剩 16 張時流局。', '會算的台：門清、自摸、門清自摸 3、莊家與連莊、圈風、門風、三元牌、正花、花槓 2、平胡 2、全求人 2、獨聽、搶槓、槓上開花、海底、河底、三暗刻 2、碰碰胡 4、混一色 4、小三元 4、四暗刻 5、五暗刻 8、清一色 8、小四喜 8、大三元 8、字一色 16、大四喜 16。', '沒有做的規則：過水、相公、八仙過海、七搶一、天地人胡。'],
  paint({ el, view, seat, players, act, ui, note, redraw }) {
    const v = view, hand = v.hands[seat] || [], legal = v.legal, my = v.phase === 'turn' && v.turn === seat && !v.over, need = 5 - v.melds[seat].length;
    if (!my) { ui.sel = null; }
    if (v.note && v.note.n !== ui.said) { ui.said = v.note.n; } else if (!v.note) ui.said = 0;
    const wind = (i) => WINDS[(i - v.dealer + 4) % 4];
    const who = (i) => h('div.who', avatar(players[i].img, 34), h('div', h('b', players[i].name), h('small', h('span.wind', { cls: i === v.dealer ? 'dealer' : '' }, i === v.dealer ? '莊' + (v.streak ? `連${v.streak}` : '') : wind(i)), ` ${v.scores[i]} 分${players[i].away ? '・斷線' : ''}`)));
    const order = [1, 2, 3].map((k) => (seat + k) % 4), pos = ['下家', '對家', '上家'];
    const river = (i, label) => h('div.river', { cls: v.phase === 'turn' && v.turn === i ? 'on' : '' }, h('small', label), h('div', v.rivers[i].map((t, k) => tile(t, { cls: v.last?.p === i && k === v.rivers[i].length - 1 ? (v.phase === 'claim' ? 'hot lastd' : 'lastd') : '' }))));
    const foe = (i, k) => h('div.foe', { cls: v.phase === 'turn' && v.turn === i ? 'on' : '' }, who(i), h('small.pos', `${pos[k]}・${v.counts[i]} 張`), h('div.open', melds(v.melds[i]), v.flowers[i].map((t) => tile(t, { cls: 'fl' }))));

    const drawnIdx = my && v.drawn !== null ? hand.lastIndexOf(v.drawn) : -1;
    const sorted = hand.filter((_, i) => i !== drawnIdx).sort((a, b) => a - b).map((t, i) => ({ t, i }));
    if (drawnIdx >= 0) sorted.push({ t: v.drawn, i: 99, drawn: true });
    const rest = (t) => { const c = [...hand]; c.splice(c.indexOf(t), 1); return c; };
    const selT = sorted.find((x) => x.i === ui.sel)?.t;
    const wt = selT !== undefined ? rules.waits(rest(selT), need) : !my && hand.length % 3 === 1 ? rules.waits(hand, need) : [];
    const special = legal.filter((o) => o.t !== 'discard' && o.t !== 'next');
    const btn = (o) => h('button', { cls: o.t === 'hu' ? 'primary hu' : o.t === 'pass' ? '' : 'claim', onclick: () => { ui.sel = null; act(o); } }, SAY[o.t], o.t === 'chi' && [0, 1, 2].map((k) => tile(o.i + k, { cls: o.i + k === v.claims.tile ? 'hot' : '' })), (o.t === 'ankong' || o.t === 'addkong') && tile(o.i));
    const main = v.phase === 'between' ? result(v, seat, players, act, wind)
      : h('div.dock',
        h('div.actions', special.length ? [v.phase === 'claim' && h('span.ask', `${players[v.claims.from].name}${v.claims.rob ? '加槓' : '打出'}`, tile(v.claims.tile)), special.map(btn)] : my ? h('button', { onclick: () => {
          const seen = Array(34).fill(0); hand.forEach((t) => seen[t]++); v.rivers.flat().forEach((t) => seen[t]++);
          const b = rules.bestDiscard(hand, need, seen); ui.sel = sorted.find((x) => x.t === b.t).i; redraw(); note(`建議打${tileName(b.t)}，${b.sh <= 0 ? '打完就聽牌' : `離聽牌還差 ${b.sh} 步`}`);
        } }, '幫我想') : h('span.dim', '　')),
        h('div.open.own', melds(v.melds[seat]), v.flowers[seat].map((t) => tile(t, { cls: 'fl' }))),
        h('div.hand', sorted.map((x) => tile(x.t, { tag: 'button', cls: (ui.sel === x.i ? 'up ' : '') + (x.drawn ? 'drawn' : ''), onclick: () => {
          if (!my) return;
          if (ui.sel === x.i) { ui.sel = null; act({ t: 'discard', i: x.t }); } else { ui.sel = x.i; sfx('tap'); redraw(); }
        } }))),
        h('div.waits', wt.length ? ['聽 ', wt.map((t) => tile(t))] : '　'));
    put(el, h('div.felt', h('div.foes', order.map(foe)),
      h('div.rivers', river(order[2], '上家'), river(order[1], '對家'), river(order[0], '下家'), river(seat, '自己'), h('div.wall', h('b', String(Math.max(0, v.wall))), h('small', '剩餘張數'))),
      h('div.self', { cls: my ? 'on' : '' }, who(seat)), main));
    if (v.phase === 'between') note('');
    else if (special.length) note(v.phase === 'claim' ? '要不要？' : '有動作可以選，或直接打一張牌');
    else note(my ? (ui.sel != null ? '再點一次就打出去' : '輪到你，選一張打掉') : v.phase === 'claim' ? '有人在考慮' : `第 ${v.handNo} 局，等 ${players[v.turn].name}`);
  },
};
function result(v, seat, players, act, wind) {
  const e = v.end;
  return h('div.panel',
    h('h2', e.draw ? '流局，沒有人胡' : e.self ? `${players[e.winner].name} 自摸` : `${players[e.winner].name} 胡，${players[e.from].name} 放槍`),
    !e.draw && [h('div.open', melds(v.melds[e.winner]), h('span.meld', winHand(v, e).map((t, i, a) => tile(t, { cls: i === a.length - 1 ? 'hot' : '' }))), v.flowers[e.winner].map((t) => tile(t, { cls: 'fl' }))),
      h('ul.tai', e.list.map(([n, t, why]) => h('li', h('span', n + (why ? `（${why}）` : '')), h('b', `${t} 台`))))],
    h('div.scores', players.map((p, i) => h('span', `${wind(i)} ${p.name}`, h('b', (e.delta[i] > 0 ? '+' : '') + e.delta[i]), h('small', `共 ${v.scores[i]}`)))),
    !v.over && (v.legal.length ? h('button.primary', { onclick: () => act({ t: 'next' }) }, v.stay ? '莊家連莊，下一局' : '下一局') : h('p', '等其他人……')));
}
function winHand(v, e) { const a = [...v.hands[e.winner]].sort((x, y) => x - y); a.splice(a.indexOf(e.tile), 1); return [...a, e.tile]; }
export const mount = tableGame(game);
