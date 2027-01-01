// 空中コース：中心線のまわりの「風の通り道」。すべての位置を (s=進んだ距離, x=右, y=上) で扱う
import * as THREE from '../lib/three.module.min.js?v=1.15.1';
import { Q, seg } from './quality.js?v=1.15.1';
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
    const open = !!def.open, sp = open ? n - 1 : n, curve = new THREE.CatmullRomCurve3(pts.map(q => V(...q.p)), !open, 'centripetal'), M = sp * 60, raw = [], acc = [0];
    for (let i = 0; i <= M; i++) { raw.push(curve.getPoint(i / M)); if (i) acc.push(acc[i - 1] + raw[i].distanceTo(raw[i - 1])); }
    const L = this.L = acc[M], N = this.N = Math.round(L / 2.5), ds = this.ds = L / N; this.P = []; this.T = []; this.U = []; this.R = []; this.W = []; this.H = []; this.K = []; this.KP = []; const free = [];
    for (let i = 0, j = 0; i < N; i++) {
      const s = i * ds; while (acc[j + 1] < s) j++; const f = (s - acc[j]) / (acc[j + 1] - acc[j]), u = (j + f) / M * sp, a = Math.floor(u) % n, b = (a + 1) % n, k = smooth(0, 1, u - Math.floor(u));
      this.P.push(raw[j].clone().lerp(raw[j + 1], f)); this.W.push(lerp(pts[a].w ?? def.w, pts[b].w ?? def.w, k)); this.H.push(lerp(pts[a].h ?? def.h, pts[b].h ?? def.h, k)); free.push(!!(pts[a].free && pts[b].free));
    }
    const nx = i => open ? clamp(i, 0, N - 1) : mod(i, N); // 1本道は、端より先を端の点で代用する
    for (let i = 0; i < N; i++) this.T.push(this.P[nx(i + 1)].clone().sub(this.P[nx(i - 1)]).normalize());
    // 上向き：ふだんは空が上。宙返りの区間だけは、なめらかに受けわたす
    const up = i => { const t = this.T[i]; return V(0, 1, 0).addScaledVector(t, -t.y).normalize(); };
    let st = free.findIndex((f, i) => !f && !free[mod(i - 1, N)]); if (st < 0) st = 0;
    for (let q = 0; q < N; q++) { const i = (st + q) % N; if (!free[i]) { this.U[i] = up(i); continue; } const u = this.U[mod(i - 1, N)].clone(); u.addScaledVector(this.T[i], -u.dot(this.T[i])).normalize(); this.U[i] = u; }
    for (let i = 0; i < N; i++) if (free[i] && !free[(i + 1) % N]) { // 出口でねじれを合わせる
      let a = i; while (free[mod(a - 1, N)]) a--; const e = (i + 1) % N, len = i - a + 1, tw = Math.atan2(this.U[mod(i, N)].clone().cross(up(e)).dot(this.T[e]), this.U[mod(i, N)].dot(up(e)));
      for (let k = 0; k < len; k++) { const m = mod(a + k, N); this.U[m].applyAxisAngle(this.T[m], tw * smooth(0, 1, (k + 1) / len)); }
    }
    for (let i = 0; i < N; i++) this.R.push(this.T[i].clone().cross(this.U[i]).normalize());
    for (let i = 0; i < N; i++) { const d = this.T[nx(i + 2)].clone().sub(this.T[nx(i - 2)]).divideScalar(4 * ds); this.K.push(d.dot(this.R[i])); this.KP.push(d.dot(this.U[i])); }
    // 1本道：スタートの手前（lead）を配列の最後へ回し、s=0 をスタート線にそろえる。brk は道がつながっていない継ぎ目で、だれも通らない
    this.open = open; this.brk = -1; this.goal = L * (def.laps || 1); this.end = 1e9; this.cur = 0; this.forks = [];
    if (open) { const k = Math.round(def.open.lead / ds); for (const q of ['P', 'T', 'U', 'R', 'W', 'H', 'K', 'KP']) this[q].push(...this[q].splice(0, k)); this.brk = N - 1 - k; this.end = L - k * ds; this.goal = this.end - def.open.out; }
    (def.forks || []).forEach((q, i) => this.forks.push(this.makeFork(q, i + 1)));
    this.cuts = this.makeCuts(def.cuts);
  }
  // ---- 分かれ道 ---- もう1本の道。進んだ距離 s は本道と同じ目盛りを使うので、順位もしかけも同じ計算で扱える。
  // cur=いまどの道の上で計算しているか（0=本道、1〜=分かれ道の番号）。at・pos・project は cur の道の上の値を返す
  // side: 'r' 'l' 'u' 'd'（どちら側へ分かれるか）、mid: 入口と出口を結ぶ線の上の割合と、そこからの横・縦のずれ
  makeFork(q, i) {
    const ds = this.ds, L = this.L, N = this.N, ia = Math.round(q.a * L / ds), n = Math.round((q.b - q.a) * L / ds), a = ia * ds, b = (ia + n) * ds, hz = q.side === 'l' || q.side === 'r', sg = q.side === 'r' || q.side === 'u' ? 1 : -1, w = q.w || 15, h = q.h || 9.5, add = hz ? 14 : 13;
    for (let k = -Math.round(150 / ds); k < 64 / ds; k++) { const m = mod(ia + k, N), e = add * (k < 0 ? smooth(-150, -50, k * ds) : 1 - smooth(8, 62, k * ds)); (hz ? this.W : this.H)[m] += e; } // 入口の手前で本道を広げる
    const f = this.at(a), g = this.at(b, {}), ox = hz ? sg * (f.w - w) : 0, oy = hz ? 0 : sg * (f.h - h), dv = V().addScaledVector(hz ? f.r : f.u, sg), A = f.p.clone().addScaledVector(f.r, ox).addScaledVector(f.u, oy), B = g.p.clone(), ab = B.clone().sub(A), rt = ab.clone().cross(V(0, 1, 0)).normalize(), O = q.out ?? 13;
    const pts = [A, A.clone().addScaledVector(f.t, 34), A.clone().addScaledVector(f.t, 82).addScaledVector(dv, O), ...(q.mid || []).map(([k, x, y]) => A.clone().addScaledVector(ab, k).addScaledVector(rt, x).add(V(0, y, 0))), B.clone().addScaledVector(g.t, -96), B.clone().addScaledVector(g.t, -44), B], cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), M = 60 * pts.length, raw = [], acc = [0];
    for (let k = 0; k <= M; k++) { raw.push(cv.getPoint(k / M)); if (k) acc.push(acc[k - 1] + raw[k].distanceTo(raw[k - 1])); }
    // 入口と出口のそばは本道と同じ目盛り、まん中だけ「s が1進むあいだに何メートル飛ぶか」を変えて長さを合わせる
    const Lb = acc[M], S = n * ds, wt = k => smooth(70, 130, k * ds) * (1 - smooth(S - 120, S - 60, k * ds)); let sum = 0; for (let k = 0; k < n; k++) sum += wt(k + .5) * ds; const rate = 1 + (Lb - S) / sum, F = { i, def: q, type: q.type, side: q.side, hz, sg, a, b, S, len: Lb, rate, n, ox, oy, win: 78, P: [], T: [], U: [], R: [], W: [], H: [], K: [], KP: [], Q: [], ds, N: n + 1, brk: n, L: S };
    for (let k = 0, d = 0, j = 0; k <= n; k++) { while (j < M - 1 && acc[j + 1] < d) j++; F.P.push(raw[j].clone().lerp(raw[j + 1], clamp((d - acc[j]) / (acc[j + 1] - acc[j]), 0, 1))); const m = mod(ia + k, N), z = smooth(S - 90, S, k * ds); F.W.push(lerp(w, this.W[m], z)); F.H.push(lerp(h, this.H[m], z)); F.Q.push(1 + (rate - 1) * wt(k)); d += (1 + (rate - 1) * wt(k + .5)) * ds; }
    const c = k => clamp(k, 0, n), up = V(0, 1, 0); for (let k = 0; k <= n; k++) { const t = k === n ? g.t.clone() : F.P[c(k + 1)].clone().sub(F.P[c(k - 1)]).normalize(), u = up.clone().addScaledVector(t, -t.y).normalize(); F.T.push(t); F.U.push(u); F.R.push(t.clone().cross(u).normalize()); }
    for (let k = 0; k <= n; k++) { const e = F.T[c(k + 2)].clone().sub(F.T[c(k - 2)]).divideScalar((c(k + 2) - c(k - 2)) * ds * F.Q[k]); F.K.push(e.dot(F.R[k])); F.KP.push(e.dot(F.U[k])); }
    return F;
  }
  // s を含む分かれ道の区間（なければ null）
  span(s) { for (const F of this.forks) { const g = mod(s, this.L); if (g >= F.a && g < F.b) return F; } return null; }
  // s の場所の配列と番号。道の幅や曲がり具合を直接読むときに使う
  cell(s) { const m = mod(s, this.L), F = this.cur && this.forks[this.cur - 1]; return F && m >= F.a && m < F.b ? [F, Math.min(F.n, Math.round((m - F.a) / this.ds))] : [this, Math.round(m / this.ds) % this.N]; }
  // 2つの場所が、たがいに行き来できる道の上にあるか（b1,b2=道の番号）
  same(s1, b1, s2, b2) { if (!this.forks.length) return true; const A = this.span(s1), B = this.span(s2); return !A || A !== B || (b1 === A.i ? A.i : 0) === (b2 === A.i ? A.i : 0); }
  // いま計算している道（cur）を進むとき、この物に出会うか
  sees(o) { if (!this.forks.length) return true; const F = this.span(o.s); return !F || (o.br === F.i) === (this.cur === F.i); }
  // k の道の上で計算する
  on(k, fn) { const c = this.cur; this.cur = k || 0; try { return fn(); } finally { this.cur = c; } }
  // 近道：入口 a から出口 b までの、まっすぐな抜け道（半径 CR）
  makeCuts(list = []) {
    return list.map(([a, b, bare], i) => { const A = this.pos(a * this.L, 0, 0), B = this.pos(b * this.L, 0, 0), d = B.clone().sub(A), len = d.length(); d.divideScalar(len); const f = this.at(a * this.L), sd = Math.sign(d.dot(f.r)) || 1, g = this.at(b * this.L);
      return { i, bare: !!bare, a: a * this.L, b: b * this.L, A, B, d, len, sd, sb: Math.sign(-d.dot(g.r)) || 1, arc: mod((b - a) * this.L, this.L) }; });
  }
  // 中心線の枠を補間して返す
  at(s, o = {}) {
    let m = mod(s, this.L), A = this; if (this.cur) { const F = this.forks[this.cur - 1]; if (F && m >= F.a && m < F.b) { A = F; m -= F.a; } }
    const f = m / this.ds, i = Math.floor(f) % A.N, j = i === A.brk ? i : (i + 1) % A.N, k = f - Math.floor(f); o.q = A.Q ? lerp(A.Q[i], A.Q[j], k) : 1;
    o.p = (o.p || V()).lerpVectors(A.P[i], A.P[j], k); o.t = (o.t || V()).lerpVectors(A.T[i], A.T[j], k).normalize(); o.u = (o.u || V()).lerpVectors(A.U[i], A.U[j], k);
    o.u.addScaledVector(o.t, -o.u.dot(o.t)).normalize(); o.r = (o.r || V()).crossVectors(o.t, o.u); o.w = lerp(A.W[i], A.W[j], k); o.h = lerp(A.H[i], A.H[j], k); o.k = lerp(A.K[i], A.K[j], k); return o;
  }
  pos(s, x, y, out = V()) { const f = this.at(s, this._f ||= {}); return out.copy(f.p).addScaledVector(f.r, x).addScaledVector(f.u, y); }
  // p にいちばん近い s を、前回の s のまわりで求める
  project(p, s) { const f = this._g ||= {}; for (let i = 0; i < 4; i++) { this.at(s, f); const d = (p.x - f.p.x) * f.t.x + (p.y - f.p.y) * f.t.y + (p.z - f.p.z) * f.t.z; s += clamp(d, -8, 8) * .85 / (f.q || 1); if (Math.abs(d) < .02) break; } return s; }
  gap(a, b) { return mod(a - b + this.L / 2, this.L) - this.L / 2; }
}

