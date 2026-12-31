// 多人同樂共用的小工具：有伺服器時鐘、可以中途有人離開的遊戲都用得到。
export const here = (s) => s.gone.flatMap((g, i) => (g ? [] : [i]));
/** 進入一個階段；測試時可以用 opt.ms 把時間縮短 */
export const enter = (s, phase, ms, extra = 0) => { s.phase = phase; s.span = s.opt.ms?.[phase] ?? ms + extra; s.end = Date.now() + s.span; s.ready = []; };
export const finish = (s, reason) => { const l = here(s), top = Math.max(0, ...l.map((i) => s.scores[i])); s.over = { winners: top > 0 ? l.filter((i) => s.scores[i] === top) : [], reason, scores: s.scores }; s.phase = 'over'; };
export const tidy = (t, max) => [...String(t).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()].slice(0, max).join('');
export const common = (s) => ({ phase: s.phase, no: s.no, n: s.n, scores: [...s.scores], gone: [...s.gone], over: s.over, left: s.over ? 0 : Math.max(0, s.end - Date.now()), span: s.span });
export const fill = (n, v) => Array.from({ length: n }, () => (typeof v === 'function' ? v() : v));
