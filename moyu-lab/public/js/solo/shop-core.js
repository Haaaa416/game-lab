// 手搖飲料店：十四天經營。每天的客群、天氣、對手和原料價格都不同，同一招連用會膩，所以沒有一套打法能用到底。
import { must } from '../rules/util.js';

export const DAYS = 14, RENT = 1300, START = 8000;
export const WEEK = ['一', '二', '三', '四', '五', '六', '日'];
// heat：冰涼的飲料多好賣；flow：路上有多少人
export const WEATHER = { sun: ['大太陽', 1.2, 1], cloud: ['多雲', 1.05, 0], rain: ['下雨', 0.72, -0.5], cold: ['寒流', 0.75, -1], storm: ['颱風天', 0.3, -0.5] };
// 客群：能接受的價格、對價格多敏感、最愛的主打
export const CROWD = {
  student: { name: '學生', price: 42, tight: 11, love: 'boba', hint: '便宜最重要，愛珍奶' },
  office: { name: '上班族', price: 62, tight: 17, love: 'tea', hint: '貴一點沒關係，愛純茶' },
  family: { name: '逛街的人', price: 54, tight: 15, love: 'fruit', hint: '假日才多，愛水果茶' },
};
// 主打：成本倍率、天氣熱的加成
export const MENU = {
  tea: { name: '職人純茶', cost: 0.8, heat: 0.08, desc: '成本低，上班族的最愛' },
  boba: { name: '黑糖珍奶', cost: 1.15, heat: 0, desc: '學生的最愛，冷天也賣得動' },
  fruit: { name: '滿杯水果茶', cost: 1.4, heat: 0.28, desc: '成本高，大熱天和假日很搶手' },
};
export const PROMO = { none: ['不宣傳', 0, 1, '省下來就是賺到'], flyer: ['發傳單', 300, 1.18, '工讀生發了兩百張，撿回來五十張'], photo: ['打卡送加料', 650, 1.38, '大家只拍不喝也算人氣'], bogo: ['第二杯半價', 0, 1.55, '客人變多，每杯賺比較少'] };
export const UPS = {
  sealer: { name: '第二台封口機', price: 1800, desc: '一天最多從 100 杯變 180 杯' },
  leaf: { name: '好一點的茶葉', price: 2200, desc: '每種客人都願意多付 6 元' },
  cat: { name: '店貓', price: 1500, desc: '口碑每天自動 +2。不負責收銀' },
  app: { name: '加入外送平台', price: 1600, desc: '壞天氣少掉的客人救回一半' },
  sign: { name: '會發光的招牌', price: 1300, desc: '客人多 12%' },
};
// 隔壁那家店每天的狀態：價格加減、搶走客人的力道、說明
export const RIVAL = { calm: ['照常營業', 0, 1], sale: ['大特價', -12, 1.25], line: ['有網紅來拍片', 4, 1.35], rest: ['今天公休', 0, 0], price: ['偷偷漲價', 10, 0.85] };
export const NEWS = { exam: ['附近學校段考', { student: 1.5 }], pay: ['發薪日', { office: 1.45 }], fair: ['市集活動', { family: 1.8 }], trip: ['學校校外教學', { student: 0.45 }], wfh: ['附近公司在家上班', { office: 0.5 }] };

