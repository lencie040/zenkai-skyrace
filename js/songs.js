// リズムモードの曲と、曲から自動で作る譜面（輪としかけの並び）
import { DATA } from './songdata.js?v=1.14.0';
const V36 = s => [...s].map(c => parseInt(c, 36) / 35), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const RW = 22, RH = 13, VX = 46, VY = 36; // 道の半分の幅と高さ、横と縦へ動く速さ
// rate=1秒あたりの輪の数、gap=輪の間の最短、r=輪の大きさ、sp=輪から輪へ動く速さの上限、og=しかけを置ける間隔、po=しかけの率、c=しかけとの余裕、hop=動く輪の率
export const LV = [
  { name: 'やさしい', rate: 1.15, gap: .46, grid: 2, r: 6.4, sp: 20, og: .62, po: .3, c: 9, hop: 0 },
  { name: 'ふつう', rate: 2.1, gap: .27, grid: 2, r: 5.6, sp: 31, og: .36, po: .5, c: 7.5, hop: .1 },
  { name: 'むずかしい', rate: 3.7, gap: .16, grid: 1, r: 4.4, sp: 54, og: .33, po: .75, c: 5.6, hop: .24 },
  { name: 'おに', rate: 6.2, gap: .09, grid: 1, r: 3.6, sp: 84, og: .24, po: .95, c: 4.7, hop: .36 },
];
export const RANKS = [[1, 'S+'], [.95, 'S'], [.85, 'A'], [.7, 'B'], [.5, 'C'], [0, 'D']], rankOf = k => RANKS.find(r => k >= r[0])[1];
// st=景色（stages.js の番号）。曲の絵もこの景色を使う。fl=同じ景色の曲と見分けるため、絵を左右逆にする
export const SONGS = [
  ['0016', '南国の人たちの|競争', 0], ['0017', '参戦！|超古獣レンシェー', 6], ['0018', '私を救い出して！', 8], ['0019', 'レンシェー|オブミステリー', 1], ['0020', 'やる気が無い点P', 3],
  ['0021', 'フィレイシェーNEWS', 2], ['0022', 'VSレシェ姫', 7], ['0027', 'オオイルルンの|テーマ', 5], ['0028', 'キスプワシェーの|いたずら', 4], ['0068', 'VSキスプワシェー', 4, true],
].map(([id, name, st, fl]) => { const D = DATA[id], q = 15 / D.bpm; return { id, name: name.replace('|', ''), nb: name.replace('|', '<wbr>'), st, fl, by: 'Lencie', ...D, q, o: V36(D.o), l: V36(D.l), v: V36(D.v), p: V36(D.p), bs: Math.round(D.m * 4), sig: { 4: '4/4', 1.5: '3/8', 7: '7/4', 3.5: '7/8' }[D.m] }; });
// 曲の時刻 t のあたりの盛り上がり（0〜1）
export const energy = (S, t, w = 4) => { const k = Math.round((t - S.t0) / S.q); let a = 0, n = 0; for (let i = k - w; i <= k + w; i++) if (i >= 0 && i < S.v.length) { a += S.v[i]; n++; } return n ? a / n : 0; };

