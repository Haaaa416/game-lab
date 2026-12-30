import { h, put, award, sfx, toast } from '../ui.js';
import { db, update, count } from '../store.js';
import { fish } from '../sprites.js';
import * as F from '../solo/fish-core.js';
import { loop, listen, blocked } from '../loop.js';
import { burst, banner, shake } from '../fx.js';
export function mount(root) {
  const el = h('div.wrap.page.g-fish'); root.append(el);
  update((d) => { d.stats.fishing = { coin: 0, rod: 0, dex: {}, n: 0, ...d.stats.fishing }; });
  const S = () => db.stats.fishing, kinds = () => Object.keys(S().dex).length;
  let spot = 'pool', st = 'idle', timer = null, cur = null, pos = 0, dir = 1, zone = [0, 0], hits = 0, tab = 'fish', catchInfo = null;
  const rar = (r) => h('span.rar', { cls: 'r' + r }, F.RARE[r]);
  const mark = h('i.needle'), L = loop({ update: () => { pos += dir * F.fight(F.FISH[cur.id].r).speed; if (pos > 1 || pos < 0) { dir *= -1; pos = Math.max(0, Math.min(1, pos)); } }, draw: () => { mark.style.left = pos * 100 + '%'; }, onPause: () => { st = 'idle'; draw(); } });
  const newZone = () => { const w = F.RODS[S().rod].zone - hits * 0.03; const a = Math.random() * (1 - w); zone = [a, a + w]; };
  function press() {
    if (st === 'idle' || st === 'got' || st === 'lost') {
      st = 'wait'; catchInfo = null; sfx('place');
      timer = setTimeout(() => { st = 'bite'; sfx('turn'); draw(); timer = setTimeout(() => { st = 'lost'; draw('反應慢了半拍，牠吃完就走了'); }, 1100); }, 1200 + Math.random() * 3200);
    } else if (st === 'wait') { clearTimeout(timer); st = 'lost'; return draw('太早拉了，水面只剩泡泡'); } else if (st === 'bite') { clearTimeout(timer); cur = F.roll(spot, S().rod, new Date().getHours()); hits = 0; pos = 0; dir = 1; newZone(); st = 'fight'; sfx('hit'); draw(); L.start(); return; } else if (st === 'fight') {
      if (pos < zone[0] || pos > zone[1]) { L.stop(); st = 'lost'; sfx('bad'); return draw('線鬆了，牠回頭看了你一眼'); }
      sfx('eat');
      if (++hits >= F.fight(F.FISH[cur.id].r).hits) { L.stop(); return land(); }
      newZone();
    }
    draw();
  }
  function land() {
    const f = F.FISH[cur.id], old = S().dex[cur.id], v = F.price(cur.id, cur.q), first = !old, big = old && cur.cm > old.cm;
    update((d) => { const s = d.stats.fishing; s.coin += v; s.n++; s.dex[cur.id] = { n: (old?.n || 0) + 1, cm: Math.max(old?.cm || 0, cur.cm) }; s.best = Object.keys(s.dex).length; });
    catchInfo = { f, v, first, big, cm: cur.cm }; st = 'got'; sfx(f.r > 3 ? 'jackpot' : first ? 'win' : 'coin'); count('fishing', 'play');
    if (f.r > 3) { banner(f.r === 5 ? '傳說中的魚！' : '很稀有！', f.name, 'win', 1800); burst(f.r === 5 ? 3 : 1.4); shake(); }
    if (first) award(f.r > 3 ? 3 : 1, '圖鑑新增'); if (kinds() === Object.keys(F.FISH).length && first) award(30, '圖鑑全滿，你是真的很會摸魚');
    draw();
  }
  function draw(msg) {
    const s = S(), sp = F.SPOTS[spot], night = F.isNight(new Date().getHours());
    const text = { idle: '按下去拋竿，等魚咬了再按一次', wait: '等……還沒……', bite: '咬了！快按！', fight: `指針在黃色裡面時按！（${hits}／${F.fight(F.FISH[cur?.id || 'slack'].r).hits}）`, lost: msg || '跑掉了', got: '' }[st];
    put(el, h('h1', '摸魚池'), h('div.row', h('div.seg', [['fish', '釣魚'], ['dex', `圖鑑 ${kinds()}／${Object.keys(F.FISH).length}`], ['shop', '釣具行']].map(([k, t]) => h('button', { 'aria-pressed': String(tab === k), onclick: () => { stop(); tab = k; draw(); } }, t))), h('b', `${s.coin} 元`)),
      tab === 'fish' ? [h('div.row.spots', Object.entries(F.SPOTS).map(([k, p]) => h('button', { disabled: kinds() < p.need, cls: spot === k ? 'claim' : '', onclick: () => { stop(); spot = k; draw(); } }, kinds() < p.need ? `${p.name}（圖鑑 ${p.need} 種解鎖）` : p.name))),
        h('div.water', { cls: spot + (night ? ' night' : ''), onclick: (e) => { if (!e.target.closest('button')) press(); } }, h('span.where', `${sp.name}：${sp.desc}`),
          catchInfo ? h('div.caught', h('img', { src: fish(...catchInfo.f.c), alt: '' }), h('h2', catchInfo.f.name), h('p', rar(catchInfo.f.r), ` ${catchInfo.cm} 公分　賣了 ${catchInfo.v} 元`), h('p', catchInfo.f.d), (catchInfo.first || catchInfo.big) && h('b.new', catchInfo.first ? '新發現！' : '破紀錄大小！')) : h('div.bob', { cls: st }),
          st === 'fight' && h('div.tension', h('u', { style: { left: zone[0] * 100 + '%', width: (zone[1] - zone[0]) * 100 + '%' } }), mark)),
        h('p.note', { role: 'status' }, text || '　'), h('div.row.center', h('button.primary.cast', { onclick: press }, { idle: '拋竿', wait: '……', bite: '拉！', fight: '收線！', lost: '再拋一次', got: '再拋一次' }[st])), h('p.dim.center', `空白鍵也可以。${night ? '現在是晚上，有些魚只有這時候出來。' : '有些魚晚上八點後才出來。'}`)]
        : tab === 'dex' ? Object.entries(F.SPOTS).map(([k, p]) => [h('h2', p.name), h('div.dex', Object.entries(F.FISH).filter(([, f]) => f.s === k).map(([id, f]) => { const got = s.dex[id]; return h('div', { cls: got ? '' : 'unk' }, h('img', { src: fish(...(got ? f.c : ['#9fb4ba', '#8aa0a7'])), alt: '' }), h('b', got ? f.name : '？？？'), rar(f.r), got ? [h('p', f.d), h('small', `釣過 ${got.n} 次，最大 ${got.cm} 公分`)] : h('p', f.t === 'night' ? '好像只在晚上出現' : f.t === 'day' ? '好像只在白天出現' : '還沒遇過')); }))])
          : [h('p.lead', '好的釣竿黃色區域比較大，也比較容易遇到稀有的魚。'), h('div.cards', F.RODS.map((r, i) => h('button.gcard', { disabled: i !== s.rod + 1 || s.coin < r.price, cls: i <= s.rod ? 'good' : '', onclick: () => { update((d) => { d.stats.fishing.coin -= r.price; d.stats.fishing.rod = i; }); sfx('win'); toast(`換成「${r.name}」了`); draw(); } }, h('b', r.name), h('span', `黃色區域 ${Math.round(r.zone * 100)}%`), h('small', i <= s.rod ? '已擁有' : `${r.price} 元${i > s.rod + 1 ? '（先買前一把）' : ''}`))))]);
  }
  const stop = () => { clearTimeout(timer); L.stop(); st = 'idle'; catchInfo = null; };
  draw();
  const off = listen({ keydown: (e) => { if (e.key === ' ' && tab === 'fish' && !blocked() && !e.repeat) { e.preventDefault(); press(); } } });
  return () => { stop(); L.destroy(); off(); };
}
