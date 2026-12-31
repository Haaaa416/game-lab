import { account, logout } from '../sync.js';
import { mark } from '../medals.js';
import { h, put, avatar, toast, confirmBox, copy, sfx } from '../ui.js';
import { db, update, me, title, exportable, replaceAll, reset, backups, restore } from '../store.js';
import { PRESETS } from '../sprites.js';
import { online, post, get } from '../net.js';
import { ENDINGS, ROLES, TOTAL_ENDINGS, endKey } from '../solo/grad-core.js';

/** 上傳角色：拖曳、縮放、選擇是否像素化，輸出 96×96 PNG */
export function cropper(file, done, named = true) {
  const box = h('div.cropper'), cv = h('canvas', { width: 288, height: 288 }), g = cv.getContext('2d'), img = new Image(), url = URL.createObjectURL(file);
  let x = 0, y = 0, z = 1, px = 32, base = 1;
  const paint = (ctx, size, grid) => {
    const t = document.createElement('canvas');
    t.width = t.height = grid || size;
    const c = t.getContext('2d'), k = t.width / 288, w = img.width * base * z, hh = img.height * base * z;
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, (144 - w / 2 + x) * k, (144 - hh / 2 + y) * k, w * k, hh * k);
    ctx.imageSmoothingEnabled = !grid;
    ctx.clearRect(0, 0, size, size); ctx.drawImage(t, 0, 0, size, size);
  };
  const draw = () => {
    const w = img.width * base * z, hh = img.height * base * z;
    x = Math.max(-(w - 288) / 2, Math.min((w - 288) / 2, x)); y = Math.max(-(hh - 288) / 2, Math.min((hh - 288) / 2, y));
    paint(g, 288, px);
  };
  let drag = null;
  cv.onpointerdown = (e) => { drag = [e.clientX - x, e.clientY - y]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (drag) { x = e.clientX - drag[0]; y = e.clientY - drag[1]; draw(); } };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  const name = h('input', { id: 'cname', maxLength: 12, placeholder: '角色名字', value: '' });
  const finish = (ok) => { URL.revokeObjectURL(url); done(ok); };
  img.onload = () => { base = 288 / Math.min(img.width, img.height); draw(); };
  img.onerror = () => { toast('這個檔案不是圖片，或瀏覽器打不開'); finish(null); };
  img.src = url;
  return put(box, cv, h('div.stack',
    named && h('label', '名字', name),
    h('label', '大小', h('input', { type: 'range', min: 1, max: 4, step: 0.02, value: 1, oninput: (e) => { z = +e.target.value; draw(); } })),
    h('label', '風格', h('select', { onchange: (e) => { px = +e.target.value; draw(); } }, [[32, '像素（推薦）'], [16, '超級像素'], [48, '細像素'], [0, '保留原圖']].map(([v, t]) => h('option', { value: v }, t)))),
    h('small', '在圖上拖曳可以調整位置。圖片只存在你的裝置，連線對戰時才會傳給同房的人。'),
    h('div.row', h('button.primary', { onclick: () => {
      const out = document.createElement('canvas'); out.width = out.height = 96; paint(out.getContext('2d'), 96, px);
      let data = out.toDataURL('image/png');
      if (data.length > 40000) { paint(out.getContext('2d'), 96, 48); data = out.toDataURL('image/png'); }
      finish({ name: name.value.trim() || '無名氏', img: data });
    } }, '就用這張'), h('button', { onclick: () => finish(null) }, '取消'))));
}

