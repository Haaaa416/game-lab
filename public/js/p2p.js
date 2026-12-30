// 沒有伺服器時的連線：房間跑在房主的瀏覽器裡（和伺服器用同一份 rooms.js），朋友的瀏覽器直接連過來。
// 一開始要靠 PeerJS 的公用服務找到對方，連上之後動作和畫面都在兩邊的瀏覽器之間傳。
import { Rooms } from './rooms.js';
const PREFIX = 'moyu-lab-', KEEP = 'moyu-lab-host', BEAT = 5000, LOST = 20000;
const OPT = globalThis.MOYU_PEER || undefined; // 測試時改用自己的連線服務
let host = null, link = null, lib = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg, x = {}) => Object.assign(new Error(msg), x);
export const able = () => typeof RTCPeerConnection === 'function';

/** 向公用服務報到，拿到可以連線的 Peer */
async function checkIn(id) {
  if (!able()) throw fail('這個瀏覽器不支援直接連線，換 Chrome、Edge 或 Safari 試試');
  await (lib ||= import('./vendor/peerjs.js').catch((e) => { lib = null; throw e; }));
  return new Promise((ok, no) => {
    const p = id ? new window.Peer(id, OPT) : new window.Peer(OPT), t = setTimeout(() => { p.destroy(); no(fail('連不上連線服務。檢查網路，或這裡不允許對外連線', { offline: true })); }, 12000);
    p.once('open', () => { clearTimeout(t); ok(p); });
    p.once('error', (e) => { clearTimeout(t); p.destroy(); no(fail(e.type === 'unavailable-id' ? '這個房間已經在另一個分頁開著' : '連不上連線服務。檢查網路，或這裡不允許對外連線', { type: e.type, offline: e.type !== 'unavailable-id' })); });
  });
}

/* ---- 房主 ---- */
const OPS = {
  join: (R, code, b) => R.join(code, b.player), start: (R, code, b) => R.start(code, b.token), move: (R, code, b) => R.move(code, b.token, b.move),
  emote: (R, code, b) => R.emote(code, b.token, b.i), leave: (R, code, b) => R.leave(code, b.token),
};
function serve(h, conn) {
  let off = null, seen = Date.now(), busy = 0;
  const say = (o) => { if (conn.open) conn.send(JSON.stringify(o)); };
  const bye = () => { clearInterval(t); off?.(); off = null; };
  const t = setInterval(() => { busy = 0; if (Date.now() - seen > LOST) { bye(); conn.close(); } }, BEAT);
  conn.on('data', (raw) => {
    let m; seen = Date.now();
    if (typeof raw !== 'string' || raw.length > 60000 || ++busy > 400) return;
    try { m = JSON.parse(raw); } catch { return; }
    if (m?.op === 'beat') return say({ beat: 1 });
    try {
      const b = m.b || {}; let r = null;
      if (m.op === 'listen') { off?.(); off = null; off = h.rooms.connect(h.code, b.token, (x) => say({ m: x })); } else if (Object.hasOwn(OPS, m.op)) r = OPS[m.op](h.rooms, h.code, b); else throw fail('不支援的操作');
      say({ k: m.k, r }); keep(h);
    } catch (e) { say({ k: m?.k, e: e.message, gone: m?.op === 'listen' }); }
  });
  conn.on('close', bye); conn.on('error', bye);
}
let saving = 0;
/** 存一份在房主這邊，重新整理也接得回來 */
function keep(h) {
  clearTimeout(saving);
  saving = setTimeout(() => { if (host !== h) return; try { localStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), ...h.rooms.dump(h.code) })); } catch { /* 房間沒了或空間不夠 */ } }, 300);
}
function run(h) {
  h.peer.on('connection', (c) => serve(h, c));
  // 跟公用服務斷線時，已經在房裡的人不受影響，但新的人會進不來，所以要接回去
  h.peer.on('disconnected', () => { h.again = setTimeout(() => { if (host === h && !h.peer.destroyed) h.peer.reconnect(); }, 3000); });
  h.peer.on('error', () => { if (host === h && h.peer.disconnected && !h.peer.destroyed) { clearTimeout(h.again); h.again = setTimeout(() => h.peer.reconnect(), 5000); } });
  h.beat = setInterval(() => keep(h), BEAT);
  host = h; return h;
}
function shut() {
  const h = host; if (!h) return;
  host = null; clearInterval(h.beat); clearTimeout(h.again); clearTimeout(saving);
  try { const r = h.rooms.get(h.code); h.rooms.each(r, () => ({ type: 'bye', why: '房主關掉房間了' })); h.rooms.close(r); } catch { /* 已經關了 */ }
  try { localStorage.removeItem(KEEP); } catch { /* 沒關係 */ }
  setTimeout(() => h.peer.destroy(), 400);
}
export async function create(game, player) {
  shut(); cut();
  for (let i = 0; ; i++) {
    const rooms = new Rooms(), r = rooms.create(game, player);
    try { const h = run({ rooms, code: r.code, token: r.token, peer: await checkIn(PREFIX + r.code) }); keep(h); return r; } catch (e) { if (e.type !== 'unavailable-id' || i > 3) throw e; }
  }
}
const saved = (code) => { try { const d = JSON.parse(localStorage.getItem(KEEP)); return d?.code === code && Date.now() - d.at < 30 * 60e3 ? d : null; } catch { return null; } };
/** 這個房間是不是我開的（包含重新整理之後） */
export const mine = (code) => host?.code === code || !!saved(code);
async function wake(code, token) {
  if (host?.code === code) return host;
  const d = saved(code); let peer;
  for (let i = 0; !peer; i++) try { peer = await checkIn(PREFIX + code); } catch (e) { if (i > 4) throw e; await wait(2000); }
  const rooms = new Rooms(); rooms.restore(d);
  return run({ rooms, code, token, peer });
}

