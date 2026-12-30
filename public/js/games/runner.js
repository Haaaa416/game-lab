import { h, put, award, sfx, toastNow } from '../ui.js';
import { db, best, count, me } from '../store.js';
import { face, sprite } from '../sprites.js';
import { loop, listen, blocked } from '../loop.js';
import * as R from '../solo/run.js';
const { W } = R, H = 350, G = 294;
export function mount(root) {
  const cv = h('canvas.board.wide', { width: W, height: H, 'aria-label': '趕公車遊戲區' }), g = cv.getContext('2d'), info = h('p.note', { role: 'status' }), tools = h('div.row.center');
  root.append(h('div.wrap.game', info, cv, tools, h('p.dim.center', '點畫面、空白鍵或 ↑ 跳，人在空中時再按一次是二段跳，會翻一圈跳得更高。高的東西要跳兩下，高處的五十元也是。按住 ↓ 或畫面左下角蹲下。')));
  const img = (u) => { const i = new Image(); i.src = u; return i; }, head = img(face(me().img)), pic = { scooter: img(sprite('scooter')), typhoon: img(sprite('typhoon')) };
  let s = null, fx = [];
  const L = loop({ update, draw, onPause: () => { ui(); draw(); } });
  const start = () => { s = R.create(); fx = []; L.start(); ui(); };
  const jump = () => { if (!s || s.over) return; if (!L.on) { L.start(); ui(); return; } R.jump(s); };
  const duck = (v) => { if (s && !s.over) s.duck = v; };
  function update() {
    R.step(s);
    for (const e of s.ev.splice(0)) {
      if (e === 'jump') sfx('jump');
      if (e === 'double') { sfx('jump2'); fx.push({ k: 'ring', x: R.X, y: s.y, t: 0 }); for (let i = 0; i < 6; i++) fx.push({ k: 'puff', x: R.X, y: s.y, vx: (i - 2.5) * 1.5, vy: -1 - Math.random() * 1.6, t: 0 }); }
      if (e === 'coin') sfx('blip'); if (e === 'big') { sfx('coin'); fx.push({ k: 'text', x: R.X + 30, y: s.y + 80, t: 0 }); }
      if (e === 'over') return end();
    }
    fx = fx.filter((f) => ++f.t < 26); for (const f of fx) { f.x += (f.vx || 0) - (f.k === 'text' ? 0 : s.v * 0.5); f.y += f.vy || (f.k === 'text' ? 1 : 0); }
    if (s.t % 10 === 0) ui();
  }
  function end() { L.stop(); sfx('bad'); count('runner', 'play'); best('runner', 'best', R.score(s)); award(Math.min(8, Math.floor(R.score(s) / 90)), '跑得很拼'); const o = s.obs.find((x) => x.two && x.x < R.X + 14 && x.x + x.w > R.X - 14); if (o && s.d < 200) toastNow('這個要跳兩下：起跳後在空中再按一次'); ui(); draw(); }
  function ui() { const sc = s && R.score(s); info.textContent = !s ? '公車要開了，快跑' : s.over ? `公車開走了。跑了 ${Math.floor(s.d)} 公尺，${sc} 分（最高 ${db.stats.runner?.best || 0}）` : `${Math.floor(s.d)} 公尺　零錢 ${s.got}　${sc} 分${L.on ? '' : '　暫停中'}`; const k = String([!!s, s?.over, L.on]); if (tools.dataset.k === k) return; tools.dataset.k = k; put(tools, !s || s.over ? h('button.primary', { onclick: start }, s ? '等下一班，再跑一次' : '開始跑') : L.on ? h('button', { onclick: () => L.pause() }, '暫停') : h('button.primary', { onclick: () => { L.start(); ui(); } }, '繼續')); }
  const label = (t, x, y) => { g.font = '800 17px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#12303b'; const w = g.measureText(t).width + 20; g.fillRect(x - w / 2, y - 20, w, 28); g.fillStyle = '#ffd23f'; g.fillText(t, x, y); };
  const box = (x, y, w, hh) => { g.fillStyle = '#c9a27a'; g.fillRect(x, y, w, hh - 2); g.fillStyle = '#8a5a3b'; g.fillRect(x + w / 2 - 4, y, 8, hh - 2); };
  function obstacle(o) {
    const x = Math.round(o.x);
    if (o.k === 'cone') { g.fillStyle = '#ff5a3c'; g.beginPath(); g.moveTo(x + 13, G - 34); g.lineTo(x + 25, G); g.lineTo(x + 1, G); g.fill(); g.fillStyle = '#fff'; g.fillRect(x + 7, G - 16, 12, 5); } else if (o.k === 'puddle') { g.fillStyle = '#19b3c6'; g.beginPath(); g.ellipse(x + 37, G + 4, 37, 7, 0, 0, 7); g.fill(); } else if (o.k === 'box') { box(x, G - 58, 40, 29); box(x + 2, G - 29, 36, 29); } else if (o.k === 'tower') { box(x + 3, G - 122, 38, 30); box(x, G - 92, 42, 31); box(x + 3, G - 61, 40, 30); box(x, G - 31, 44, 31); } else if (o.k === 'van') {
      g.fillStyle = '#2d7dd2'; g.fillRect(x, G - 94, 92, 80); g.fillStyle = '#ffd23f'; g.fillRect(x, G - 60, 92, 8); g.fillStyle = '#1c5796'; g.fillRect(x + 94, G - 72, 38, 58); g.fillStyle = '#d3f0f4'; g.fillRect(x + 104, G - 64, 22, 20);
      g.fillStyle = '#12303b'; for (const cx of [22, 108]) { g.beginPath(); g.arc(x + cx, G - 12, 12, 0, 7); g.fill(); }
    } else if (pic[o.k].complete) g.drawImage(pic[o.k], x - 4, o.fly ? G - 90 : G - 56, 58, 58);
    if (o.tip && s.d < 160) label('跳兩下！', x + o.w / 2, G - o.h - 20);
  }
  function runner() {
    const duckd = s.duck, hh = duckd ? R.LOW : R.HEAD, y = G - s.y, run = s.y === 0 && L.on ? Math.floor(s.t / 5) % 2 : 0;
    if (s.jumps === 1 && !s.over) { g.strokeStyle = '#ff5a3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(R.X - 11, y + 16); g.lineTo(R.X, y + 7); g.lineTo(R.X + 11, y + 16); g.stroke(); } // 還有一段可以跳
    g.save(); g.translate(R.X, y - 34); g.rotate((1 - s.spin) * Math.PI * 2 * (s.spin > 0)); g.translate(0, 34);
    g.fillStyle = '#12303b'; if (!duckd) { const t = s.y > 0 ? 5 : 0; g.fillRect(-12 + run * 8, -12 - t, 8, 12); g.fillRect(6 - run * 8, -12, 8, 12); }
    g.fillStyle = '#ff5a3c'; g.fillRect(-14, -(duckd ? 14 : 28), 30, duckd ? 12 : 18); if (head.complete) g.drawImage(head, -20, -hh - (duckd ? 6 : 8), 42, 42);
    g.restore();
  }
  function draw() {
    const d = s ? s.d * 28 : 0;
    // 背景刻意只用一個淡色剪影，讓障礙物和零錢是畫面上唯一鮮豔的東西
    g.fillStyle = '#eaf7f9'; g.fillRect(0, 0, W, H); g.fillStyle = '#d8eef1';
    for (let i = 0; i < 6; i++) { const x = ((i * 190 - d * 0.12) % 1140 + 1140) % 1140 - 190; g.fillRect(x, G - 46 - (i * 29) % 44, 130, 90); }
    g.fillStyle = '#4b6771'; g.fillRect(0, G, W, H - G); g.fillStyle = '#6b8690'; for (let i = 0; i < 5; i++) g.fillRect(((i * 200 - d) % 1000 + 1000) % 1000 - 80, G + 28, 60, 4);
    if (!s) return;
    g.imageSmoothingEnabled = false;
    for (const c of s.coins) { const r = c.big ? 13 : 9; g.fillStyle = c.big ? '#ff9a3c' : '#ffb400'; g.beginPath(); g.arc(c.x, G - c.y, r, 0, 7); g.fill(); g.fillStyle = '#fff3c4'; if (c.big) { g.font = '800 14px sans-serif'; g.textAlign = 'center'; g.fillText('50', c.x, G - c.y + 5); } else g.fillRect(c.x - 2, G - c.y - 5, 4, 10); }
    s.obs.forEach(obstacle);
    for (const f of fx) { const a = 1 - f.t / 26; g.globalAlpha = a; if (f.k === 'ring') { g.strokeStyle = '#19b3c6'; g.lineWidth = 5; g.beginPath(); g.ellipse(f.x, G - f.y, 14 + f.t * 2.2, 5 + f.t * 0.6, 0, 0, 7); g.stroke(); } else if (f.k === 'puff') { g.fillStyle = '#7fb9c4'; g.beginPath(); g.arc(f.x, G - f.y, 8 * a + 2, 0, 7); g.fill(); } else { g.font = '800 18px sans-serif'; g.textAlign = 'left'; g.fillStyle = '#c4520a'; g.fillText('+6', f.x, G - f.y); } } g.globalAlpha = 1;
    runner();
  }
  cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); if (e.clientX - r.left < r.width * 0.3 && e.clientY - r.top > r.height * 0.6 && s?.y === 0 && L.on) duck(true); else jump(); });
  const off = listen({ pointerup: () => duck(false), pointercancel: () => duck(false), keydown: (e) => { if (blocked() || e.repeat && e.key !== 'ArrowDown') return; if ([' ', 'ArrowUp', 'w'].includes(e.key)) { e.preventDefault(); jump(); } if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); duck(true); } }, keyup: (e) => { if (e.key === 'ArrowDown' || e.key === 's') duck(false); } });
  head.onload = draw; ui(); draw();
  return () => { L.destroy(); off(); };
}
