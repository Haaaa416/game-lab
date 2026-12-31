// 離某一天還有多久，用各種沒有用的單位表示。每個單位：[一天幾個, 量詞與說明]
export const UNITS = [[1, '杯珍珠奶茶', '一天一杯'], [2, '個便當', '一天兩個'], [1 / 7, '次 meeting', '每週一次'], [7, '小時的睡眠', '一天七小時，希望如此'], [9, '次打開冰箱又關上', '一天九次，內容物不變'], [1, '次「明天開始」', '一天說一次'], [2, '次刷牙', '早晚各一次'], [0.045, '公尺高的滷蛋', '一天一顆往上疊'], [3, '次想養貓', '早中晚各一次'], [1 / 20, '章論文', '二十天一章，如果有在寫'], [40, '次拿起手機又放下', '保守估計'], [2, '集影集', '一天兩集，不小心看到第三集'], [1 / 30.4, '次月底吃土', '一個月一次'], [5, '圈操場', '一天五圈，理論上'], [1 / 7 * 2, '天週末', '真正有休息的可能只有一半'], [1 / 61, '次統一發票開獎', '兩個月一次'], [4, '次嘆氣', '工作日略多'], [2, '公升的水', '一天兩公升，你沒有在喝']];
export const day0 = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const until = (date, today) => Math.round(day0(date) - day0(today));
export function inUnit(n, k) { const [per, name, why] = UNITS[((k % UNITS.length) + UNITS.length) % UNITS.length], v = Math.abs(n) * per; return { num: v >= 10 || Number.isInteger(v) ? Math.round(v).toLocaleString('en-US') : v.toFixed(1), name, why }; }
export const valid = (x) => x && typeof x === 'object' && typeof x.name === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.date) && !Number.isNaN(day0(x.date));
export const QUIPS = [[0, '就是今天。深呼吸，你可以的。'], [3, '剩這幾天了，先睡飽再說。'], [14, '兩個星期內。現在開始不算晚，真的。'], [45, '看起來還有時間，這就是最危險的地方。'], [120, '還很久。你三個月前也這樣想。'], [365, '不到一年。日子會自己過去，論文不會自己長出來。'], [1e9, '還早，先養成一個好習慣，例如喝水。']];