export function mount(root) {
  const wrap = h('div.wrap.page'); root.append(wrap);
  const crop = h('div'), text = h('textarea', { id: 'savetext', rows: 3, placeholder: '把存檔文字貼在這裡，再按「匯入文字」' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (f) { put(crop, cropper(f, (r) => { put(crop); if (r) add(r.name, r.img); })); crop.scrollIntoView({ block: 'center' }); }
  } });
  const add = (name, img) => {
    if (db.chars.length >= 8) return toast('最多八個角色，先請一位畢業吧');
    const id = 'c' + Date.now().toString(36);
    update((d) => { d.chars.push({ id, name, img, role: me().role }); d.active = id; }); sfx('win'); draw();
  };
  async function load(raw) {
    let j; try { j = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return toast('這段文字不是存檔'); }
    if (!await confirmBox('要用這份存檔嗎？', '目前這台裝置上的進度會被取代。', '取代')) return;
    toast(replaceAll(j) ? '存檔已載入' : '這不是摸魚研究所的存檔'); draw();
  }
  const saveFile = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) load(await f.text()); } });
  const cloud = h('div');
  online().then((ok) => { if (ok) {
    const code = h('input', { id: 'savecode', maxLength: 12, placeholder: '十二碼存檔碼' });
    put(cloud, h('h3', '用存檔碼換裝置'), h('p', '把目前進度存到伺服器，在另一台裝置輸入存檔碼就能接著玩。存檔碼像鑰匙，知道的人都能讀取。'),
      h('div.row', h('button', { onclick: async () => { try { const r = await post('saves', exportable()); code.value = r.code; copy(r.code); } catch (e) { toast(e.message); } } }, '產生存檔碼'), code,
        h('button', { onclick: async () => { try { load(await get('saves/' + encodeURIComponent(code.value.trim().toLowerCase()))); } catch (e) { toast(e.message); } } }, '讀取')));
  } });

  function draw() {
    const c = me();
    put(wrap,
      h('h1', '學生證'),
      h('p.lead', `${c.name}，${ROLES[c.role].name}，職等是${title(db.earned)}，累積 ${db.earned} 學分、還有 ${db.credits} 可以花。選中的角色會出現在每一款遊戲裡，其他角色會去當電腦對手。每個角色可以有自己的身分。`),
      h('div.roster', db.chars.map((x) => h('div.char', { cls: x.id === db.active ? 'on' : '' },
        h('button.pick', { onclick: () => { update((d) => { d.active = x.id; }); sfx('tap'); draw(); }, 'aria-pressed': String(x.id === db.active), 'aria-label': '使用' + x.name }, avatar(x.img, 88)),
        h('input', { value: x.name, maxLength: 12, 'aria-label': '角色名字', onchange: (e) => { update(() => { x.name = e.target.value.trim() || '無名氏'; }); draw(); } }),
        h('select', { 'aria-label': x.name + '的身分', onchange: (e) => { update(() => { x.role = e.target.value; }); draw(); } }, Object.entries(ROLES).map(([k, r]) => h('option', { value: k, selected: k === x.role }, r.name))),
        db.chars.length > 1 && h('button.small', { onclick: async () => { if (await confirmBox('讓這個角色畢業？', `「${x.name}」會被刪掉，不能復原。`, '刪除')) { update((d) => { d.chars = d.chars.filter((y) => y.id !== x.id); if (d.active === x.id) d.active = d.chars[0].id; }); draw(); } } }, '刪除'))),
        h('button.char.add', { onclick: () => file.click() }, h('b', '＋'), '上傳角色圖片')),
      file, crop,
      h('p', h('a.btn.primary', { href: '#name' }, `換${c.name}的名字和頭像`)),
      h('h3', '或新增一個現成的'),
      h('div.row', PRESETS.map((p) => h('button.preset', { 'aria-label': '新增內建角色', onclick: () => add('新同學', 'sprite:' + p) }, avatar('sprite:' + p, 48)))),
      h('p', { style: { 'margin-top': '16px' } }, h('a.btn', { href: '#market' }, '去福利社買配件')),
      account.sso && [h('h2', '帳號'), account.user ? h('p', `目前用${account.title}的帳號登入${account.user.name ? `（${account.user.name}）` : ''}。進度會自動同步，換一台裝置登入就能接著玩。${account.state}`) : h('p', `用${account.title}的帳號登入，進度會跟著帳號走。`), h('div.row', account.user ? h('button', { onclick: logout }, '登出') : account.login && h('a.btn.primary', { href: account.login }, '登入'))],
      h('h2', '存檔'),
      h('p', '進度會自動存在這個瀏覽器，更新遊戲不會刪掉它。清除瀏覽資料會一起清掉，想保留就下載一份。'),
      h('div.row',
        h('button', { onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(exportable())], { type: 'application/json' })), download: '摸魚研究所存檔.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('開始下載。沒有反應的話，改用「複製存檔文字」'); } }, '下載存檔檔案'),
        h('button', { onclick: () => saveFile.click() }, '載入存檔檔案'),
        h('button', { onclick: async () => { const t = JSON.stringify(exportable()); if (!await copy(t)) { text.value = t; text.select(); } } }, '複製存檔文字'),
        h('button', { onclick: () => load(text.value) }, '匯入文字')),
      text, saveFile, cloud,
      backups().length > 0 && [h('h3', '自動備份'), h('p', '每天第一次打開時，會先把上次的進度備份起來，留最近三天。換回去之後，現在的進度會放進同一格，可以再換回來。'), h('div.row', backups().map((b, i) => h('button', { onclick: async () => { if (await confirmBox(`換回 ${b.day} 開始前的進度？`, '現在的進度會先收進這一格，不會不見。', '換回去')) { toast(restore(i) ? '換回去了' : '這份備份讀不出來'); draw(); } } }, b.day)))],
      h('h2', `學海生存記結局 ${db.endings.length}／${TOTAL_ENDINGS}`),
      Object.entries(ENDINGS).map(([r, es]) => [h('h3', ROLES[r].name), h('div.endings', Object.entries(es).map(([k, [n]]) => { const got = db.endings.includes(endKey(r, k)); return h('span', { cls: got ? 'got' : '' }, got ? n : '？？？'); }))]),
      h('h2', '其他'),
      h('div.row', h('button', { onclick: () => { update((d) => { d.sound = !d.sound; }); draw(); sfx('turn'); if (!db.sound) mark('mute'); } }, db.sound ? '音效：開' : '音效：關'),
        h('button', { onclick: () => { update((d) => { d.fun.oops = !d.fun.oops; }); draw(); sfx('turn'); } }, db.fun.oops ? '突襲破防：開' : '突襲破防：關'),
        h('button.danger', { onclick: async () => { if (await confirmBox('要退學嗎？', `所有角色、學分和進度都會清除，自動備份也會一起刪掉${account.user ? '，帳號裡同步的那份也會清空' : ''}，不能復原。`, '全部清除')) { reset(); draw(); } } }, '清除所有資料')));
  }
  draw();
}
