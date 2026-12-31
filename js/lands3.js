// 月見の里・星刻の大時計・天光の聖宮（ほしの杯）の景色と、その3コースだけのしかけ
import * as THREE from '../lib/three.module.min.js?v=1.11.0';
import { toon } from './model.js?v=1.11.0';
import { FXU, mod, lerp } from './track.js?v=1.11.0';
import { matAdd } from './fx.js?v=1.11.0';
import { merge, M, rock } from './scenery.js?v=1.11.0';
import { put, cyl, cone, box, ball, tree, gear } from './decor.js?v=1.11.0';
import { Q, seg } from './quality.js?v=1.11.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, OUT = '\n#include <colorspace_fragment>\n';
export const ring = (n, r, f, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return f(Math.cos(a) * r, Math.sin(a) * r, a, i); }).flat();
export const blob = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => [new THREE.IcosahedronGeometry(r, (Q.res > 2 ? 2 : 1) - (r < 1)), c, M(x, y, z, sx, sy, sz)];
export const disk = (r, w, c, x = 0, y = 0, z = 0, n = 24) => [new THREE.CylinderGeometry(r, r, w, seg(n)).rotateX(Math.PI / 2), c, M(x, y, z)];

// ---- 部品 ----
const PINK = '#ff9ab8', MILK = '#fffaf0', LEAF = '#a2d272', DANGO = [PINK, MILK, LEAF];
const skewer = (r = 1.9) => [cyl(r * .11, r * .11, r * 7.4, '#c98a4a', 0, 0, 0, 6), ...DANGO.map((c, i) => ball(r, c, 0, (1 - i) * r * 1.72 + r * .5, 0))];
const susuki = (s = 1, i = 0) => [cyl(.05 * s, .08 * s, 3.2 * s, '#c9a050', 0, 1.6 * s, 0, 4), [new THREE.ConeGeometry(.36 * s, 1.9 * s, 5), i % 3 ? '#fff0c8' : '#ffd98a', M(.28 * s, 3.8 * s, 0, 1, 1, 1, i, .32)]];
const field = (r, n, R) => Array.from({ length: n }, (_, i) => { const a = R() * TAU, d = Math.sqrt(R()) * r; return put(susuki(.7 + R() * .6, i), Math.cos(a) * d, 1.1, Math.sin(a) * d, 1, R() * 6); }).flat();
const usu = () => [cyl(2.3, 1.7, 3, '#a8703a', 0, 1.5, 0, 16), cyl(2.35, 2.35, .4, '#7a4a26', 0, 2.3, 0, 16), ball(1.8, MILK, 0, 3, 0, 1, .45), [new THREE.CylinderGeometry(.24, .24, 6.4, 7).rotateZ(1.05), '#c98a4a', M(3, 5.2, 0)], [new THREE.CylinderGeometry(.85, .85, 3, 10), '#a8703a', M(.6, 5.8, 0, 1, 1, 1, 0, 0)]];
const rabbit = () => [ball(1.5, '#ffffff', 0, 1.3, 0, 1, .95, 1.2), ball(1.05, '#ffffff', 0, 2.9, .9), ...[-1, 1].flatMap(s => [[new THREE.SphereGeometry(.34, 7, 7), '#ffffff', M(s * .42, 4.5, .7, 1, 3, .7)], [new THREE.SphereGeometry(.18, 6, 6), PINK, M(s * .42, 4.5, .92, 1, 3.6, .5)], ball(.16, '#d8304a', s * .42, 3.05, 1.82)]), ball(.45, '#ffffff', 0, 1.3, -1.8)];
const offering = () => [box(3, 2.6, 3, '#e0b070', 0, 1.3, 0), disk(.7, 3.1, '#8a5a30', 0, 1.3, 0), box(5, .5, 5, '#f0c88a', 0, 2.8, 0), ...[-1, 1].flatMap(s => [box(.24, .7, 5, '#e0b070', s * 2.4, 3.3, 0), box(5, .7, .24, '#e0b070', 0, 3.3, s * 2.4)]), ...[0, 1, 2].flatMap(k => { const n = 3 - k, L = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) L.push(ball(.78, MILK, (i - (n - 1) / 2) * 1.44, 3.75 + k * 1.16, (j - (n - 1) / 2) * 1.44)); return L; })];
const teahouse = () => [box(5, 2.8, 4, '#f0dcb8', 0, 1.4, 0), ...[-2.4, 0, 2.4].map(x => box(.3, 2.9, .3, '#7a4a26', x, 1.45, 2.05)), box(1.9, 2, .1, '#ffe6a0', -1.2, 1.3, 2.05), box(1.9, 2, .1, '#ffe6a0', 1.2, 1.3, 2.05), [new THREE.ConeGeometry(4.6, 3, 4), '#c9954a', M(0, 4.2, 0, 1, 1, .82, Math.PI / 4)], box(3.4, .5, .6, '#8a5a30', 0, 5.6, 0), box(6, .3, 1.6, '#c8504a', 0, .8, 3.4)];
const MAPLE = ['#ff6a3a', '#ffb03a', '#e8482e', '#ffd04a'];

const GOLD = '#ffd34d', NAVY = '#1c3a78';
const clock = (r, w = r * .14, hm = 1.1) => [disk(r, w, '#fdfcff', 0, 0, 0, 36), [new THREE.TorusGeometry(r, r * .09, seg(8), seg(40)), GOLD], ...ring(12, r * .82, (x, y, a, i) => [[new THREE.BoxGeometry(i % 3 ? r * .035 : r * .06, i % 3 ? r * .11 : r * .18, w * 1.3).rotateZ(a - Math.PI / 2), i % 3 ? '#5a86c8' : NAVY, M(x, y, 0)]]), ...[[hm, r * .5, .07], [hm * 12 % TAU, r * .74, .045]].map(([a, l, t]) => [new THREE.BoxGeometry(r * t, l, w * 1.5).translate(0, l * .42, 0).rotateZ(-a), NAVY]), disk(r * .08, w * 1.8, '#ff8a3a')];
const glass = () => [cyl(1.8, 1.8, .4, GOLD, 0, .2, 0), cyl(1.8, 1.8, .4, GOLD, 0, 6.2, 0), [new THREE.ConeGeometry(1.5, 2.9, 12), '#bfeaff', M(0, 1.8, 0)], [new THREE.ConeGeometry(1.5, 2.9, 12), '#bfeaff', M(0, 4.6, 0, 1, -1, 1)], [new THREE.ConeGeometry(1, 1.3, 10), '#ffb83a', M(0, 1.1, 0)], ...ring(3, 1.6, (x, z) => [cyl(.12, .12, 6, GOLD, x, 3.2, z, 5)])];
const shard = (h, c = '#8fe8ff', t = .2, a = 0) => [new THREE.OctahedronGeometry(h * .5), c, M(0, h * .42, 0, .3, 1, .3, a, t)];
const belfry = (h = 14, i = 0) => [cyl(2.5, 3.1, h, '#eef4ff', 0, h / 2, 0, 12), cyl(3.3, 3.3, .7, GOLD, 0, h, 0, 14), box(5, 5, 5, '#dce8ff', 0, h + 2.8, 0), cone(4.2, 5, ['#2f6fd0', '#3a9ad8'][i % 2], 0, h + 7.8, 0, 4), ...[0, 1].flatMap(k => put(clock(1.9, .3, 1 + i), 0, h + 2.8, k ? -2.6 : 2.6)), cyl(.1, .1, 2, GOLD, 0, h + 11, 0, 5)];

