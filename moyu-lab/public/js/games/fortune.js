import { h, put, award, sfx, copy, avatar } from '../ui.js';
import { db, update, me, today } from '../store.js';
import { hash, seeded } from '../rules/util.js';
import { ROLES } from '../solo/grad-core.js';
import { GAMES } from '../catalog.js';
const LEVEL = [['大吉', '今天連印表機都會聽你的。', 10], ['中吉', '會議有機會提早結束，提早四分鐘。', 22], ['小吉', '便當店多給你半顆滷蛋。', 26], ['吉', '平平安安，沒有人在群組標記你。', 24], ['末吉', '電梯會來，但是先往上。', 12], ['凶', '你的傘在實驗室，你在家，外面在下雨。', 5], ['大吉（反過來的）', '籤紙拿反了，仔細看其實是「再睡一下」。', 1]];
const YES = ['喝水', '準時下班', '把椅子往後躺五度', '午睡二十分鐘', '跟貓打招呼', '走路去買飲料', '點沒點過的便當', '把分頁關到剩十個', '打一圈麻將', '傳訊息給很久沒聯絡的朋友', '換一條路回家', '早點睡，真的', '買那個想很久的小東西', '把桌面整理到看得見桌面'];
const NO = ['開信箱', '回「收到，馬上處理」', '在睡前想起國中的事', '相信「很快就好」', '跟香腸攤比大小', '半夜看美食影片', '說「今天好像蠻閒的」', '更新作業系統', '問「還有人有問題嗎」', '站著吃完一整包洋芋片', '覺得自己記得住所以不用寫下來', '在週五下午五點打開新檔案', '打開昨天的程式碼', '答應下星期的事'];
const ITEM = ['半乾的螢光筆', '不知道是誰的雨傘', '超商集點貼紙', '最後一張便利貼', '還有一格電的行動電源', '去年的發票', '沒有蓋子的保溫杯', '會發出聲音的椅子', '三天前的香蕉', '一顆很圓的石頭', '備用拖鞋', '微糖少冰'];
const COLOR = [['泳池藍', '#19b3c6'], ['便當盒紅', '#c23b22'], ['芒果黃', '#ffd23f'], ['抹茶綠', '#8fbf5a'], ['粉圓黑', '#2b1f1a'], ['芋頭紫', '#a08cc0'], ['柏油灰', '#7c868a']];
const LINE = ['今天的你，比昨天多活了一天，很厲害。', '沒有進度也是一種進度，叫做沉澱。', '該來的會來，不該來的會寄信來。', '能睡著的人，沒有什麼過不去。', '慢慢來，比較快；不來，最快。', '有些問題放著，就會變成別人的問題。', '如果不知道要做什麼，先去裝水。', '你已經很努力了，剩下的交給宇宙和存檔。', '今天的煩惱，三年後會變成聚餐的笑話。', '勇敢一點，把那個分頁關掉。'];

const TIP = {
  ug: ['今天的早八會點名。', '坐第三排的人今天不會被叫到。', '分組報告會遇到有回訊息的組員。', '選課系統今天對你特別溫柔。', '影印店沒有排隊。'],
  ms: ['meeting 會提早結束。', '今天寫的字，明天不會刪。', '程式會動，不要問為什麼。', '受試者會準時到。', '老師今天的「小修」真的是小修。'],
  phd: ['審查意見今天不會來，好好吃飯。', '沒有人會問你什麼時候畢業。', '今天遇到的 Reviewer 2 心情很好。', '那張圖第一次就畫對了。', '冰箱裡的東西還沒過期。'],
  pd: ['合約的事有人記得。', '收件匣會有一封好消息。', '報帳一次就過。', '今天有人會認真讀你的論文。', '面試的學校餐廳很好吃。'],
};
export const tip = (day, id, role) => TIP[role][hash(`${day}|${id}|${role}`) % 5];
export function draw(day, id) {
  const r = seeded(hash(day + '|' + id)), pick = (a, n) => { const p = [...a], o = []; while (o.length < n) o.push(p.splice(Math.floor(r() * p.length), 1)[0]); return o; };
  let x = r() * 100, lv = LEVEL[0];
  for (const l of LEVEL) { lv = l; if ((x -= l[2]) < 0) break; }
  const game = pick(GAMES.filter((g) => g.id !== 'fortune'), 1)[0];
  return { lv, yes: pick(YES, 3), no: pick(NO, 3), item: pick(ITEM, 1)[0], color: pick(COLOR, 1)[0], line: pick(LINE, 1)[0], num: 1 + Math.floor(r() * 99), game };
}
export function mount(root) {
  const el = h('div.wrap.page.g-fortune'), day = today(); root.append(el);
  let t = null;
  function show() {
    const f = draw(day, me().id), [y, m, d] = day.split('-');
    put(el, h('div.slip', h('div.sliptop', h('span', `${y} 年 ${+m} 月 ${+d} 日`), h('span', `第 ${f.num} 籤`)), avatar(me().img, 72), h('h1', f.lv[0]), h('p.lead', f.lv[1]),
      h('div.yn', h('div', h('b.yes', '宜'), f.yes.map((x) => h('span', x))), h('div', h('b.no', '忌'), f.no.map((x) => h('span', x)))),
      h('p', '幸運物：', h('b', f.item), '　幸運色：', h('i.dot', { style: { background: f.color[1] } }), h('b', f.color[0])), h('p', h('b', `給${ROLES[me().role].name}的你：`), tip(day, me().id, me().role)), h('p.line', f.line)),
    h('div.row.center', h('a.btn.primary', { href: '#' + f.game.id }, `今日幸運課程：${f.game.name}`), h('button', { onclick: () => copy(`【摸魚研究所 今日運勢】${day}\n${me().name}：${f.lv[0]}，${f.lv[1]}\n宜：${f.yes.join('、')}\n忌：${f.no.join('、')}\n幸運物：${f.item}`) }, '複製給朋友')),
    h('p.dim.center', `累積抽籤 ${db.fortune.days} 天。每個角色每天的籤都是固定的，純屬娛樂。`));
  }
  if (db.fortune.last === day) show();
  else put(el, h('div.shake', h('h1', '今日運勢'), h('p.lead', '心裡想著一件事，然後搖一下。'), h('button.tube', { 'aria-label': '搖籤筒', onclick: (e) => {
    if (t) return;
    e.currentTarget.classList.add('go'); sfx('hit');
    t = setTimeout(() => { update((d) => { d.fortune = { days: d.fortune.days + 1, last: day }; }); sfx('win'); award(1, '今日簽到'); show(); }, 1100);
  } }, h('span.sticks', [0, 1, 2, 3, 4].map(() => h('i'))), h('span.can', '籤')), h('p.dim', '點一下籤筒')));
  return () => clearTimeout(t);
}
