// 即時遊戲共用的迴圈：固定步長更新，切換分頁時自動暫停。
export function loop({ update, draw, onPause }) {
  let raf = 0, last = 0, acc = 0, on = false;
  const STEP = 1000 / 60;
  const tick = (t) => {
    if (!on) return;
    acc = Math.min(acc + t - last, 100); last = t;
    while (acc >= STEP && on) { update(); acc -= STEP; }
    draw();
    if (on) raf = requestAnimationFrame(tick);
  };
  const L = {
    get on() { return on; },
    start() { if (on) return; on = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(tick); },
    stop() { on = false; cancelAnimationFrame(raf); },
    pause() { if (on) { L.stop(); onPause?.(); } },
    destroy() { L.stop(); document.removeEventListener('visibilitychange', vis); },
  };
  const vis = () => { if (document.hidden) L.pause(); };
  document.addEventListener('visibilitychange', vis);
  return L;
}
export const blocked = () => !!document.querySelector('dialog[open]');
/** 掛上全域事件，回傳一次解除全部的函式 */
export function listen(map) { const e = Object.entries(map); for (const [k, f] of e) addEventListener(k, f, { passive: false }); return () => { for (const [k, f] of e) removeEventListener(k, f); }; }
