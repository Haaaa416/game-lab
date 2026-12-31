import { db, update, title } from './store.js';
import { face } from './sprites.js';

/** 小型 DOM 工具：h('button.primary', {onclick}, '文字', 節點…)。文字一律以 textContent 處理。 */
export function h(sel, props, ...kids) {
  if (props instanceof Node || typeof props !== 'object' || Array.isArray(props) || props === null) { kids.unshift(props); props = {}; }
  const [tag, ...cls] = sel.split('.'), el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (tag === 'button') el.type = 'button';
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'cls') el.classList.add(...String(v).split(' ').filter(Boolean));
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}
export const put = (el, ...kids) => { el.replaceChildren(...kids.flat(3).filter((c) => c !== null && c !== undefined && c !== false)); return el; };
export const avatar = (img, size = 40, alt = '') => h('img.avatar', { src: face(img), alt, width: size, height: size, draggable: false });
/** 靜態、程式自己寫的 SVG 才用這個，不放任何外來字串 */
export function svg(markup) { const t = document.createElement('template'); t.innerHTML = markup; return t.content.firstElementChild; }

// 訊息一則一則排隊，連續兩件好事才不會互相蓋掉
const queue = [];
let toasting = null;
export function toast(msg) { if (queue.at(-1) !== msg) queue.push(msg); if (queue.length > 5) queue.splice(1, queue.length - 5); if (!toasting) nextToast(); }
/** 對剛剛的操作的回應：插隊，不等前面的 */
export function toastNow(msg) { queue.length = 0; clearInterval(toasting); toasting = null; toast(msg); }
function nextToast() {
  const msg = queue.shift();
  let el = document.querySelector('#toast');
  if (msg === undefined) { el?.classList.remove('on'); toasting = null; return; }
  el ||= h('div', { id: 'toast', role: 'status' });
  // 對話框開著時要放進對話框裡，否則會被蓋在後面
  const host = document.querySelector('dialog[open]') || document.body;
  if (el.parentElement !== host) host.append(el);
  el.textContent = msg; el.classList.add('on');
  const t0 = Date.now();
  toasting = setInterval(() => { if (Date.now() - t0 > (queue.length ? 1300 : 2600)) { clearInterval(toasting); nextToast(); } }, 100);
}
/** 對話框；actions: [[文字, 回傳值, 樣式]] */
export function dialog({ title: t, body, actions = [['好', true, 'primary']], wide }) {
  return new Promise((done) => {
    const d = h('dialog', { cls: wide ? 'wide' : '' });
    const close = (v) => { d.close(); d.remove(); done(v); };
    d.append(h('h2', t), h('div.body', typeof body === 'string' ? h('p', body) : body), h('div.row.end', actions.map(([label, v, c]) => h('button', { cls: c || '', onclick: () => close(v) }, label))));
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(undefined); });
    document.body.append(d); d.showModal();
  });
}
export const confirmBox = (t, body, yes = '確定') => dialog({ title: t, body, actions: [['取消', false], [yes, true, 'primary']] });

export function award(n, why) {
  if (n <= 0) return;
  const before = title(db.earned);
  update((d) => { d.credits += n; d.earned += n; });
  const now = title(db.earned);
  toast(`＋${n} 學分　${why}`);
  if (now !== before) { toast(`升級！你現在是「${now}」`); sfx('win'); }
}

/** 花學分；不夠就提示並回傳 false */
export function spend(n, why) {
  if (db.credits < n) { sfx('bad'); toastNow(`學分不夠，還差 ${n - db.credits}。先去別門課賺一點`); return false; }
  update((d) => { d.credits -= n; }); toastNow(`−${n} 學分　${why}`); return true;
}
/** 「重新玩」按鈕：先確認再執行 */
export const restart = (label, body, f) => h('button', { onclick: async () => { if (await confirmBox('要重新玩嗎？', body, '重新玩')) f(); } }, label);

let ac, noiseBuf;
// 每個音：[頻率, 長度, 波形, 音量, 滑到的頻率]；頻率 0 是雜音（敲牌、洗牌的質感），第五格是濾波頻率
const SQ = 'square', TR = 'triangle', NOTES = {
  jump: [[330, 0.09, TR, 0.12, 560]], jump2: [[560, 0.07, TR, 0.15, 900], [900, 0.13, TR, 0.15, 1500]],
  wood: [[0, 0.02, '', 0.4, 1500], [620, 0.14, 'sine', 0.35, 430]],
  tap: [[520, 0.04]], place: [[300, 0.05], [190, 0.05]], turn: [[660, 0.07, TR, 0.09], [880, 0.1, TR, 0.09]], eat: [[700, 0.05], [1000, 0.06]], bad: [[220, 0.12], [150, 0.2]], hit: [[0, 0.06, '', 0.16, 900], [160, 0.07]],
  win: [[523, 0.09], [659, 0.09], [784, 0.09], [1046, 0.24, SQ, 0.045]],
  tile: [[0, 0.035, '', 0.3, 2600], [1500, 0.02, TR, 0.06]], clack: [[0, 0.04, '', 0.4, 1800], [0, 0.06, '', 0.35, 1100], [420, 0.08, TR, 0.12]],
  card: [[0, 0.07, '', 0.13, 3800]], stone: [[0, 0.03, '', 0.28, 1300], [240, 0.05, TR, 0.14]], coin: [[988, 0.06], [1319, 0.18]],
  check: [[440, 0.08], [440, 0.05, TR, 0], [660, 0.18]], boom: [[0, 0.25, '', 0.5, 260], [90, 0.2, TR, 0.25, 40]], buy: [[660, 0.06, TR, 0.1], [990, 0.06, TR, 0.1], [1320, 0.14, TR, 0.1]], blip: [[380, 0.03, TR, 0.07], [470, 0.03, TR, 0.07]],
  jackpot: [[523, 0.08], [659, 0.08], [784, 0.08], [1046, 0.1], [784, 0.08], [1046, 0.1], [1319, 0.36, SQ, 0.05]],
};
export function sfx(name) {
  if (!db.sound) return;
  try {
    ac ||= new AudioContext();
    if (ac.state === 'suspended') ac.resume();
    let t = ac.currentTime;
    for (const [f, d, type = SQ, vol = 0.035, to] of NOTES[name] || []) {
      const g = ac.createGain();
      g.gain.setValueAtTime(Math.max(vol, 0.0001), t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      g.connect(ac.destination);
      let o;
      if (f) { o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(g); } else {
        if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const x = noiseBuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
        o = ac.createBufferSource(); o.buffer = noiseBuf; const q = ac.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = to; q.Q.value = 0.8; o.connect(q).connect(g);
      }
      o.start(t); o.stop(t + d); t += d * 0.9;
    }
  } catch { /* 沒有音效也能玩 */ }
}
export async function copy(text) { try { await navigator.clipboard.writeText(text); toast('已複製'); return true; } catch { toast('這個瀏覽器不給複製，請手動選取'); return false; } }
