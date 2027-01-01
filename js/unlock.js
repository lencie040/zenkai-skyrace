// 杯のクリアと、need を持つ杯（ほしの杯・きわみの杯・いただきの杯）の解放
// save.clr[杯] = [速さごとに、クリアしたいちばん強いCPUの番号+1]（0=まだ）。グランプリで優勝するとクリア。
// save.win['杯-速さ(ミラーはm)'] = 優勝した、いちばん強いCPUの番号+1（画面に出す記録。強さの分からない古い優勝には付かない）
// 強いCPU・速いクラスでクリアすれば、それより弱い・遅い組み合わせもクリアしたことになる
import { CUPS } from './stages.js?v=1.15.0';
import { CLASSES, CPUS } from './racer.js?v=1.15.0';
export const PASS = 1;
const need = cup => CUPS[cup]?.need || [];
export const lockOf = i => CUPS.findIndex(c => c.need && c.st.includes(i)); // コースが入っている、解放のいる杯（なければ -1）
export const goalOf = cup => CUPS.findIndex(c => c.need?.includes(cup)); // その杯のクリアで近づく杯（なければ -1）
// 前の版の成績には CPU の強さが残っていないので、いちばん弱いCPUでクリアしたことにする。
// Ver.1.4 では3位以内でもクリアだったので作り直し、Ver.1.7 までは第2界の優勝が入っていないので足す
export function migrate(sv) {
  if (sv.clrV === 4) return; const old = sv.clr || {}; if (!(sv.clrV >= 2)) sv.clr = {}; sv.clrV = 4;
  for (const [k, p] of Object.entries(sv.cups || {})) { const m = /^(\d+)-(\d+)m?$/.exec(k); if (m && p <= PASS && CUPS[m[1]] && +m[2] < CLASSES.length) row(sv, +m[1])[+m[2]] = Math.max(1, old[m[1]]?.[+m[2]] || 0); }
  // 向きごとの記録へ写す。1 は「よわい」か「不明」か見分けられず、両方の向きで優勝していると、どちらの強さか分からないので写さない
  for (const [k, p] of Object.entries(sv.cups || {})) { const m = /^(\d+)-(\d+)(m?)$/.exec(k), c = m && sv.clr[m[1]]?.[+m[2]]; if (c > 1 && p <= PASS && !(sv.cups[`${m[1]}-${m[2]}${m[3] ? '' : 'm'}`] <= PASS)) (sv.win ||= {})[k] ||= c; }
}
const row = (sv, cup) => (sv.clr ||= {})[cup] ||= CLASSES.map(() => 0);
export const cleared = (sv, cup, cpu, lv) => (sv.clr?.[cup] || []).some((c, v) => v >= lv && c > cpu);
export const isOpen = (sv, cup, cpu, lv) => need(cup).every(c => cleared(sv, c, cpu, lv)); // 条件のない杯や -1 はいつも開いている
// その速さで開いている、いちばん強いCPU（なければ -1）
export const topCpu = (sv, cup, lv) => { for (let c = CPUS.length - 1; c >= 0; c--) if (isOpen(sv, cup, c, lv)) return c; return -1; };
// 杯を終えた。新しく開いた組み合わせがあれば、いちばん強いもの [cpu, lv] を返す
export function finish(sv, cup, cpu, lv, place, mir) {
  if (place > PASS) return null; const k = cup + '-' + lv + (mir ? 'm' : ''), W = sv.win ||= {}; W[k] = Math.max(W[k] || 0, cpu + 1); const g = goalOf(cup), was = CLASSES.map((_, v) => topCpu(sv, g, v)), r = row(sv, cup); r[lv] = Math.max(r[lv], cpu + 1); if (g < 0) return null;
  for (let v = CLASSES.length - 1; v >= 0; v--) { const c = topCpu(sv, g, v); if (c > was[v]) return [c, v]; } return null;
}
export const winCpu = (sv, k) => CPUS[(sv.win?.[k] || 0) - 1]?.name || ''; // 優勝した、いちばん強いCPUの名前（なければ空）
export const left = (sv, cup, cpu, lv) => need(cup).filter(c => !cleared(sv, c, cpu, lv)).map(c => CUPS[c].name);
