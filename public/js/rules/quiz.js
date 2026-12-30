// 搶答大賽：2–8 人同時作答，答對 10 分，越快加越多，第一個答對再 +3。
import { must, shuffle } from './util.js';
import { here, enter, finish, common, fill } from './party.js';
import { TRIVIA } from '../solo/trivia.js';
export const meta = { id: 'quiz', name: '搶答大賽', seats: 8, min: 2 };
const ASK = 14e3;
export function create(rng, opt = {}) {
  const n = opt.n || 2, s = { opt: { ...opt, rounds: opt.rounds || 12 }, n, no: -1, scores: fill(n, 0), gone: fill(n, false), hits: fill(n, 0), bag: shuffle(TRIVIA.map((_, i) => i), rng), over: null };
  next(s, rng); return s;
}
function next(s, rng) { if (here(s).length < 2) return finish(s, '其他人都離開了'); if (++s.no >= s.opt.rounds) return finish(s, `${s.opt.rounds} 題都答完了`); Object.assign(s, { q: s.bag[s.no], order: shuffle([1, 2, 3, 4], rng), picks: fill(s.n, null), gain: fill(s.n, 0), first: -1 }); enter(s, 'ask', ASK); }
const right = (s) => s.order.indexOf(1);
function show(s) { s.scores = s.scores.map((x, i) => x + s.gain[i]); enter(s, 'show', 6e3); }
const done = (s, i) => (s.phase === 'ask' ? s.picks[i] !== null : s.ready.includes(i));
export function timeout(s, rng) { if (s.over) return; if (s.phase === 'ask') show(s); else next(s, rng); }
const check = (s, rng) => { if (here(s).every((i) => done(s, i))) timeout(s, rng); };
export const actors = (s) => (s.over || s.phase !== 'ask' ? [] : s.gone.flatMap((g, i) => (g || (s.done ? s.done.includes(i) : done(s, i)) ? [] : [i])));
export const result = (s) => s.over;
export const deadline = (s) => (s.over ? 0 : s.end);
export function act(s, seat, m, rng) {
  must(!s.over && !s.gone[seat], '已經結束了');
  if (Number.isInteger(m?.a)) {
    must(s.phase === 'ask', '時間到了'); must(m.a >= 0 && m.a < 4 && s.picks[seat] === null, '已經答過了'); s.picks[seat] = m.a;
    if (m.a === right(s)) { s.hits[seat]++; s.gain[seat] = 10 + Math.round(10 * Math.max(0, s.end - Date.now()) / s.span) + (s.first < 0 ? 3 : 0); if (s.first < 0) s.first = seat; }
  } else { must(m?.ready && s.phase === 'show', '現在不能這樣做'); if (!s.ready.includes(seat)) s.ready.push(seat); }
  check(s, rng);
}
export function leave(s, seat, rng) { if (s.over) return; s.gone[seat] = true; if (here(s).length < 2) finish(s, '其他人都離開了'); else check(s, rng); }
export function view(s, seat) {
  const open = s.phase !== 'ask', t = TRIVIA[s.q];
  return { ...common(s), rounds: s.opt.rounds, q: t[0], opts: s.order.map((k) => t[k]), pick: s.picks[seat], done: s.over ? [] : here(s).filter((i) => done(s, i)), gain: open ? [...s.gain] : [], ...(open ? { right: right(s), picks: [...s.picks], first: s.first, note: t[5] || '' } : {}), ...(s.over ? { hits: s.hits } : {}) };
}
export const bot = () => ({ ready: 1 });
