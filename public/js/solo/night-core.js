// 夜市傳說：十二攤的小型 roguelite。數值與內容都在這裡，畫面在 games/night.js。
import { must } from '../rules/util.js';

export const LAST = 12;
export const CLASSES = {
  eater: { name: '大胃王', desc: '血厚。技能「再來一碗」回復 30% 體力並擋下傷害。', hp: 64, atk: 11, def: 4, crit: 5, skill: '再來一碗', cd: 4 },
  haggler: { name: '殺價王', desc: '賺得多。技能「老闆算便宜啦」造成 1.7 倍傷害，順便摸走 8 元。', hp: 50, atk: 13, def: 3, crit: 12, skill: '老闆算便宜啦', cd: 3 },
  owl: { name: '夜貓子', desc: '爆擊高、會閃躲。技能「凌晨三點的專注」連打三下。', hp: 46, atk: 12, def: 2, crit: 25, skill: '凌晨三點的專注', cd: 3 },
};
export const FOES = {
  mosquito: { name: '紅豆湯裡的蚊子', hp: 22, atk: 8, def: 0, lv: 1, say: '嗡——' },
  tofu: { name: '臭豆腐精', hp: 32, atk: 8, def: 2, lv: 1, say: '你聞到我了吧。' },
  receipt: { name: '沒中的發票', hp: 26, atk: 9, def: 1, lv: 1, say: '差一號喔。' },
  boba: { name: '去冰變少的珍奶', hp: 44, atk: 11, def: 3, lv: 2, say: '甜度固定，無法調整。' },
  claw: { name: '夾娃娃機的爪子', hp: 40, atk: 13, def: 3, lv: 2, say: '再一次就夾到了，真的。' },
  sausage: { name: '跟你比大小的香腸', hp: 48, atk: 12, def: 2, lv: 2, say: '十八啦！' },
  speaker: { name: '循環播放的大聲公', hp: 56, atk: 15, def: 5, lv: 3, say: '修理紗窗、紗門、換玻璃——' },
  scooter: { name: '違停機車', hp: 62, atk: 15, def: 7, lv: 3, say: '暫停一下而已。' },
  umbrella: { name: '開花的雨傘', hp: 50, atk: 18, def: 3, lv: 3, say: '啪。' },
  queue: { name: '看不到盡頭的隊伍', hp: 82, atk: 13, def: 3, boss: 1, say: '這是在排什麼？不知道，先排。' },
  typhoon: { name: '週末才來的颱風', hp: 130, atk: 17, def: 5, boss: 1, say: '平日不放假。' },
  monday: { name: '星期一', hp: 185, atk: 22, def: 7, boss: 1, say: '我又來了。' },
};
const BOSS = { 4: 'queue', 8: 'typhoon', 12: 'monday' };
export const FOOD = {
  sausage: { name: '大腸包小腸', desc: '回復 22 體力', price: 14, hp: 22 },
  papaya: { name: '木瓜牛奶', desc: '回復 45 體力', price: 26, hp: 45 },
  chili: { name: '特辣雞排', desc: '這場戰鬥攻擊 +5', price: 18, atk: 5 },
};
export const RELICS = {
  slippers: { name: '藍白拖', desc: '攻擊 +3', on: { atk: 3 } },
  fanny: { name: '霹靂腰包', desc: '每次賺錢多 40%', money: 0.4 },
  raincoat: { name: '黃色小飛俠雨衣', desc: '防禦 +3', on: { def: 3 } },
  thermos: { name: '媽媽準備的保溫瓶', desc: '每場戰鬥後回復 7 體力', heal: 7 },
  charm: { name: '交通安全御守', desc: '第一次倒下時以 35% 體力站起來', revive: 1 },
  ring: { name: '套圈圈獎品', desc: '爆擊 +12%', on: { crit: 12 } },
  cushion: { name: '紅色塑膠椅', desc: '體力上限 +16', on: { max: 16 } },
  spice: { name: '胡椒粉罐', desc: '每次攻擊附帶 3 點固定傷害', burn: 3 },
  fan: { name: '手持小電扇', desc: '技能冷卻少 1 回合', cd: 1 },
  mirror: { name: '凸面鏡', desc: '防禦時反彈受到傷害的一半', thorn: 0.5 },
};
export const PERKS = {
  hp: { name: '老客人', desc: '開局體力 +5', max: 5, cost: (n) => 20 + n * 15 },
  atk: { name: '練過', desc: '開局攻擊 +1', max: 5, cost: (n) => 25 + n * 20 },
  coin: { name: '壓歲錢', desc: '開局多 10 元', max: 5, cost: (n) => 15 + n * 10 },
};
export const EVENTS = [
  { t: '算命攤的阿伯拉住你：「少年欸，你最近很累齁？」', a: ['讓他算（10 元）', (g) => (g.coins < 10 ? '你翻了口袋，阿伯揮揮手說算了，送你一句「早點睡」。' : (g.coins -= 10, g.atk += 2, '「你欠的是睡眠。」準到你渾身有力。攻擊 +2。'))], b: ['說你趕時間', (g, r) => (heal(g, 8), '你小跑步離開，流了點汗，意外舒暢。回復 8 體力。')] },
  { t: '地上有一個紅包。', a: ['撿', (g, r) => (r() < 0.6 ? (earn(g, 25), '裡面真的是錢，還有一張「祝你順利」。') : (hurt(g, 10), '旁邊衝出三個人叫你女婿。你逃得很狼狽。損失 10 體力。'))], b: ['繞過去', (g) => (g.def += 1, '你的警覺心提升了。防禦 +1。')] },
  { t: '一隻夜市貓坐在路中間，擋住去路。', a: ['蹲下來摸', (g) => (heal(g, 18), '牠呼嚕了四分鐘，你覺得人生可以。回復 18 體力。')], b: ['分牠一口雞排（6 元）', (g) => (g.coins = Math.max(0, g.coins - 6), g.crit += 6, '牠用眼神傳授了你狩獵的奧義。爆擊 +6%。')] },
  { t: '打彈珠攤：「三顆十元，全倒送大獎。」', a: ['玩（10 元）', (g, r) => (g.coins < 10 ? '老闆看你掏不出錢，請你喝麥茶。' : (g.coins -= 10, r() < 0.5 ? (earn(g, 32), '全倒！老闆的笑容消失了。') : '差一根。永遠差一根。'))], b: ['看別人玩', (g) => (heal(g, 6), '小朋友全倒了，你跟著大家一起拍手。回復 6 體力。')] },
  { t: '停電了。整條夜市忽然安靜下來。', a: ['抬頭看天空', (g) => (g.max += 6, heal(g, 6), '原來看得到星星。體力上限 +6。')], b: ['趁暗多走兩步', (g) => (g.atk += 1, earn(g, 6), '你練出了夜視能力，還踢到幾枚硬幣。攻擊 +1。')] },
];