const MARB = '#fff8ee', IVORY = '#ecdcd8';
const pillar = (h, r = .7) => [cyl(r * 1.45, r * 1.6, r * .7, IVORY, 0, r * .35, 0, 12), cyl(r * .86, r, h, MARB, 0, h / 2 + r * .5, 0, 10), cyl(r * 1.5, r * .9, r * .8, GOLD, 0, h + r * .7, 0, 12), box(r * 3.1, r * .5, r * 3.1, MARB, 0, h + r * 1.3, 0)];
const puff = (r, n = 9, R = 1) => ring(n, r, (x, z, a, i) => [blob(r * (.36 + .1 * Math.sin(i * 2.7)), i % 3 ? '#e4e6fa' : '#d0d2f2', x * R, Math.sin(i * 1.9) * r * .05, z * R, 1.2, .62, 1.2)]);
const wing = (s, k = 1) => { const L = []; for (let i = 0; i < 7; i++) { const l = (5.4 - i * .55) * k; L.push([new THREE.SphereGeometry(1, 8, 6).scale(.55 * k, l * .5, .22 * k).translate(0, l * .5, 0).rotateZ(-s * (.35 + i * .24)), i % 2 ? '#fff3e0' : '#ffffff', M(s * i * .12 * k, i * .16 * k, -i * .05 * k)]); } return L; };
const bell = r => [[new THREE.SphereGeometry(r, seg(16), 8, 0, TAU, 0, Math.PI / 2), GOLD, M(0, 0, 0, 1, 1.15, 1)], cyl(r, r * 1.32, r * .7, GOLD, 0, -r * .34, 0, 18), cyl(r * 1.38, r * 1.38, r * .14, '#d8a03a', 0, -r * .7, 0, 18), ball(r * .26, '#b87a2a', 0, -r * .84, 0), [new THREE.TorusGeometry(r * .26, r * .08, 5, 12), '#d8a03a', M(0, r * 1.36, 0)]];
const temple = (w = 6) => [box(w * 2.3, .7, w * 1.8, IVORY, 0, .35, 0), box(w * 2.1, .6, w * 1.6, MARB, 0, 1, 0), ...[-1.5, -.75, 0, .75, 1.5].flatMap(k => [-1, 1].flatMap(s => put(pillar(w * .9, w * .075), k * w * .62, 1.2, s * w * .66))), box(w * .9, w, w * .8, '#ffe8c8', 0, 1.2 + w * .5, 0), box(w * 2.2, w * .16, w * 1.7, MARB, 0, w * 1.24 + 1, 0), [new THREE.CylinderGeometry(w * 1.2, w * 1.2, w * 1.7, 3).rotateX(Math.PI / 2), GOLD, M(0, w * 1.42 + 1, 0, 1, .42, 1)]];
const saint = () => [cyl(2, 2.4, 1.4, IVORY, 0, .7, 0, 12), [new THREE.ConeGeometry(1.5, 5, 12), MARB, M(0, 3.6, 0)], cyl(.5, .6, 1.6, MARB, 0, 5.4, 0, 9), ball(.68, '#ffe8dc', 0, 6.7, 0), ball(.74, '#ffd98a', 0, 6.85, -.2), [new THREE.TorusGeometry(.8, .1, 5, 18).rotateX(Math.PI / 2), GOLD, M(0, 7.9, 0)], ...put(wing(1, .8), .4, 4.8, -.5), ...put(wing(-1, .8), -.4, 4.8, -.5)];

