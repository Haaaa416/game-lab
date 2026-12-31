// 藉口鑑定所：3–8 人。同一個狀況，每個人匿名編一個藉口，再投「我會信」和「笑出來」。投完才公布是誰寫的。
import { must, shuffle } from './util.js';
import { SCENES, WORDS } from '../solo/excuses.js';
export const meta = { id: 'excuse', name: '藉口鑑定所', seats: 8, min: 3 };
export const MAX = 40, VOTE = 10, BONUS = 5;
const MS = { write: 80e3, vote: 45e3, reveal: 10e3 };

export function create(rng, opt = {}) {
  const n = opt.n || 3, fill = (v) => Array(n).fill(v);
  const s = { opt: { ...opt, rounds: opt.rounds || (n <= 5 ? 5 : 4) }, n, no: -1, scores: fill(0), trust: fill(0), laugh: fill(0), gone: fill(false), scenes: shuffle(SCENES.map((_, i) => i), rng), words: shuffle(WORDS.map((_, i) => i), rng), best: null, over: null };
  next(s); return s;
}
const base = (s, k) => s.opt.ms?.[k] ?? MS[k];
const here = (s) => s.gone.flatMap((g, i) => (g ? [] : [i]));
const start = (s, phase, ms) => { s.phase = phase; s.span = ms; s.end = Date.now() + ms; };
function next(s) {
  if (here(s).length < 2) return finish(s, '其他人都離開了');
  if (++s.no >= s.opt.rounds) return finish(s, `${s.opt.rounds} 個狀況全部處理完了`);
  Object.assign(s, { scene: s.scenes[s.no], word: s.words[s.no], texts: Array(s.n).fill(null), order: [], votes: Array(s.n).fill(null), ready: [], gain: Array(s.n).fill(0) });
  start(s, 'write', base(s, 'write'));
}
function finish(s, reason) { const top = Math.max(...here(s).map((i) => s.scores[i])); s.over = { winners: top > 0 ? here(s).filter((i) => s.scores[i] === top) : [], reason, scores: s.scores }; s.phase = 'over'; }
export const hasWord = (text, word) => text.replace(/臺/g, '台').includes(word);
function collect(s, rng = Math.random) {
  s.order = shuffle(s.texts.flatMap((t, i) => (t ? [i] : [])), rng);
  // 只有一個人寫就不用投了
  if (s.order.length < 2) reveal(s); else start(s, 'vote', base(s, 'vote') + s.order.length * (s.opt.ms ? 0 : 3e3));
}
function reveal(s) {
  for (const i of s.order) if (hasWord(s.texts[i], WORDS[s.word])) s.gain[i] += BONUS;
  for (const v of s.votes) if (v) { const [a, b] = v.map((k) => s.order[k]); s.trust[a]++; s.laugh[b]++; s.gain[a] += VOTE; s.gain[b] += VOTE; }
  s.scores = s.scores.map((x, i) => x + s.gain[i]);
  for (const i of s.order) { const n = tally(s, i).flat().length; if (n > (s.best?.votes || 0)) s.best = { seat: i, text: s.texts[i], scene: s.scene, votes: n }; }
  start(s, 'reveal', base(s, 'reveal') + s.order.length * (s.opt.ms ? 0 : 5e3));
}
/** 誰投了這個人：[會信的座位, 笑出來的座位] */
const tally = (s, i) => [0, 1].map((k) => s.votes.flatMap((v, j) => (v && s.order[v[k]] === i ? [j] : [])));
const done = (s, i) => (s.phase === 'write' ? !!s.texts[i] : s.phase === 'vote' ? !!s.votes[i] : s.ready.includes(i));
function check(s, rng) { if (!here(s).every((i) => done(s, i))) return; if (s.phase === 'write') collect(s, rng); else if (s.phase === 'vote') reveal(s); else next(s); }

export const actors = (s) => (s.over || s.phase === 'reveal' ? [] : s.gone.flatMap((g, i) => (g || (s.done ? s.done.includes(i) : done(s, i)) ? [] : [i])));
export const result = (s) => s.over;
export const deadline = (s) => (s.over ? 0 : s.end);
export function timeout(s, rng) { if (s.over) return; if (s.phase === 'write') collect(s, rng); else if (s.phase === 'vote') reveal(s); else next(s); }
export function act(s, seat, m, rng) {
  must(!s.over && !s.gone[seat], '已經結束了');
  if (typeof m?.text === 'string') {
    must(s.phase === 'write', '來不及了，已經開始鑑定');
    const t = [...m.text.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()].slice(0, MAX).join('');
    must(t, '寫點什麼再交');
    s.texts[seat] = t;
  } else if (Array.isArray(m?.vote)) {
    must(s.phase === 'vote', '現在不是投票時間');
    must(m.vote.length === 2 && m.vote.every((k) => Number.isInteger(k) && k >= 0 && k < s.order.length), '兩種票都要投');
    must(m.vote.every((k) => s.order[k] !== seat), '不能投給自己');
    s.votes[seat] = [...m.vote];
  } else { must(m?.ready && s.phase === 'reveal', '現在不能這樣做'); if (!s.ready.includes(seat)) s.ready.push(seat); }
  check(s, rng);
}
export function leave(s, seat, rng) { if (s.over) return; s.gone[seat] = true; if (here(s).length < 2) { if (s.phase === 'vote') reveal(s); finish(s, '其他人都離開了'); } else check(s, rng); }
/** 只挑可以給看的欄位；投完票之前，誰寫的、誰投誰都不送出去 */
export function view(s, seat) {
  const open = s.phase === 'reveal' || s.phase === 'over';
  return {
    phase: s.phase, no: s.no, rounds: s.opt.rounds, n: s.n, scores: [...s.scores], gone: [...s.gone], scene: SCENES[s.scene], word: WORDS[s.word], over: s.over,
    left: s.over ? 0 : Math.max(0, s.end - Date.now()), span: s.span, done: s.over ? [] : s.gone.flatMap((g, i) => (!g && done(s, i) ? [i] : [])),
    text: s.texts[seat] || '', vote: s.votes[seat], gain: open ? [...s.gain] : [],
    list: s.phase === 'write' ? [] : s.order.map((i) => (open ? { text: s.texts[i], mine: i === seat, seat: i, by: tally(s, i), word: hasWord(s.texts[i], WORDS[s.word]) } : { text: s.texts[i], mine: i === seat })),
    ...(s.over ? { best: s.best && { ...s.best, scene: SCENES[s.best.scene] }, trust: [...s.trust], laugh: [...s.laugh] } : {}),
  };
}
export const bot = () => ({ ready: 1 });