const memo = {};
export function chart(S, lv) {
  const key = S.id + lv; if (memo[key]) return memo[key]; const C = LV[lv], R = rng(+S.id * 97 + lv * 1013 + 5), { q, bs, o, v, p } = S, N = o.length, tm = k => S.t0 + k * q, last = S.end - .12;
  // どの音に輪を置くか：まわりと比べて目立つ音から選ぶ
  const on = o.map((x, k) => { let m = .06, d = .05; for (let i = Math.max(0, k - bs * 2); i <= Math.min(N - 1, k + bs * 2); i++) { m = Math.max(m, o[i]); if (i) d = Math.max(d, v[i] - v[i - 1]); } return Math.max(x / m * Math.min(1, m * 3 + .1), (v[k] - (v[k - 1] || 0)) / d * .85); });
  const wt = k => { const b = k % bs; return b === 0 ? 1.28 : (bs === 6 ? b % 2 : b % 4) === 0 ? 1.12 : b % 2 === 0 ? .92 : .7; }, sc = on.map((x, k) => x * wt(k)), pick = new Set(), ok = k => { for (let j = 1; j * q < C.gap - 1e-4; j++) if (pick.has(k - j) || pick.has(k + j)) return false; return true; };
  const win = bs * Math.max(1, Math.round(1.7 / (bs * q))); for (let a = 0; a < N; a += win) { let e = 0; for (let k = a; k < a + win; k++) e += (v[k] || 0) / win; let n = Math.round(C.rate * win * q * (.6 + .62 * e)); const L = []; for (let k = a; k < Math.min(N, a + win); k++) if (sc[k] > .24 && v[k] > .035 && k % C.grid === 0 && tm(k) < last) L.push(k); L.sort((x, y) => sc[y] - sc[x] || x - y); for (const k of L) { if (n <= 0) break; if (ok(k)) { pick.add(k); n--; } } }
  { // 音がのびている所は、拍に合わせて輪を足す
    let st = 4; while (st * q < [.9, .5, .3, .28][lv] - .01) st *= 2; for (let k = 0; k < N; k += st) if (v[k] > .07 && tm(k) < last && ![...pick].some(j => Math.abs(j - k) * q < Math.max(C.gap, st * q * .95))) pick.add(k); }
  { // 音の数が足りない曲は、輪と輪のまん中を埋めて難易度の差を出す
    const n = Math.round(C.rate * .85 * v.filter(x => x > .07).length * q); for (let z = 0; z < 200 && pick.size < n; z++) { const L = [...pick].sort((a, b) => a - b); let b = null; for (let i = 1; i < L.length; i++) { const g = L[i] - L[i - 1], m = L[i - 1] + Math.floor(g / 2 / C.grid) * C.grid; if (g * q > 1.7 || m <= L[i - 1] || !ok(m) || v[m] < .05) continue; const w = g * 3 + sc[m]; if (!b || w > b[0]) b = [w, m]; } if (!b) break; pick.add(b[1]); } }
  const ks = [...pick].sort((a, b) => a - b), rings = []; let x = 0, y = 0, pt = 0, pat = 0, ph = -1, sg = 1, j = 0, gold = -99, sd = R() < .5 ? -1 : 1, run = 0;
  ks.forEach((k, i) => {
    const t = tm(k), dt = i ? t - pt : 1.2, f = Math.floor(k / (bs < 12 ? bs * 4 : bs * 2)); if (f !== ph) { ph = f; pat = Math.floor(R() * 4); sg = R() < .5 ? -1 : 1; j = 0; } const py = (p[k] - .5) * 17, an = j * 1.15 * sg + ph; let tx, ty;
    if (dt < .21 || pat === 1) { tx = 16 * Math.sin(an * .8); ty = py * .5 + 5 * Math.cos(an * .8); } else if (pat === 0) { tx = (j % 2 ? 1 : -1) * sg * (9 + 6 * R()); ty = py; } else if (pat === 2) { tx = 14.5 * Math.cos(an); ty = 8 * Math.sin(an); } else { tx = (p[k] - .5) * 30 * sg; ty = (j % 2 ? 1 : -1) * 6 + py * .3; }
    // 細かく続くところは左右どちらかに寄せて数個ずつ流し、まん中にたまらないようにする
    if (C.sp * dt < 13 && i) { if (++run > 5 + R() * 4) { run = 0; sd = -sd; } tx = sd * 11 + tx * .3; ty = ty * .7 + (run % 2 ? 2 : -2); } else if (i && Math.hypot(tx / 9, ty / 7) < 1) tx = (tx < 0 ? -1 : 1) * 10.5;
    if (i === 0) { tx = sd * 8; ty *= .3; } else if (dt > .3 && Math.hypot(tx - x, ty - y) < 5) tx += (x > 0 ? -1 : 1) * 9;
    tx = clamp(tx, -16, 16); ty = clamp(ty, -8.5, 8.5); const dx = tx - x, dy = ty - y, rt = Math.max(.03, dt - .03), m = Math.min(1, C.sp * rt / Math.max(.01, Math.abs(dx)), C.sp * .8 * rt / Math.max(.01, Math.abs(dy))); x += dx * m; y += dy * m; j++;
    const g = i === ks.length - 1 || (k % bs === 0 || on[k] > .97 && k % 4 === 0) && v[k] > .45 && k - gold >= Math.max(8, 1.5 / q); if (g) gold = k; const hop = dt > .27 && !g && R() < C.hop ? [R() < .6 ? (x > 0 ? -1 : 1) * 8 : 0, 0] : null; if (hop && !hop[0]) hop[1] = (y > 0 ? -1 : 1) * 7;
    rings.push({ t, x, y, r: C.r * (g ? 1.12 : 1), g, hop, k }); pt = t;
  });
  // しかけ：輪から輪へまっすぐ飛べば、かならずよけられる場所に置く
  let acc = .4; const obs = []; for (let i = 0; i < rings.length; i++) {
    const a = rings[i - 1] || { t: 0, x: 0, y: 0 }, b = rings[i], g = b.t - a.t; if (g < C.og || i < 2 && lv < 2 || (acc += C.po * (.7 + .6 * R())) < 1) continue; acc -= 1; const k = Math.round((a.t + g * .5 - S.t0) / q), t = clamp(tm(k), a.t + g * .35, b.t - g * .35), u = (t - a.t) / g, X = a.x + (b.x - a.x) * u, Y = a.y + (b.y - a.y) * u, c = C.c, z = R(), sd = Math.abs(X) > 9 ? -Math.sign(X) : Math.sign(b.x - a.x) * (R() < .7 ? 1 : -1) || 1, vs = Y > 0 ? -1 : 1;
    if (lv === 3 && z < .2 && g > .3) obs.push({ type: 'gate', t, x: X, y: Y, r: c + 1.2 }); else if (lv > 1 && z < .45) obs.push({ type: 'saw', t, x: X + sd * (c + 6), y: Y + (R() - .5) * 5, r: 6 }); else if (lv > 0 && z < (lv > 1 ? .68 : .5)) { obs.push({ type: 'beam', t, x: 0, y: Y + vs * (c - .4) }); } else { obs.push({ type: 'pole', t, x: X + sd * c, y: 0 }); if (lv > 1) obs.push({ type: 'pole', t, x: X - sd * c, y: 0 }); }
  }
  // 輪から輪へのなめらかな通り道
  const at = (t, out = [0, 0]) => { let i = 0; while (i < rings.length && rings[i].t < t) i++; const a = rings[i - 1] || { t: -1.5, x: 0, y: 0 }, b = rings[i] || a, u = b === a ? 0 : clamp((t - a.t) / (b.t - a.t), 0, 1); out[0] = a.x + (b.x - a.x) * u; out[1] = a.y + (b.y - a.y) * u; return out; };
  return memo[key] = { rings, obs, at };
}
