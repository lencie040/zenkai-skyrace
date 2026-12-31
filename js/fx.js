// 光・煙・軌跡など
import * as THREE from '../lib/three.module.min.js?v=1.11.0';
import { FXU } from './track.js?v=1.11.0';
import { Q } from './quality.js?v=1.11.0';
const MAXP = 2400, C = new THREE.Color(), TV = new THREE.Vector3();
const PVS = 'attribute vec4 c; attribute vec2 q; varying vec4 vc; varying float vk; uniform float ph; void main(){ vc=c; vk=q.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=min(q.x*ph/max(.5,-m.z),260.); gl_Position=projectionMatrix*m; }';
const PFS = `varying vec4 vc; varying float vk; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p),a;
  if(vk<.5) a=pow(max(0.,1.-d),1.6); else if(vk<1.5){ float an=atan(p.y,p.x); a=1.-smoothstep(.0,.12,d-(.45+.4*pow(abs(cos(an*2.)),6.))); } else if(vk<2.5) a=(1.-smoothstep(.55,.95,d))*.6; else { a=1.-smoothstep(.75,.85,max(abs(p.x)*1.9,abs(p.y))); }
  if(a*vc.a<.01) discard; gl_FragColor=vec4(vc.rgb,a*vc.a);\n#include <colorspace_fragment>\n }`;
