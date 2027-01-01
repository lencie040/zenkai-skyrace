// バトルの闘技場。位置は [真ん中から見た角度(度), 真ん中からの距離, 高さ]。R=広さ（半径）、H=高さ（真ん中から上下に）
import * as THREE from '../lib/three.module.min.js?v=1.15.1';
import { Track, FXU } from './track.js?v=1.15.1';
import { STAGES } from './stages.js?v=1.15.1';
const st = id => STAGES.find(s => s.id === id), ring = (n, a0, r, y, dy = 0) => Array.from({ length: n }, (_, i) => [a0 + i * 360 / n, r, i % 2 ? y + dy : y]);
export const MID = 70; // 闘技場の真ん中の高さ
export const ARENAS = [
  { id: 'agrass', land: 'grass', name: '風車の空庭', sub: '見晴らしのいい、はじめての闘技場', diff: 1, gim: '大風車', gimText: '羽根のすき間をすり抜けると加速。羽根に当たると、ふうせんが割れる', R: 165, H: 33, bpm: 150, song: 0,
    isles: [[30, 84, -6, 1.15, 0], [90, 92, 8, .95, 1], [150, 84, -10, 1.2, 2], [210, 88, 6, 1, 3], [270, 80, -4, 1.1, 1], [330, 94, 10, 1, 0], [0, 138, -16, .8, 2], [120, 138, 14, .75, 3], [240, 138, -14, .85, 0]],
    boosts: [[60, 116, 0, 90], [180, 116, 4, 90], [300, 116, -4, 90]], items: [...ring(6, 0, 62, -12, 22), ...ring(6, 30, 126, 12, -20)], feathers: [[60, 60, 0, 12, 10], [180, 60, 6, 12, 10], [300, 60, -6, 12, 10], [90, 135, -8, 10, 8], [330, 130, -12, 10, 8]], mills: [[0, 0, 3, 0]], mallows: [], clouds: [], pillars: [] },
  { id: 'acandy', land: 'candy', name: 'ぽよぽよ菓子苑', sub: 'はずんで逃げる、お菓子の空', diff: 2, gim: '大マシュマロ', gimText: 'ぶつかると、ぽよんと跳ねて加速。追われたら飛びこもう', R: 155, H: 32, bpm: 134, song: 3,
    isles: [[0, 0, -8, 1.35, 0], [45, 92, 6, 1, 1], [135, 92, -8, 1.05, 2], [225, 92, 8, 1, 3], [315, 92, -6, 1.05, 1]],
    boosts: [[90, 122, 0, 90], [270, 122, 0, 90]], items: [...ring(4, 0, 48, 14, -26), ...ring(8, 22, 122, -12, 24)], feathers: [[0, 78, 0, 12, 10], [120, 62, 10, 12, 10], [240, 62, -10, 12, 10], [180, 130, 8, 10, 8]], mills: [], clouds: [], pillars: [],
    mallows: [[0, 110, -4], [60, 58, 8], [120, 118, 10], [180, 58, -8], [180, 112, 2], [240, 118, -8], [300, 58, 8], [300, 122, 12], [90, 60, -14], [20, 138, 14]] },
  { id: 'aball', land: 'ball', name: '月影の柱廊', sub: '柱と雷雲がひしめく、夜の城の闘技場', diff: 3, gim: 'さまよう雷雲', gimText: '雷雲にふれると、ふうせんが割れる。柱のかげも使って戦おう', R: 142, H: 32, bpm: 150, song: 8,
    isles: [[0, 0, -10, 1.1, 1], [60, 104, 8, .9, 0], [180, 104, -8, .9, 2], [300, 104, 8, .9, 3]],
    boosts: [[0, 112, 0, 90], [120, 112, 0, 90], [240, 112, 0, 90]], items: [...ring(4, 45, 40, 14, -20), ...ring(8, 0, 88, -14, 26)], feathers: [[30, 78, 4, 11, 9], [150, 78, -4, 11, 9], [270, 78, 0, 11, 9]], mills: [], mallows: [],
    pillars: [...ring(8, 22, 62, 0), ...ring(6, 30, 124, 0)], clouds: [[78, 0, 6, .16], [78, 180, -8, .16], [44, 90, 12, -.24], [112, 60, -10, -.12], [112, 240, 10, -.12]] },
].map(a => ({ ...a, arena: true, laps: 3, th: st(a.land).th }));
export const at = ([a, r, y = 0], o = new THREE.Vector3()) => o.set(Math.sin(a * Math.PI / 180) * r, MID + y, Math.cos(a * Math.PI / 180) * r);

