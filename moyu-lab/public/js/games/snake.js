import { h, put, award, sfx } from '../ui.js';
import { db, update, me, best, count } from '../store.js';
import { face } from '../sprites.js';
const N = 20, C = 28, SPEED = { slow: 170, mid: 125, fast: 88 };
const D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
const FOOD = { rice: { c: '#ffffff', n: 1 }, chicken: { c: '#ffd23f', n: 5 }, tea: { c: '#ff8fa3', n: 2 } };

export function mount(root) {
  const cv = h('canvas.board', { width: N * C, height: N * C, 'aria-label': '貪吃蛇遊戲區' }), g = cv.getContext('2d'), head = new Image();
  head.src = face(me().img); head.onload = () => draw();
  const info = h('p.note', { role: 'status' }), panel = h('div.row.center'), pref = { speed: 'mid', wall: false, ...(db.stats.snake?.pref || {}) };
  let s = db.saves.snake || null, timer = null, queue = [], over = false;
  const start = () => { s = { body: [[9, 10], [8, 10], [7, 10]], dir: [1, 0], score: 0, foods: [], tick: 0, slow: 0, speed: pref.speed, wall: pref.wall }; feed('rice'); feed('rice'); over = false; queue = []; update((d) => { (d.stats.snake ||= {}).pref = { ...pref }; delete d.saves.snake; }); run(); };
  const free = () => { for (;;) { const p = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; if (![...s.body, ...s.foods.map((f) => f.p)].some((q) => q[0] === p[0] && q[1] === p[1])) return p; } };
  const feed = (k) => { if (s.body.length < N * N - 8) s.foods.push({ k, p: free(), ttl: k === 'rice' ? 0 : 55 }); };
  const run = () => { clearTimeout(timer); timer = setTimeout(step, SPEED[s.speed] * (s.slow > 0 ? 1.7 : 1) * Math.max(0.72, 1 - s.score / 260)); controls(); };
  const pause = () => { if (!timer) return; clearTimeout(timer); timer = null; if (!over) update((d) => { d.saves.snake = JSON.parse(JSON.stringify(s)); }); controls(); draw(); };
  function turn(d) {
    if (!s || over) return;
    if (!timer) run();
    const last = queue.at(-1) || s.dir;
    if (queue.length < 3 && (last[0] !== -d[0] || last[1] !== -d[1]) && (last[0] !== d[0] || last[1] !== d[1])) queue.push(d);
  }
  function step() {
    s.dir = queue.shift() || s.dir; s.tick++; if (s.slow) s.slow--;
    let p = [s.body[0][0] + s.dir[0], s.body[0][1] + s.dir[1]];
    const out = p.some((v) => v < 0 || v >= N);
    if (!s.wall) p = p.map((v) => (v + N) % N);
    const f = s.foods.findIndex((x) => x.p[0] === p[0] && x.p[1] === p[1]);
    const body = f < 0 ? s.body.slice(0, -1) : s.body;
    if ((s.wall && out) || body.some((q) => q[0] === p[0] && q[1] === p[1])) return die();
    s.body = [p, ...body];
    if (f >= 0) {
      const k = s.foods[f].k; s.score += FOOD[k].n; s.foods.splice(f, 1); sfx('eat');
      if (k === 'rice') feed('rice'); if (k === 'tea') s.slow = 40;
      if (Math.random() < 0.22) feed(Math.random() < 0.55 ? 'chicken' : 'tea');
    }
    s.foods = s.foods.filter((x) => !x.ttl || --x.ttl > 0);
    draw(); run();
  }
  function die() {
    timer = null; over = true; sfx('bad'); update((d) => { delete d.saves.snake; }); count('snake', 'play');
    const nb = s.score > 0 && best('snake', 'best', s.score); award(Math.min(8, Math.floor(s.score / 12)), '吃得不錯'); controls(nb); draw();
  }
  function controls(nb) {
    const b = db.stats.snake?.best || 0;
    info.textContent = !s ? '方向鍵、WASD、滑動或下面的按鈕控制' : over ? `${nb ? '新紀錄！' : '撞到了。'}這次 ${s.score} 分，最高 ${b} 分` : `${s.score} 分　最高 ${b}${timer ? (s.slow ? '　慢慢來中' : '') : '　暫停中，按方向繼續'}`;
    if (s && !over && timer && panel.dataset.m === 'run') return;
    panel.dataset.m = s && !over && timer ? 'run' : 'stop';
    const opt = (k, items) => h('div.seg', items.map(([v, t]) => h('button', { 'aria-pressed': String(pref[k] === v), onclick: () => { pref[k] = v; panel.dataset.m = ''; controls(); } }, t)));
    put(panel, timer ? h('button', { onclick: pause }, '暫停（空白鍵）') : [s && !over && h('button.primary', { onclick: run }, '繼續'), h('button', { cls: s && !over ? '' : 'primary', onclick: start }, s ? '重新開始' : '開始'), opt('speed', [['slow', '悠閒'], ['mid', '普通'], ['fast', '趕火車']]), opt('wall', [[false, '穿牆'], [true, '撞牆會死']])]);
  }
  function draw() {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.fillStyle = (x + y) % 2 ? '#8ed081' : '#9ad98d'; g.fillRect(x * C, y * C, C, C); }
    if (!s) { g.fillStyle = '#12303b'; g.font = '800 30px sans-serif'; g.textAlign = 'center'; g.fillText('按「開始」，去吃便當', N * C / 2, N * C / 2); return; }
    for (const f of s.foods) {
      const x = 0, y = 0;
      if (f.ttl && f.ttl < 15 && f.ttl % 4 < 2) continue;
      g.save(); g.translate((f.p[0] + 0.5) * C, (f.p[1] + 0.5) * C); g.scale(1.35, 1.35); g.translate(-C / 2, -C / 2);
      if (f.k === 'rice') { g.fillStyle = '#c23b22'; g.fillRect(x + 3, y + 6, 22, 17); g.fillStyle = '#fff'; g.fillRect(x + 5, y + 8, 11, 13); g.fillStyle = '#ffd23f'; g.fillRect(x + 17, y + 8, 6, 6); g.fillStyle = '#2f7d43'; g.fillRect(x + 17, y + 15, 6, 6); } else if (f.k === 'chicken') { g.fillStyle = '#d98a1c'; g.beginPath(); g.moveTo(x + 5, y + 4); g.lineTo(x + 24, y + 7); g.lineTo(x + 21, y + 24); g.lineTo(x + 4, y + 20); g.fill(); g.fillStyle = '#ffe08a'; for (const [a, b] of [[9, 9], [16, 11], [11, 16], [18, 18]]) g.fillRect(x + a, y + b, 3, 3); } else { g.fillStyle = '#fff'; g.fillRect(x + 7, y + 7, 14, 18); g.fillStyle = '#d9a06b'; g.fillRect(x + 8, y + 11, 12, 13); g.fillStyle = '#12303b'; for (const a of [9, 13, 17]) g.fillRect(x + a, y + 20, 3, 3); g.fillStyle = '#e8432e'; g.fillRect(x + 15, y + 1, 3, 10); }
      g.restore();
    }
    s.body.forEach(([x, y], i) => { if (!i) return; g.fillStyle = i % 2 ? '#ff6a45' : '#ff8a5c'; g.beginPath(); g.roundRect(x * C + 2, y * C + 2, C - 4, C - 4, 8); g.fill(); });
    const [x, y] = s.body[0]; g.fillStyle = over ? '#12303b' : '#fff'; g.beginPath(); g.roundRect(x * C - 4, y * C - 4, C + 8, C + 8, 9); g.fill(); if (head.complete) { g.imageSmoothingEnabled = false; g.drawImage(head, x * C - 1, y * C - 1, C + 2, C + 2); }
  }
  const key = (e) => {
    if (document.querySelector('dialog[open]')) return;
    const d = D[e.key] || D[e.key.toLowerCase()];
    if (d) { e.preventDefault(); if (!s) start(); turn(d); } else if (e.key === ' ' && s && !over) { e.preventDefault(); timer ? pause() : run(); }
  };
  let touch = null;
  cv.addEventListener('pointerdown', (e) => { touch = [e.clientX, e.clientY]; });
  cv.addEventListener('pointermove', (e) => { if (!touch) return; const dx = e.clientX - touch[0], dy = e.clientY - touch[1]; if (Math.hypot(dx, dy) > 24) { turn(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]); touch = [e.clientX, e.clientY]; } });
  const end = () => { touch = null; }, vis = () => { if (document.hidden) pause(); };
  addEventListener('pointerup', end); addEventListener('keydown', key); document.addEventListener('visibilitychange', vis);
  const pad = h('div.pad', [['↑', [0, -1]], ['←', [-1, 0]], ['↓', [0, 1]], ['→', [1, 0]]].map(([t, d]) => h('button', { 'aria-label': t, onpointerdown: (e) => { e.preventDefault(); turn(d); } }, t)));
  root.append(h('div.wrap.game.g-snake', info, cv, panel, pad));
  controls(); draw();
  return () => { pause(); removeEventListener('pointerup', end); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis); };
}
