// 還沒串好之前，用這個產生一個測試登入連結：npm run sso-link -- 帳號 名字
import { sign } from './sso.js';
const [sub = 'test', name = '測試員'] = process.argv.slice(2), { SSO_SECRET, SSO_ISSUER, PORT = 8080 } = process.env;
if (!SSO_SECRET) { console.log('請先在 .env 設定 SSO_SECRET'); process.exit(1); }
console.log(`60 秒內打開（只能用一次）：\nhttp://localhost:${PORT}/sso?token=${sign(SSO_SECRET, { sub, name, ...(SSO_ISSUER ? { iss: SSO_ISSUER } : {}) })}`);
