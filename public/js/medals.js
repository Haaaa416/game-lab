// 迷因成就。有些看紀錄自動解鎖，有些要做特定的蠢事（mark）。想加新的，往 MEDALS 加一筆。
import { db, update, today, onChange, finishers } from './store.js';
import { toastNow, toast, sfx } from './ui.js';
import { GAMES } from './catalog.js';
import { LIVE } from './solo/laughs.js';
const S = (d, g, k = 'play') => d.stats[g]?.[k] || 0, played = (d) => GAMES.filter((g) => S(d, g.id) || S(d, g.id, 'win') || S(d, g.id, 'best')).length, total = (d) => GAMES.reduce((n, g) => n + (S(d, g.id) || S(d, g.id, 'win')), 0);
/** [代號, 名稱, 解鎖後的說明, 還沒解鎖時的提示, 看紀錄的條件（沒有就是要做特定的事）] */
export const MEDALS = [
  ['first', '初次摸魚', '完成第一場。回不去了。', '隨便玩完一場', (d) => total(d) >= 1],
  ['ten', '到處旁聽', '玩過 10 款不同的。你什麼都想試試看。', '多逛幾門課', (d) => played(d) >= 10],
  ['half', '選修超過上限', '玩過 25 款不同的。系辦想找你談談。', '再多逛一點', (d) => played(d) >= 25],
  ['all', '全部都修過了', '每一款都碰過。你比作者還熟。', '一款都不要漏', (d) => GAMES.filter((g) => !g.group).every((g) => S(d, g.id) || S(d, g.id, 'win') || S(d, g.id, 'best') || g.id === 'fortune')],
  ['p50', '魚都認得你', '總共玩了 50 場。', '場次會說話', (d) => total(d) >= 50],
  ['p200', '魚開始擔心你', '總共玩了 200 場。牠們開了會。', '真的很多場', (d) => total(d) >= 200],
  ['rich', '學分大戶', '身上有 100 學分，捨不得花。', '存起來', (d) => d.credits >= 100],
  ['broke', '月光族', '賺過 20 學分以上，現在剩 0。', '花光光', (d) => d.earned >= 20 && d.credits === 0],
  ['muyu', '一輪圓滿', '木魚敲滿 108 下。', '敲', (d) => S(d, 'muyu', 'hits') >= 108],
  ['muyu2', '木魚想請假', '木魚敲滿 1,000 下。牠也是魚。', '一直敲', (d) => S(d, 'muyu', 'hits') >= 1000],
  ['laugh', '笑點很低', '對十則冷笑話笑了。', '多笑幾次', (d) => d.fun.likes.length >= 10],
  ['laugh2', '笑到沒庫存', '每一則都說好笑。你人真好。', '全部都覺得好笑', (d) => LIVE.every((n) => d.fun.likes.includes(n))],
  ['wall', '沒有感情的機器', '不破防挑戰拿到滿分 100。你還好嗎？', '不要有感覺', (d) => S(d, 'guard', 'best') >= 100],
  ['talk', '聽得太懂', '人話翻譯機全對。這是職業傷害。', '每一句都聽懂', (d) => S(d, 'talk', 'best') >= 8],
  ['report', '報告量產機', '產生了 10 份進度報告。實際進度不明。', '報告寫多一點', (d) => S(d, 'report') >= 10],
  ['excuse', '慣犯', '鑑定了 10 個藉口。', '多編幾個理由', (d) => S(d, 'excuse') >= 10],
  ['paper', '終於上了', '論文被接受。截圖了嗎？', '把論文投上去', (d) => S(d, 'paper', 'win') >= 1],
  ['paper5', '著作等身（虛構）', '上了 5 篇論文，全部都不能寫進履歷。', '一直投上去', (d) => S(d, 'paper', 'win') >= 5],
  ['meet', '倖存者', '活著走出 meeting。', '撐到最後', (d) => S(d, 'meeting', 'win') >= 1],
  ['grad', '畢業了嗎', '在學海生存記看到第一個結局。', '唸到最後', (d) => d.endings.length >= 1],
  ['grad5', '重讀五次', '收集 5 種結局。你是不是很想念學校？', '再唸一次', (d) => d.endings.length >= 5],
  ['lose', '屢敗屢戰', '同一款玩了 5 場，一場都沒贏。精神可佩。', '輸也是一種堅持', (d) => ['xiangqi', 'chess', 'gomoku', 'othello', 'connect4', 'darkchess', 'mahjong', 'bigtwo', 'sevens', 'redten'].some((g) => S(d, g) >= 5 && !S(d, g, 'win'))],
  ['streak', '出席率滿分', '今日推薦連續 3 天全修。', '每天都來', (d) => (d.daily.streak || 0) >= 3],
  ['streak7', '比上課還認真', '今日推薦連續 7 天全修。老師會哭。', '真的每天都來', (d) => (d.daily.streak || 0) >= 7],
  ['clone', '分身乏術', '有三個以上的角色。', '自己跟自己當同學', (d) => d.chars.length >= 3],
  ['fate', '迷信但禮貌', '抽了 7 天的運勢。', '相信命運', (d) => (d.fortune.days || 0) >= 7],
  ['dead', '死線收集者', '同時有三個倒數。', '期限越多越好', (d) => d.fun.days.length >= 3],
  // 以下要在對的時間、做對的蠢事
  ['night', '實驗室的燈還亮著', '凌晨兩點到五點還在玩。去睡覺。', '很晚很晚的時候'], ['monday', '星期一症候群', '星期一早上就在這裡。', '一週的開始'], ['friday', '提早下班', '星期五下午四點以後，心已經不在了。', '週末前夕'], ['lunch', '午休時間', '中午十二點到一點玩的，這完全合理。', '合法的時間'], ['xmas', '聖誕夜在這裡', '12 月 24 或 25 日還來陪魚。聖誕快樂。', '某個節日'], ['newyear', '新年第一摸', '1 月 1 日就來了。今年也請多指教。', '新的開始'],
  ['wrong', '點錯了', '進去不到四秒就跑掉。', '反悔得很快'], ['idle', '開了但是什麼都沒做', '在首頁發呆三分鐘。這也是休息。', '什麼都不要做'], ['logo', '一直按左上角', '連續按了十次。它就是回首頁，沒有別的。', '那個字好像可以按'], ['mute', '圖書館模式', '關掉音效。你在很安靜的地方，對吧？', '安靜一點'], ['quiet', '不要再戳我了', '關掉了突襲破防。我們懂。', '拒絕被戳'],
  ['away', '去開會回來了', '離開分頁半小時以上又回來。會開得怎麼樣？', '離開，然後回來'], ['crack', '連續破防五次', '不破防挑戰連續五句都破防。抱一下。', '全部都中'], ['liar', '一聽就是假的', '藉口的可信度不到 10%。', '編得離譜一點'], ['serious', '本所不鑑定', '說了一個不能開玩笑的理由。', '有些事是認真的'], ['mia', '遲到的人生', '設了一個已經過去的倒數。', '時間是相對的'], ['fickle', '選擇困難', '隨機加選按了五次還沒決定。', '一直隨機'], ['host', '主揪', '開了一個房間。揪人的人最辛苦。', '把大家找來'], ['midmeet', '會議中玩會議', '上班時間玩 meeting 生存戰。', '很有臨場感'],
];
export const REWARD = 2;
const queue = new Set(); let timer = 0;
function give() {
  timer = 0; const got = [...queue].filter((id) => !db.fun.medals[id]); queue.clear(); if (!got.length) return;
  const n = got.length * REWARD; update((d) => { for (const id of got) d.fun.medals[id] = today(); d.credits += n; d.earned += n; });
  const names = got.map((id) => MEDALS.find((m) => m[0] === id)[1]); sfx('win'); (got.length > 2 ? toastNow : toast)(got.length > 2 ? `一次解鎖 ${got.length} 個成就，＋${n} 學分` : `成就解鎖：${names.join('、')}　＋${n} 學分`);
}
const later = () => { timer ||= setTimeout(give, 400); };
/** 做了特定的事 */
export function mark(id) { if (id === 'late') id = 'mia'; if (!db.fun.medals[id]) { queue.add(id); later(); } }
export const check = () => { for (const [id, , , , test] of MEDALS) if (test && !db.fun.medals[id] && test(db)) { queue.add(id); later(); } };
onChange(check);
/** 玩完一場時看時間 */
export function clockMarks(d = new Date()) {
  const h = d.getHours(), w = d.getDay(), md = `${d.getMonth() + 1}/${d.getDate()}`, o = [];
  if (h >= 2 && h < 5) o.push('night'); if (w === 1 && h >= 6 && h < 12) o.push('monday'); if (w === 5 && h >= 16) o.push('friday'); if (h === 12) o.push('lunch'); if (md === '12/24' || md === '12/25') o.push('xmas'); if (md === '1/1') o.push('newyear'); return o;
}
finishers.add((id) => { clockMarks().forEach(mark); const d = new Date(); if (id === 'meeting' && d.getDay() % 6 && d.getHours() >= 9 && d.getHours() < 18) mark('midmeet'); });
// 換頁時的蠢事
let page = null, since = 0, idle = 0, left = 0;
export function moved(to) { if (page && page !== to && GAMES.some((g) => g.id === page) && Date.now() - since < 4000 && since) mark('wrong'); page = to; since = Date.now(); clearTimeout(idle); if (!to) idle = setTimeout(() => mark('idle'), 18e4); }
for (const e of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener?.(e, () => { if (page === '') { clearTimeout(idle); idle = setTimeout(() => mark('idle'), 18e4); } }, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); clearTimeout(idle); } else if (left && Date.now() - left > 18e5) mark('away'); });
setTimeout(check, 1500);
