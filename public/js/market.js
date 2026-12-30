// 福利社的商品。想加新東西在這裡加一筆即可；kind 決定放在哪個分類、買了之後怎麼用。
// 配件的 half 是左半邊 8 欄（左右對稱），y 是從第幾列開始畫；整張圖 16×16 格，臉在第 2–13 欄、第 4–15 列。
export const ITEMS = {
  // 角色配件
  band: { kind: 'acc', name: '必勝頭帶', price: 15, desc: '綁上去就會比較有精神，大概。', y: 5, half: ['..wwwwww', '..wwwwwr', 'ww......'] },
  glasses: { kind: 'acc', name: '黑框眼鏡', price: 20, desc: '看起來有在讀文獻。', y: 7, half: ['..kkkkkk', '..kwwk..', '..kwwk..', '..kkkk..'] },
  flower: { kind: 'acc', name: '草地花圈', price: 25, desc: '在操場坐了一下午的成果。', y: 3, half: ['..p.y.p.', '..gpgygp', '...g.g.g'] },
  party: { kind: 'acc', name: '生日帽', price: 25, desc: '不用等生日。', y: 0, half: ['.......r', '......yy', '......rr', '.....yyy', '.....rrr'] },
  bow: { kind: 'acc', name: '紅色大蝴蝶結', price: 30, desc: '戴在頭頂，氣勢很足。', y: 1, half: ['...rrr..', '..rrrrRR', '..rrrrRR', '...rrr..'] },
  chef: { kind: 'acc', name: '主廚帽', price: 35, desc: '適合去便當消消樂上班。', y: 0, half: ['...wwwww', '..wwwwww', '..wwwwww', '...wwwww', '...eeeee'] },
  phones: { kind: 'acc', name: '降噪耳機', price: 45, desc: '老闆，我聽不到。', y: 2, half: ['....kkkk', '..kkk...', '.kk.....', '.k......', '.k......', 'rr......', 'rr......', 'rr......'] },
  shades: { kind: 'acc', name: '墨鏡', price: 50, desc: '胡牌之後再戴上，效果最好。', y: 7, half: ['.kkkkkkk', '..kkkk.k', '..kwkk..', '...kk...'] },
  halo: { kind: 'acc', name: '光環', price: 60, desc: '今天沒有拖延的人才配戴。騙你的，有學分就能買。', y: 0, half: ['....yyyy', '..yy....', '....yyyy'] },
  gradcap: { kind: 'acc', name: '學士帽', price: 80, desc: '先戴先贏。', y: 0, half: ['.....kkk', '..kkkkkk', 'kkkkkkkk', '..kkkkkk', '.y.kkkkk', '.y......'] },
  crown: { kind: 'acc', name: '所長的皇冠', price: 150, desc: '摸魚界的最高榮譽。塑膠的。', y: 0, half: ['..y....y', '..yy..yy', '..yyyyyy', '..yryyyc', '..YYYYYY'] },
  // 牌背（撲克、麻將、暗棋、翻牌配對共用）
  back0: { kind: 'back', name: '橘色斜紋', price: 0, desc: '本所標準配備。', css: 'repeating-linear-gradient(45deg, #ff9440 0 6px, #ffb070 6px 12px)' },
  backBlue: { kind: 'back', name: '泳池磁磚', price: 20, desc: '摸起來涼涼的。', css: 'conic-gradient(#19b3c6 25%, #6fd3df 0 50%, #19b3c6 0 75%, #6fd3df 0) 0 0 / 12px 12px' },
  backBag: { kind: 'back', name: '茄芷袋', price: 35, desc: '台灣驕傲，超能裝。', css: 'repeating-linear-gradient(90deg, #d5321d 0 5px, #1c5796 5px 9px, #2f9e6e 9px 13px, #d5321d 13px 16px)' },
  backDot: { kind: 'back', name: '珍珠奶茶', price: 35, desc: '底下都是珍珠。', css: 'radial-gradient(circle, #3b241a 32%, transparent 34%) 0 0 / 10px 10px, #d9a878' },
  backCheck: { kind: 'back', name: '小吃店桌巾', price: 45, desc: '有一點油，但很溫暖。', css: 'conic-gradient(#e8432e 25%, #ffb3a6 0 50%, #fff 0 75%, #ffb3a6 0) 0 0 / 14px 14px' },
  backGold: { kind: 'back', name: '年終獎金', price: 90, desc: '傳說中的東西。', css: 'repeating-linear-gradient(135deg, #ffd23f 0 5px, #ffe88f 5px 8px, #d9a410 8px 11px)' },
  // 桌布
  felt0: { kind: 'felt', name: '深水區', price: 0, desc: '預設的桌面。', css: ['#0b5f6b', '#084c56'] },
  feltGreen: { kind: 'felt', name: '麻將間綠', price: 25, desc: '有阿嬤家的味道。', css: ['#1f6b45', '#175236'] },
  feltWine: { kind: 'felt', name: '喜宴桌布', price: 40, desc: '等一下會有人來敬酒。', css: ['#8f2435', '#701a29'] },
  feltNight: { kind: 'felt', name: '凌晨三點', price: 40, desc: '再一場就去睡。', css: ['#2c2558', '#1f1a42'] },
  feltWood: { kind: 'felt', name: '公園石桌', price: 55, desc: '旁邊圍了六個阿伯。', css: ['#5d6468', '#474d50'] },
  // 首頁水池
  pool0: { kind: 'pool', name: '學校泳池', price: 0, desc: '本所所在地。', css: '#19b3c6' },
  poolPeach: { kind: 'pool', name: '傍晚五點半', price: 40, desc: '夕陽倒在水裡的顏色。', css: '#ffab7a' },
  poolMatcha: { kind: 'pool', name: '抹茶池', price: 40, desc: '請勿飲用。', css: '#a3cf7a' },
  poolTaro: { kind: 'pool', name: '芋頭牛奶', price: 60, desc: '濃的那種，不是香精。', css: '#c3aee6' },
  poolMango: { kind: 'pool', name: '芒果冰', price: 60, desc: '夏天限定，但是一直都在。', css: '#ffc94a' },
  // 稱號
  title0: { kind: 'title', name: '', price: 0, desc: '照累積學分顯示職等。' },
  tNap: { kind: 'title', name: '午睡系榮譽教授', price: 30, desc: '桌上的口水是學術成果。' },
  tTea: { kind: 'title', name: '下午茶召集人', price: 30, desc: '群組裡最有權力的人。' },
  tLast: { kind: 'title', name: '最後一場的信徒', price: 40, desc: '「再一場就睡」說了三年。' },
  tQuiet: { kind: 'title', name: '已讀不回冠軍', price: 50, desc: '沉默是一種回答。' },
  tFish: { kind: 'title', name: '首席摸魚官', price: 100, desc: '名片可以這樣印。' },
  tDirector: { kind: 'title', name: '地下所長', price: 200, desc: '所長不在的時候，你就是所長。' },
};
export const KINDS = { acc: ['角色配件', '戴在目前使用的角色頭上，連線時朋友也看得到'], back: ['牌背', '撲克牌、麻將、暗棋和翻牌配對都會換'], felt: ['桌布', '麻將和撲克牌的桌面'], pool: ['水池', '首頁的顏色'], title: ['稱號', '顯示在名字下面'] };
export const FREE = Object.keys(ITEMS).filter((k) => !ITEMS[k].price);
