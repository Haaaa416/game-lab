import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { createServer } from '../server/server.js';
import { Rooms, cleanPlayer } from '../server/rooms.js';
import { RULES } from '../public/js/rules/index.js';

async function boot(t) {
  const srv = createServer({ dataDir: await mkdtemp(join(tmpdir(), 'moyu-')), rooms: new Rooms({ botDelay: 0 }) });
  await new Promise((r) => srv.listen(0, r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const post = async (p, b) => { const r = await fetch(base + 'api/' + p, { method: 'POST', body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
  const listen = async (r, on) => {
    const res = await fetch(`${base}api/rooms/${r.code}/events?token=${r.token}`);
    (async () => {
      let buf = '';
      try { for await (const c of res.body) { buf += Buffer.from(c).toString(); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2); if (l.startsWith('data: ')) on(JSON.parse(l.slice(6))); } } } catch { /* 伺服器關閉 */ }
    })();
  };
  return { base, post, listen };
}

test('兩人連線五子棋：下棋、擋掉不合法的操作、對手離開判勝', async (t) => {
  const { post, listen } = await boot(t);
  const a = await post('rooms', { game: 'gomoku', player: { name: '甲' } });
  const b = await post(`rooms/${a.code}/join`, { player: { name: '乙' } });
  let va, vb;
  await listen(a, (m) => { va = m; }); await listen(b, (m) => { vb = m; });
  assert.equal((await post(`rooms/${a.code}/start`, { token: b.token })).status, 400);
  assert.equal((await post(`rooms/${a.code}/start`, { token: a.token })).status, 200);
  assert.equal((await post(`rooms/${a.code}/move`, { token: b.token, move: { p: 1 } })).status, 400);
  assert.equal((await post(`rooms/${a.code}/move`, { token: 'x', move: { p: 1 } })).status, 400);
  assert.equal((await post(`rooms/${a.code}/move`, { token: a.token, move: { p: 112 } })).status, 200);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(vb.view.b[112], 1);
  assert.equal(vb.me, 1);
  assert.ok(!JSON.stringify(vb).includes(a.token));
  // 前端用 ping 分辨「房間沒了」和「只是斷線」
  assert.equal((await post(`rooms/${a.code}/ping`, { token: b.token })).status, 200);
  assert.equal((await post('rooms/ZZZZ/ping', { token: b.token })).status, 400);
  await post(`rooms/${a.code}/leave`, { token: b.token });
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(va.view.over.winners, [0]);
});

for (const game of ['mahjong', 'bigtwo', 'redten', 'sevens']) test(`兩位真人加兩個電腦打完一場 ${game}，且看不到別人的牌`, { timeout: 60e3 }, async (t) => {
  const { post, listen } = await boot(t), R = RULES[game];
  const a = await post('rooms', { game, player: { name: '甲' } });
  const b = await post(`rooms/${a.code}/join`, { player: { name: '乙' } });
  const done = [a, b].map((p) => new Promise((ok, no) => listen(p, async (m) => {
    const v = m.view;
    if (!v) return;
    if (v.over) return ok(v.over);
    if (v.phase !== 'between' && v.hands.some((h, i) => h && i !== m.me)) no(new Error('洩漏手牌'));
    const mine = game === 'mahjong' ? v.legal.length : R.actors(v).includes(m.me);
    // 牌局結束、伺服器關閉時可能還有一步在路上，忽略它；真的送不出去的話牌局打不完，測試會逾時失敗
    if (mine) await post(`rooms/${a.code}/move`, { token: p.token, move: R.bot(v, m.me) }).catch(() => {});
  })));
  await post(`rooms/${a.code}/start`, { token: a.token });
  // 測試的動作量遠高於真人，節流上限若先擋下，45 秒時限會由電腦代打而逾時
  const [x, y] = await Promise.all(done);
  assert.deepEqual(x, y);
});

test('存檔碼：存、取、拒絕怪東西', async (t) => {
  const { post, base } = await boot(t);
  const { code } = await post('saves', { app: 'moyu-lab', credits: 7 });
  assert.equal((await (await fetch(`${base}api/saves/${code}`)).json()).credits, 7);
  assert.equal((await fetch(`${base}api/saves/aaaaaaaaaaaa`)).status, 404);
  assert.equal((await post('saves', { hi: 1 })).status, 400);
});
test('不能讀到 public 以外的檔案', async (t) => {
  const { base } = await boot(t);
  const port = new URL(base).port;
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2fserver/server.js', '/%00']) {
    const status = await new Promise((r) => http.get({ port, path }, (res) => { res.resume(); r(res.statusCode); }));
    assert.ok(status >= 400, path);
  }
});
test('玩家名字與頭像會清理', () => {
  assert.equal(cleanPlayer({ name: 'a'.repeat(50) }).name.length, 12);
  assert.equal(cleanPlayer({ img: 'https://evil/x.png' }).img, '');
  assert.equal(cleanPlayer({ img: 'data:image/svg+xml;base64,AAAA' }).img, '');
  assert.equal(cleanPlayer({ img: 'sprite:cat' }).img, 'sprite:cat');
});
