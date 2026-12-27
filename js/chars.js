// 使用キャラクター：図鑑で「飛」属性を持つ11人（登場日が未定の1人は入れていません）
// st = [最高速, 加速, 曲がり, 重さ, ターボ]　合計はみんな30
export const STAT_NAMES = ['スピード', '加速', '曲がりやすさ', '重さ', 'ターボ'];
export const CHARS = [
  { id: 1, name: 'フルリーア', title: 'ちいさな姫', rank: 'SS', el: ['koori'], col: '#4a8ef2', col2: '#ffe04a', st: [7, 8, 8, 2, 5],
    style: '小回りと立ち上がりが得意。はじめての人にも', pool: ['homing', 'boost', 'shield', 'magnet', 'fog'],
    uni: { name: '時戻しの星界', call: 'なのです！', desc: '大時計を呼び出し、前を行く相手の時間を巻き戻す' } },
  { id: 3, name: 'グラムシェー', title: '闇夜の舞踏会', rank: 'SS', el: ['yami'], col: '#c41f3a', col2: '#b48cff', st: [6, 5, 9, 4, 6],
    style: 'いちばん曲がれる。急カーブで差をつける', pool: ['trap', 'fog', 'homing', 'boost', 'star'],
    uni: { name: '真宵の入れ替わり', call: '見えているわたしが、本物とは限らない。', desc: '幻影になって、2つ前の相手と場所を入れ替える' } },
  { id: 5, name: 'ミルキキシェー', title: 'ちいさな車掌', rank: 'SS', el: ['hikari'], col: '#5fc4c6', col2: '#ffd9ec', st: [9, 4, 4, 5, 8],
    style: '直線とターボが自慢。曲がりは早めに', pool: ['boost', 'triple', 'shot', 'magnet', 'shield'],
    uni: { name: '夢の特急', call: 'ポッポー！', desc: '夢の列車に乗りこみ、相手をはね飛ばして進む' } },
  { id: 6, name: 'ルミフィア', title: 'お菓子な天使', rank: 'SSS', el: ['hikari'], col: '#6f9bf0', col2: '#ffe28a', st: [6, 6, 6, 6, 6],
    style: '苦手なことがない、まんなかの性能', pool: ['shield', 'star', 'homing', 'boost', 'magnet'],
    uni: { name: '光球おとし', call: 'ｷﾞｬｯ', desc: '前の相手の頭上に巨大な光の球を落とし、羽をばらまく' } },
  { id: 7, name: 'レンシェー', title: '古の巨木の守り人', rank: 'S', el: ['kusa'], col: '#8cbf4a', col2: '#ffd36a', st: [8, 3, 4, 9, 6],
    style: 'とても重い。ぶつかり合いで負けない', pool: ['shot', 'trap', 'shield', 'triple', 'boost'],
    uni: { name: '巨木の大進撃', call: 'ひどいレシェ…！', desc: '木槌の衝撃波が走り、前方のコースに巨木が次々と生える' } },
  { id: 9, name: 'フィレイシェー', title: '火炎のパティシエ', rank: 'SS', el: ['hono'], col: '#e8476a', col2: '#ffb347', st: [8, 7, 6, 4, 5],
    style: '速さと加速をあわせ持つ、攻めの性能', pool: ['shot', 'homing', 'triple', 'boost', 'fog'],
    uni: { name: 'チョコの大隕石', call: 'わたしが世界を守るの！', desc: '1位めがけて巨大なチョコの隕石を落とす' } },
  { id: 10, name: 'ルミフィア', title: '聖夜の天使', rank: 'Z', el: ['hikari', 'seiya'], col: '#d8344e', col2: '#ffe28a', st: [8, 5, 6, 6, 5],
    style: '速くて安定。長いコースほど強い', pool: ['star', 'homing', 'magnet', 'boost', 'bell'],
    uni: { name: '聖夜の静止', call: '特別サービスだよ〜！', desc: '雪とともに時を止め、自分だけが動ける' } },
  { id: 11, name: 'もちのー', title: '固めの饅頭', rank: 'D', el: ['den'], col: '#f2c93a', col2: '#fff1a8', st: [4, 9, 7, 3, 7],
    style: '最高速はひかえめ。立て直しがとても早い', pool: ['shield', 'trap', 'shot', 'boost', 'magnet'],
    uni: { name: '跳ね返しの極み', call: 'もぢ〜', desc: '巨大な餅になり、攻撃を跳ね返しながら相手を押しのける' } },
  { id: 12, name: 'レンゲツシェー', title: '電光の躑躅', rank: 'SS', el: ['den'], col: '#d8447e', col2: '#ffd9a0', st: [10, 6, 3, 4, 7],
    style: '最高速は一番。ドリフトを使いこなそう', pool: ['bell', 'triple', 'shot', 'boost', 'homing'],
    uni: { name: '神撃', call: 'やあっ！', desc: '稲妻になって駆け抜け、近くの相手に雷の鉄槌を下す' } },
  { id: 13, name: 'キスプワシェー', title: '橙墓の番人', rank: 'S', el: ['yami'], col: '#f07f22', col2: '#c9a2ff', st: [6, 5, 7, 3, 9],
    style: 'ドリフトのターボがいちばん長い', pool: ['trap', 'fog', 'bell', 'boost', 'shield'],
    uni: { name: '夕闇の墓場', call: '君はここに長く居てはいけないよ〜？', desc: '前方に墓場をひらく。相手は遅くなり、最後にかぼちゃが弾ける' } },
  { id: 14, name: 'シェリア', title: '儚き天界の姫', rank: 'SSS', el: ['hikari'], col: '#94a6e4', col2: '#a8f4ec', st: [9, 5, 5, 7, 4],
    style: '速くて重い。ラインを大きく取ろう', pool: ['homing', 'shield', 'star', 'boost', 'shot'],
    uni: { name: '貫く光', call: '成敗', desc: 'コースに沿ってどこまでも伸びる光で、前の相手をつらぬく' } },
];
export const CHAR = Object.fromEntries(CHARS.map(c => [c.id, c]));

