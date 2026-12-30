// 比較前後兩個畫面，找出值得反應的事：誰碰了、誰胡了、誰被將軍。回傳要說的話、要放的橫幅與音效。
import { points } from './rules/redten.js';
const SAY = { pong: '碰！', chi: '吃！', kong: '槓！', ankong: '暗槓！', addkong: '加槓！' };
/** @returns {{talk:[number,string][], banner?:[string,string,string], burst?:number, shake?:boolean, sfx?:string}} */
export function drama(id, a, b, seat, players) {
  const talk = [], out = { talk }, name = (i) => (i === seat ? '你' : players[i].name), others = (i) => players.map((_, k) => k).filter((k) => k !== i);
  const pickOne = (l) => l[Math.floor(Math.random() * l.length)];
  if (!a) return out;
  const four = players.length === 4;
  if (id === 'mahjong') {
    if (b.note && b.note.n !== a.note?.n) { talk.push([b.note.p, 'claim']); out.banner = [SAY[b.note.t], name(b.note.p), 'hot', 650]; out.sfx = 'clack'; }
    if (b.end && !a.end && !b.end.draw) {
      const e = b.end, tai = e.list.reduce((n, x) => n + x[1], 0), mine = e.winner === seat;
      talk.push([e.winner, 'win'], [e.self ? pickOne(others(e.winner)) : e.from, 'hurt']);
      out.banner = [e.self ? '自摸！' : '胡！', `${name(e.winner)}　${tai} 台${tai >= 8 ? '　大牌！' : ''}`, mine ? 'win' : 'plain', 1900];
      out.shake = tai >= 6; out.sfx = mine ? (tai >= 6 ? 'jackpot' : 'win') : 'bad'; if (mine) out.burst = 1 + tai / 6;
    }
  } else if (id === 'bigtwo') {
    const l = b.last;
    if (l && l.cards.join() !== a.last?.cards.join()) {
      if (l.k.type === 'four' || l.k.type === 'sf') { talk.push([l.seat, 'big']); out.banner = [l.k.type === 'sf' ? '同花順！' : '鐵支！', name(l.seat), 'hot', 1100]; out.shake = true; out.sfx = 'boom'; } else if (l.cards.some((c) => c >= 48)) talk.push([l.seat, 'big']);
    }
  } else if (id === 'redten') {
    const l = b.log.at(-1), o = a.log.at(-1);
    if (l && l.take !== null && (l.c !== o?.c || l.take !== o?.take) && points(l.c) + points(l.take) >= 20) { talk.push([l.seat, 'big']); out.sfx = 'coin'; }
  } else if (id === 'sevens') { if (b.last?.cover && !(a.last?.cover && a.last.seat === b.last.seat)) talk.push([b.last.seat, 'hurt']); } else if (id === 'xiangqi' || id === 'darkchess' || id === 'chess') {
    if (b.check && !a.check && !b.over) { out.banner = ['將軍！', '', 'hot', 750]; out.sfx = 'check'; talk.push([1 - b.turn, 'big']); } else if (b.taken.length > a.taken.length) talk.push(Math.random() < 0.5 ? [b.turn, 'hurt'] : [1 - b.turn, 'claim']);
  }
  if (id === 'sketch') {
    out.quiet = true;
    if (b.got.length > a.got.length && b.no === a.no) { const i = b.got.at(-1); out.sfx = i === seat ? 'win' : 'coin'; if (i === seat) out.banner = ['猜中了！', '', 'win', 800]; } else if (b.phase === 'pick' && b.drawer === seat && a.no !== b.no) { out.sfx = 'turn'; out.banner = ['換你畫', '', 'hot', 800]; } else if (b.phase === 'draw' && a.phase === 'pick') out.sfx = 'place';
  }
  if (['bluff', 'spy', 'relay', 'quiz'].includes(id)) {
    out.quiet = true; const moved = a.phase !== b.phase || a.no !== b.no;
    if (id === 'spy' && b.phase === 'end' && moved) { out.sfx = (b.win === 'spy') === (b.spy === seat) ? 'win' : 'bad'; out.banner = [b.win === 'civ' ? '抓到臥底了' : '臥底獲勝', b.spy === seat ? '原來你就是臥底' : '', b.spy === seat ? 'hot' : 'plain', 1300]; } else if (id === 'relay' && b.phase === 'show' && a.page !== b.page) out.sfx = 'card'; else if (moved && !b.over) out.sfx = b.gain?.[seat] > 0 ? 'coin' : b.phase === 'ask' || b.phase === 'write' || b.phase === 'talk' || b.phase === 'make' ? 'turn' : 'clack';
  }
  if (id === 'excuse') {
    out.quiet = true;
    if (a.phase !== b.phase || a.no !== b.no) { if (b.phase === 'write') out.sfx = 'turn'; else if (b.phase === 'vote') { out.sfx = 'clack'; out.banner = ['開始鑑定', '', 'hot', 800]; } else if (b.phase === 'reveal') out.sfx = b.gain[seat] >= 20 ? 'win' : 'card'; }
  }
  if (id === 'blackjack' && b.phase === 'between' && a.phase !== 'between') {
    const mine = b.delta[seat], best = b.hands[seat].map((x) => x.r), big = best.includes('bj') ? '21 點！' : best.includes('five') ? '過五關！' : '';
    b.delta.forEach((x, i) => { if (i !== seat && x) talk.push([i, x > 0 ? 'win' : 'hurt']); }); talk.sort(() => Math.random() - 0.5);
    if (!b.over) { out.banner = [big || (mine > 0 ? '贏了！' : mine < 0 ? (best.every((r) => r === 'bust') ? '爆了' : '莊家贏') : '平手'), `${mine > 0 ? '+' : ''}${mine} 籌碼`, mine > 0 ? 'win' : 'plain', 1300]; out.sfx = mine > 0 ? 'win' : mine < 0 ? 'bad' : 'clack'; if (big) out.burst = 1; }
  } else if (id === 'bingo' && !b.over && b.lines.some((n, i) => n > a.lines[i])) {
    const i = b.lines.findIndex((n, k) => n > a.lines[k]), mine = b.lines[seat] > a.lines[seat]; talk.push([i, 'big']); out.sfx = mine ? 'coin' : 'clack'; if (mine) out.banner = [`連成 ${b.lines[seat]} 條線`, '', 'win', 800];
  } else if (four && b.delta && id !== 'mahjong' && b.phase === 'between' && a.phase !== 'between') {
    const top = b.delta.indexOf(Math.max(...b.delta)); talk.push([top, 'win'], [b.delta.indexOf(Math.min(...b.delta)), 'hurt']);
    if (!b.over) { out.banner = [top === seat ? '這局你贏！' : `${name(top)}贏了這局`, `${b.delta[seat] > 0 ? '+' : ''}${b.delta[seat]} 分`, top === seat ? 'win' : 'plain', 1300]; out.sfx = top === seat ? 'win' : 'bad'; }
  }
  if (b.over && !a.over) {
    const w = b.over.winners, me = w.includes(seat);
    if (!four || id !== 'mahjong') talk.length = 0;
    for (const i of others(-1)) if (i !== seat) talk.push([i, w.includes(i) ? 'win' : 'lose']);
    out.banner = [!w.length ? '和局' : me ? '你贏了！' : `${players[w[0]].name}獲勝`, b.over.reason, me ? 'win' : 'plain', 1900]; out.sfx = me ? 'jackpot' : 'bad'; if (me) out.burst = 2;
  }
  return out;
}
