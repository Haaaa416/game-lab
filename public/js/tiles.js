// 麻將牌面，全部用程式畫成 SVG。
import { svg } from './ui.js';
import { tileName } from './rules/mahjong.js';
const R = '#d5321d', G = '#1f8a4c', B = '#1c5796', K = '#12303b';
const DOT = { 1: [[15, 20]], 2: [[15, 11], [15, 29]], 3: [[7, 9], [15, 20], [23, 31]], 4: [[8, 11], [22, 11], [8, 29], [22, 29]], 5: [[8, 10], [22, 10], [15, 20], [8, 30], [22, 30]], 6: [[8, 9], [22, 9], [8, 21], [22, 21], [8, 32], [22, 32]], 7: [[6, 7], [14, 11], [22, 15], [8, 24], [21, 24], [8, 34], [21, 34]], 8: [[9, 6], [21, 6], [9, 15.5], [21, 15.5], [9, 25], [21, 25], [9, 34.5], [21, 34.5]], 9: [[6, 8], [15, 8], [24, 8], [6, 20], [15, 20], [24, 20], [6, 32], [15, 32], [24, 32]] };
const BAR = { 2: [[15, 11], [15, 29]], 3: [[15, 11], [8, 29], [22, 29]], 4: DOT[4], 5: DOT[5], 6: [[6, 11], [15, 11], [24, 11], [6, 29], [15, 29], [24, 29]], 7: [[15, 7], [6, 20], [15, 20], [24, 20], [6, 33], [15, 33], [24, 33]], 8: [[5, 11], [11.7, 11], [18.3, 11], [25, 11], [5, 29], [11.7, 29], [18.3, 29], [25, 29]], 9: DOT[9] };
function art(t) {
  const n = (t % 9) + 1;
  const T = (s, y, c, size) => `<text x="15" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${c}">${s}</text>`;
  if (t < 9) return T('一二三四五六七八九'[t], 18, K, 16) + T('萬', 36, R, 17);
  if (t < 18) {
    if (n === 1) return `<circle cx="15" cy="20" r="11" fill="none" stroke="${B}" stroke-width="3"/><circle cx="15" cy="20" r="5.5" fill="${R}"/>`;
    const r = n > 7 ? 3.8 : n > 5 ? 4.1 : 4.8;
    return DOT[n].map(([x, y], i) => { const c = (n === 3 && i === 1) || (n === 5 && i === 2) || (n === 6 && i > 1) || (n === 7 && i > 2) || (n === 9 && i > 2 && i < 6) ? R : B; return `<circle cx="${x}" cy="${y}" r="${r - 1}" fill="#fff" stroke="${c}" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="1.1" fill="${c}"/>`; }).join('');
  }
  if (t < 27) {
    if (n === 1) return `<path d="M15 5c6 2 8 8 5 13l5 9-7-3-1 11h-4l-1-11-7 3 5-9C7 13 9 7 15 5z" fill="${G}"/><circle cx="15" cy="12" r="2.6" fill="#fff"/><circle cx="15" cy="12" r="1.2" fill="${K}"/><path d="M13.5 16h3l-1.5 3z" fill="${R}"/>`;
    const hh = n > 6 ? 9 : 13;
    return BAR[n].map(([x, y], i) => { const c = (n === 5 && i === 2) || (n === 7 && i === 0) || (n === 9 && i % 3 === 1) ? R : G; return `<rect x="${x - 1.9}" y="${y - hh / 2}" width="3.8" height="${hh}" rx="1.6" fill="${c}"/><rect x="${x - 2.6}" y="${y - 0.8}" width="5.2" height="1.6" fill="${c}"/>`; }).join('');
  }
  if (t < 31) return T('東南西北'[t - 27], 29, K, 24);
  if (t === 33) return `<rect x="5.5" y="7" width="19" height="26" rx="2" fill="none" stroke="${B}" stroke-width="2.6"/>`;
  if (t < 33) return T('中發'[t - 31], 29, t === 31 ? R : G, 24);
  return T('春夏秋冬梅蘭竹菊'[t - 34], 25, t < 38 ? R : B, 19) + `<text x="5" y="37" font-size="8" font-weight="700" fill="${K}">${((t - 34) % 4) + 1}</text>`;
}
const cache = {};
/** 傳回一張牌；t < 0 表示蓋著的牌 */
export function tile(t, { tag = 'span', cls = '', ...props } = {}) {
  const el = document.createElement(tag);
  el.className = 'tile ' + cls + (t < 0 ? ' back' : '');
  if (tag === 'button') el.type = 'button';
  el.setAttribute('aria-label', t < 0 ? '蓋著的牌' : tileName(t));
  if (t >= 0) el.append((cache[t] ||= svg(`<svg viewBox="0 0 30 40" aria-hidden="true">${art(t)}</svg>`)).cloneNode(true));
  Object.assign(el, props);
  return el;
}
