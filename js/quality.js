// グラフィック（飾りの量）と画質（解像度と形の細かさ）の段階。0=低 1=中 2=高 3=最高
export const LEVELS = ['低', '中', '高', '最高'];
export const Q = { gfx: 1, res: 2 };
export const seg = n => Math.max(5, Math.round(n * [.6, .8, 1, 2][Q.res])); // 丸いものの分割数
export const det = n => Math.max(0, n + (Q.res > 2 ? 1 : 0)); // 球の細かさ
// 描く解像度の倍率。高は画面そのまま、最高はさらに細かく描いて縮める
export const pixels = (dpr, mobile) => { const lim = Math.sqrt(8.2e6 / (innerWidth * innerHeight)), b = Math.min(dpr || 1, mobile ? 1.5 : 2); return [Math.max(.65, b * .58), Math.max(.8, b * .8), b, mobile ? Math.min(dpr, 2.5) : Math.max(b, Math.min(Math.max(1.5, dpr * 1.25), 3, lim))][Q.res]; };
export const minPixels = (dpr, mobile) => Math.max(.6, pixels(dpr, mobile) * .55); // 動きが重いときに下げてよい限度
export const HI = new Set([1, 6, 7, 9, 10, 12, 13, 14, 16]); // さらに細かいモデルがあるキャラ