export const EVENTS = [
  { t: '有客人說珍珠太硬，要求重做。', a: ['重做一杯', '他隔天帶了四個同事來。', { rep: 5, cash: -30 }], b: ['說這是口感', '他給了一顆星，附照片。', { rep: -6 }] },
  { t: '隔壁飲料店的店長過來，說想「交流一下」。', a: ['請他喝一杯', '他喝完沉默很久，說「你們糖用哪家的？」', { rep: 3, cash: -40 }], b: ['我們沒有在交流', '他隔天也在門口貼了「我們沒有在交流」。', { rep: 1 }] },
  { t: '工讀生說期末考想請假三天。', a: ['准假，自己站櫃台', '他考完帶了雞蛋糕來。', { cash: -250, rep: 4 }], b: ['拜託他撐一下', '他把「微糖」全部聽成「全糖」。', { rep: -5 }] },
  { t: '有人一次訂四十杯，但要分四十張單。', a: ['接', '手快斷了，錢是真的。', { cash: 700, rep: 1 }], b: ['建議他統一口味', '他說那算了，後來又回來了。', { cash: 350 }] },
  { t: '網紅說可以免費幫你拍影片，只要喝到飽。', a: ['好', '他喝了十一杯。影片裡你的店出現兩秒。', { cash: -160, rep: 8 }], b: ['不用了', '他去了隔壁。隔壁現在有點後悔。', { rep: 1 }] },
  { t: '冰塊機壞了。', a: ['叫人來修', '師傅看了一眼，拍了一下，好了。收八百。', { cash: -800 }], b: ['去超商買冰塊', '超商店員說你今天是第四次。', { cash: -350, rep: -4 }] },
  { t: '小朋友拿著十元，問可以買什麼。', a: ['給他一杯冬瓜茶', '他媽媽是附近學校的老師，班級團購來了。', { cash: 400, rep: 4 }], b: ['給他一根吸管', '他很開心，拿來吹泡泡。', { rep: 2 }] },
  { t: '你發現菜單上把「冬瓜」印成「多瓜」。', a: ['重印', '重印的那張「檸檬」少了木。', { cash: -200, rep: 1 }], b: ['改成新品名', '「多瓜茶」賣得比冬瓜茶好。', { rep: 3, cash: 180 }] },
  { t: '房東經過，說你生意不錯。', a: ['說沒有啦都在賠', '他點點頭，沒有漲租。', { rep: 0 }], b: ['請他喝一杯', '他把隔壁空的倉庫借你放茶葉。', { cash: 220, rep: 1 }] },
  { t: '有人問：「你們的水是什麼水？」', a: ['「過濾水。」', '他說很誠實，買了兩杯。', { cash: 100, rep: 2 }], b: ['「山泉水。」', '他問哪一座山。你說了一座不存在的山。', { rep: -4 }] },
  { t: '附近公司停電，一群人走下來。', a: ['每杯折五元', '他們決定每週四都停電。', { cash: 450, rep: 5 }], b: ['照原價', '一樣大排長龍，畢竟真的很熱。', { cash: 650 }] },
  { t: '你自己調了一款新飲料，喝起來像中藥。', a: ['取名「養生」上架', '長輩族群大量湧入。', { cash: 500, rep: 3 }], b: ['倒掉', '水槽發出了奇怪的聲音。', { cash: -40 }] },
];
export function create(rng = Math.random) {
  const s = { v: 2, day: 1, cash: START, rep: 40, ups: [], stock: 0, cost: 14, phase: 'plan', log: [], used: [], sold: 0, menuRun: ['', 0], promoRun: ['', 0], newsUsed: [] };
  morning(s, rng); return s;
}
const from = (o, r) => { let x = r() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((x -= o[k]) < 0) return k; return Object.keys(o)[0]; };
export const weekday = (day) => (day - 1) % 7;
/** 每天早上決定天氣、原料、對手與街上的消息 */
function morning(s, r) {
  s.weather = from({ sun: 30, cloud: 30, rain: 22, cold: 13, storm: 5 }, r);
  s.says = r() < 0.8 ? s.weather : from({ sun: 1, cloud: 1, rain: 1, cold: 1 }, r); // 預報八成準
  // 原料一路慢慢漲，偶爾回跌
  if (s.day > 1) s.cost = Math.max(12, Math.min(26, s.cost + [-2, 0, 1, 1, 2, 3][Math.floor(r() * 6)]));
  const k = from({ calm: 40, sale: 22, line: 13, rest: 10, price: 15 }, r);
  s.rival = { k, price: 48 + Math.floor(r() * 9) + RIVAL[k][1] };
  const left = Object.keys(NEWS).filter((n) => !s.newsUsed.includes(n));
  s.news = r() < 0.42 && left.length ? left[Math.floor(r() * left.length)] : null;
  if (s.news) s.newsUsed.push(s.news);
}
export const cap = (s) => (s.ups.includes('sealer') ? 180 : 100);
export const unit = (s, menu) => Math.round(s.cost * MENU[menu].cost);
/** 今天各種客人大概有多少（還沒算你的店多吸引人） */
export function crowd(s) {
  const d = weekday(s.day), end = d >= 5, base = end ? { student: 16, office: 12, family: 58 } : { student: 40, office: d === 4 ? 46 : 38, family: 12 };
  if (s.news) for (const k in NEWS[s.news][1]) base[k] *= NEWS[s.news][1][k];
  return base;
}
/** 連續用同一招會膩：第二天九折，之後每天再打折 */
export const tired = (run, k) => (run[0] === k ? Math.max(0.5, 1 - [0, 0.08, 0.2, 0.32, 0.42][Math.min(4, run[1])]) : 1);
export function demand(s, { price, menu, promo }, weather = s.weather) {
  const [, flow0, heat] = WEATHER[weather], flow = s.ups.includes('app') && flow0 < 1 ? (1 + flow0) / 2 : flow0;
  const ups = (s.ups.includes('leaf') ? 6 : 0), out = {};
  const people = crowd(s), pull = (0.55 + s.rep / 90) * (s.ups.includes('sign') ? 1.12 : 1) * (1 + (PROMO[promo][2] - 1) * tired(s.promoRun, promo)) * tired(s.menuRun, menu) * (1 + MENU[menu].heat * heat);
  for (const k in people) {
    const c = CROWD[k], like = c.love === menu ? 1.35 : 0.85, fair = (p) => 1 / (1 + Math.exp((p - c.price - ups) / (c.tight * 0.55)));
    // 跟隔壁比：價差愈大，客人跑愈多
    const them = RIVAL[s.rival.k][2], share = them ? 1 / (1 + them * 0.62 * Math.exp((price - ups - s.rival.price) / (c.tight * 1.5))) : 1;
    out[k] = people[k] * flow * pull * like * fair(price) * share * 2.2;
  }
  return out;
}
/** 給玩家看的估計：照預報算，抓一個大概的範圍 */
export function guess(s, p) { const n = Object.values(demand(s, p, s.says)).reduce((a, b) => a + b, 0), r = (x) => Math.max(0, Math.round(x / 5) * 5); return [r(n * 0.75), r(n * 1.25)]; }
export const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export function buyUp(s, k) { must(s.phase === 'plan' && UPS[k] && !s.ups.includes(k) && s.cash >= UPS[k].price, '現金不夠'); s.cash -= UPS[k].price; s.ups.push(k); }
export function open(s, p, rng = Math.random) {
  const { price, prep, promo, menu } = p;
  must(s.phase === 'plan', '今天已經開店了');
  must(Number.isInteger(price) && price >= 25 && price <= 95 && Number.isInteger(prep) && prep >= 0 && prep <= 180 && PROMO[promo] && MENU[menu], '計畫怪怪的');
  const each = unit(s, menu), spend = prep * each + PROMO[promo][1], have = s.stock + prep;
  must(spend <= s.cash, '現金不夠備這麼多料');
  const by = demand(s, p), k = 0.9 + rng() * 0.2, want = Math.round(total(by) * k), sold = Math.min(want, have, cap(s));
  const income = Math.round(sold * price * (promo === 'bogo' ? 0.76 : 1)), missed = want - sold;
  const rep = (missed > 20 ? -4 : missed > 5 ? -2 : want >= 30 ? 2 : 0) + (price > 72 ? -2 : 0) + (tired(s.menuRun, menu) < 0.85 ? -1 : 0) + (s.ups.includes('cat') ? 2 : 0);
  const best = Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
  s.stock = Math.floor((have - sold) / 2); // 沒用完的料一半要丟
  s.cash += income - spend - RENT; s.rep = Math.max(0, Math.min(100, s.rep + rep)); s.sold += sold;
  s.last = { ...p, want, sold, missed, income, spend, waste: have - sold - s.stock, rep, weather: s.weather, profit: income - spend - RENT, best, bored: tired(s.menuRun, menu) < 0.9 || (promo !== 'none' && tired(s.promoRun, promo) < 0.9) };
  s.log.push(s.last.profit);
  s.menuRun = s.menuRun[0] === menu ? [menu, s.menuRun[1] + 1] : [menu, 1];
  s.promoRun = promo === 'none' ? ['', 0] : s.promoRun[0] === promo ? [promo, s.promoRun[1] + 1] : [promo, 1];
  const left = EVENTS.map((_, i) => i).filter((i) => !s.used.includes(i)), pool = left.length ? left : EVENTS.map((_, i) => i);
  s.ev = pool[Math.floor(rng() * pool.length)]; s.used.push(s.ev);
  s.phase = 'event';
}
export function answer(s, side, rng = Math.random) {
  must(s.phase === 'event', '沒有事件');
  const [, text, e] = EVENTS[s.ev][side];
  s.cash += e.cash || 0; s.rep = Math.max(0, Math.min(100, s.rep + (e.rep || 0)));
  if (s.cash < 0) s.phase = 'bust'; else if (s.day >= DAYS) s.phase = 'end'; else { s.day++; s.phase = 'plan'; morning(s, rng); }
  return { text, eff: e };
}
export const RANKS = [[42000, '連鎖加盟總部', '有人從南部打電話來問加盟金。你還沒想過，但你報了一個價。'], [28000, '排隊名店', '隊伍繞過轉角。站在最後面的人不知道在排什麼，但他很期待。'], [16000, '巷口人氣店', '熟客一出現，你就開始做他的那杯。'], [8000, '穩穩的小店', '沒有暴富，但是每天都有人跟你說謝謝。'], [0, '有努力過的店', '你學會了封口、算帳和微笑，這些都帶得走。']];
export const rank = (cash) => RANKS.find((r) => cash >= r[0]) || RANKS.at(-1);
