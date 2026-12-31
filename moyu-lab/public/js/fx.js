// 演出：像素彩帶、大字橫幅、畫面震動。全部不擋操作，使用者設定減少動態時只留文字。
import { h } from './ui.js';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const COL = ['#ff5a3c', '#ffd23f', '#19b3c6', '#58c08a', '#ff8fa3', '#ffffff'];
export function burst(power = 1) {
  if (calm() || document.querySelector('#burst')) return;
  const cv = h('canvas', { id: 'burst', 'aria-hidden': 'true', width: innerWidth, height: innerHeight }), g = cv.getContext('2d');
  const n = Math.min(220, 70 * power), bits = Array.from({ length: n }, (_, i) => { const left = i % 2, a = (left ? -1.1 : -2.04) + (Math.random() - 0.5) * 0.9, v = 9 + Math.random() * 11 * Math.min(1.3, power); return { x: left ? innerWidth * 0.12 : innerWidth * 0.88, y: innerHeight * 0.78, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 6 + Math.floor(Math.random() * 3) * 3, c: COL[i % COL.length] }; });
  document.body.append(cv);
  let t0 = performance.now(), last = t0;
  const tick = (t) => {
    const k = Math.min(3, (t - last) / 16.7); last = t;
    g.clearRect(0, 0, cv.width, cv.height); g.globalAlpha = Math.max(0, Math.min(1, (2000 - (t - t0)) / 500));
    for (const b of bits) { b.vy += 0.36 * k; b.vx *= 0.992; b.x += b.vx * k; b.y += b.vy * k; g.fillStyle = b.c; g.fillRect(Math.round(b.x / 3) * 3, Math.round(b.y / 3) * 3, b.s, b.s); }
    if (t - t0 < 2000) requestAnimationFrame(tick); else cv.remove();
  };
  requestAnimationFrame(tick);
}
/** 橫幅大字；tone：win 贏、hot 激烈、plain 普通 */
export function banner(big, sub = '', tone = 'plain', ms = 1500) {
  document.querySelector('#banner')?.remove();
  const el = h('div', { id: 'banner', cls: tone, 'aria-hidden': 'true' }, h('b', big), sub && h('span', sub));
  document.body.append(el);
  setTimeout(() => el.classList.add('bye'), ms); setTimeout(() => el.remove(), ms + 300);
}
export function shake(el = document.querySelector('#app')) { if (calm()) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 420); }
