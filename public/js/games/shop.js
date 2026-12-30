import { h, put, award, sfx, toast, restart } from '../ui.js';
import { db, update, me, best, count } from '../store.js';
import { burst } from '../fx.js';
import * as S from '../solo/shop-core.js';
const money = (n) => `${n < 0 ? '−' : ''}${Math.abs(n)} 元`;
const NEW = { price: 50, prep: 50, promo: 'none', menu: 'boba' };
export function mount(root) {
  let s = db.saves.shop || null, p = { ...NEW }, note = null;
  const el = h('div.wrap.page.g-shop'); root.append(el);
  const keep = () => update((d) => { if (!s || s.phase === 'end' || s.phase === 'bust') delete d.saves.shop; else d.saves.shop = s; });
  const run = (f) => { try { f(); } catch (e) { toast(e.message); } keep(); draw(); };
  const fresh = () => { s = S.create(); p = { ...NEW }; note = null; sfx('turn'); };
  const step = (k, d, lo, hi) => { p[k] = Math.max(lo, Math.min(hi, p[k] + d)); sfx('tap'); draw(); };
  const dial = (label, k, by, lo, hi, u) => h('div.dial', h('span', label), h('div.row', h('button', { 'aria-label': label + '減少', onclick: () => step(k, -by, lo, hi) }, '−'), h('b', `${p[k]} ${u}`), h('button', { 'aria-label': label + '增加', onclick: () => step(k, by, lo, hi) }, '＋')));
  const again = () => h('div.row', { style: { 'margin-top': '24px' } }, restart('重新玩', `這家店會收起來，從第一天、${S.START} 元重新開始。`, () => run(fresh)));
  const run_ = (r, k) => (r[0] === k && r[1] >= 1 ? `已連用 ${r[1]} 天${S.tired(r, k) < 0.9 ? '，客人膩了' : ''}` : '');
  function draw() {
    if (!s) return put(el, h('h1', `${me().name}的飲料店`), h('p.lead', `你頂下了巷口的手搖飲料店，隔壁也有一家。${S.DAYS} 天，看你能開成什麼樣子。`),
      h('ul', h('li', `開店資金 ${S.START} 元，店租一天 ${S.RENT} 元。原料會慢慢變貴。`), h('li', '每天走過的人不一樣：平日學生和上班族多，假日逛街的人多。看今天誰最多，再決定主打和價格。'), h('li', '隔壁會特價、公休、偷漲價，比他貴太多客人會跑掉。'), h('li', '同一種主打或宣傳連用幾天，客人會膩。'), h('li', '備太少會讓客人白跑一趟、口碑下降；備太多隔天丟掉一半。'), h('li', '天氣預報大約八成準。')),
      h('button.primary', { onclick: () => run(fresh) }, '開店'), db.stats.shop?.best ? h('p.dim', `最佳紀錄：${money(db.stats.shop.best)}`) : null);
    const top = h('div.stats.three', h('div', h('span', '日子', h('b', `第 ${s.day}／${S.DAYS} 天・週${S.WEEK[S.weekday(s.day)]}`))), h('div', h('span', '現金', h('b', money(s.cash)))), h('div', h('span', '口碑', h('b', String(s.rep))), h('div.meter', h('i', { style: { width: s.rep + '%' } })))), max = Math.max(1, ...s.log.map(Math.abs));
    const chart = s.log.length > 0 && h('div.bars', { 'aria-label': '每天的盈虧' }, s.log.map((v, i) => h('span', { title: `第 ${i + 1} 天 ${money(v)}` }, h('i', { cls: v < 0 ? 'neg' : '', style: { height: Math.max(4, Math.abs(v) / max * 56) + 'px' } }))));
    if (s.phase === 'plan') {
      const each = S.unit(s, p.menu), cost = p.prep * each + S.PROMO[p.promo][1], room = S.cap(s), g = S.guess(s, p), c = S.crowd(s), most = Math.max(...Object.values(c)), rv = S.RIVAL[s.rival.k];
      return put(el, top, note,
        h('div.today', h('div.scene.wx', { cls: s.says }, h('small', '天氣預報'), h('h2', S.WEATHER[s.says][0]), h('small', `原料今天 ${s.cost} 元`)),
          h('div.scene', h('small', '今天走過的人'), Object.entries(c).map(([k, n]) => h('div.crowd', h('b', S.CROWD[k].name), h('div.meter', h('i', { style: { width: n / 85 * 100 + '%', background: n === most ? 'var(--coral)' : '' } })), h('small', S.CROWD[k].hint)))),
          h('div.scene', h('small', '隔壁那家店'), h('h2', rv[0]), h('p', s.rival.k === 'rest' ? '今天整條街都是你的。' : `主力賣 ${s.rival.price} 元`), s.news && h('p.news', `街上消息：${S.NEWS[s.news][0]}`))),
        h('h3', '主打什麼'), h('div.cards', Object.entries(S.MENU).map(([k, m]) => h('button.gcard', { 'aria-pressed': String(p.menu === k), cls: p.menu === k ? 'picked' : '', onclick: () => { p.menu = k; sfx('tap'); draw(); } }, h('b', m.name), h('span', m.desc), h('small', `一杯成本 ${S.unit(s, k)} 元`), run_(s.menuRun, k) && h('em', run_(s.menuRun, k))))),
        h('div.dials', dial('每杯售價', 'price', 5, 25, 95, '元'), dial('今天備料', 'prep', 10, 0, room, '杯')),
        h('h3', '宣傳'), h('div.cards', Object.entries(S.PROMO).map(([k, [n, c2, , d]]) => h('button.gcard', { 'aria-pressed': String(p.promo === k), cls: p.promo === k ? 'picked' : '', onclick: () => { p.promo = k; sfx('tap'); draw(); } }, h('b', n), h('span', d), h('small', c2 ? `${c2} 元` : '免費'), k !== 'none' && run_(s.promoRun, k) && h('em', run_(s.promoRun, k))))),
        h('div.opening', h('div', h('b', `估計 ${g[0]}–${g[1]} 杯`), h('small', `手上有 ${s.stock + p.prep} 杯料（昨天剩 ${s.stock}），最多能做 ${room} 杯`)), h('button.primary', { disabled: cost > s.cash, onclick: () => run(() => { S.open(s, p); note = null; sfx(s.last.profit > 0 ? 'coin' : 'bad'); }) }, `開店（先付 ${cost} 元）`)),
        h('h3', '投資'), h('div.cards', Object.entries(S.UPS).map(([k, u]) => h('button.gcard', { disabled: s.ups.includes(k) || s.cash < u.price, cls: s.ups.includes(k) ? 'good' : '', onclick: () => run(() => { S.buyUp(s, k); sfx('buy'); }) }, h('b', u.name), h('span', u.desc), h('small', s.ups.includes(k) ? '已購買' : `${u.price} 元`)))), chart, again());
    }
    const l = s.last, day = l && h('div.scene', h('small', `第 ${s.day} 天・${S.WEATHER[l.weather][0]}${l.weather !== s.says && s.phase === 'event' ? '（預報不準）' : ''}`), h('h2', `賣出 ${l.sold} 杯，${l.profit >= 0 ? '賺' : '賠'} ${Math.abs(l.profit)} 元`),
      h('p', `收入 ${l.income}，備料與宣傳 ${l.spend}，店租 ${S.RENT}。${l.missed > 5 ? `還有 ${l.missed} 個人沒買到，搖搖頭走了。` : l.waste > 5 ? `料備太多，丟了 ${l.waste} 杯份。` : '備料剛剛好，漂亮。'}口碑 ${l.rep >= 0 ? '+' : ''}${l.rep}。`),
      h('p.dim', `今天最捧場的是${S.CROWD[l.best].name}。${l.bored ? '有人說：「又是這個喔。」明天換點新的吧。' : ''}`));
    if (s.phase === 'event') { const e = S.EVENTS[s.ev]; return put(el, top, day, h('div.scene.event', { style: { 'margin-top': '12px' } }, h('small', '打烊前'), h('h2', e.t), h('div.row', ['a', 'b'].map((k) => h('button.choice', { onclick: () => run(() => { const r = S.answer(s, k); note = h('p.after', r.text, ' ', h('b', [r.eff.cash ? `現金 ${r.eff.cash > 0 ? '+' : ''}${r.eff.cash}` : '', r.eff.rep ? `口碑 ${r.eff.rep > 0 ? '+' : ''}${r.eff.rep}` : ''].filter(Boolean).join('　'))); p.prep = Math.min(p.prep, S.cap(s)); done(); }) }, e[k][0])))), again()); }
    const [, n, t] = s.phase === 'bust' ? [0, '先收起來', '現金見底了。你把封口機賣給隔壁，隔壁問你要不要來上班，薪水還不錯。'] : S.rank(s.cash);
    put(el, top, note, h('div.scene.end', h('small', `${S.DAYS} 天結算`), h('h1', n), h('p', t), h('p', `共賣出 ${s.sold} 杯，最後現金 ${money(s.cash)}`), h('button.primary', { onclick: () => run(fresh) }, '重新玩')), chart);
  }
  function done() { if (s.phase !== 'end' && s.phase !== 'bust') return sfx('turn'); count('shop', 'play'); if (s.phase === 'end') { best('shop', 'best', s.cash); count('shop', 'win'); } const r = S.RANKS.findIndex((x) => s.cash >= x[0]); award(s.phase === 'bust' ? 2 : 10 - r * 2, '開店結束'); sfx(s.phase === 'end' ? 'jackpot' : 'bad'); if (s.phase === 'end' && r < 3) burst(2); }
  draw();
}
