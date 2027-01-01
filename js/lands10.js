// 泡界のシャボン工房・磁界の大じしゃく実験場・電界のネオン都市（第3界「ひらめきの杯」）の景色と、その3コースだけのしかけ
import * as THREE from '../lib/three.module.min.js?v=1.15.1';
import { toon } from './model.js?v=1.15.1';
import { FXU, mod, clamp, smooth } from './track.js?v=1.15.1';
import { merge, M } from './scenery.js?v=1.15.1';
import { put, cyl, cone, box, ball, tree } from './decor.js?v=1.15.1';
import { ring } from './lands3.js?v=1.15.1';
import { cylZ, torX, face } from './lands6.js?v=1.15.1';
import { flyer } from './lands9.js?v=1.15.1';
import { seg } from './quality.js?v=1.15.1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, OUT = '\n#include <colorspace_fragment>\n', WHT = '#ffffff', GO = 0x12d88a, WARN = 0xffc81e;
const torZ = (r, t, c, x = 0, y = 0, z = 0, n = 26, arc = TAU) => [new THREE.TorusGeometry(r, t, 7, seg(n), arc), c, M(x, y, z)];
const rotZ = (list, a) => { const m = new THREE.Matrix4().makeRotationZ(a); return list.map(([g, c, q]) => [g, c, q ? m.clone().multiply(q) : m.clone()]); };

// ---- 泡界の部品 ----
const AQ = '#58d0f0', AQ2 = '#b8f0ff', PK = '#ff9ad0', PK2 = '#ffd4ec', LV = '#b89af8', YL = '#ffd83a', OR = '#ff8a2a', MT = '#7ae8c8', INK = '#2a2a48';
// 虹色に光るシャボン玉の膜（たくさん並べる時にも使える）
const film = (a = 1) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...FXU, uA: { value: a }, uH: { value: 0 } }, vertexShader: 'varying vec3 n,v; varying float h; void main(){ mat4 im=mat4(1.);\n#ifdef USE_INSTANCING\nim=instanceMatrix;\n#endif\nvec4 w=modelViewMatrix*im*vec4(position,1.); n=normalize(mat3(modelViewMatrix)*mat3(im)*normal); v=normalize(-w.xyz); h=position.y+im[3].x*.1; gl_Position=projectionMatrix*w; }', fragmentShader: 'varying vec3 n,v; varying float h; uniform float uT,uA,uH; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); float q=f*5.+n.y*1.6+sin(n.x*3.+uT*.8)*.5+h*.1; vec3 c=.62+.38*cos(6.2831*(q*.5+vec3(0.,.33,.67))); c=mix(c,vec3(1.,.5,.1),uH); float s=smoothstep(.93,.97,dot(normalize(n),normalize(vec3(-.45,.6,.65))))+.6*smoothstep(.975,.99,dot(normalize(n),normalize(vec3(.5,-.5,.7)))); gl_FragColor=vec4(mix(c,vec3(1.),s+pow(f,4.)*.5),(.24+.72*pow(f,1.6)+s)*uA);' + OUT + '}' });
const duck = (c = YL) => [ball(1.5, c, 0, 0, 0, 1.05, .82, 1.3), ball(1, c, 0, 1.45, .75), [new THREE.ConeGeometry(.8, 1.5, 8).rotateX(-2.2), c, M(0, .6, -1.8)], ball(.5, OR, 0, 1.3, 1.75, 1.15, .4, 1), ...[-1, 1].flatMap(q => [ball(.17, INK, q * .5, 1.75, 1.5), ball(.06, WHT, q * .47, 1.83, 1.64), ball(.75, '#ffc41e', q * 1.35, .15, -.2, .35, .65, 1.15), ball(.16, PK, q * .74, 1.4, 1.42)])];
const tub = () => [cyl(6, 4.8, 4, WHT, 0, 2.6, 0, 26), torX(6, .5, PK2, 0, 4.6, 0), cyl(5.7, 5.7, .2, AQ2, 0, 4.5, 0, 26), ...ring(4, 4, (x, z) => [ball(.8, YL, x, .5, z)]), ...ring(9, 3.8, (x, z, a, i) => [ball(1.1 + i % 3 * .35, WHT, x, 5, z)]), cyl(.4, .4, 4, '#c8d4e8', 5.6, 6, 0, 10), box(2.6, .7, .8, '#c8d4e8', 4.5, 7.8, 0), ...put(duck(), 0, 5.5, .6, .8)];
const pump = (c, s = 1) => [cyl(2 * s, 2.2 * s, 5.4 * s, c, 0, 2.7 * s, 0, 20), cyl(1.1 * s, 2 * s, 1 * s, c, 0, 5.9 * s, 0, 20), cyl(.9 * s, .9 * s, 1 * s, WHT, 0, 6.7 * s, 0, 14), cyl(.3 * s, .3 * s, 1.3 * s, WHT, 0, 7.6 * s, 0, 8), box(2.6 * s, .7 * s, 1 * s, WHT, .8 * s, 8.4 * s, 0), cylZ(1.1 * s, 1.1 * s, .3 * s, WHT, 0, 2.9 * s, 2.05 * s, 18), ball(.5 * s, c, 0, 2.9 * s, 2.2 * s)];
const soap = (c, s = 1) => [box(5 * s, 1.8 * s, 3.2 * s, c, 0, .9 * s, 0), box(4.2 * s, .5 * s, 2.5 * s, WHT, 0, 1.75 * s, 0), ...ring(6, 2.4 * s, (x, z, a, i) => [ball((.5 + i % 3 * .25) * s, WHT, x, 2 * s, z * .7)])];
const sponge = c => [box(4.4, 2, 3, c, 0, 1, 0), box(4.4, .6, 3, MT, 0, 2.3, 0), ...[[-1.3, .4], [.6, 1.1], [1.5, .3], [-.3, -.5]].map(([x, y]) => cylZ(.32, .32, .1, '#e0a030', x, 1 + y * .5, 1.5, 8))];
const foam = (r, n, c = WHT) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, d = r * Math.sqrt((i + .5) / n); return ball(r * (.2 + i * 7 % 5 * .035), i % 5 ? c : AQ2, Math.cos(a) * d, r * .1, Math.sin(a) * d); });
const wand = c => [cyl(.28, .34, 8, c, 0, 4, 0, 8), torZ(2.2, .35, c, 0, 10, 0, 26), ...[0, 1, 2, 3, 4, 5].map(i => torZ(.35, .16, WHT, Math.cos(i * TAU / 6) * 2.2, 10 + Math.sin(i * TAU / 6) * 2.2, .2, 10))];

