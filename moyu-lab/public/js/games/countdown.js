import { h, put, sfx, toast, copy, confirmBox } from '../ui.js';
import { db, update, today, count } from '../store.js';
import { UNITS, until, inUnit, QUIPS, valid } from '../solo/days.js';
import { mark } from '../medals.js';
export function mount(root) {
  const list = h('div.cdlist'), name = h('input', { maxLength: 12, placeholder: '例如：畢業', 'aria-label': '名稱' }), date = h('input', { type: 'date', 'aria-label': '日期' });
  let turn = Math.floor(Math.random() * UNITS.length);
  const add = (e) => { e.preventDefault(); const x = { name: name.value.trim() || '畢業', date: date.value }; if (!valid(x)) return toast('選一個日期'); if (db.fun.days.length >= 6) return toast('最多六個，人生不要太多期限'); update((d) => { d.fun.days.push(x); d.fun.days.sort((a, b) => a.date.localeCompare(b.date)); }); name.value = date.value = ''; count('countdown', 'play'); sfx('coin'); if (until(x.date, today()) < 0) mark('late'); draw(); };
  function card(x, i) {
    const n = until(x.date, today()); let k = turn + i * 5; const big = h('p.cdunit'), show = () => { const u = inUnit(n, k); put(big, '大約 ', h('b', u.num), ` ${u.name}`, h('small', u.why)); }; show();
    return h('article.cdcard', h('div', h('b', n >= 0 ? `離${x.name}還有` : `${x.name}已經過了`), h('button.lxquiet', { 'aria-label': `刪除${x.name}`, onclick: async () => { if (await confirmBox('刪掉這個倒數？', `${x.name}（${x.date}）`, '刪掉')) { update((d) => { d.fun.days.splice(i, 1); }); draw(); } } }, '刪除')), h('p.cdnum', h('b', Math.abs(n).toLocaleString('en-US')), ' 天'), n !== 0 && big, h('p', n < 0 ? '沒關係，它還在那裡等你。' : QUIPS.find((q) => n <= q[0])[1]), h('div.row', n !== 0 && h('button.small', { onclick: () => { k++; sfx('blip'); show(); } }, '換一種算法'), h('button.small', { onclick: () => { const u = inUnit(n, k); copy(`${n >= 0 ? `離${x.name}還有` : `${x.name}已經過了`} ${Math.abs(n)} 天，大約 ${u.num} ${u.name}。`); } }, '複製')));
  }
  const draw = () => put(list, db.fun.days.length ? db.fun.days.map(card) : h('p.dim', '還沒有任何期限。真好。'));
  draw();
  root.append(h('div.wrap.page', h('h1', '離畢業還有幾天'), h('p.lead', '設一個日期，本所用各種沒有用的單位告訴你還剩多久。最近的一個會顯示在首頁。'), h('form.cdform', { onsubmit: add }, name, date, h('button.primary', { type: 'submit' }, '開始倒數')), h('div.row', ['畢業', '口試', '投稿截止', '放假', '回家'].map((t) => h('button.small', { onclick: () => { name.value = t; date.focus(); } }, t))), list));
}
