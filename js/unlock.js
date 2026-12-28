// 杯のクリアと「ほしの杯」の解放
// save.clr[杯] = [速さごとに、クリアしたいちばん強いCPUの番号+1]（0=まだ）。グランプリで優勝するとクリア。
// 強いCPU・速いクラスでクリアすれば、それより弱い・遅い組み合わせもクリアしたことになる
import { CUPS } from './stages.js';
import { CLASSES, CPUS } from './racer.js';
export const PASS = 1, STAR = CUPS.findIndex(c => c.need), NEED = CUPS[STAR].need;
export const isStar = i => CUPS[STAR].st.includes(i);
// 前の版の成績には CPU の強さが残っていないので、いちばん弱いCPUでクリアしたことにする。
// Ver.1.4 では3位以内でもクリアだったので、優勝の記録があるものだけを残して作り直す
export function migrate(sv) {
  if (sv.clrV === 2) return; const old = sv.clr || {}; sv.clr = {}; sv.clrV = 2;
  for (const [k, p] of Object.entries(sv.cups || {})) { const m = /^(\d+)-(\d+)m?$/.exec(k); if (m && p <= PASS && +m[2] < CLASSES.length) row(sv, +m[1])[+m[2]] = Math.max(1, old[m[1]]?.[+m[2]] || 0); }
}
const row = (sv, cup) => (sv.clr ||= {})[cup] ||= CLASSES.map(() => 0);
export const cleared = (sv, cup, cpu, lv) => (sv.clr?.[cup] || []).some((c, v) => v >= lv && c > cpu);
export const isOpen = (sv, cpu, lv) => NEED.every(c => cleared(sv, c, cpu, lv));
// その速さで開いている、いちばん強いCPU（なければ -1）
export const topCpu = (sv, lv) => { for (let c = CPUS.length - 1; c >= 0; c--) if (isOpen(sv, c, lv)) return c; return -1; };
export const anyOpen = sv => isOpen(sv, 0, 0);
// 杯を終えた。新しく開いた組み合わせがあれば、いちばん強いもの [cpu, lv] を返す
export function finish(sv, cup, cpu, lv, place) {
  if (place > PASS || !NEED.includes(cup)) return null; const was = CLASSES.map((_, v) => topCpu(sv, v)), r = row(sv, cup); r[lv] = Math.max(r[lv], cpu + 1);
  for (let v = CLASSES.length - 1; v >= 0; v--) { const c = topCpu(sv, v); if (c > was[v]) return [c, v]; } return null;
}
export const left = (sv, cpu, lv) => NEED.filter(c => !cleared(sv, c, cpu, lv)).map(c => CUPS[c].name);
