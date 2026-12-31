// 伺服器和「房主的瀏覽器」（p2p.js）共用這一份。
// 連線房間：誰坐哪、誰在線、把牌桌狀態（只含該玩家看得到的部分）推給每個人。
import { RULES } from './rules/index.js';
import { Table } from './table.js';
import { must } from './rules/util.js';
import { PERSONAS, IDS } from './personas.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const EMOTES = 8;
const randomInt = (n) => { const a = new Uint32Array(1), top = 2 ** 32 - (2 ** 32 % n); do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
const IDLE = 30 * 60e3;
const AWAY = 20e3; // 斷線這麼久之後，四人遊戲由電腦代打
const TURN = 45e3; // 四人遊戲每步的時限

/** 名字與頭像會送到別人的瀏覽器，只收下格式確定安全的內容 */
export function cleanPlayer(p) {
  const name = String(p?.name ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 12) || '無名氏';
  const img = typeof p?.img === 'string' && p.img.length <= 40000 && /^(data:image\/png;base64,[A-Za-z0-9+/=]+|sprite:[a-z0-9]{1,20})$/.test(p.img) ? p.img : '';
  return { name, img };
}

export class Rooms {
  constructor({ max = 300, now = Date.now, botDelay = 800, opt = {} } = {}) {
    Object.assign(this, { max, now, botDelay, opt, map: new Map() });
  }
  create(game, player) {
    must(Object.hasOwn(RULES, game), '沒有這款遊戲');
    this.sweep();
    must(this.map.size < this.max, '伺服器房間已滿，請稍後再試');
    let code;
    do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (this.map.has(code));
    const room = { code, game, rules: RULES[game], seats: [], table: null, touched: this.now(), emoteAt: new Map() };
    this.map.set(code, room);
    return this.seat(room, player);
  }
  get(code) {
    const r = this.map.get(String(code).toUpperCase());
    must(r, '找不到這個房間，可能已經結束了');
    return r;
  }
  seat(room, player) {
    const p = { ...cleanPlayer(player), token: newToken(), sinks: new Set(), leftAt: this.now(), bot: false };
    // 大家都沒改名字時分得出誰是誰
    const base = p.name; for (let k = 2; room.seats.some((x) => x.name === p.name); k++) p.name = `${base.slice(0, 11)}${k}`;
    // 內建頭像撞了就換一個沒人用的顏色
    const face = /^(sprite:[a-z]+)[1-7]?$/.exec(p.img);
    for (let k = 0; face && k < 8 && room.seats.some((x) => x.img === p.img); k++) p.img = face[1] + (k || '');
    room.seats.push(p);
    return { code: room.code, token: p.token, seat: room.seats.length - 1 };
  }
  join(code, player) {
    const room = this.get(code);
    // 人數不固定的遊戲，兩場之間可以再加人
    must(!room.table || (room.rules.meta.min && room.rules.result(room.table.state)), '這一場已經開始了');
    if (room.rules.meta.min && room.table) { this.tidy(room); room.table?.stop(); room.table = null; }
    must(room.seats.length < room.rules.meta.seats, '房間坐滿了');
    const r = this.seat(room, player);
    this.push(room);
    return r;
  }
  who(code, token) {
    const room = this.get(code);
    const seat = room.seats.findIndex((p) => p.token && p.token === token);
    must(seat >= 0, '你不在這個房間裡');
    room.touched = this.now();
    return { room, seat };
  }
  connect(code, token, send) {
    const { room, seat } = this.who(code, token), p = room.seats[seat];
    must(p.sinks.size < 5, '開太多分頁了');
    p.sinks.add(send); p.leftAt = 0;
    room.table?.pump();
    this.push(room);
    return () => {
      p.sinks.delete(send);
      if (!p.sinks.size) {
        p.leftAt = this.now();
        setTimeout(() => { if (p.leftAt) room.table?.pump(); }, AWAY + 50).unref?.();
        this.push(room);
      }
    };
  }
  start(code, token) {
    const { room, seat } = this.who(code, token), n = room.rules.meta.seats;
    must(seat === room.seats.findIndex((p) => p.token), '由房主開始');
    must(!room.table || room.rules.result(room.table.state), '這一場還沒結束');
    if (n === 2) must(room.seats.length === 2 && room.seats.every((p) => p.token), '對手已經離開，請重新開房間');
    const { min } = room.rules.meta, spare = [...IDS];
    if (min) { this.tidy(room); must(room.seats.length >= min, `至少要 ${min} 個人`); }
    while (!min && room.seats.length < n) { const k = spare.splice(randomInt(spare.length), 1)[0]; room.seats.push({ name: PERSONAS[k].name, img: PERSONAS[k].img, persona: k, token: null, bot: true, sinks: new Set(), leftAt: 0 }); }
    room.table?.stop();
    // 兩人棋類再來一場時交換先後手
    if (n === 2 && room.table) room.flip = !room.flip;
    this.deal(room);
  }
  /** 擺好牌桌；有 state 就從那裡接下去 */
  deal(room, state) {
    const { min, seats: n } = room.rules.meta, gone = (p) => p.bot || (n === 4 && p.leftAt && this.now() - p.leftAt >= AWAY);
    room.table = new Table({ rules: room.rules, state, auto: (s) => gone(room.seats[this.who2(room, s)]), botDelay: this.botDelay, style: (s) => PERSONAS[room.seats[this.who2(room, s)].persona]?.style, turnLimit: n === 4 ? TURN : 0, opt: min ? { ...this.opt, n: room.seats.length } : undefined, onChange: () => this.push(room) });
    room.table.start();
  }
  /** 整個房間轉成可以存起來的資料，房主重新整理時用得到 */
  dump(code) { const r = this.get(code); return { code: r.code, game: r.game, flip: !!r.flip, seats: r.seats.map(({ name, img, persona, token, bot }) => ({ name, img, persona, token, bot })), state: r.table ? r.table.state : null }; }
  restore(d) {
    must(Object.hasOwn(RULES, d.game), '沒有這款遊戲');
    const room = { code: d.code, game: d.game, flip: d.flip, rules: RULES[d.game], seats: d.seats.map((p) => ({ ...p, sinks: new Set(), leftAt: p.bot ? 0 : this.now() })), table: null, touched: this.now(), emoteAt: new Map() };
    this.map.set(room.code, room);
    if (d.state) this.deal(room, d.state);
  }
  /** 把已經離開的人移出座位（只在兩場之間做，不然座位號碼會亂） */
  tidy(room) { if (room.seats.some((p) => !p.token)) { room.seats = room.seats.filter((p) => p.token); room.table?.stop(); room.table = null; } }
  /** 棋類交換先手時，牌桌座位與房間座位相反 */
  who2(room, s) { return room.flip ? 1 - s : s; }
  move(code, token, move) {
    const { room, seat } = this.who(code, token);
    must(room.table, '還沒開始');
    // 筆畫、猜錯的字這類小事只送差異，不重送整個畫面
    const d = room.rules.live?.(room.table.state, this.who2(room, seat), move);
    if (d) return this.each(room, () => ({ type: 'live', d }));
    room.table.act(this.who2(room, seat), move);
  }
  emote(code, token, i) {
    const { room, seat } = this.who(code, token);
    must(Number.isInteger(i) && i >= 0 && i < EMOTES, '沒有這個表情');
    if (this.now() - (room.emoteAt.get(seat) || 0) < 1500) return;
    room.emoteAt.set(seat, this.now());
    this.each(room, () => ({ type: 'emote', seat: this.who2(room, seat), i }));
  }
  leave(code, token) {
    const { room, seat } = this.who(code, token), p = room.seats[seat];
    const playing = room.table && !room.rules.result(room.table.state);
    for (const s of p.sinks) s({ type: 'bye' });
    p.sinks.clear();
    if (room.table) {
      p.token = null; p.bot = true;
      if (playing) { if (room.rules.leave) { room.rules.leave(room.table.state, seat); room.table.changed(); } else if (room.seats.length === 2) room.table.resign(this.who2(room, seat)); else room.table.pump(); }
    } else room.seats.splice(seat, 1);
    if (!room.seats.some((x) => x.token)) return this.close(room);
    // 房主就是「第一位還在座的真人」，所以房主離開時會自動換人
    this.push(room);
  }
  close(room) { room.table?.stop(); this.map.delete(room.code); }
  each(room, f) { room.seats.forEach((p, i) => { if (p.sinks.size) { const msg = f(i); for (const s of p.sinks) s(msg); } }); }
  push(room) {
    const t = room.table, n = room.rules.meta.seats;
    this.each(room, (i) => ({
      type: 'room', code: room.code, game: room.game, need: n, min: room.rules.meta.min || 0, host: room.seats.findIndex((p) => p.token) === i, me: this.who2(room, i),
      players: Array.from({ length: room.seats.length }, (_, k) => room.seats[this.who2(room, k)]).filter(Boolean).map((p) => ({ name: p.name, img: p.img, bot: p.bot, persona: p.persona, away: !p.bot && !p.sinks.size })),
      view: t ? room.rules.view(t.state, this.who2(room, i)) : null,
      left: t?.deadline ? Math.max(0, t.deadline - Date.now()) : 0,
    }));
  }
  sweep() { for (const r of this.map.values()) if (this.now() - r.touched > IDLE && !r.seats.some((p) => p.sinks.size)) this.close(r); }
}
