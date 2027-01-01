// 風界のたこあげ街道・翠界の大滝めぐり・銀界のすべり坂（第3界「みちの杯」）の景色と、その3コースだけのしかけ
import * as THREE from '../lib/three.module.min.js?v=1.15.0';
import { toon } from './model.js?v=1.15.0';
import { FXU, mod, clamp } from './track.js?v=1.15.0';
import { matAdd } from './fx.js?v=1.15.0';
import { merge, M } from './scenery.js?v=1.15.0';
import { put, cyl, cone, box, ball, tree } from './decor.js?v=1.15.0';
import { ring } from './lands3.js?v=1.15.0';
import { nub, cylZ, torX, face, starG } from './lands6.js?v=1.15.0';
import { seg } from './quality.js?v=1.15.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, OUT = '\n#include <colorspace_fragment>\n';
const rotZ = (list, q) => list.map(([g, c, m]) => [g, c, new THREE.Matrix4().makeRotationZ(q).multiply(m || new THREE.Matrix4())]);
const torZ = (r, t, c, x = 0, y = 0, z = 0, n = 26, arc = TAU) => [new THREE.TorusGeometry(r, t, 7, seg(n), arc), c, M(x, y, z)];

// ---- 風界の部品 ----
const RED = '#f0384a', BLUE = '#2a7af0', YEL = '#ffc81e', GRN = '#3cc870', PNK = '#ff7ab0', WHT = '#ffffff', WOOD = '#b8784a', INK = '#2a2a4a', KC = [[RED, WHT], [BLUE, YEL], [GRN, WHT], [PNK, BLUE], [YEL, RED]];
const kiteL = (c, c2, face = true) => { // ひし形のたこと、しっぽのリボン
  const s = new THREE.Shape([[0, 4.2], [3.1, .8], [0, -4.2], [-3.1, .8]].map(q => new THREE.Vector2(...q))), L = [[new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), (x, y) => (x > 0) === (y > .8) ? c : c2, null], box(.24, 8.4, .5, WOOD, 0, 0, .1), box(6.2, .24, .5, WOOD, 0, .8, .1)];
  if (face) for (const q of [-1, 1]) L.push(cylZ(.66, .66, .2, WHT, q * 1.05, 1.3, .5, 14), cylZ(.32, .32, .26, INK, q * .95, 1.3, .54, 10));
  if (face) L.push([new THREE.TorusGeometry(.8, .18, 5, 12, Math.PI).rotateZ(Math.PI), INK, M(0, .1, .5)]);
  for (let i = 0; i < 5; i++) { const x = Math.sin(i * 1.5) * .9, y = -5.2 - i * 1.7; for (const q of [-1, 1]) L.push([new THREE.ConeGeometry(.5, 1.1, 4).rotateZ(q * Math.PI / 2), i % 2 ? c2 : c, M(x + q * .5, y, .1)]); L.push(box(.14, 1.8, .14, WHT, x * .9, y + .8, .1)); } return L;
};
const carp = (c, c2, s = 1) => [[new THREE.CylinderGeometry(1.1, .5, 7, seg(14)).rotateZ(Math.PI / 2), (x) => Math.sin(x * 3.6) > .1 ? c : c2, M(-3.5 * s, 0, 0, s)], [new THREE.TorusGeometry(1.1, .16, 6, 16).rotateY(Math.PI / 2), WHT, M(0, 0, 0, s)], ...[-1, 1].flatMap(q => [ball(.5, WHT, -1.1 * s, .3 * s, q * .82 * s, s), ball(.26, INK, -1 * s, .3 * s, q * 1.16 * s, s), [new THREE.ConeGeometry(.7, 2, 4).rotateZ(Math.PI / 2 + q * .5), c, M(-7.6 * s, q * .5 * s, 0, s, s, s * .4)]])]; // こいのぼり
const pole = (h, k = 3) => [cyl(.22, .34, h, WOOD, 0, h / 2, 0, 8), ball(.6, YEL, 0, h + .4, 0), ...Array.from({ length: k }, (_, i) => put(carp(...[[INK, WHT], [RED, WHT], [BLUE, WHT], [GRN, WHT]][i % 4], 1.1 - i * .14), -.4, h - 1.6 - i * 3, 0)).flat()];
const wheel = (r, n = 8) => [...Array.from({ length: n }, (_, i) => { const s = new THREE.Shape([[0, 0], [r * .5, r * .16], [r, r * .52], [r * .92, 0]].map(q => new THREE.Vector2(...q))); return [new THREE.ExtrudeGeometry(s, { depth: r * .05, bevelEnabled: false }).rotateZ(i / n * TAU), [RED, YEL, BLUE, WHT, GRN, PNK][i % 6], M(0, 0, 0)]; }), cylZ(r * .15, r * .15, r * .16, WHT, 0, 0, r * .05, 14)]; // かざぐるま
const hut = c => [box(4.4, 3, 3.8, '#fff4dc', 0, 1.5, 0), [new THREE.ConeGeometry(3.9, 2.6, 4).rotateY(Math.PI / 4), c, M(0, 4.2, 0)], box(1.1, 1.9, .2, WOOD, 0, .95, 1.95), ...[-1, 1].map(q => box(.9, .9, .2, '#8ad8ff', q * 1.45, 1.8, 1.95))];