// ---- 磁界の部品 ----
const MR = '#f03a3a', MB = '#2a6af0', IRON = '#8a96ac', IRON2 = '#5a667e', CU = '#f09a4a', CRM = '#fff4e0', BRS = '#ffc85a', TEAL = '#1ab0a8';
// 馬蹄形の磁石。口は上（+y）を向く
const horse = (s = 1, a = MR, b = MB) => [[new THREE.TorusGeometry(2.6 * s, 1.05 * s, 8, seg(20), Math.PI / 2), a, M(0, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI))], [new THREE.TorusGeometry(2.6 * s, 1.05 * s, 8, seg(20), Math.PI / 2), b, new THREE.Matrix4().makeRotationZ(-Math.PI / 2)], ...[-1, 1].flatMap(q => [cyl(1.05 * s, 1.05 * s, 2.6 * s, q < 0 ? a : b, q * 2.6 * s, 1.3 * s, 0, 14), cyl(1.1 * s, 1.1 * s, 1.3 * s, '#eef2fa', q * 2.6 * s, 3.2 * s, 0, 14)])];
const bar2 = (l = 6, w = 1.6) => [box(l / 2, w, w, MR, -l / 4, 0, 0), box(l / 2, w, w, MB, l / 4, 0, 0), ...[-1, 1].map(q => box(.3, w * 1.04, w * 1.04, WHT, q * l * .46, 0, 0))];
const coil = (n, r = 1.6, c = CU) => [cyl(r * .62, r * .62, n * .8 + 1.6, IRON, 0, (n * .8 + 1.6) / 2, 0, 14), ...Array.from({ length: n }, (_, i) => torX(r, .36, c, 0, .9 + i * .8, 0, 18)), ball(r * .7, BRS, 0, n * .8 + 2, 0)];
const bulb = (s = 1, c = '#fff0a0') => [[new THREE.SphereGeometry(2 * s, seg(16), 12), c, M(0, 5.4 * s, 0)], cyl(1 * s, 1.5 * s, 1.2 * s, c, 0, 3.6 * s, 0, 14), ...[0, 1, 2].map(i => torX(.95 * s, .2 * s, IRON, 0, (2.9 - i * .5) * s, 0, 14)), cyl(.5 * s, .9 * s, .9 * s, IRON2, 0, 1.4 * s, 0, 12), cyl(1.5 * s, 1.8 * s, 1 * s, '#c87a4a', 0, .5 * s, 0, 14)];
const compass = (s = 1) => [cyl(3.6 * s, 3.8 * s, 1 * s, BRS, 0, .5 * s, 0, 26), cyl(3.1 * s, 3.1 * s, .2 * s, CRM, 0, 1.1 * s, 0, 26), [new THREE.ConeGeometry(.7 * s, 2.7 * s, 4).rotateX(Math.PI / 2), MR, M(0, 1.4 * s, 1.35 * s, 1, .4, 1)], [new THREE.ConeGeometry(.7 * s, 2.7 * s, 4).rotateX(-Math.PI / 2), MB, M(0, 1.4 * s, -1.35 * s, 1, .4, 1)], ball(.4 * s, BRS, 0, 1.6 * s, 0)];
const atom = (c, k = 1) => [ball(.9 * k, c, 0, 0, 0), ...[0, 1, 2].flatMap(i => { const m = new THREE.Matrix4().makeRotationZ(i * Math.PI / 3); return [[new THREE.TorusGeometry(2.8 * k, .12 * k, 5, seg(28)).scale(1, .38, 1), WHT, m], [new THREE.SphereGeometry(.34 * k, 8, 6), [YL, AQ, PK][i], m.clone().multiply(M(2.8 * k, 0, 0))]]; })];
const spring = (h, c = TEAL) => Array.from({ length: 7 }, (_, i) => torX(1.3, .26, i % 2 ? c : WHT, 0, h * (i + .5) / 7, 0, 16));
const nut = (r, c = IRON) => [[new THREE.TorusGeometry(r, r * .42, 4, 6), c, M(0, 0, 0)], torZ(r * .72, r * .14, IRON2, 0, 0, r * .22, 16)];
const iron = (r = 2.6) => [[new THREE.SphereGeometry(r, seg(20), 14), (x, y) => Math.abs(y) < r * .16 ? '#ffc81e' : IRON, M(0, 0, 0)], ...ring(8, r * .94, (x, z, a, i) => [ball(r * .15, IRON2, x, r * .42, z, .8), ball(r * .15, IRON2, x, -r * .42, z, .8)]), cyl(r * .3, r * .3, r * .5, IRON2, 0, r, 0, 10), torZ(r * .34, r * .1, BRS, 0, r * 1.45, 0, 14)];

