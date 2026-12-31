import { h, put, award, sfx } from '../ui.js';
import { db, best, count } from '../store.js';
import { TALK } from '../solo/laughs.js';
const mix = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]), N = 8;
const RANK = [[8, '你聽懂太多了，辛苦了'], [6, '見過世面'], [4, '正在社會化'], [0, '保持這樣，很珍貴']];
export function mount(root) {
  const el = h('div.wrap.page.lxguard'); root.append(el);
  function start() {
    const qs = mix(TALK).slice(0, N); let n = 0, ok = 0;
    const ask = () => {
      const [who, say, real, ...no] = qs[n], foot = h('div.row.center'), box = h('div.lxopts', mix([real, ...no]).map((t) => h('button', { onclick: (e) => {
        const hit = t === real; ok += hit; n++; sfx(hit ? 'coin' : 'bad');
        for (const b of box.children) { b.disabled = true; if (b.textContent === real) b.classList.add('right'); }
        if (!hit) e.currentTarget.classList.add('wrong');
        put(foot, h('span', hit ? '翻譯正確' : '你太善良了'), h('button.primary', { onclick: n < N ? ask : end }, n < N ? '下一句' : '看結果')); foot.lastChild.focus({ preventScroll: true });
      } }, t)));
      put(el, h('div.lxhp', h('b', `第 ${n + 1}／${N} 句`), h('span', `聽懂 ${ok} 句`)), h('p.lxwho', `${who}說`), h('p.lxline', say), h('p.dim.center', '翻譯成人話是？'), box, foot);
    };
    const end = () => { count('talk', 'play'); best('talk', 'best', ok); award(Math.floor(ok / 2), '人話翻譯'); sfx('win'); put(el, h('h1', RANK.find((r) => ok >= r[0])[1]), h('p.lead', `${N} 句聽懂 ${ok} 句。最高紀錄 ${db.stats.talk?.best || 0} 句。`), h('div.row', h('button.primary', { onclick: start }, '再翻譯一輪'), h('a.btn', { href: '#' }, '回課表'))); };
    ask();
  }
  put(el, h('h1', '人話翻譯機'), h('p.lead', '老師說「不急」的時候，是真的不急嗎？每句話選出真正的意思。'), h('div.row', h('button.primary', { onclick: start }, '開始翻譯')));
}