// ---- 翠界の部品 ----
const JADE = '#2aa882', JADE2 = '#0f6e66', LIME = '#9ae05a', STONE = '#6a9a92', FOAM = '#f0fffa', LACQ = '#e0483a', GOLD = '#ffc83a', PETAL = '#ff9ac0';
const cliff = (r, h, n = 5) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return [new THREE.CylinderGeometry(r * (1 - k * .28), r * (1.06 - k * .28), h / n + .3, 9), i % 2 ? STONE : JADE2, M(Math.sin(i * 2.3) * r * .08, h * (k - .5) * (n - 1) / n, Math.cos(i * 1.7) * r * .08, 1, 1, 1, i * .5)]; }); // だんだんの岩柱
const bamboo = h => [...Array.from({ length: 6 }, (_, i) => [cyl(.26, .28, h / 6 - .1, i % 2 ? '#5ac05a' : '#78d468', 0, (i + .5) * h / 6, 0, 7), cyl(.36, .36, .14, '#3a9a4a', 0, (i + 1) * h / 6, 0, 7)]).flat(), ...Array.from({ length: 7 }, (_, i) => [new THREE.ConeGeometry(.34, 2.6, 4).rotateZ(1.9), LIME, M(Math.cos(i * 2.2) * 1, h * (.62 + i * .055), Math.sin(i * 2.2) * 1, 1, 1, .4, -i * 2.2)])];
const lotus = (s = 1) => [...ring(8, .8 * s, (x, z, a) => [[new THREE.SphereGeometry(1, 8, 6), PETAL, M(x * 1.5, .7 * s, z * 1.5, .5 * s, 1.2 * s, .28 * s, -a + Math.PI / 2)]]), ...ring(6, .4 * s, (x, z, a) => [[new THREE.SphereGeometry(1, 8, 6), '#ffd8e8', M(x, 1 * s, z, .42 * s, 1.2 * s, .28 * s, -a + Math.PI / 2)]]), ball(.5, GOLD, 0, .8 * s, 0, s)];
const pad = (r, c = '#4ac070') => [[new THREE.CylinderGeometry(r, r * .94, .3, seg(20), 1, false, .3, TAU - .6), c, M(0, 0, 0)], [new THREE.CylinderGeometry(r * .8, r * .8, .34, seg(20), 1, false, .3, TAU - .6), LIME, M(0, .02, 0)]];
const pagoda = (n = 3) => Array.from({ length: n }, (_, i) => { const s = 1 - i * .22, y = i * 3.5; return [box(5.4 * s, 2.4, 5.4 * s, '#fff4e0', 0, y + 1.2, 0), ...ring(4, 3.4 * s, (x, z) => [cyl(.26, .26, 2.6, LACQ, x, y + 1.3, z, 6)], Math.PI / 4), [new THREE.ConeGeometry(5.6 * s, 1.7, 4).rotateY(Math.PI / 4), JADE2, M(0, y + 3.1, 0)], [new THREE.CylinderGeometry(5.5 * s, 5.7 * s, .3, 4).rotateY(Math.PI / 4), GOLD, M(0, y + 2.3, 0)]]; }).flat().concat([cyl(.14, .2, 2.4, GOLD, 0, n * 3.5 + 1, 0, 6), ball(.5, GOLD, 0, n * 3.5 + 2.2, 0)]);
const mill = r => [torZ(r, .3, WOOD, 0, 0, -1), torZ(r, .3, WOOD, 0, 0, 1), cylZ(.5, .5, 3, LACQ), ...Array.from({ length: 10 }, (_, i) => rotZ([box(.3, r * 2 / 2, .3, WOOD, 0, r / 2, 0), box(1.7, .24, 2.4, '#8a5430', 0, r, 0)], i / 10 * TAU)).flat()];

// ---- 銀界の部品 ----
const SIL = '#dfe8f6', SIL2 = '#9fb0cc', SIL3 = '#5d6e94', ICE = '#7ad8ff', VIO = '#8a6af0', NEO = '#ff5aa8';
const orbL = (r, c = '#7288c4') => [[new THREE.SphereGeometry(r, 24, seg(16)), (x, y, z) => Math.abs(y) > r * .8 ? WHT : Math.floor(Math.atan2(z, x) / TAU * 6 + 6.01) % 2 ? c : WHT], torX(r * .99, r * .1, NEO, 0, 0, 0, 30), ...[-1, 1].map(q => ball(r * .3, YEL, 0, q * r * .88, 0, 1, .5))];
const bump = (r, c = NEO) => [cyl(r, r * 1.12, r * .5, SIL3, 0, 0, 0, 20), cyl(r * .84, r * .84, r * .7, c, 0, r * .4, 0, 20), torX(r * .94, r * .13, WHT, 0, r * .5, 0, 24), cyl(r * 1.02, r * .86, r * .3, SIL, 0, r * .86, 0, 20), [starG(r * .5, r * .1).rotateX(-Math.PI / 2), YEL, M(0, r * 1.06, 0)]]; // 玉をはじく台
const cryst = (h, c = SIL, k = 5) => Array.from({ length: k }, (_, i) => { const a = i * 2.4, s = i ? .45 + .3 * Math.abs(Math.sin(i * 3.1)) : 1; return [new THREE.CylinderGeometry(0, h * .13 * s, h * s, 6), i % 2 ? c : WHT, M(i ? Math.cos(a) * h * .17 : 0, h * s * .5, i ? Math.sin(a) * h * .17 : 0, 1, 1, 1, a, i ? .25 : 0)]; });
const fir = (s = 1) => [cyl(.2, .3, 1.2, SIL3, 0, .6 * s, 0, 6), ...[0, 1, 2].map(i => [new THREE.ConeGeometry((1.7 - i * .42) * s, 1.9 * s, 8), i % 2 ? WHT : SIL2, M(0, (1.8 + i * 1.1) * s, 0)]), ball(.24, YEL, 0, 5.2 * s, 0)];
const slope = (w, c = SIL) => [box(w, 1.2, w * 1.7, c, 0, 0, 0), ...[-1, 1].map(q => box(.8, 1.6, w * 1.7, SIL3, q * w / 2, .9, 0)), ...[0, 1, 2].map(i => box(w * .5, .2, .8, ICE, 0, .7, (i - 1) * w * .45))];

