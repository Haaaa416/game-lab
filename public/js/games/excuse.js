// 藉口鑑定所：連線（paint 給 pages/online.js 用）、同一台裝置輪流、一個人給機器鑑定。
import * as rules from '../rules/excuse.js';
import { SCENES, WORDS, STARTS, appraise } from '../solo/excuses.js';
import { h, put, avatar, award, toast, sfx, copy, confirmBox } from '../ui.js';
import { update, count, me } from '../store.js';
import { online, post, player } from '../net.js';
import { clock } from '../clock.js';
import { mark } from '../medals.js';
const { MAX, VOTE, BONUS, hasWord } = rules;
const mix = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

/** 寫藉口的框：字數、必須出現的詞有沒有用到、想不出來時給開頭 */
function pen(word, send, label = '交出去') {
  const box = h('textarea', { maxLength: MAX, rows: 2, placeholder: '你的藉口是……', 'aria-label': '你的藉口' }), n = h('small'), chip = word && h('span.xchip');
  const paint = () => { n.textContent = `${[...box.value].length}／${MAX}`; if (chip) { const ok = hasWord(box.value, word); chip.textContent = ok ? `用到「${word}」，+${BONUS}` : `用到「${word}」可以 +${BONUS}`; chip.classList.toggle('ok', ok); } };
  const go = () => { const t = box.value.trim(); if (t) send(t); else toast('寫點什麼再交'); };
  box.oninput = paint; box.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); go(); } };
  const btn = h('button.primary', { onclick: go }, label);
  paint();
  return { box, btn, paint, el: h('div.xpen', chip, box, h('div.row', btn, h('button.small', { onclick: () => { if (!box.value.trim()) box.value = STARTS[Math.floor(Math.random() * STARTS.length)]; else toast('你已經開始編了，繼續'); paint(); box.focus(); } }, '給我一個開頭'), n)) };
}
const verdict = (t) => { const a = appraise(t); return h('p.xmachine', h('b', '鑑定機'), a.serious ? a.note : `可信度 ${a.trust}%，聽過 ${a.heard} 次。${a.note}`); };

export const game = {
  rules, title: '藉口鑑定所', noBots: true,
  build(ui) {
    ui.clock = clock(ui); ui.head = h('b'); ui.scene = h('p.xscene'); ui.body = h('div'); ui.list = h('ul.rank');
    ui.root = h('div.excuse', h('div', h('div.topline', ui.head, ui.clock.el), ui.clock.meter, ui.scene, ui.body), h('div.side', ui.list));
  },
  paint({ el, view: v, seat, players, act, ui, note, redraw }) {
    if (!ui.root) this.build(ui);
    if (!el.contains(ui.root)) el.replaceChildren(ui.root);
    const key = `${v.no}${v.phase}`, fresh = ui.key !== key, nm = (i) => (i === seat ? '你' : players[i]?.name || '離開了');
    if (ui.v !== v) { ui.v = v; ui.until = Date.now() + v.left; ui.span = v.span; ui.beep = v.phase === 'write' || v.phase === 'vote'; }
    ui.key = key; ui.clock.el.hidden = ui.clock.meter.hidden = !!v.over; if (!v.over) ui.clock.run();
    ui.head.textContent = v.over ? '結案報告' : `狀況 ${v.no + 1}／${v.rounds}`; ui.scene.hidden = !!v.over; ui.scene.textContent = v.scene;
    const DONE = { write: '交了', vote: '投了', reveal: '看完了' }[v.phase], WAIT = { write: '在編', vote: '在想', reveal: '' }[v.phase];
    put(ui.list, v.scores.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]).map(([n, i]) => h('li', { cls: (v.done.includes(i) ? 'got ' : '') + (v.gone[i] ? 'gone' : '') }, avatar(players[i]?.img, 32), h('span', h('b', nm(i)), h('small', v.gone[i] ? '離開了' : players[i]?.away ? '斷線中' : v.done.includes(i) ? DONE : WAIT || '')), h('b.pts', n), v.phase === 'reveal' && v.gain[i] > 0 && h('em', `+${v.gain[i]}`))));
    if (v.phase === 'write') {
      // 輸入框只在換題時重建，別人交卷時才不會打斷你打字
      if (fresh || !ui.pen) { ui.pen = pen(v.word, (t) => act({ text: t })); ui.sent = h('p.dim', { role: 'status' }); if (v.text) { ui.pen.box.value = v.text; ui.pen.paint(); } put(ui.body, ui.pen.el, ui.sent); if (matchMedia('(hover: hover)').matches) ui.pen.box.focus({ preventScroll: true }); }
      ui.pen.btn.textContent = v.text ? '改成這個' : '交出去'; ui.sent.textContent = v.text ? `已交出：「${v.text}」。時間到之前都可以改。` : '大家不會知道是誰寫的，投完票才公布。';
      note('');
    } else if (v.phase === 'vote') {
      if (fresh) ui.pick = v.vote ? [...v.vote] : [null, null];
      const set = (k, i) => { ui.pick[k] = i; sfx('tap'); if (ui.pick.every((x) => x !== null)) act({ vote: ui.pick }); redraw(); };
      put(ui.body, h('div.xlist', v.list.map((x, i) => h('article', { cls: x.mine ? 'xown' : '' }, h('p', x.text), x.mine ? h('small', '這是你寫的') : h('div.row', ['我會信', '笑出來'].map((t, k) => h('button.small', { 'aria-pressed': String(ui.pick[k] === i), onclick: () => set(k, i) }, t)))))));
      note(v.vote ? '投好了，時間到之前可以改。' : '選一個你會信的，再選一個讓你笑出來的，可以是同一個。');
    } else if (v.phase === 'reveal') {
      const face = (t, by) => h('span.xby', t, by.length ? by.map((j) => avatar(players[j]?.img, 24, players[j]?.name || '')) : '沒有人');
      put(ui.body, v.list.length ? h('div.xlist', [...v.list].sort((a, b) => v.gain[b.seat] - v.gain[a.seat]).map((x) => h('article', { cls: x.mine ? 'xown' : '' }, h('div.xwho', avatar(players[x.seat]?.img, 32), h('b', nm(x.seat)), v.gain[x.seat] > 0 && h('em', `+${v.gain[x.seat]}`)), h('p', x.text), h('div.row', face('會信：', x.by[0]), face('笑了：', x.by[1]), x.word && h('span.xchip.ok', `用到「${v.word}」`)), verdict(x.text)))) : h('p.lead', '這題沒有人編得出來，只好直接道歉。'),
        h('div.row.center', h('button.primary', { disabled: v.done.includes(seat), onclick: () => act({ ready: 1 }) }, v.done.includes(seat) ? '等其他人看完' : v.no + 1 < v.rounds ? '下一個狀況' : '看結果')));
      note('');
    } else {
      const top = (a) => { const m = Math.max(...a); return m ? `${a.flatMap((x, i) => (x === m ? [nm(i)] : [])).join('、')}（${m} 票）` : '從缺'; };
      put(ui.body, h('div.xcert', h('h2', '本場最佳藉口'), v.best ? [h('p.dim', v.best.scene), h('p.xbest', `「${v.best.text}」`), h('p', avatar(players[v.best.seat]?.img, 32), ' ', h('b', nm(v.best.seat)))] : h('p', '從缺。各位都是誠實的人。'),
        h('dl', h('dt', '最多人信'), h('dd', top(v.trust)), h('dt', '最多人笑'), h('dd', top(v.laugh))), v.best && h('button', { onclick: () => copy(`【藉口鑑定所 本場最佳】\n狀況：${v.best.scene}\n${players[v.best.seat]?.name || ''}：「${v.best.text}」`) }, '複製到群組')));
    }
  },
};

