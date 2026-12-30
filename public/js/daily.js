// 今日推薦：每天三門課，從不同分類各挑一門。完成一門加學分，三門全修再加一筆。
import { db, update, today, finishers } from './store.js';
import { GAMES, CATS } from './catalog.js';
import { award } from './ui.js';
import { burst } from './fx.js';
import { hash, seeded, shuffle } from './rules/util.js';
export const EACH = 5, ALL = 10;
export function picks(day = today()) {
  const r = seeded(hash('daily' + day));
  return shuffle(Object.keys(CATS), r).slice(0, 3).map((c) => { const g = GAMES.filter((x) => x.cat === c && x.id !== 'fortune' && !x.group); return g[Math.floor(r() * g.length)]; });
}
export const state = () => (db.daily.day === today() ? db.daily : { ...db.daily, day: today(), done: [] });
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** 連續幾天三門全修（今天還沒修完時，昨天有修完就還算數） */
export const streak = () => (db.daily.full === today() || db.daily.full === yesterday() ? db.daily.streak || 0 : 0);
finishers.add((id) => {
  const g = picks().find((x) => x.id === id), s = state();
  if (!g || s.done.includes(id)) return;
  const done = [...s.done, id], full = done.length === 3;
  const n = full ? streak() + 1 : streak();
  update((d) => { d.daily = { day: today(), done, full: full ? today() : d.daily.full, streak: n }; });
  award(EACH, `今日推薦：${g.name}`);
  if (full) { award(ALL + Math.min(10, n), `三門全修，連續第 ${n} 天`); burst(2); }
});
