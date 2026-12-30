// 摸魚池：魚種、釣場、裝備。r 是稀有度 1–5，w 是體長範圍（公分），t 限定時段（night 是晚上八點到清晨五點）。
export const SPOTS = {
  pool: { name: '學校泳池', desc: '閉館後不應該有魚。但是有。', need: 0 },
  creek: { name: '宿舍後面的水溝', desc: '傳說連通到教務處。', need: 6 },
  harbor: { name: '漁港', desc: '終於是正常會有魚的地方。', need: 13 },
};
export const FISH = {
  slack: { name: '摸魚', s: 'pool', r: 1, w: [8, 20], c: ['#ff6a45', '#d8431f'], d: '本池吉祥物。摸了牠就算今天有進度。' },
  late: { name: '遲到魚', s: 'pool', r: 1, w: [10, 24], c: ['#ffd23f', '#d9a410'], d: '每次都說快到了，其實剛出門。' },
  salted: { name: '鹹魚', s: 'pool', r: 1, w: [15, 30], c: ['#c9a27a', '#8a5a3b'], d: '沒有夢想，睡得很好。' },
  float: { name: '仰漂魚', s: 'pool', r: 2, w: [12, 28], c: ['#bfe8ec', '#2aa5b0'], d: '肚子朝上，沒事，牠在放空。' },
  kick: { name: '浮板魚', s: 'pool', r: 2, w: [20, 40], c: ['#2d7dd2', '#1c5796'], d: '形狀剛好可以抱著踢水。' },
  coach: { name: '教練魚', s: 'pool', r: 3, w: [35, 60], c: ['#e8432e', '#a82a1a'], d: '嘴裡含著哨子，看到你停下來就會吹。' },
  ghostf: { name: '夜間部的魚', s: 'pool', r: 3, w: [18, 45], c: ['#ffffff', '#b9c7cc'], t: 'night', d: '只在閉館後出現，學費比較貴。' },
  king: { name: '救生員都沒看過的魚', s: 'pool', r: 5, w: [80, 140], c: ['#ffb400', '#ff5a3c'], d: '泳池只有一米二深，牠有一米四。不要問。' },
  bento: { name: '便當盒魚', s: 'creek', r: 1, w: [14, 22], c: ['#c23b22', '#7a2413'], d: '打開來沒有滷蛋，很失望。' },
  umbf: { name: '雨傘魚', s: 'creek', r: 1, w: [30, 70], c: ['#8e6bbf', '#5f4391'], d: '你去年弄丟的那一把。' },
  lost: { name: '失物招領魚', s: 'creek', r: 2, w: [10, 30], c: ['#8b9aa0', '#5b6a70'], d: '身上掛著三副耳機，都是左耳。' },
  usb: { name: '隨身碟魚', s: 'creek', r: 2, w: [5, 9], c: ['#12303b', '#3b5a66'], d: '插兩次都插不進去，第三次可以。' },
  mold: { name: '宿舍冰箱魚', s: 'creek', r: 3, w: [16, 33], c: ['#58b368', '#2f7d43'], d: '沒有人知道牠是誰的，也沒有人敢丟。' },
  wifi: { name: '訊號滿格的魚', s: 'creek', r: 3, w: [20, 44], c: ['#19b3c6', '#0b5f6b'], d: '靠近牠就有網路。全宿舍都在找牠。' },
  alarm: { name: '早八魚', s: 'creek', r: 4, w: [25, 50], c: ['#ff8fa3', '#e0607a'], t: 'day', d: '白天才有。牠也不想。' },
  allnight: { name: '夜貓魚', s: 'creek', r: 4, w: [25, 55], c: ['#3a2350', '#8e6bbf'], t: 'night', d: '長了貓耳朵，凌晨兩點最有靈感。' },
  boss: { name: '教務處派來的魚', s: 'creek', r: 5, w: [90, 160], c: ['#7c868a', '#12303b'], d: '釣起來之後，牠遞給你一張表。' },
  mackerel: { name: '便宜好吃的魚', s: 'harbor', r: 1, w: [25, 45], c: ['#2d7dd2', '#c9d3d6'], d: '抹鹽，烤，配飯。人生就是這麼簡單。' },
  weekend: { name: '週末魚', s: 'harbor', r: 2, w: [30, 60], c: ['#ffd23f', '#58b368'], d: '你一抓住牠，牠就變成星期日晚上。' },
  payday: { name: '發薪日魚', s: 'harbor', r: 2, w: [40, 70], c: ['#ffb400', '#fff3c4'], d: '金光閃閃，三天後就瘦了。' },
  typhoonf: { name: '颱風魚', s: 'harbor', r: 3, w: [60, 110], c: ['#7fe0e6', '#2aa5b0'], d: '本來說要來，後來轉彎了。' },
  moon: { name: '月光族魚', s: 'harbor', r: 4, w: [50, 95], c: ['#fff6c9', '#d9a410'], t: 'night', d: '晚上才出現，肚子是空的。' },
  retire: { name: '退休魚', s: 'harbor', r: 4, w: [70, 120], c: ['#8fbf5a', '#5c8433'], d: '每天早上五點自然醒，在港邊做操。' },
  freedom: { name: '財富自由魚', s: 'harbor', r: 5, w: [180, 300], c: ['#ffd23f', '#e8432e'], d: '全世界都在找牠，釣到的人都說「運氣好而已」。' },
};
export const RARE = ['', '常見', '少見', '稀有', '很稀有', '傳說'];
export const RODS = [
  { name: '掃把綁線', price: 0, zone: 0.24, luck: 0 },
  { name: '五金行釣竿', price: 120, zone: 0.29, luck: 0.6 },
  { name: '老闆說很好用的釣竿', price: 420, zone: 0.34, luck: 1.3 },
  { name: '跟阿公借的釣竿', price: 1100, zone: 0.39, luck: 2.2 },
];
const WEIGHT = [0, 50, 26, 11, 4.5, 1.2];
export const isNight = (h) => h >= 20 || h < 5;
export function roll(spot, rod, hour, rng = Math.random) {
  const pool = Object.entries(FISH).filter(([, f]) => f.s === spot && (!f.t || (f.t === 'night') === isNight(hour)));
  const wt = ([, f]) => WEIGHT[f.r] * (1 + RODS[rod].luck * (f.r - 1) * 0.35);
  let x = rng() * pool.reduce((a, e) => a + wt(e), 0);
  const [id, f] = pool.find((e) => (x -= wt(e)) < 0) || pool.at(-1);
  const q = (rng() + rng()) / 2;
  return { id, cm: Math.round((f.w[0] + (f.w[1] - f.w[0]) * q) * 10) / 10, q };
}
export const price = (id, q) => Math.round([0, 6, 14, 34, 80, 260][FISH[id].r] * (0.7 + q * 0.6));
/** 收竿難度：要連續按中幾次、指針多快 */
export const fight = (r) => ({ hits: r < 2 ? 1 : r < 4 ? 2 : 3, speed: 0.011 + r * 0.0028 });
