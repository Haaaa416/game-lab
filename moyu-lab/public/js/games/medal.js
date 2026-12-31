import { h, copy } from '../ui.js';
import { db, me } from '../store.js';
import { MEDALS, check, REWARD } from '../medals.js';
export function mount(root) {
  check(); const got = MEDALS.filter((m) => db.fun.medals[m[0]]), n = got.length;
  root.append(h('div.wrap.page', h('h1', '迷因成就'), h('p.lead', `解鎖 ${n}／${MEDALS.length}，每個 ${REWARD} 學分。有些要認真玩，有些要做蠢事。`), h('div.meter', h('i', { style: { width: `${n / MEDALS.length * 100}%` } })), n > 0 && h('div.row', h('button.small', { onclick: () => copy(`【摸魚研究所】${me().name} 解鎖了 ${n}／${MEDALS.length} 個迷因成就\n最新：${got.sort((a, b) => db.fun.medals[b[0]].localeCompare(db.fun.medals[a[0]])).slice(0, 3).map((m) => m[1]).join('、')}`) }, '炫耀一下')),
    h('div.mdlist', [...MEDALS].sort((a, b) => !!db.fun.medals[b[0]] - !!db.fun.medals[a[0]]).map(([id, name, desc, hint]) => { const d = db.fun.medals[id]; return h('div.mdcard', { cls: d ? 'got' : '' }, h('b', d ? name : '？？？'), h('span', d ? desc : `提示：${hint}`), d && h('small', d)); }))));
}
