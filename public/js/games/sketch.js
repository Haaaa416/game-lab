// 你畫我猜。連線是主菜（paint / live 給 pages/online.js 用），另外有同一台裝置輪流與一個人玩的版本。
import * as rules from '../rules/sketch.js';
import { LIST } from '../rules/words.js';
import { h, put, avatar, award, toast, sfx, confirmBox } from '../ui.js';
import { db, best, count, update } from '../store.js';
import { online, post, player } from '../net.js';
import { clock } from '../clock.js';
import { mark } from '../medals.js';
import { halfRows, color } from '../sprites.js';
const { COLORS, WIDTHS, SIZE, MAX_POINTS, apply } = rules, [W, H] = SIZE;
const CNAME = ['黑', '橡皮擦', '紅', '橘', '黃', '綠', '藍', '紫', '咖啡', '粉紅'];

/** 畫布加工具列。onOps 會每 0.12 秒收到一批筆畫（連線時送出去） */
export function easel(onOps, max = MAX_POINTS) {
  const cv = h('canvas.ink', { width: W, height: H, 'aria-label': '畫布' }), g = cv.getContext('2d');
  let ink = [], can = false, cur = null, pend = [], timer = 0, dirty = false, c = 0, w = 0;
  const stroke = (s) => {
    const p = s.p; g.strokeStyle = g.fillStyle = COLORS[s.c]; g.lineWidth = WIDTHS[s.w]; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    if (p.length < 4) { g.arc(p[0], p[1], WIDTHS[s.w] / 2, 0, 7); return g.fill(); }
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    g.lineTo(p.at(-2), p.at(-1)); g.stroke();
  };
  const render = () => { dirty = false; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); ink.forEach(stroke); };
  const later = () => { if (!dirty) { dirty = true; requestAnimationFrame(render); } };
  const flush = () => { clearTimeout(timer); timer = 0; const o = pend; pend = []; if (cur) cur.sent = true; if (o.length) onOps?.(o); };
  const soon = () => { timer ||= setTimeout(flush, 120); };
  const push = (o) => { pend.push(o); soon(); };
  const at = (e) => { const r = cv.getBoundingClientRect(), k = (v, m) => Math.max(0, Math.min(m, Math.round(v * m))); return [k((e.clientX - r.left) / r.width, W), k((e.clientY - r.top) / r.height, H)]; };
  const full = () => ink.reduce((n, s) => n + s.p.length, 0) > max - 40;
  cv.onpointerdown = (e) => {
    if (!can || e.button) return;
    e.preventDefault(); document.activeElement?.blur?.();
    if (full()) return toast('畫布滿了，復原或清空一些再畫');
    cv.setPointerCapture(e.pointerId);
    const p = at(e); cur = { id: e.pointerId, op: { c, w, p: [...p] }, last: p, sent: false }; ink.push({ c, w, p: [...p] }); push(cur.op); later();
  };
  cv.onpointermove = (e) => {
    if (!cur || e.pointerId !== cur.id || full()) return;
    for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const p = at(x);
      if (Math.hypot(p[0] - cur.last[0], p[1] - cur.last[1]) < 5) continue;
      cur.last = p; ink.at(-1).p.push(...p);
      if (cur.sent || cur.op.p.length > 700) { cur.op = { k: 1, p: [] }; cur.sent = false; pend.push(cur.op); }
      cur.op.p.push(...p); soon();
    }
    later();
  };
  cv.onpointerup = cv.onpointercancel = (e) => { if (cur && e.pointerId === cur.id) { cur = null; flush(); } };
  const swatch = COLORS.map((x, i) => h('button.sw', { cls: i === 1 ? 'eraser' : '', title: CNAME[i], 'aria-label': CNAME[i], style: { '--c': x }, onclick: () => { c = i; if (i === 1) w = 2; else if (w === 2) w = 0; mark(); } }));
  const nib = WIDTHS.map((x, i) => h('button.nib', { 'aria-label': ['細筆', '中筆', '粗筆'][i], onclick: () => { w = i; mark(); } }, h('i', { style: { width: `${6 + i * 6}px`, height: `${6 + i * 6}px` } })));
  const edit = (o) => { if (!can || !ink.length) return; cur = null; apply(ink, o); push(o); later(); sfx('tap'); };
  const mark = () => { swatch.forEach((b, i) => b.setAttribute('aria-pressed', String(i === c))); nib.forEach((b, i) => b.setAttribute('aria-pressed', String(i === w))); };
  const tools = h('div.palette', h('div.row', swatch), h('div.row', nib, h('button.small', { onclick: () => edit({ u: 1 }) }, '復原'), h('button.small', { onclick: () => edit({ x: 1 }) }, '清空')));
  mark(); render(); tools.hidden = true;
  return {
    cv, tools, get ink() { return ink; },
    set(l) { ink = l.map((s) => ({ ...s, p: [...s.p] })); cur = null; pend = []; later(); },
    op(o) { apply(ink, o); later(); },
    allow(v) { if (can === v) return; can = v; if (!v) { cur = null; pend = []; } cv.classList.toggle('pen', v); tools.hidden = !v; },
  };
}
const wordBoxes = (mask) => h('span.mask', mask.map((c) => h('i', c || ' ')));

