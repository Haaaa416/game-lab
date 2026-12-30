// 傳話畫畫：3–8 人，每人一本。寫題目 → 下一位畫 → 再下一位猜 → 再畫……全部同時進行，最後一本一本翻開看。
import { must } from './util.js';
import { here, enter, finish, tidy, common, fill } from './party.js';
import { COLORS, WIDTHS, SIZE } from './sketch.js';
import { WHO, DOING } from '../solo/prompts.js';
export const meta = { id: 'relay', name: '傳話畫畫', seats: 8, min: 3 };
export const MAX = 20, POINTS = 8000, GRACE = 3e3, LIKE = 10;
export const idea = (rng) => WHO[Math.floor(rng() * WHO.length)] + DOING[Math.floor(rng() * DOING.length)];
export const TIME = { first: 45e3, draw: 80e3, guess: 40e3 };
export function create(rng, opt = {}) {
  const n = opt.n || 3, s = { opt, n, no: -1, steps: Math.min(n, 7), scores: fill(n, 0), gone: fill(n, false), books: fill(n, () => []), ideas: fill(n, () => [idea(rng), idea(rng), idea(rng)]), at: null, over: null };
  next(s); return s;
}
export const kind = (k) => (k % 2 ? 'draw' : 'text');
/** 第 k 步時，座位 i 手上的是哪一本 */
const book = (s, i, k = s.no) => ((i - k) % s.n + s.n) % s.n;
function next(s) {
  if (++s.no >= s.steps) { s.at = { b: 0, k: 0 }; return enter(s, 'show', 20e3); }
  s.work = fill(s.n, null); enter(s, 'make', (s.no === 0 ? TIME.first : kind(s.no) === 'draw' ? TIME.draw : TIME.guess) + GRACE);
}
/** 這一本目前的最後一句話 */
const said = (b) => b.findLast((e) => e.text)?.text || '（空白）';
function collect(s) {
  for (let i = 0; i < s.n; i++) { const b = s.books[book(s, i)], w = s.work[i]; b.push({ seat: i, likes: [], ...(kind(s.no) === 'draw' ? { ink: w || [] } : { text: w || (s.no ? '（看不出來）' : s.ideas[i][0]), lazy: !w }) }); }
  next(s);
}
export const pages = (s) => s.at.b * s.steps + s.at.k;
function flip(s) { if (s.at.k + 1 < s.steps) s.at.k++; else if (s.at.b + 1 < s.n) s.at = { b: s.at.b + 1, k: 0 }; else return finish(s, '全部翻完了'); enter(s, 'show', s.at.k ? 14e3 : 20e3); }
const done = (s, i) => s.phase === 'make' && s.work[i] !== null;
export function timeout(s) { if (s.over) return; if (s.phase === 'make') collect(s); else flip(s); }
const check = (s) => { if (s.phase === 'make' && here(s).every((i) => done(s, i))) collect(s); };
export const actors = (s) => (s.over || s.phase !== 'make' ? [] : s.gone.flatMap((g, i) => (g || (s.done ? s.done.includes(i) : done(s, i)) ? [] : [i])));
export const result = (s) => s.over;
export const deadline = (s) => (s.over ? 0 : s.end);
const int = (x, hi) => Number.isInteger(x) && x >= 0 && x <= hi;
export function act(s, seat, m) {
  must(!s.over && !s.gone[seat], '已經結束了');
  if (Array.isArray(m?.like)) {
    const e = s.phase === 'show' && m.like[0] === s.at.b && int(m.like[1], s.at.k) && s.books[s.at.b][m.like[1]]; must(e, '還沒翻到那一頁'); must(e.seat !== seat, '不能按自己的讚');
    if (e.likes.includes(seat)) { e.likes = e.likes.filter((x) => x !== seat); s.scores[e.seat] -= LIKE; } else { e.likes.push(seat); s.scores[e.seat] += LIKE; } return;
  }
  // 帶著頁碼，兩個人同時按下一頁才不會跳過一頁
  if (m?.flip !== undefined) { must(s.phase === 'show', '還沒開始翻'); if (m.flip === pages(s)) flip(s); return; }
  must(s.phase === 'make' && m?.step === s.no, '這一步已經結束了');
  if (kind(s.no) === 'draw') {
    must(Array.isArray(m.ink) && m.ink.length <= 1500, '畫的格式不對'); let n = 0;
    s.work[seat] = m.ink.map((o) => { must(int(o?.c, COLORS.length - 1) && int(o.w, WIDTHS.length - 1) && Array.isArray(o.p) && o.p.length >= 2 && o.p.length % 2 === 0 && (n += o.p.length) <= POINTS + 200 && o.p.every((v, i) => int(v, SIZE[i % 2])), '畫的格式不對'); return { c: o.c, w: o.w, p: o.p }; });
  } else { const t = tidy(m.text ?? '', MAX); must(t, '寫點什麼再交'); s.work[seat] = t; }
  check(s);
}
export function leave(s, seat) { if (s.over) return; s.gone[seat] = true; if (here(s).length < 2) finish(s, '其他人都離開了'); else check(s); }
export function view(s, seat) {
  const v = { ...common(s), steps: s.steps, done: s.over ? [] : here(s).filter((i) => done(s, i)) };
  if (s.phase === 'make') { const b = s.books[book(s, seat)], k = kind(s.no); v.left = Math.max(0, v.left - GRACE); v.span -= GRACE; return { ...v, kind: k, sent: done(s, seat), ...(s.no === 0 ? { ideas: s.ideas[seat], text: s.work[seat] || '' } : k === 'draw' ? { prompt: said(b) } : { ink: b.at(-1).ink, text: s.work[seat] || '' }) }; }
  if (s.phase === 'show') return { ...v, b: s.at.b, page: pages(s), pages: s.n * s.steps, book: s.books[s.at.b].slice(0, s.at.k + 1) };
  const love = s.books.map((b) => b.reduce((n, e) => n + e.likes.length, 0)), top = love.indexOf(Math.max(...love)); return { ...v, b: top, book: s.books[top].length === s.steps ? s.books[top] : [] };
}
export const bot = () => ({ flip: -1 });
