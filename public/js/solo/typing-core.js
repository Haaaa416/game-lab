// 打字防禦戰：信件往下掉，打出回覆就能擊退。y 從 0 到 100，到底就塞進信箱。
import { norm } from '../rules/words.js';
/** [寄件人, 主旨, 要打的回覆] */
export const ZH = [['老師', '這週有進度嗎', '有的'], ['老師', '等一下來找我', '好的老師'], ['老師', '這張圖再改一下', '馬上改'], ['老師', '你在實驗室嗎', '在路上'], ['助理', '請補簽名', '收到'], ['助理', '表單又改版了', '了解'], ['助理', '你漏填一格', '抱歉'], ['學長', '幫我看一下機器', '沒問題'], ['學長', '你的東西擋到路了', '馬上搬'], ['學姐', '要不要一起訂飲料', '要'], ['學姐', '半糖還是微糖', '微糖去冰'], ['同學', '作業寫了嗎', '還沒'], ['同學', '借我看筆記', '拿去'], ['組員', '我做不完了', '加油'], ['組員', '誰要上台報告', '不是我'], ['媽媽', '有吃飯嗎', '有吃'], ['媽媽', '什麼時候回家', '這週末'], ['系辦', '繳交資料提醒', '已繳交'], ['系辦', '教室改到五樓', '謝謝通知'], ['圖書館', '您的書已逾期', '我錯了'], ['研討會', '截稿最後一天', '再寬限一下'], ['廠商', '報價單請確認', '太貴了'], ['房東', '這個月房租', '已匯款'], ['室友', '誰吃了我的布丁', '不知道'], ['審稿人', '請補做實驗', '感謝建議'], ['同事', '開個短會', '有多短'], ['受試者', '我可以改時間嗎', '可以的'], ['學校', '校務系統維護', '又來了'], ['朋友', '今晚唱歌', '走啊'], ['朋友', '你還活著嗎', '勉強']];
export const EN = [['Prof.', 'Any progress?', 'yes'], ['Prof.', 'Come see me', 'on my way'], ['Prof.', 'Fix this figure', 'will do'], ['Prof.', 'Where are you?', 'in the lab'], ['Office', 'Sign the form', 'done'], ['Office', 'New form again', 'noted'], ['Editor', 'Due today', 'one more day'], ['Editor', 'Revision needed', 'thank you'], ['Reviewer 2', 'I disagree', 'good point'], ['Reviewer 2', 'Cite my paper', 'of course'], ['Co-author', 'Any comments?', 'looks good'], ['Co-author', 'Final version?', 'not yet'], ['Friend', 'Lunch?', 'sure'], ['Friend', 'You alive?', 'barely'], ['Mom', 'Did you eat?', 'i did'], ['Library', 'Book overdue', 'my bad'], ['Vendor', 'New quote', 'too much'], ['IT', 'Password expired', 'again'], ['Landlord', 'Rent is due', 'sent'], ['Roommate', 'My pudding?', 'not me'], ['Team', 'Quick call?', 'how quick'], ['Conference', 'Submit now', 'almost'], ['Subject 07', 'Can I reschedule?', 'no problem'], ['Admin', 'Room changed', 'thanks']];
const BOSS = { zh: [['審稿人 2', '第三輪意見', '感謝審稿人寶貴的意見'], ['老師', '我們聊一下未來', '我會更努力的'], ['系主任', '貴實驗室太吵', '真的非常抱歉']], en: [['Reviewer 2', 'Third round', 'we thank the reviewer'], ['Prof.', 'About your future', 'i will work harder']] };
const SPAM = [['國際期刊', '尊敬的教授您好'], ['得獎通知', '您是第一百萬名'], ['超值優惠', '最後三小時'], ['陌生王子', '我有一筆遺產']];
export const create = (lang = 'zh') => ({ lang, t: 0, mails: [], id: 0, life: 5, score: 0, combo: 0, top: 0, kills: 0, lv: 1, next: 0.6, wait: true, over: false, ev: [], typed: 0 });
function spawn(s, rng) {
  const lane = [0, 1, 2].filter((k) => !s.mails.some((m) => m.lane === k && m.y < 24)); if (!lane.length) { s.next = 0.4; return; }
  const boss = s.kills > 0 && s.kills % 12 === 0 && s.lastBoss !== s.kills, spam = !boss && s.lv > 1 && rng() < 0.12; let from, subj, word = '';
  if (boss) { s.lastBoss = s.kills; const l = BOSS[s.lang]; [from, subj, word] = l[Math.floor(rng() * l.length)]; } else if (spam) [from, subj] = SPAM[Math.floor(rng() * SPAM.length)]; else { const used = s.mails.map((m) => m.word), l = (s.lang === 'zh' ? ZH : EN).filter((x) => !used.includes(x[2])); [from, subj, word] = l[Math.floor(rng() * l.length)]; }
  const len = [...word].length, slow = s.lang === 'zh' ? len * 1.1 : len * 0.42; // 越長的信掉得越慢
  s.mails.push({ id: s.id++, from, subj, word, lane: lane[Math.floor(rng() * lane.length)], y: 0, v: 100 / (Math.max(6, 14 - s.lv * 0.8) + slow + (boss ? 4 : 0)), kind: boss ? 'boss' : spam ? 'spam' : '' });
  s.next = Math.max(1.3, 3.9 - s.lv * 0.26);
}
export function step(s, dt, rng = Math.random) {
  if (s.over) return; s.t += dt; if ((s.next -= dt) <= 0 || !s.mails.some((m) => m.kind !== 'spam')) spawn(s, rng);
  // 第一封會停在半路等你打完，讓人先看懂要打哪裡
  if (s.wait && s.mails.length) { const m = s.mails[0]; s.next = Math.max(s.next, 1); m.y = Math.min(42, m.y + m.v * 2.2 * dt); return; }
  for (const m of s.mails) m.y += m.v * dt;
  for (const m of s.mails.filter((x) => x.y >= 100)) { if (m.kind !== 'spam') { s.life -= m.kind === 'boss' ? 2 : 1; s.combo = 0; s.ev.push(['miss', m]); } }
  s.mails = s.mails.filter((m) => m.y < 100); if (s.life <= 0) { s.life = 0; s.over = true; }
}
/** 現在該打哪一封：正在打的那封，沒有的話就是最下面的 */
export function aim(s, text) { const t = norm(text), l = s.mails.filter((m) => m.word).sort((a, b) => b.y - a.y); return (t && l.find((m) => norm(m.word).startsWith(t))) || l[0] || null; }
/** 打的字對得上哪一封就擊退哪一封（一樣的先打最下面的） */
export function type(s, text) {
  const t = norm(text), m = s.mails.filter((x) => x.word && norm(x.word) === t).sort((a, b) => b.y - a.y)[0]; if (!t || !m || s.over) return null;
  s.wait = false; s.mails = s.mails.filter((x) => x !== m); s.combo++; s.top = Math.max(s.top, s.combo); s.kills++; s.typed += [...m.word].length; s.lv = 1 + Math.floor(s.kills / 8);
  const pts = [...m.word].length * (s.lang === 'zh' ? 5 : 2) * (m.kind === 'boss' ? 2 : 1) + Math.min(20, s.combo) + Math.round((100 - m.y) / 20); s.score += pts; s.ev.push(['hit', m, pts]); return m;
}
