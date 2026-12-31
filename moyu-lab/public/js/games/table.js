// 四款對戰遊戲共用的外框：開局設定、單機牌桌、連線牌桌、存檔、結算。
// 每款遊戲只要提供 { rules, setup, seats, paint(ctx) }。
import { h, put, avatar, award, toast, sfx, confirmBox } from '../ui.js';
import { db, update, me, count } from '../store.js';
import { Table } from '../table.js';
import { RULES } from '../rules/index.js';
import { clone } from '../rules/util.js';
import { EMOTES } from '../net.js';
import { openRoom, codeForm } from '../party.js';
import { PERSONAS, IDS, line } from '../personas.js';
import { drama } from '../drama.js';
import { burst, banner, shake } from '../fx.js';

const shuffled = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
/** 可以當對手的名單：內建個性，加上使用者自己的其他角色（用平均的打法） */
const roster = () => [...IDS.map((k) => ({ key: k, name: PERSONAS[k].name, img: PERSONAS[k].img, tag: PERSONAS[k].tag, desc: PERSONAS[k].desc, persona: k })), ...db.chars.filter((c) => c.id !== db.active).map((c) => ({ key: 'me:' + c.id, name: c.name, img: c.img, tag: '你的角色', desc: '打法普通，但是長得很像你認識的人。' }))];
/** 依照挑選的名單湊滿 n 位，不夠的隨機補 */
function rivals(n, want = []) {
  const all = roster(), got = want.map((k) => all.find((x) => x.key === k)).filter(Boolean).slice(0, n);
  return shuffled([...got, ...shuffled(all.filter((x) => !got.includes(x))).slice(0, n - got.length)]).map(({ name, img, persona }) => ({ name, img, persona, bot: true }));
}
const MOVE = { mahjong: 'tile', bigtwo: 'card', redten: 'card', sevens: 'card', blackjack: 'card', bingo: 'place' };

/** 畫面框架。session: {act, buttons, emote} */
export function board(root, game, session) {
  const top = h('div.players'), stage = h('div.stage'), foot = h('div.row.center.tools'), note = h('p.note', { role: 'status' }), talk = h('div.talk', { 'aria-live': 'polite' });
  root.append(h('div.wrap.game', { cls: 'g-' + game.rules.meta.id }, top, stage, talk, note, foot));
  const ui = {}; // 各遊戲放自己的暫存（例如選了哪張牌）
  let last = null, quiet = 0, hush = null;
  function speak(i, p, ev) {
    const t = line(p.persona, ev);
    if (!t) return;
    quiet = Date.now(); clearTimeout(hush);
    put(talk, h('div.say', avatar(p.img, 36), h('p', h('b', p.name), t)));
    hush = setTimeout(() => put(talk), 4200);
  }
  /** 新的一步發生時：台詞、橫幅、音效 */
  function react(a, b, seat, players, hot) {
    const d = drama(game.rules.meta.id, a, b, seat, players), said = d.talk.find(([i]) => players[i]?.persona);
    if (said && (Date.now() - quiet > 1500 || b.over)) speak(said[0], players[said[0]], said[1]);
    else if (!d.talk.length && Date.now() - quiet > 9000 && Math.random() < 0.12) { const l = players.flatMap((p, i) => (p.persona ? [i] : [])); if (l.length) { const i = l[Math.floor(Math.random() * l.length)]; speak(i, players[i], 'idle'); } }
    if (d.banner && !(hot && b.over && d.banner[2] === 'win')) banner(...d.banner); else if (d.banner) banner('分出勝負', b.over.reason, 'win', 1900);
    if (d.burst || (hot && b.over?.winners.length)) burst(d.burst || 2);
    if (d.shake) shake(stage);
    if (d.sfx) sfx(d.sfx); else if (a && !d.quiet) sfx(MOVE[game.rules.meta.id] || 'stone');
  }
  const show = (s) => {
    const before = last?.view === s.view ? s.view : last?.view, fresh = before !== s.view;
    last = s;
    const { view, seat, players } = s, R = game.rules, turn = R.actors(actorView(R, view));
    if (R.meta.seats === 2) {
      put(top, [0, 1].map((i) => h('div.seat', { cls: (turn.includes(i) ? 'on ' : '') + (game.side?.[i] || '') }, avatar(players[i].img, 44), h('div', h('b', players[i].name), h('small', players[i].away ? '斷線了，等他一下' : (game.tag?.(view, i) || game.sideName?.[i] || ''))))));
    } else put(top);
    const act = (m) => { try { const r = session.act(m, seat); if (r?.catch) r.catch((e) => { toast(e.message); show(last); }); } catch (e) { toast(e.message); } };
    // 只有真的多了一步才播放進場動畫，點選自己的牌時不重播
    stage.classList.toggle('anim', fresh);
    game.paint({ el: stage, view, seat, players, act, raw: (m) => session.act(m, seat), ui, shared: s.shared, note: (t) => { note.textContent = t; }, redraw: () => show(last), turn });
    if (fresh) react(before, view, seat, players, s.shared);
    if (view.over) {
      const w = view.over.winners;
      note.textContent = `${!w.length ? '和局' : w.includes(seat) && !s.shared ? '你贏了！' : `${w.map((i) => players[i].name).join('、')} 獲勝`}（${view.over.reason}）`;
    }
    put(foot, session.buttons(view, s), session.emote && EMOTES.map((t, i) => h('button.small', { onclick: () => session.emote(i) }, t)));
  };
  const hello = (players) => { const l = shuffled(players.flatMap((p, i) => (p.persona ? [i] : []))); if (l.length) speak(l[0], players[l[0]], 'hi'); };
  return { show, top, stage, hello, live: (d) => game.live?.(ui, d, last.seat) };
}
/** view 裡的牌被遮住也能算出輪到誰 */
function actorView(R, v) { return R.meta.id === 'mahjong' && v.phase === 'claim' ? { ...v, over: 1 } : v; }