/** 把筆畫依序送出：前一批到了才送下一批，順序才不會亂 */
function mailer(send) {
  let q = [], busy = false;
  return async (ops) => {
    q.push(...ops);
    if (busy) return;
    busy = true;
    while (q.length) { const b = q.splice(0, 30); for (let i = 0; i < 3; i++) try { await send({ ink: b }); break; } catch (e) { if (e.message !== '連不上伺服器') { q = []; break; } await new Promise((r) => setTimeout(r, 600)); } }
    busy = false;
  };
}

export const game = {
  rules, title: '你畫我猜', noBots: true,
  build(ui) {
    ui.pad = easel((o) => ui.mail(o));
    ui.word = h('div.word'); ui.over = h('div.cover'); ui.list = h('ul.rank'); ui.log = h('div.guesses', { role: 'log', 'aria-label': '大家的猜測' });
    ui.input = h('input', { maxLength: 20, placeholder: '猜猜看，按 Enter 送出', autocomplete: 'off', enterKeyHint: 'send', 'aria-label': '你的答案' });
    ui.form = h('form.guess', { onsubmit: (e) => { e.preventDefault(); const t = ui.input.value.trim(); if (!t) return; ui.input.value = ''; ui.say(t); } }, ui.input, h('button.primary', { type: 'submit' }, '猜'));
    ui.skip = h('button.small', { onclick: () => ui.act({ skip: 1 }) }, '放棄這題');
    ui.root = h('div.sketch'); ui.clock = clock(ui);
    ui.root.append(h('div.easel', h('div.topline', ui.word, ui.clock.el), ui.clock.meter, h('div.paper', ui.pad.cv, ui.over), ui.pad.tools, ui.form), h('div.side', ui.list, ui.log, ui.skip));
  },
  paint({ el, view: v, seat, players, act, raw, ui, note }) {
    if (!ui.root) this.build(ui);
    if (!el.contains(ui.root)) el.replaceChildren(ui.root);
    ui.act = act; ui.players = players; ui.mail ||= mailer((m) => ui.raw(m)); ui.raw = raw;
    ui.say = (t) => act({ say: t });
    const draw = v.drawer === seat, who = players[v.drawer]?.name || '', got = v.got.includes(seat);
    if (ui.v !== v) {
      // 畫的人以自己手上的為準，其他人以伺服器的為準
      if (!(draw && ui.no === v.no && v.phase === 'draw' && ui.seen)) ui.pad.set(v.ink);
      ui.seen = v.phase === 'draw';
      ui.until = Date.now() + v.left; ui.span = v.span; ui.beep = v.phase === 'draw';
      if (ui.no !== v.no || !ui.log.childElementCount || v.log.length !== ui.said) { put(ui.log, v.log.map((e) => this.line(ui, e))); ui.said = v.log.length; ui.log.scrollTop = 1e6; }
      ui.no = v.no; ui.v = v;
    }
    ui.pad.allow(draw && v.phase === 'draw');
    ui.form.hidden = draw || got || v.phase !== 'draw'; ui.skip.hidden = !(draw && v.phase === 'draw');
    ui.clock.el.hidden = ui.clock.meter.hidden = !!v.over;
    if (!v.over) ui.clock.run();
    const round = h('small', `第 ${Math.min(v.no + 1, rules.total(v))}／${rules.total(v)} 張`);
    if (v.phase === 'draw') put(ui.word, round, draw || got ? h('b', v.word) : wordBoxes(v.mask), h('small', draw || got ? v.cat : `${v.cat}　${v.mask.length} 個字`)); else put(ui.word, round, v.phase === 'reveal' && h('b', v.word));
    put(ui.list, v.scores.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]).map(([n, i]) => h('li', { cls: (i === v.drawer && !v.over ? 'on ' : '') + (v.got.includes(i) ? 'got ' : '') + (v.gone[i] ? 'gone' : '') }, avatar(players[i]?.img, 32), h('span', h('b', i === seat ? '你' : players[i]?.name || '離開了'), h('small', v.gone[i] ? '離開了' : players[i]?.away ? '斷線中' : i === v.drawer && !v.over ? '在畫' : v.got.includes(i) ? '猜中了' : '')), h('b.pts', n), v.phase === 'reveal' && v.gain[i] > 0 && h('em', `+${v.gain[i]}`))));
    ui.over.hidden = v.phase === 'draw'; ui.over.classList.toggle('strip', v.phase === 'reveal'); // 公布答案時留著圖給大家看
    if (v.phase === 'pick') put(ui.over, draw ? [h('h3', '輪到你畫，選一題'), h('div.picks', v.choices.map((c) => h('button.big', { onclick: () => act({ pick: c.i }) }, c.word, h('small', c.cat))))] : [avatar(players[v.drawer]?.img, 72), h('h3', `${who} 正在選題目`)]);
    if (v.phase === 'reveal') put(ui.over, h('p.answer', '答案是', h('b', v.word)), h('p', v.got.length ? `${v.got.length} 個人猜中` : '這次沒有人猜中'));
    if (v.over) { const top = v.scores.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]).slice(0, 3); put(ui.over, h('h3', '最後排名'), h('ol.podium', top.map(([n, i]) => h('li', avatar(players[i]?.img, 56), h('b', players[i]?.name || '離開了'), h('span', `${n} 分`))))); }
    note(v.phase === 'draw' ? (draw ? '畫出來，不要寫字。' : got ? '猜中了！先別說出去。' : `${who} 正在畫，打字猜。`) : '');
  },
  line(ui, e) { const p = ui.players[e.seat]; return h('p', { cls: e.ok ? 'ok' : e.near ? 'near' : '' }, h('b', p?.name || '？'), e.ok ? '猜中了！' : e.text, e.near && h('em', '很接近')); },
  /** 伺服器送來的小事：別人的筆畫、猜錯的字 */
  live(ui, d, seat) {
    if (!ui.v) return;
    if (d.ink && ui.v.drawer !== seat) d.ink.forEach((o) => ui.pad.op(o));
    if (d.say) { ui.log.append(this.line(ui, d.say)); ui.said = (ui.said || 0) + 1; while (ui.log.childElementCount > 40) ui.log.firstChild.remove(); ui.log.scrollTop = 1e6; sfx(d.say.near ? 'blip' : 'tap'); }
  },
};

