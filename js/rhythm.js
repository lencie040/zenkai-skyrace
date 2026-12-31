// リズムモード：曲といっしょに一本道を飛び、音に合わせて並んだ輪をくぐる。
// 進んだ距離は曲の時刻だけで決まるので、どこを飛んでもゴールまでの時間は同じ
import * as THREE from '../lib/three.module.min.js?v=1.11.0';
import { Race } from './race.js?v=1.11.0';
import { Racer, BASE } from './racer.js?v=1.11.0';
import { FXU, clamp, damp, lerp } from './track.js?v=1.11.0';
import { scenery } from './scenery.js?v=1.11.0';
import { TOON } from './model.js?v=1.11.0';
import { Fx, K, matAdd } from './fx.js?v=1.11.0';
import { Q, seg } from './quality.js?v=1.11.0';
import { songTrack, songMesh, RU, S0 } from './rtrack.js?v=1.11.0';
import { chart, energy, LV, RW, RH, VX, VY } from './songs.js?v=1.11.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v1 = V(), v2 = V(), v3 = V(), M4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), qz = new THREE.Quaternion(), AY = V(0, 1, 0), AZ = V(0, 0, 1), C = new THREE.Color();
const POOL = 56, FAR = 640, HOT = '\n#include <colorspace_fragment>\n';
export class Rhythm extends Race {
  constructor(app, def, lv) { super(app, def, 1); this.rh = true; this.ta = false; this.S = def.rh; this.lvl = lv; this.C = LV[lv]; const b = 60 / this.S.bpm; this.cb = b * 4 < 1.9 ? 2 * b : b; this.lead = this.cb * 4 - this.S.t0; this.V = this.S.bpm * .56; this.end = this.S.end + .35; this.T = -this.lead; }
  async build(ids, playerId, chars, onProg) {
    const { scene, def } = this, th = def.th; this.track = songTrack(this.S, this.lead, this.V); scene.fog = new THREE.Fog(th.fog, th.fogN, th.fogF); const sun = new THREE.DirectionalLight(th.sun, Math.PI * th.sunI); sun.position.set(...th.sunDir).multiplyScalar(100); this.sunDir = V(...th.sunDir).normalize(); this.sun = sun; this.hemi = new THREE.HemisphereLight(th.skyL, th.gndL, Math.PI * th.hemi); scene.add(sun, sun.target, this.hemi); TOON.uRimCol.value.set(th.rim);
    this.view(); this.fx = new Fx(scene); this.items = { ents: [] }; const h = this.human = new Racer(this, chars[playerId], 0, true); this.racers = this.order = [h]; h.idx = 0; await this.crew(onProg); this.notes(); this.beams(); if (Q.res > 2) this.lod(); this.shadows(); this.reset();
  }
  view() {
    if (this.world) { this.world.removeFromParent(); this.world.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) m?.dispose(); }); }
    const W = this.world = new THREE.Group(); this.scene.add(W); scenery(W, { ...this.def, rh: clamp(this.track.L / 2600, .5, 1.5) }, this.track); this.decor = null; this.bg = W.children.slice(0, 2); this.sy = this.bg[1].position.y; W.add(this.rail = songMesh(this.track, this.def.th, this.S, this.lead, this.V)); W.updateMatrixWorld(true); this.gfx = Q.gfx; if (this.state !== 'load') this.shadows();
  }
  // 輪としかけの形
  notes() {
    const { scene } = this, ch = this.ch = chart(this.S, this.lvl), mk = (g, m, n = POOL) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.setColorAt(0, C.set(0xffffff)); scene.add(o); return o; };
    this.iR = mk(new THREE.TorusGeometry(1, .08, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffffff })); this.iO = mk(new THREE.TorusGeometry(1, .135, 8, 48), new THREE.MeshBasicMaterial({ color: '#141a40', side: THREE.BackSide })); this.iG = mk(new THREE.TorusGeometry(1.16, .03, 5, seg(44)), matAdd(0xffffff, .85)); this.iT = mk(new THREE.TorusGeometry(1, .035, 4, seg(44)), matAdd(0xffffff, .75), 8); this.iD = mk(new THREE.OctahedronGeometry(.42), matAdd(0xffffff, .7), 72); for (const m of [this.iG, this.iT, this.iD]) m.renderOrder = 5;
    const sm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...FXU, ...RU }, vertexShader: 'varying vec3 p,n,w; varying float d; void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); d=-m.z; n=normalize(normalMatrix*normal); w=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: `varying vec3 p,n,w; varying float d; uniform float uT,uB; void main(){ float s=step(.5,fract((p.x+p.y+p.z)*.16-uT*.9)); float f=1.-abs(dot(n,w)); vec3 c=mix(vec3(.93,.05,.16),vec3(1.,.93,.86),s); gl_FragColor=vec4(c*(.82+.3*uB)+f*f*.35,1.);${HOT}}` });
    const gate = r => { const s = new THREE.Shape(); const n = 40; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = Math.cos(a), z = Math.sin(a); s[i ? 'lineTo' : 'moveTo'](Math.sign(c) * Math.abs(c) ** .55 * (RW + 1), Math.sign(z) * Math.abs(z) ** .55 * (RH + 1)); } return s; };
    const saw = new THREE.Shape(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, r = i % 2 ? 1 : .74; saw[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const sg = new THREE.ExtrudeGeometry(saw, { depth: .2, bevelEnabled: false }).translate(0, 0, -.1);
    this.bars = ch.obs.map((o, i) => { const g = new THREE.Group(), f = this.track.at(this.sAt(o.t)); let m; if (o.type === 'pole') { m = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, RH * 2 + 16, seg(14)), sm); m.position.x = o.x; } else if (o.type === 'beam') { m = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, RW * 2 + 14, seg(14)).rotateZ(Math.PI / 2), sm); m.position.y = o.y; } else if (o.type === 'saw') { m = new THREE.Mesh(sg, sm); m.scale.setScalar(o.r); m.position.set(o.x, o.y, 0); } else { const s = gate(); const h = new THREE.Path(); h.absarc(o.x, o.y, o.r, 0, 6.2832, true); s.holes.push(h); m = new THREE.Mesh(new THREE.ShapeGeometry(s, 40), new THREE.MeshBasicMaterial({ color: '#ff3a5e', transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false })); const e = new THREE.Mesh(new THREE.TorusGeometry(o.r, .5, seg(8), seg(48)), sm); e.position.set(o.x, o.y, 0); g.add(e); m.renderOrder = 4; }
      g.add(m); g.position.copy(f.p); g.quaternion.setFromRotationMatrix(M4.makeBasis(f.r, f.u, f.t.clone().negate())); scene.add(g); return { ...o, i, s: this.sAt(o.t), g, m }; });
  }
  beams() { // ライブの照明のような光の筋
    const g = new THREE.ConeGeometry(5, 190, seg(10), 1, true).translate(0, -95, 0).rotateX(Math.PI); this.lit = [0, 1, 2, 3, 4, 5].map(i => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(this.def.th.gate[i % 2]) }, k: { value: 0 } }, vertexShader: 'varying float h; void main(){ h=position.y/190.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying float h; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c,k*(1.-h)*(1.-h)*.55);${HOT}}` })); m.frustumCulled = false; m.renderOrder = 6; this.scene.add(m); return m; });
  }
  sAt(t) { return S0 + (t + this.lead) * this.V; }
  // はじめから。作り直さずにすぐ始められる
  reset() {
    const h = this.human; Object.assign(h, { x: 0, y: 0, v: this.V, psi: 0, th: 0, steer: 0, pit: 0, spin: 0, trick: 0, star: 0, bT: 0, inv: 0, done: false, rank: 1, roll: 0, yw: 0 }); this.vx = this.vy = 0; this.T = -this.lead; this.state = 'count'; this.cn = 9; this.nx = this.ox = 0; this.hits = this.seen = this.combo = this.maxC = this.bump = 0; this.qk = this.qc = 0; this.pulse = 0; this.be = -99; this.outV = this.V; this.s = this.sAt(this.T); this.trauma = 0; this.kick = 0; this.st = this.ch.rings.map(() => 0); for (const o of this.bars) o.hit = false; this.c.d = 8; this.c.init = false; this.move(.001, { steer: 0, pitch: 0 }); this.draw(.016); this.visual(h, .016); this.camera(.016, {});
  }
  // 自動操縦：輪から輪へ飛ぶ（確認用）
  think() { return { steer: 0, pitch: 0, to: this.ch.at(this.T + .035) }; }
  // キャラクターが画面のどこにいるか
  spot() { v1.copy(this.human.p).project(this.cam); return [v1.x, v1.y]; }
  // ポインターが指す、キャラクターと同じ奥行きの場所
  aim(m) { const h = this.human, f = h.f, cam = this.cam, k = Math.tan(cam.fov * Math.PI / 360), o = this._a ||= [0, 0]; v1.set(m.x * k * cam.aspect, m.y * k, -1).applyQuaternion(this.cq); const d = v1.dot(f.t); if (d < .15) return o; v2.copy(f.p).sub(this.cp); v1.multiplyScalar(v2.dot(f.t) / d).sub(v2); o[0] = v1.dot(f.r); o[1] = v1.dot(f.u); return o; }
  update(dt, input) {
    this.t += dt; FXU.uT.value = this.t; TOON.uTime.value = this.t; const h = this.human, A = this.app.audio, st = A.songTime(); const T0 = this.T; this.T += dt; if (st !== null && !h.done) { const e = st - this.T; if (Math.abs(e) > .12) this.T = st; else this.T += clamp(e * 6 * dt, -dt * .3, dt * .3); if (this.T < T0 && T0 - this.T < .5) this.T = T0; }
    const T = this.T, cd = Math.floor((T + this.lead) / this.cb); if (this.state === 'count' && cd !== this.cn && cd >= 0) { this.cn = cd; if (cd < 4) { if (cd) this.app.hud.count(4 - cd); A.tap('cnt', 0); } else { this.state = 'race'; this.app.hud.count(0); A.tap('go', 0); this.app.rhGo?.(); } }
    if (!h.done && T >= this.end) { h.done = true; h.time = T; h.rank = this.hits / this.ch.rings.length >= .7 ? 1 : 5; this.app.rhEnd?.(); }
    this.time = Math.max(0, T); const inp = h.done ? { steer: 0, pitch: 0 } : this.app.bot ? this.think() : input; this.move(dt, inp); this.judge(); this.beat(dt); this.draw(dt); this.visual(h, dt); this.fx.update(dt); this.camera(dt, inp);
  }
  move(dt, inp) {
    const h = this.human, tr = this.track; for (const k of ['spin', 'trick', 'star', 'bT', 'inv']) if (h[k] > 0) h[k] = Math.max(0, h[k] - dt); this.qc -= dt; const to = inp.to || (inp.ptr?.on && !h.done ? this.aim(inp.ptr) : null); this.pm = !!to; const kv = Math.max(1, this.C.sp * 1.25 / VX); let sx = clamp(inp.steer, -1, 1), sy = clamp(inp.pitch, -1, 1); const l = Math.hypot(sx, sy); if (h.spin > 0) sx = sy = 0;
    if (!to && inp.driftP && this.qc <= 0 && h.spin <= 0 && !h.done) { this.qc = .42; this.qk = .2; this.qx = l > .2 ? sx / Math.max(1, l) : 0; this.qy = l > .2 ? sy / Math.max(1, l) : 0; h.trick = .45; h.slot = sx < 0 ? 0 : 1; this.app.audio.play('dash'); }
    let wx = sx * VX * kv, wy = sy * VY * kv; if (this.qk > 0) { this.qk -= dt; wx = this.qx * VX * 2; wy = this.qy * VY * 2; }
    // 輪のすぐ近くでは、輪の中へ少し引きよせる（動かしている間だけ。何もしないとくぐれない）
    this.act = l > .2 || this.qk > 0 ? 1 : Math.max(0, (this.act || 0) - dt / .22);
    const n = this.ch.rings[this.nx], a = this.assist; if (n && a && !to && this.act > 0 && h.spin <= 0 && !h.done) { const d = n.t - this.T; if (d > 0 && d < .3) { const [ox, oy] = this.hop(n, d), ex = n.x + ox - h.x, ey = n.y + oy - h.y, e = Math.hypot(ex, ey); if (e < n.r * 1.7) { const k = a * this.act * (1.5 + this.lvl * .3); wx += clamp(ex * k * 1.6, -14, 14); wy += clamp(ey * k * 1.6, -11, 11); } } }
    if (to) { const k = h.spin > 0 ? 0 : (1 - Math.exp(-30 * dt)) / dt; this.vx = clamp((clamp(to[0], 2 - RW, RW - 2) - h.x) * k, -150, 150); this.vy = clamp((clamp(to[1], 1.6 - RH, RH - 1.6) - h.y) * k, -130, 130); } else { const k = 15 + 8 * (kv - 1); this.vx = damp(this.vx, wx, k, dt); this.vy = damp(this.vy, wy, k, dt); } this.px = h.x; this.py = h.y; h.x = clamp(h.x + this.vx * dt, -RW + 2, RW - 2); h.y = clamp(h.y + this.vy * dt, -RH + 1.6, RH - 1.6);
    if (h.done) { this.outV = damp(this.outV, 0, 1.1, dt); this.s += this.outV * dt; h.x = damp(h.x, 0, 1.5, dt); h.y = damp(h.y, 0, 1.5, dt); } else this.s = this.sAt(this.T); this.ps = this.s; h.v = h.done ? this.outV : this.V; h.s = h.prog = this.s; tr.at(this.s, h.f); tr.pos(this.s, h.x, h.y, h.p); h.steer = damp(h.steer, to ? clamp(this.vx / 90, -1, 1) : sx, 14, dt); h.psi = damp(h.psi, clamp(this.vx / VX, -1.5, 1.5) * .42, 14, dt); h.th = damp(h.th, clamp(this.vy / VY, -1.5, 1.5) * .36, 14, dt); h.setDir();
  }
  // 動く輪：拍ごとに左右（上下）へとび移り、くぐる1拍前に決まった場所へ来る
  hop(n, d, o = [0, 0]) { o[0] = o[1] = 0; if (!n.hop || d <= 0) return o; const b = 60 / this.S.bpm, u = d / (b < .4 ? b * 2 : b), k = Math.floor(u), f = u - k, side = j => j <= 0 ? 0 : j % 2 ? 1 : -1, e = clamp((1 - f) / .45, 0, 1), m = lerp(side(k + 1), side(k), e * e * (3 - 2 * e)); o[0] = n.hop[0] * m; o[1] = n.hop[1] * m; return o; }
  judge() {
    const h = this.human, T = this.T, A = this.app.audio, L = this.ch.rings; if (h.done) return; const la = Math.min(.12, A.lat() + .02), ld = this.pm ? .03 : 1, inside = (n, x, y, g) => (x - n.x) ** 2 + (y - n.y) ** 2 < (n.r + g) ** 2;
    for (let i = this.nx; i < L.length && L[i].t - T < la; i++) { const n = L[i], d = n.t - T; if (d > 0 && !(this.st[i] & 4) && inside(n, h.x + this.vx * Math.min(d, ld), h.y + this.vy * Math.min(d, ld), .2)) { this.st[i] |= 4; A.tap(n.g ? 'gold' : i % 2 ? 'b' : 'a', d); } } // 音は拍ちょうどに鳴るよう、少し前に予約する
    while (this.nx < L.length && L[this.nx].t <= T) { const i = this.nx++, n = L[i], ok = inside(n, h.x, h.y, 1) || inside(n, this.px, this.py, 1); this.seen++; if (ok) this.get(n, i); else { this.st[i] |= 2; if (this.combo >= 10) A.play('stall'); this.combo = 0; this.app.rhHud?.(0); } }
    while (this.ox < this.bars.length && this.bars[this.ox].t <= T) { const o = this.bars[this.ox++], dx = Math.abs(h.x - o.x), dy = Math.abs(h.y - o.y); if (o.type === 'pole' ? dx < 1.9 : o.type === 'beam' ? dy < 1.8 : o.type === 'saw' ? Math.hypot(dx, dy) < o.r + .4 : Math.hypot(dx, dy) > o.r + .2) { o.hit = true; this.bump++; this.combo = 0; h.spin = h.spinD = .42; h.inv = .6; this.trauma = .75; A.play('hit'); this.fx.burst(h.p, { n: 34, color: [0xff3a5e, 0xffffff], speed: 26, size: 1.3, life: .5 }); this.app.hud.flash('#ff3a5e', .35); this.app.rhHud?.(0); } }
  }
  get(n, i) {
    const h = this.human, A = this.app.audio; this.st[i] |= 1; this.hits++; this.combo++; this.maxC = Math.max(this.maxC, this.combo); if (!(this.st[i] & 4)) A.tap(n.g ? 'gold' : i % 2 ? 'b' : 'a', 0); const f = h.f, col = this.tint(n, i).getHex(), p = this.track.pos(this.s + 1, n.x, n.y, v1), ve = v2.copy(f.t).multiplyScalar(this.V * .75);
    this.fx.ring(p, f.t, col, n.r, n.r * (n.g ? 3.4 : 2.1), n.g ? .55 : .38); this.fx.burst(p, { n: n.g ? 44 : 14, color: [col, 0xffffff], speed: n.g ? 30 : 17, size: n.g ? 1.6 : 1.05, life: n.g ? .75 : .45, k: K.star, vel: ve }); h.bT = Math.max(h.bT, n.g ? .5 : .16); if (n.g) { this.kick = 1; this.fire(3); this.app.hud.flash(this.def.th.gate[1], .16); h.trick = h.trick > 0 ? h.trick : .6; h.slot++; } if (this.combo >= 20) h.star = Math.max(h.star, .7); if (this.combo % 25 === 0) this.fire(5); this.app.rhHud?.(1, n.g);
  }
  fire(n) { for (let i = 0; i < n; i++) { const s = this.s + 130 + Math.random() * 110, a = (i % 2 ? 1 : -1) * (RW + 22 + Math.random() * 30), p = this.track.pos(s, a, 6 + Math.random() * 34, V()), c = C.setHSL(Math.random(), .95, .66).getHex(); this.fx.run(null, .05 + i * .07, null, () => { this.fx.burst(p, { n: 42, color: [c, c, 0xffffff], speed: 34, size: 3.4, life: 1.1, k: K.star, grav: 9, drag: 1.6 }); this.fx.ball(p, c, 1, 12, .35, .5); }); } } // 花火
  tint(n, i) { return n.g ? C.set('#ffc81e') : C.set(i % 2 ? '#ff4fb0' : '#1fd0ff'); }
  // 拍に合わせて光る量と、音の帯の強さ
  beat(dt) {
    const S = this.S, T = this.T, b = 60 / S.bpm, k = Math.floor((T - S.t0) / b); if (k !== this.be) { this.be = k; if (T > -this.lead && T < S.end) { this.pulse = T < 0 ? .5 : .55 + .45 * energy(S, T, 2); if (k >= 0 && k % (S.bs / 4) === 0) this.kick = Math.max(this.kick, .55 * this.pulse); } } this.pulse *= Math.exp(-dt / Math.max(.09, b * .3)); this.kick *= Math.exp(-dt * 5); RU.uB.value = this.pulse; RU.uS.value = this.s; const e = T < 0 || T > S.end ? 0 : energy(S, T, 5); RU.uH.value = this.hot = damp(this.hot || 0, e, 3, dt);
    const L = this.app.audio.bands(), E = RU.uE.value, j = Math.floor((T - S.t0) / S.q), u = j >= 0 && j < S.o.length; for (let i = 0; i < 8; i++) { const w = L ? L[i] : u ? clamp((i < 3 ? S.l[j] : S.o[j]) * .6 + S.v[j] * (.5 - Math.abs(i / 7 - S.p[j]) * .5), 0, 1) : 0; E[i] = w > E[i] ? damp(E[i], w, 30, dt) : damp(E[i], w, 7, dt); }
    this.hemi.intensity = Math.PI * this.def.th.hemi * (1 + .22 * this.pulse); this.rail.gates.material.color.setScalar(.72 + .5 * this.pulse);
  }
  draw(dt) {
    const tr = this.track, T = this.T, L = this.ch.rings, b = 60 / this.S.bpm, o = this._o ||= [0, 0], f = this._f2 ||= {}; let n = 0, m = 0;
    for (let i = Math.max(0, this.nx - 3); i < L.length && n < POOL; i++) { const r = L[i], d = r.t - T, s = this.sAt(r.t); if (s - this.s > FAR) break; if (this.st[i] & 1 || d < -.25) continue; this.hop(r, d, o); tr.at(s, f); const near = clamp(1 - d / (b * 2), 0, 1), sc = r.r * (1 + this.pulse * .05), miss = this.st[i] & 2; M4.makeBasis(v1.copy(f.r).multiplyScalar(sc), v2.copy(f.u).multiplyScalar(sc), v3.copy(f.t).multiplyScalar(-sc)); M4.setPosition(tr.pos(s, r.x + o[0], r.y + o[1], v1)); this.iR.setMatrixAt(n, M4); this.iO.setMatrixAt(n, M4); this.iG.setMatrixAt(n, M4); this.tint(r, i); if (miss) C.set('#6a7090'); this.iR.setColorAt(n, C); this.iG.setColorAt(n++, C.multiplyScalar(miss ? 0 : .35 + .65 * near + .3 * this.pulse));
      if (d > 0 && d < b * 2 && m < 8) { const z = 1 + d / b * .85; v1.setScalar(z); M4.scale(v1); this.iT.setMatrixAt(m, M4); this.iT.setColorAt(m++, this.tint(r, i).multiplyScalar(1 - d / b / 2)); } }
    for (const q of [this.iR, this.iO, this.iG]) { q.count = n; q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true; } this.iT.count = m; this.iT.instanceMatrix.needsUpdate = this.iT.instanceColor.needsUpdate = true;
    { const q = this.S.q * (this.S.bpm > 150 ? 1 : .5), k0 = Math.ceil((T + .12) / q); let c = 0; for (let k = k0; k < k0 + 72; k++) { const t = k * q, d = t - T; if (t > (L.at(-1)?.t ?? 0) || d > 2.6) break; if (t < -.5) continue; this.ch.at(t, o); const a = (1 - d / 2.6) * clamp(d * 5 - .4, 0, 1) * (.65 - this.lvl * .1); M4.makeScale(1, 1, 1).setPosition(tr.pos(this.sAt(t), o[0], o[1], v1)); this.iD.setMatrixAt(c, M4); this.iD.setColorAt(c++, C.setScalar(Math.max(0, a))); } this.iD.count = c; this.iD.instanceMatrix.needsUpdate = this.iD.instanceColor.needsUpdate = true; } // 通り道の光の粒
    for (const o of this.bars) { const d = o.s - this.s; o.g.visible = d > -14 && d < FAR && !o.hit; if (o.type === 'saw') o.m.rotation.z = this.t * 5 * (o.i % 2 ? 1 : -1); else if (o.type === 'pole') { const k = clamp((FAR - d) / 160, 0, 1); o.m.scale.y = Math.max(.01, k); } }
    const cam = this.cam, F = this.human.f; this.bg[0].position.copy(cam.position); this.bg[1].position.set(cam.position.x, this.sy, cam.position.z); const hk = clamp((this.hot || 0) * 1.5 - .5, 0, 1) * (Q.gfx ? 1 : .5) * (this.app.save.flash ? 1 : .4); this.lit.forEach((m, i) => { const z = i % 2 ? 1 : -1, s = Math.min(tr.L - 5, this.s + 150 + (i >> 1) * 90); tr.at(s, f); m.visible = hk > .03; tr.pos(s, z * (RW + 26), -RH - 24, m.position); const a = Math.sin((T - this.S.t0) / b * Math.PI / 2 + i * 1.1) * .5 - z * .3; m.quaternion.setFromUnitVectors(AY, v1.copy(f.u).multiplyScalar(Math.cos(a)).addScaledVector(f.r, Math.sin(a))); m.material.uniforms.k.value = hk * (.45 + .55 * this.pulse); });
  }
  visual(r, dt) { const s = this.state; this.state = 'race'; super.visual(r, dt); this.state = s; } // カウント中も飛んでいる
  camera(dt) {
    const r = this.human, f = r.f, c = this.c, cam = this.cam, tr = this.track, go = !r.done, k = c.init ? 1 : 1e3; c.init = true; const pm = this.pm; c.x = damp(c.x || 0, r.x * (pm ? .25 : .8), (pm ? 7 : 9) * k, dt); c.y = damp(c.y || 0, r.y * (pm ? .25 : .74), (pm ? 7 : 9) * k, dt); c.pw = damp(c.pw || 0, pm ? 1 : 0, 5 * k, dt); c.roll = damp(c.roll, pm ? 0 : -(r.steer * .06), 7, dt); const sp = this.V / BASE; c.fov = damp(c.fov, 69 + sp * 9 + this.kick * 7 * (this.app.save.flash ? 1 : .4), 9, dt);
    if (go) { c.w = 0; const s = this.s, b = tr.at(Math.max(1, s - 9.6), this._b ||= {}); cam.position.copy(b.p).addScaledVector(b.r, c.x).addScaledVector(b.u, c.y + 3.1); tr.pos(Math.min(tr.L - 3, s + 30), c.x * .72, c.y * .72 + .4, v2); cam.up.copy(f.u).applyAxisAngle(f.t, -c.roll);
      // ポインター操作では、キャラクターのいる面の中心をいつも画面のまん中に置き、そこを軸に傾ける。宙返りで上を向いても、道のはしからはしまで画面に入る
      if (c.pw > .001) { const o = tr.pos(s, c.x, c.y + .5, this._c ||= V()), d = tr.pos(Math.min(tr.L - 3, s + 30), c.x * .72, c.y * .72 + .5, v3).sub(o).normalize().addScaledVector(f.u, -.1).normalize(), D = 13.5 * Math.max(1, 1.5 / cam.aspect); cam.position.lerp(v1.copy(o).addScaledVector(d, -D), c.pw); v2.lerp(o.addScaledVector(d, 30), c.pw); }
      cam.lookAt(v2); }
    else { c.w = Math.min(1, (c.w || 0) + dt * .9); const a = c.w * c.w * (3 - 2 * c.w) * Math.PI * .92 + Math.sin(this.t * .3) * .25 * c.w; v1.copy(f.t).multiplyScalar(Math.cos(a)).addScaledVector(f.r, Math.sin(a)); cam.position.copy(r.p).addScaledVector(v1, -lerp(9.6, 6.2, c.w)).addScaledVector(f.u, lerp(3.1, 1.5, c.w)); cam.up.copy(f.u); cam.lookAt(v2.copy(r.p).addScaledVector(v1, lerp(30, 0, c.w)).addScaledVector(f.u, lerp(.5, .2, c.w))); }
    (this.cp ||= V()).copy(cam.position); (this.cq ||= new THREE.Quaternion()).copy(cam.quaternion); this.camEnd(dt, r, sp + this.kick * .25, r.bT > .2, go && !(this.T < -this.lead)); this.dot.visible = go; tr.pos(this.s, r.x, -f.h - .9 + (r.x / f.w) ** 2 * 1.6, this.dot.position); this.dot.quaternion.setFromUnitVectors(AY, f.u);
  }
}
