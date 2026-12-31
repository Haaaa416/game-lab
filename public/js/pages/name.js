// 取名字、選頭像。第一次進來（包含從房號或邀請網址）會先到這裡，之後也能從學生證打開。
import { h, put, avatar, toastNow, sfx } from '../ui.js';
import { db, me, unnamed, update } from '../store.js';
import { PRESETS, TINTS, tintOf, mainColor } from '../sprites.js';
import { dress } from '../look.js';
import { typed } from '../net.js';
import { cropper } from './profile.js';

const pick = (n) => Math.floor(Math.random() * n);
export function mount(root, { first, room, go }) {
  const c = me(), wrap = h('div.wrap.page'); root.append(wrap);
  let img = c.base || c.img, name = unnamed() ? '' : c.name;
  // 沒動過預設頭像的新玩家，先隨機給一個，才不會大家都長一樣
  if (first && img === 'sprite:cat' && !c.acc && !db.earned) img = 'sprite:' + PRESETS[pick(PRESETS.length)] + (pick(8) || '');
  let photo = tintOf(img) ? null : img;
  const crop = h('div'), look = h('div.nmlook');
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (f) { put(crop, cropper(f, (r) => { put(crop); if (r) { img = photo = r.img; draw(); } }, false)); crop.scrollIntoView({ block: 'center' }); }
  } });
  const box = h('input', { id: 'myname', maxLength: 12, value: name, placeholder: '大家怎麼叫你', autocomplete: 'nickname', required: false });
  const set = (v) => { img = v; sfx('tap'); draw(); };
  function draw() {
    const t = tintOf(img), n = t ? t.tint : 0;
    put(look, h('div.nmbig', avatar(img, 128, '目前的頭像')), h('div.stack',
      h('div.nmrow', { role: 'group', 'aria-label': '頭像' }, PRESETS.map((p, i) => h('button.preset', { cls: t?.id === p ? 'on' : '', 'aria-pressed': String(t?.id === p), 'aria-label': `頭像 ${i + 1}`, onclick: () => set('sprite:' + p + (n || '')) }, avatar('sprite:' + p + (n || ''), 48))),
        photo && h('button.preset', { cls: img === photo ? 'on' : '', 'aria-pressed': String(img === photo), 'aria-label': '自己的圖片', onclick: () => set(photo) }, avatar(photo, 48))),
      t && h('div.nmrow', { role: 'group', 'aria-label': '顏色' }, TINTS.map((x, i) => h('button.nmtint', { cls: i === n ? 'on' : '', 'aria-pressed': String(i === n), 'aria-label': i ? `顏色 ${i}` : '原色', style: { background: x ? x[0] : mainColor(t.id) }, onclick: () => set('sprite:' + t.id + (i || '')) }))),
      h('div', h('button.small', { onclick: () => file.click() }, '上傳自己的圖片'))));
  }
  let busy = false;
  const save = async (e) => {
    e.preventDefault(); if (busy) return;
    name = box.value.trim();
    if (!name) { toastNow('先取個名字'); box.focus(); return; }
    if (['摸魚生', '新同學', '無名氏'].includes(name)) { toastNow('這個名字太多人用了，換一個'); box.focus(); return; }
    busy = true;
    const worn = c.acc ? await dress(img, c.acc).catch(() => null) : null;
    update(() => { c.name = name; c.img = worn || img; if (worn) c.base = img; else { delete c.base; delete c.acc; } });
    sfx('win');
    if (!first) { location.hash = 'card'; return; }
    if (room) typed.code = room;
    go();
  };
  put(wrap, h('h1', first ? '先讓大家認得你' : '名字和頭像'),
    h('p.lead', first && room ? `取個名字、選個頭像，就會進到房間 ${room}。` : first ? '取個名字、選個頭像就能開始，之後在學生證可以再改。' : '連線時，同房的人會看到這個名字和頭像。'),
    h('form.stack.nmform', { onsubmit: save }, h('label', '名字', box), h('b', '頭像'), look, file, crop,
      h('div.row', h('button.primary', { type: 'submit' }, first ? (room ? '進入房間' : '開始摸魚') : '儲存'), h('a.btn', { href: '#card' }, first ? '我有以前的存檔' : '取消'))));
  draw(); if (first) box.focus({ preventScroll: true });
}