// ---- 單機頁面 ----
const mix = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
// 電腦畫你猜：用站內的像素圖，一格一格點出來
const ART = { cat: '貓', frog: '青蛙', bear: '熊', ghost: '幽靈', robot: '機器人', granny: '阿嬤', onigiri: '飯糰', duck: '小鴨', mosquito: '蚊子', tofu: '臭豆腐', receipt: '發票', boba: '珍珠奶茶', claw: '夾娃娃機', sausage: '香腸', speaker: '喇叭', scooter: '機車', umbrella: '雨傘', typhoon: '颱風', egg: '荷包蛋', broccoli: '花椰菜', shrimp: '蝦子', dango: '丸子', cactus: '仙人掌', fishy: '魚' };
const QUIZ = 8, SHOW = 12e3;
export function mount(root) {
  let halt = () => {};
  const page = (...k) => { halt(); halt = () => {}; put(root, ...k); };
  function home() {
    const go = async () => {
      if (!await online()) { location.hash = 'online'; return; }
      try { const r = await post('rooms', { game: 'sketch', player: player() }); update((d) => { d.room = { code: r.code, token: r.token }; }); mark('host'); location.hash = 'room-' + r.code; } catch (e) { toast(e.message); }
    };
    let n = 3; const num = h('b.num', '3 人'), set = (d) => { n = Math.max(2, Math.min(8, n + d)); num.textContent = `${n} 人`; };
    page(h('div.wrap.page.setup', h('h1', '你畫我猜'), h('p.lead', '一個人畫，其他人猜。畫得不像才好玩。'),
      h('div.ways',
        h('section', h('h3', '跟朋友連線'), h('p', '2 到 8 人，各用各的手機或電腦。一邊畫一邊猜，越快猜中分數越高。'), h('div.row', h('button.primary', { onclick: go }, '開一個房間'), h('a.btn', { href: '#online' }, '我有房號'))),
        h('section', h('h3', '圍著同一台裝置'), h('p', '輪流拿手機畫，其他人用喊的。'), h('div.row', h('button.small', { onclick: () => set(-1), 'aria-label': '少一人' }, '－'), num, h('button.small', { onclick: () => set(1), 'aria-label': '多一人' }, '＋'), h('button', { onclick: () => party(n) }, '開始'))),
        h('section', h('h3', '一個人'), h('p', `電腦一點一點畫，看你多早認得出來，猜錯會扣分。一輪 ${QUIZ} 題。${db.stats.sketch?.best ? `最高 ${db.stats.sketch.best} 分。` : ''}`), h('div.row', h('button', { onclick: solo }, '電腦畫我猜')))),
      h('details', h('summary', '規則'), h('ul', ['輪到你時從三個題目挑一個，有 80 秒可以畫。', '猜的人直接打字，答案前後多打「是」「嗎」也算對。猜中的人可以看到答案，但不能再發言。', '時間過半和快結束時，會各翻開一個字。', '猜中得 40 到 100 分，畫的人依照猜中的人數和速度得分。全部猜中就提早結束。', '請用畫的，寫字就沒意思了。'].map((t) => h('li', t))))));
  }
  function party(n) {
    const score = Array(n).fill(0), turns = n <= 4 ? n * 2 : n, name = (i) => `${i + 1} 號`, used = new Set(); let no = -1;
    const quit = h('button', { onclick: async () => { if (await confirmBox('不玩了嗎？', '這一輪的分數會清掉。', '離開')) home(); } }, '離開');
    const board = () => h('div.partyscore', score.map((x, i) => h('span', { cls: i === no % n ? 'on' : '' }, name(i), h('b', x))));
    const next = () => {
      if (++no >= turns) { count('sketch', 'play'); award(3, '大家都畫過了'); const m = Math.max(...score); sfx('win'); return page(h('div.wrap.page.setup', h('h1', '畫完了'), h('p.lead', m ? `${score.flatMap((x, i) => (x === m ? [name(i)] : [])).join('、')} 最高分！` : '沒有人猜中任何一張，這也是一種成就。'), board(), h('div.row', h('button.primary', { onclick: () => party(n) }, '再來一輪'), h('button', { onclick: home }, '回上一頁')))); }
      const who = no % n, pool = mix(LIST.filter((x) => !used.has(x.word))).slice(0, 3);
      page(h('div.wrap.page.setup', board(), h('h1', `把手機交給 ${name(who)}`), h('p.lead', `第 ${no + 1}／${turns} 張。只有 ${name(who)} 可以看題目，其他人轉過去。`), h('div.row', h('button.primary', { onclick: (e) => { const b = e.currentTarget.parentElement; put(b, pool.map((w) => h('button.big', { onclick: () => { used.add(w.word); draw(who, w); } }, w.word, h('small', w.cat)))); } }, `我是 ${name(who)}，看題目`), quit)));
    };
    const draw = (who, w) => {
      const ui = { until: Date.now() + 80e3, span: 80e3, beep: true }, pad = easel(), c = clock(ui), done = (i) => { c.stop(); ui.onZero = null; pad.allow(false); if (i >= 0) { score[i] += 2; score[who]++; sfx('win'); } else sfx('bad'); put(foot, h('p.answer', '答案是', h('b', w.word)), h('p', i >= 0 ? `${name(i)} +2，${name(who)} +1` : '沒有人猜中'), h('button.primary', { onclick: next }, '下一位')); peek.hidden = true; };
      const peek = h('button.small.peek', '按住看題目'), show = (v) => (e) => { e.preventDefault(); peek.textContent = v ? w.word : '按住看題目'; };
      peek.onpointerdown = show(true); peek.onpointerup = peek.onpointerleave = peek.onpointercancel = show(false); peek.oncontextmenu = (e) => e.preventDefault();
      const foot = h('div.partyfoot', h('p', h('b', '誰猜中了？')), h('div.row.center', Array.from({ length: n }, (_, i) => i !== who && h('button', { onclick: () => done(i) }, name(i))), h('button', { onclick: () => done(-1) }, '沒有人')));
      ui.root = h('div.sketch.alone', h('div.easel', h('div.topline', h('div.word', h('small', `${name(who)} 在畫`), h('small', `${w.cat}　${[...w.word].length} 個字`), peek), c.el), c.meter, h('div.paper', pad.cv), pad.tools, foot));
      page(h('div.wrap.game', ui.root)); pad.allow(true); ui.onZero = () => done(-1); c.run(); halt = c.stop;
    };
    next();
  }
  function solo() {
    const qs = mix(Object.keys(ART)).slice(0, QUIZ); let no = 0, total = 0, hits = 0;
    const ask = () => {
      const id = qs[no], rows = halfRows(id), order = mix(rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === '.' ? [] : [[x, y, c]])))), cv = h('canvas.ink', { width: 480, height: 480, 'aria-label': '電腦正在畫的圖' }), g = cv.getContext('2d');
      const opts = mix([id, ...mix(Object.keys(ART).filter((k) => k !== id)).slice(0, 3)]), t0 = Date.now(); let drawn = 0, shut = false;
      g.fillStyle = '#fff'; g.fillRect(0, 0, 480, 480);
      const ui = { until: t0 + SHOW, span: SHOW }, c = clock(ui), foot = h('div.partyfoot');
      const dots = (k) => { for (; drawn < k; drawn++) { const [x, y, p] = order[drawn]; g.fillStyle = color(p); g.fillRect(x * 40, y * 40, 40, 40); } };
      const timer = setInterval(() => dots(Math.min(order.length, Math.floor(((Date.now() - t0) / SHOW) ** 1.4 * order.length))), 80);
      const pick = (k) => {
        if (shut) return; shut = true; clearInterval(timer); c.stop();
        const ok = k === id, pts = ok ? 20 + Math.round(80 * Math.max(0, ui.until - Date.now()) / SHOW) : k ? -20 : 0; total = Math.max(0, total + pts); hits += ok; dots(order.length); sfx(ok ? 'coin' : 'bad'); no++;
        for (const [b, o] of btn) { b.disabled = true; if (o === id) b.classList.add('right'); else if (o === k) b.classList.add('wrong'); }
        foot.append(h('p', ok ? `答對了，+${pts}` : `${k ? '猜錯，−20。' : '時間到。'}是「${ART[id]}」`), h('button.primary', { onclick: no < QUIZ ? ask : fin }, no < QUIZ ? '下一題' : '看結果')); foot.lastChild.focus();
      };
      const btn = opts.map((o) => [h('button.big', { onclick: () => pick(o) }, ART[o]), o]);
      foot.append(h('div.opts', btn.map((b) => b[0])));
      ui.root = h('div.sketch.alone', h('div.easel.square', h('div.topline', h('div.word', h('small', `第 ${no + 1}／${QUIZ} 題`), h('b', `${total} 分`)), c.el), c.meter, h('div.paper', cv), foot));
      page(h('div.wrap.game', ui.root)); ui.onZero = () => pick(null); c.run(); halt = () => { clearInterval(timer); c.stop(); };
    };
    const fin = () => { count('sketch', 'play'); best('sketch', 'best', total); award(Math.floor(total / 130), '眼力不錯'); sfx('win'); page(h('div.wrap.page.setup', h('h1', `${total} 分`), h('p.lead', `${QUIZ} 題認出 ${hits} 題。最高紀錄 ${db.stats.sketch?.best || 0} 分。`), h('div.row', h('button.primary', { onclick: solo }, '再來一輪'), h('button', { onclick: home }, '回上一頁')))); };
    ask();
  }
  home();
  return () => halt();
}
