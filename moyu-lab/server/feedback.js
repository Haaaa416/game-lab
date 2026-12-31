// 玩家回饋：先寫進檔案，再寄到信箱。寄信失敗也不會弄丟內容。
import { appendFile, mkdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { must } from '../public/js/rules/util.js';
import { mailConfig, okEmail, sendMail } from './mail.js';

const MAX_FILE = 5e6;
const line = (s, n) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, n);

export function clean(b) {
  const text = String(b?.text ?? '').replace(/[^\P{Cc}\n]/gu, '').trim().slice(0, 2000);
  const score = Number.isInteger(b?.score) && b.score >= 1 && b.score <= 5 ? b.score : null;
  must(text || score, '選個分數或寫點什麼再送出');
  must(!b?.email || okEmail(b.email), '信箱格式不對，也可以留空');
  return { game: line(b?.game, 20) || '整體', kind: line(b?.kind, 20), score, text, name: line(b?.name, 12), email: b?.email || '', screen: line(b?.screen, 20) };
}
export function feedback({ dataDir, cfg = mailConfig(), send = sendMail }) {
  const file = join(dataDir, 'feedback.jsonl');
  return async (body) => {
    const f = clean(body), at = new Date();
    await mkdir(dataDir, { recursive: true });
    const size = await stat(file).then((s) => s.size, () => 0);
    must(size < MAX_FILE, '回饋信箱滿了，請直接跟作者說');
    await appendFile(file, JSON.stringify({ at: at.toISOString(), ...f }) + '\n');
    // 寄信不讓玩家等，失敗就記在伺服器紀錄裡
    if (cfg) send(cfg, {
      subject: `[摸魚研究所] ${f.game}${f.score ? ` ${f.score} 分` : ''}${f.kind ? `・${f.kind}` : ''}`, replyTo: f.email,
      text: [`遊戲：${f.game}`, `好玩程度：${f.score ? `${f.score}／5` : '沒有評分'}`, `類型：${f.kind || '沒選'}`, `玩家：${f.name || '沒留'}${f.email ? `（${f.email}）` : ''}`, `螢幕：${f.screen || '不明'}`, `時間：${at.toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' })}`, '', f.text || '（沒有留言）'].join('\n'),
    }).catch((e) => console.error('回饋寄信失敗（內容已存檔）：', e.message));
  };
}
