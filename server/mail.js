// 最小的 SMTP 寄信程式，只用 Node 內建模組。支援 465（直接 TLS）與 587（STARTTLS）。
import net from 'node:net';
import tls from 'node:tls';
import { randomBytes } from 'node:crypto';

const b64 = (s) => Buffer.from(s).toString('base64');
/** 標頭一律編碼，換行也去掉，外來文字沒辦法塞進額外的標頭 */
const header = (s) => `=?UTF-8?B?${b64(String(s).replace(/[\r\n]+/g, ' ').slice(0, 60))}?=`;
export const okEmail = (s) => typeof s === 'string' && s.length <= 100 && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(s);

/** 從環境變數讀設定；沒設定完整就回傳 null（回饋仍會存檔，只是不寄信） */
export function mailConfig(env = process.env) {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass, FEEDBACK_TO: to } = env;
  if (!host || !user || !pass || !okEmail(to)) return null;
  return { host, port: +env.SMTP_PORT || 465, user, pass: pass.replace(/\s/g, ''), to, from: okEmail(env.SMTP_FROM) ? env.SMTP_FROM : user };
}

export function sendMail(cfg, { subject, text, replyTo }, { connect } = {}) {
  return new Promise((done, fail) => {
    let sock, buf = '', wait = null, finished = false;
    const stop = (e) => { if (finished) return; finished = true; sock?.destroy(); e ? fail(e) : done(); };
    const feed = (d) => {
      buf += d;
      // 回應可能有好幾行，最後一行是「代碼 + 空白」
      const m = buf.match(/^(?:\d{3}-.*\r?\n)*(\d{3}) .*\r?\n/);
      if (m && wait) { const f = wait; wait = null; buf = buf.slice(m[0].length); f(+m[1]); }
    };
    const hook = (s) => { sock = s; s.setEncoding('utf8'); s.setTimeout(15e3, () => stop(new Error('SMTP 逾時'))); s.on('data', feed); s.on('error', stop); s.on('close', () => stop(new Error('SMTP 連線中斷'))); };
    const say = (line, want, what) => new Promise((ok) => { wait = ok; if (buf) feed(''); if (line !== null) sock.write(line + '\r\n'); }).then((code) => { if (code !== want) throw new Error(`SMTP ${what}失敗（${code}）`); });
    const hello = () => say('EHLO moyu-lab', 250, '問候');
    (async () => {
      const direct = cfg.port === 465;
      hook(connect ? connect() : direct ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host }) : net.connect(cfg.port, cfg.host));
      await say(null, 220, '連線');
      await hello();
      if (!direct && !connect) {
        // 帳密只在加密之後才送
        await say('STARTTLS', 220, '加密');
        const raw = sock;
        raw.removeAllListeners('data'); raw.removeAllListeners('close'); raw.setTimeout(0);
        buf = '';
        hook(tls.connect({ socket: raw, servername: cfg.host }));
        await hello();
      }
      await say('AUTH PLAIN ' + b64(`\0${cfg.user}\0${cfg.pass}`), 235, '登入');
      await say(`MAIL FROM:<${cfg.from}>`, 250, '寄件人');
      await say(`RCPT TO:<${cfg.to}>`, 250, '收件人');
      await say('DATA', 354, '內容');
      const head = [`From: ${header('摸魚研究所')} <${cfg.from}>`, `To: <${cfg.to}>`, okEmail(replyTo) && `Reply-To: <${replyTo}>`, `Subject: ${header(subject)}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${randomBytes(12).toString('hex')}@moyu-lab>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64'].filter(Boolean);
      await say([...head, '', ...b64(text).match(/.{1,76}/g), '.'].join('\r\n'), 250, '寄送');
      sock.write('QUIT\r\n');
      stop();
    })().catch(stop);
  });
}
