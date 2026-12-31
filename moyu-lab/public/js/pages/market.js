import { h, put, avatar, spend, sfx, toast } from '../ui.js';
import { db, update, me } from '../store.js';
import { ITEMS, KINDS } from '../market.js';
import { dress } from '../look.js';
import { fish } from '../sprites.js';
import { burst } from '../fx.js';
const seen = new Map();
export function mount(root) {
  const el = h('div.wrap.page.market'); root.append(el);
  let tab = 'acc', dead = false;
  const base = () => me().base || me().img;
  /** 試戴圖先畫好存起來，切換分類不用重算 */
  async function preview(img, k) { const key = k + base(); if (!seen.has(key)) seen.set(key, await dress(base(), k)); if (!dead) img.src = seen.get(key); }
  const on = (k) => { const it = ITEMS[k]; return it.kind === 'acc' ? me().acc === k : db.wear[it.kind] === k; };
  async function use(k) {
    const it = ITEMS[k];
    if (it.kind !== 'acc') return update((d) => { d.wear[it.kind] = k; });
    const c = me(), b = base(), off = c.acc === k, img = off ? b : await dress(b, k);
    update(() => { c.img = img; if (off) { delete c.acc; delete c.base; } else { c.acc = k; c.base = b; } });
  }
  function sample(k, it) {
    if (it.kind === 'acc') { const i = avatar(base(), 84); preview(i, k); return i; }
    if (it.kind === 'back') return h('div.bk', [0, 1, 2].map(() => h('i', { style: { background: it.css } })));
    if (it.kind === 'felt') return h('div.ft', { style: { background: it.css[0] } }, h('i', { style: { background: it.css[1] } }));
    if (it.kind === 'pool') return h('div.ft', { style: { background: it.css } }, h('img', { src: fish('#ff6a45', '#d8431f'), alt: '', width: 48 }));
    return h('div.tt', it.name || '照職等顯示');
  }
  function draw() {
    const list = Object.entries(ITEMS).filter(([, i]) => i.kind === tab), have = Object.keys(ITEMS).filter((k) => ITEMS[k].price && db.own.includes(k)).length, all = Object.values(ITEMS).filter((i) => i.price).length;
    put(el, h('h1', '福利社'), h('p.lead', '玩遊戲賺的學分可以在這裡花。花掉不會降職等，職等看的是累積學分。'),
      h('div.row.purse', avatar(me().img, 64), h('div', h('b', `${db.credits} 學分可以用`), h('small', `累積賺過 ${db.earned}，收集 ${have}／${all}`))),
      h('div.seg', Object.entries(KINDS).map(([k, [n]]) => h('button', { 'aria-pressed': String(tab === k), onclick: () => { tab = k; sfx('tap'); draw(); } }, n))), h('p.dim', KINDS[tab][1]),
      h('div.goods', list.map(([k, it]) => { const own = db.own.includes(k), act = on(k); return h('div.good', { cls: act ? 'on' : '' }, h('div.pic', sample(k, it)), h('b', it.name || '照職等顯示'), h('small', it.desc),
        own ? h('button', { cls: act ? '' : 'claim', disabled: act && it.kind !== 'acc', onclick: async () => { await use(k); sfx('blip'); draw(); } }, act ? (it.kind === 'acc' ? '拿下來' : '使用中') : it.kind === 'acc' ? '戴上' : '換成這個')
          : h('button.primary', { cls: db.credits < it.price ? 'poor' : '', onclick: async () => { if (!spend(it.price, it.name)) return; update((d) => { d.own.push(k); }); sfx('buy'); if (it.price >= 80) burst(1); if (!on(k)) await use(k); draw(); } }, `${it.price} 學分`)); })));
  }
  draw();
  return () => { dead = true; };
}
