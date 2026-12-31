// 不小心破防：從遊戲回到首頁時，偶爾飄下來一張便條。一天最多四張、彼此隔八分鐘以上，不會在遊戲中出現，可以關掉。
import { h, sfx } from './ui.js';
import { db, me, update, today } from './store.js';
import { oops, KIND } from './solo/laughs.js';
import { GAMES } from './catalog.js';
import { shake } from './fx.js';
import { mark } from './medals.js';
let from = null, since = 0, timer = 0;
export function visit(page, rng = Math.random) {
  clearTimeout(timer); document.querySelector('#oops')?.remove();
  const g = GAMES.find((x) => x.id === from), mins = g ? Math.floor((Date.now() - since) / 6e4) : 0;
  from = page; since = Date.now();
  const f = db.fun, n = f.oopsDay === today() ? f.oopsN : 0;
  if (page || !g || !f.oops || n >= 4 || Date.now() - f.oopsAt < 8 * 6e4 || (mins < 10 && rng() > 0.6)) return;
  const d = new Date(), text = oops({ mins, game: g.name, hour: d.getHours(), min: d.getMinutes(), dow: d.getDay(), date: d.getDate(), month: d.getMonth() + 1, role: me().role, credits: db.credits, plays: Object.values(db.stats).reduce((k, s) => k + (s.play || s.win || 0), 0) }, rng);
  timer = setTimeout(() => {
    update((x) => { Object.assign(x.fun, { oopsDay: today(), oopsN: n + 1, oopsAt: Date.now() }); });
    sfx('card');
    const bye = () => el.remove(), el = h('div', { id: 'oops', role: 'status' }, h('p', text), h('div.row', h('button.small', { onclick: bye }, KIND.includes(text) ? '收到' : '我沒事'), h('button.small', { onclick: () => { sfx('hit'); shake(el); setTimeout(bye, 500); } }, '破防了'), h('button.lxquiet', { onclick: () => { update((x) => { x.fun.oops = false; }); mark('quiet'); el.replaceChildren(h('p', '好，不戳你了。想念的話，學生證頁面可以打開。')); setTimeout(bye, 3500); } }, '別再戳我')));
    document.body.append(el);
  }, 1200);
}
// 切到別的分頁時，分頁標題會說話
const AWAY = ['要回去工作了嗎？', '魚會想你的', '去忙吧，加油', '你走了，存檔還在'];
let title = '';
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (db.fun.oops) { title = document.title; document.title = AWAY[Math.floor(Math.random() * AWAY.length)]; } } else if (title) { document.title = title; title = ''; } });