/* ---- 來賓 ---- */
function cut() { const l = link; link = null; if (l) { l.dead = true; clearInterval(l.beat); l.peer.destroy(); } }
async function reach(code) {
  if (link?.code === code && link.conn.open) return link;
  cut();
  const peer = await checkIn(), conn = peer.connect(PREFIX + code, { reliable: true }), l = { code, peer, conn, n: 0, asks: new Map(), seen: Date.now(), on: null, down: null };
  try {
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(fail('找到房間了，但是連不過去。兩邊換個網路（例如手機熱點）再試', { blocked: true })), 15000);
      conn.once('open', () => { clearTimeout(t); ok(); });
      peer.on('error', (e) => { clearTimeout(t); no(e.type === 'peer-unavailable' ? fail('找不到這個房間。確認房號，也請房主把遊戲頁面開著', { missing: true }) : fail('連線中斷了')); });
    });
  } catch (e) { peer.destroy(); throw e; }
  const lost = () => { if (l.dead) return; l.dead = true; clearInterval(l.beat); for (const a of l.asks.values()) a.no(fail('連線斷了')); if (link === l) link = null; peer.destroy(); l.down?.(); };
  conn.on('data', (raw) => {
    l.seen = Date.now(); const m = JSON.parse(raw);
    if (m.m) return l.on?.(m.m);
    const a = l.asks.get(m.k); if (!a) return;
    l.asks.delete(m.k); m.e ? a.no(fail(m.e, { gone: m.gone })) : a.ok(m.r);
  });
  conn.on('close', lost); conn.on('error', lost);
  l.beat = setInterval(() => { if (Date.now() - l.seen > LOST) lost(); else if (conn.open) conn.send('{"op":"beat"}'); }, BEAT);
  l.ask = (op, b) => new Promise((ok, no) => { if (l.dead || !conn.open) return no(fail('連線斷了，正在重連')); const k = ++l.n; l.asks.set(k, { ok, no }); conn.send(JSON.stringify({ k, op, b })); });
  return (link = l);
}
export async function join(code, player) { shut(); return (await reach(code)).ask('join', { player }); }

/** 進到房間裡聽消息。on(訊息)、state('up'|'down'|'gone', 說明)。回傳 { send, close } */
export function enter({ code, token }, on, state) {
  let off = null, over = false, tries = 0;
  const own = mine(code);
  async function go() {
    if (over) return;
    try {
      if (own) { const h = await wake(code, token); if (over) return; off = h.rooms.connect(code, token, (m) => { keep(h); on(m); }); } else {
        const l = await reach(code); l.on = on; l.down = () => { if (!over) { state('down'); setTimeout(go, 1500); } };
        await l.ask('listen', { token }); off = () => { if (link === l) l.on = l.down = null; };
      }
      tries = 0; state('up');
    } catch (e) {
      if (over) return;
      if (e.gone || (own && e.type === 'unavailable-id')) return state('gone', e.gone ? '房間已經結束了' : e.message);
      // 房主可能只是重新整理，多等他一下
      if (++tries > 20) return state('gone', '等不到房主回來，房間結束了');
      state('down', e.missing ? '房主不見了，等他回來' : e.message); setTimeout(go, 3000);
    }
  }
  go();
  return {
    async send(op, b = {}) {
      if (!own) { if (!link) throw fail('連線斷了，正在重連'); const r = await link.ask(op, { token, ...b }); if (op === 'leave') cut(); return r; }
      if (op === 'leave') return shut();
      if (!host) throw fail('房間還在準備'); const r = OPS[op](host.rooms, code, { token, ...b }); keep(host); return r;
    },
    close() { over = true; off?.(); off = null; },
  };
}
// 關掉或重新整理時先存好，並把房號還回去，這樣才能馬上接回來
addEventListener('pagehide', () => { if (host) { try { localStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), ...host.rooms.dump(host.code) })); } catch { /* 沒關係 */ } host.peer.destroy(); } link?.peer.destroy(); });
