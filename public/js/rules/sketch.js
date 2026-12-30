// 你畫我猜：2–8 人輪流畫，其他人打字猜。時間由伺服器控制；筆畫走 live 通道，不必每筆都重送整個畫面。
import { must, clone, shuffle } from './util.js';
import { LIST, norm } from './words.js';
export const meta = { id: 'sketch', name: '你畫我猜', seats: 8, min: 2 };
export const COLORS = ['#12303b', '#ffffff', '#e8432e', '#ff9a3c', '#ffd23f', '#3fa66a', '#2d7dd2', '#8e6bbf', '#8a5a3b', '#ff8fa3'];
export const WIDTHS = [6, 14, 34];
export const SIZE = [1000, 680];
const MS = { pick: 15e3, draw: 80e3, reveal: 6e3 };
export const MAX_POINTS = 24000; // 一張圖的座標總數上限

export function create(rng, opt = {}) {
  const n = opt.n || 2;
  const s = { opt: { ...opt, rounds: opt.rounds || (n <= 4 ? 2 : 1) }, n, no: -1, phase: 'pick', scores: Array(n).fill(0), gone: Array(n).fill(false), used: [], log: [], ink: [], over: null };
  next(s, rng); return s;
}
const ms = (s, k) => s.opt.ms?.[k] ?? MS[k];
export const total = (s) => s.n * s.opt.rounds;
function next(s, rng = Math.random) {
  if (s.gone.filter((g) => !g).length < 2) return finish(s, '其他人都離開了');
  do s.no++; while (s.no < total(s) && s.gone[s.no % s.n]);
  if (s.no >= total(s)) return finish(s, '大家都畫過了');
  const pool = LIST.map((_, i) => i).filter((i) => !s.used.includes(i));
  Object.assign(s, { phase: 'pick', drawer: s.no % s.n, choices: shuffle(pool, rng).slice(0, 3), word: null, ink: [], got: [], gain: Array(s.n).fill(0), open: [], log: [], end: Date.now() + ms(s, 'pick') });
}
function finish(s, why) { const best = Math.max(...s.scores.filter((_, i) => !s.gone[i])); s.over = { winners: s.scores.flatMap((x, i) => (best > 0 && x === best && !s.gone[i] ? [i] : [])), reason: why, scores: s.scores }; s.phase = 'over'; }
function begin(s, i) { s.word = i; s.used.push(i); s.phase = 'draw'; s.start = Date.now(); s.end = s.start + ms(s, 'draw'); }
function reveal(s) { s.phase = 'reveal'; s.scores = s.scores.map((x, i) => x + s.gain[i]); s.end = Date.now() + ms(s, 'reveal'); }
const guessers = (s) => s.scores.map((_, i) => i).filter((i) => i !== s.drawer && !s.gone[i]);
export const actors = (s) => (s.over ? [] : s.phase === 'pick' ? [s.drawer] : []);
export const result = (s) => s.over;

// ---- 時間 ----
/** 兩個字以上的題目會在過半、過八成時各翻開一個字（最多翻到剩一個） */
const hintAt = (s) => { const len = [...LIST[s.word].word].length, k = s.open.length; return k < Math.min(2, len - 1) ? s.start + (s.end - s.start) * (k ? 0.8 : 0.5) : Infinity; };
export const deadline = (s) => (s.over ? 0 : s.phase === 'draw' ? Math.min(s.end, hintAt(s)) : s.end);
export function timeout(s, rng = Math.random) {
  if (s.over) return;
  if (s.phase === 'pick') begin(s, s.choices[Math.floor(rng() * s.choices.length)]);
  else if (s.phase === 'reveal') next(s, rng);
  else if (Date.now() >= s.end - 5) reveal(s);
  else { const left = [...LIST[s.word].word].map((_, i) => i).filter((i) => !s.open.includes(i)); s.open.push(left[Math.floor(rng() * left.length)]); }
}

