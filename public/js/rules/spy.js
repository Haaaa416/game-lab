// 誰是臥底：3–8 人。大家拿到同一個詞，只有一個人不一樣（而且他自己不知道）。同時寫描述，再投票抓人。
import { must, shuffle } from './util.js';
import { here, enter, finish, tidy, common, fill } from './party.js';
import { norm } from './words.js';
import { PAIRS } from '../solo/pairs.js';
export const meta = { id: 'spy', name: '誰是臥底', seats: 8, min: 3 };
export const MAX = 20, ROUNDS = 3;
export function create(rng, opt = {}) {
  const n = opt.n || 3, s = { opt: { ...opt, games: opt.games || (n <= 5 ? 3 : 2) }, n, no: -1, scores: fill(n, 0), gone: fill(n, false), bag: shuffle(PAIRS.map((_, i) => i), rng), over: null };
  next(s, rng); return s;
}
function next(s, rng = Math.random) {
  if (here(s).length < 3) return finish(s, '人數不夠了');
  if (++s.no >= s.opt.games) return finish(s, `${s.opt.games} 局都玩完了`);
  const pair = [...PAIRS[s.bag[s.no]]]; if (rng() < 0.5) pair.reverse();
  Object.assign(s, { pair, spy: here(s)[Math.floor(rng() * here(s).length)], alive: s.gone.map((g) => !g), r: 1, talk: [], texts: fill(s.n, null), votes: fill(s.n, null), last: null, out: null, win: null, gain: fill(s.n, 0) });
  enter(s, 'talk', 55e3);
}
const living = (s) => s.alive.flatMap((a, i) => (a ? [i] : []));
function speak(s) { for (const i of living(s)) s.talk.push({ r: s.r, seat: i, text: s.texts[i] || '（沉默）' }); s.votes = fill(s.n, null); enter(s, 'vote', 45e3); }
function tally(s) {
  const got = fill(s.n, 0); s.votes.forEach((v) => { if (v !== null) got[v]++; });
  s.votes.forEach((v, i) => { if (v === s.spy && i !== s.spy) s.gain[i] += 5; });
  const top = Math.max(...got), who = got.flatMap((x, i) => (x === top && x > 0 ? [i] : []));
  s.last = [...s.votes]; s.out = who.length === 1 ? who[0] : null; if (s.out !== null) s.alive[s.out] = false;
  if (!judge(s, true)) enter(s, 'out', 9e3);
}
/** 分出勝負就進入公布 */
function judge(s, voted) {
  if (!s.alive[s.spy]) return end(s, 'civ');
  if (living(s).length <= 2 || (voted && s.r >= ROUNDS)) return end(s, 'spy');
  return false;
}
function end(s, win) { s.win = win; here(s).forEach((i) => { if (win === 'spy' ? i === s.spy : i !== s.spy) s.gain[i] += win === 'spy' ? 25 : 10; }); s.scores = s.scores.map((x, i) => x + s.gain[i]); enter(s, 'end', 16e3); return true; }
const done = (s, i) => (s.phase === 'talk' ? !!s.texts[i] : s.phase === 'vote' ? s.votes[i] !== null : s.ready.includes(i));
const need = (s) => (s.phase === 'talk' || s.phase === 'vote' ? living(s) : here(s));
export function timeout(s, rng) { if (s.over) return; if (s.phase === 'talk') speak(s); else if (s.phase === 'vote') tally(s); else if (s.phase === 'out') { s.r++; s.texts = fill(s.n, null); enter(s, 'talk', 55e3); } else next(s, rng); }
const check = (s, rng) => { if (need(s).every((i) => done(s, i))) timeout(s, rng); };
export const actors = (s) => (s.over || !['talk', 'vote'].includes(s.phase) ? [] : s.alive.flatMap((a, i) => (!a || (s.done ? s.done.includes(i) : done(s, i)) ? [] : [i])));
export const result = (s) => s.over;
export const deadline = (s) => (s.over ? 0 : s.end);
const mine = (s, i) => s.pair[i === s.spy ? 1 : 0];
export function act(s, seat, m, rng) {
  must(!s.over && !s.gone[seat], '已經結束了');
  if (typeof m?.text === 'string') {
    must(s.phase === 'talk' && s.alive[seat], '現在不能描述');
    const t = tidy(m.text, MAX); must(norm(t), '寫點什麼再交'); must(!norm(t).includes(norm(mine(s, seat))), '不能直接講出你的詞'); s.texts[seat] = t;
  } else if (Number.isInteger(m?.vote)) { must(s.phase === 'vote' && s.alive[seat], '現在不能投'); must(s.alive[m.vote] && m.vote !== seat, '不能投這個人'); s.votes[seat] = m.vote; } else { must(m?.ready && (s.phase === 'out' || s.phase === 'end'), '現在不能這樣做'); if (!s.ready.includes(seat)) s.ready.push(seat); }
  check(s, rng);
}
export function leave(s, seat, rng) {
  if (s.over) return;
  s.gone[seat] = true; s.alive[seat] = false;
  if (here(s).length < 2) return finish(s, '其他人都離開了');
  if (s.phase === 'end') return check(s, rng);
  s.votes = s.votes.map((v) => (v === seat ? null : v));
  if (!judge(s)) check(s, rng);
}
export function view(s, seat) {
  const open = s.phase === 'end' || s.phase === 'over';
  return { ...common(s), games: s.opt.games, r: s.r, word: mine(s, seat), alive: [...s.alive], talk: s.talk, text: s.texts[seat] || '', vote: s.votes[seat], done: s.over ? [] : here(s).filter((i) => done(s, i)), out: s.phase === 'out' || open ? s.out : null, last: s.phase === 'out' || open ? s.last || null : null, ...(open ? { spy: s.spy, pair: s.pair, win: s.win, gain: s.gain } : { gain: [] }) };
}
export const bot = () => ({ ready: 1 });
