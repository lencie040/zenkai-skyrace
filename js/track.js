// 空中コース：中心線のまわりの「風の通り道」。すべての位置を (s=進んだ距離, x=右, y=上) で扱う
import * as THREE from '../lib/three.module.min.js?v=1.11.0';
import { Q, seg } from './quality.js?v=1.11.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const mod = (a, n) => ((a % n) + n) % n;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => (v = clamp((v - a) / (b - a), 0, 1), v * v * (3 - 2 * v));

// 火柱の周期。予告・噴火・上昇気流の時刻をコースとCPUで共用する。
export const firePhase = (time, offset) => mod(time + offset * 5.2, 5.2);

export class Track {
  constructor(def) {
    this.def = def; const pts = def.pts.map(q => Array.isArray(q) ? { p: q } : q), n = pts.length;
    const curve = new THREE.CatmullRomCurve3(pts.map(q => V(...q.p)), true, 'centripetal'), M = n * 60, raw = [], acc = [0];
    for (let i = 0; i <= M; i++) { raw.push(curve.getPoint(i / M)); if (i) acc.push(acc[i - 1] + raw[i].distanceTo(raw[i - 1])); }
    const L = this.L = acc[M], N = this.N = Math.round(L / 2.5), ds = this.ds = L / N; this.P = []; this.T = []; this.U = []; this.R = []; this.W = []; this.H = []; this.K = []; this.KP = []; const free = [];
    for (let i = 0, j = 0; i < N; i++) {
      const s = i * ds; while (acc[j + 1] < s) j++; const f = (s - acc[j]) / (acc[j + 1] - acc[j]), u = (j + f) / M * n, a = Math.floor(u) % n, b = (a + 1) % n, k = smooth(0, 1, u - Math.floor(u));
      this.P.push(raw[j].clone().lerp(raw[j + 1], f)); this.W.push(lerp(pts[a].w ?? def.w, pts[b].w ?? def.w, k)); this.H.push(lerp(pts[a].h ?? def.h, pts[b].h ?? def.h, k)); free.push(!!(pts[a].free && pts[b].free));
    }
    for (let i = 0; i < N; i++) this.T.push(this.P[(i + 1) % N].clone().sub(this.P[mod(i - 1, N)]).normalize());
    // 上向き：ふだんは空が上。宙返りの区間だけは、なめらかに受けわたす
    const up = i => { const t = this.T[i]; return V(0, 1, 0).addScaledVector(t, -t.y).normalize(); };
    let st = free.findIndex((f, i) => !f && !free[mod(i - 1, N)]); if (st < 0) st = 0;
    for (let q = 0; q < N; q++) { const i = (st + q) % N; if (!free[i]) { this.U[i] = up(i); continue; } const u = this.U[mod(i - 1, N)].clone(); u.addScaledVector(this.T[i], -u.dot(this.T[i])).normalize(); this.U[i] = u; }
    for (let i = 0; i < N; i++) if (free[i] && !free[(i + 1) % N]) { // 出口でねじれを合わせる
      let a = i; while (free[mod(a - 1, N)]) a--; const e = (i + 1) % N, len = i - a + 1, tw = Math.atan2(this.U[mod(i, N)].clone().cross(up(e)).dot(this.T[e]), this.U[mod(i, N)].dot(up(e)));
      for (let k = 0; k < len; k++) { const m = mod(a + k, N); this.U[m].applyAxisAngle(this.T[m], tw * smooth(0, 1, (k + 1) / len)); }
    }
    for (let i = 0; i < N; i++) this.R.push(this.T[i].clone().cross(this.U[i]).normalize());
    for (let i = 0; i < N; i++) { const d = this.T[(i + 2) % N].clone().sub(this.T[mod(i - 2, N)]).divideScalar(4 * ds); this.K.push(d.dot(this.R[i])); this.KP.push(d.dot(this.U[i])); }
    this.cuts = this.makeCuts(def.cuts);
  }
  // 近道：入口 a から出口 b までの、まっすぐな抜け道（半径 CR）
  makeCuts(list = []) {
    return list.map(([a, b, bare], i) => { const A = this.pos(a * this.L, 0, 0), B = this.pos(b * this.L, 0, 0), d = B.clone().sub(A), len = d.length(); d.divideScalar(len); const f = this.at(a * this.L), sd = Math.sign(d.dot(f.r)) || 1, g = this.at(b * this.L);
      return { i, bare: !!bare, a: a * this.L, b: b * this.L, A, B, d, len, sd, sb: Math.sign(-d.dot(g.r)) || 1, arc: mod((b - a) * this.L, this.L) }; });
  }
  // 中心線の枠を補間して返す
  at(s, o = {}) {
    const f = mod(s, this.L) / this.ds, i = Math.floor(f) % this.N, j = (i + 1) % this.N, k = f - Math.floor(f);
    o.p = (o.p || V()).lerpVectors(this.P[i], this.P[j], k); o.t = (o.t || V()).lerpVectors(this.T[i], this.T[j], k).normalize(); o.u = (o.u || V()).lerpVectors(this.U[i], this.U[j], k);
    o.u.addScaledVector(o.t, -o.u.dot(o.t)).normalize(); o.r = (o.r || V()).crossVectors(o.t, o.u); o.w = lerp(this.W[i], this.W[j], k); o.h = lerp(this.H[i], this.H[j], k); o.k = lerp(this.K[i], this.K[j], k); return o;
  }
  pos(s, x, y, out = V()) { const f = this.at(s, this._f ||= {}); return out.copy(f.p).addScaledVector(f.r, x).addScaledVector(f.u, y); }
  // p にいちばん近い s を、前回の s のまわりで求める
  project(p, s) { const f = this._g ||= {}; for (let i = 0; i < 4; i++) { this.at(s, f); const d = (p.x - f.p.x) * f.t.x + (p.y - f.p.y) * f.t.y + (p.z - f.p.z) * f.t.z; s += clamp(d, -8, 8) * .85; if (Math.abs(d) < .02) break; } return s; }
  gap(a, b) { return mod(a - b + this.L / 2, this.L) - this.L / 2; }
}

