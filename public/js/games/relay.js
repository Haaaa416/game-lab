import * as rules from '../rules/relay.js';
import { easel } from './sketch.js';
import { h, put, avatar, award, sfx } from '../ui.js';
import { count } from '../store.js';
import { clock } from '../clock.js';
import { frame, writer, nameOf, lobby, counter, askQuit } from '../party.js';
const { MAX, POINTS, TIME, kind, idea } = rules;
/** 只看不畫的圖 */
const picture = (ink) => { const p = easel(); p.set(ink); return h('div.paper', p.cv, !ink.length && h('div.cover', h('p', '（一片空白，很有想像空間）'))); };
const pageOf = (e, who, extra) => h('article', h('div.xwho', who, extra), e.ink ? picture(e.ink) : h('p', e.text));
export const game = {
  rules, title: '傳話畫畫', noBots: true,
  paint(c) {
    const { view: v, seat, players, act, ui, note } = c, nm = nameOf(players, seat), make = v.phase === 'make';
    const head = make ? `第 ${v.no + 1}／${v.steps} 步` : v.phase === 'show' ? `第 ${v.b + 1}／${v.n} 本` : '';
    const scene = !make ? '' : v.no === 0 ? '寫一句話，下一個人要把它畫出來' : v.kind === 'draw' ? `畫出來：${v.prompt}` : '這張圖在畫什麼？';
    const fresh = frame(c, { key: make ? `m${v.no}` : v.phase + v.b, head, scene, beep: make, small: (i) => (make ? (v.done.includes(i) ? '好了' : '趕工中') : '') });
    note(make && v.sent ? '交出去了，等其他人。時間到之前還可以改。' : '');
    if (make) {
      if (fresh || !ui.go) {
        ui.pad = ui.pen = null; ui.no = v.no; ui.onZero = null;
        if (v.kind === 'draw') {
          ui.pad = easel(null, POINTS); ui.pad.allow(true);
          ui.go = h('button.primary', { onclick: () => act({ step: v.no, ink: ui.pad.ink }) }, '畫好了');
          put(ui.body, h('div.sketch.alone', h('div.easel', h('div.paper', ui.pad.cv), ui.pad.tools)), h('div.row.center', ui.go));
          // 時間到自動交，伺服器會多等三秒
          let once = false; ui.onZero = () => { if (!once && ui.pad && ui.no === v.no) { once = true; act({ step: v.no, ink: ui.pad.ink }); } };
        } else {
          ui.pen = writer({ max: MAX, hint: v.no ? '你看到什麼？' : '例如：外星人在夜市排隊', value: v.text, send: (t) => act({ step: v.no, text: t }) }); ui.go = ui.pen.btn;
          put(ui.body, v.ink && h('div.sketch.alone', picture(v.ink)), v.ideas && h('div.row', h('span.dim', '或選一個：'), v.ideas.map((t) => h('button.small', { onclick: () => { ui.pen.box.value = t; ui.pen.count(); sfx('tap'); } }, t))), ui.pen.el); ui.pen.focus();
          let once = false; ui.onZero = () => { const t = ui.pen?.box.value.trim(); if (!once && t && ui.no === v.no) { once = true; act({ step: v.no, text: t }); } };
        }
      }
      ui.go.textContent = v.sent ? '更新' : v.kind === 'draw' ? '畫好了' : '交出去';
    } else if (v.phase === 'show') {
      ui.go = ui.pad = ui.pen = null; ui.onZero = null;
      const like = (e, k) => h('button.small', { disabled: e.seat === seat, 'aria-pressed': String(e.likes.includes(seat)), onclick: () => act({ like: [v.b, k] }) }, `好笑 ${e.likes.length}`);
      const more = v.page + 1 < v.pages, grow = ui.shown !== v.page;
      // 圖不用每次重畫：同一本只加新的一頁，讚數另外更新
      if (fresh || !ui.album) { ui.album = h('div.xlist'); ui.likes = []; put(ui.body, h('h2.xtitle', `${nm(v.book[0].seat)}的那一本`), ui.album, ui.flip = h('div.row.center')); }
      v.book.forEach((e, k) => { if (!ui.likes[k]) { ui.likes[k] = h('span'); ui.album.append(pageOf(e, [avatar(players[e.seat]?.img, 32), h('b', nm(e.seat)), h('small', k === 0 ? '出題' : e.ink ? '畫' : '猜')], ui.likes[k])); } put(ui.likes[k], like(e, k)); });
      put(ui.flip, h('button.primary', { onclick: () => act({ flip: v.page }) }, !more ? '看結果' : v.book.length < v.steps ? '翻下一頁' : '下一本')); note('誰按翻頁都可以，看完一起翻。');
      if (grow) { ui.shown = v.page; if (v.book.length > 1) ui.album.lastChild.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    } else { ui.album = null; put(ui.body, v.book.length ? [h('h2.xtitle', '最多人笑的一本'), h('div.xlist', v.book.map((e, k) => pageOf(e, [avatar(players[e.seat]?.img, 32), h('b', nm(e.seat)), h('small', k === 0 ? '出題' : e.ink ? '畫' : '猜')])))] : h('p', '大家都先離開了。')); }
  },
};
export function mount(root) {
  let stop = () => {}; const page = (...k) => { stop(); stop = () => {}; put(root, h('div.wrap.page.setup', ...k)); scrollTo(0, 0); }, num = counter(4, 3, 10);
  const home = () => { stop(); stop = () => {}; put(root, lobby('relay', '傳話畫畫', '你寫一句話，下一個人畫，再下一個人猜，再下一個人照著猜的畫。看最後變成什麼。', '3 到 8 人，每個人同時進行，最後一起翻開來看。人越多歪得越遠。', [['圍著同一台裝置', '一句話傳到底，傳完一起看。不用伺服器。', num.el, h('button', { onclick: () => party(num.n) }, '開始')]], ['第一步每個人寫一句話，或選一個現成的。', '之後輪流：有人畫、有人猜。只看得到上一個人的東西。', `畫 ${TIME.draw / 1e3} 秒，猜 ${TIME.guess / 1e3} 秒，時間到會自動交出去。`, '翻開的時候可以按「好笑」，一個讚 10 分。'])); };
  function party(n) {
    const book = [], nm = (i) => `${i + 1} 號`, quit = () => h('button', { onclick: () => askQuit(home) }, '離開');
    const turn = (i) => { if (i >= n) return show(); page(h('h1', `把裝置交給 ${nm(i)}`), h('p.lead', i === 0 ? '你負責出題。' : kind(i) === 'draw' ? '你負責畫。' : '你負責猜。'), h('div.row', h('button.primary', { onclick: () => (kind(i) === 'draw' ? draw(i) : write(i)) }, `我是 ${nm(i)}`), quit())); };
    const keep = (i, e) => { book.push(e); sfx('card'); turn(i + 1); };
    const write = (i) => { const pen = writer({ max: MAX, hint: i ? '你看到什麼？' : '寫一句話，下一個人要畫', label: '寫好了，藏起來', send: (t) => keep(i, { text: t }) }); page(h('h1', i ? '這張圖在畫什麼？' : '出一個題目'), i > 0 && h('div.sketch.alone', picture(book.at(-1).ink)), !i && h('div.row', [0, 1, 2].map(() => { const t = idea(Math.random); return h('button.small', { onclick: () => { pen.box.value = t; pen.count(); } }, t); })), pen.el); };
    const draw = (i) => { const pad = easel(), ui = { until: Date.now() + TIME.draw, span: TIME.draw, beep: true }, c = clock(ui); let once = false; const ok = () => { if (once) return; once = true; keep(i, { ink: pad.ink }); }; page(h('div.topline', h('h2', `畫出來：${book.at(-1).text}`), c.el), c.meter, h('div.sketch.alone', h('div.easel', h('div.paper', pad.cv), pad.tools)), h('div.row.center', h('button.primary', { onclick: ok }, '畫好了，藏起來'))); ui.root = root.firstChild; ui.onZero = ok; pad.allow(true); c.run(); stop = c.stop; };
    const show = () => { let k = 1; const list = h('div.xlist'), btn = h('button.primary', { onclick: () => { if (k < book.length) { add(); } else { count('relay', 'play'); award(3, '傳到最後了'); home(); } } }), add = () => { const e = book[k]; list.append(pageOf(e, [h('b', nm(k)), h('small', e.ink ? '畫' : '猜')])); k++; sfx('card'); btn.textContent = k < book.length ? '翻下一頁' : '笑完了'; list.lastChild.scrollIntoView({ block: 'center', behavior: 'smooth' }); }; btn.textContent = '翻下一頁'; list.append(pageOf(book[0], [h('b', nm(0)), h('small', '出題')])); page(h('h1', '一起翻開'), list, h('div.row.center', btn)); };
    turn(0);
  }
  home(); return () => stop();
}
