// 把福利社買的東西套用到畫面上。
import { db } from './store.js';
import { ITEMS } from './market.js';
import { face, color } from './sprites.js';
export function applyLook() {
  const w = db.wear, st = document.documentElement.style, css = (k, d) => (ITEMS[w[k]] || ITEMS[d]).css;
  st.setProperty('--back', css('back', 'back0'));
  const [a, b] = css('felt', 'felt0'); st.setProperty('--deep', a); st.setProperty('--deep2', b);
  st.setProperty('--poolbg', css('pool', 'pool0'));
}
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** 把配件畫到角色頭上，輸出 96×96 PNG；沒有配件就傳回原圖 */
export async function dress(base, acc) {
  const it = ITEMS[acc];
  if (!it) return base;
  const img = await load(face(base));
  const paint = (grid) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 96;
    const g = cv.getContext('2d');
    let src = img;
    if (grid) { src = document.createElement('canvas'); src.width = src.height = grid; src.getContext('2d').drawImage(img, 0, 0, grid, grid); }
    g.imageSmoothingEnabled = !grid && img.width === 96 && !base.startsWith('sprite:');
    g.drawImage(src, 12, 24, 72, 72);
    it.half.forEach((r, y) => [...r, ...[...r].reverse()].forEach((c, x) => { if (c !== '.') { g.fillStyle = color(c); g.fillRect(x * 6, (it.y + y) * 6, 6, 6); } }));
    return cv.toDataURL('image/png');
  };
  const out = paint(0);
  return out.length > 40000 ? paint(36) : out; // 太大的照片連線傳不出去，改用像素版
}