// ---- 電界の部品 ----
const MG = '#ff3aa8', CY = '#3af0ff', LM = '#a8ff4a', VI = '#8a4aff', DK = '#1e1448', DK2 = '#2c1e66', NE = [MG, CY, LM, YL, VI];
const bld = (w, h, d, c, k = 5) => [box(w, h, d, DK, 0, h / 2, 0), ...Array.from({ length: k }, (_, i) => box(w + .24, .42, d + .24, i % 2 ? c : DK2, 0, h * (i + .8) / k, 0)), ...[-1, 1].flatMap(q => [box(.34, h * .96, .34, c, q * w * .5, h / 2, d * .5), box(.34, h * .96, .34, c, q * w * .5, h / 2, -d * .5)]), box(w * .6, h * .1, d * .6, DK2, 0, h * 1.05, 0), cyl(.12, .16, h * .22, c, 0, h * 1.2, 0, 5), ball(.45, WHT, 0, h * 1.32, 0)];
const sign = (c, c2) => [box(6, 3.4, .5, DK, 0, 0, 0), ...[-1, 1].flatMap(q => [box(6.3, .28, .6, c, 0, q * 1.7, 0), box(.28, 3.6, .6, c, q * 3.05, 0, 0)]), [new THREE.ConeGeometry(.9, 1.5, 3).rotateZ(-Math.PI / 2), c2, M(-1.6, 0, .4, 1, 1, .3)], box(1.9, .4, .3, WHT, 1.1, .5, .35), box(1.3, .4, .3, c2, .8, -.5, .35)];
const cube = (s, c) => { const L = [box(s * .7, s * .7, s * .7, DK2, 0, 0, 0)]; for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(box(s, .14 * s, .14 * s, c, 0, a * s * .45, b * s * .45), box(.14 * s, s, .14 * s, c, a * s * .45, 0, b * s * .45), box(.14 * s, .14 * s, s, c, a * s * .45, b * s * .45, 0)); return L; };
const ntree = (c, h = 7) => [cyl(.3, .4, h * .4, DK2, 0, h * .2, 0, 6), ...[0, 1, 2].map(i => [new THREE.ConeGeometry(h * (.34 - i * .07), h * .32, 4), i % 2 ? WHT : c, M(0, h * (.45 + i * .2), 0)])];
const car = c => [box(2.2, .8, 4.6, c, 0, 0, 0), box(1.7, .7, 2.2, DK, 0, .7, -.2), ...[-1, 1].flatMap(q => [box(.5, .3, .2, WHT, q * .75, 0, 2.35), box(.5, .3, .2, MG, q * .75, 0, -2.35)]), box(1.6, .14, 4, CY, 0, -.5, 0)];
const drone = () => [ball(1.3, '#e8ecff', 0, 0, 0, 1.1, .7, 1.1), cylZ(.62, .62, .5, DK, 0, 0, 1.2, 16), ball(.4, MG, 0, 0, 1.45), ...[-1, 1].flatMap(q => [-1, 1].flatMap(p => [[new THREE.BoxGeometry(3, .26, .4), DK2, new THREE.Matrix4().makeRotationY(q * p * -.7).setPosition(q * 1.3, .2, p * 1.1)], torX(.95, .16, p > 0 ? CY : MG, q * 2.3, .5, p * 2, 16)]))];

