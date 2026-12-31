import { h, put, award, sfx } from '../ui.js';
import { db, best, count } from '../store.js';
import { sprite } from '../sprites.js';
import { loop } from '../loop.js';
export function mount(root) {
  const field = h('div.bedroom'), info = h('p.note', { role: 'status' }), tools = h('div.row.center');
  root.append(h('div.wrap.game', info, field, tools, h('p.dim.center', '半夜兩點，牠們來了。六十秒內打越多越好，連續打中分數更高。不要打到你的貓。')));
  let s = null;
  const L = loop({ update, draw: () => { for (const b of s.bugs) b.el.style.translate = `${b.x}px ${b.y}px`; }, onPause: ui });
  function start() { s = { t: 60 * 60, score: 0, combo: 0, bugs: [], next: 10, over: false, hit: 0 }; put(field); L.start(); ui(); }
  function spawn() {
    const w = field.clientWidth, hh = field.clientHeight, x = Math.random(), kind = x < 0.13 ? 'cat' : x < 0.22 ? 'boss' : 'bug', size = kind === 'cat' ? 72 : kind === 'boss' ? 78 : 50, a = Math.random() * 6.3, v = (kind === 'cat' ? 1.1 : kind === 'boss' ? 1.2 : 1.7) + (3600 - s.t) / 1500;
    const b = { kind, size, hp: kind === 'boss' ? 3 : 1, x: Math.random() * (w - size), y: Math.random() * (hh - size), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: kind === 'cat' ? 260 : 330, w, h: hh };
    b.el = h('button.bug', { 'aria-label': kind === 'cat' ? '貓' : '蚊子', style: { width: size + 'px', height: size + 'px', translate: `${b.x}px ${b.y}px` }, onpointerdown: (e) => { e.stopPropagation(); smack(b); } }, h('img', { src: sprite(kind === 'cat' ? 'cat' : 'mosquito'), alt: '', draggable: false }));
    s.bugs.push(b); field.append(b.el);
  }
  const drop = (b) => { b.el.remove(); s.bugs = s.bugs.filter((x) => x !== b); };
  function pop(x, y, t) { const p = h('b.pop1', { style: { left: x + 'px', top: y + 'px' } }, t); field.append(p); setTimeout(() => p.remove(), 600); }
  function smack(b) {
    if (!L.on) return;
    if (b.kind === 'cat') { s.score = Math.max(0, s.score - 10); s.combo = 0; pop(b.x, b.y, '喵！−10'); sfx('bad'); drop(b); return ui(); }
    sfx('hit'); if (--b.hp > 0) { b.vx *= -1.5; b.vy *= -1.5; b.el.classList.add('hurt'); return; }
    s.combo++; s.hit++; const v = (b.kind === 'boss' ? 8 : 2) + Math.min(8, Math.floor(s.combo / 5)); s.score += v; pop(b.x, b.y, `啪！+${v}`); drop(b); ui();
  }
  function update() {
    if (--s.t <= 0) return end();
    if (--s.next <= 0) { spawn(); s.next = 16 + Math.random() * 28 + s.t / 130; }
    for (const b of [...s.bugs]) { if (b.kind !== 'cat' && Math.random() < 0.03) { const a = Math.random() * 6.3, v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; } b.x += b.vx; b.y += b.vy; if (b.x < 0 || b.x > b.w - b.size) { b.vx *= -1; b.x = Math.max(0, Math.min(b.w - b.size, b.x)); } if (b.y < 0 || b.y > b.h - b.size) { b.vy *= -1; b.y = Math.max(0, Math.min(b.h - b.size, b.y)); } if (--b.life <= 0) { drop(b); if (b.kind !== 'cat') s.combo = 0; } }
    if (s.t % 30 === 0) ui();
  }
  function end() { L.stop(); s.over = true; s.bugs.forEach((b) => b.el.remove()); s.bugs = []; count('swat', 'play'); best('swat', 'best', s.score); award(Math.min(6, Math.floor(s.score / 35)), '終於可以睡了'); sfx('win'); ui(); }
  function ui() { info.textContent = !s ? '嗡——' : s.over ? `打到 ${s.hit} 隻，${s.score} 分（最高 ${db.stats.swat?.best || 0}）。可以睡了。` : `${Math.ceil(s.t / 60)} 秒　${s.score} 分${s.combo > 4 ? `　連擊 ${s.combo}` : ''}${L.on ? '' : '　暫停中'}`; const k = String([!!s, s?.over, L.on]); if (tools.dataset.k === k) return; tools.dataset.k = k; put(tools, !s || s.over ? h('button.primary', { onclick: start }, s ? '又有一隻' : '開燈') : L.on ? h('button', { onclick: () => L.pause() }, '暫停') : h('button.primary', { onclick: () => { L.start(); ui(); } }, '繼續')); }
  field.addEventListener('pointerdown', () => { if (L.on && s.combo) { s.combo = 0; ui(); } });
  ui();
  return () => L.destroy();
}