// 景色づくりに渡す、闘技場のふちを回る「道」。闘技場の中には何も置かせない
export function rim(def) {
  const R = def.R + 26, b = new Track({ pts: Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.2832; return [Math.sin(a) * R, MID, Math.cos(a) * R]; }), w: 9, h: 9 }), t = Object.create(b); t.at = (s, o) => b.at(s, o); t.pos = (s, x, y, o) => b.pos(s, x, y, o); const mid = new THREE.Vector3(0, MID, 0);
  t.P = b.P.map(() => mid); t.W = b.W.map(() => def.R + 4); t.hole = def.R + 15; return t;
}
// 床の風の輪と、近づくと見える風の壁
export function shell(def) {
  const g = new THREE.Group(), th = def.th, { R, H } = def, add = (geo, fs, u, y, ro) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, R: { value: R }, ...u }, vertexShader: 'varying vec3 w; varying vec2 u; void main(){ u=uv; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: 'varying vec3 w; varying vec2 u; uniform float uT,R; uniform vec3 uPl,c1,c2; void main(){ ' + fs + ' gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n }' })); m.position.y = y; m.renderOrder = ro; m.frustumCulled = false; g.add(m); return m; };
  const cs = (a, b) => ({ c1: { value: new THREE.Color(a) }, c2: { value: new THREE.Color(b) } });
  add(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), 'float r=length(w.xz), an=atan(w.z,w.x), e=r/R; float l=1.-smoothstep(.0,.9,abs(mod(r,27.)-13.5)); float sp=1.-smoothstep(.0,.02,abs(fract(an*1.9099+.5)-.5)*r/R); float sw=pow(.5+.5*sin(an*6.+r*.07-uT*1.4),6.); float ed=smoothstep(.965,.985,e); float pd=1.-smoothstep(5.,60.,distance(w,uPl)); float a=.10+.30*l+.16*sp+.10*sw+.62*ed+.12*pd; vec3 c=mix(c1,c2,clamp(l+ed+sw*.5,0.,1.)); a*=.55+.45*smoothstep(0.,.25,e);', cs(...th.ribbon), MID - H - 2, 1);
  const wall = 'float d=distance(w,uPl), n=1.-smoothstep(6.,34.,d); float l=smoothstep(.44,.5,abs(fract(A*1.)-.5))+smoothstep(.44,.5,abs(fract(B-uT*.35)-.5)); float k=smoothstep(.93,.99,abs(E)); float a=n*(.06+.5*clamp(l,0.,1.))+k*.34; vec3 c=mix(c1,c2,k); if(a<.01) discard;';
  add(new THREE.CylinderGeometry(R + 1.5, R + 1.5, H * 2 + 6, 96, 1, true), wall.replace('A*1.', 'u.x*120.').replace('B', 'w.y/7.').replace('E', '(u.y*2.-1.)'), cs(th.wall, th.gate[1]), MID, 4);
  add(new THREE.CircleGeometry(R + 1, 64).rotateX(-Math.PI / 2), wall.replace('A*1.', 'w.x/8.').replace('B', 'w.z/8.').replace('E', '0.'), cs(th.wall, th.gate[1]), MID + H + 2.5, 4); return g;
}
// 選択画面の見取り図
export function plan(def) {
  const q = p => { const v = at(p); return `cx="${-v.x | 0}" cy="${-v.z | 0}"`; }, o = (L, r, f, s = '#1c2350', w = 4) => L.map(p => `<circle ${q(p)} r="${typeof r === 'function' ? r(p) : r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`).join(''), R = def.R + 12;
  return `<svg viewBox="${-R} ${-R} ${R * 2} ${R * 2}" aria-hidden="true"><circle r="${def.R}" fill="#e4f1ff" stroke="#1c2350" stroke-width="8"/>${o(def.isles, p => 13 * p[3], '#8fd07a')}${o(def.pillars, 6, '#c9c3dc')}${o(def.mallows, 7, '#ffb0d4')}${o(def.clouds.map(([r, a, y]) => [a, r, y]), 7, '#7a6fc4')}${def.mills.map(p => { const v = at(p); return `<path d="M${-v.x - 27} ${-v.z}h54" stroke="#e8665a" stroke-width="9"/>`; }).join('')}${o(def.items, 4.5, '#ffd34d', '#1c2350', 2.5)}</svg>`;
}