const pick = (a, r) => a[Math.floor(r() * a.length)];
const has = (g, id) => g.relics.includes(id);
function heal(g, n) { g.hp = Math.min(g.max, g.hp + n); }
function hurt(g, n) { g.hp = Math.max(1, g.hp - n); }
function earn(g, n) { const v = Math.round(n * (1 + (has(g, 'fanny') ? RELICS.fanny.money : 0) + (g.cls === 'haggler' ? 0.25 : 0))); g.coins += v; return v; }

export function create(cls, perks = {}, rng = Math.random) {
  const c = CLASSES[cls], max = c.hp + (perks.hp || 0) * 5;
  const g = { cls, hp: max, max, atk: c.atk + (perks.atk || 0), def: c.def, crit: c.crit, coins: 15 + (perks.coin || 0) * 10, food: { sausage: 1, papaya: 0, chili: 0 }, relics: [], floor: 1, phase: 'map', cd: 0, revived: false, kills: 0, msg: [] };
  g.paths = paths(g, rng);
  return g;
}
function paths(g, r) {
  if (BOSS[g.floor]) return ['boss'];
  const pool = ['fight', 'fight', 'event', 'shop', 'rest', 'elite'].filter((k) => !(g.floor === 1 && k !== 'fight' && k !== 'event') && !(k === 'elite' && g.floor < 3) && !(k === g.lastNode && k !== 'fight'));
  const out = ['fight'];
  while (out.length < Math.min(3, new Set(pool).size)) { const k = pick(pool, r); if (!out.includes(k)) out.push(k); }
  return out;
}
export function enter(g, node, rng = Math.random) {
  must(g.phase === 'map' && g.paths.includes(node), '走不過去');
  g.lastNode = node; g.msg = [];
  if (node === 'rest') { const n = Math.round(g.max * 0.35); heal(g, n); g.msg = [`你在廟口的階梯坐了一下，回復 ${n} 體力。`]; return advance(g, rng); }
  if (node === 'event') { g.ev = Math.floor(rng() * EVENTS.length); g.phase = 'event'; return; }
  if (node === 'shop') { g.stock = shuffled(Object.keys(RELICS).filter((k) => !has(g, k)), rng).slice(0, 2).map((k) => ({ k, price: 34 + g.floor * 2 })); g.phase = 'shop'; return; }
  const lv = g.floor < 4 ? 1 : g.floor < 8 ? 2 : 3;
  const id = node === 'boss' ? BOSS[g.floor] : pick(Object.keys(FOES).filter((k) => FOES[k].lv === lv), rng), f = FOES[id];
  const k = node === 'boss' ? 1 : (1 + (g.floor - 1) * 0.045) * (node === 'elite' ? 1.35 : 1);
  g.foe = { id, name: (node === 'elite' ? '生意很好的' : '') + f.name, hp: Math.round(f.hp * k), max: Math.round(f.hp * k), atk: Math.round(f.atk * (node === 'elite' ? 1.15 : 1) * (node === 'boss' ? 1 : 1 + (g.floor - 1) * 0.02)), def: f.def, boss: !!f.boss, elite: node === 'elite', turn: 0 };
  Object.assign(g, { phase: 'fight', cd: 0, guard: false, focus: false, spicy: 0, msg: [`${g.foe.name}：「${f.say}」`] });
  intent(g, rng);
}
const shuffled = (a, r) => a.map((x) => [r(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
function intent(g, r) {
  const f = g.foe;
  f.turn++;
  if (f.next === 'charge') { f.next = 'heavy'; return; }
  const x = r();
  f.next = x < 0.6 ? 'hit' : x < 0.8 ? 'charge' : x < 0.92 ? 'rage' : 'steal';
}
export const INTENT = { hit: '準備攻擊', charge: '正在蓄力', heavy: '要出大招了，快防禦', rage: '正在碎念，攻擊會提升', steal: '盯著你的錢包' };

function strike(g, mult, r) {
  const crit = r() * 100 < g.crit, f = g.foe;
  const base = (g.atk + g.spicy) * mult * (g.focus ? 1.5 : 1) * (0.88 + r() * 0.24) * (crit ? 1.8 : 1);
  const d = Math.max(1, Math.round(base - f.def)) + (has(g, 'spice') ? RELICS.spice.burn : 0);
  f.hp = Math.max(0, f.hp - d);
  return `${crit ? '爆擊！' : ''}造成 ${d} 傷害`;
}
export function fight(g, action, rng = Math.random) {
  must(g.phase === 'fight', '現在沒有戰鬥');
  const f = g.foe, m = [];
  g.guard = false;
  if (action === 'hit') { m.push('你' + strike(g, 1, rng)); g.focus = false; } else if (action === 'guard') { g.guard = true; g.focus = true; m.push('你縮起來防禦，下一擊蓄滿力'); } else if (action === 'skill') {
    must(g.cd === 0, '技能還在冷卻');
    const c = CLASSES[g.cls];
    m.push(`「${c.skill}」！`);
    if (g.cls === 'eater') { heal(g, Math.round(g.max * 0.3)); g.guard = true; m.push(`回復 ${Math.round(g.max * 0.3)} 體力`); } else if (g.cls === 'haggler') { m.push(strike(g, 1.7, rng)); g.coins += 8; g.focus = false; } else { for (let i = 0; i < 3; i++) m.push(strike(g, 0.72, rng)); g.focus = false; }
    g.cd = c.cd - (has(g, 'fan') ? 1 : 0) + 1;
  } else {
    const it = FOOD[action];
    must(it && g.food[action] > 0, '你沒有這個');
    g.food[action]--;
    if (it.hp) heal(g, it.hp); else g.spicy += it.atk;
    m.push(`你吃了${it.name}`);
  }
  if (g.cd) g.cd--;
  if (f.hp <= 0) { g.msg = m; return won(g, rng); }
  // 對手行動
  if (f.next === 'hit' || f.next === 'heavy') {
    if (g.cls === 'owl' && rng() < 0.15) m.push(`${f.name}撲空了`);
    else {
      let d = Math.max(1, Math.round(f.atk * (f.next === 'heavy' ? 2 : 1) * (0.88 + rng() * 0.24) - g.def));
      if (g.guard) d = Math.max(1, Math.round(d * 0.35));
      g.hp -= d; m.push(`${f.name}對你造成 ${d} 傷害`);
      if (g.guard && has(g, 'mirror')) { const b = Math.max(1, Math.round(d * RELICS.mirror.thorn)); f.hp = Math.max(0, f.hp - b); m.push(`凸面鏡反彈 ${b}`); }
    }
  } else if (f.next === 'charge') m.push(`${f.name}深吸一口氣`);
  else if (f.next === 'rage') { f.atk += 2; m.push(`${f.name}越念越氣，攻擊 +2`); } else { const n = Math.min(g.coins, 6); g.coins -= n; m.push(n ? `${f.name}摸走你 ${n} 元` : `${f.name}發現你沒錢，有點同情你`); }
  g.msg = m;
  if (g.hp <= 0) {
    if (has(g, 'charm') && !g.revived) { g.revived = true; g.hp = Math.round(g.max * 0.35); m.push('御守發出微光，你站了起來'); } else { g.hp = 0; g.phase = 'dead'; return; }
  }
  if (f.hp <= 0) return won(g, rng);
  intent(g, rng);
}
function won(g, r) {
  const f = g.foe;
  g.kills++;
  const c = earn(g, f.boss ? 40 : (f.elite ? 24 : 12) + g.floor);
  g.msg.push(`${f.name}被打敗了，獲得 ${c} 元`);
  if (has(g, 'thermos')) heal(g, RELICS.thermos.heal);
  if (g.floor === LAST) { g.phase = 'win'; return; }
  const rel = shuffled(Object.keys(RELICS).filter((k) => !has(g, k)), r), st = shuffled(['atk', 'def', 'max', 'food'], r);
  g.loot = f.boss || f.elite ? [...rel.slice(0, 2).map((k) => 'relic:' + k), st[0]] : st.slice(0, 3);
  if (f.boss) heal(g, Math.round(g.max * 0.4));
  g.phase = 'loot';
}
export const LOOT = { atk: ['攻擊 +2', '多練了兩下'], def: ['防禦 +1', '皮變厚了'], max: ['體力上限 +8', '順便回復 8'], food: ['一份木瓜牛奶', '回復 45 體力，先收著'] };
export function takeLoot(g, i, rng = Math.random) {
  must(g.phase === 'loot' && g.loot[i], '沒有這個');
  const l = g.loot[i];
  if (l.startsWith('relic:')) gain(g, l.slice(6));
  else if (l === 'atk') g.atk += 2; else if (l === 'def') g.def += 1; else if (l === 'max') { g.max += 8; heal(g, 8); } else g.food.papaya++;
  g.msg = [];
  advance(g, rng);
}
function gain(g, k) {
  g.relics.push(k);
  for (const [s, v] of Object.entries(RELICS[k].on || {})) { g[s] += v; if (s === 'max') g.hp += v; }
}
export function buy(g, what) {
  must(g.phase === 'shop', '這裡不是攤位');
  const r = g.stock.find((s) => s.k === what && !s.sold), price = r ? r.price : FOOD[what]?.price;
  must(price && g.coins >= price, '錢不夠');
  g.coins -= price;
  if (r) { r.sold = true; gain(g, what); } else g.food[what]++;
}
export function leave(g, rng = Math.random) { must(g.phase === 'shop' || g.phase === 'told', '還不能離開'); g.msg = []; advance(g, rng); }
export function answer(g, side, rng = Math.random) { must(g.phase === 'event', '沒有事件'); g.msg = [EVENTS[g.ev][side][1](g, rng)]; g.phase = 'told'; }
function advance(g, r) { g.floor++; g.phase = 'map'; g.foe = null; g.paths = paths(g, r); }
export const fame = (g) => (g.floor - 1) * 4 + g.kills * 2 + (g.phase === 'win' ? 40 : 0);