// ---- 景色 ----（項目の意味は lands.js と同じ）
export const LANDS10 = {
  awa: {
    rock: ['#e8f4ff', PK2], bar: [PK, '#a02a70'], cloudN: 110, glow: 0,
    sky: 'vec3 c=vec3(0.); float m=0.; for(int i=0;i<3;i++){ float k=float(i); float a=atan(n.x,n.z); vec2 q=vec2(a*(2.2+k*1.3),y*(4.+k*2.2)); vec2 g=floor(q); vec2 h=fract(sin(vec2(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3)))+k)*43758.5); vec2 f=fract(q)-.5-(h-.5)*.35; float r=.14+.2*h.x; float d=length(f); float e=smoothstep(r,r-.02,d)*(.16+.84*smoothstep(r*.55,r,d))*step(.35,h.y); vec3 w=.75+.25*cos(6.28*(d/r*.8+h.x+vec3(0.,.33,.67))); c=mix(c,w,e); m=max(m,e*(.5-k*.1)); } m*=smoothstep(.02,.16,y)*(1.-smoothstep(.7,.95,y)); o=vec4(c*m,m);',
    tuft: (x, z, s, a, i) => i % 3 ? [ball(.55 * s, i % 2 ? WHT : AQ2, x, 1.5, z), ball(.35 * s, WHT, x + .5 * s, 1.35, z)] : put(duck(), x, 1.7, z, .3 * s, a),
    mark: () => merge([ball(1.7, AQ2), torZ(1.9, .3, PK), ...put(duck(), 0, -.5, 1.4, .7)]),
    kinds({ tuft }) {
      const st = (r, c = PK2) => [cyl(r * 1.02, r, 1.8, WHT, 0, 0, 0, 22), cyl(r, r * .97, 1, c, 0, -1.3, 0, 22), [new THREE.ConeGeometry(r * .94, r * 1.3, 14).rotateX(Math.PI), (x, y) => Math.sin(y * 1.3) > 0 ? AQ2 : '#d8ecff', M(0, -1.8 - r * .65, 0)], ...ring(12, r * .98, (x, z, a, i) => [ball(1 + i % 3 * .4, WHT, x, -.2, z)])], out = [];
      out.push(merge([...st(10), ...put(tub(), 0, .8, 0, 1.1), ...tuft(8, 12)]));
      out.push(merge([...st(9, AQ), ...put(pump(PK, 1.1), -3.4, .8, 0), ...put(pump(MT, .9), 3, .8, -1.6), ...put(soap(LV), 1.8, .8, 4, .9, .4), ...tuft(8, 12)]));
      out.push(merge([...st(9, LV), ...put(sponge(YL), -3, .8, 1, 1.4, .3), ...put(soap(PK, 1.2), 3.4, .8, -2, 1, -.5), ...put(wand(AQ), 0, .8, -3), ...tuft(8, 12)]));
      out.push(merge(put(duck(), 0, 0, 0, 3.4)));
      return out;
    },
    base({ scene, tr }) {
      const L = [...[-1, 1].flatMap(s => [cyl(1.5, 1.7, 54, WHT, s * 27, -4, 0, 14), ...[-20, -10, 0, 10].map(y => cyl(1.75, 1.75, 2.6, y % 20 ? PK : AQ, s * 27, y, 0, 14)), ...foam(5, 9).map(([g, c, m]) => [g, c, M(s * 27, 22, 0).multiply(m)]), ...put(duck(), s * 27, 27, 0, 1.9)]), cyl(1.1, 1.1, 54, '#d8e4f4', 0, 22, 0, 12).map((v, i) => i === 2 ? M(0, 22, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)) : v), ...[-2, -1, 0, 1, 2].flatMap(i => [cone(2.6, 2.4, i % 2 ? PK : AQ, i * 8.6, 20.2, 0, 16), cyl(2.7, 2.7, .5, WHT, i * 8.6, 18.9, 0, 16)])], g = merge(L), m = toon({ vc: true, rim: .7 }), bub = new THREE.SphereGeometry(1, seg(24), 16), bm = film(); for (const s of [4, 440, 1170, 1540, 2660, 3170]) { const f = tr.at(s), e = face(new THREE.Mesh(g, m), f); scene.add(e); [-14, -5, 6, 15].forEach((x, i) => { const b = new THREE.Mesh(bub, bm); b.position.set(x, 27 + i % 2 * 3, 0); b.scale.setScalar(2.6 + i % 3 * .9); e.add(b); }); }
    },
    decor(X) {
      const { best, n2, mat, soft, spread, drift, falls, garland, motes, add, place, isle, tuft, rainbow } = X, base = r => [...isle(r, 1.2, WHT, ['#cfe6fa', '#e8d4f4'], PK2, 13), ...foam(r * 1.02, 16).map(([g, c, m]) => [g, c, M(0, -.8, 0).multiply(m)])], bub = new THREE.SphereGeometry(2.4, seg(20), 14);
      { const L = [...base(16), ...put(tub(), 0, 1, 0, 1.9), ...ring(8, 13, (x, z, a, i) => put(i % 2 ? pump([PK, MT, LV, AQ][i >> 1], .8) : soap([AQ, PK, YL, LV][i >> 1]), x, 1, z, 1, a))]; if (best) L.push(...tuft(14, 30)); const S = spread(merge(L), mat, n2(7, 12), 54, 290, -40, 22, 20, .9, 1.7); falls(S, 9, 1, 11, 5, 36, AQ, '#ffffff'); }
      { const L = [...base(11), ...put(wand(PK), -4, 1, 0, 1.3), ...put(wand(MT), 4, 1, 1, 1.1, .4), ...put(duck(), 0, 2.4, 3, 1.7), ...put(sponge(YL), 0, 1, -4, 1.4)]; spread(merge(L), mat, n2(7, 12), 46, 260, -34, 26, 15, .9, 1.7); }
      drift(bub, film(), n2(40, 90), 24, 180, -12, 50, 4, .5, 2.4, 6, .1); drift(bub, film(.8), n2(10, 20), 40, 220, -10, 50, 10, 3, 5.5, 6, .1); drift(merge(duck()), soft, n2(14, 28), 28, 160, -10, 36, 5, .9, 1.8, 4, .4); drift(merge(soap(LV)), soft, n2(8, 15), 30, 170, -10, 40, 5, .7, 1.4, 3, .3);
      garland(n2(16, 26), 62, [PK, AQ, WHT, YL, LV], new THREE.SphereGeometry(.85, 10, 8), toon({ color: '#ffffff', rim: 1 }), 3); motes(n2(300, 640), ['#ffffff', '#b8f0ff', '#ffc8e8'], .4, [.6, 2.4, .5], 2.6); rainbow(2.4);
      if (best) { const L = [...base(50), ...put(tub(), 0, 1, 0, 6), ...ring(14, 42, (x, z, a, i) => put(i % 2 ? pump([PK, MT, LV, AQ, YL, OR, PK][i >> 1], 2) : soap([AQ, PK, YL, LV, MT, OR, AQ][i >> 1], 2), x, 1, z, 1, a))], c = place(60, 40, 1.9, 62), m = add(new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .6 }))); m.position.copy(c); } // 大きなおふろ
    },
  },
  ji: {
    rock: [IRON2, IRON], bar: [MR, '#7a1010'], cloudN: 60, glow: 0,
    sky: 'float a=atan(n.x,n.z); float q=0.; for(int i=0;i<3;i++){ float k=float(i); float x=mod(a-k*2.0944+3.1416,6.2832)-3.1416; vec2 p=vec2(x*1.1,y-.04); float r2=dot(p,p); float f=r2/max(.02,abs(p.y)*1.4); float l=smoothstep(.10,.0,abs(fract(f*3.2)-.5)); q=max(q,l*smoothstep(1.5,.3,f)*smoothstep(.01,.06,y)); } vec3 c=mix(vec3(1.,.95,.75),vec3(1.,.45,.35),smoothstep(.35,.03,y)); o=vec4(c*q*.42,q*.34);',
    tuft: (x, z, s, a, i) => i % 3 ? [[new THREE.ConeGeometry(.3, 1.5 * s, 4), i % 2 ? '#7ac86a' : '#b0e078', M(x, 1.8, z, 1, 1, 1, a)]] : put(nut(.6 * s, [IRON, BRS, CU][i % 9 / 3 | 0]), x, 1.7, z, 1, a),
    mark: () => merge(horse(.52)),
    kinds({ tuft }) {
      const st = (r, c = '#8ad07a') => [cyl(r * 1.02, r, 1.8, c, 0, 0, 0, 20), cyl(r, r * .96, .9, BRS, 0, -1.2, 0, 20), [new THREE.ConeGeometry(r * .95, r * 1.4, 10).rotateX(Math.PI), (x, y, z) => Math.sin(Math.atan2(z, x) * 5) > 0 ? IRON : IRON2, M(0, -1.6 - r * .7, 0)], ...ring(8, r * .98, (x, z) => [ball(.5, IRON2, x, -1.2, z)])], out = [];
      out.push(merge([...st(10), ...put(horse(1.8), 0, 6, 0), box(6, 1.6, 4, IRON2, 0, 1.4, 0), ...ring(5, 7.8, (x, z, a, i) => put(coil(4, .9), x, .9, z)), ...tuft(8, 10)]));
      out.push(merge([...st(9), ...put(coil(10, 2.1), -3, .9, 0), ...put(coil(7, 1.6, BRS), 3, .9, 2), ...put(bulb(1.1), 2.6, .9, -3.4), ...tuft(8, 10)]));
      out.push(merge([...st(9), ...put(compass(1.5), 0, .9, 0), ...ring(4, 7.4, (x, z, a, i) => put(i % 2 ? bulb(.7) : tree('#5ab86a', i), x, .9, z)), ...tuft(8, 10)]));
      out.push(merge(put(nut(4), 0, 0, 0)));
      return out;
    },
    base({ scene, tr }) {
      const L = [...[-1, 1].flatMap(s => [cyl(1.4, 1.4, 52, IRON, s * 27, -5, 0, 14), ...Array.from({ length: 11 }, (_, i) => torX(2, .5, i % 2 ? CU : '#ffb870', s * 27, -14 + i * 1.5, 0, 18)), ...Array.from({ length: 6 }, (_, i) => torX(2, .5, i % 2 ? CU : '#ffb870', s * 27, 10 + i * 1.5, 0, 18))]), ...rotZ(horse(1), Math.PI).map(([g, c, m]) => [g, c, M(0, 28, 0, 5.6, 2.6, 2.6).multiply(m)]), box(58, 2.4, 3, CRM, 0, 22, 0), ...[-3, -2, -1, 0, 1, 2, 3].map(i => cylZ(1.3, 1.3, 1.2, i % 2 ? MR : MB, i * 7.4, 22, 1.4, 16)), ...[-1, 1].flatMap(s => put(atom(s > 0 ? MB : MR, 1.3), s * 27, 27, 0))], g = merge(L), m = toon({ vc: true, rim: .6 }); for (const s of [4, 480, 1200, 1690, 2120, 2800, 3260, 3660, 4060, tr.goal]) scene.add(face(new THREE.Mesh(g, m), tr.at(s)));
    },
    decor(X) {
      const { best, n2, mat, soft, spread, drift, garland, flock, motes, halos, add, place, isle, tuft } = X, base = r => [...isle(r, 1.3, '#8ad07a', [IRON, IRON2], BRS, 12)];
      { const L = [...base(17), ...put(horse(2.7), 0, 9.6, -2), box(10, 2.4, 6, IRON2, 0, 2, -2), ...ring(9, 13, (x, z, a, i) => put(i % 3 === 0 ? bulb(1) : i % 3 === 1 ? coil(6, 1.3) : tree('#5ab86a', i % 4), x, 1.1, z, 1.1))]; if (best) L.push(...tuft(15, 26)); const S = spread(merge(L), mat, n2(7, 12), 54, 290, -40, 22, 20, .9, 1.7); halos(S.map(m => V(0, 20, -2).applyMatrix4(m)), '#fff0c0', 18, .3); }
      { const L = [...base(11), ...put(compass(1.6), 0, 1, 0), ...ring(5, 8, (x, z, a, i) => put(i % 2 ? spring(6) : coil(5, 1.1, BRS), x, 1, z)), ...put(atom(TEAL, 1.6), 0, 10, 0)]; spread(merge(L), mat, n2(7, 12), 46, 260, -34, 26, 15, .9, 1.7); }
      drift(merge(bar2()), soft, n2(14, 26), 28, 170, -8, 42, 5, .6, 1.5, 4, .5); drift(merge(nut(1.6)), soft, n2(14, 28), 26, 160, -14, 40, 4, .6, 1.6, 3, .6); drift(merge(nut(1.2, BRS)), soft, n2(10, 20), 26, 160, -14, 40, 4, .6, 1.6, 3, -.6); drift(merge(atom(MR)), soft, n2(8, 15), 30, 170, -4, 44, 5, .8, 1.7, 4, .4); drift(merge(atom(MB)), soft, n2(8, 15), 30, 170, -4, 44, 5, .8, 1.7, 4, -.4); drift(merge(horse(.7)), soft, n2(10, 20), 28, 160, -8, 40, 4, .8, 1.5, 4, .3);
      garland(n2(18, 28), 62, [MR, WHT, MB, BRS], new THREE.BoxGeometry(1.4, .9, .6), toon({ color: '#ffffff', rim: .5 }), 3); flock(n2(2, 4), 8, '#ffffff', 1); motes(n2(220, 480), ['#ffffff', '#ffd0a0', '#8ab4ff', '#ff8a7a'], .32, [1.6, .6, 1.2], 2.4);
      if (best) { const L = [...base(50), ...put(horse(9), 0, 32, 0), box(36, 8, 20, IRON2, 0, 5, 0), ...ring(14, 42, (x, z, a, i) => put(i % 2 ? bulb(2.4) : coil(12, 2.4), x, 1, z))], c = place(60, 50, 2.2, 62), m = add(new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .5 }))); m.position.copy(c); } // 山のような大じしゃく
    },
  },
  den: {
    rock: [DK, DK2], bar: [MG, '#7a0a50'], cloudN: 20, glow: '#5a1a7a', stars: true,
    sky: 'float a=atan(n.x,n.z); vec3 c=vec3(0.); float m=0.; for(int i=0;i<3;i++){ float k=float(2-i); float w=26.+k*16.; float x=a*w/6.2832*6.; float b=floor(x); float h=fract(sin(b*91.7+k*17.)*43758.5); float t=(.03+h*h*.17)*(1.+k*.35); float e=step(y,t)*step(-.3,y); vec3 s=mix(vec3(.10,.05,.24),vec3(.30,.10,.46),k*.5); vec2 q=vec2(fract(x)*5.,y*(150.-k*30.)); float l=step(.62,fract(sin(dot(floor(q)+b,vec2(12.9,78.2)))*43758.5))*step(.25,fract(q.x))*step(.35,fract(q.y)); vec3 nc=h>.66?vec3(.25,.95,1.):h>.33?vec3(1.,.25,.68):vec3(1.,.85,.35); s+=nc*l*(.75-k*.2); s+=nc*smoothstep(.006,.0,abs(y-t))*.9; c=mix(c,s,e); m=max(m,e); } float g=smoothstep(.30,.0,y)*step(0.,y)*(1.-m); float r=smoothstep(.985,1.,abs(sin(a*9.+1.)))*smoothstep(.55,.1,y)*(1.-m); float z=g*g*.42+r*.22; o=vec4(c*m+vec3(1.,.22,.62)*z,max(m,z*.8));',
    tuft: (x, z, s, a, i) => i % 3 ? [box(.35, 1.2 * s, .35, NE[i % 5], x, 1.6, z, a)] : put(cube(1 * s, NE[i % 5]), x, 1.8, z, 1, a),
    mark: () => merge(cube(2.6, CY)),
    kinds({ tuft }) {
      const st = (r, c) => [cyl(r * 1.02, r, 1.6, DK2, 0, 0, 0, 6), cyl(r * 1.05, r * 1.05, .36, c, 0, .6, 0, 6), cyl(r * .99, r * .5, r * .6, DK, 0, -.9 - r * .3, 0, 6), cyl(r * .52, r * .52, .4, c, 0, -1.1 - r * .6, 0, 6), cone(r * .5, r * .9, DK2, 0, 0, 0, 6).map((v, i) => i === 2 ? M(0, -1.3 - r * 1.05, 0, 1, -1, 1) : v)], out = [];
      out.push(merge([...st(10, CY), ...put(bld(5, 22, 5, MG, 9), -2, .8, -1), ...put(bld(4, 14, 4, CY, 6), 4, .8, 2), ...put(bld(3.4, 9, 3.4, LM, 4), -3, .8, 5), ...tuft(8, 10)]));
      out.push(merge([...st(9, MG), ...put(bld(4.4, 16, 4.4, YL, 7), 2, .8, -2), ...put(sign(MG, CY), -3, 6, 3, 1.1, .3), cyl(.3, .3, 6, DK2, -3, 3, 3, 6), ...ring(5, 7, (x, z, a, i) => put(ntree(NE[i], 5), x, .8, z)), ...tuft(8, 10)]));
      out.push(merge([...st(9, LM), ...ring(7, 6, (x, z, a, i) => put(ntree(NE[i % 5], 6 + i % 3 * 2), x, .8, z)), ...put(cube(5, VI), 0, 6, 0, 1, .6), ...tuft(8, 10)]));
      out.push(merge(put(cube(7, CY), 0, 0, 0, 1, .5)));
      return out;
    },
    base({ scene, tr }) {
      const L = [...[-1, 1].flatMap(s => [box(3, 54, 3, DK, s * 27, -4, 0), ...[-1, 1].map(q => box(.4, 54, .4, q > 0 ? CY : MG, s * 27 + q * 1.6, -4, 1.6)), ...[-20, -12, -4, 4, 12].map((y, i) => box(3.3, .6, 3.3, NE[i], s * 27, y, 0)), ...put(cube(5, s > 0 ? MG : CY), s * 27, 27, 0, 1, .6)]), box(56, 7, 1.4, DK, 0, 23, 0), ...[-1, 1].map(q => box(57, .5, 1.9, q > 0 ? MG : CY, 0, 23 + q * 3.6, 0)), ...[-3, -2, -1, 0, 1, 2, 3].map(i => [new THREE.ConeGeometry(1.9, 3, 3), NE[(i + 5) % 5], M(i * 7, 22.6, .9, 1, 1, .3)])], g = merge(L), m = toon({ vc: true, rim: .8, emissive: '#6a2a9a', ei: .25 }); for (const s of [4, 400, 800, 1560, 2050, 2510, 3220, 3650, 4130, 4880, tr.goal]) scene.add(face(new THREE.Mesh(g, m), tr.at(s)));
    },
    decor(X) {
      const { best, n2, spread, drift, garland, motes, halos, add, place, tuft } = X, lit = toon({ vc: true, rim: .9, emissive: '#5a2a9a', ei: .28 }), st = (r, c) => [cyl(r * 1.03, r, 2, DK2, 0, 0, 0, 6), cyl(r * 1.06, r * 1.06, .5, c, 0, .8, 0, 6), cyl(r, r * .4, r * .7, DK, 0, -1 - r * .35, 0, 6), cyl(r * .42, r * .42, .5, c, 0, -1.2 - r * .7, 0, 6)];
      { const L = [...st(17, CY), ...put(bld(8, 36, 8, MG, 13), 0, 1, 0), ...ring(6, 11, (x, z, a, i) => put(bld(4.4, 12 + i * 5 % 4 * 5, 4.4, NE[i % 5], 6), x, 1, z, 1, a))]; if (best) L.push(...tuft(15, 24)); const S = spread(merge(L), lit, n2(8, 14), 54, 290, -46, 14, 20, .9, 1.8); halos(S.map(m => V(0, 49, 0).applyMatrix4(m)), '#ff6ac0', 18, .6); }
      { const L = [...st(11, MG), ...put(sign(CY, MG), 0, 9, 0, 1.9), cyl(.4, .4, 9, DK2, 0, 4, -.4, 6), ...ring(7, 8, (x, z, a, i) => put(ntree(NE[i % 5], 7), x, 1, z))]; spread(merge(L), lit, n2(7, 13), 46, 250, -34, 24, 15, .9, 1.7); }
      [MG, CY, YL].forEach((c, i) => drift(merge(car(c)), lit, n2(10, 20), 28, 170, -8, 40, 5, .8, 1.5, 4, .2 - i * .2)); drift(merge(cube(2.4, CY)), lit, n2(12, 24), 26, 160, -12, 44, 4, .6, 1.8, 4, .5); drift(merge(cube(2.4, MG)), lit, n2(12, 24), 26, 160, -12, 44, 4, .6, 1.8, 4, -.5); drift(merge(sign(LM, YL)), lit, n2(8, 16), 32, 170, 0, 40, 6, .9, 1.7, 3, .1);
      { const p = garland(n2(20, 32), 62, [CY, MG, LM, YL], new THREE.BoxGeometry(1.2, 1.2, 1.2), toon({ color: '#ffffff', rim: .5, emissive: '#8a4aff', ei: .4 }), 2.4); halos(p, '#a070ff', 4, .5); }
      motes(n2(260, 600), ['#3af0ff', '#ff3aa8', '#ffffff', '#a8ff4a'], .26, [.3, 3.4, .3], 1.4);
      if (best) { const L = [...st(50, MG), ...put(bld(20, 90, 20, CY, 22), 0, 1, 0), ...ring(13, 34, (x, z, a, i) => put(bld(10, 30 + i * 7 % 5 * 9, 10, NE[i % 5], 10), x, 1, z, 1, a))], c = place(60, 30, 2.1, 62), m = add(new THREE.Mesh(merge(L), toon({ vc: true, rim: .9, emissive: '#5a2a9a', ei: .3 }))); m.position.copy(c); halos([V(c.x, c.y + 120, c.z)], '#3af0ff', 90, .4); } // 中央タワー
    },
  },
};

