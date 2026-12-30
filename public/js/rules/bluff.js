// 誰在唬爛：3–8 人。每題一個冷門詞，每個人編一個假的意思，混進真的裡面投票。猜對真的 +20，騙到一個人 +10。
import { must, shuffle } from './util.js';
import { here, enter, finish, tidy, common, fill } from './party.js';
import { norm } from './words.js';
import { TERMS } from '../solo/terms.js';
export const meta = { id: 'bluff', name: '誰在唬爛', seats: 8, min: 3 };
export const MAX = 24, RIGHT = 20, FOOL = 10;
export function create(rng, opt = {}) {
  const n = opt.n || 3, s = { opt: { ...opt, rounds: opt.rounds || 5 }, n, no: -1, scores: fill(n, 0), gone: fill(n, false), fooled: fill(n, 0), bag: shuffle(TERMS.map((_, i) => i), rng), over: null };
  next(s); return s;
}
function next(s) {
  if (here(s).length < 2) return finish(s, '其他人都離開了');
  if (++s.no >= s.opt.rounds) return finish(s, `${s.opt.rounds} 個詞都唬完了`);
  Object.assign(s, { term: s.bag[s.no], texts: fill(s.n, null), list: [], votes: fill(s.n, null), gain: fill(s.n, 0) });
  enter(s, 'write', 75e3);
}
function collect(s, rng) {
  const [, truth, ...house] = TERMS[s.term], list = [{ text: truth, by: [], kind: 'true' }];
  s.texts.forEach((t, i) => { if (!t) return; const same = list.find((x) => x.kind === 'fake' && norm(x.text) === norm(t)); if (same) same.by.push(i); else list.push({ text: t, by: [i], kind: 'fake' }); });
  for (const t of shuffle(house, rng)) if (list.length < 4) list.push({ text: t, by: [], kind: 'house' });
  s.list = shuffle(list, rng); enter(s, 'vote', 40e3, list.length * 2e3);
}
function reveal(s) {
  s.votes.forEach((k, i) => { if (k === null) return; const x = s.list[k]; if (x.kind === 'true') s.gain[i] += RIGHT; for (const a of x.by) { s.gain[a] += FOOL; s.fooled[a]++; } });
  s.scores = s.scores.map((x, i) => x + s.gain[i]); enter(s, 'reveal', 10e3, s.list.length * 3e3);
}
const done = (s, i) => (s.phase === 'write' ? !!s.texts[i] : s.phase === 'vote' ? s.votes[i] !== null : s.ready.includes(i));
export function timeout(s, rng) { if (s.over) return; if (s.phase === 'write') collect(s, rng); else if (s.phase === 'vote') reveal(s); else next(s); }
const check = (s, rng) => { if (here(s).every((i) => done(s, i))) timeout(s, rng); };
export const actors = (s) => (s.over || s.phase === 'reveal' ? [] : s.gone.flatMap((g, i) => (g || (s.done ? s.done.includes(i) : done(s, i)) ? [] : [i])));
export const result = (s) => s.over;
export const deadline = (s) => (s.over ? 0 : s.end);
export function act(s, seat, m, rng) {
  must(!s.over && !s.gone[seat], '已經結束了');
  if (typeof m?.text === 'string') {
    must(s.phase === 'write', '來不及了，已經開始投票');
    const t = tidy(m.text, MAX), a = norm(t), b = norm(TERMS[s.term][1]);
    must(a, '寫點什麼再交'); must(a !== b && !(a.length > 3 && (a.includes(b) || b.includes(a))), '太接近正解了，請編一個假的');
    s.texts[seat] = t;
  } else if (Number.isInteger(m?.vote)) {
    must(s.phase === 'vote' && m.vote >= 0 && m.vote < s.list.length, '現在不能投');
    must(!s.list[m.vote].by.includes(seat), '這是你自己編的'); s.votes[seat] = m.vote;
  } else { must(m?.ready && s.phase === 'reveal', '現在不能這樣做'); if (!s.ready.includes(seat)) s.ready.push(seat); }
  check(s, rng);
}
export function leave(s, seat, rng) { if (s.over) return; s.gone[seat] = true; if (here(s).length < 2) finish(s, '其他人都離開了'); else check(s, rng); }
export function view(s, seat) {
  const open = s.phase === 'reveal' || s.phase === 'over';
  return { ...common(s), rounds: s.opt.rounds, term: TERMS[s.term][0], done: s.over ? [] : here(s).filter((i) => done(s, i)), text: s.texts[seat] || '', vote: s.votes[seat], gain: open ? [...s.gain] : [],
    list: s.phase === 'write' ? [] : s.list.map((x, k) => ({ text: x.text, mine: x.by.includes(seat), ...(open ? { kind: x.kind, by: x.by, voters: s.votes.flatMap((v, i) => (v === k ? [i] : [])) } : {}) })), ...(s.over ? { fooled: s.fooled } : {}) };
}
export const bot = () => ({ ready: 1 });