export const K = { glow: 0, star: 1, puff: 2, leaf: 3 };
class Pool {
  constructor(scene, add) {
    this.n = MAXP / 2; this.i = 0; const g = this.g = new THREE.BufferGeometry(), n = this.n; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.q = new Float32Array(n * 2); this.v = new Float32Array(n * 3); this.d = new Float32Array(n * 5);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('q', new THREE.BufferAttribute(this.q, 2));
    this.u = { ph: { value: 600 } }; this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u, vertexShader: PVS, fragmentShader: PFS })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  put(p, vx, vy, vz, size, life, k, grav, drag, a) { const i = this.i = (this.i + 1) % this.n; this.pos.set([p.x, p.y, p.z], i * 3); this.v.set([vx, vy, vz], i * 3); this.d.set([life, life, size, grav, drag], i * 5); this.col.set([C.r, C.g, C.b, a], i * 4); this.q[i * 2 + 1] = k; this.al = a; }
  update(dt) {
    const { pos, v, d, q, col } = this; for (let i = 0; i < this.n; i++) { if (d[i * 5] <= 0) { q[i * 2] = 0; continue; } d[i * 5] -= dt; const f = Math.max(0, d[i * 5] / d[i * 5 + 1]), e = Math.exp(-d[i * 5 + 4] * dt); for (let k = 0; k < 3; k++) { v[i * 3 + k] *= e; pos[i * 3 + k] += v[i * 3 + k] * dt; } v[i * 3 + 1] -= d[i * 5 + 3] * dt; q[i * 2] = d[i * 5 + 2] * (.35 + .65 * f); col[i * 4 + 3] = Math.min(1, f * 1.8); }
    for (const a in this.g.attributes) this.g.attributes[a].needsUpdate = true;
  }
}
const matAdd = (col, o = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
export { matAdd };
export class Fx {
  constructor(scene) { this.scene = scene; this.add = new Pool(scene, true); this.nor = new Pool(scene, false); this.list = []; this.trails = []; this.ringG = new THREE.TorusGeometry(1, .06, 6, 48); this.ballG = new THREE.SphereGeometry(1, 24, 16); }
  // o: n,color,speed,size,life,k,grav,drag,add,vel,spread
  burst(p, o = {}) {
    const n = Math.max(1, Math.round((o.n ?? 10) * [.5, 1, 1.15, 1.5][Q.gfx])), cs = Array.isArray(o.color) ? o.color : [o.color ?? 0xffffff], P = o.add === 0 ? this.nor : this.add, sp = o.speed ?? 8;
    for (let i = 0; i < n; i++) { let x, y, z, l; do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < .01); const f = sp * (.4 + .6 * Math.random()) / Math.sqrt(l), sr = o.spread ?? 0; C.set(cs[Math.floor(Math.random() * cs.length)]); TV.set(p.x + x * sr, p.y + y * sr, p.z + z * sr); const v = o.vel; P.put(TV, x * f + (v?.x || 0), y * f + (v?.y || 0), z * f + (v?.z || 0), (o.size ?? 1) * (.6 + .6 * Math.random()), (o.life ?? .6) * (.7 + .5 * Math.random()), o.k ?? 0, o.grav ?? 0, o.drag ?? 1.5, 1); }
  }
  run(obj, dur, upd, end) { if (obj) this.scene.add(obj); const e = { obj, t: 0, dur, upd, end }; this.list.push(e); return e; }
  ring(p, dir, col, r0 = 1, r1 = 8, dur = .5) { const m = new THREE.Mesh(this.ringG, matAdd(col)); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); this.run(m, dur, k => { m.scale.setScalar(r0 + (r1 - r0) * (1 - (1 - k) ** 2)); m.material.opacity = 1 - k; }); }
  ball(p, col, r0, r1, dur = .5, o = .8) { const m = new THREE.Mesh(this.ballG, matAdd(col, o)); m.position.copy(p); this.run(m, dur, k => { m.scale.setScalar(r0 + (r1 - r0) * (1 - (1 - k) ** 3)); m.material.opacity = o * (1 - k) ** 1.5; }); return m; }
  boom(p, cols, r = 14, up = new THREE.Vector3(0, 1, 0)) { this.ball(p, cols[0], 1, r, .55, .75); this.ball(p, 0xffffff, .5, r * .55, .3, .9); this.ring(p, up, cols[1] ?? cols[0], 1, r * 1.5, .7); this.burst(p, { n: 46, color: cols, speed: r * 2.6, size: r * .13, life: .9, drag: 2.4 }); this.burst(p, { n: 16, color: cols, speed: r * 1.4, size: r * .3, life: 1, k: K.puff, add: 0, drag: 2.4 }); }
  // 稲妻
  bolt(a, b, col = 0xffee88, w = .35, dur = .28) {
    const n = 12, pts = []; for (let i = 0; i <= n; i++) { const k = i / n, j = i && i < n ? a.distanceTo(b) * .07 : 0; pts.push(a.clone().lerp(b, k).add(new THREE.Vector3((Math.random() - .5) * j, (Math.random() - .5) * j, (Math.random() - .5) * j))); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 36, w, 4), matAdd(col)), i = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 36, w * .4, 4), matAdd(0xffffff)); m.add(i); m.frustumCulled = i.frustumCulled = false; this.run(m, dur, k => { m.material.opacity = i.material.opacity = (1 - k) * (Math.random() > .3 ? 1 : .4); }, () => { m.geometry.dispose(); i.geometry.dispose(); });
  }
  trail(col, w = .5) { const t = new Trail(this.scene, col, w); this.trails.push(t); return t; }
  update(dt) {
    this.add.update(dt); this.nor.update(dt);
    for (let i = this.list.length - 1; i >= 0; i--) { const e = this.list[i]; e.t += dt; const k = Math.min(1, e.t / e.dur); e.upd?.(k, dt, e); if (k >= 1 || e.dead) { this.list.splice(i, 1); if (e.obj) e.obj.removeFromParent(); e.end?.(); } }
  }
  resize(h, fov) { this.add.u.ph.value = this.nor.u.ph.value = h / (2 * Math.tan(fov * Math.PI / 360)); }
}
class Trail {
  constructor(scene, col, w) {
    this.n = 26; this.w = w; this.pts = []; const n = this.n, g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 6); const a = new Float32Array(n * 2), ix = []; for (let i = 0; i < n; i++) { a[i * 2] = a[i * 2 + 1] = 1 - i / (n - 1); if (i < n - 1) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setIndex(ix); this.u = { c: { value: new THREE.Color(col) }, k: { value: 1 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'attribute float a; varying float v,z; void main(){ v=a; vec4 m=modelViewMatrix*vec4(position,1.); z=-m.z; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float v,z; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(mix(c,vec3(1.),v*v*.25),v*v*k*.75*smoothstep(3.,14.,z));\n#include <colorspace_fragment>\n }' })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  push(p, side, w, k) { const l = this.pts; if (l.length && l[0].p.distanceToSquared(p) > 900) l.length = 0; l.unshift({ p: p.clone(), s: side.clone() }); if (l.length > this.n) l.pop(); for (let i = 0; i < this.n; i++) { const q = l[Math.min(i, l.length - 1)], h = w * this.w * (1 - i / this.n * .6); this.pos.set([q.p.x - q.s.x * h, q.p.y - q.s.y * h, q.p.z - q.s.z * h, q.p.x + q.s.x * h, q.p.y + q.s.y * h, q.p.z + q.s.z * h], i * 6); } this.m.geometry.attributes.position.needsUpdate = true; this.u.k.value = k; }
}
// カメラのまわりを流れる風の線（進んだ距離に合わせて動く）
export class SpeedLines {
  constructor(scene, n = 190) {
    const b = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.attributes.position); const r = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) r[i] = Math.random(); g.setAttribute('r', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = n;
    this.u = { d: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(0xffffff) }, len: { value: 6 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute vec4 r; uniform float d,len,k; varying float a; void main(){ float an=r.x*6.2832, R=5.+r.y*r.y*24.; float z=mod(r.z*130.+d*(.9+r.w*.5),130.)-118.; vec3 c=vec3(cos(an)*R,sin(an)*R,z); vec3 t=vec3(-sin(an),cos(an),0.); vec3 p=c+t*position.x*(.05+.05*r.w)+vec3(0.,0.,position.y*len); a=smoothstep(-118.,-80.,z)*(1.-smoothstep(-6.,2.,z))*step(r.w,.25+k); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'varying float a; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c,a*(.16+.5*k)); }' })); this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m);
  }
}