export function reward(id, view, seat, level = 1) {
  const win = view.over.winners.includes(seat);
  count(id, 'play'); if (win) count(id, 'win');
  const big = ({ mahjong: 6, bigtwo: 4, xiangqi: 5, chess: 5, sketch: 3, excuse: 3, bluff: 3, spy: 3, relay: 3, quiz: 2, darkchess: 4, redten: 3, sevens: 3, blackjack: 3 }[id] ?? 2);
  award(win ? big + level * (RULES[id].meta.seats === 4 ? 0 : 1) : 1, win ? '獲勝' : '參加獎');
}

export function tableGame(game) {
  const id = game.rules.meta.id, rules = RULES[id], four = rules.meta.seats === 4;
  return function mount(root) {
    let table = null;
    const stop = () => { table?.stop(); table = null; };
    function setup() {
      stop(); put(root);
      const sv = db.saves[id], pick = { mode: 'bot', level: 1, side: 0, foes: [], ...(db.stats[id]?.pref || {}) }, max = four ? 3 : 1;
      const seg = (key, items) => h('div.seg', { role: 'group' }, items.map(([v, t]) => h('button', { 'aria-pressed': String(pick[key] === v), onclick: (e) => { pick[key] = v; for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); level.hidden = side.hidden = foes.hidden = pick.mode !== 'bot'; } }, t)));
      const level = h('div', h('h3', '電腦強度'), seg('level', [[0, '讓讓我'], [1, '普通'], [2, '認真']]));
      const side = h('div', h('h3', '先後手'), seg('side', [[0, game.sideName?.[0] || '先手'], [1, game.sideName?.[1] || '後手']]));
      const who = h('div.foeslist'), foes = h('div', h('h3', four ? '今天跟誰打' : '對手'), h('p.dim', four ? '每個人打法都不一樣。選幾位都可以，不夠的隨機補。' : '陪你聊天的人。棋力看上面的強度。'), who);
      const drawFoes = () => put(who, roster().map((x) => h('button.foecard', { 'aria-pressed': String(pick.foes.includes(x.key)), onclick: () => { pick.foes = pick.foes.includes(x.key) ? pick.foes.filter((k) => k !== x.key) : [...pick.foes, x.key].slice(-max); sfx('blip'); drawFoes(); } }, avatar(x.img, 48), h('span', h('b', x.name), four && h('small.tagc', x.tag), h('small', x.desc)))));
      drawFoes();
      level.hidden = side.hidden = foes.hidden = !four && pick.mode !== 'bot';
      root.append(h('div.wrap.page.setup', h('h1', game.title), h('p.lead', game.intro),
        !four && h('div', h('h3', '跟誰玩'), seg('mode', [['bot', '跟電腦'], ['hot', '同一台裝置兩個人']])), !four && level, !four && side, foes,
        h('div.row',
          sv && h('button.primary', { onclick: () => play(sv) }, '繼續上次那場'),
          h('button', { cls: sv ? '' : 'primary', onclick: () => { update((d) => { (d.stats[id] ||= {}).pref = { ...pick }; }); play(null, pick); } }, sv ? '重新開一場' : '開始'),
          h('button', { onclick: () => openRoom(id) }, '開房間連線')), codeForm(),
        h('details', h('summary', '規則'), h('ul', game.help.map((t) => h('li', t))))));
    }
    function play(sv, pick) {
      stop(); put(root);
      const mode = sv?.mode || (four ? 'bot' : pick.mode), my = sv?.seat ?? (four || mode === 'hot' ? 0 : pick.side), hot = mode === 'hot';
      const n = rules.meta.seats;
      let players = sv?.players;
      if (!players) {
        const foes = hot ? [{ name: '對面的人', img: rivals(1)[0].img }] : pick.keep || rivals(n - 1, pick.foes);
        players = Array.from({ length: n }, (_, i) => (i === my ? { name: me().name, img: me().img } : foes[(i - my + n) % n - 1]));
      }
      for (const p of players) if (p.bot) p.persona ??= IDS.find((k) => PERSONAS[k].name === p.name); // 舊存檔沒有記個性
      const again = () => ({ mode, level: table?.state.opt?.level ?? 1, side: my, keep: Array.from({ length: n - 1 }, (_, k) => players[(my + 1 + k) % n]) });
      let done = !!sv?.done, history = [];
      const keep = (s) => update((d) => { if (s.over) delete d.saves[id]; else d.saves[id] = { mode, seat: my, players, state: clone(s) }; });
      const session = {
        act: (m, seat) => { if (!four) history.push(clone(table.state)); try { table.act(seat, m); } catch (e) { history.pop(); throw e; } },
        buttons: (v) => [
          v.over && h('button.primary', { onclick: () => play(null, again()) }, '再來一場'),
          !four && !game.noUndo && !v.over && h('button', { disabled: !history.length || (!hot && v.turn !== my), onclick: () => { table.state = history.pop(); table.changed(); } }, '悔棋'),
          !four && !v.over && h('button', { onclick: async () => { if (await confirmBox('要認輸嗎？', '留得青山在。', '認輸')) table?.resign(hot ? rules.actors(table.state)[0] : my); } }, '認輸'),
          !v.over && h('button', { onclick: async () => { if (await confirmBox('要重新開始嗎？', '這一場的進度會清掉，不算輸贏。', '重新開始')) play(null, again()); } }, '重新開始'),
          h('button', { onclick: setup }, '回到設定'),
        ],
      };
      const b = board(root, game, session);
      let was = null;
      table = new Table({
        rules, auto: (i) => !hot && i !== my, state: sv ? clone(sv.state) : undefined, opt: four ? {} : { level: hot ? 1 : pick?.level ?? 1 }, botDelay: four ? 760 : 520, style: (i) => PERSONAS[players[i].persona]?.style,
        onChange: (s) => {
          keep(s);
          const seat = hot ? rules.actors(s)[0] ?? s.turn : my;
          b.show({ view: rules.view(s, seat), seat, players, shared: hot });
          const t = rules.actors(s).includes(my);
          if (four && t && !was) sfx('turn');
          was = t;
          if (s.over && !done) { done = true; if (!hot) reward(id, s, my, s.opt?.level ?? 1); }
        },
      });
      table.start();
      if (!hot) b.hello(players);
    }
    setup();
    return stop;
  };
}
