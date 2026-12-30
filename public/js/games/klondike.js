import { h, put, award, sfx } from '../ui.js';
import { burst } from '../fx.js';
import { db, update, count } from '../store.js';
import * as K from '../solo/klondike-core.js';
import { card, SUIT, RANK } from '../cards.js';
export function mount(root) {
  let g = db.saves.klondike?.g || null, undo = [], sel = null, timer = null, tip = null, plan = null;
  const el = h('div.wrap.game.g-klon'); root.append(el);
  const keep = () => update((d) => { if (!g || K.won(g)) delete d.saves.klondike; else d.saves.klondike = { g }; });
  const start = (n) => { g = K.create(n); undo = []; sel = null; tip = null; keep(); draw(); };
  const sig = (s) => JSON.stringify([s.stock, s.waste, s.home, s.cols]);
  const name = (c) => `${SUIT[c & 3]}${RANK[c >> 2]}`;
  /** 找一步有用的，標出要拿哪張、放哪裡 */
  function help() {
    sel = null; count('klondike', 'hint');
    // 上次的路還走在上面就接著走，不重算
    const here = plan?.keys.indexOf(sig(g)) ?? -1; let t = here >= 0 ? { ...plan, path: plan.path.slice(here) } : K.hint(g);
    if (t?.path && here < 0) { const s = JSON.parse(JSON.stringify(g)); plan = { ...t, keys: t.path.map((m) => { const k = sig(s); if (m === 'deal') K.deal(s); else K.move(s, ...m); return k; }) }; }
    if (!t) tip = { text: '這局有點複雜，一時看不出來。先翻牌堆看看。', from: 's' };
    else if (t.dead) tip = { text: '確定沒有路了。可以按復原退幾步，或開新的一局。' };
    else {
      const k = t.path.findIndex((m) => m !== 'deal'), deals = k < 0 ? t.path.length : k, left = t.path.length - Math.max(1, deals), goal = t.why === 'open' ? '翻開一張蓋著的牌' : '多收一張牌', after = left > 0 ? `，再 ${left} 步就能${goal}` : `，可以${goal}`;
      if (t.path[0] === 'deal') tip = { text: `翻牌堆${deals > 1 ? ` ${deals} 次` : ''}${after}。`, from: 's', deals };
      else { const [a, n, b] = t.path[0], cs = K.take(g, a, n), under = b[0] === 'c' ? g.cols[+b[1]].up.at(-1) : null; tip = { from: a, n, to: b, text: `把 ${name(cs[0])}${n > 1 ? ` 開始的 ${n} 張` : ''} 移到${b[0] === 'h' ? '右上的收牌區' : under === undefined ? '空的那一列' : ` ${name(under)} 上面`}${after}。` }; }
    }
    sfx(t?.dead ? 'bad' : 'blip'); draw();
  }
  const doing = (f) => { const old = JSON.stringify(g); if (f() === false) return false; undo.push(old); if (undo.length > 300) undo.shift(); sel = null; tip = null; sfx('place'); after(); return true; };
  function after() { if (K.won(g)) { count('klondike', 'win'); award(6, '接龍完成'); sfx('jackpot'); burst(1.4); } keep(); draw(); }
  /** 第一次點選起來，再點目的地搬過去；同一張再點一次就自動找位置 */
  function tap(at, n) {
    if (sel) {
      if (sel.at === at && sel.n === n) { const to = K.auto(g, at, n); if (!to) { sel = null; return draw(); } return doing(() => K.move(g, at, n, to)); }
      const { at: a, n: k } = sel;
      if (at !== 'w' && doing(() => K.move(g, a, k, at))) return;
      sel = null;
    }
    if (n && K.take(g, at, n).length) { sel = { at, n }; sfx('tap'); }
    draw();
  }
  const on = (at, n) => (sel?.at === at && sel.n >= n ? 'up' : '') + (tip?.from === at && tip.n >= n ? ' tipa' : '') + (tip?.to === at && n <= 1 ? ' tipb' : '');
  const slot = (at, txt) => h('button.card.slot0', { cls: on(at, 0), 'aria-label': txt || '空位', onclick: () => tap(at, 0) }, txt || '');
  function draw() {
    if (!g) return put(el, h('div.page', h('h1', '接龍'), h('p.lead', '經典的那一款。把四個花色從 A 收到 K。'), h('div.row', h('button.primary', { onclick: () => start(1) }, '一次翻一張'), h('button', { onclick: () => start(3) }, '一次翻三張（難）'))));
    const w = g.waste.at(-1);
    put(el, h('p.note', { role: 'status' }, K.won(g) ? `收完了！共 ${g.moves} 步` : `${g.moves} 步　已收 ${g.home.reduce((a, b) => a + b)}／52`), tip && h('p.ktip', { role: 'status' }, tip.text),
      h('div.felt', h('div.ktop', h('button.card', { cls: (g.stock.length ? 'down' : 'slot0') + (tip?.from === 's' ? ' tipa' : ''), 'aria-label': `牌堆剩 ${g.stock.length} 張`, onclick: () => { const go = tip?.deals > 1; if (doing(() => K.deal(g)) && go) help(); } }, g.stock.length ? '' : '重翻'), w === undefined ? h('span.card.slot0') : card(w, { cls: on('w', 1), onclick: () => tap('w', 1) }), h('span'),
        g.home.map((n, u) => (n ? card((n - 1) * 4 + u, { cls: on('h' + u, 1), onclick: () => tap('h' + u, 1) }) : slot('h' + u, SUIT[u])))),
      h('div.kcols', g.cols.map((c, i) => h('div', c.down.map(() => card(-1)), c.up.length ? c.up.map((x, k) => card(x, { cls: on('c' + i, c.up.length - k), onclick: () => tap('c' + i, c.up.length - k) })) : slot('c' + i, ''))))),
      h('div.row.center', h('button', { disabled: !undo.length || K.won(g), onclick: () => { g = JSON.parse(undo.pop()); sel = tip = null; keep(); draw(); } }, '復原'), h('button', { disabled: K.won(g) || !!timer, onclick: help }, '提示'), K.canFinish(g) && !timer && h('button.primary', { onclick: () => { timer = setInterval(() => { if (!K.finishStep(g)) { clearInterval(timer); timer = null; after(); } else { sfx('tap'); draw(); } }, 70); draw(); } }, '自動收完'), h('button', { cls: K.won(g) ? 'primary' : '', onclick: () => { g = null; tip = null; keep(); draw(); } }, '新的一局')),
      h('p.dim.center', '點一下選牌，再點目的地。同一張點兩次會自動找位置。卡住時按提示：橘框是要拿的牌，綠框是要放的地方。'));
  }
  draw();
  return () => { clearInterval(timer); };
}