// ---- 景色 ----（項目の意味は lands.js と同じ）
export const LANDS3 = {
  moon: {
    rock: ['#a87a4a', '#ffd070'], bar: ['#ff9ab8', '#b0405a'], cloudN: 100, glow: 0, keep: [200, 60, 74],
    sky: 'if(y>0.){ vec2 q=n.xz/(y+.2); float w=fbm(vec3(q*vec2(.8,2.8),5.2)); w=smoothstep(.46,.82,w)*smoothstep(.02,.24,y)*.7; o=vec4(mix(vec3(.8,.4,.3),vec3(1.,.82,.56),w)*w,w); }',
    tuft: (x, z, s, a, i) => put(susuki(s * .7, i), x, 1.1, z, 1, a),
    mark: () => merge(skewer(.72)),
    kinds({ R, tuft }) {
      const out = [], bot = r => [[rock(r, r * 1.4, R, seg(10)), (x, y) => y > r * .45 ? '#a87a4a' : Math.sin(y + x * .6) > .7 ? '#c99a5a' : '#8a5f42', M(0, -r * .7, 0)], cyl(r * 1.06, r * .97, 1.5, '#d8a83a', 0, .2, 0, 22), cyl(r * .8, r * 1.03, .7, '#f0c85a', 0, 1.1, 0, 22)];
      { const r = 10, L = [...bot(r), ...field(r * .85, 26, R), ...put(offering(), 0, 1.2, 0, 1.15)]; out.push(merge([...L, ...tuft(r, 24)])); }
      { const r = 10.5, L = [...bot(r), ...put(teahouse(), -1, 1.2, -1, 1.25)]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + .5; L.push(...put(tree(MAPLE[i % 4]), Math.cos(a) * 7.4, 1.2, Math.sin(a) * 7.4, 1.1 + R() * .6)); } out.push(merge([...L, ...tuft(r, 24)])); }
      { const r = 9, L = [...bot(r), ...put(usu(), 0, 1.2, 0, 1.2), ...put(rabbit(), 5, 1.2, 1, .95, -1.6), ...put(rabbit(), -4.6, 1.2, 2, .8, 1.8), ...field(r * .85, 12, R)]; out.push(merge([...L, ...tuft(r, 20)])); }
      out.push(merge([...put(skewer(3.1), 0, 0, 0), ...put(skewer(2.4).slice(1), 7.5, -4, 1, 1, 1)]));
      return out;
    },
    base({ scene, th }) {
      { const d = V(...th.sunDir).normalize(), m = new THREE.Mesh(merge([[new THREE.SphereGeometry(250, 40, 28), (x, y, z) => { const k = Math.sin(x * .025 + 1) + Math.sin(y * .03 + z * .02) + Math.sin((x - y) * .02 + 2); return k > 1.35 ? '#ffe49a' : k < -1.6 ? '#fffdf0' : '#fff3c0'; }]]), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.position.copy(d.multiplyScalar(1600)); m.renderOrder = -9; scene.add(m); } // 大きな満月
      { // 道のまん中にそびえる、山のようなお供えだんご
        const L = [[rock(96, 120, () => .5, seg(18)), (x, y) => y > 20 ? '#a87a4a' : '#8a5f42', M(0, -62, 0)], cyl(97, 92, 5, '#d8a83a', 0, 0, 0, 30), cyl(84, 96, 4, '#f0c85a', 0, 4, 0, 30), ...put(offering(), 0, 4, 0, 17)]; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 58 + (i * 37 % 32); L.push(...put(i % 3 ? susuki(4.4, i) : tree(MAPLE[i % 4]), Math.cos(a) * r, 5, Math.sin(a) * r, i % 3 ? 1 : 3.6, a)); }
        for (let i = 0; i < 4; i++) L.push(...put(rabbit(), Math.cos(i * 1.57 + .8) * 60, 5, Math.sin(i * 1.57 + .8) * 60, 4.4, -i * 1.57 + .8)); const m = new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .4 })); m.position.set(200, 6, 60); scene.add(m); }
    },
    decor(X) {
      const { R, best, n2, mat, soft, spread, falls, drift, garland, flock, motes, halos, add, place, isle, tuft } = X, base = r => isle(r, 1.5, '#f0c85a', ['#a87a4a', '#8a5f42'], '#d8a83a', 11);
      { // 茶屋の村
        const L = [...base(15), ...ring(5, 9, (x, z, a, i) => put(teahouse(), x, 1.3, z, 1, -a + Math.PI / 2)), ...put(offering(), 0, 1.3, 0, 1.1), ...ring(7, 13, (x, z, a, i) => put(tree(MAPLE[i % 4], i % 3 === 0), x, 1.2, z, 1), .3)]; if (best) L.push(...tuft(15, 60)); spread(merge(L), mat, n2(5, 10), 44, 280, -34, 24, 17, .9, 1.7); }
      { // すすきの丘と小川
        const L = [...base(12), ...field(10, n2(30, 60), R), ...put(rabbit(), 2, 1.2, -2, 1.1, .4), cyl(3.4, 3.4, .3, '#8fd8e8', 0, 1.5, 6, 18), box(3.4, .3, 5, '#8fd8e8', 0, 1.46, 9.6)]; const S = spread(merge(L), mat, n2(6, 12), 36, 240, -30, 28, 14, .8, 1.8); falls(S, 0, 1.5, 12.2, 3.6, 32, '#a8e4ee', '#ffffff'); }
      drift(merge(skewer(1.5)), soft, n2(16, 34), 24, 180, -14, 40, 6, .7, 1.7, 2.6, .5); drift(merge(rabbit()), soft, n2(8, 18), 22, 150, -10, 36, 4, .7, 1.4, 3.4, .3); // 宙をはねる月うさぎ
      { const L = drift(merge([ball(1.6, (x, y) => Math.abs(y) > 1.35 ? '#7a4a26' : '#fff0c0', 0, 0, 0), cyl(.5, .5, .3, '#7a4a26', 0, 1.7, 0, 8)]), toon({ vc: true, emissive: '#ffb04a', ei: .5 }), n2(30, 70), 22, 150, -12, 38, 3, .7, 1.4, 2.4, .1); halos(L.map(q => q[0]), '#ffc86a', 9, .3); }
      garland(n2(16, 26), 62, [PINK, MILK, LEAF], new THREE.SphereGeometry(.72, 9, 7), toon({ color: '#ffffff', rim: .3 }), 3);
      flock(n2(6, 11), n2(7, 10), '#6a3a2a', 1.1); motes(n2(180, 480), ['#ff6a3a', '#ffb03a', '#ffe08a', '#e8482e'], .36, [4, -2.6, 2.4], 2.4, true);
      if (best) { // 月の宮
        const W = '#fff3dc', L = [...isle(46, 1.35, '#f0c85a', ['#a87a4a', '#8a5f42'], '#d8a83a', 22), ...tuft(44, 140)]; for (let i = 0; i < 4; i++) { const k = 1 - i * .2, y = 2 + i * 11; L.push(box(30 * k, 8, 24 * k, W, 0, y + 4, 0), ...[-1, 1].flatMap(s => [-1, -.34, .34, 1].map(q => box(1.3, 8, 1.3, '#c8504a', q * 15 * k, y + 4, s * 12.4 * k))), box(20 * k, 4, 24.6 * k, '#ffe6a0', 0, y + 4, 0), [new THREE.CylinderGeometry(15 * k, 27 * k, 4.6, 4), '#4a7a6a', M(0, y + 10, 0, 1, 1, .82, Math.PI / 4)]); } L.push(ball(4, '#fff3c0', 0, 50, 0), ...ring(16, 36, (x, z, a, i) => put(i % 2 ? tree(MAPLE[i % 4]) : offering(), x, 1.2, z, 2)));
        const c = place(30, 80, 2.4, 52), m = add(new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .6 }))); m.position.copy(c); m.rotation.y = .6; const P = []; ring(16, 36, (x, z, a, i) => { if (!(i % 2)) P.push(V(c.x + x, c.y + 11, c.z + z)); return []; }); halos([...P, V(c.x, c.y + 50, c.z)], '#ffd98a', 14, .3); falls([M(c.x, c.y, c.z, 1, 1, 1, 1.4), M(c.x, c.y, c.z, 1, 1, 1, 4.2)], 0, 1, 46, 9, 86, '#a8e4ee', '#ffffff'); }
    },
  },
  clock: {
    rock: ['#4a78b8', '#c8f0ff'], bar: ['#ffd34d', '#a06a10'], cloudN: 90, glow: '#1a3a5a', stars: true, keep: [466, 295, 48],
    sky: 'vec3 q=n*2.; float w=fbm(q+fbm(q*1.5)*1.2), a=atan(n.x,n.z), r=acos(clamp(y,-1.,1.)); o.rgb=smoothstep(.45,.85,w)*mix(vec3(.05,.35,.6),vec3(.3,.7,.75),w)*.5*smoothstep(-.1,.3,y); float tk=smoothstep(.985,.995,cos(a*12.))*smoothstep(.5,.52,r)*(1.-smoothstep(.62,.64,r)), rg=smoothstep(.012,.004,abs(r-.66))+smoothstep(.01,.003,abs(r-.47)); o.rgb+=vec3(1.,.86,.5)*(tk+rg)*.42;',
    tuft: (x, z, s, a, i) => i % 5 ? [[new THREE.OctahedronGeometry(.5), i % 2 ? '#8fe8ff' : '#c8f0ff', M(x, 1.6, z, s * .4, s * 1.6, s * .4, a)]] : put(gear(.7, .2, 8, GOLD), x, 1.7, z, s, a),
    mark: () => merge(gear(1.15, .36, 9, GOLD)),
    kinds({ R, tuft }) {
      const out = [], bot = r => [[rock(r, r * 1.5, R, seg(9)), (x, y) => y > r * .5 ? '#5a8ac8' : Math.sin(x + y * 1.2) > .7 ? '#8fd8f0' : '#34589a', M(0, -r * .75, 0)], cyl(r * 1.05, r * .97, 1.4, '#dcecff', 0, .2, 0, 20), cyl(r * .82, r * 1.02, .7, '#8fd0e8', 0, 1.1, 0, 20)];
      { const r = 10, L = [...bot(r), ...put(belfry(12), 0, 1.2, 0, 1.05), ...ring(6, 7.6, (x, z, a, i) => [shard(4 + i % 3 * 1.6, ['#8fe8ff', '#ffffff', '#6ac0f0'][i % 3], .16, a)].map(([g, c, m]) => [g, c, M(x, 1.1, z).multiply(m)]))]; out.push(merge([...L, ...tuft(r, 30)])); }
      { const r = 9.5, L = [...bot(r), ...put(clock(5.4, .9, 2.2), 0, 7.4, 0), cyl(.8, 1.6, 2.4, GOLD, 0, 1.9, 0, 9), ...put(gear(2.6, .6, 11, '#ffb83a'), 5.4, 3.6, 1.6, 1, .4), ...put(gear(1.9, .6, 9, '#dcecff'), -5.2, 3, 1.4, 1, -.3)]; out.push(merge([...L, ...tuft(r, 30)])); }
      { const r = 9, L = [...bot(r), ...put(glass(), 0, 1.2, 0, 1.5), ...ring(5, 6.4, (x, z, a, i) => put(i % 2 ? glass() : tree('#8fe0e8', i % 3 === 0), x, 1.2, z, i % 2 ? .5 : 1.1))]; out.push(merge([...L, ...tuft(r, 30)])); }
      out.push(merge([...gear(8, 1.8, 14, GOLD), ...put(gear(4.6, 1.6, 10, '#dcecff'), 11.4, 3.4, .4), ...put(gear(3.4, 1.4, 9, '#ff9a4a'), -9.6, -4.4, -.3)]));
      return out;
    },
    base({ scene }) { // 道が巻きつく大時計塔
      const W = ['#eef4ff', '#dce8ff', '#c4d8f8'], H = 330, L = [[new THREE.CylinderGeometry(30, 42, H, seg(16), 14), (x, y, z) => { const q = Math.floor(y / 11), b = Math.floor((Math.atan2(z, x) / TAU + 1) * 12 + (q % 2) * .5); return W[(q * 7 + b * 5 + 700) % 3]; }, M(0, 60, 0)], ...[70, 118, 160].map((y, i) => cyl(41 - i * 2, 39 - i * 2, 4, GOLD, 0, y, 0, 20)), box(66, 62, 66, '#eef4ff', 0, 204, 0), box(71, 5, 71, GOLD, 0, 174, 0), box(71, 5, 71, GOLD, 0, 235, 0), [new THREE.ConeGeometry(54, 74, 4), '#2f6fd0', M(0, 274, 0, 1, 1, 1, Math.PI / 4)], cyl(1.2, 1.2, 26, GOLD, 0, 320, 0, 6), ball(4, GOLD, 0, 334, 0)];
      for (let i = 0; i < 4; i++) L.push(...clock(26, 3, 1.05 + i).map(([g, c, m]) => [g, c, new THREE.Matrix4().makeRotationY(i * Math.PI / 2).multiply(M(0, 204, 33)).multiply(m || new THREE.Matrix4())])); for (const s of [-1, 1]) for (const t of [-1, 1]) L.push(cyl(5, 5, 74, '#dce8ff', s * 34, 206, t * 34, 10), cone(8, 20, '#3a9ad8', s * 34, 252, t * 34, 10)); for (let i = 0; i < 16; i++) { const a = i * 2.05, y = 62 + i * 6.4, r = 41 - (y - 60) * .036; L.push([new THREE.CylinderGeometry(3, 3, 1.4, 14).rotateZ(Math.PI / 2), '#fff0b0', M(Math.cos(a) * r, y, Math.sin(a) * r, 1, 1, 1, -a)], [new THREE.TorusGeometry(3.1, .5, 5, 16).rotateY(Math.PI / 2), GOLD, M(Math.cos(a) * (r + .6), y, Math.sin(a) * (r + .6), 1, 1, 1, -a)]); }
      const m = new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .5 })); m.position.set(466, 0, 295); scene.add(m);
    },
    decor(X) {
      const { R, best, n2, mat, soft, spread, drift, garland, flock, motes, halos, add, place, isle, tuft, falls, upd } = X, base = r => isle(r, 1.5, '#8fd0e8', ['#5a8ac8', '#34589a'], '#dcecff', 12);
      { // 時計塔の街
        const L = [...base(15), ...put(belfry(18, 1), 0, 1.2, 0, 1.1), ...ring(5, 9.4, (x, z, a, i) => put(belfry(7 + i % 3 * 2, i), x, 1.2, z, .7, a))]; if (best) L.push(...tuft(15, 60)); const S = spread(merge(L), mat, n2(6, 11), 46, 280, -32, 24, 17, .9, 1.6), P = []; for (const m of S) P.push(V(0, 23, 0).applyMatrix4(m)); halos(P, '#bfeaff', 14, .3); }
      { // 水晶の庭と、時の泉
        const L = [...base(12), cyl(4, 4.4, 1, '#eef4ff', 0, 1.7, 3, 18), cyl(3.5, 3.5, .2, '#7fe8ff', 0, 2.25, 3, 18), box(3.4, .3, 6, '#7fe8ff', 0, 1.5, 9)]; for (let i = 0; i < 12; i++) { const a = 3.1 + i * .29, d = 6 + i % 3 * 1.6, [g, c, m] = shard(4 + i % 4 * 2, ['#8fe8ff', '#ffffff', '#6ac0f0', '#ffe08a'][i % 4], .14, a); L.push([g, c, M(Math.cos(a) * d, 1.1, Math.sin(a) * d).multiply(m)]); } const S = spread(merge(L), toon({ vc: true, rim: .8, ramp: 'rock', emissive: '#1a4a78', ei: .5 }), n2(7, 13), 36, 240, -30, 28, 14, .8, 1.8); falls(S, 0, 1.5, 12.2, 3.6, 34, '#7fe8ff', '#ffffff'); }
      for (const [g, n] of [[gear(4, 1, 12, GOLD), 16], [gear(3, .9, 10, '#dcecff'), 14]]) { const L = drift(merge(g), soft, n2(n >> 1, n), 26, 190, -16, 42, 5, .7, 2.2, 1.6, .7); if (best) halos(L.map(q => q[0]), '#ffe08a', 7, .4); }
      drift(merge(clock(3, .5, .7)), soft, n2(10, 22), 24, 170, -14, 40, 5, .7, 1.6, 2.6, .5); drift(merge(glass()), soft, n2(8, 18), 24, 150, -12, 34, 4, .7, 1.4, 2, .3);
      { const p = garland(n2(16, 26), 62, [GOLD, '#8fe8ff', '#ffffff', '#8fe8ff'], new THREE.OctahedronGeometry(.62), new THREE.MeshBasicMaterial(), 3); halos(p, '#bfeaff', best ? 4.6 : 3, .8); }
      flock(n2(5, 9), n2(6, 9), '#eaf6ff', 1.1); motes(n2(240, 600), ['#ffe08a', '#8fe8ff', '#ffffff'], .42, [0, 1.4, 0], 1.4);
      if (best) { // 空にうかぶ、動く大時計
        const c = place(60, 130, .6, 60), g = new THREE.Group(), face = new THREE.Mesh(merge(clock(44, 5, 1).filter((_, i) => i < 14)), soft), hand = (l, w) => { const h = new THREE.Mesh(merge([[new THREE.BoxGeometry(w, l, 2).translate(0, l * .42, 0), NAVY]]), soft); h.position.z = 3.6; g.add(h); return h; }; g.add(face); const a = hand(24, 3), b = hand(36, 2); g.position.copy(c); g.lookAt(200, c.y - 20, 100); add(g); const G = [...gear(16, 4, 16, GOLD)], g1 = new THREE.Mesh(merge(G), soft), g2 = new THREE.Mesh(merge(gear(11, 4, 12, '#ff9a4a')), soft); g1.position.set(46, -34, -6); g2.position.set(-44, -36, -6); g.add(g1, g2); upd.push(t => { b.rotation.z = -Math.floor(t) * TAU / 60 * 5; a.rotation.z = -t * .03; g1.rotation.z = t * .3; g2.rotation.z = -t * .42; }); }
    },
  },
  holy: {
    rock: ['#e0ccd0', '#ffe9a8'], bar: ['#ff3a72', '#c0204a'], cloudN: 170, glow: '#4a3a20', keep: [-301, -36, 46],
    sky: 'vec2 q=n.xz/(abs(y)+.22); float w=fbm(vec3(q*1.3,3.4)); w=smoothstep(.42,.8,w)*smoothstep(.0,.22,y)*.75; vec3 d=normalize(vec3(.3,.5,-.8)); float s=max(0.,dot(n,d)); vec3 u=normalize(cross(d,vec3(0.,1.,0.))), v=cross(u,d); float a=atan(dot(n,v),dot(n,u)), b=pow(.5+.5*sin(a*18.+3.*vn(vec3(a*3.,1.,2.))),4.)*pow(s,3.)*.4; o=vec4(mix(vec3(.62,.64,.9),vec3(.95,.92,.98),w)*w+vec3(1.,.85,.6)*b*.6,w);',
    tuft: (x, z, s, a, i) => i % 4 ? [[new THREE.ConeGeometry(.14, 1, 3), i % 2 ? '#c8e8a8' : '#fff3c0', M(x, 1.6, z, s, s, s, a, .3)]] : [[new THREE.OctahedronGeometry(.3), ['#ffffff', '#ffd34d', '#ffb8c8'][i % 3], M(x, 2, z, 1, .6, 1)]],
    mark: () => merge([[new THREE.OctahedronGeometry(1), '#fff3c0', M(0, 0, 0, .7, 1.3, .7)], [new THREE.TorusGeometry(1.35, .13, 5, 18).rotateX(1.2), GOLD]]),
    kinds({ R, tuft }) {
      const out = [], bot = r => [[rock(r, r * 1.1, R, seg(10)), (x, y) => y > r * .3 ? '#fff0ea' : '#e0c4cc', M(0, -r * .55, 0)], ...put(puff(r * .96, 11), 0, -1.6, 0), cyl(r * .98, r * .94, 1.4, MARB, 0, .2, 0, 24), cyl(r * .84, r * .84, .5, '#d8eeb0', 0, 1.05, 0, 24)];
      { const r = 11, L = [...bot(r), ...put(temple(5.4), 0, 1.2, 0)]; out.push(merge([...L, ...tuft(r, 40)])); }
      { const r = 9.5, L = [...bot(r), ...put(saint(), 0, 1.2, 0, 1.4), ...ring(6, 7, (x, z, a, i) => put(pillar(i % 3 ? 6 : 3.4), x, 1.2, z))]; out.push(merge([...L, ...tuft(r, 36)])); }
      { const r = 9, L = [...bot(r), ...[-3.6, 3.6].flatMap(x => put(pillar(9, .8), x, 1.2, 0)), box(9.4, 1.1, 2.2, GOLD, 0, 11.8, 0), ...put(bell(2.1), 0, 8.2, 0), ...put(wing(1, 1.1), 4, 12.2, 0), ...put(wing(-1, 1.1), -4, 12.2, 0)]; out.push(merge([...L, ...tuft(r, 30)])); }
      out.push(merge([...puff(9, 12), ...puff(5, 8), blob(6, '#ffffff', 0, .6, 0, 1.2, .6, 1.2), ...[0, 1, 2].map(i => [new THREE.OctahedronGeometry(2.2), ['#fff3c0', '#ffd34d', '#ffd0dc'][i], M(Math.cos(i * 2.1) * 4, 5, Math.sin(i * 2.1) * 4, .6, 1.8, .6)])]));
      return out;
    },
    base({ scene, th }) {
      { // 道が巻きつく光の尖塔
        const L = [[new THREE.CylinderGeometry(8, 13, 250, seg(12), 10), (x, y, z) => Math.sin(Math.atan2(z, x) * 6) > .3 ? '#ffffff' : '#f0dcd4', M(0, 50, 0)]]; for (let i = 0; i < 9; i++) L.push(cyl(12.6 - i * .5, 11.4 - i * .5, 2, GOLD, 0, 10 + i * 19, 0, 16)); L.push(cone(12, 40, '#ffe08a', 0, 196, 0, 12), ball(4.6, '#fffbe0', 0, 222, 0), ...put(wing(1, 5), 6, 168, 0), ...put(wing(-1, 5), -6, 168, 0), ...put(puff(24, 14), 0, -30, 0)); const m = new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .6, emissive: '#6a4a20', ei: .25 })); m.position.set(-301, 0, -36); m.scale.set(1.9, 1, 1.9); scene.add(m); }
      { const d = V(...th.sunDir).normalize(), g = new THREE.Group(); for (const [r, w, o] of [[250, 9, .8], [330, 4, .55], [430, 14, .28]]) g.add(new THREE.Mesh(new THREE.TorusGeometry(r, w, 6, 80), new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: o, fog: false, depthWrite: false }))); g.position.copy(d.multiplyScalar(1600)); g.lookAt(0, 0, 0); g.traverse(o => { o.renderOrder = -9; }); scene.add(g); } // 空の光輪
    },
    decor(X) {
      const { R, best, n2, mat, soft, spread, falls, drift, garland, flock, motes, halos, add, place, isle, tuft } = X, base = r => [...isle(r, 1.1, '#d8eeb0', ['#fff0ea', '#e0c4cc'], MARB, 12), ...put(puff(r, 12), 0, -2, 0)];
      { const L = [...base(16), ...put(temple(8), 0, 1.2, 0), ...ring(8, 13.6, (x, z, a, i) => put(pillar(i % 2 ? 7 : 4), x, 1.2, z))]; if (best) L.push(...tuft(15, 60)); spread(merge(L), mat, n2(5, 9), 64, 280, -32, 24, 18, .9, 1.6); }
      { const L = [...base(12), cyl(4, 4.4, 1, MARB, 0, 1.7, 2, 18), cyl(3.5, 3.5, .2, '#a8ecff', 0, 2.25, 2, 18), box(3.4, .3, 7, '#a8ecff', 0, 1.5, 8.4), ...put(saint(), 0, 1.6, -5, 1.3)]; const S = spread(merge(L), mat, n2(6, 10), 56, 240, -30, 28, 14, .8, 1.8); falls(S, 0, 1.5, 12.2, 3.6, 36, '#ffe9b0', '#ffffff'); }
      drift(merge(bell(2)), soft, n2(8, 16), 40, 170, -14, 40, 4, .7, 1.6, 2.4, .2); drift(merge([...put(wing(1), .3, 0, 0), ...put(wing(-1), -.3, 0, 0), ball(.9, '#fff3c0', 0, .6, .2)]), toon({ vc: true, rim: .8, emissive: '#ffd98a', ei: .2 }), n2(10, 20), 38, 160, -12, 40, 5, .7, 1.5, 3, .4);
      { const L = drift(merge([[new THREE.OctahedronGeometry(1.5), '#fff3c0', M(0, 0, 0, .7, 1.5, .7)], [new THREE.TorusGeometry(2, .16, 5, 22).rotateX(1.2), GOLD]]), toon({ vc: true, emissive: '#ffd36a', ei: .4 }), n2(20, 44), 36, 140, -12, 40, 3, .8, 1.6, 2, .5); halos(L.map(q => q[0]), '#ffe9a8', 9, .5); }
      { const p = garland(n2(16, 26), 62, ['#ffffff', GOLD, '#ffd0dc', GOLD], new THREE.OctahedronGeometry(.6), new THREE.MeshBasicMaterial(), 3); halos(p, '#ffe9a8', best ? 4.6 : 3, .7); }
      flock(n2(9, 16), n2(6, 9), '#ffffff', 1.3); motes(n2(240, 600), ['#ffffff', '#fff0c0', '#ffe0e8'], .4, [1, -1.6, .8], 2.6, true);
      if (best) { // 天上の大聖堂
        const L = [...isle(48, 1.1, '#d8eeb0', ['#fff0ea', '#e0c4cc'], MARB, 22), ...put(puff(47, 18), 0, -6, 0), ...put(temple(17), 0, 1.4, 0)]; for (const [x, z, h] of [[24, 16, 34], [-24, 16, 34], [24, -16, 46], [-24, -16, 46]]) L.push(cyl(3.6, 4.4, h, MARB, x, h / 2 + 1, z, 12), cyl(4.8, 4.8, 1.4, GOLD, x, h + 1, z, 14), cone(4.6, 14, '#ffd98a', x, h + 8.6, z, 12)); L.push(cyl(9, 10, 18, MARB, 0, 36, 0, 18), [new THREE.SphereGeometry(10.4, seg(20), 9, 0, TAU, 0, Math.PI / 2), GOLD, M(0, 45, 0, 1, 1.15, 1)], cone(1.2, 12, GOLD, 0, 62, 0, 6), ...put(wing(1, 4.4), 9, 40, -4), ...put(wing(-1, 4.4), -9, 40, -4), ...ring(18, 41, (x, z) => put(pillar(9, 1), x, 1.2, z)), ...tuft(44, 140)); const c = place(30, 84, 5.2, 54), m = add(new THREE.Mesh(merge(L), toon({ vc: true, ramp: 'rock', rim: .6 }))); m.position.copy(c); halos([V(c.x, c.y + 68, c.z)], '#fff0c0', 40, .2); falls([M(c.x, c.y, c.z, 1, 1, 1, .8), M(c.x, c.y, c.z, 1, 1, 1, 3.4)], 0, 1, 48, 9, 90, '#ffe9b0', '#ffffff'); }
    },
  },
};