// ---- 見た目 ----
export const CR = 23; // 抜け道の半径
export const FXU = { uT: { value: 0 }, uPl: { value: V() } };
export function buildTrackMesh(tr, th) {
  const g = new THREE.Group(), N = tr.N, D = 1;
  { // 足もとの風の帯：進む向きと左右の端がわかるように
    const p = [], uv = [], ix = [], n = Math.ceil(N / D);
    for (let i = 0; i <= n; i++) { const q = (i * D) % N, s = i * D * tr.ds; for (const e of [-1, -.5, 0, .5, 1]) { const y = -tr.H[q] - 1.2 + e * e * 1.6, v = tr.P[q].clone().addScaledVector(tr.R[q], e * tr.W[q]).addScaledVector(tr.U[q], y); p.push(v.x, v.y, v.z); uv.push(e * tr.W[q], s, e); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('q', new THREE.Float32BufferAttribute(uv, 3)); b.setIndex(ix);
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, c1: { value: new THREE.Color(th.ribbon[0]) }, c2: { value: new THREE.Color(th.ribbon[1]) }, uL: { value: tr.L } },
      vertexShader: 'attribute vec3 q; varying vec3 v; varying float vd; void main(){ v=q; vec4 m=modelViewMatrix*vec4(position,1.); vd=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 v; varying float vd; uniform float uT,uL; uniform vec3 c1,c2;
        void main(){ float e=abs(v.z); float side=smoothstep(.93,.965,e); float cen=(1.-smoothstep(.12,.3,abs(v.x)))*step(.5,fract(v.y/14.));
          float ch=fract((v.y + abs(v.x)*.75 - uT*34.)/26.); float chev=smoothstep(.0,.05,ch)*(1.-smoothstep(.2,.26,ch))*(1.-smoothstep(.45,.62,e));
          float bars=step(.5,fract(v.y/6.))*smoothstep(.78,.80,e)*(1.-smoothstep(.90,.92,e));
          float st=1.-smoothstep(4.,4.4,abs(mod(v.y+4.,uL)-4.)); float chk=step(.5,fract(v.x/4.))==step(.5,fract(v.y/4.))?1.:0.;
          float a=.26+.62*side+.25*cen+.42*chev+.3*bars; vec3 c=mix(c1,c2,clamp(side+chev*.7+bars,0.,1.)); c=mix(c,vec3(chk),st); a=mix(a,.92,st);
          ${Q.gfx > 2 ? 'vec2 g=vec2(v.x*1.6,v.y*.8-uT*9.); vec2 gi=floor(g); float gr=fract(sin(dot(gi,vec2(12.9,78.2)))*43758.5); float gl=step(.94,gr)*smoothstep(.5,.0,length(fract(g)-.5))*(.5+.5*sin(uT*5.+gr*90.)); c+=gl*.5; a=max(a,gl*.95); float fl=pow(.5+.5*sin(v.x*.9+sin(v.y*.05+uT)*2.),12.)*fract(v.y/90.-uT*.9); a+=fl*.22;' : ''}
          a*=1.-smoothstep(420.,760.,vd); gl_FragColor=vec4(c,a);
          #include <colorspace_fragment>
        }` })); m.renderOrder = 1; m.frustumCulled = false; g.add(m);
  }
  { // 風の壁：近づいたときだけ見える境目
    const S = 28, p = [], uv = [], ix = [];
    for (let i = 0; i <= N; i += 2) { const q = i % N; for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** .5 * (tr.W[q] + .8), y = Math.sign(s) * Math.abs(s) ** .5 * (tr.H[q] + .8), v = tr.P[q].clone().addScaledVector(tr.R[q], x).addScaledVector(tr.U[q], y); p.push(v.x, v.y, v.z); uv.push(k / S * 24, i * tr.ds); } }
    const rows = p.length / 3 / (S + 1); for (let i = 0; i < rows - 1; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b = a + S + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('q', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(ix);
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, c: { value: new THREE.Color(th.wall) }, uC: { value: [0, 1, 2, 3, 4, 5].map(i => { const c = tr.cuts[i >> 1]; return c ? i % 2 ? V(c.b - 70, c.b + 45, c.sb) : V(c.a - 45, c.a + 70, c.sd) : V(-1, -1, 0); }) } },
      vertexShader: 'attribute vec2 q; varying vec2 v; varying vec3 w; void main(){ v=q; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; varying vec3 w; uniform vec3 c,uPl,uC[6]; uniform float uT; void main(){ for(int i=0;i<6;i++) if(v.y>uC[i].x&&v.y<uC[i].y&&cos(v.x*.2618)*uC[i].z>.2) discard;  float d=distance(w,uPl); float n=1.-smoothstep(3.,13.,d); if(n<.01) discard;
        float l=smoothstep(.36,.5,abs(fract(v.x)-.5))+smoothstep(.40,.5,abs(fract((v.y-uT*46.)/7.)-.5)); gl_FragColor=vec4(c,n*(.10+.55*clamp(l,0.,1.)));\n#include <colorspace_fragment>\n }` })); m.renderOrder = 4; m.frustumCulled = false; g.add(m);
  }
  { // 光の門：速さを感じる目印
    const gap = 62, n = Math.floor(tr.L / gap), sh = [], S = 40; for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); sh.push(V(Math.sign(c) * Math.abs(c) ** .55, Math.sign(s) * Math.abs(s) ** .55, 0)); }
    const cv = new THREE.CatmullRomCurve3(sh.slice(0, S), true), geo = new THREE.TubeGeometry(cv, seg(56), .022, seg(5), true), im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }), n), M = new THREE.Matrix4(), c1 = new THREE.Color(th.gate[0]), c2 = new THREE.Color(th.gate[1]);
    for (let i = 0; i < n; i++) { const f = tr.at(i * tr.L / n); M.makeBasis(f.r.clone().multiplyScalar(-(f.w + 2.6)), f.u.clone().multiplyScalar(f.h + 2.6), f.t.clone().multiplyScalar(18)); M.setPosition(f.p); im.setMatrixAt(i, M); im.setColorAt(i, i % 4 ? c1 : c2); }
    im.frustumCulled = false; g.add(im);
  }
  { // 急カーブの矢印
    const sp = []; let i = 0; while (i < N) { if (Math.abs(tr.K[i]) > .0088) { const sg = Math.sign(tr.K[i]); let j = i; while (j < N && tr.K[j] * sg > .0065) j++; for (let k = i; k < j; k += 7) sp.push([k, sg]); i = j + 1; } else i++; }
    const s = new THREE.Shape([[-1, -1], [-.1, -1], [.9, 0], [-.1, 1], [-1, 1], [0, 0]].map(q => new THREE.Vector2(...q))), im = new THREE.InstancedMesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), Math.max(1, sp.length)), M = new THREE.Matrix4(), c0 = new THREE.Color(th.arrow), c1 = new THREE.Color('#ff1f4a');
    sp.forEach(([k, sg], q) => { const hot = tr.def.hard && Math.abs(tr.K[k]) > .024, z = 2.6; im.setColorAt(q, hot ? c1 : c0); /* ドリフトしたいカーブは、赤い矢印 */ M.makeBasis(tr.R[k].clone().multiplyScalar(sg * z), tr.U[k].clone().multiplyScalar(z), tr.T[k].clone().multiplyScalar(-sg)); M.setPosition(tr.P[k].clone().addScaledVector(tr.R[k], -sg * (tr.W[k] + (tr.def.hard ? 13 : 4.5))).addScaledVector(tr.U[k], 0)); im.setMatrixAt(q, M); });
    im.count = sp.length; im.frustumCulled = false; g.add(im);
  }
  return g;
}
