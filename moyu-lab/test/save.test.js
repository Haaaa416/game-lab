import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
/** 假的 localStorage，載入一份全新的 store.js */
let n = 0;
const boot = async (box) => { globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { if (box.full && k !== 'moyu-lab-save') throw Error('full'); box[k] = String(v); }, removeItem: (k) => { delete box[k]; } }; const m = await import(`../public/js/store.js?${n++}`); return m; };
const has = (big, small, at = '') => { if (small && typeof small === 'object') for (const k of Object.keys(small)) { assert.ok(big && k in big, `更新後少了 ${at}.${k}`); has(big[k], small[k], `${at}.${k}`); } else assert.equal(big, small, `更新後變了 ${at}`); };
const old = JSON.parse(await readFile(new URL('./fixtures/save-v1.json', import.meta.url), 'utf8'));
test('更新：舊存檔的每一個欄位都還在', async () => { const m = await boot({ 'moyu-lab-save': JSON.stringify(old) }); has(m.db, old); m.save(); has(JSON.parse(localStorage.getItem('moyu-lab-save')), old); });
test('更新：看不懂的東西也留著，接不上的收到 old', async () => {
  const m = await boot({ 'moyu-lab-save': JSON.stringify({ ...old, future: { a: [1] }, own: [...old.own, 'hat99'], fun: { ...old.fun, later: 3 }, saves: { shop: { day: 9 }, newgame: { x: 1 } } }) });
  assert.deepEqual(m.db.future, { a: [1] }); assert.ok(m.db.own.includes('hat99')); assert.equal(m.db.fun.later, 3); assert.deepEqual(m.db.saves, { newgame: { x: 1 } }); assert.deepEqual(m.db.old, { shop: { day: 9 } });
  assert.equal({}.polluted, undefined); assert.equal(Object.getPrototypeOf(m.normalize(JSON.parse('{"app":"moyu-lab","__proto__":{"polluted":1},"constructor":{"a":1}}'))), Object.prototype);
});
test('備份：每天一份、壞掉時自動救回、可以換回去再換回來', async () => {
  const box = { 'moyu-lab-save': JSON.stringify(old) }; let m = await boot(box); assert.equal(m.backups().length, 1); m.update((d) => { d.credits = 99; }); m = await boot(box); assert.equal(m.backups().length, 1); assert.equal(JSON.parse(m.backups()[0].data).credits, old.credits);
  assert.ok(m.restore(0)); assert.equal(m.db.credits, old.credits); assert.ok(m.restore(0)); assert.equal(m.db.credits, 99);
  box['moyu-lab-backup'] = JSON.stringify(['2026-01-03', '2026-01-02', '2026-01-01'].map((day) => ({ day, data: JSON.stringify(old) }))); m = await boot(box); assert.deepEqual(m.backups().map((b) => b.day).slice(1), ['2026-01-03', '2026-01-02']);
  box['moyu-lab-save'] = '{"app":"moyu-lab","cre'; m = await boot(box); assert.equal(m.db.credits, 99); assert.equal(box['moyu-lab-broken'], '{"app":"moyu-lab","cre');
  m.reset(); assert.equal(m.backups().length, 0); m = await boot({ 'moyu-lab-save': JSON.stringify(old), full: true }); assert.equal(m.db.credits, old.credits); assert.ok((m.save(), m.persistent)); delete globalThis.localStorage;
});
