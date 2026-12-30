// 回饋表單。有伺服器就直接送出；沒有就請 FormSubmit 代寄，寄不出去才用郵件程式或複製。
import { h, put, award, toast, sfx, copy } from './ui.js';
import { db, update, me, today } from './store.js';
import { GAMES } from './catalog.js';
import { online, post } from './net.js';
import { FEEDBACK_EMAIL, FEEDBACK_FORM, FEEDBACK_SEND } from './config.js';
const FACE = ['無聊', '還好', '普通', '好玩', '停不下來'], KIND = ['稱讚', '有 bug', '太難', '太簡單', '想要新功能', '其他'];
/** 把預先填入的連結拆成送出的網址和題號 */
export function formTarget(link) { const m = /^(https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+)\/viewform\?.*?\b(entry\.\d+)=/.exec(link); return m && { url: m[1] + '/formResponse', field: m[2] }; }
const FORM = formTarget(FEEDBACK_FORM);
/** 寫進 Google 表單。瀏覽器看不到對方的回應，只能知道有沒有送出去 */
async function toForm(text) {
  try { await fetch(FORM.url, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [FORM.field]: text }), signal: AbortSignal.timeout(15000) }); } catch { throw new Error('送不出去，可能是網路或這個頁面不允許對外連線'); }
}
/** 沒有伺服器時由 FormSubmit 轉寄到信箱 */
async function relay(b, plain) {
  let r;
  try { r = await fetch('https://formsubmit.co/ajax/' + FEEDBACK_SEND, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ _subject: `[摸魚研究所] ${b.game}${b.score ? ` ${b.score}/5` : ''}`, _template: 'box', _captcha: 'false', ...(b.email ? { email: b.email } : {}), message: plain }) }); } catch { throw new Error('寄不出去，可能是網路或這個頁面不允許對外連線'); }
  const j = await r.json().catch(() => ({}));
  if (/activat/i.test(j.message || '')) throw new Error('收件信箱還沒開通自動寄信');
  if (!r.ok || String(j.success) !== 'true') throw new Error('寄信服務現在沒有回應');
}
let draft = { score: 0, kind: '', text: '', email: '' };

export async function openFeedback(id) {
  if (document.querySelector('dialog[open]')) return;
  const live = await online(), auto = live || !!FORM || !!FEEDBACK_SEND, d = h('dialog.fb'), close = () => { d.close(); d.remove(); };
  let game = GAMES.find((g) => g.id === id)?.name || '整體';
  const text = h('textarea', { id: 'fbtext', rows: 4, maxLength: 2000, placeholder: '哪裡好玩、哪裡卡住、想要什麼，都可以說', value: draft.text, oninput: () => { draft.text = text.value; } });
  const email = h('input', { id: 'fbemail', type: 'email', maxLength: 100, placeholder: '想收到回覆再填', autocomplete: 'email', value: draft.email, oninput: () => { draft.email = email.value.trim(); } });
  const pick = (cur, items, set) => { const box = h('div.row.chips'); const draw = () => put(box, items.map(([v, t]) => h('button.small', { 'aria-pressed': String(cur === v), onclick: () => { cur = cur === v ? '' : v; set(cur || (typeof v === 'number' ? 0 : '')); sfx('tap'); draw(); } }, t))); draw(); return box; };
  const body = () => ({ game, score: draft.score || undefined, kind: draft.kind, text: draft.text, email: draft.email, name: me().name, screen: `${innerWidth}x${innerHeight}` });
  const plain = () => { const b = body(); return `遊戲：${b.game}\n好玩程度：${b.score ? `${b.score}／5 ${FACE[b.score - 1]}` : '沒有評分'}\n類型：${b.kind || '沒選'}\n玩家：${b.name}\n螢幕：${b.screen}\n\n${b.text}`; };
  const ready = () => { if (draft.score || draft.text.trim()) return true; toast('選個分數或寫點什麼再送出'); return false; };
  function thanks() {
    draft = { score: 0, kind: '', text: '', email: draft.email }; close(); sfx('win');
    if (db.stats.feedback?.last !== today()) { update((s) => { s.stats.feedback = { last: today() }; }); award(2, '謝謝你的回饋'); } else toast('收到了，謝謝你！');
  }
  const send = h('button.primary', { onclick: async () => {
    if (!ready()) return;
    if (draft.email && !email.checkValidity()) return toast('信箱格式不對，也可以留空');
    send.disabled = true;
    send.textContent = '寄送中……';
    try { if (live) await post('feedback', body()); else if (FORM) await toForm(plain() + (draft.email ? `\n\n回信：${draft.email}` : '')); else await relay(body(), plain()); thanks(); } catch (e) { toast(`${e.message}，內容還在，可以再試一次`); send.disabled = false; send.textContent = '送出'; if (!live) { put(spare, other()); spare.scrollIntoView({ block: 'end' }); } }
  } }, '送出');
  const mail = FEEDBACK_EMAIL && h('button.primary', { onclick: () => { if (ready()) location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(`[摸魚研究所] ${game}`)}&body=${encodeURIComponent(plain())}`; } }, '用郵件寄出');
  // 自動寄不出去時才需要的備案
  const spare = h('div'), other = () => [h('p', FEEDBACK_EMAIL ? `也可以自己寄：收件人 ${FEEDBACK_EMAIL}` : '也可以先複製起來，晚點再送。'), h('div.row', h('button.small', { onclick: () => { if (ready()) copy(plain()); } }, '複製內容'), mail)];
  d.append(h('h2', '玩起來怎麼樣？'), h('div.stack',
    h('label', '哪一款', h('select', { id: 'fbgame', onchange: (e) => { game = e.target.value; } }, ['整體', ...GAMES.map((g) => g.name)].map((n) => h('option', { value: n, selected: n === game }, n)))),
    h('div', h('b', '好玩程度'), pick(draft.score, FACE.map((t, i) => [i + 1, t]), (v) => { draft.score = v; })),
    h('div', h('b', '類型'), pick(draft.kind, KIND.map((t) => [t, t]), (v) => { draft.kind = v; })),
    h('label', '想說的話', text), auto && h('label', '你的信箱（可不填）', email),
    h('small', auto && !live ? `按送出就會傳給作者${FORM ? '' : '（由 FormSubmit 代寄）'}，會附上角色名字和視窗大小。` : live ? '會一起送出角色名字和視窗大小，方便找問題。' : FEEDBACK_EMAIL ? `會打開你的郵件程式，按下寄出才會送出。沒反應的話，按「複製內容」貼到信裡，寄到 ${FEEDBACK_EMAIL}` : '這個版本沒有伺服器，沒辦法直接寄出。可以複製內容，傳給分享遊戲給你的人。')),
  h('div.row.end', h('button', { onclick: close }, '取消'), !auto && h('button', { cls: mail ? '' : 'primary', onclick: () => { if (ready()) copy(plain()); } }, '複製內容'), auto ? send : mail), spare);
  d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.body.append(d); d.showModal();
}