// ---- 見た目 ----
export const CR = 23; // 抜け道の半径
export const FXU = { uT: { value: 0 }, uPl: { value: V() } };
// 本道と、分かれ道の1本ずつを同じ作り方で描く。wins=壁を消す区間（分かれ目と合流で、相手の道の側だけ）
export function buildTrackMesh(tr, th) {
  const g = new THREE.Group(), wm = [], fm = []; for (const F of tr.forks) { const d = F.hz ? [F.sg, 0] : [0, F.sg], q = V().copy(F.P[Math.max(0, F.n - 30)]).sub(tr.P[mod(Math.round(F.b / tr.ds) - 30, tr.N)]), e = tr.at(F.b), x = q.dot(e.r), y = q.dot(e.u), l = Math.hypot(x, y) || 1; wm.push([F.a - 8, F.a + F.win, ...d], [F.b - 120, F.b + 4, x / l, y / l]); fm[F.i] = [[-9, F.win, -d[0], -d[1]], [F.S - 120, F.S + 9, -x / l, -y / l]]; }
  g.add(roadMesh(tr, th, wm)); for (const F of tr.forks) { const c = th.fork || ['#ff4a8a', '#fff2b0']; F.def.color ||= c; g.add(roadMesh(F, { ...th, ribbon: c, wall: c[1], gate: [c[1], c[0]] }, fm[F.i], true)); }
  return g;
}
function roadMesh(tr, th, wins, fk) {
  const g = new THREE.Group(), N = tr.N, D = 1, atR = s => { if (tr.at) return tr.at(s, {}); const i = Math.min(N - 1, Math.round(s / tr.ds)); return { p: tr.P[i], t: tr.T[i], u: tr.U[i], r: tr.R[i], w: tr.W[i], h: tr.H[i] }; };
  { // 足もとの風の帯：進む向きと左右の端がわかるように
    const p = [], uv = [], ix = [], n = Math.ceil(N / D);
    for (let i = 0; i <= n; i++) { const q = (i * D) % N, s = i * D * tr.ds; for (const e of [-1, -.5, 0, .5, 1]) { const y = -tr.H[q] - 1.2 + e * e * 1.6, v = tr.P[q].clone().addScaledVector(tr.R[q], e * tr.W[q]).addScaledVector(tr.U[q], y); p.push(v.x, v.y, v.z); uv.push(e * tr.W[q], s, e); } }
    for (let i = 0; i < n; i++) { if (i === tr.brk) continue; for (let k = 0; k < 4; k++) { const a = i * 5 + k; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('q', new THREE.Float32BufferAttribute(uv, 3)); b.setIndex(ix);
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, uG: { value: fk ? V(1, 0, 0) : V(0, tr.open ? tr.goal : 0, tr.open ? 1 : 0) }, c1: { value: new THREE.Color(th.ribbon[0]) }, c2: { value: new THREE.Color(th.ribbon[1]) }, uL: { value: tr.L } },
      vertexShader: 'attribute vec3 q; varying vec3 v; varying float vd; void main(){ v=q; vec4 m=modelViewMatrix*vec4(position,1.); vd=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 v; varying float vd; uniform float uT,uL; uniform vec3 c1,c2,uG;
        void main(){ float e=abs(v.z); float side=smoothstep(.93,.965,e); float cen=(1.-smoothstep(.12,.3,abs(v.x)))*step(.5,fract(v.y/14.));
          float ch=fract((v.y + abs(v.x)*.75 - uT*34.)/26.); float chev=smoothstep(.0,.05,ch)*(1.-smoothstep(.2,.26,ch))*(1.-smoothstep(.45,.62,e));
          float bars=step(.5,fract(v.y/6.))*smoothstep(.78,.80,e)*(1.-smoothstep(.90,.92,e));
          float st=uG.x>.5?0.:1.-smoothstep(4.,4.4,abs(mod(v.y+4.,uL)-4.)); if(uG.z>.5) st=max(st,1.-smoothstep(7.,7.4,abs(v.y-uG.y))); float chk=step(.5,fract(v.x/4.))==step(.5,fract(v.y/4.))?1.:0.;
          float a=.26+.62*side+.25*cen+.42*chev+.3*bars; vec3 c=mix(c1,c2,clamp(side+chev*.7+bars,0.,1.)); c=mix(c,vec3(chk),st); a=mix(a,.92,st);
          ${Q.gfx > 2 ? 'vec2 g=vec2(v.x*1.6,v.y*.8-uT*9.); vec2 gi=floor(g); float gr=fract(sin(dot(gi,vec2(12.9,78.2)))*43758.5); float gl=step(.94,gr)*smoothstep(.5,.0,length(fract(g)-.5))*(.5+.5*sin(uT*5.+gr*90.)); c+=gl*.5; a=max(a,gl*.95); float fl=pow(.5+.5*sin(v.x*.9+sin(v.y*.05+uT)*2.),12.)*fract(v.y/90.-uT*.9); a+=fl*.22;' : ''}
          if(uG.x>.5) a*=smoothstep(8.,60.,v.y)*smoothstep(0.,90.,uL-v.y); a*=1.-smoothstep(420.,760.,vd); gl_FragColor=vec4(c,a);
          #include <colorspace_fragment>
        }` })); m.renderOrder = 1; m.frustumCulled = false; g.add(m);
  }
  { // 風の壁：近づいたときだけ見える境目
    const S = 28, p = [], uv = [], ix = [];
    for (let i = 0; i <= N; i += 2) { const q = i % N; for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** .5 * (tr.W[q] + .8), y = Math.sign(s) * Math.abs(s) ** .5 * (tr.H[q] + .8), v = tr.P[q].clone().addScaledVector(tr.R[q], x).addScaledVector(tr.U[q], y); p.push(v.x, v.y, v.z); uv.push(k / S * 24, i * tr.ds); } }
    const rows = p.length / 3 / (S + 1); for (let i = 0; i < rows - 1; i++) { if (tr.brk >= i * 2 && tr.brk < i * 2 + 2) continue; for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b = a + S + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('q', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(ix);
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, c: { value: new THREE.Color(th.wall) }, uC: { value: [0, 1, 2, 3, 4, 5].map(i => { const c = tr.cuts?.[i >> 1]; return c ? i % 2 ? V(c.b - 70, c.b + 45, c.sb) : V(c.a - 45, c.a + 70, c.sd) : V(-1, -1, 0); }) }, uF: { value: [0, 1, 2, 3, 4, 5].map(i => new THREE.Vector4(...(wins[i] || [-9e3, -9e3, 0, 0]))) } },
      vertexShader: 'attribute vec2 q; varying vec2 v; varying vec3 w; void main(){ v=q; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; varying vec3 w; uniform vec3 c,uPl,uC[6]; uniform vec4 uF[6]; uniform float uT; void main(){ for(int i=0;i<6;i++) if(v.y>uC[i].x&&v.y<uC[i].y&&cos(v.x*.2618)*uC[i].z>.2) discard; for(int i=0;i<6;i++) if(v.y>uF[i].x&&v.y<uF[i].y&&dot(vec2(cos(v.x*.2618),sin(v.x*.2618)),uF[i].zw)>-.35) discard;  float d=distance(w,uPl); float n=1.-smoothstep(3.,13.,d); if(n<.01) discard;
        float l=smoothstep(.36,.5,abs(fract(v.x)-.5))+smoothstep(.40,.5,abs(fract((v.y-uT*46.)/7.)-.5)); gl_FragColor=vec4(c,n*(.10+.55*clamp(l,0.,1.)));\n#include <colorspace_fragment>\n }` })); m.renderOrder = 4; m.frustumCulled = false; g.add(m);
  }
  { // 光の門：速さを感じる目印
    const gap = 62, n = Math.floor(tr.L / gap), sh = [], S = 40; for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); sh.push(V(Math.sign(c) * Math.abs(c) ** .55, Math.sign(s) * Math.abs(s) ** .55, 0)); }
    const cv = new THREE.CatmullRomCurve3(sh.slice(0, S), true), geo = new THREE.TubeGeometry(cv, seg(56), .022, seg(5), true), im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }), n), M = new THREE.Matrix4(), c1 = new THREE.Color(th.gate[0]), c2 = new THREE.Color(th.gate[1]);
    for (let i = 0; i < n; i++) { const f = atR(i * tr.L / n), e = i * tr.L / n; if (wins.some(q => e > q[0] && e < q[1])) { im.setMatrixAt(i, M.makeScale(0, 0, 0)); im.setColorAt(i, c1); continue; } M.makeBasis(f.r.clone().multiplyScalar(-(f.w + 2.6)), f.u.clone().multiplyScalar(f.h + 2.6), f.t.clone().multiplyScalar(18)); M.setPosition(f.p); im.setMatrixAt(i, M); im.setColorAt(i, i % 4 ? c1 : c2); }
    im.frustumCulled = false; g.add(im);
  }
  { // 急カーブの矢印
    const sp = []; let i = 0; while (i < N) { if (Math.abs(tr.K[i]) > .0088) { const sg = Math.sign(tr.K[i]); let j = i; while (j < N && tr.K[j] * sg > .0065) j++; for (let k = i; k < j; k += 7) if (!wins.some(q => k * tr.ds > q[0] - 20 && k * tr.ds < q[1])) sp.push([k, sg]); i = j + 1; } else i++; }
    const s = new THREE.Shape([[-1, -1], [-.1, -1], [.9, 0], [-.1, 1], [-1, 1], [0, 0]].map(q => new THREE.Vector2(...q))), im = new THREE.InstancedMesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), Math.max(1, sp.length)), M = new THREE.Matrix4(), c0 = new THREE.Color(th.arrow), c1 = new THREE.Color('#ff1f4a');
    sp.forEach(([k, sg], q) => { const hot = !fk && tr.def.hard && Math.abs(tr.K[k]) > .024, z = 2.6; im.setColorAt(q, hot ? c1 : c0); /* ドリフトしたいカーブは、赤い矢印 */ M.makeBasis(tr.R[k].clone().multiplyScalar(sg * z), tr.U[k].clone().multiplyScalar(z), tr.T[k].clone().multiplyScalar(-sg)); M.setPosition(tr.P[k].clone().addScaledVector(tr.R[k], -sg * (tr.W[k] + (!fk && tr.def.hard ? 13 : 4.5))).addScaledVector(tr.U[k], 0)); im.setMatrixAt(q, M); });
    im.count = sp.length; im.frustumCulled = false; g.add(im);
  }
  return g;
}