// ---- 筆畫與猜錯的字：只送差異 ----
const int = (x, hi) => Number.isInteger(x) && x >= 0 && x <= hi;
/** ink：{c,w,p} 新的一筆、{k,p} 接著上一筆、{u} 復原、{x} 清空 */
export function apply(ink, o) {
  if (o.x) ink.length = 0; else if (o.u) ink.pop(); else if (o.k) ink.at(-1)?.p.push(...o.p); else ink.push({ c: o.c, w: o.w, p: [...o.p] });
  return ink;
}
/** 前後多打「是」「一隻」「嗎」也算對；但一長串亂猜不算 */
const hit = (s, text) => {
  const t = norm(text), bare = t.replace(/^(應該|這)?(是)?(一)?(隻|個|台|杯|頭|條|根)?/, '').replace(/(嗎|吧|啊|呢)$/, ''), { word, also } = LIST[s.word];
  return [word, ...also].map(norm).some((w) => t === w || bare === w || t.replace(/(嗎|吧|啊|呢)$/, '') === w || (w.length > 1 && t.includes(w) && t.length <= w.length + 4));
};
export function live(s, seat, m) {
  if (Array.isArray(m?.ink)) {
    must(s.phase === 'draw' && seat === s.drawer, '現在不是你畫');
    must(m.ink.length <= 40, '畫太快了');
    const out = [];
    for (const o of m.ink) {
      if (o?.x) out.push({ x: 1 }); else if (o?.u) out.push({ u: 1 }); else {
        must(Array.isArray(o?.p) && o.p.length % 2 === 0 && o.p.length >= 2 && o.p.length <= 800 && o.p.every((v, i) => int(v, SIZE[i % 2])), '筆畫格式不對');
        must(s.ink.reduce((n, k) => n + k.p.length, o.p.length) <= MAX_POINTS, '畫布滿了，擦掉一點再畫');
        if (o.k) out.push({ k: 1, p: o.p }); else { must(int(o.c, COLORS.length - 1) && int(o.w, WIDTHS.length - 1), '筆畫格式不對'); out.push({ c: o.c, w: o.w, p: o.p }); }
      }
      apply(s.ink, out.at(-1));
    }
    return { ink: out };
  }
  if (typeof m?.say === 'string') {
    const text = clean(s, seat, m.say);
    if (hit(s, text)) return null; // 猜中了，交給 act
    const a = [...new Set(norm(LIST[s.word].word))], same = a.filter((c) => norm(text).includes(c)).length;
    const e = { seat, text, near: a.length > 1 && same / a.length >= 0.5 };
    s.log.push(e); if (s.log.length > 40) s.log.shift();
    return { say: e };
  }
  return null;
}
function clean(s, seat, say) {
  must(s.phase === 'draw' && seat !== s.drawer && !s.gone[seat], '現在不能猜');
  must(!s.got.includes(seat), '你已經猜中了，先別說出去');
  const text = say.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 20);
  must(text, '寫點什麼再送出');
  return text;
}
export function act(s, seat, m) {
  must(!s.over, '已經結束了');
  if (m?.pick !== undefined) { must(s.phase === 'pick' && seat === s.drawer && s.choices.includes(m.pick), '現在不能選題'); return begin(s, m.pick); }
  if (m?.skip) { must(s.phase === 'draw' && seat === s.drawer, '現在不能跳過'); return reveal(s); }
  must(typeof m?.say === 'string', '不知道你想做什麼');
  must(hit(s, clean(s, seat, m.say)), '沒有猜中');
  s.got.push(seat);
  const left = Math.max(0, (s.end - Date.now()) / (s.end - s.start));
  s.gain[seat] = 40 + Math.round(left * 50) + (s.got.length === 1 ? 10 : 0);
  s.gain[s.drawer] = Math.round(s.got.reduce((a, i) => a + s.gain[i], 0) / guessers(s).length * 0.8);
  s.log.push({ seat, ok: true });
  if (guessers(s).every((i) => s.got.includes(i))) reveal(s);
}
/** 有人離開房間 */
export function leave(s, seat, rng) {
  if (s.over) return;
  s.gone[seat] = true;
  if (s.gone.filter((g) => !g).length < 2) { if (s.phase === 'draw') s.scores = s.scores.map((x, i) => x + s.gain[i]); return finish(s, '其他人都離開了'); }
  if (seat === s.drawer) { if (s.phase === 'draw') reveal(s); else if (s.phase === 'pick') next(s, rng); } else if (s.phase === 'draw' && guessers(s).every((i) => s.got.includes(i))) reveal(s);
}
export function view(s, seat) {
  const v = clone(s), w = s.word === null ? null : LIST[s.word], know = s.phase === 'reveal' || seat === s.drawer || s.got.includes(seat);
  v.used = []; delete v.opt.ms;
  v.choices = seat === s.drawer && s.phase === 'pick' ? s.choices.map((i) => ({ i, word: LIST[i].word, cat: LIST[i].cat })) : [];
  v.cat = w?.cat || ''; v.word = w && !s.over && know ? w.word : null;
  v.mask = w ? [...w.word].map((c, i) => (s.open.includes(i) || know ? c : '')) : [];
  v.left = s.over ? 0 : Math.max(0, s.end - Date.now()); v.span = ms(s, s.phase);
  delete v.start; delete v.end;
  return v;
}
export const bot = (v) => ({ pick: v.choices[0]?.i });