// ---- 景色 ----（項目の意味は lands.js と同じ）
export const LANDS8 = {
  fuu: {
    rock: ['#a88a78', '#8fd656'], bar: ['#ff6a4a', '#a02a1a'], cloudN: 130, glow: 0,
    sky: 'if(y>0.){ vec2 q=n.xz/(y+.2); float w=fbm(vec3(q.x*.7+q.y*.25,q.y*2.6,2.7)); w=smoothstep(.46,.8,w)*smoothstep(.02,.25,y); o=vec4(vec3(1.)*w*.8,w*.8); float a=atan(n.x,n.z); for(int i=0;i<4;i++){ float t=float(i)*1.65+.4; vec2 p=vec2(sin(a-t)*sqrt(max(0.,1.-y*y)),y-.34-.1*sin(t*5.)); if(cos(a-t)<0.) continue; p=mat2(.86,.5,-.5,.86)*p; float d=abs(p.x)/.055+abs(p.y)/.078; float m=smoothstep(1.06,.98,d); vec3 c=(p.x>0.)==(p.y>0.)?vec3(.98,.32,.36):vec3(1.,.95,.8); if(i==1||i==3) c=(p.x>0.)==(p.y>0.)?vec3(.2,.5,.95):vec3(1.,.82,.2); float tl=smoothstep(.006,.002,abs(p.x-.012*sin(p.y*70.)))*step(p.y,-.07)*step(-.26,p.y); m=max(m,tl); o=vec4(mix(o.rgb,c,m),max(o.a,m)); } }',
    tuft: (x, z, s, a, i) => i % 4 ? [[new THREE.ConeGeometry(.28, 1.3 * s, 4), i % 2 ? '#79cc55' : '#a2e066', M(x, 1.9, z, 1, 1, 1, a)]] : [ball(.42 * s, [PNK, YEL, WHT][i % 3], x, 2, z)],
    mark: () => merge(put(wheel(1.7), 0, 1.6, 0).concat([cyl(.12, .12, 3, WOOD, 0, 0, -.1, 6)])),
    kinds({ R, tuft }) {
      const st = r => [cyl(r * 1.02, r, 1.8, '#8fd656', 0, 0, 0, 20), cyl(r * .98, r * .5, r * .6, '#b98a5a', 0, -.9 - r * .3, 0, 12), [new THREE.ConeGeometry(r * .5, r * .8, 10).rotateX(Math.PI), '#8f7a78', M(0, -.9 - r, 0)]], out = [];
      out.push(merge([...st(10), ...put(pole(17), -4, .8, 0), ...put(hut(RED), 3.6, .9, 2, 1), ...put(tree('#4fae4a'), 5, .9, -4, 1.3), ...tuft(8, 16)]));
      out.push(merge([...st(9), cyl(.4, .6, 13, WOOD, 0, 6.5, -.6, 8), ...put(wheel(6.4), 0, 13, .4), ...put(tree('#f7a8c4'), -5, .9, 3, 1.2), ...put(tree('#79cc55', 1), 5, .9, 2, 1.1), ...tuft(8, 16)]));
      out.push(merge([...st(9), ...put(hut(BLUE), -3.4, .9, 1, 1.1), ...put(hut(YEL), 3.6, .9, -1, .95), ...put(kiteL(PNK, WHT), 0, 13, 0, 1), box(.12, 10, .12, WHT, 0, 6, 0), ...tuft(8, 14)]));
      out.push(merge([...kiteL(RED, YEL).map(([g, c, m]) => [g, c, M(0, 0, 0, 2.6).multiply(m || new THREE.Matrix4())])]));
      return out;
    },
    base({ scene, tr }) {
      { // 街道の門：両わきのこいのぼりと、大きなかざぐるま
        const L = [...[-1, 1].flatMap(s => [...put(pole(58, 4), s * 27, -28, 0, 1).map(([g, c, m]) => [g, c, m]), box(4, 4, 4, RED, s * 27, -14, 0), box(4.6, 1, 4.6, YEL, s * 27, -11.6, 0)]), box(60, 3, 3, RED, 0, 24, 0), box(64, 1.4, 4, INK, 0, 26.6, 0), box(12, 6, 1.4, WHT, 0, 21, .6), ...put(kiteL(BLUE, YEL), 0, 21, 1.6, .62), ...[-3, -2, 2, 3].flatMap(i => [cyl(.1, .1, 3, WHT, i * 7, 21, 0, 4), ball(1.5, i % 2 ? RED : YEL, i * 7, 18.6, 0)])], g = merge(L), m = toon({ vc: true, rim: .5 }), wg = merge(wheel(8)); for (const s of [4, 600, 1640, 2440, 3330, 4120, 4800, tr.goal || 5300]) { const h = face(new THREE.Group(), tr.at(s)); h.add(new THREE.Mesh(g, m)); for (const q of [-1, 1]) { const w = new THREE.Mesh(wg, m); w.position.set(q * 27, 24, 2.4); w.onBeforeRender = () => { w.rotation.z = -FXU.uT.value * 2.6; }; h.add(w); } scene.add(h); } }
    },
    decor(X) {
      const { best, n2, mat, soft, spread, drift, garland, flock, motes, halos, add, place, isle, tuft } = X, base = r => isle(r, 1.4, '#a2e066', ['#b98a5a', '#8f7a78'], '#7fcb4f', 13);
      { const L = [...base(17), ...[RED, BLUE, YEL, GRN].flatMap((c, i) => put(hut(c), Math.sin(i * 1.5) * 10, 1.3, Math.cos(i * 1.5) * 10, 1.1, i * 1.5 + Math.PI)), ...put(pole(24, 4), 0, 1.2, 0, 1.2), ...ring(7, 14, (x, z, a, i) => put(tree(['#4fae4a', '#79cc55', '#f7a8c4'][i % 3], i % 2), x, 1.2, z, 1.1))]; if (best) L.push(...tuft(15, 40)); spread(merge(L), mat, n2(6, 11), 54, 300, -40, 20, 20, .9, 1.7); }
      { const L = [...base(12), cyl(1, 1.6, 20, '#fff4dc', 0, 10, 0, 12), cone(2.2, 3, RED, 0, 21.4, 0), ...put(wheel(11), 0, 18, 2), ...ring(5, 9, (x, z, a, i) => put(tree('#4fae4a', i % 2), x, 1.2, z, 1))]; spread(merge(L), mat, n2(6, 11), 46, 260, -34, 24, 18, .8, 1.6); }
      KC.slice(0, 4).forEach(([a, b], i) => drift(merge(kiteL(a, b)), soft, n2(7, 13), 30, 180, 4, 50, 7, 1, 2.1, 4, .16 - i * .1)); drift(merge(rotZ(carp(RED, WHT, 1.4), .2)), soft, n2(8, 16), 30, 170, 0, 44, 7, .9, 1.6, 4, .22);
      { const p = garland(n2(18, 28), 62, [RED, WHT, BLUE, YEL], new THREE.ConeGeometry(.75, 1.5, 3).rotateX(Math.PI), toon({ color: '#ffffff', rim: .4 }), 3); void p; }
      flock(n2(3, 6), 9, '#ffffff', 1.1); motes(n2(240, 540), ['#ffffff', '#ffd0e4', '#d8ff9a', '#ffe88a'], .34, [9, -1.2, 5], 2.6, true);
      if (best) { const L = [...base(52), ...Array.from({ length: 12 }, (_, i) => put(hut([RED, BLUE, YEL, GRN][i % 4]), Math.sin(i * .52) * (28 + i % 3 * 8), 1.4, Math.cos(i * .52) * (28 + i % 3 * 8), 2)).flat(), cyl(3, 5, 62, '#fff4dc', 0, 31, 0, 16), cone(6, 8, RED, 0, 66, 0), ...put(wheel(30), 0, 56, 6)], c = place(60, 60, 1.6, 62), m = add(new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .5 }))); m.position.copy(c); m.rotation.y = 1.1; halos([V(c.x, c.y + 60, c.z)], '#fff4c0', 30, .2); } // 大風車の村
    },
  },
  sui: {
    rock: [JADE2, LIME], bar: ['#ffcf3a', '#a86a0a'], cloudN: 90, glow: 0,
    sky: 'float a=atan(n.x,n.z); for(int i=0;i<3;i++){ float k=float(i); float r=.05+.13*fbm(vec3(sin(a)*(3.+k*1.6)+k*7.,cos(a)*(3.+k*1.6),k*3.))+.2*pow(max(0.,sin(a*(2.+k)+k*2.1)),3.)*(1.-k*.22); r*=1.1-k*.2; float m=smoothstep(r+.006,r-.006,y)*step(-.2,y); vec3 c=mix(vec3(.56,.86,.82),vec3(.10,.46,.44),k*.45); float w=step(.985,sin(a*(11.+k*5.)+k))*smoothstep(-.02,.0,y)*m; c=mix(c,vec3(.95,1.,.98),w*.8+smoothstep(.09,-.05,y)*.6); m*=.85; o=vec4(mix(o.rgb,c,m),max(o.a,m)); }',
    tuft: (x, z, s, a, i) => i % 3 ? [[new THREE.ConeGeometry(.26, 1.5 * s, 4), i % 2 ? LIME : '#4ac070', M(x, 1.8, z, 1, 1, 1, a)]] : put(lotus(.5 * s), x, 1.1, z),
    mark: () => merge([...pad(2), ...put(lotus(.8), 0, .2, 0)]),
    kinds({ tuft }) {
      const st = r => [cyl(r * 1.03, r, 1.8, '#5ac86a', 0, 0, 0, 12), ...put(cliff(r * .9, r * 2.4), 0, -.8 - r * 1.2, 0)], out = [];
      out.push(merge([...st(10), ...put(pagoda(3), 0, .9, 0, 1.25), ...ring(5, 7.6, (x, z) => put(bamboo(8), x, .8, z, .9)), ...tuft(8, 12)]));
      out.push(merge([...st(9), ...ring(9, 5.4, (x, z, a, i) => put(bamboo(9 + i % 3 * 3), x * (.6 + i % 2 * .5), .8, z * (.6 + i % 2 * .5), 1)), ...tuft(8, 12)]));
      out.push(merge([...st(9), cyl(7, 7, .5, '#5ae0e0', 0, 1, 0, 24), ...put(lotus(2.2), 0, 1.2, 0), ...ring(5, 4.8, (x, z) => put(pad(1.7), x, 1.4, z)), ...tuft(8, 10)]));
      out.push(merge([...cliff(6, 38, 9), cyl(6, 5, 1.6, '#5ac86a', 0, 19, 0, 10), ...put(tree('#3aa85a'), 1, 19.6, 0, 1.6), ...put(tree(PETAL), -2.6, 19.6, 1.6, 1.2)]));
      return out;
    },
    base({ scene, tr }) {
      { // 朱塗りの門
        const L = [...[-1, 1].flatMap(s => [cyl(1.8, 2.1, 58, LACQ, s * 27, -2, 0, 16), cyl(2.6, 2.9, 3, GOLD, s * 27, 10, 0, 16), cyl(2.7, 3, 4, JADE2, s * 27, -14, 0, 16), box(9, 1.4, 5, JADE2, s * 27, 17, 0), torZ(2.6, .5, GOLD, s * 27, 4, 2)]), box(66, 3, 4, LACQ, 0, 21, 0), box(74, 2.4, 6, JADE2, 0, 27, 0), box(78, 1, 7, GOLD, 0, 28.6, 0), box(9, 6, 2, GOLD, 0, 24, 1), box(7.6, 4.8, 2.4, '#fff4e0', 0, 24, 1), ...put(lotus(1.5), 0, 22.6, 2.4), ...[-1, 1].map(s => [new THREE.ConeGeometry(2.6, 7, 4).rotateZ(-s * 1.2), JADE2, M(s * 39, 29.6, 0)])], g = merge(L), m = toon({ vc: true, rim: .5 }); for (const s of [4, 1230, 1790, 2850, 3300]) scene.add(face(new THREE.Mesh(g, m), tr.at(s))); }
      { // 道のわきの水車
        const g = merge(mill(6.5)), m = toon({ vc: true, rim: .4 }); for (const [s, q] of [[120, 1], [420, -1], [1290, -1], [1640, 1], [2960, -1], [3150, 1], [3560, -1]]) { const f = tr.at(s), h = face(new THREE.Group(), f, q * (f.w + 12), -f.h - 1), w = new THREE.Mesh(g, m); w.rotation.y = Math.PI / 2; w.onBeforeRender = () => { w.rotation.z = FXU.uT.value * 1.1 * q; }; h.add(w); scene.add(h); } }
    },
    decor(X) {
      const { best, n2, mat, soft, spread, drift, falls, garland, flock, motes, halos, add, place, tuft, rainbow } = X, st = r => [cyl(r * 1.03, r, 2, '#5ac86a', 0, 0, 0, 16), ...put(cliff(r * .92, r * 2.6, 6), 0, -1 - r * 1.3, 0)];
      { const L = [...st(15), ...put(pagoda(4), -2, 1, -3, 1.7), ...ring(8, 12, (x, z, a, i) => put(i % 2 ? bamboo(9) : tree(PETAL), x, 1, z, i % 2 ? 1 : 1.5)), cyl(4, 4, .4, '#5ae0e0', 5, 1.1, 8, 20)]; if (best) L.push(...tuft(13, 30)); const S = spread(merge(L), mat, n2(6, 11), 54, 290, -40, 24, 19, .9, 1.7); falls(S, 5, 1.3, 12, 7, 44, '#4ad8e8', '#f0fffa'); }
      { const L = [...cliff(9, 62, 12), cyl(9, 8, 2, '#5ac86a', 0, 31, 0, 12), ...put(tree('#3aa85a'), 3, 32, -2, 2), ...put(tree(PETAL), -4, 32, 1, 1.8)]; const S = spread(merge(L), mat, n2(9, 16), 50, 280, -46, 4, 13, .8, 1.7); falls(S, 0, 31.4, 7.4, 9, 58, '#3ac8e0', '#ffffff'); }
      drift(merge([...pad(3), ...put(lotus(1.4), 0, .2, 0)]), soft, n2(16, 30), 28, 170, -14, 38, 4, .8, 1.8, 2, .2); drift(merge([nub(1.6, '#8af0f0'), nub(.6, WHT, -.6, .7, .8)]), toon({ vc: true, rim: 1.2, emissive: '#2ab8d0', ei: .25 }), n2(12, 24), 26, 150, -12, 40, 3, .5, 1.6, 3, .3);
      { const p = garland(n2(14, 24), 62, [LACQ, GOLD], new THREE.SphereGeometry(.85, 10, 8).scale(1, 1.2, 1), toon({ color: '#ffffff', rim: .5, emissive: '#ffffff', ei: .1 }), 3); halos(p, '#ffe0a0', 3.4, .3); }
      flock(n2(3, 5), 8, '#ffffff', 1.2); motes(n2(260, 600), ['#ffffff', '#c8fff4', '#ffc8dc', '#d8ff9a'], .3, [1, -3.4, .8], 1.6); rainbow(2.2);
      if (best) { const L = [...st(46), ...put(cliff(30, 90, 9), 0, 40, -12), ...put(pagoda(5), 18, 1, 26, 3.4), ...put(pagoda(3), 0, 85, -12, 3), ...ring(10, 40, (x, z, a, i) => put(tree(i % 2 ? PETAL : '#3aa85a'), x, 1, z, 3))], c = place(60, 40, 2.4, 60), m = add(new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .5 }))); m.position.copy(c); m.rotation.y = 0; falls([M(c.x, c.y, c.z)], 0, 85, 16, 26, 84, '#3ac8e0', '#ffffff'); } // 大滝の山
    },
  },
  gin: {
    rock: [SIL3, WHT], bar: ['#ff5aa8', '#a01a5a'], cloudN: 70, glow: '#2a3a7a',
    sky: 'float a=atan(n.x,n.z); float b=fbm(vec3(n.x*2.2,y*1.4,n.z*2.2)+3.); float u=smoothstep(.0,.35,y)*(1.-smoothstep(.6,.95,y)); float w=pow(max(0.,1.-abs(fract(b*3.2+a*.4)-.5)*4.),2.)*u*.5; o=vec4(mix(vec3(.35,.95,1.),vec3(.85,.55,1.),.5+.5*sin(a*2.))*w,w*.6); vec2 q=vec2(a*22.,y*26.), i=floor(q), f=fract(q)-.5; float h=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5); float s=smoothstep(.12,.0,abs(f.x)*abs(f.y)*9.+length(f)*.3)*step(.86,h)*smoothstep(.05,.3,y)*(1.-smoothstep(.75,.9,y)); o=vec4(o.rgb+vec3(.95,.98,1.)*s,max(o.a,s));',
    tuft: (x, z, s, a, i) => i % 3 ? put(cryst(2.2 * s, i % 2 ? ICE : SIL, 3), x, 1, z) : [ball(.5 * s, i % 2 ? NEO : SIL, x, 1.4, z)],
    mark: () => merge(bump(1.5)),
    kinds({ tuft }) {
      const st = (r, c = SIL) => [cyl(r * 1.04, r, 1.8, WHT, 0, 0, 0, 22), cyl(r, r * .96, 1, c, 0, -1.2, 0, 22), [new THREE.ConeGeometry(r * .9, r * 1.6, 9).rotateX(Math.PI), SIL2, M(0, -1.7 - r * .8, 0)]], out = [];
      out.push(merge([...st(10), ...put(cryst(12, ICE, 7), 0, .8, 0), ...ring(6, 7.4, (x, z) => put(fir(), x, .8, z, 1)), ...tuft(8, 10)]));
      out.push(merge([...st(9), ...put(bump(3.4), 0, 1.6, 0), ...ring(5, 6.8, (x, z, a, i) => i % 2 ? [ball(1.2, SIL, x, 2, z)] : put(bump(1.3, VIO), x, 1.2, z)), ...tuft(8, 8)]));
      out.push(merge([...st(9), ...ring(9, 6, (x, z, a, i) => put(fir(1 + i % 3 * .3), x, .8, z, 1)), ...put(cryst(8, VIO, 5), 0, .8, 0, 1)]));
      out.push(merge([...orbL(6), torZ(9, .5, SIL2), torX(9, .4, NEO)]));
      return out;
    },
    base({ scene, tr }) {
      { // 銀の門：左右に大きな玉
        const L = [...[-1, 1].flatMap(s => [cyl(1.6, 2.2, 56, SIL2, s * 27, -4, 0, 14), ...[-16, 0].map(y => torX(2.6, .6, NEO, s * 27, y, 0, 20)), ...put(orbL(5.4), s * 27, 27, 0), torX(6.6, .5, ICE, s * 27, 27, 0, 30)]), torZ(27, 1.5, SIL, 0, 20, 0, 40, Math.PI).map((v, i) => i === 2 ? M(0, 20, 0, 1, .5, 1) : v), [starG(4, 1.4), YEL, M(0, 34.6, 0)], ...[-2, -1, 1, 2].map(i => [starG(1.7, .8), i % 2 ? NEO : ICE, M(i * 7.4, 33 - Math.abs(i) * 1.6, 1.4)])], g = merge(L), m = toon({ vc: true, rim: .8, emissive: '#4a5aa0', ei: .18 }); for (const s of [4, 560, 1560, 2340, 3240, 3700, 4560, 5420, tr.goal || 6000]) scene.add(face(new THREE.Mesh(g, m), tr.at(s))); }
      { // すべり坂のふちの、光るレール
        for (const q of [-1, 1]) { const n = Math.round(tr.end / 9) || 600, P = []; for (let i = 0; i < n; i++) { const s = -140 + i * 9; if (s > tr.end - 10) break; const f = tr.at(s); P.push(tr.pos(s, q * (f.w + 5.5), -f.h - 2.4, V())); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), P.length, .8, 7), toon({ color: q > 0 ? NEO : ICE, rim: .8, emissive: q > 0 ? NEO : ICE, ei: .25 })); m.frustumCulled = false; scene.add(m); } }
    },
    decor(X) {
      const { best, n2, mat, spread, drift, garland, motes, halos, add, place, tuft, aurora } = X, lit = toon({ vc: true, rim: .8, emissive: '#3a4a90', ei: .2 }), st = r => [cyl(r * 1.03, r, 2, WHT, 0, 0, 0, 26), cyl(r, r * .96, 1.2, SIL, 0, -1.4, 0, 26), [new THREE.ConeGeometry(r * .92, r * 1.7, 10).rotateX(Math.PI), SIL2, M(0, -2 - r * .85, 0)]];
      { const L = [...st(16), ...put(cryst(22, ICE, 9), 0, 1, -3), ...ring(9, 13, (x, z, a, i) => put(i % 3 ? fir() : bump(1.6), x, 1, z, i % 3 ? 1.4 : 1))]; if (best) L.push(...tuft(14, 26)); const S = spread(merge(L), lit, n2(6, 11), 54, 300, -40, 24, 20, .9, 1.7); halos(S.map(m => V(0, 16, -3).applyMatrix4(m)), '#a8e8ff', 22, .5); }
      { const L = [...st(12), ...put(slope(7), 0, 5, 0, 1).map(([g, c, m]) => [g, c, M(0, 0, 0, 1, 1, 1, 0, .4).multiply(m)]), ...put(orbL(2.4), 0, 11, -4), ...put(bump(2), 6.6, 1.4, 6), ...put(bump(2, VIO), -6.6, 1.4, 6)]; spread(merge(L), lit, n2(7, 13), 44, 260, -34, 28, 16, .8, 1.7); }
      drift(merge(orbL(2.4)), lit, n2(14, 26), 28, 170, -14, 40, 4, .7, 1.9, 4, .8); drift(merge(orbL(2, VIO)), lit, n2(8, 16), 28, 170, -14, 40, 4, .7, 1.6, 4, -.8); drift(merge([[starG(2.4, .7), SIL]]), lit, n2(12, 22), 28, 170, -8, 40, 4, .7, 1.6, 3, .7); drift(merge(put(cryst(7, ICE, 6), 0, -3, 0)), lit, n2(12, 22), 28, 170, -14, 36, 4, .8, 1.7, 2, .3);
      { const p = garland(n2(16, 26), 62, [SIL, ICE, NEO], new THREE.OctahedronGeometry(.8), toon({ color: '#ffffff', rim: 1, emissive: '#ffffff', ei: .15 }), 3); halos(p, '#d8f0ff', best ? 4.4 : 3, .8); }
      motes(n2(260, 620), ['#ffffff', '#d8f0ff', '#b8a0ff', '#8ae8ff'], .32, [1.2, -2.4, .6], 2); aurora(['#9ff0ff', '#c8a8ff'], ['#ff9ad8', '#7ad8ff']);
      if (best) { const L = [...st(48), ...put(cryst(90, ICE, 11), 0, 1, -6), ...ring(12, 40, (x, z, a, i) => put(i % 3 ? fir() : bump(2), x, 1, z, 3))], c = place(60, 60, 2, 60), m = add(new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .8, emissive: '#3a4a90', ei: .2 }))); m.position.copy(c); halos([V(c.x, c.y + 60, c.z)], '#a8e8ff', 46, .4); } // 銀の結晶の山
    },
  },
};

