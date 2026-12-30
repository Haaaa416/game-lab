import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server/server.js';
import { config, sign } from '../server/sso.js';
const KEY = 'k'.repeat(40);
async function boot(t, env = {}) {
  const srv = createServer({ dataDir: await mkdtemp(join(tmpdir(), 'moyu-')), ssoCfg: config({ SSO_SECRET: KEY, SSO_LOGIN_URL: 'https://bml.test/sso/moyu', SSO_NAME: 'BML', ...env }) });
  await new Promise((r) => srv.listen(0, r)); t.after(() => { srv.close(); srv.closeAllConnections(); }); const base = `http://127.0.0.1:${srv.address().port}`;
  const f = (p, o = {}) => fetch(base + p, { redirect: 'manual', ...o });
  const login = async (claims, h = {}) => { const r = await f(`/sso?token=${sign(KEY, claims)}`, { headers: h }); return { r, set: r.headers.getSetCookie(), cookie: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') }; };
  const put = (cookie, b, h = { 'X-Moyu': '1' }) => f('/api/me/save', { method: 'PUT', headers: { cookie, ...h }, body: JSON.stringify(b) });
  return { f, login, put };
}
const raw = (h, c, key = KEY) => { const x = sign(key, c).split('.'); if (h) x[0] = Buffer.from(JSON.stringify(h)).toString('base64url'); return x.join('.'); };
test('SSO 設定：沒填就關閉，密鑰太短或網址奇怪不給開', () => { assert.equal(config({}), null); assert.throws(() => config({ SSO_SECRET: 'short' }), /太短/); assert.throws(() => config({ SSO_SECRET: KEY, SSO_LOGIN_URL: 'javascript:alert(1)' })); assert.equal(config({ SSO_SECRET: KEY, SSO_FRAME_ORIGIN: 'https://a.test/x/y' }).frame, 'https://a.test'); });
test('SSO 通行證：正確的可以進，偽造、過期、用過、給別人的都不行', async (t) => {
  const { f, login } = await boot(t, { SSO_ISSUER: 'bml' }), ok = { sub: 'jia', name: '家<b>', iss: 'bml' };
  const { r, set, cookie } = await login(ok); assert.equal(r.status, 303); assert.equal(r.headers.get('location'), './?sso=ok'); assert.match(set[0], /HttpOnly; SameSite=Lax/); assert.ok(!/Path/i.test(set.join()));
  const me = await (await f('/api/me', { headers: { cookie } })).json(); assert.equal(me.user.name, '家<b>'); assert.match(me.user.id, /^[0-9a-f]{24}$/);
  const once = sign(KEY, ok); assert.equal((await f(`/sso?token=${once}`)).status, 303); assert.equal((await f(`/sso?token=${once}`)).status, 403);
  const now = Math.floor(Date.now() / 1e3), bad = [raw(null, ok, 'x'.repeat(40)), raw({ alg: 'none' }, ok), raw({ alg: 'none' }, ok).replace(/\.[^.]*$/, '.'), sign(KEY, { ...ok, exp: now - 60 }), sign(KEY, { ...ok, exp: now + 9999 }), sign(KEY, { ...ok, exp: undefined }), sign(KEY, { ...ok, aud: 'other' }), sign(KEY, { ...ok, iss: 'x' }), sign(KEY, { ...ok, sub: '' }), sign(KEY, { ...ok, jti: undefined }), '', 'a.b.c', '...'];
  for (const [i, b] of bad.entries()) { const x = await f(`/sso?token=${encodeURIComponent(b)}`); assert.equal(x.status, 403, `第 ${i} 個`); assert.equal(x.headers.getSetCookie().length, 0); }
  const forged = cookie.replace(/moyu_sso=[^.]+/, `moyu_sso=${Buffer.from(JSON.stringify({ u: 'a'.repeat(24), n: 'x', e: now + 999 })).toString('base64url')}`); assert.equal((await (await f('/api/me', { headers: { cookie: forged } })).json()).user, null);
});
test('SSO 存檔：各存各的、版本不對不覆蓋、別的網站不能代送', async (t) => {
  const { f, login, put } = await boot(t), a = await login({ sub: 1, name: 'A' }), b = await login({ sub: '2' }), id = async (c) => (await (await f('/api/me', { headers: { cookie: c } })).json()).user.id, ua = await id(a.cookie), ub = await id(b.cookie), save = (credits) => ({ app: 'moyu-lab', credits });
  assert.notEqual(ua, ub); assert.equal((await f('/api/me/save')).status, 401); assert.equal((await put(a.cookie, { user: ua, base: 0, save: save(1) }, {})).status, 400); assert.equal((await put(a.cookie, { user: ub, base: 0, save: save(1) })).status, 401);
  const r = await Promise.all([1, 2, 3].map((n) => put(a.cookie, { user: ua, base: 0, save: save(n) }))); assert.deepEqual(r.map((x) => x.status).sort(), [200, 409, 409]); assert.equal((await (await f('/api/me/save', { headers: { cookie: a.cookie } })).json()).rev, 1); assert.equal((await (await f('/api/me/save', { headers: { cookie: b.cookie } })).json()).save, null);
  const out = await f('/logout', { method: 'POST', headers: { 'X-Moyu': '1', cookie: a.cookie } }); assert.ok(out.headers.getSetCookie().every((c) => /Max-Age=0/.test(c)));
});
test('SSO 必須登入：沒登入轉去登入頁，cookie 被擋不會繞圈，API 也擋', async (t) => {
  const { f, login } = await boot(t, { SSO_REQUIRED: 'true', SSO_FRAME_ORIGIN: 'https://bml.test' }), r = await f('/'); assert.equal(r.status, 303); assert.equal(r.headers.get('location'), 'https://bml.test/sso/moyu'); assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'self' https:\/\/bml\.test$/);
  assert.equal((await f('/?sso=ok')).status, 401); assert.equal((await f('/api/rooms', { method: 'POST', body: '{}' })).status, 401); assert.equal((await f('/api/health')).status, 200);
  const { cookie, set } = await login({ sub: 'x' }, { 'x-forwarded-proto': 'https' }); assert.match(set[0], /SameSite=None; Secure/); assert.equal((await f('/', { headers: { cookie } })).status, 200);
});
test('SSO 沒開時一切照舊', async (t) => { const srv = createServer({ dataDir: await mkdtemp(join(tmpdir(), 'moyu-')), ssoCfg: null }); await new Promise((r) => srv.listen(0, r)); t.after(() => { srv.close(); srv.closeAllConnections(); }); const u = `http://127.0.0.1:${srv.address().port}`; assert.deepEqual(await (await fetch(u + '/api/me')).json(), { sso: false }); assert.equal((await fetch(u + '/sso?token=x')).status, 404); assert.equal((await fetch(u + '/')).status, 200); });
