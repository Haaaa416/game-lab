// 倒數計時：數字加進度條。ui 需要有 root、until（結束時間）、span（總長）、beep（最後五秒出聲）、onZero。
import { h, sfx } from './ui.js';
export const clock = (ui) => {
  const el = h('b.clock'), bar = h('i'); let t = 0;
  const tick = () => { if (!ui.root.isConnected) return stop(); const ms = Math.max(0, ui.until - Date.now()), n = Math.ceil(ms / 1000); if (el.textContent !== String(n)) { el.textContent = n; if (ui.beep && n <= 5 && n > 0) sfx('blip'); } el.classList.toggle('hot', !!ui.beep && n <= 10); bar.style.width = `${Math.min(100, ms / ui.span * 100)}%`; if (!ms) ui.onZero?.(); };
  const stop = () => { clearInterval(t); t = 0; };
  return { el, meter: h('div.timebar', bar), run() { t ||= setInterval(tick, 200); tick(); }, stop };
};