// ---- しかけ ----（作り方は lands2.js と同じ。xy(t) は時刻だけで決まる）
const KR = 3.5, FT = 3.4, OR = 3.3, tri = q => Math.abs(mod(q, 1) * 2 - 1) * 2 - 1, LANE = [-1, 1, 0, 1, -1, 0]; // たこ・銀の玉の大きさ、滝の流れが変わる間隔と、あく場所の順番
export function gimmicks8(R, def, mover) {
  const tr = R.track, L = tr.L, mx = def.mir ? -1 : 1, near = r => { r.boost(.8, 1.32); R.fx.ring(r.p, r.f.t, 0xffe04a, 2, 9, .4); R.on('dodge', r); };
  (def.kites || []).forEach(([s, x0, y0, ax, ay, ph], n) => { // 大だこ：風にゆられて8の字に動く。すれすれをぬけると加速
    const f = tr.at(s * L, {}), w = f.w, h = f.h, g = new THREE.Group(), c = KC[n % 5], b = new THREE.Mesh(R['kt' + n % 5] ||= merge(kiteL(...c).map(([g, c, m]) => [g, c, M(0, 0, 0, 1.12).multiply(m || new THREE.Matrix4())])), R.ktM ||= toon({ vc: true, rim: .5, side: THREE.DoubleSide })), ln = new THREE.Mesh(R.ktL ||= new THREE.CylinderGeometry(.09, .09, 1, 5).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' })); g.add(b); const lw = new THREE.Group(); lw.add(ln); g.add(lw);
    const o = mover({ type: 'kite', s: s * L, r: KR, x: 0, y: 0, xy: t => { const q = t * 1.25 + ph * TAU; return [x0 * w + Math.sin(q) * ax * w, y0 * h + Math.sin(q * 2) * ay * h]; } }, g), an = tr.pos(o.s, 0, -h - 26, V()), d = V();
    o.step = t => { tr.pos(o.s, o.x, o.y, g.position); b.rotation.z = -.35 * Math.cos(t * 1.25 + ph * TAU) * Math.sign(ax || 1); b.rotation.x = .15 * Math.sin(t * 2.3 + ph * 9); g.updateMatrixWorld(); d.copy(an); g.worldToLocal(d); ln.scale.y = d.length(); lw.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); };
    o.hit = (r, q) => { if (!q.cross || r.done) return; const e = Math.hypot(r.x - o.x, r.y - o.y); if (e < KR + .7 + q.big) { if (!r.safe && r.hit(null, { t: .65, v: .6 })) { r.kx += (Math.sign(r.x - o.x) || 1) * 14; R.sound('bump', r.s); R.shake(r.s, .4); R.fx.burst(r.p, { n: 20, color: [0xffffff, 0xf0384a, 0xffc81e], speed: 18, size: 1.8, life: .6 }); R.on('kite', r); } } else if (e < 7.6 && r.spin <= 0) near(r); };
  });
  (def.falls || []).forEach(([s, ph]) => { // 水のカーテン：3本の滝のうち、水の止まっている所をくぐると加速
    const f = tr.at(s * L, {}), w = f.w + 1.6, h = f.h, W = w * 2 / 3, H = h * 2 + 20, g = new THREE.Group(), at = t => LANE[mod(Math.floor(t / FT + ph * 6), 6)] * mx, K = [-1, 0, 1].map(i => { const uK = { value: 1 }, uW = { value: 0 }, m = new THREE.Mesh(R.flG ||= new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, uK, uW }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uT,uK,uW; float h(float x){ return fract(sin(x*91.7)*437.5); } void main(){ float c=floor(v.x*15.), k=fract(v.y*1.5+uT*(1.5+h(c)*.6)+h(c+3.)); float l=smoothstep(0.,.3,k)*(1.-smoothstep(.45,.95,k)); float e=smoothstep(0.,.05,v.x)*(1.-smoothstep(.95,1.,v.x)); float d=step(1.-uK*1.04,v.y)*step(.02,uK); float thin=uW*step(.8,h(c+9.))*l*.8; float a=max(d*(.62+.36*l),thin)*e; gl_FragColor=vec4(mix(vec3(.10,.58,.80),vec3(.96,1.,1.),l*.8+.15),a);' + OUT + '}' })); m.scale.set(W, H, 1); m.position.set(i * W, 5, 0); m.renderOrder = 5; g.add(m); return { i, uK, uW, k: 1 }; });
    const fr = R['flF' + W] ||= merge([box(w * 2 + 8, 5, 7, STONE, 0, h + 17, -1), box(w * 2 + 9, 1.6, 8, '#5ac86a', 0, h + 20, -1), ...[-1, 1].flatMap(q => put(cliff(3.4, h * 2 + 30, 8), q * (w + 4.4), 0, -1)), ...[-2, -1, 0, 1, 2].flatMap(i => put(tree(i % 2 ? PETAL : '#3aa85a'), i * w * .42, h + 20.4, -2, 1.4))]); g.add(new THREE.Mesh(fr, R.flM ||= toon({ vc: true, rim: .4 })));
    const gm = new THREE.MeshBasicMaterial({ color: 0x12d88a, fog: false }), ar = new THREE.Mesh(R['flA' + W] ||= merge([box(W - 1, .7, .7, '#fff', 0, h + .4, .6), box(W - 1, .7, .7, '#fff', 0, -h - .4, .6), ...[-1, 1].map(q => box(.7, h * 2 + 1.4, .7, '#fff', q * (W / 2 - .4), 0, .6))]), gm); g.add(ar);
    const o = mover({ type: 'fall', s: s * L, r: W / 2, x: 0, y: 0, xy: t => [at(t) * W, 0] }, g); let lt = 0;
    o.step = t => { const now = at(t), nx = at(t + .9), dt = clamp(t - lt, 0, .1); lt = t; for (const q of K) { const open = q.i === now; q.k = open ? Math.max(0, q.k - dt * 3.4) : Math.min(1, q.k + dt * 3.4); q.uK.value = q.k; q.uW.value = open && nx !== now ? 1 : 0; } ar.position.x = o.x; gm.color.set(nx !== now ? 0xffc81e : 0x12d88a); };
    o.hit = (r, c) => { if (!c.cross || r.done || Math.abs(r.x) > w + 1) return; if (Math.abs(r.x - at(R.t) * W) < W / 2 + .5) { r.boost(1, 1.35); R.fx.ring(r.p, r.f.t, 0x8af0ff, 3, 11, .45); R.fx.burst(r.p, { n: 14, color: [0xffffff, 0x8af0ff], speed: 16, size: 1.5, life: .5 }); R.on('splash', r); } else if (!(r.safe && r.inv <= 0)) { r.slow = 1.1; r.slowK = r.impactSpeed(.64); r.dr = 0; r.ky -= 12; R.sound('splat', r.s); R.fx.burst(r.p, { n: 22, color: [0xffffff, 0x5ad8f0], speed: 18, size: 1.8, life: .6 }); R.on('soak', r); } };
  });
  (def.orbs || []).forEach(([s, amp, spd, ph], n) => { // 銀の玉：2つの玉が、左右の台にはじかれて行き来する
    const f = tr.at(s * L, {}), w = f.w, h = f.h, A = amp * w, fr = new THREE.Group(); fr.add(new THREE.Mesh(R['obF' + w] ||= merge([-1, 1].flatMap(q => [...rotZ(put(bump(4.2, q > 0 ? NEO : VIO), 0, 0, 0), q * Math.PI / 2).map(([g, c, m]) => [g, c, M(q * (w + 4.4), -h * .1, 0).multiply(m)]), cyl(.8, 1, h * 2 + 16, SIL2, q * (w + 6.4), -4, -1, 10)])), R.obM ||= toon({ vc: true, rim: .9, emissive: '#4a5aa0', ei: .22 }))); mover({ type: 'deco', s: s * L, r: 1, x: 0, y: 0, xy: () => [0, 0], hit: () => { } }, fr);
    [-1, 1].forEach((j, i) => { const g = new THREE.Group(), b = new THREE.Mesh(R.obG ||= merge(orbL(OR)), R.obM), gl = new THREE.Mesh(R.obH ||= new THREE.TorusGeometry(OR + .8, .16, 6, 30), new THREE.MeshBasicMaterial({ color: '#ff5aa8', fog: false })); g.add(b, gl);
      const o = mover({ type: 'orb', s: s * L, r: OR, x: 0, y: 0, xy: t => { const q = t * spd * .25 + ph + i * .25; return [tri(q) * A * mx, (i ? .42 : -.42) * h + Math.abs(Math.sin(q * TAU * 2)) * h * .34 * (i ? -1 : 1)]; } }, g);
      o.step = t => { tr.pos(o.s, o.x, o.y, g.position); b.rotation.z = -o.x / OR; b.rotation.y = t; void j; };
      o.hit = (r, q) => { if (!q.cross || r.done) return; const e = Math.hypot(r.x - o.x, r.y - o.y); if (e < OR + .9 + q.big) { if (!r.safe && r.hit(null, { t: .7, v: .58 })) { r.kx += (Math.sign(r.x - o.x) || 1) * 20; R.sound('clank', r.s); R.shake(r.s, .55); R.fx.burst(r.p, { n: 22, color: [0xffffff, 0xff5aa8, 0x7ad8ff], speed: 22, size: 1.9, life: .6 }); R.on('orb', r); } } else if (e < 7.4 && r.spin <= 0) near(r); }; });
  });
}
