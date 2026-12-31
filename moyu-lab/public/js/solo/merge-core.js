// 學歷 2048 的核心：4×4 方格，相同學歷合併升級。
export const LEVELS = ['', '幼稚園', '國小', '國中', '高中', '大學', '碩士', '博士', '博後', '助理教授', '副教授', '教授', '院士', '校狗'];
export function spawn(b, rng = Math.random) {
  const free = b.flatMap((v, i) => (v ? [] : [i]));
  if (free.length) b[free[Math.floor(rng() * free.length)]] = rng() < 0.9 ? 1 : 2;
  return b;
}
/** dir：0 左 1 上 2 右 3 下；回傳 null 表示推不動 */
export function slide(b, dir) {
  const out = Array(16).fill(0), merged = [];
  let gain = 0;
  for (let k = 0; k < 4; k++) {
    const idx = [0, 1, 2, 3].map((j) => { const q = dir > 1 ? 3 - j : j; return dir % 2 ? q * 4 + k : k * 4 + q; });
    const vals = idx.map((i) => b[i]).filter(Boolean);
    let w = 0;
    for (let i = 0; i < vals.length; i++, w++) {
      if (vals[i] === vals[i + 1] && vals[i] < 13) { out[idx[w]] = vals[i] + 1; merged.push(idx[w]); gain += 2 ** (vals[i] + 1); i++; } else out[idx[w]] = vals[i];
    }
  }
  return out.every((v, i) => v === b[i]) ? null : { b: out, gain, merged };
}
export const stuck = (b) => [0, 1, 2, 3].every((d) => !slide(b, d));
