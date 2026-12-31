// 像素圖。每張 12×12、左右對稱，只需要畫左半邊 6 欄；'.' 是透明。
const PAL = { k: '#12303b', w: '#ffffff', o: '#f59a2c', O: '#c96f12', p: '#ff8fa3', r: '#e8432e', R: '#a82a1a', y: '#ffd23f', Y: '#d9a410', b: '#2d7dd2', B: '#1c5796', c: '#7fe0e6', C: '#2aa5b0', g: '#58b368', G: '#2f7d43', n: '#8a5a3b', N: '#5e3a22', s: '#f7c9a3', e: '#c9d3d6', E: '#8b9aa0', v: '#8e6bbf', V: '#5f4391' };
const HALF = {
  cat: ['.o....', '.oo...', '.ooooo', 'oooooo', 'ookkoo', 'ookwoo', 'oooooo', 'opooww', 'oooowk', 'ooowww', '.ooooo', '..oooo'],
  frog: ['.gg...', 'gwkg..', 'gkkggg', 'gggggg', 'gggggg', 'gggggg', 'gkgggg', 'ggkkkk', 'gpggrr', 'gggggg', '.ggyyy', '..yyyy'],
  bear: ['.nn...', 'nnnn..', 'nsnnnn', '.nnnnn', 'nnnnnn', 'nnkknn', 'nnkwns', 'nnnnss', 'npnssk', 'nnnsss', '.nnnsk', '..nnnn'],
  ghost: ['...www', '..wwww', '.wwwww', '.wwwww', 'wwkkww', 'wwkkww', 'wwwwww', 'wpwwwk', 'wwwwwk', 'wwwwww', 'wwwwww', 'ww.ww.'],
  robot: ['.....r', '.....e', '.eeeee', 'eeeeee', 'ekkkkk', 'ekcckk', 'ekcckk', 'ekkkkk', 'eeeeee', 'eekeke', '.eeeee', '..EE.E'],
  granny: ['...eee', '..eeee', '.eeeee', 'eeesss', 'eessss', 'ekkkks', 'ekwwks', 'skkkks', 'spssss', 'sssskk', '.sssss', 'rrryrr'],
  onigiri: ['.....w', '....ww', '...www', '..wwww', '..wwww', '.wwkww', '.wwkww', 'wpwwwk', 'wwwwww', 'wwkkkk', 'wwkkkk', '.wkkkk'],
  duck: ['...yyy', '..yyyy', '.yyyyy', '.yyyyy', '.ykkyy', '.ykwyy', '.yyyoo', '.yyooo', '.pyyoo', '..yyyy', '.yyyyy', 'yyyyyy'],
  // 夜市怪
  mosquito: ['......', 'e....k', 'eee.kk', 'eeeerr', '.eekkk', '...kkk', '.k..rr', 'k.kkrr', '...krr', '..k.rr', '.k...r', '.....k'],
  tofu: ['.g..g.', 'g..g..', '......', '.OOOOO', 'OooooO', 'Oookko', 'Ooooko', 'OooOoo', 'Oookkk', 'OorrRr', 'OOOOOO', '.gggww'],
  receipt: ['rrrrrr', 'wwwwww', 'wkkwww', 'wwwwww', 'wrkwww', 'wwrkww', 'wwwwww', 'wwwkkk', 'wwkwww', 'wwwwww', 'wrrrrw', 'w.ww.w'],
  boba: ['.....r', '.....r', '.....r', 'cccccc', '.wwwww', '.sssss', '.skkss', '.skwss', '..ssnn', '..sksk', '..kskk', '...kkk'],
  claw: ['.....E', '.....E', '...EEE', '..eeee', '..erke', '..erre', '..eeee', '.EE.EE', 'EE...k', 'E.....', 'EE....', '.EE...'],
  sausage: ['......', '...RRR', '..Rrrr', '.Rrrrr', '.Rrwkr', '.Rrwwr', '.Rrrrr', '.Rprrr', '.Rrrkk', '.Rrrrw', '..Rrrr', '...RRR'],
  speaker: ['y....y', '.y..yy', '...yyy', '..yyyy', '.yyyyy', 'yykkyy', 'yykwyy', 'yyyyyy', 'yyykkk', 'YYkrrr', 'YYkkkk', '..EEEE'],
  scooter: ['E.....', 'EEE.EE', '..EBBB', '.bbbbb', 'bbbyyb', 'bbyywb', 'bbbyyb', '.bbbbb', '..bbkk', '...Ekk', '...Ekk', '....kk'],
  umbrella: ['.....V', '...vvv', '.vvvVv', 'vvvVvv', 'vVv.vV', 'v....E', '...k.E', '....wE', '.....E', '...k.E', '....kE', '.....E'],
  queue: ['..kk..', '.ksss.', '.kskss', '.sssss', '..rrrk', '.rrrkk', '.rrrkk', '..bbss', '..bbyy', '.kk.yy', '....yy', '....nn'],
  typhoon: ['..CCCC', 'CCcccc', 'Cccwww', '.Ckkww', 'CccKww', 'CcwKww', '.Cccww', '..Cckk', '.CCckw', '..CCcc', '....CC', '..CC..'],
  egg: ['......', '....ww', '..wwww', '.wwwww', '.wwwyy', 'wwwyyy', 'wwyywy', 'wwyyyy', '.wwyyy', '.wwwyy', '..wwww', '....ww'],
  broccoli: ['...ggg', '..gggG', '.ggGgg', 'gggggg', 'gGgggg', 'gggGgg', '.ggggG', '..GGgg', '....Cg', '....gg', '...ggg', '...ggg'],
  shrimp: ['...ooo', '..oooo', '.oowoo', '.owooo', 'ookooo', 'oooooo', 'opoooo', '.oowww', '.oooww', '..oooo', '...ooo', '..r..r'],
  dango: ['....pp', '...ppp', '...ppp', '....pp', '....ww', '...www', '...www', '....ww', '....gg', '...ggg', '....gg', '.....n'],
  cactus: ['.....p', '...ggg', '..gGgg', 'g.gggG', 'gggGgg', '.ggggg', '..gGgg', '..gggG', '..gggg', '.OOOOO', '.ooooo', '..oooo'],
  fishy: ['....bb', '...bbb', '..bbbb', '.bkbbb', '.bbbbB', 'bbbbBB', 'bbbbbB', '.bbbbb', '..bbww', '...www', '..bb.b', '.bb..b'],
  monday: ['r.r..r', 'RRRRRR', 'RwwwwR', 'wwwwww', 'wkkwww', 'wwkkww', 'wwkrww', 'wwwwww', 'wwwkkk', 'wwkwkw', 'wwkkkk', 'EEEEEE'],
};
// 魚不對稱，單獨畫
const FISH = ['....OOO.....', '..aaaaaaa..a', '.aaaaaaaaaaa', 'awkaaAaaaaa.', 'aaaaaAaaaaa.', '.aaaaaaaaaaa', '..wwwwwww..a', '....OO......'];
export const FOODS = ['onigiri', 'boba', 'sausage', 'egg', 'broccoli', 'shrimp'];
export const halfRows = (id) => HALF[id].map((r) => r + [...r].reverse().join(''));
export const color = (c) => PAL[c];
export const PRESETS = ['cat', 'frog', 'bear', 'ghost', 'robot', 'granny', 'onigiri', 'duck'];
const cache = new Map();
function render(key, rows, pal, scale = 8) {
  if (cache.has(key)) return cache.get(key);
  const w = rows[0].length, cv = document.createElement('canvas');
  cv.width = w * scale; cv.height = rows.length * scale;
  const g = cv.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { g.fillStyle = pal[c] || PAL.k; g.fillRect(x * scale, y * scale, scale, scale); } }));
  const url = cv.toDataURL();
  cache.set(key, url);
  return url;
}
// 內建頭像換色：編號後面加 1–7，例如 cat3。沒有數字就是原色
const MAIN = { cat: 'oO', frog: 'gG', bear: 'nN', ghost: 'w', robot: 'eE', granny: 'e', onigiri: 'w', duck: 'yY' };
export const TINTS = [null, ['#ff7a62', '#c94a34'], ['#ffd23f', '#d9a410'], ['#7ccf6b', '#3f8f3a'], ['#6fc7ee', '#2d86b5'], ['#5b7fe0', '#3450a3'], ['#a98be0', '#6d4fb0'], ['#ff9ec4', '#d1608f']];
export const tintOf = (img) => { const m = /^sprite:([a-z]+)([1-7]?)$/.exec(img || ''); return m && MAIN[m[1]] ? { id: m[1], tint: +m[2] } : null; };
export const mainColor = (id) => PAL[MAIN[id][0]];
export const sprite = (key) => {
  const t = tintOf('sprite:' + key), id = t ? t.id : key, rows = HALF[id] || HALF.cat;
  const pal = t?.tint ? { ...PAL, ...Object.fromEntries([...MAIN[id]].map((c, i) => [c, TINTS[t.tint][i]])) } : PAL;
  return render(key, rows.map((r) => r + [...r].reverse().join('')), pal);
};
export const fish = (a, b) => render('fish' + a, FISH, { ...PAL, a, A: b, O: b });
/** 角色圖：'sprite:xxx' 或使用者上傳的 PNG data URL */
export const face = (img) => (img?.startsWith('data:image/png;base64,') ? img : sprite((img || '').replace('sprite:', '') || 'cat'));
