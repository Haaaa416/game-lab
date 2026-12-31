import { h, put, award, sfx } from '../ui.js';
import { db, best, count } from '../store.js';
import { loop } from '../loop.js';
import { shake } from '../fx.js';
import * as T from '../solo/typing-core.js';
import { norm } from '../rules/words.js';
export function mount(root) {
  let L = null; const el = h('div.wrap.game.tyg'); root.append(el);
  const intro = () => { L?.destroy(); L = null; put(el, h('div.page.setup', h('h1', '打字防禦戰'), h('p.lead', '信件一直掉下來。打出信上的回覆，就能把它擊退。'), h('div.tyguide', h('div.mail', h('small', '老師：等一下來找我'), h('b', '好的老師')), h('div', h('p', h('b', '上面的小字'), '是誰寄來、說了什麼，不用打。'), h('p', h('b', '白框裡的大字'), '是你的回覆，要打的就是這個。')),
      h('div.mail.boss', h('small', '審稿人 2：第三輪意見'), h('b', '感謝審稿人寶貴的意見')), h('p', '紅色是大封的信，字比較長，漏掉扣兩格信箱。'), h('div.mail.spam', h('small', '得獎通知：您是第一百萬名'), h('b', '廣告信，不用打')), h('p', '灰色虛線是廣告信，讓它掉下去就好，不扣分。')),
      h('ul', ['打完會自動送出，不用按 Enter。標點、空格和大小寫都不用管。', '不知道打哪個時，看輸入框上面的「現在打」。', '第一封會停下來等你，慢慢來。', '信箱有五格，信掉到底就少一格，用完就結束。'].map((t) => h('li', t))),
      h('details', h('summary', '會出現哪些字'), [['中文', T.ZH], ['English', T.EN]].map(([n, l]) => [h('h3', n), h('p.tywords', l.map((x) => h('span', x[2])))])), h('div.row', h('button.primary', { onclick: () => start('zh') }, '中文'), h('button.primary', { onclick: () => start('en') }, 'English')), db.stats.typing?.best > 0 && h('p', `最高 ${db.stats.typing.best} 分。`))); };
  function start(lang) {
    const s = T.create(lang), field = h('div.tyfield', { 'aria-label': '信件掉落區' }), info = h('p.note', { role: 'status' }), box = h('input', { placeholder: lang === 'zh' ? '在這裡打字' : 'type here', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'aria-label': '輸入回覆' }), nodes = new Map(), now = h('div.tynow', { 'aria-live': 'off' }); let comp = false;
    const pause = h('button.small', { onclick: () => { if (L.on) L.pause(); else { L.start(); box.focus(); } label(); } }, '暫停'), label = () => { pause.textContent = L.on ? '暫停' : '繼續'; field.classList.toggle('off', !L.on); };
    const ui = () => { info.textContent = `信箱 ${'■'.repeat(s.life)}${'□'.repeat(5 - s.life)}　${s.score} 分${s.combo > 2 ? `　連續 ${s.combo} 封` : ''}`; };
    // 標出現在該打哪一封，打過的字變綠色
    const look = () => {
      const m = T.aim(s, box.value), t = norm(box.value), ok = !!m && norm(m.word).startsWith(t); let k = 0, left = [...t].length;
      for (const [id, n] of nodes) n.classList.toggle('aim', id === m?.id);
      const key = m && `${m.id}/${ok ? t : '!'}/${comp}`; if (now.dataset.k === String(key)) return; now.dataset.k = String(key);
      if (m && ok) for (const c of m.word) { if (!left) break; k += c.length; if (norm(c)) left--; }
      put(now, m ? ['現在打', h('b', h('i', m.word.slice(0, k)), m.word.slice(k)), !ok && !comp && t && h('span', '打錯了，刪掉重打，或看其他封'), s.wait && ok && !t && h('span', '第一封會等你')] : h('span', '等下一封信'));
    };
    const feed = () => { if (!L.on && !s.over) { L.start(); label(); } if (T.type(s, box.value)) { box.value = ''; flush(); } look(); };
    box.addEventListener('compositionstart', () => { comp = true; look(); }); box.addEventListener('compositionend', () => { comp = false; setTimeout(feed); }); box.addEventListener('input', (e) => { if (!comp && !e.isComposing) feed(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && box.value) { if (!T.type(s, box.value)) { s.combo = 0; sfx('bad'); } box.value = ''; flush(); } });
    function flush() {
      for (const [k, m, p] of s.ev.splice(0)) { const n = nodes.get(m.id); nodes.delete(m.id); if (k === 'hit') { sfx(m.kind === 'boss' ? 'win' : 'coin'); if (n) { n.classList.add('gone'); n.append(h('em', `+${p}`)); setTimeout(() => n.remove(), 380); } } else { n?.remove(); sfx('hit'); shake(field); } } ui();
    }
    L?.destroy();
    L = loop({ update() { T.step(s, 1 / 60); if (s.ev.length) flush(); if (s.over) end(); }, draw() { for (const m of s.mails) { let n = nodes.get(m.id); if (!n) { n = h('div.mail', { cls: m.kind, style: { left: `${m.lane * 33.33}%` } }, h('small', `${m.from}：${m.subj}`), h('b', m.word || '廣告信，不用打')); nodes.set(m.id, n); field.append(n); } n.style.top = `${m.y}%`; } for (const [id, n] of nodes) if (!s.mails.some((m) => m.id === id)) { n.remove(); nodes.delete(id); } look(); }, onPause: label });
    function end() { L.stop(); count('typing', 'play'); const rec = best('typing', 'best', s.score); award(Math.min(8, 1 + Math.floor(s.score / 150)), '信箱清空大賽'); sfx('bad'); box.blur(); const cpm = Math.round(s.typed / Math.max(1, s.t) * 60); put(el, h('div.page.setup', h('h1', '信箱爆了'), h('p.lead', `${s.score} 分，擊退 ${s.kills} 封，最長連續 ${s.top} 封。${rec ? '新紀錄！' : ''}`), h('p', `每分鐘 ${cpm} 個字。平常回信有這麼快就好了。`), h('div.row', h('button.primary', { onclick: () => start(lang) }, '再來一次'), h('button', { onclick: intro }, '回上一頁')))); }
    put(el, info, field, now, h('div.tybox', box, pause)); ui(); L.start(); box.focus({ preventScroll: true });
  }
  intro(); return () => L?.destroy();
}
