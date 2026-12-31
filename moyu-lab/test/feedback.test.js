import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server/server.js';
import { mailConfig, sendMail } from '../server/mail.js';
import { clean } from '../server/feedback.js';

/** 假的郵件伺服器，記下收到的指令與信件 */
async function smtp(t, reject) {
  const got = { cmd: [], mail: '' };
  const srv = net.createServer((s) => {
    let data = false, buf = '';
    s.on('error', () => {}); s.write('220 hi\r\n');
    s.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const l = buf.slice(0, i); buf = buf.slice(i + 2);
        if (data) { if (l === '.') { data = false; s.write('250 ok\r\n'); } else got.mail += l + '\n'; continue; }
        got.cmd.push(l);
        if (l.startsWith('EHLO')) s.write('250-fake\r\n250-SIZE 100\r\n250 AUTH PLAIN\r\n');
        else if (l.startsWith('AUTH')) s.write(reject ? '535 no\r\n' : '235 ok\r\n');
        else if (l === 'DATA') { data = true; s.write('354 go\r\n'); } else s.write('250 ok\r\n');
      }
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  t.after(() => srv.close());
  return { got, connect: () => net.connect(srv.address().port, '127.0.0.1') };
}
const cfg = { host: 'x', port: 465, user: 'me@example.com', pass: 'pw', to: 'to@example.com', from: 'me@example.com' };
const decode = (m) => Buffer.from(m.split('\n\n')[1], 'base64').toString();

test('寄信：內容正確，外來文字塞不進標頭', async (t) => {
  const m = await smtp(t);
  await sendMail(cfg, { subject: '好玩\r\nBcc: evil@x.com', text: '中文內容\n.\n第二行', replyTo: 'a@b.com>\r\nBcc: x@y.z' }, m);
  assert.equal(Buffer.from(m.got.cmd.find((c) => c.startsWith('AUTH')).split(' ')[2], 'base64').toString(), '\0me@example.com\0pw');
  assert.ok(m.got.cmd.includes('RCPT TO:<to@example.com>'));
  assert.ok(!/^Bcc|evil|Reply-To/m.test(m.got.mail));
  assert.equal(decode(m.got.mail), '中文內容\n.\n第二行');
});
test('寄信：登入失敗會回報錯誤，不會卡住', async (t) => {
  await assert.rejects(sendMail(cfg, { subject: 's', text: 't' }, await smtp(t, true)), /登入/);
});
test('設定不完整就不寄信', () => {
  assert.equal(mailConfig({ SMTP_HOST: 'h' }), null);
  assert.equal(mailConfig({ SMTP_HOST: 'h', SMTP_USER: 'u@x.com', SMTP_PASS: 'ab cd', FEEDBACK_TO: 't@x.com' }).pass, 'abcd');
});
test('回饋：檢查內容、存檔、寄出；寄信失敗也會存檔；太頻繁會擋', async (t) => {
  assert.throws(() => clean({})); assert.throws(() => clean({ score: 5, email: 'nope' }));
  const dir = await mkdtemp(join(tmpdir(), 'moyu-')), sent = [];
  let fail = false;
  const srv = createServer({ dataDir: dir, mail: { cfg, send: async (c, m) => { if (fail) throw new Error('測試用的失敗'); sent.push(m); } } });
  await new Promise((r) => srv.listen(0, r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const post = (b) => fetch(`http://127.0.0.1:${srv.address().port}/api/feedback`, { method: 'POST', body: JSON.stringify(b) }).then((r) => r.status);
  assert.equal(await post({ game: '暗棋', score: 5, kind: '稱讚', text: '好玩\n再加', email: 'p@x.com' }), 200);
  assert.equal(await post({}), 400);
  fail = true; assert.equal(await post({ text: '第二則' }), 200);
  assert.match(sent[0].subject, /暗棋 5 分・稱讚/); assert.match(sent[0].text, /好玩\n再加/); assert.equal(sent[0].replyTo, 'p@x.com');
  const rows = (await readFile(join(dir, 'feedback.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((r) => r.text), ['好玩\n再加', '第二則']);
  let last; for (let i = 0; i < 4; i++) last = await post({ score: 1 });
  assert.equal(last, 400);
});