export function mount(root) {
  let paid = false;
  const page = (...k) => { put(root, h('div.wrap.page.setup', ...k)); scrollTo(0, 0); };
  function home() {
    const go = async () => {
      if (!await online()) { location.hash = 'online'; return; }
      try { const r = await post('rooms', { game: 'excuse', player: player() }); update((d) => { d.room = { code: r.code, token: r.token }; }); mark('host'); location.hash = 'room-' + r.code; } catch (e) { toast(e.message); }
    };
    let n = 4; const num = h('b.num', '4 人'), set = (d) => { n = Math.max(3, Math.min(8, n + d)); num.textContent = `${n} 人`; };
    page(h('h1', '藉口鑑定所'), h('p.lead', '出了一個狀況，每個人匿名編一個藉口，大家投票決定誰最可信、誰最好笑。'), h('div.ways',
      h('section', h('h3', '揪朋友或實驗室'), h('p', '3 到 8 人，各用各的手機或電腦。房號丟進群組就能開始，一場大約十分鐘。'), h('div.row', h('button.primary', { onclick: go }, '開一個房間'), h('a.btn', { href: '#online' }, '我有房號'))),
      h('section', h('h3', '圍著同一台裝置'), h('p', '輪流偷偷寫，寫完一起看、一起決定。三個狀況。'), h('div.row', h('button.small', { onclick: () => set(-1), 'aria-label': '少一人' }, '－'), num, h('button.small', { onclick: () => set(1), 'aria-label': '多一人' }, '＋'), h('button', { onclick: () => party(n) }, '開始'))),
      h('section', h('h3', '一個人'), h('p', '把藉口交給鑑定機，它會告訴你可信度和聽過幾次。'), h('div.row', h('button', { onclick: () => machine() }, '送交鑑定')))),
    h('details', h('summary', '規則'), h('ul', [`每個狀況有 80 秒可以寫，最多 ${MAX} 個字。`, `每題有一個指定的詞，藉口裡用到就加 ${BONUS} 分。`, `投票時看不到是誰寫的。一票「我會信」或「笑出來」都是 ${VOTE} 分，不能投自己。`, '投完才公布作者。鑑定機只看關鍵字亂講，不影響分數。'].map((t) => h('li', t)))));
  }
  function machine() {
    let sc = SCENES[Math.floor(Math.random() * SCENES.length)]; const scene = h('p.xscene', sc), out = h('div', { role: 'status' });
    const p = pen(null, (t) => {
      const a = appraise(t); if (a.serious) mark('serious'); else if (a.trust < 10) mark('liar'); sfx(a.serious || a.trust < 45 ? 'card' : 'coin'); count('excuse', 'play'); if (!paid && !a.serious) { paid = true; award(1, '勇於面對'); }
      const bar = (n, v, w) => h('div.xbar', h('span', n), h('div.meter', h('i', { style: { width: `${w}%` } })), h('b', v));
      put(out, h('div.xcert', h('h2', '鑑定書'), h('p.xbest', `「${t}」`), a.serious ? h('p', a.note) : [bar('可信度', `${a.trust}%`, a.trust), bar('原創度', `${a.fresh}%`, a.fresh), bar('老師聽過', `${a.heard} 次`, Math.min(100, Math.sqrt(a.heard) * 4.3)), h('p', a.note), h('p.xstamp', a.stamp), h('button', { onclick: () => copy(`【藉口鑑定所】\n狀況：${sc}\n${me().name}：「${t}」\n可信度 ${a.trust}%，老師聽過 ${a.heard} 次\n鑑定結果：${a.stamp}。${a.note}`) }, '複製給朋友')]));
      out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, '送交鑑定');
    page(h('h1', '送交鑑定'), scene, h('div.row', h('button.small', { onclick: () => { sc = mix(SCENES.filter((x) => x !== sc))[0]; scene.textContent = sc; put(out); p.box.value = ''; p.paint(); sfx('card'); } }, '換一個狀況'), h('button.small', { onclick: home }, '回上一頁')), p.el, out, h('p.dim', '鑑定機看關鍵字亂講，純屬娛樂。'));
  }
  function party(n) {
    const score = Array(n).fill(0), name = (i) => `${i + 1} 號`, ROUNDS = 3, scenes = mix(SCENES).slice(0, ROUNDS), words = mix(WORDS).slice(0, ROUNDS); let no = 0;
    const quit = h('button', { onclick: async () => { if (await confirmBox('不玩了嗎？', '這一場的分數會清掉。', '離開')) home(); } }, '離開');
    const board = (on = -1) => h('div.partyscore', score.map((x, i) => h('span', { cls: i === on ? 'on' : '' }, name(i), h('b', x))));
    const round = () => {
      const texts = [];
      const write = (i) => page(board(i), h('h1', `把裝置交給 ${name(i)}`), h('p.lead', '其他人先不要看。'), h('div.row', h('button.primary', { onclick: () => { const p = pen(words[no], (t) => { texts[i] = t; sfx('card'); if (i + 1 < n) write(i + 1); else judge(); }, '寫好了，藏起來'); page(board(i), h('p.dim', `狀況 ${no + 1}／${ROUNDS}`), h('p.xscene', scenes[no]), p.el); p.box.focus(); } }, `我是 ${name(i)}`), quit));
      const judge = () => {
        const order = mix(texts.map((_, i) => i)), pick = [null, null], list = h('div.xlist'), ok = h('button.primary', { disabled: true, onclick: () => show(order, pick) }, '公布作者');
        const draw = () => { put(list, order.map((i) => h('article', h('p', texts[i]), h('div.row', ['最可信', '最好笑'].map((t, k) => h('button.small', { 'aria-pressed': String(pick[k] === i), onclick: () => { pick[k] = i; sfx('tap'); draw(); } }, t)))))); ok.disabled = pick.includes(null); };
        draw(); page(h('h1', '一起鑑定'), h('p.xscene', scenes[no]), h('p', '大聲唸出來，討論後各選一個。先不要承認是誰寫的。'), list, h('div.row', ok));
      };
      const show = (order, pick) => {
        const gain = texts.map((t, i) => (hasWord(t, words[no]) ? BONUS : 0) + pick.filter((k) => k === i).length * VOTE); gain.forEach((g, i) => { score[i] += g; }); sfx('win');
        page(h('h1', '原來是你'), board(), h('div.xlist', [...order].sort((a, b) => gain[b] - gain[a]).map((i) => h('article', h('div.xwho', h('b', name(i)), gain[i] > 0 && h('em', `+${gain[i]}`)), h('p', texts[i]), h('div.row', pick[0] === i && h('span.xchip.ok', '最可信'), pick[1] === i && h('span.xchip.ok', '最好笑'), hasWord(texts[i], words[no]) && h('span.xchip.ok', `用到「${words[no]}」`)), verdict(texts[i])))), h('div.row', h('button.primary', { onclick: () => { if (++no < ROUNDS) round(); else end(); } }, no + 1 < ROUNDS ? '下一個狀況' : '看結果')));
      };
      write(0);
    };
    const end = () => { count('excuse', 'play'); award(3, '大家都編完了'); const m = Math.max(...score); page(h('h1', `${score.flatMap((x, i) => (x === m ? [name(i)] : [])).join('、')} 最會編`), h('p.lead', '以後他說的話，請大家斟酌。'), board(), h('div.row', h('button.primary', { onclick: () => party(n) }, '再來一場'), h('button', { onclick: home }, '回上一頁'))); };
    round();
  }
  home();
}