// ---- しかけ ----（作り方は lands2.js と同じ。xy(t) は時刻だけで決まる）
const BP = 4.6, BOOM = 3.6, MP = 4.4, ZONE = 75; // シャボンの周期とはじける時刻、磁石の周期、磁石の力がとどく手前の長さ
const LW = 1.15; // レーザーの太さ
export function gimmicks10(R, def, mover) {
  const tr = R.track, L = tr.L, fx = R.fx, fly = flyer(R, mover);
  const model = (g, key, list, opt) => { const b = new THREE.Mesh(R[key + 'G'] ||= merge(list()), R[key + 'M'] ||= toon({ vc: true, rim: .6, ...opt })); g.add(b); return b; };
  fly(def.ahirus, 'ahiru', 3, 1.25, g => model(g, 'ahi', () => put(duck(), 0, -.6, 0, 1.75)), (b, q, t, n, ax) => { b.rotation.y = -Math.sign(ax || 1) * Math.sin(q) * .9; b.rotation.z = Math.sin(t * 3 + n) * .16; }, { k: 2, hit: { t: .5, v: .66 }, snd: 'boing', col: [0xffffff, 0xffd83a, 0x58d0f0] });
  fly(def.tetsus, 'tetsu', 2.9, 1.45, g => model(g, 'tet', () => iron(2.7)), (b, q, t) => { b.rotation.z = Math.sin(q) * .5; b.rotation.y = t * .8; }, { k: 1, hit: { t: .65, v: .58 }, snd: 'clank', col: [0xffffff, 0xffc81e, 0x8a96ac] });
  fly(def.drones, 'drone', 2.7, 1.8, g => model(g, 'dro', () => put(drone(), 0, 0, 0, 1.25), { emissive: '#8a4aff', ei: .25 }), (b, q, t) => { b.rotation.z = Math.sin(q) * .45; b.position.y = Math.sin(t * 9) * .15; }, { k: 2, hit: { t: .6, v: .6 }, snd: 'zap', col: [0xffffff, 0x3af0ff, 0xff3aa8] });

  (def.awas || []).forEach(([s, x0, y0, ph]) => { // 大シャボン：ふくらんでいる間に飛びこむと加速し、少しの間まもられる。はじけた時に近くにいると押し流される
    const f = tr.at(s * L, {}), X = x0 * f.w, Y = y0 * f.h, g = new THREE.Group(), m = film(1.1), b = new THREE.Mesh(R.awG ||= new THREE.SphereGeometry(1, 32, 22), m), rg = new THREE.Mesh(R.awR ||= new THREE.TorusGeometry(1, .045, 8, 48), new THREE.MeshBasicMaterial({ color: GO, fog: false })); b.renderOrder = 5; g.add(b, rg);
    const q = t => mod(t + ph * BP, BP), rad = u => 2.4 + 5.2 * smooth(0, 2.2, u), o = mover({ type: 'awa', s: s * L, r: 5, x: X, y: Y, xy: t => { const u = q(t); return u < BOOM - .15 ? [X, Y] : [X - (Math.sign(X) || 1) * f.w * .75, Y]; } }, g); let lu = 0, hitT = -9; o.pop = () => { hitT = R.t; };
    o.step = t => { const u = q(t), r = rad(u), w = Math.max(0, 1 - (t - hitT) * 1.6), hot = u > BOOM - .8; tr.pos(o.s, X, Y + Math.sin(t * 1.4 + ph * 9) * .5, g.position); b.visible = rg.visible = u < BOOM; const j = Math.sin(t * (hot ? 26 : 5)) * (hot ? .035 : .025) + Math.sin(t * 30) * .12 * w; b.scale.set(r * (1 + j), r * (1 - j), r); rg.scale.set(r * (1 + j), r * (1 - j), 4); rg.material.color.set(hot ? 0xff8a1e : GO); m.uniforms.uH.value = hot ? .5 + .5 * Math.sin(t * 20) : 0; if (lu < BOOM && u >= BOOM) { R.sound('pop', o.s); fx.ring(g.position.clone(), f.t.clone(), 0xb8f0ff, 5, 22, .5); fx.burst(g.position, { n: 30, color: [0xffffff, 0x58d0f0, 0xff9ad0], speed: 26, size: 1.9, life: .7 }); } lu = u; };
    o.hit = (r, c) => { if (!c.cross || r.done) return; const u = q(R.t), d = Math.hypot(r.x - X, r.y - Y); if (u < BOOM) { if (d < rad(u) + .6) { r.boost(1, 1.36); r.shield = Math.max(r.shield, 2.2); o.pop(); fx.ring(r.p, r.f.t, 0xb8f0ff, 3, 12, .45); fx.burst(r.p, { n: 16, color: [0xffffff, 0xff9ad0, 0x58d0f0], speed: 14, size: 1.5, life: .6 }); R.on('awa', r); } } else if (u < BOOM + .45 && d < 10.5 && !(r.safe && r.inv <= 0)) { if (r.shield > 0) return; r.slow = Math.max(r.slow, .7); r.slowK = r.impactSpeed(.72); r.kx += (Math.sign(r.x - X) || 1) * 20; r.ky += Math.sign(r.y - Y) * 8; R.sound('pop', r.s); R.shake(r.s, .3); R.on('awapop', r); } };
  });
  (def.jishakus || []).forEach(([s, side, ph]) => { // 大じしゃく：赤い時は引きよせ、青い時は押しもどす。流れに乗った先の輪をくぐると加速
    const f = tr.at(s * L, {}), w = f.w, h = f.h, g = new THREE.Group(), mag = new THREE.Group(); mag.position.set(side * (w + 13), 0, 0); mag.rotation.z = side * Math.PI / 2; g.add(mag);
    const mt = R.jiT ||= toon({ vc: true, rim: .8 }), G = R.jiG ||= [merge(horse(2.3, '#f02a3a', '#ff5a4a')), merge(horse(2.3, '#1a5af0', '#3a8aff'))], body = new THREE.Mesh(G[0], mt); mag.add(body);
    const u1 = { value: 1 }, uC = { value: new THREE.Color() }, fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, u1, uC, uW: { value: new THREE.Vector2(w, h) } }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform vec2 uW; uniform vec3 uC; uniform float uT,u1; void main(){ vec2 e=abs(p)/uW; if(pow(e.x,4.)+pow(e.y,4.)>1.) discard; float y=fract(p.y/5.)-.5; float k=fract((p.x*u1+abs(y)*4.)/7.-uT*1.9); float l=smoothstep(.0,.08,k)*(1.-smoothstep(.2,.3,k))*smoothstep(.5,.3,abs(y)); gl_FragColor=vec4(mix(uC,vec3(1.),smoothstep(.16,.02,k)*l*.5),l*.62+.05);' + OUT + '}' });
    [-42, 0].forEach(z => { const e = new THREE.Mesh(R['jiP' + Math.round(w)] ||= new THREE.PlaneGeometry(w * 2, h * 2), fm); const a = tr.at(s * L + z, {}); e.renderOrder = 4; face(e, a); R.scene.add(e); });
    const rg = new THREE.Mesh(R.jiR ||= new THREE.TorusGeometry(4.5, .46, 8, 36), new THREE.MeshBasicMaterial({ color: GO, fog: false })); g.add(rg);
    const q = t => mod(t + ph * MP, MP), pull = t => q(t) < MP / 2, px = t => (pull(t) ? .5 : -.5) * side * w, o = mover({ type: 'jishaku', s: s * L, r: 4.5, x: 0, y: 0, xy: t => [px(t), 0] }, g); let lt = 0, lp = null;
    o.step = t => { const dt = clamp(t - lt, 0, .1), p = pull(t), soon = pull(t + .6) !== p, d = p ? side : -side; lt = t; body.geometry = G[p ? 0 : 1]; uC.value.set(p ? 0xe8102a : 0x1450f0); u1.value = d; body.scale.setScalar(1 + Math.sin(t * 9) * .03); rg.position.x += (px(t) - rg.position.x) * (1 - Math.exp(-12 * dt)); rg.material.color.set(soon ? WARN : GO); if (lp !== null && lp !== p) R.sound('clank', o.s); lp = p;
      for (const r of R.racers || []) { if (r.remote || r.done || r.out || r.br || r.safe && r.inv <= 0) continue; const z = tr.gap(o.s, r.s); if (z > -4 && z < ZONE) r.kx += d * 46 * dt; } };
    o.hit = (r, c) => { if (!c.cross || r.done) return; const p = pull(R.t), X = px(R.t); if (Math.hypot(r.x - X, r.y) < 5 + c.big) { r.boost(1, 1.36); fx.ring(r.p, r.f.t, p ? 0xff7a6a : 0x6aa8ff, 3, 11, .45); R.on('jishaku', r); } else if (p && r.x * side > w * .84 && !(r.safe && r.inv <= 0)) { r.slow = Math.max(r.slow, .8); r.slowK = r.impactSpeed(.68); R.sound('clank', r.s); fx.burst(r.p, { n: 18, color: [0xffffff, 0xff5a4a], speed: 16, size: 1.6, life: .5 }); R.on('pitari', r); } };
  });
  (def.lasers || []).forEach(([s, kind, ph], n) => { // 十字レーザー：kind 0 は十字が上下左右に動き、1 は回る。光にふれるとしびれ、すき間の輪をくぐると加速
    const f = tr.at(s * L, {}), w = f.w, h = f.h, g = new THREE.Group(), col = new THREE.Color([0xff2a6a, 0xff4a1e][kind]), len = kind ? 46 : 0;
    const mat = R['lzM' + kind] ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...FXU, c: { value: col } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float uT; void main(){ float d=abs(v.y-.5)*2.; float k=exp(-d*d*7.), q=exp(-d*d*60.); float p=.85+.15*sin(v.x*90.-uT*40.); gl_FragColor=vec4(c*k*p*1.5+vec3(1.)*q,k*p+q);' + OUT + '}' });
    const beam = (l, a) => { const e = new THREE.Group(); for (const r of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(l, LW * 3.4), mat); p.rotation.x = r; p.renderOrder = 6; e.add(p); } e.rotation.z = a; g.add(e); return e; }, bx = beam(kind ? len : w * 2 + 8, 0), by = beam(kind ? len : h * 2 + 8, Math.PI / 2);
    const em = R.lzE ||= merge([box(2.4, 2.4, 3, DK2, 0, 0, 0), torZ(1.3, .3, MG, 0, 0, 1.5, 16), ball(.9, WHT, 0, 0, 0)]), ma = R.lzT ||= toon({ vc: true, rim: .8, emissive: '#ff3aa8', ei: .3 }), E = [0, 1, 2, 3].map(() => { const e = new THREE.Mesh(em, ma); g.add(e); return e; }), hub = kind && new THREE.Mesh(R.lzH ||= merge(cube(2.6, MG)), ma); if (hub) g.add(hub);
    const rs = Array.from({ length: kind ? 4 : 1 }, () => { const e = new THREE.Mesh(R.lzR ||= new THREE.TorusGeometry(4, .36, 8, 32), new THREE.MeshBasicMaterial({ color: GO, fog: false })); g.add(e); return e; });
    const cx = t => Math.sin(t * .95 + ph * TAU) * w * .5, cy = t => Math.sin(t * 1.35 + ph * 9) * h * .5, ang = t => (t * .8 + ph * TAU) * (n % 2 ? 1 : -1), P = t => { if (!kind) { const x = cx(t), y = cy(t); return [[x > 0 ? (x - w) / 2 : (x + w) / 2, y > 0 ? (y - h) / 2 : (y + h) / 2]]; } const a = ang(t); return [0, 1, 2, 3].map(i => { const b = a + Math.PI / 4 + i * Math.PI / 2; return [Math.cos(b) * w * .56, Math.sin(b) * h * .56]; }); };
    const o = mover({ type: 'laser', s: s * L, r: 4, x: 0, y: 0, xy: (t, r) => { const A = P(t); return r ? A.reduce((m, p) => Math.hypot(p[0] - r.x, p[1] - r.y) < Math.hypot(m[0] - r.x, m[1] - r.y) ? p : m) : A[0]; } }, g);
    o.step = t => { const A = P(t), a = ang(t); rs.forEach((e, i) => { e.position.set(A[i][0], A[i][1], 0); if (!kind) e.material.color.set(cx(t) * cx(t + .6) < 0 || cy(t) * cy(t + .6) < 0 ? WARN : GO); }); if (kind) { bx.rotation.z = a; by.rotation.z = a + Math.PI / 2; hub.rotation.set(t, t * 1.3, 0); E.forEach((e, i) => { const b = a + i * Math.PI / 2; e.position.set(Math.cos(b) * 23, Math.sin(b) * 23, 0); }); } else { const x = cx(t), y = cy(t); bx.position.y = y; by.position.x = x; E[0].position.set(-w - 4, y, 0); E[1].position.set(w + 4, y, 0); E[2].position.set(x, -h - 4, 0); E[3].position.set(x, h + 4, 0); } };
    o.hit = (r, c) => { if (!c.cross || r.done) return; const t = R.t, a = ang(t), d = kind ? Math.min(Math.abs(r.x * Math.sin(a) - r.y * Math.cos(a)), Math.abs(r.x * Math.cos(a) + r.y * Math.sin(a))) : Math.min(Math.abs(r.x - cx(t)), Math.abs(r.y - cy(t))); if (d < LW + .1 + c.big) { if (!r.safe && r.hit(null, { t: .7, v: .55 })) { R.sound('zap', r.s); R.shake(r.s, .55); fx.burst(r.p, { n: 24, color: [0xffffff, 0xff2a6a, 0x3af0ff], speed: 24, size: 1.7, life: .6 }); R.on('biri', r); } } else if (P(t).some(([x, y]) => Math.hypot(r.x - x, r.y - y) < 4.5 + c.big)) { r.boost(1.05, 1.37); fx.ring(r.p, r.f.t, 0x3af0ff, 3, 11, .45); R.on('laser', r); } };
  });
}
