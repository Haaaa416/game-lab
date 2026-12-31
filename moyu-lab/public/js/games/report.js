import { h, put, sfx, copy } from '../ui.js';
import { count } from '../store.js';
import { REPORT, REACT, trust } from '../solo/laughs.js';
const rnd = (n) => Math.floor(Math.random() * n);
export function mount(root) {
  let idx = REPORT.map((r) => rnd(r[1].length)), timers = [], busy = false; const lock = REPORT.map(() => false);
  const cells = REPORT.map(([k], i) => { const b = h('b'), s = h('small'); return { b, s, el: h('button.lxreel', { onclick: () => { if (busy) return; lock[i] = !lock[i]; sfx('tap'); paint(); } }, h('span', k), b, s) }; });
  const out = h('div.lxout', { role: 'status' }), go = h('button.primary', { onclick: spin }, '產生這週的報告');
  const text = () => `${REPORT.map(([k, l], i) => k + l[idx[i]]).join('，')}。`;
  const paint = () => cells.forEach((c, i) => { c.b.textContent = REPORT[i][1][idx[i]]; c.s.textContent = lock[i] ? '已固定' : '點一下固定'; c.el.setAttribute('aria-pressed', String(lock[i])); });
  function spin() {
    if (busy) return; if (lock.every(Boolean)) lock.fill(false);
    busy = true; go.disabled = true; put(out);
    const stop = REPORT.map((_, i) => 6 + i * 4); let t = 0;
    const id = setInterval(() => { t++; idx = idx.map((v, i) => (lock[i] || t > stop[i] ? v : (v + 1 + rnd(REPORT[i][1].length - 1)) % REPORT[i][1].length)); if (t % 2) sfx('blip'); paint(); if (t > stop.at(-1)) { clearInterval(id); done(); } }, 80);
    timers = [id];
  }
  function done() {
    busy = false; go.disabled = false; go.textContent = '再產生一份'; sfx('coin'); count('report', 'play'); const n = trust(idx);
    put(out, h('p.lxline', text()), h('p', h('b', `可信度 ${n}%`), '　', REACT[(idx[0] * 7 + idx[1] * 3 + idx[2] + idx[3] * 5) % REACT.length]), h('button', { onclick: () => copy(text()) }, '複製報告'));
    out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  paint();
  root.append(h('div.wrap.page.lxguard', h('h1', '進度報告產生器'), h('p.lead', '明天要 meeting，手上什麼都沒有？喜歡的句子點一下固定，其他的重抽。'), h('div.lxreels', cells.map((c) => c.el)), h('div.row.center', go), out, h('p.dim.center', '僅供娛樂，實際使用後果自負。')));
  return () => timers.forEach(clearInterval);
}
