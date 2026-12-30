import { h, put, award, sfx, avatar, copy } from '../ui.js';
import { db, me, best, count } from '../store.js';
import { clock } from '../clock.js';
import { shake, burst } from '../fx.js';
import * as M from '../solo/meeting-core.js';
export function mount(root) {
  let c = null; const el = h('div.wrap.page.lxguard'); root.append(el);
  const intro = () => put(el, h('h1', 'meeting 生存戰'), h('p.lead', `老師會問 ${M.ROUNDS} 個問題。在時間內選一個回答，活著走出會議室。`), h('ul', [h('li', h('b', '誠實：'), '信任會上升，但是很傷神，還會多一件功課。'), h('li', h('b', '唬爛：'), '又快又輕鬆，用越多次越容易被抓到。'), h('li', h('b', '轉移話題：'), '安全過關，但是不能連續用。')]), h('p', '選項不會標明是哪一種，請自己判斷。'), h('div.row', h('button.primary', { onclick: start }, '進會議室')), db.stats.meeting?.best > 0 && h('p', `最高 ${db.stats.meeting.best} 分。`));
  function start() {
    const s = M.create(), hist = []; sfx('card');
    const bars = () => h('div.pprs', [['老師的信任', s.t], ['你的理智', s.s]].map(([n, v]) => h('span', { cls: v < 25 ? 'low' : '' }, h('b', n), v, h('div.meter', h('i', { style: { width: v + '%' } })))), h('span', h('b', '下週功課'), `${s.todo} 件`), h('span', h('b', '老師的懷疑'), M.risk(s) < 0.25 ? '還好' : M.risk(s) < 0.55 ? '有點起疑' : '盯著你看'));
    const ask = () => {
      const a = M.ASKS[s.bag[s.i]], sec = M.seconds(s) * 1e3, ui = { until: Date.now() + sec, span: sec, beep: true }; c = clock(ui); let shut = false;
      const foot = h('div'), opts = [0, 1, 2].map((k) => [Math.random(), k]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
      const pick = (k) => {
        if (shut) return; shut = true; c.stop(); const r = M.answer(s, k); hist.push(k); sfx(r.bad || k < 0 ? 'bad' : k === 0 ? 'place' : 'coin'); if (r.bad) shake(el);
        [...box.children].forEach((b, i) => { b.disabled = true; if (opts[i] === k) b.classList.add(r.bad ? 'wrong' : 'right'); b.append(h('small', M.KIND[opts[i]])); });
        const d = (n, x) => x !== 0 && h('span', { cls: x > 0 ? 'up' : 'down' }, `${n} ${x > 0 ? '+' : '−'}${Math.abs(x)}`);
        put(stats, bars()); put(foot, h('p.pprmsg', { role: 'status' }, r.text, h('br'), d('信任', r.t), d('理智', r.s)), r.event && h('p.pprmsg.ev', r.event, h('br'), d('信任', r.et), d('理智', r.es)), h('div.row.center', h('button.primary', { onclick: s.end ? end : ask }, s.end ? '看結果' : '下一個問題'))); foot.querySelector('button').focus({ preventScroll: true }); foot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      const box = h('div.lxopts', opts.map((k) => h('button', { onclick: () => pick(k) }, a[k + 1][0]))), stats = h('div', bars());
      put(el, h('div.topline', h('b', `問題 ${s.i + 1}／${M.ROUNDS}`), c.el), c.meter, stats, h('p.xscene', `「${a[0]}」`), box, foot); ui.root = el; ui.onZero = () => pick(-1); c.run(); scrollTo(0, 0);
    };
    const end = () => {
      const n = M.score(s), [t, d] = M.ENDS[s.end], ok = s.end === 'ok', top = s.kinds.indexOf(Math.max(...s.kinds)), style = ['老實人', '話術大師', '話題漂移選手'][top]; count('meeting', ok ? 'win' : 'play'); best('meeting', 'best', n); award(ok ? 3 + Math.floor(n / 60) : 1, ok ? '活著走出 meeting' : '精神可嘉'); sfx(ok ? 'win' : 'bad'); if (ok) burst(1);
      put(el, h('div.xcert', avatar(me().img, 72), h('h1', t), h('p', d), h('p.lxnum', h('b', n), ' 分'), h('p.xstamp', style), h('p', `誠實 ${s.kinds[0]} 次，唬爛 ${s.kinds[1]} 次，轉移話題 ${s.kinds[2]} 次。下週要交 ${s.todo} 件功課。`)), h('div.row.center', h('button.primary', { onclick: start }, '再開一次'), h('button', { onclick: () => copy(`【meeting 生存戰】\n${me().name}：${t}（${n} 分）\n稱號：${style}，下週要交 ${s.todo} 件功課`) }, '複製給朋友'), h('button', { onclick: intro }, '回上一頁'))); scrollTo(0, 0);
    };
    ask();
  }
  intro(); return () => c?.stop();
}
