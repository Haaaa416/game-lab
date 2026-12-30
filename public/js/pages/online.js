import { h, put, avatar, toast, sfx, copy, confirmBox } from '../ui.js';
import { db, update } from '../store.js';
import { online, recheck, post, player, EMOTES } from '../net.js';
import { GAMES } from '../catalog.js';
import { mark } from '../medals.js';
import { RULES } from '../rules/index.js';
import { board, reward } from '../games/table.js';

const DEFS = Object.fromEntries(GAMES.filter((g) => g.online).map((g) => [g.id, g.load]));

export function mount(root, { room }) {
  let es = null, dead = false;
  const wrap = h('div.wrap.page'); root.append(wrap);
  const enter = (r) => { update((d) => { d.room = { code: r.code, token: r.token }; }); if (location.hash === '#room-' + r.code) join(r); else location.hash = 'room-' + r.code; };
  const tryDo = async (f) => { try { return await f(); } catch (e) { toast(e.message); } };

  async function lobby() {
    put(wrap, h('h1', '連線對戰'), h('p', '正在看伺服器醒了沒……'));
    const ok = await online();
    if (dead) return;
    if (!ok) {
      put(wrap, h('h1', '連線對戰'), h('p.lead', '你現在看的是沒有伺服器的單機版，每一款都能一個人玩、跟電腦玩，或圍著同一台裝置玩，但不能開房間。'),
        h('p', '想跟朋友連線，在自己的電腦跑起伺服器，大家連到同一個網址就行：'), h('pre', 'docker compose up -d'),
        h('div.row', h('button', { onclick: () => { recheck(); lobby(); } }, '再檢查一次'), h('a.btn', { href: '#mahjong' }, '先跟電腦打麻將')));
      return;
    }
    const code = h('input.code', { id: 'code', maxLength: 4, placeholder: '房號', autocomplete: 'off', 'aria-label': '四碼房號' });
    const go = () => { const c = code.value.trim().toUpperCase(); if (c.length === 4) location.hash = 'room-' + c; else toast('房號是四個字'); };
    code.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    put(wrap, h('h1', '連線對戰'), h('p.lead', '開一個房間，把四碼房號傳給朋友。四人的牌局人不夠時由電腦補位，「多人同樂」的遊戲最多可以八個人。'),
      db.room && h('div.row', h('a.btn.primary', { href: '#room-' + db.room.code }, `回到房間 ${db.room.code}`)),
      h('h3', '加入房間'), h('div.row', code, h('button.primary', { onclick: go }, '加入')),
      h('h3', '開新房間'), h('div.row', Object.values(RULES).map((R) => h('button.big', { onclick: () => tryDo(async () => { enter(await post('rooms', { game: R.meta.id, player: player() })); mark('host'); }) }, R.meta.name, h('small', `${R.meta.min ? R.meta.min + '–' : ''}${R.meta.seats} 人`)))));
  }

  async function join(cred) {
    put(wrap, h('p', '敲門中……'));
    const forget = () => update((d) => { d.room = null; });
    let def = null, b = null, was = null, over = false, latest = null, hint = null;
    const send = (op, body = {}) => post(`rooms/${cred.code}/${op}`, { token: cred.token, ...body });
    const leave = async () => { if (latest?.view && !latest.view.over && !await confirmBox('要離開嗎？', '這一場還沒結束。' + (latest.min ? '其他人會繼續玩。' : '棋類會算你認輸，四人牌局由電腦接手。') + '', '離開')) return; es?.close(); await send('leave').catch(() => {}); forget(); if (!dead) location.hash = 'online'; };
    // 斷線時先問伺服器房間還在不在：確定不在才離開，只是網路不穩就重連
    let retry = null;
    const lost = async () => {
      if (dead || retry) return;
      if (es.readyState !== 2) { if (!hint) toast('連線斷了，正在重連'); hint = 1; return; }
      retry = setTimeout(async () => {
        retry = null;
        if (dead) return;
        const r = await fetch(`api/rooms/${cred.code}/ping`, { method: 'POST', body: JSON.stringify({ token: cred.token }) }).catch(() => null);
        if (dead) return;
        if (r?.status === 400) { forget(); toast('房間已經結束了'); location.hash = 'online'; } else connect();
      }, hint ? 3000 : 300);
      hint = 1;
    };
    const connect = () => {
      es?.close();
      es = new EventSource(`api/rooms/${cred.code}/events?token=${encodeURIComponent(cred.token)}`);
      es.onopen = () => { if (hint) toast('重新連上了'); hint = null; };
      es.onerror = lost; es.onmessage = receive;
    };
    const receive = async (e) => {
      const m = JSON.parse(e.data);
      if (dead) return;
      if (m.type === 'bye') { es.close(); forget(); location.hash = 'online'; return; }
      if (m.type === 'emote') { const p = latest?.players[m.seat]; if (p) { toast(`${p.name}：${EMOTES[m.i]}`); sfx('tap'); } return; }
      if (m.type === 'live') { b?.live(m.d); return; }
      latest = m;
      def ||= (await DEFS[m.game]()).game;
      if (dead || latest !== m) return;
      if (!m.view) { if (b) { b = null; was = null; over = false; put(root, wrap); } return waiting(m, send, leave); }
      if (!b) {
        put(root);
        b = board(root, def, {
          act: (mv) => send('move', { move: mv }), emote: (i) => tryDo(() => send('emote', { i })),
          buttons: (v) => [v.over && latest.host && h('button.primary', { onclick: () => tryDo(() => send('start')) }, '再來一場'), v.over && !latest.host && h('span', '等房主開下一場'), h('button', { onclick: leave }, '離開房間')],
        });
      }
      b.show({ view: m.view, seat: m.me, players: m.players });
      if (was === null) b.hello(m.players);
      const mine = m.game === 'mahjong' ? m.view.legal.length > 0 : def.rules.actors(m.view).includes(m.me);
      if (mine && !was) sfx('turn');
      was = mine;
      if (m.view.over && !over) reward(m.game, m.view, m.me); 
      over = !!m.view.over;
    };
    connect();
  }
  function waiting(m, send, leave) {
    const url = location.href.split('#')[0] + '#room-' + m.code, need = m.min || m.need, four = !m.min && m.need === 4;
    put(wrap, h('h1', RULES[m.game].meta.name), h('p.lead', '把房號或網址傳給朋友。'), h('div.roomcode', m.code),
      h('div.row', h('button', { onclick: () => copy(url) }, '複製邀請網址')),
      h('div.waiting', Array.from({ length: Math.max(need, m.players.length) }, (_, i) => { const p = m.players[i]; return h('div.seat', { cls: p ? 'on' : '' }, p ? avatar(p.img, 56) : h('span.empty', '？'), h('b', p?.name || (four ? '沒人就由電腦坐' : '等人中'))); })),
      m.min > 0 && h('p.dim', `現在 ${m.players.length} 人，最多 ${m.need} 人。人到齊再開始，中途不能加入。`),
      h('div.row', m.host ? h('button.primary', { disabled: !four && m.players.length < need, onclick: () => tryDo(() => send('start')) }, '開始') : h('span', '等房主按開始'), h('button', { onclick: leave }, '離開')));
  }

  if (!room) lobby();
  else if (db.room?.code === room) join(db.room);
  else online().then((ok) => {
    if (dead) return;
    if (!ok) return lobby();
    put(wrap, h('h1', `房間 ${room}`), h('p.lead', '朋友邀請你一起摸魚。'), h('div.row', h('button.primary', { onclick: () => tryDo(async () => enter(await post(`rooms/${room}/join`, { player: player() }))) }, '加入'), h('a.btn', { href: '#card' }, '先換角色'), h('a.btn', { href: '#online' }, '算了')));
  });
  return () => { dead = true; es?.close(); };
}
