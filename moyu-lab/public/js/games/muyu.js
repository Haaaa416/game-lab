import { h, put, award, sfx } from '../ui.js';
import { db, update, count, today } from '../store.js';
import { fish } from '../sprites.js';
import { KNOCK, knock } from '../solo/laughs.js';
import { listen, blocked } from '../loop.js';
import { burst } from '../fx.js';
const GOAL = 108;
export function mount(root) {
  const day = today(); if (db.fun.fishDay !== day) update((d) => { d.fun.fishDay = day; d.fun.fishN = 0; });
  let kind = '論文', session = 0, dirty = 0, timer = 0;
  const n = h('b'), sub = h('span'), pops = h('div.lxpops', { 'aria-hidden': 'true' }), img = h('img', { src: fish('#c98a4b', '#8a5a2b'), alt: '', draggable: false }), stick = h('i.lxstick');
  const btn = h('button.lxfish', { 'aria-label': '敲木魚', onpointerdown: (e) => { e.preventDefault(); hit(); }, onclick: (e) => { if (e.detail === 0) hit(); } }, img, stick), seg = h('div.seg');
  let today1 = db.fun.fishN, total = db.stats.muyu?.hits || 0;
  const paint = () => { n.textContent = total; sub.textContent = `今天 ${today1} 下${today1 < GOAL ? `，敲滿 ${GOAL} 下有學分` : '，功德圓滿'}`; };
  // 敲很快時不必每一下都寫存檔
  const flush = () => { clearTimeout(timer); timer = 0; if (!dirty) return; const k = dirty; dirty = 0; update((d) => { d.fun.fishN = today1; const s = (d.stats.muyu ||= {}); s.hits = (s.hits || 0) + k; }); };
  function hit() {
    total++; today1++; session++; dirty++; sfx('wood'); timer ||= setTimeout(flush, 800);
    btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit');
    const p = h('span', { style: { left: 30 + Math.random() * 40 + '%' } }, knock(kind)); pops.append(p); setTimeout(() => p.remove(), 1100); if (pops.childElementCount > 14) pops.firstChild.remove();
    if (session === 30) count('muyu', 'play');
    if (today1 === GOAL) { flush(); award(3, `敲滿 ${GOAL} 下`); burst(2); }
    paint();
  }
  const pick = () => put(seg, Object.keys(KNOCK).map((k) => h('button', { 'aria-pressed': String(k === kind), onclick: () => { kind = k; pick(); sfx('tap'); } }, k)));
  pick(); paint();
  root.append(h('div.wrap.page.lxmuyu', h('h1', '電子木魚'), h('p.lead', '本所的木魚真的是一條魚。敲給：'), seg, h('div.lxstage', pops, btn), h('p.lxnum', n, '　下'), h('p', sub), h('p.dim', '點魚，或按空白鍵。')));
  const off = listen({ keydown: (e) => { if (blocked() || e.repeat || e.key !== ' ' || e.target.closest?.('button,a,input,textarea')) return; e.preventDefault(); hit(); } });
  return () => { flush(); off(); };
}
