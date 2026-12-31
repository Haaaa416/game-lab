import { h, put, avatar, toast, sfx, copy, confirmBox } from '../ui.js';
import { db, update } from '../store.js';
import { online, joinRoom, enterRoom, typed, EMOTES } from '../net.js';
import { openRoom, codeForm, remember } from '../party.js';
import { GAMES } from '../catalog.js';
import { RULES } from '../rules/index.js';
import { board, reward } from '../games/table.js';

const DEFS = Object.fromEntries(GAMES.filter((g) => g.online).map((g) => [g.id, g.load]));

export function mount(root, { room }) {
  let net = null, dead = false;
  const wrap = h('div.wrap.page'); root.append(wrap);
  const tryDo = async (f) => { try { return await f(); } catch (e) { toast(e.message); } };

  async function lobby() {
    put(wrap, h('h1', '連線對戰'), h('p.lead', '一個人開房間，其他人輸入同一組房號就會進到同一間。四人的牌局人不夠時由電腦補位，「多人同樂」的遊戲最多可以八個人。'),
      db.room && h('div.row', h('a.btn.primary', { href: '#room-' + db.room.code }, `回到房間 ${db.room.code}`)),
      h('h3', '加入房間'), codeForm(),
      h('h3', '開新房間'), h('div.row', Object.values(RULES).map((R) => h('button.big', { onclick: () => openRoom(R.meta.id) }, R.meta.name, h('small', `${R.meta.min ? R.meta.min + '–' : ''}${R.meta.seats} 人`)))));
    if (!await online() && !dead) wrap.append(h('p.dim', '這個版本由開房間的人的瀏覽器負責主持，所以房主要把遊戲頁面開著。關掉或手機鎖屏太久，大家會斷線。'));
  }

  async function join(cred) {
    put(wrap, h('h1', `房間 ${cred.code}`), h('p', '敲門中……'), h('div.row', h('a.btn', { href: '#online' }, '先不等')));
    const forget = () => update((d) => { d.room = null; });
    let def = null, b = null, was = null, over = false, latest = null, hint = null, own = false;
    const send = (op, body) => net ? net.send(op, body) : Promise.reject(new Error('還在連線'));
    const out = (why) => { net?.close(); forget(); if (why) toast(why); if (!dead) location.hash = 'online'; };
    const leave = async () => {
      const busy = latest?.view && !latest.view.over;
      if ((busy || (own && latest?.players.length > 1)) && !await confirmBox('要離開嗎？', own ? '房間是你開的，離開後會關掉，其他人也不能繼續玩。' : '這一場還沒結束。' + (latest.min ? '其他人會繼續玩。' : '棋類會算你認輸，四人牌局由電腦接手。'), '離開')) return;
      const n = net; n?.close(); await n?.send('leave').catch(() => {}); out();
    };
    const state = (s, why) => {
      if (dead) return;
      if (s === 'gone') return out(why);
      if (s === 'up') { if (hint) toast('重新連上了'); hint = null; return; }
      if (hint !== (why || 1)) toast(why || '連線斷了，正在重連'); hint = why || 1;
    };
    const receive = async (m) => {
      if (dead) return;
      if (m.type === 'bye') return out(m.why);
      if (m.type === 'emote') { const p = latest?.players[m.seat]; if (p) { toast(`${p.name}：${EMOTES[m.i]}`); sfx('tap'); } return; }
      if (m.type === 'live') { b?.live(m.d); return; }
      latest = m;
      def ||= (await DEFS[m.game]()).game;
      if (dead || latest !== m) return;
      if (!m.view) { if (b) { b = null; was = null; over = false; put(root, wrap); } return waiting(m, send, leave, own); }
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
    enterRoom(cred, receive, state).then((n) => { if (dead) return n.close(); net = n; own = n.own; if (latest && !latest.view) waiting(latest, send, leave, own); });
  }
  function waiting(m, send, leave, own) {
    const url = location.href.split('#')[0] + '#room-' + m.code, need = m.min || m.need, four = !m.min && m.need === 4;
    put(wrap, h('h1', RULES[m.game].meta.name), h('p.lead', '把這組房號傳給朋友，大家在首頁輸入就會進到同一間。'), h('div.roomcode', m.code),
      h('div.row', h('button', { onclick: () => copy(url) }, '複製邀請網址')),
      h('div.waiting', Array.from({ length: Math.max(need, m.players.length) }, (_, i) => { const p = m.players[i]; return h('div.seat', { cls: p ? 'on' : '' }, p ? avatar(p.img, 56) : h('span.empty', '？'), h('b', p?.name || (four ? '沒人就由電腦坐' : '等人中'))); })),
      m.min > 0 && h('p.dim', `現在 ${m.players.length} 人，最多 ${m.need} 人。人到齊再開始，中途不能加入。`),
      own && h('p.dim', '你是房主，這個頁面要一直開著，其他人才連得到。'),
      h('div.row', m.host ? h('button.primary', { disabled: !four && m.players.length < need, onclick: () => tryDo(() => send('start')) }, '開始') : h('span', '等房主按開始'), h('button', { onclick: leave }, '離開')));
  }

  if (!room) lobby();
  else if (db.room?.code === room) join(db.room);
  else {
    const go = async (e) => {
      if (e) e.currentTarget.disabled = true; else put(wrap, h('h1', `房間 ${room}`), h('p', '正在連線……'));
      try { const r = await joinRoom(room); if (dead) return; remember(r); join(db.room); } catch (x) { if (!dead) { toast(x.message); ask(x.message); } }
    };
    const ask = (why) => put(wrap, h('h1', `房間 ${room}`), h('p.lead', why || '朋友邀請你一起摸魚。'), h('div.row', h('button.primary', { onclick: go }, why ? '再試一次' : '加入'), h('a.btn', { href: '#card' }, '先換角色'), h('a.btn', { href: '#online' }, why ? '換一組房號' : '算了')));
    if (typed.code === room) go(); else ask();
    typed.code = '';
  }
  return () => { dead = true; net?.close(); };
}