// どのアイテムが出るかは順位で変わる： [前のほう, まんなか, 後ろのほう]
export const ITEMS = {
  boost:  { name: 'かぜきり羽', w: [1, 3, 3], desc: '一気に加速' },
  triple: { name: '三連の羽', w: [0, 1.3, 3], desc: '3回使える加速' },
  homing: { name: '追い星', w: [.4, 2.5, 1.6], desc: 'ひとつ前の相手を追いかける' },
  shot:   { name: 'つむじ弾', w: [2, 2, .6], desc: 'まっすぐ飛び、壁で跳ね返る' },
  trap:   { name: 'いたずら雲', w: [3, 1.2, .2], desc: '後ろに雷雲を置く' },
  shield: { name: 'まもりの泡', w: [2.5, 1.5, .6], desc: '攻撃を1回ふせぐ' },
  bell:   { name: '雷鳴の鈴', w: [0, .5, 1.3], desc: '前にいる全員をしびれさせる' },
  fog:    { name: 'もくもく霧', w: [.6, 1.2, .8], desc: '前にいる相手の視界をくもらせる' },
  star:   { name: '虹のかけら', w: [0, .7, 2.2], desc: '7秒間、無敵で速くなる' },
  magnet: { name: '羽あつめ', w: [2.2, 1, .2], desc: '羽を5枚もらい、しばらく引き寄せる' },
};
const S = (b) => `<svg viewBox="0 0 64 64" fill="none" stroke="#1c2350" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${b}</svg>`;
const F = (x, y, r, c, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 22C-13 10-12-10 3-24 13-9 12 11 0 22Z" fill="${c}"/><path d="M0 26 2-10M0 10-7 2M0 4 8-5"/></g>`;
export const ICON = {
  boost: S(F(32, 31, 24, '#6fe0ff', 1.05)),
  triple: S(F(17, 36, -4, '#ffd34d', .78) + F(33, 30, 16, '#6fe0ff', .85) + F(48, 37, 38, '#ff8fb4', .78)),
  homing: S('<path d="M6 50C12 40 18 36 26 34M10 58c6-6 12-10 20-12" stroke="#ff8fb4"/><path d="m40 8 6 13 14 2-10 10 2 14-12-7-13 7 3-14-10-10 14-2Z" fill="#ff6d8f"/>'),
  shot: S('<circle cx="32" cy="32" r="22" fill="#69dba0"/><path d="M32 32c0-6 9-6 9 1 0 10-17 11-18-1-1-15 22-18 27-3"/>'),
  trap: S('<path d="M16 38a11 11 0 0 1 2-21 15 15 0 0 1 28 2 10 10 0 0 1 2 19Z" fill="#8a7bd8"/><path d="m34 34-10 13h8l-4 12 13-16h-8l5-9Z" fill="#ffe04a"/>'),
  shield: S('<circle cx="32" cy="32" r="23" fill="#a8ecff" fill-opacity=".75"/><path d="M18 27c2-7 7-11 13-12" stroke="#fff" stroke-width="5"/><circle cx="44" cy="43" r="3" fill="#fff" stroke="none"/>'),
  bell: S('<path d="M32 10c-12 0-16 10-16 20 0 8-5 10-5 14h42c0-4-5-6-5-14 0-10-4-20-16-20Z" fill="#ffd34d"/><path d="M26 50a6 6 0 0 0 12 0M35 18l-8 11h8l-4 9" /><path d="M32 10V5"/>'),
  fog: S('<path d="M14 30a9 9 0 0 1 9-13 13 13 0 0 1 24 3 9 9 0 0 1 3 17H16a6 6 0 0 1-2-7Z" fill="#dfe4f5"/><path d="M10 46h30M20 54h34"/>'),
  star: S('<path d="m32 6 8 16 18 3-13 13 3 18-16-9-16 9 3-18L6 25l18-3Z" fill="#ffd34d"/><path d="M20 30c4-8 20-8 24 0" stroke="#ff6d8f"/><path d="M24 36c3-5 13-5 16 0" stroke="#4aa8f2"/>'),
  magnet: S('<path d="M12 12h13v22a7 7 0 0 0 14 0V12h13v22a20 20 0 0 1-40 0Z" fill="#ff6d6d"/><path d="M12 12h13v9H12ZM39 12h13v9H39Z" fill="#fff"/>'),
};