// ---- しかけ ----（作り方は lands2.js と同じ。xy(t) は時刻だけで決まる）
const DV = 24, DGR = 4.9, GP = 1.5, HR = 5.7, RED = 0xff2a6a; // だんごの速さと半径、扉が切りかわる間隔、光の壁の穴の半径
export function gimmicks3(R, def, mover) {
  const tr = R.track, L = tr.L, f = {};
  (def.dangos || []).forEach(([a, b, n, amp, ph], k) => { // 大だんご：道の上を、こちらへ転がってくる
    const len = mod(b - a, 1) * L; for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), roll = new THREE.Group(), c = DANGO[(i + k) % 3], sh = new THREE.Mesh(new THREE.RingGeometry(DGR * .62, DGR * .95, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false }));
      roll.add(new THREE.Mesh(merge([ball(DGR, c), ...[-1, 1].flatMap(s => [[new THREE.SphereGeometry(.62, 10, 8), '#4a2a2a', M(s * 1.6, .5, DGR * .93, 1, 1.25, .5)], [new THREE.SphereGeometry(.7, 10, 8), '#ff7a9a', M(s * 2.7, -.7, DGR * .82, 1, .6, .4)]]), [new THREE.TorusGeometry(.6, .16, 5, 10, Math.PI).rotateZ(Math.PI), '#4a2a2a', M(0, -.5, DGR)], ...ring(5, DGR * .9, (y, z, q) => q > .4 && q < 2.4 ? [] : [[new THREE.SphereGeometry(.9, 7, 6), '#ffe9a8', M(0, y, z, 1, 1, 1)]], .9)]), toon({ vc: true, rim: .4 }))); g.add(roll, sh);
      const o = mover({ type: 'dango', tall: true, s: a * L, spd: DV, r: DGR, x: 0, y: 0, k: 1, xy: t => { const q = mod(len * (i / n + ph) - DV * t, len), F = tr.at(a * L + q, o.g ||= {}); o.q = q; return [Math.sin(q * .045 + ph * TAU + i * 2) * amp * F.w, -F.h + DGR - .4]; } }, g);
      o.step = t => { o.s = mod(a * L + o.q, L); const F = tr.at(o.s, o.f); o.k = Math.min(1, o.q / 14, (len - o.q) / 14); tr.pos(o.s, o.x, o.y, g.position); g.up.copy(F.u); g.lookAt(f.v = (f.v || V()).copy(g.position).sub(F.t)); g.scale.setScalar(Math.max(.01, o.k)); roll.rotation.x = t * DV / DGR; sh.position.y = -DGR + .5; };
      o.hit = (r, q) => { if (o.k < .85) return; const dx = r.x - o.x, dy = r.y - o.y, d = Math.hypot(dx, dy, q.g1); if (d < DGR + 1 + q.big + q.mv * .25) { if (!r.safe && r.hit(null, { t: .8 })) { r.shrink = 2.6; r.kx += (Math.sign(dx) || 1) * 24; R.shake(r.s, .6); R.sound('boing', r.s); R.fx.burst(r.p, { n: 20, color: [0xff9ab8, 0xfffaf0, 0xa2d272], speed: 18, size: 1.9, life: .6 }); R.on('squash', r); } r.dgT = R.time; } else if (q.g0 < 2 && q.g1 >= 2 && Math.hypot(dx, dy) < DGR + 5 && !r.done && r.spin <= 0 && R.time - (r.dgT ?? -9) > .7) { r.dgT = R.time; r.boost(.9, 1.33); R.fx.ring(r.p, r.f.t, 0xffc0d0, 2, 9, .4); R.on('dango', r); } };
    }
  });
  (def.gates || []).forEach(([s, ph]) => { // 時の扉：3つのうち1つだけが金色。金なら加速、ほかは時間がゆっくりになる
    tr.at(s * L, f); const w = f.w, h = f.h, X = w * .63, g = new THREE.Group(), RG = 5.3, SEQ = [0, 1, 2, 1], idx = t => SEQ[Math.floor(mod(t / GP + ph * 4, 4))], D = [-1, 0, 1].map(k => {
      const d = new THREE.Group(), fr = toon({ vc: true, rim: .5, emissive: '#ffb82a', ei: 0 }), pl = new THREE.Mesh(new THREE.CircleGeometry(RG - .3, 36), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uT,k; void main(){ float r=length(v), a=atan(v.y,v.x); float s=.5+.5*sin(a*3.+r*9.-uT*mix(-2.,7.,k)); vec3 c=mix(mix(vec3(.06,.1,.36),vec3(.16,.3,.72),s),mix(vec3(1.,.6,.02),vec3(1.,.9,.4),s),k); gl_FragColor=vec4(c,mix(.66,.72,k)*(.6+.4*r));' + OUT + '}' }));
      d.add(new THREE.Mesh(merge([[new THREE.TorusGeometry(RG, .62, seg(8), seg(40)), '#eef4ff'], ...ring(12, RG, (x, y, a, i) => [[new THREE.BoxGeometry(.5, i % 3 ? 1.5 : 2.3, 1.5).rotateZ(a - Math.PI / 2), i % 3 ? '#5a86c8' : GOLD, M(x, y, 0)]])]), fr), pl); const hd = new THREE.Mesh(merge([[new THREE.BoxGeometry(.4, RG * .8, .3).translate(0, RG * .4, 0), NAVY], disk(.5, .5, GOLD)]), new THREE.MeshBasicMaterial({ vertexColors: true })); d.add(hd); d.position.x = k * X; g.add(d); return { d, fr, pl, hd }; });
    g.add(new THREE.Mesh(merge([box(w * 2 + 7, 1, 1.4, GOLD, 0, h + 3.4, 0), ...[-1, 1].flatMap(q => [cyl(1, 1.2, h * 2 + 10, '#dce8ff', q * (w + 3), 0, 0, 10), ball(1.5, GOLD, q * (w + 3), h + 5.6, 0)]), ...put(gear(3, .8, 12, '#ffb83a'), 0, h + 5, 0), ...[-1, 0, 1].map(q => cyl(.16, .16, h - RG + 3.4, GOLD, q * X, (h + RG + 3.4) / 2, 0, 6))]), toon({ vc: true, ramp: 'rock', rim: .4 })));
    const o = mover({ type: 'gate', s: s * L, r: RG, x: 0, y: 0, on: -1, xy: t => [(idx(t) - 1) * X, 0] }, g);
    o.step = t => { const i = idx(t), q = mod(t / GP + ph * 4, 1), nx = idx(t + GP); if (i !== o.on) { if (o.on >= 0) R.sound('tick', o.s); o.on = i; } D.forEach((d, j) => { const k = j === i ? 1 : j === nx && q > .6 ? .35 + .35 * Math.sin(q * 60) : 0; d.pl.material.uniforms.k.value = k; d.fr.emissiveIntensity = k * .85; d.fr.color.setRGB(lerp(.62, 1, k), lerp(.72, .8, k), lerp(1, .25, k)); d.hd.rotation.z = j === i ? -t * 7 : -t * .5; d.d.scale.setScalar(j === i ? 1 + .06 * Math.max(0, 1 - q * 4) : 1); }); };
    o.hit = (r, c) => { if (!c.cross || r.done) return; const j = Math.round(r.x / X); if (Math.abs(j) > 1 || Math.hypot(r.x - j * X, r.y) > RG + .4 + c.big) return; if (j + 1 === o.on) { r.boost(1.1, 1.36); R.fx.ring(r.p, r.f.t, 0xffd34d, 3, 10, .45); R.fx.burst(r.p, { n: 12, color: [0xffd34d, 0xffffff], speed: 16, size: 1.4, life: .5 }); R.on('gate', r); } else if (!(r.bT > 0 || r.cape > 0 || r.safe && r.inv <= 0)) { r.slow = 1.1; r.slowK = r.impactSpeed(.6); r.dr = 0; R.fx.ring(r.p, r.f.t, 0x5a8af0, 7, 2, .5); R.on('late', r); } };
  });
  (def.walls || []).forEach(([s, ax, ay, spd, ph]) => { // さばきの光：道をふさぐ光の壁。動く穴だけが通れる
    tr.at(s * L, f); const w = f.w + 3, h = f.h + 3, g = new THREE.Group(), u = { uH: { value: new THREE.Vector2() } }, pl = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, ...u }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uT; uniform vec2 uH; void main(){ float d=length(v-uH)-${HR.toFixed(1)}; if(d<0.) discard; float a=.42+.5*smoothstep(.36,.5,abs(fract(v.x*.42)-.5))+.3*smoothstep(.42,.5,abs(fract(v.y*.3-uT*1.3)-.5)); float e=exp(-d*.7); vec3 c=mix(vec3(1.,.06,.3),vec3(1.,.75,.8),smoothstep(.36,.5,abs(fract(v.x*.42)-.5))*.7); gl_FragColor=vec4(mix(c,vec3(1.,.3,.45),e),clamp(a,0.,.86));` + OUT + '}' })); pl.renderOrder = 3;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(HR, .42, seg(8), seg(48)), new THREE.MeshBasicMaterial({ color: 0x5affd8 })), hal = new THREE.Mesh(new THREE.TorusGeometry(HR + .3, 1.1, 6, seg(40)), matAdd(0x5affd8, .35)); g.add(pl, rim, hal, new THREE.Mesh(merge([...[-1, 1].flatMap(q => [...put(pillar(h * 2 + 5, 1.1), q * (w + 1), -h - 3, 0), ...put(wing(q, 1.3), q * (w + 1), h + 3.6, 0)]), box(w * 2 + 4, 1, 1.8, GOLD, 0, h + 1, 0), box(w * 2 + 4, 1, 1.8, GOLD, 0, -h - 1, 0)]), toon({ vc: true, ramp: 'rock', rim: .4 })));
    const o = mover({ type: 'wall', s: s * L, r: HR, x: 0, y: 0, xy: t => { const q = t * spd + ph * TAU; return [Math.sin(q) * ax * (def.mir ? -1 : 1), Math.sin(q * 1.6 + 1) * ay]; } }, g);
    o.step = () => { u.uH.value.set(o.x, o.y); rim.position.set(o.x, o.y, 0); hal.position.set(o.x, o.y, 0); };
    o.hit = (r, c) => { if (!c.cross) return; if (Math.hypot(r.x - o.x, r.y - o.y) < HR - .3) { if (r.done) return; r.boost(1, 1.34); R.fx.ring(r.p, r.f.t, 0x5affd8, 3, 10, .45); R.on('hole', r); } else if (!r.safe && r.hit(null, { t: .85, v: .45 })) { R.sound('zap', r.s); R.shake(r.s, .6); R.fx.burst(r.p, { n: 24, color: [0xff2a6a, 0xffffff], speed: 22, size: 1.8, life: .6 }); } };
  });
  (def.beams || []).forEach(([s, hz, spd, ph]) => { // 光のなぎ払い：hz=1 は横棒が上下に、0 は縦棒が左右に動く
    tr.at(s * L, f); const w = f.w, h = f.h, g = new THREE.Group(), bd = new THREE.Group(), ln = (hz ? w : h) * 2 + 7, rot = new THREE.Matrix4().makeRotationZ(hz ? Math.PI / 2 : 0), tube = (r, c, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ln, 10, 1, true).applyMatrix4(rot), matAdd(c, o)); return m; }, core = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, ln, 8).applyMatrix4(rot), new THREE.MeshBasicMaterial({ color: 0xffffff })), gl = tube(1.35, RED, .85), g2 = tube(2.3, RED, .3); bd.add(core, gl, g2);
    for (const q of [-1, 1]) { const e = new THREE.Mesh(merge([[new THREE.OctahedronGeometry(1.7), GOLD], [new THREE.TorusGeometry(2.1, .24, 6, 20), MARB], ...(hz ? put(wing(q, .7), q * .8, .6, 0) : [])]), toon({ vc: true, rim: .5 })); e.position.set(hz ? q * ln / 2 : 0, hz ? 0 : q * ln / 2, 0); bd.add(e); } g.add(bd);
    const o = mover({ type: 'beam', hz, tall: !hz, wide: hz, s: s * L, r: 1.5, x: 0, y: 0, xy: t => { const q = Math.sin(t * spd + ph * TAU); return hz ? [0, q * h * .82] : [q * w * .82 * (def.mir ? -1 : 1), 0]; } }, g);
    o.step = t => { bd.position.set(o.x, o.y, 0); gl.material.opacity = .7 + .3 * Math.sin(t * 31); };
    o.hit = (r, c) => { if (!c.cross) return; const d = Math.abs(hz ? r.y - o.y : r.x - o.x); if (d < 2.1 + c.big && !r.safe && r.hit(null, { t: .7, v: .55 })) { R.sound('zap', r.s); R.shake(r.s, .5); R.fx.burst(r.p, { n: 20, color: [0xff2a6a, 0xffffff], speed: 20, size: 1.7, life: .5 }); } };
  });
}
