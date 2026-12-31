// 進入點與路由。網址 #snake 對應 PAGES.snake；要新增遊戲，在 catalog.js 加一筆即可。
import { h, put, avatar, toast } from './ui.js';
import { db, me, unnamed, onChange, badge, persistent, update } from './store.js';
import { GAMES } from './catalog.js';
import { openFeedback } from './feedback.js';
import { applyLook } from './look.js';
import './daily.js';
import { visit } from './oops.js';
import { moved, mark } from './medals.js';
import { account, start } from './sync.js';

const PAGES = {
  '': () => import('./pages/home.js'),
  card: () => import('./pages/profile.js'),
  name: () => import('./pages/name.js'),
  online: () => import('./pages/online.js'),
  market: () => import('./pages/market.js'),
  ...Object.fromEntries(GAMES.map((g) => [g.id, g.load])),
};
const app = document.querySelector('#app'), bar = document.querySelector('#bar');
let cleanup = null, ticket = 0;

function drawBar(id) {
  const g = GAMES.find((x) => x.id === id), c = me();
  document.title = (g ? g.name + '｜' : '') + '摸魚研究所';
  put(bar,
    h('a.brand', { href: '#' }, id ? '← 摸魚研究所' : '摸魚研究所'),
    g && h('span.here', g.name),
    h('span.grow'),
    h('a.btn.fbbtn.wideonly', { href: '#market' }, '福利社'),
    h('button.fbbtn', { onclick: () => openFeedback(id) }, '回饋'),
    account.sso && !account.user && account.login && h('a.btn.fbbtn', { href: account.login }, '登入'),
    h('a.me', { href: '#card', title: '學生證與存檔' }, avatar(c.img, 32), h('span', h('b', c.name), h('small', `${badge()}・${db.credits} 學分`))),
  );
}
async function route() {
  const id = decodeURIComponent(location.hash.slice(1)), my = ++ticket;
  const room = id.match(/^room-([A-Za-z0-9]{4})$/);
  const want = room ? 'online' : Object.hasOwn(PAGES, id) ? id : '';
  // 還沒取名就先取名，取完再接著去原本要去的地方；學生證那頁可以匯入舊存檔，所以不擋
  const first = unnamed() && want !== 'card' && want !== 'name', key = first ? 'name' : want;
  cleanup?.(); cleanup = null;
  for (const x of document.querySelectorAll('#banner,#burst')) x.remove();
  drawBar(key);
  document.body.dataset.page = key || 'home';
  try {
    const mod = await PAGES[key]();
    if (my !== ticket) return;
    put(app); scrollTo(0, 0);
    cleanup = mod.mount(app, { id: key, room: room?.[1].toUpperCase(), first, go: route }) || null;
    visit(key); moved(key);
  } catch (e) {
    console.error(e);
    put(app, h('div.wrap', h('h1', '這一頁壞掉了'), h('p', '重新整理看看；如果還是一樣，可能是檔案沒有載入完整。'),
      db.saves[key] && h('p', '也可能是更新之後，這一款的舊進度接不上了。可以把它收起來重新開始，其他紀錄都不受影響。'),
      db.saves[key] && h('button.primary', { onclick: () => { update((d) => { d.old[key] = d.saves[key]; delete d.saves[key]; }); route(); } }, '收起舊進度，重新開始')));
  }
}
addEventListener('hashchange', route);
let taps = [];
bar.addEventListener('click', (e) => { if (!e.target.closest('.brand')) return; const t = Date.now(); taps = [...taps.filter((x) => t - x < 6000), t]; if (taps.length >= 10) { taps = []; mark('logo'); } });
let shown = '';
onChange(() => {
  const k = db.credits + db.wear.title + me().role + me().id + me().name + me().img.length;
  if (k !== shown) { shown = k; drawBar(document.body.dataset.page === 'home' ? '' : document.body.dataset.page); }
  applyLook();
  if (!persistent) toast('這個瀏覽器不讓網頁存檔，關掉就會忘記進度');
});
applyLook();
// 先跟帳號對好進度再開始；網路慢的話先開始，晚點換了進度再重新載入
let begun = false;
const begin = () => { if (!begun) { begun = true; route(); } };
const wait = setTimeout(begin, 2500);
start().then((changed) => { clearTimeout(wait); if (begun && changed) location.reload(); else { if (begun) drawBar(document.body.dataset.page === 'home' ? '' : document.body.dataset.page); applyLook(); begin(); } }, begin);
