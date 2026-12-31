import { h, put, award, sfx } from '../ui.js';
import { db, best, count } from '../store.js';
import { loop, listen, blocked } from '../loop.js';
const W = 560, H = 620, WORDS = '開會 回信 報帳 簽到 填表 改格式 會議紀錄 再開會 催進度 找發票 蓋章 重傳 問卷 倒垃圾 改圖 對帳 排班 補資料 更新 登入 改密碼 列印 掃描 寄出 收回 重寄'.split(' ');
const TONE = ['#ffd23f', '#ff9a85', '#8cc9f5', '#7fe0c0'], BONUS = { wide: ['寬', '#19b3c6'], multi: ['多', '#ff5a3c'], slow: ['慢', '#58b368'], life: ['命', '#ff8fa3'] };
export function mount(root) {
  const cv = h('canvas.board', { width: W, height: H, 'aria-label': '清空待辦事項遊戲區' }), g = cv.getContext('2d'), info = h('p.note', { role: 'status' }), tools = h('div.row.center');
  root.append(h('div.wrap.game', info, cv, tools));
  let s = null, keys = {};
  const L = loop({ update, draw, onPause: () => { ui(); draw(); } });
  const start = () => { s = { lv: 1, score: 0, life: 3, x: W / 2, w: 104, wide: 0, slow: 0, balls: [], br: [], drops: [], over: false }; level(); L.start(); ui(); };
  function level() {
    s.br = []; s.drops = []; s.balls = [{ x: s.x, y: H - 44, vx: 0, vy: 0, stuck: true }];
    const rows = Math.min(8, 3 + s.lv), pat = s.lv % 4; let k = Math.floor(Math.random() * WORDS.length);
    for (let y = 0; y < rows; y++) for (let x = 0; x < 6; x++) { if ((pat === 2 && (x + y) % 2) || (pat === 3 && Math.abs(x - 2.5) > y + 0.5) || (pat === 0 && x % 5 && y % 2 && y < rows - 1)) continue; s.br.push({ x: 10 + x * 90, y: 56 + y * 34, hp: y < Math.floor(s.lv / 2) ? 2 : 1, t: WORDS[k++ % WORDS.length], c: TONE[y % 4] }); }
  }
  const speed = () => (4.6 + s.lv * 0.35) * (s.slow > 0 ? 0.62 : 1);
  const launch = () => { for (const b of s?.balls || []) if (b.stuck) { b.stuck = false; const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.7; b.vx = Math.cos(a); b.vy = Math.sin(a); } };
  function update() {
    if (keys.ArrowLeft || keys.a) s.x -= 9; if (keys.ArrowRight || keys.d) s.x += 9;
    if (s.wide) s.wide--; if (s.slow) s.slow--;
    const w = s.wide ? 160 : s.w; s.x = Math.max(w / 2, Math.min(W - w / 2, s.x));
    const v = speed();
    for (const b of s.balls) {
      if (b.stuck) { b.x = s.x; continue; }
      b.x += b.vx * v; if (b.x < 8 || b.x > W - 8) { b.vx = Math.abs(b.vx) * (b.x < 8 ? 1 : -1); }
      let k = s.br.find((r) => b.x > r.x - 7 && b.x < r.x + 97 - 7 && b.y > r.y - 7 && b.y < r.y + 37); if (k) { b.vx *= -1; b.x += b.vx * v; hit(k); }
      b.y += b.vy * v; if (b.y < 8) b.vy = Math.abs(b.vy);
      k = s.br.find((r) => b.x > r.x - 7 && b.x < r.x + 90 && b.y > r.y - 7 && b.y < r.y + 37); if (k) { b.vy *= -1; b.y += b.vy * v; hit(k); }
      if (b.vy > 0 && b.y > H - 36 && b.y < H - 14 && Math.abs(b.x - s.x) < w / 2 + 8) { const a = -Math.PI / 2 + ((b.x - s.x) / (w / 2)) * 1.05; b.vx = Math.cos(a); b.vy = Math.sin(a); sfx('tap'); }
    }
    s.balls = s.balls.filter((b) => b.y < H + 10);
    for (const d of s.drops) d.y += 2.6;
    s.drops = s.drops.filter((d) => { if (d.y > H - 40 && d.y < H - 8 && Math.abs(d.x - s.x) < w / 2 + 12) { if (d.k === 'wide') s.wide = 900; if (d.k === 'slow') s.slow = 600; if (d.k === 'life') s.life++; if (d.k === 'multi') { const b = s.balls.find((q) => !q.stuck) || s.balls[0]; if (b && !b.stuck) for (const a of [0.5, -0.5]) s.balls.push({ ...b, vx: b.vx * Math.cos(a) - b.vy * Math.sin(a), vy: b.vx * Math.sin(a) + b.vy * Math.cos(a) }); } sfx('eat'); ui(); return false; } return d.y < H; });
    if (!s.balls.length) { s.life--; sfx('bad'); if (s.life <= 0) return end(); s.balls = [{ x: s.x, y: H - 44, vx: 0, vy: 0, stuck: true }]; ui(); }
    if (!s.br.length) { award(1, `第 ${s.lv} 天的待辦清空`); s.lv++; s.score += 100; sfx('win'); level(); ui(); }
  }
  function hit(k) { k.hp--; s.score += 10; sfx('place'); if (k.hp <= 0) { s.br.splice(s.br.indexOf(k), 1); if (Math.random() < 0.16) { const r = Math.random(); s.drops.push({ x: k.x + 45, y: k.y + 15, k: r < 0.35 ? 'wide' : r < 0.65 ? 'multi' : r < 0.93 ? 'slow' : 'life' }); } } ui(); }
  function end() { L.stop(); s.over = true; count('brick', 'play'); best('brick', 'best', s.score); award(Math.min(6, Math.floor(s.score / 300)), '下班了'); ui(); draw(); }
  function ui() { info.textContent = !s ? '把今天的待辦事項全部打掉' : s.over ? `被待辦淹沒了。撐到第 ${s.lv} 天，${s.score} 分（最高 ${db.stats.brick?.best || 0}）` : `第 ${s.lv} 天　${s.score} 分　剩 ${s.life} 條命${L.on ? '' : '　暫停中'}`; if (tools.dataset.k === String([!!s, s?.over, L.on])) return; tools.dataset.k = [!!s, s?.over, L.on]; put(tools, !s || s.over ? h('button.primary', { onclick: start }, s ? '再上一天班' : '開始') : L.on ? h('button', { onclick: () => L.pause() }, '暫停') : h('button.primary', { onclick: () => { L.start(); ui(); } }, '繼續'), h('span.dim', '滑鼠、手指或方向鍵移動，點一下或空白鍵發球')); }
  function draw() {
    g.fillStyle = '#eaf8fa'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c4e6eb'; g.lineWidth = 1; for (let y = 30; y < H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!s) { g.fillStyle = '#12303b'; g.font = '900 34px sans-serif'; g.fillText('今日待辦：很多', W / 2, H / 2); return; }
    for (const r of s.br) { g.fillStyle = r.hp > 1 ? '#12303b' : r.c; g.beginPath(); g.roundRect(r.x, r.y, 86, 30, 5); g.fill(); g.strokeStyle = '#12303b'; g.lineWidth = 2; g.stroke(); g.fillStyle = r.hp > 1 ? '#fff' : '#12303b'; g.font = '700 16px sans-serif'; g.fillText(r.t, r.x + 43, r.y + 16); }
    for (const d of s.drops) { g.fillStyle = BONUS[d.k][1]; g.beginPath(); g.arc(d.x, d.y, 14, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 16px sans-serif'; g.fillText(BONUS[d.k][0], d.x, d.y + 1); }
    const w = s.wide ? 160 : s.w; g.fillStyle = '#ff5a3c'; g.beginPath(); g.roundRect(s.x - w / 2, H - 32, w, 16, 8); g.fill(); g.strokeStyle = '#12303b'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#12303b'; for (const b of s.balls) { g.beginPath(); g.arc(b.x, b.y, 8, 0, 7); g.fill(); }
  }
  cv.addEventListener('pointermove', (e) => { if (s) { const r = cv.getBoundingClientRect(); s.x = (e.clientX - r.left) / r.width * W; } });
  cv.addEventListener('pointerdown', () => { if (s && !s.over) { if (!L.on) { L.start(); ui(); } launch(); } });
  const off = listen({ keydown: (e) => { if (blocked()) return; keys[e.key] = 1; if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); if (e.key === ' ' && s && !s.over) { if (!L.on) { L.start(); ui(); } launch(); } }, keyup: (e) => { delete keys[e.key]; } });
  ui(); draw();
  return () => { L.destroy(); off(); };
}
