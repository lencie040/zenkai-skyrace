// リズムモードの一本道：曲の強弱と音の高さから、曲がりと上り下りを決める
import * as THREE from '../lib/three.module.min.js?v=1.15.1';
import { Track, FXU, clamp, smooth } from './track.js?v=1.15.1';
import { seg, Q } from './quality.js?v=1.15.1';
import { energy, RW, RH } from './songs.js?v=1.15.1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), END = '\n#include <colorspace_fragment>\n';
export const RU = { uB: { value: 0 }, uH: { value: 0 }, uE: { value: new Float32Array(8) }, uS: { value: 0 } }; // uB=拍、uH=盛り上がり、uE=音の帯ごとの強さ、uS=自分の位置
export const S0 = 80;
export function songTrack(S, lead, v) {
  const tr = Object.create(Track.prototype), L = S0 + (lead + S.end + 1.5) * v + 700, N = tr.N = Math.round(L / 2.5), ds = tr.ds = L / N, bar = S.bs * S.q * (S.bs < 12 ? 4 : S.bs < 20 ? 2 : 1), T = s => (s - S0) / v - lead; tr.L = L; tr.cuts = []; tr.forks = []; tr.cur = 0; tr.brk = -1; tr.goal = L; tr.def = {};
  for (const k of ['P', 'T', 'U', 'R', 'W', 'H', 'K', 'KP']) tr[k] = [];
  // いちばん盛り上がるところに宙返り、その次にひねりを入れる（短い曲は無し）
  const rise = []; for (let t = S.end * .18; t < S.end * .72; t += bar) { const k = Math.round((t - S.t0) / bar), a = S.t0 + k * bar; rise.push([energy(S, a + bar, 8) * 1.4 - energy(S, a - bar, 8), a]); } rise.sort((a, b) => b[0] - a[0]);
  const Lc = Math.max(430, 2.7 * v), big = []; if (S.end > 13 && rise[0]) big.push(['loop', S0 + (rise[0][1] + lead) * v, Lc]); if (S.end > 18) { const c = rise.find(r => Math.abs(r[1] - rise[0][1]) * v > Lc + 160 && (r[1] < rise[0][1] ? (rise[0][1] - r[1]) * v > 2.4 * v + 60 : true)); if (c) big.push(['roll', S0 + (c[1] + lead) * v, 2.4 * v]); }
  let yaw = 0, th = 0, yk = 0, dir = 1, lb = -99; const p = V(0, 110, 0); let ro = 0;
  for (let i = 0; i < N; i++) {
    const s = i * ds, t = T(s), e = t < 0 || t > S.end ? .25 : energy(S, t, 6), b = Math.floor((t - S.t0) / bar), k = clamp(Math.round((t - S.t0) / S.q), 0, S.p.length - 1); if (b !== lb) { lb = b; dir = Math.abs(yaw) > .5 ? -Math.sign(yaw) : S.p[k] > .5 ? 1 : -1; if (b % 2) dir = -dir; if (Math.abs(yaw) > .9) dir = -Math.sign(yaw); }
    let lift = 0, tw = 0, drift = 0; for (const [n, a, len] of big) { const u = (s - a) / len; if (u > 0 && u < 1) { if (n === 'loop') { lift = Math.PI * 2 * (u - Math.sin(u * Math.PI * 2) / (Math.PI * 2)); drift = 66 * 6 * u * (1 - u) / len; } else tw = Math.PI * 2 * smooth(0, 1, u); } }
    const lp = lift > 0, tk = lp || t < 0 || t > S.end ? 0 : dir * (.0016 + .0052 * e); yk += (tk - yk) * .035; yaw += yk * ds; const want = clamp((e - .5) * .42 + (S.p[k] - .5) * .3, -.24, .24) * (t < 0 || t > S.end ? 0 : 1) - clamp((p.y - 120) * .0016, -.2, .2); if (!lp) th += (want - th) * .03;
    const a = th + lift, d = V(Math.sin(yaw) * Math.cos(a), Math.sin(a), Math.cos(yaw) * Math.cos(a)), r = V(-Math.cos(yaw), 0, Math.sin(yaw)); if (drift) d.addScaledVector(r, drift).normalize(); r.addScaledVector(d, -r.dot(d)).normalize(); const u = r.clone().cross(d).normalize(), bank = clamp(-yk * 62, -.34, .34); ro += (bank - ro) * .06; const c = Math.cos(ro + tw), z = Math.sin(ro + tw), U = u.clone().multiplyScalar(c).addScaledVector(r, -z), RR = d.clone().cross(U).normalize();
    tr.P.push(p.clone()); tr.T.push(d); tr.U.push(U); tr.R.push(RR); tr.W.push(RW); tr.H.push(RH); tr.K.push(-yk); tr.KP.push(0); p.addScaledVector(d, ds);
  }
  tr.big = big; return tr;
}
// 道の見た目：拍ごとに光る帯、小節の門、曲に合わせてのびる音の柱
export function songMesh(tr, th, S, lead, v) {
  const g = new THREE.Group(), N = tr.N, bt = 60 / S.bpm * v, s1 = S0 + (lead + S.t0) * v, bar = S.bs * S.q * v, ends = S0 + (lead + S.end) * v, U = { ...FXU, ...RU };
  { const p = [], uv = [], ix = []; for (let i = 0; i < N; i++) for (const e of [-1, -.5, 0, .5, 1]) { const q = tr.P[i].clone().addScaledVector(tr.R[i], e * RW).addScaledVector(tr.U[i], -RH - 1.2 + e * e * 1.6); p.push(q.x, q.y, q.z); uv.push(e * RW, i * tr.ds, e); } for (let i = 0; i < N - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('q', new THREE.Float32BufferAttribute(uv, 3)); b.setIndex(ix);
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, c1: { value: new THREE.Color(th.ribbon[0]) }, c2: { value: new THREE.Color(th.ribbon[1]) }, bt: { value: bt }, ba: { value: bar }, s1: { value: s1 }, s2: { value: ends } }, vertexShader: 'attribute vec3 q; varying vec3 v; varying float vd; void main(){ v=q; vec4 m=modelViewMatrix*vec4(position,1.); vd=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 v; varying float vd; uniform float uB,uH,uS,bt,ba,s1,s2; uniform float uE[8]; uniform vec3 c1,c2; void main(){ float e=abs(v.z), on=step(s1-1.,v.y)*step(v.y,s2+1.); float b=abs(fract((v.y-s1)/bt+.5)-.5)*bt, B=abs(fract((v.y-s1)/ba+.5)-.5)*ba; float side=smoothstep(.93,.965,e); float ln=(1.-smoothstep(.5,.9,b))*on, LN=(1.-smoothstep(1.1,1.6,B))*on;
        int k=int(min(7.,floor(e*8.))); float en=0.; for(int i=0;i<8;i++) if(i==k) en=uE[i]; float cell=step(.12,fract(v.x*.36))*step(.16,fract((v.y-s1)/bt*4.)); float d=v.y-uS, nr=smoothstep(300.,10.,abs(d));
        float li=clamp(side+.75*ln+LN+cell*(.07+.5*en*en)*nr+.14*uB*nr,0.,1.); vec3 hc=mix(c1,c2,clamp(side+LN+en*.7,0.,1.)); vec3 c=mix(vec3(.012,.016,.07),hc,li); float a=mix(.62,.96,li)*(1.-smoothstep(420.,760.,vd)); gl_FragColor=vec4(c,a);${END}}` })); m.renderOrder = 1; m.frustumCulled = false; g.add(m); }
  const M = new THREE.Matrix4();
  { const n = Math.max(1, Math.floor((ends - s1) / bar) + 1), sh = [], K = 40; for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); sh.push(V(Math.sign(c) * Math.abs(c) ** .55, Math.sign(s) * Math.abs(s) ** .55, 0)); } // 小節の門
    const im = new THREE.InstancedMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sh, true), 80, .026, 6, true), new THREE.MeshBasicMaterial({ color: 0xffffff }), n), c1 = new THREE.Color(th.gate[0]), c2 = new THREE.Color(th.gate[1]), st = bar < 70 ? Math.ceil(70 / bar) : 1; let q = 0; for (let i = 0; i < n; i += st) { const f = tr.at(s1 + i * bar); M.makeBasis(f.r.clone().multiplyScalar(-(RW + 3)), f.u.clone().multiplyScalar(RH + 3), f.t.clone().multiplyScalar(18)); M.setPosition(f.p); im.setMatrixAt(q, M); im.setColorAt(q++, i / st % 4 ? c1 : c2); } im.count = q; im.frustumCulled = false; g.add(im); g.gates = im; }
  { const st = bt / (bt > 38 ? 4 : 2), n = Math.floor((ends + 120 - S0) / st), b = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), im = new THREE.InstancedMesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, c1: { value: new THREE.Color(th.gate[1]) }, c2: { value: new THREE.Color(th.ribbon[0]) } }, // 音の柱
      vertexShader: 'attribute float k; uniform float uE[8],uB; varying float h,e,vd; void main(){ int j=int(k+.5); e=0.; for(int i=0;i<8;i++) if(i==j) e=uE[i]; h=position.y; vec3 p=position; p.y*=1.5+e*e*30.+uB*2.; vec4 m=modelViewMatrix*instanceMatrix*vec4(p,1.); vd=-m.z; gl_Position=projectionMatrix*m; }', fragmentShader: `varying float h,e,vd; uniform vec3 c1,c2; void main(){ vec3 c=mix(c2,c1,h); gl_FragColor=vec4(c+pow(h,6.)*.3,(.5+.45*h)*(.6+.4*e)*(1.-smoothstep(380.,620.,vd)));${END}}` }), n * 2), ks = new Float32Array(n * 2); let q = 0;
    for (let i = 0; i < n; i++) for (const z of [-1, 1]) { const f = tr.at(S0 + i * st); M.makeBasis(f.r.clone().multiplyScalar(1.5), f.u, f.t.clone().multiplyScalar(-Math.min(3.6, st * .34))); M.setPosition(f.p.clone().addScaledVector(f.r, z * (RW + 7)).addScaledVector(f.u, -RH - 1)); ks[q] = i % 16 < 8 ? i % 8 : 7 - i % 8; im.setMatrixAt(q++, M); } b.setAttribute('k', new THREE.InstancedBufferAttribute(ks, 1)); im.frustumCulled = false; im.renderOrder = 2; g.add(im); }
  return g;
}
