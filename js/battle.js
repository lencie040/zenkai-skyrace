// ふうせんバトル：広い空の闘技場を自由に飛び、アイテムを当て合う
import { battleInput } from './expert.js?v=1.13.0';
import * as THREE from '../lib/three.module.min.js?v=1.13.0';
import { FXU, clamp, damp, smooth, lerp } from './track.js?v=1.13.0';
import { scenery, merge } from './scenery.js?v=1.13.0';
import { toon, TOON } from './model.js?v=1.13.0';
import { Q, det, seg } from './quality.js?v=1.13.0';
import { Fx, K } from './fx.js?v=1.13.0';
import { Race, boxObj, ringG, ringObj, cloudObj, millObj, featherIM } from './race.js?v=1.13.0';
import { Racer, DASH, DR, DRB, SCALE } from './racer.js?v=1.13.0';
import { BItems, AIM } from './bitems.js?v=1.13.0';
import { marshmallow } from './lands.js?v=1.13.0';
import { rim, shell, at, MID } from './arenas.js?v=1.13.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), M4 = new THREE.Matrix4(), v1 = V(), v2 = V(), v3 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ONE = V(1, 1, 1);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), SPD = .82; // 闘技場では、少しゆっくり・小回りに
export const BALLOONS = 3, LOSE = 2, TIMES = [120, 180, 300];

export class Flyer extends Racer {
  constructor(...a) { super(...a); this.hnd *= 1.24; this.yaw = 0; this.kv = V(); this.bal = BALLOONS; this.pt = this.pops = this.falls = 0; this.ram = 0; this.pullT = 0; this.lock = null; this.lkT = 0; this.bv = Array.from({ length: 5 }, () => V()); }
  get live() { return !this.done && !(this.resc > 0); }
  frame() { const f = this.f; f.p = this.p; (f.t ||= V()).set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); (f.u ||= V()).copy(UP); (f.r ||= V()).crossVectors(f.t, f.u); f.w = f.h = 99; f.k = 0; this.psi = 0; this.setDir(); }
  // ---- 通信相手 ---- 届いた最後の状態から「いま」の位置を予測し、なめらかに追いつく
  follow(dt) {
    const R = this.race, q = this.nq; for (const k of ['bT', 'spin', 'inv', 'star', 'shield', 'freeze', 'rew', 'ghost', 'train', 'mochi', 'bolt', 'shrink', 'trick', 'cast', 'ram', 'resc', 'fog', 'slow', 'missT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (q) {
      const age = clamp(R.t - q.t, 0, .45), tp = (this.tp ||= V()).copy(q.p).addScaledVector(q.vel, age), d = tp.distanceTo(this.p); if (this.hold > R.t && d > 45) { this.frame(); return; } // 入れ替わりの知らせが相手に届くまでは待つ
      if (d > 40) { this.p.copy(tp); this.yaw = q.yaw; } else { this.p.addScaledVector(q.vel, dt).lerp(tp, 1 - Math.exp(-9 * dt)); this.yaw += q.yv * dt; this.yaw += wrap(q.yaw + q.yv * age - this.yaw) * (1 - Math.exp(-14 * dt)); } if (!(this.resc > 0)) R.keep(this.p);
      this.th = damp(this.th, q.th, 12, dt); this.v = damp(this.v, q.v, 12, dt); this.steer = damp(this.steer, q.steer, 12, dt); this.dr = q.dr; this.lvl = q.lvl;
    } this.frame(); if (this.live) R.passBy(this);
  }
  // 抜けた人の走者を、この端末のCPUが引き継ぐ
  takeover(cpu) { this.remote = false; this.own = 0; this.cpu = cpu; this.nq = this.nl = null; this.kv.set(0, 0, 0); this.hist = []; this.rew = this.freeze = this.pullT = 0; this.spA ??= Math.atan2(this.p.x, this.p.z); this.spw = null; if (this.bal < 1 && !(this.resc > 0)) this.resc = 1.4; }
  // ふちに近い場所から、真ん中を向いて始める
  spot(a, y = 0) { const R = this.race, p = V(Math.sin(a) * R.def.R * .8, MID + y, Math.cos(a) * R.def.R * .8); R.free(p, 13); return p; }
  spawn(a, y = 0) { this.p.copy(this.spot(a, y)); this.yaw = Math.atan2(-this.p.x, -this.p.z); this.th = 0; this.kv.set(0, 0, 0); this.hist.length = 0; this.frame(); }
  hit(src, o = {}) { if (!this.live || this.race.state !== 'race') return false; const ok = super.hit(src, o); if (ok) this.race.pop(this, src); return ok; }
  dash() { const n = this.fe; super.dash(); if (this.fe < n) this.ram = 1.15; }
  // ふうせんが全部割れたとき：いちど落ちて、風の精に運ばれてもどる
  fall(a) { this.resc = 2.4; this.spA = a; this.spw = null; this.dr = this.drT = this.lvl = this.bT = this.cape = this.train = this.mochi = this.bolt = this.star = this.ghost = this.rew = this.freeze = this.slow = this.fog = this.shrink = this.ram = 0; this.lock = null; }
  update(dt, inp) {
    const R = this.race, def = R.def; if (R.state === 'count') { this.hover(dt, inp); return; }
    for (const k of ['inv', 'star', 'shield', 'slow', 'fog', 'ghost', 'train', 'mochi', 'bolt', 'shrink', 'cast', 'missT', 'freeze', 'ram', 'pullT', 'trick']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.resc > 0) {
      const was = this.resc; this.resc -= dt; if (this.resc > 1.5) { this.spin = Math.max(.01, this.spin - dt); this.p.y -= (2.4 - this.resc) * 26 * dt; } else { if (was > 1.5) this.spin = 0; const a = this.spA; this.p.lerp(this.spw ||= this.spot(a), 1 - Math.exp(-4.5 * dt)); this.yaw += wrap(a + Math.PI - this.yaw) * (1 - Math.exp(-5 * dt)); this.th = 0; }
      if (this.resc <= 0) { this.resc = 0; this.bal = BALLOONS; this.v = this.top * .6; this.inv = 3; this.spin = 0; this.spawn(this.spA); R.on('back', this); } this.frame(); return;
    }
    if (this.rew > 0) { this.rew -= dt; if (this.hist.length > 1) { this.hbk = (this.hbk || 0) + dt * 15; while (this.hbk >= 1 && this.hist.length > 1) { this.hist.pop(); this.hbk--; } const h = this.hist.at(-1); this.p.lerp(v1.set(h[0], h[1], h[2]), 1 - Math.exp(-14 * dt)); this.yaw += wrap(h[3] - this.yaw) * .2; this.v = this.top * .6; } if (this.rew <= 0) this.inv = 1.2; this.frame(); return; }
    if ((this.hT += dt) > .1) { this.hT = 0; this.hist.push([this.p.x, this.p.y, this.p.z, this.yaw]); if (this.hist.length > 40) this.hist.shift(); }
    const sd = this.freeze > 0 ? dt * .06 : dt; let st = clamp(inp.steer, -1, 1), pi = clamp(inp.pitch, -1, 1); if (this.spin > 0) { this.spin = Math.max(0, this.spin - sd); st = pi = 0; }
    if (this.pullT > 0) { v1.copy(this.pull).sub(this.p); st = clamp(wrap(this.yaw - Math.atan2(v1.x, v1.z)) * 4, -1.8, 1.8); pi = clamp(Math.atan2(v1.y, Math.hypot(v1.x, v1.z)) * 1.8, -1, 1); }
    this.steer = damp(this.steer, st, Math.abs(st) > Math.abs(this.steer) ? 11 : 15, sd); this.pit = damp(this.pit, pi, 10, sd);
    // ドリフト（レースと同じ）
    const canD = this.spin <= 0 && this.v > this.top * .4 && !this.train && this.freeze <= 0; if (inp.drift && canD && !this.dr && Math.abs(st) > .25) { this.dr = Math.sign(st); this.drT = 0; this.lvl = 0; R.on('drift', this); }
    if (this.dr) { this.drT += sd * (.75 + .55 * clamp(st * this.dr, -.4, 1)) * (.9 + .02 * this.ch.st[4]); const l = this.drT > DR[2] ? 3 : this.drT > DR[1] ? 2 : this.drT > DR[0] ? 1 : 0; if (l > this.lvl) { this.lvl = l; R.on('charge', this, l); } if (!inp.drift || !canD) { if (this.lvl && canD) { this.boost(DRB[this.lvl - 1], [1.26, 1.3, 1.34][this.lvl - 1]); R.on('mini', this, this.lvl); } this.dr = this.drT = this.lvl = 0; } }
    // 向き。ふちが近いときは、内がわへやさしく曲げる
    const spd = clamp(this.v / this.top, 0, 1.4), auth = smooth(0, .35, spd) * (1.06 - .1 * spd); let rate = this.steer * this.hnd; if (this.dr) rate = this.dr * this.hnd * (.95 + .7 * this.steer * this.dr); if (this.bolt > 0 || this.train > 0) rate *= 1.35; this.yawV = rate; this.yaw -= rate * auth * sd;
    const px = this.p.x, pz = this.p.z, rad = Math.hypot(px, pz) || 1, o = (Math.sin(this.yaw) * px + Math.cos(this.yaw) * pz) / rad, e = (rad - (def.R - 20)) / 20; if (e > 0 && o > -.1) { const side = Math.sign(wrap(this.yaw - Math.atan2(px, pz))) || 1; this.yaw += side * Math.min(1, e) * (1.1 + o) * (this.human && R.assist <= 0 ? .8 : 1.5) * sd; }
    const ey = (this.p.y - MID) / def.H; let tp = this.pit * .78; if (tp * ey > 0 && Math.abs(ey) > .72) tp *= clamp((1.04 - Math.abs(ey)) / .32, 0, 1); this.th = damp(this.th, tp, 7, sd);
    // 速さ
    const bst = this.bT > 0, free = bst || this.star > 0 || this.safe && this.inv <= 0; if (bst) this.bT -= sd; else this.bK = 1.2; let vt = this.top * (1 + .0055 * this.fe) * (bst ? this.bK : 1) * (this.star > 0 ? 1.2 : 1) * (this.train > 0 ? 1.55 : 1) * (this.bolt > 0 ? 1.4 : 1) * (this.mochi > 0 ? 1.18 : 1) * (this.ghost > 0 ? 1.12 : 1);
    if (this.slow > 0 && !free) vt *= this.slowK; if (this.shrink > 0) vt *= .8; vt *= 1 - this.dir.y * .1; vt *= 1 - .035 * Math.abs(this.steer) * (this.dr ? 0 : 1); if (this.done) vt *= .5; if (this.spin > 0) vt *= .4; this.v += (vt - this.v) * (1 - Math.exp(-(this.v > vt ? 1.6 : bst || this.train || this.bolt ? 5 : this.acc * 1.3) * sd));
    this.frame(); this.p.addScaledVector(this.dir, this.v * sd).addScaledVector(this.kv, sd); this.kv.multiplyScalar(Math.exp(-3.4 * sd)); if (R.edge(this.p) > 0) { R.keep(this.p); this.kv.multiplyScalar(.5); }
    if (this.live) R.touchAll(this, dt); this.frame();
    if ((this.lkT -= dt) < 0) { this.lkT = .1; const k = AIM[this.items[0]]; this.lock = k ? R.items.aim(this, k, inp.back) : null; }
    if (inp.dashP) this.dash(); if (inp.swapP) this.swap();
    if (this.roul > 0) { this.roul -= dt; if (inp.itemP && this.roul < 1) this.roul = 0; if (this.roul <= 0) { this.roul = 0; this.items.push(R.items.draw(this)); this.holdT = 0; R.on('got', this); } } else if (inp.itemP && this.items.length && this.spin <= 0 && this.freeze <= 0 && !this.train && !this.done) { R.items.use(this, inp.back || inp.thr); }
    this.holdT += dt;
  }

  // ---- CPU ----
  think(dt, inp) {
    const R = this.race, C = this.cpu || R.cpu, a = this.ai, I = R.items; inp.driftP = inp.itemP = inp.swapP = inp.dashP = inp.back = inp.brake = inp.drift = false; if (!this.live || R.state !== 'race') { inp.steer = inp.pitch = 0; return; } a.t -= dt; a.use -= dt; const G = a.g ||= V(), foe = a.foe;
    if (C.expert) return battleInput(this, dt, inp, AIM, MID);
    if (a.t <= 0) { // 次に向かう場所を決める
      a.t = lerp(.5, .16, C.smart) + Math.random() * .15; const turn = p => Math.abs(wrap(this.yaw - Math.atan2(p.x - this.p.x, p.z - this.p.z))); let best = null, bs = 1e9; for (const o of I.foes(this)) { if (o.ghost > 0) continue; const s = o.p.distanceTo(this.p) * (o.rank === 1 ? .85 : 1) + turn(o.p) * 26 + (o.safe ? 70 : 0) + (o === foe ? -25 : 0); if (s < bs) { bs = s; best = o; } } a.foe = best;
      a.box = null; if (this.roul <= 0 && this.items.length < (C.smart > .5 ? 2 : 1)) { bs = 1e9; for (const o of R.rings) { if (o.type !== 'item' || o.off > 0 || a.no === o && R.time < a.noT) continue; const s = o.p.distanceTo(this.p) + turn(o.p) * 24 + ((o.idx * 37 + this.slot * 23) % 50) * (1 - C.pick * .6); if (s < bs) { bs = s; a.box = o; } } }
      a.fe = null; if (!a.box && this.fe < DASH && C.pick > .3 && (!best || best.p.distanceTo(this.p) > 55)) { bs = 60; for (const o of R.feathers) if (o.off <= 0) { const s = o.p.distanceTo(this.p) + turn(o.p) * 24; if (s < bs) { bs = s; a.fe = o; } } }
      if (a.box !== a.bx0) { a.bx0 = a.box; a.bxT = R.time; } else if (a.box && R.time - a.bxT > 7) { a.no = a.box; a.noT = R.time + 5; a.box = null; } a.dOK = Math.random() < C.drift; a.jx = (Math.random() - .5) * C.err; a.flee = I.foes(this).find(o => (o.star > 0 || o.mochi > 0 || o.train > 0 || o.bolt > 0) && o.p.distanceTo(this.p) < 60 && Math.random() < .3 + C.dodge); if (this.star > 0 || this.mochi > 0 || this.train > 0 || this.bolt > 0) { a.flee = null; a.box = null; }
    }
    const f = a.foe; if (a.flee) G.copy(this.p).multiplyScalar(2).sub(a.flee.p); else if (a.box) G.copy(a.box.p); else if (a.fe) G.copy(a.fe.p); else if (f) G.copy(f.p).addScaledVector(f.dir, f.v * Math.min(1.2, f.p.distanceTo(this.p) / 110)); else G.set(0, MID, 0); if (a.flee && R.edge(G) > 0) G.set(G.x * .5, MID, G.z * .5);
    const dx = G.x - this.p.x, dz = G.z - this.p.z, h = Math.hypot(dx, dz) || 1, err = wrap(this.yaw - Math.atan2(dx, dz)) + a.jx * .5, turnR = this.v / this.hnd; let s = clamp(err * 2.6, -1, 1), p = clamp(Math.atan2(G.y - this.p.y, h) / .78 * 1.5, -1, 1); const tight = h < 2 * turnR * Math.abs(Math.sin(err)); if (tight && a.box) s *= C.drift > .5 && Math.abs(err) < 1.9 ? 1 : .15;
    if (this.dr ? Math.abs(err) > .3 && Math.sign(err) === this.dr || this.lvl < 1 && this.drT < .4 : a.dOK && Math.abs(err) > .75 && Math.abs(s) > .5) inp.drift = true;
    // 島や柱をよける
    for (const o of R.solids) { const y = this.p.y; if (o.own === this || y < o.y0 - o.r - 3 || y > o.y1 + o.r + 3) continue; const ox = o.x - this.p.x, oz = o.z - this.p.z, al = ox * this.f.t.x + oz * this.f.t.z, lat = ox * this.f.r.x + oz * this.f.r.z, look = C.sight * .5 + 14; if (al < -2 || al > look + o.r || Math.abs(lat) > o.r + 4) continue; const k = 1 - clamp((al - o.r) / look, 0, .8), top = o.y1 + o.r - y, bot = y - o.y0 + o.r; if (Math.min(top, bot) < 9 && Math.abs(lat) < o.r * .7) p = top < bot ? 1 : -1; else s = clamp(s * .2 - (Math.sign(lat) || 1) * 1.6 * k, -1, 1); }
    for (const o of R.hazards) { v1.copy(o.p).sub(this.p); const d = v1.length(); if (d < 26 && v1.dot(this.dir) > 0 && (o.slot0 ??= Math.random(), Math.random() < C.dodge)) s = v1.dot(this.f.r) > 0 ? -1 : 1; }
    if (this.missT > 0 && this.missG != null && C.dodge > .4 && this.missG < 60) { s = clamp(s + Math.sin(R.time * 5 + this.slot) * C.dodge, -1, 1); if (this.fe >= DASH && this.missG < 26 && Math.random() < C.dodge * dt * 5) inp.dashP = true; }
    if (this.fog > 0) s = clamp(s + Math.sin(R.time * 3 + this.slot) * .5, -1, 1); inp.steer = s; inp.pitch = p;
    // アイテム
    if (this.fe >= DASH && f && a.use < 0) { v1.copy(f.p).sub(this.p); const d = v1.length(); if (d < 30 && d > 5 && v1.dot(this.dir) / d > .95 && !f.safe && Math.random() < C.smart * dt * 4) inp.dashP = true; }
    if (!this.items.length || this.roul > 0) return; if (this.holdT < dt * 2) a.use = (.5 + Math.random() * 1.4) * C.use; if (a.use > 0 || this.spin > 0) return; const late = a.use < -9, n = d => I.near(this, d).filter(o => !(o.inv > 0)).length, L = this.lock, cone = k => { if (!L || L.safe && !late) return false; v1.copy(L.p).sub(this.p); const d = v1.length(); return d < k * (.6 + .4 * C.smart) && v1.dot(this.dir) / d > .93; };
    const uni = () => { switch (this.ch.id) { case 1: return this.bal < 3 && n(150) > 0 || n(120) > 1; case 5: case 11: case 12: return n(60) > 0; case 10: return n(110) > 1; case 16: return I.near(this, 85).some(o => v1.copy(o.p).sub(this.p).normalize().dot(this.dir) > .62); case 7: return !!I.near(this, 70).find(o => v1.copy(o.p).sub(this.p).normalize().dot(this.dir) > .8); case 13: case 14: return !!I.near(this, 120).find(o => v1.copy(o.p).sub(this.p).normalize().dot(this.dir) > (this.ch.id === 14 ? .95 : .8)); default: return n(220) > 0; } };
    const ok = it => { switch (it) { case 'shot': return cone(105); case 'bomb': return cone(100); case 'homing': return !!L && !(L.safe && !late); case 'hook': return cone(130); case 'trap': case 'fake': return I.near(this, 55).some(o => v1.copy(o.p).sub(this.p).dot(this.dir) < 0) || a.use < -4; case 'shield': return this.missT > 0 || a.use < -5; case 'star': return n(70) > 0; case 'bell': return n(92) > 1; case 'steal': return n(125) > 0; case 'boost': return n(45) > 0 && f && v1.copy(f.p).sub(this.p).normalize().dot(this.dir) > .92; case 'uni': return uni(); default: return true; } };
    if (ok(this.items[0]) || late) { inp.itemP = true; a.use = (.6 + Math.random()) * C.use; } else if (this.items.length > 1 && a.use < -1 && Math.random() < C.smart * dt * 3 && this.items[1] !== 'fog' && ok(this.items[1])) { inp.swapP = true; a.use = -.4; }
  }
}

export class Battle extends Race {
  constructor(app, def, lv) { super(app, def, lv); this.bt = true; this.ta = false; this.vis = 2e5; this.cls = { k: SPD }; this.limit = TIMES[app.save.btT ?? 1] || 180; this.left = this.limit; this.trains = []; }
  async build(ids, playerId, chars, onProg, ros) {
    if (ros) { this.net = this.app.net; this.rid = this.net.rid; this.t = -1; this.limit = this.left = TIMES[this.net.cfg.btT]; }
    const { scene, def } = this, th = def.th; this.track = rim(def); scene.fog = new THREE.Fog(th.fog, th.fogN, th.fogF); const sun = new THREE.DirectionalLight(th.sun, Math.PI * th.sunI); sun.position.set(...th.sunDir).multiplyScalar(100); this.sunDir = V(...th.sunDir).normalize(); this.sun = sun; scene.add(sun, sun.target, new THREE.HemisphereLight(th.skyL, th.gndL, Math.PI * th.hemi)); TOON.uRimCol.value.set(th.rim);
    this.view(); this.fx = new Fx(scene); this.items = new BItems(this); this.gimmicks(); this.racers = ids.map((id, i) => this.enlist(new Flyer(this, chars[id], i, ros ? i === playerId : id === playerId), ros?.[i])); this.human = this.racers.find(r => r.human); await this.crew(onProg); for (const r of this.racers) if (r.name && !r.human) this.plate(r);
    const n = this.racers.length; this.racers.forEach((r, i) => { r.idx = i; r.spawn(i / n * 6.2832 + .2, i % 2 ? 6 : -6); }); this.c.yaw = this.human.yaw; this.balloons(); this.marks();
    if (Q.res > 2) this.lod(); this.shadows(); this.state = 'intro'; this.introT = 0; this.updateRanks(); for (const r of this.racers) this.visual(r, .016); this.float(.016);
  }
  view() {
    if (this.world) { this.world.removeFromParent(); this.world.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) m?.dispose(); }); }
    const W = this.world = new THREE.Group(), { def, track: tr } = this; this.scene.add(W); this.decor = scenery(W, { ...def, id: def.land }, tr); W.add(shell(def)); const mat = toon({ vc: true, rim: .3, ramp: 'rock' });
    // 闘技場の中の島と柱
    this.cover = def.isles.map(([a, r, y, s, k], i) => { const g = tr.kinds[k % tr.kinds.length], m = new THREE.Mesh(g, mat), p = at([a, r, y]); g.computeBoundingBox(); m.position.copy(p); m.scale.setScalar(s); m.rotation.y = i * 1.7; W.add(m); return { p, s, b: g.boundingBox }; });
    if (def.pillars.length) { const h = def.H + 14, ps = [[new THREE.CylinderGeometry(4, 4, h * 2, seg(18)), '#efe0ea'], ...[-1, 1].map(k => [new THREE.CylinderGeometry(k > 0 ? 6.4 : 4.4, k > 0 ? 4.4 : 6.4, 5, seg(18)), '#ffd98a', M4.clone().makeTranslation(0, k * (h - 2), 0)]), ...[-.5, 0, .5].map(k => [new THREE.TorusGeometry(4.3, .55, seg(6), seg(24)).rotateX(Math.PI / 2), k ? '#ffd98a' : '#d83a5a', M4.clone().makeTranslation(0, k * h, 0)])], im = new THREE.InstancedMesh(merge(ps), mat, def.pillars.length); def.pillars.forEach((p, i) => { im.setMatrixAt(i, new THREE.Matrix4().setPosition(at(p))); }); im.frustumCulled = false; W.add(im); }
    W.updateMatrixWorld(true); this.gfx = Q.gfx; if (this.state !== 'load') this.shadows();
  }
  gimmicks() {
    const { def, scene } = this; this.rings = []; this.rotors = []; this.movers = []; this.hazards = []; this.feathers = [];
    for (const { p, s, b } of this.cover) this.solids.push({ x: p.x, z: p.z, y0: p.y - 2.5 * s, y1: p.y - 1.5 * s, r: Math.min(12, b.max.x * .9) * s * .92, top: 1 }, { x: p.x, z: p.z, y0: p.y + b.min.y * .72 * s, y1: p.y, r: 5 * s }, { x: p.x, z: p.z, y0: p.y, y1: p.y + Math.max(2, b.max.y * .8 - 4) * s, r: 4.5 * s });
    for (const q of def.pillars) { const p = at(q); this.solids.push({ x: p.x, z: p.z, y0: MID - 90, y1: MID + 90, r: 4.2 }); }
    const orb = new THREE.IcosahedronGeometry(1.9, det(1)); def.items.forEach((q, i) => { const g = boxObj(orb), p = at(q, g.position); g.scale.setScalar(1.25); this.free(p, 5); scene.add(g); this.rings.push({ type: 'item', idx: i, off: 0, obj: g, p, r: 6.4 }); });
    const [rg, cg] = ringG(); for (const q of def.boosts) { const g = ringObj('boost', rg, cg), p = at(q, g.position), a = (q[0] + q[3]) * Math.PI / 180; this.free(p, 7); g.scale.setScalar(1.3); g.lookAt(v1.copy(p).add(v2.set(Math.sin(a), 0, Math.cos(a)))); scene.add(g); this.rings.push({ type: 'boost', off: 0, obj: g, p, r: 6 }); }
    this.fIM = featherIM(); this.fIM.frustumCulled = false; scene.add(this.fIM); for (const [a, r, y, rad, n] of def.feathers) { const c = at([a, r, y]); for (let i = 0; i < n; i++) { const w = i / n * 6.2832, p = c.clone().add(v1.set(Math.sin(w) * rad, Math.sin(w * 2) * 2, Math.cos(w) * rad)); if (!this.block(p, 2)) this.feathers.push({ p, off: 0 }); } }
    for (const [a, r, y, yaw] of def.mills) { const g = new THREE.Group(), rot = new THREE.Group(), p = at([a, r, y], g.position); millObj(g, rot); g.add(rot); g.rotation.y = yaw; scene.add(g); this.rotors.push({ p, rot, n: V(Math.sin(yaw), 0, Math.cos(yaw)), rx: V(Math.cos(yaw), 0, -Math.sin(yaw)) }); this.solids.push({ x: p.x, z: p.z, y0: p.y - 95, y1: p.y - 30, r: 5 }); }
    def.mallows.forEach((q, i) => { const g = marshmallow(i), p = at(q, g.position); g.scale.setScalar(1.35); scene.add(g); this.movers.push({ p, obj: g, y0: p.y, i, sq: 0 }); }); for (const [r, a, y, w] of def.clouds) { const g = cloudObj(); g.scale.setScalar(1.5); scene.add(g); this.hazards.push({ r, a: a * Math.PI / 180, y: MID + y, w, obj: g, p: g.position, slot0: 0 }); }
  }
  free(p, r) { for (let i = 0; i < 12; i++) { const h = this.block(p, r); if (!h) break; p.addScaledVector(h.n, h.d + .5); } this.keep(p, r); } // 島や柱に埋まらない場所へずらす
  // ---- 闘技場の形 ----
  edge(p) { return Math.max(Math.hypot(p.x, p.z) - this.def.R, Math.abs(p.y - MID) - this.def.H); }
  edgeN(p, o) { const r = Math.hypot(p.x, p.z); return r - this.def.R > Math.abs(p.y - MID) - this.def.H ? o.set(-p.x / r, 0, -p.z / r) : o.set(0, p.y > MID ? -1 : 1, 0); }
  keep(p, m = 0) { const r = Math.hypot(p.x, p.z), R = this.def.R - m, H = this.def.H - m; if (r > R) { p.x *= R / r; p.z *= R / r; } p.y = clamp(p.y, MID - H, MID + H); return p; }
  block(p, r) { let b = null; for (const o of this.solids) { const x = p.x - o.x, z = p.z - o.z, q = o.r + r; if (x > q || x < -q || z > q || z < -q) continue; const y = p.y - clamp(p.y, o.y0, o.y1), d = Math.hypot(x, y, z); if (d < q && (!b || q - d > b.d)) b = { o, d: q - d, n: (this._n ||= V()).set(x, y, z).multiplyScalar(1 / (d || 1)) }; } return b; }
  open(a, b) { const d = a.distanceTo(b), n = Math.ceil(d / 7); for (let i = 1; i < n; i++) if (this.block(v3.lerpVectors(a, b, i / n), -1)) return false; return true; }
  near(p) { return this.human.p.distanceTo(p); }
  sound(n, s, r) { const p = s?.isVector3 ? s : r?.p; this.app.audio.at(n, p ? this.near(p) * .6 : 0); }
  shake(p, k) { this.trauma = Math.min(1, this.trauma + k * clamp(1 - this.near(p) / 120, 0, 1)); }
  standings() { return this.order; }
  updateRanks() { const L = [...this.racers].sort((a, b) => b.pt - a.pt || b.bal - a.bal || a.falls - b.falls || a.slot - b.slot); L.forEach((r, i) => { r.rank = i + 1; }); this.order = L; }
  // ふうせんが1つ割れる。割れたかどうかは持ち主の端末が決めて知らせる（nb=その知らせにある、のこりの数）。得点は部屋主が全員にそろえる
  pop(r, src, nb, ang) {
    const told = nb !== undefined; if (!told && (r.remote || !r.live)) return; const p = r.bv[clamp(told ? nb : r.bal - 1, 0, 4)]; this.fx.burst(p, { n: 18, color: [r.ch.col, 0xffffff], speed: 20, size: 1.5, life: .5, k: K.leaf, add: 0 }); this.fx.ball(p, new THREE.Color(r.ch.col).getHex(), .5, 3, .25); this.sound('pop', r.p, r); r.bal = told ? nb : r.bal - 1; if (src && src !== r) { src.pt++; src.pops++; }
    let A = ang || 0, best = -1; if (r.bal <= 0 && !told) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; v1.set(Math.sin(a) * this.def.R * .8, MID, Math.cos(a) * this.def.R * .8); const d = Math.min(...this.racers.filter(o => o !== r).map(o => o.p.distanceTo(v1))); if (d > best) { best = d; A = a; } }
    if (!told) this.net?.send('pop', { i: r.idx, a: src ? src.idx : -1, b: r.bal, A }); if (r.bal > 0) this.on('pop', r, src); else { r.falls++; const n = Math.min(LOSE, r.pt); r.pt -= n; r.fall(A); this.on('fall', r, src, n); } this.updateRanks(); this.net?.score();
  }
  // 通信相手が取った羽と宝玉を、こちらの画面でも消す
  passBy(r) { for (const o of this.rings) if (o.type === 'item' && o.off <= 0 && o.p.distanceTo(r.p) < o.r + .6) { o.off = 5; this.fx.burst(o.p, { n: 10, color: [0xffffff, 0xffe04a, 0x8fe8ff], speed: 16, size: 1.4, life: .5, k: K.star }); } for (const o of this.feathers) if (o.off <= 0 && o.p.distanceToSquared(r.p) < 10) o.off = 9; }
  // 走者 r がふれた物
  touchAll(r, dt) {
    const big = r.mochi > 0 ? 3 : 0, p = r.p; for (const o of this.rings) { if (o.off > 0 || o.p.distanceTo(p) > o.r + big) continue; if (o.type === 'item') { o.off = 5; this.fx.burst(o.p, { n: 16, color: [0xffffff, 0xffe04a, 0x8fe8ff, 0xffb0dc], speed: 16, size: 1.4, life: .5, k: K.star }); if (r.items.length < 2 && r.roul <= 0) { r.roul = 1.4; this.on('box', r); } } else if (this.time - (r.boostT || -9) > 1.2) { r.boostT = this.time; r.boost(1, 1.36); this.fx.ring(o.p, r.dir, 0xffd34d, 4, 9, .4); this.on('dash', r); } }
    for (const o of this.feathers) if (o.off <= 0 && o.p.distanceToSquared(p) < 10 + big * 8) { o.off = 9; if (r.fe < 10) r.fe++; if (r.human) { this.fx.burst(o.p, { n: 5, color: 0xffe88a, speed: 7, size: 1, life: .4, k: K.star }); this.on('feather', r); } }
    const h = this.block(p, 1.2 + big * .4); if (h && h.o.own !== r) { p.addScaledVector(h.n, h.d); const into = -r.dir.dot(h.n); if (into > 0) { r.kv.addScaledVector(h.n, 14 * into); if (Math.abs(h.n.y) < .8) { const s = Math.sign(h.n.dot(r.f.r)) || 1; r.yaw -= s * into * 3.2 * dt; } if (into > .35 && this.time - (r.bumpT || -9) > .6) { r.bumpT = this.time; r.v *= 1 - .5 * into; r.dr = 0; this.on('bump', r, into > .75); this.fx.burst(p, { n: 12, color: [0xffffff, 0xd8c8b0], speed: 15, size: 1.2, life: .5 }); } } }
    for (const o of this.rotors) { v1.copy(p).sub(o.p); const z = v1.dot(o.n), z0 = r.mz ?? z, x = v1.dot(o.rx), y = v1.y, d = Math.hypot(x, y); r.mz = z; if (z0 * z > 0 || Math.abs(z0 - z) > 15 || d > 23) continue; const an = Math.atan2(y, x); let hit = d < 3; for (let i = 0; i < 4; i++) { const a = an - (o.rot.rotation.z + i * Math.PI / 2); if (Math.cos(a) > 0 && Math.abs(Math.sin(a) * d) < 2.6) hit = true; } if (hit) { if (r.hit(null)) this.shake(p, .5); this.sound('clank', p); } else { r.boost(1, 1.36); this.on('gust', r); this.fx.ring(p, r.dir, 0xc8fff0, 2, 9, .45); } }
    for (const o of this.movers) { const d = o.p.distanceTo(p); if (d > 7.4 + big || this.time - (r.mwT || -9) < .6) continue; r.mwT = this.time; o.sq = 1; v1.copy(p).sub(o.p).normalize(); r.kv.addScaledVector(v1, 34); const s = v1.dot(r.f.r); r.yaw -= clamp(s, -1, 1) * .5; r.boost(.9, 1.36); this.fx.burst(p, { n: 14, color: [0xffffff, 0xff9ec8, 0xa8e4f5], speed: 15, size: 1.5, life: .5 }); this.on('mallow', r); }
    for (const o of this.hazards) if (o.p.distanceTo(p) < 6 + big && r.hit(null)) this.fx.bolt(o.p, p, 0xffe04a, .3);
  }
  collide() {
    const A = this.racers, pw = r => r.star > 0 || r.mochi > 0 || r.train > 0 || r.bolt > 0; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.remote && b.remote || !a.live || !b.live || a.ghost > 0 || b.ghost > 0 || a.rew > 0 || b.rew > 0) continue; const R = r => r.mochi > 0 ? 5 : r.train > 0 ? 5.5 : 1.7, d = a.p.distanceTo(b.p), rr = R(a) + R(b), facing = (x, y) => v2.copy(y.p).sub(x.p).normalize().dot(x.dir) > .3, ram = (x, y) => x.ram > 0 && facing(x, y); if (d > rr + (a.ram > 0 || b.ram > 0 ? a.remote || b.remote ? 2.6 : 1.4 : 0)) continue;
      v1.copy(a.p).sub(b.p).normalize(); if (d < .01) v1.set(1, 0, 0); const ka = pw(a) ? 3 : a.freeze > 0 ? 0 : ram(a, b) ? 2 : 1, kb = pw(b) ? 3 : b.freeze > 0 ? 0 : ram(b, a) ? 2 : 1; if (ka !== kb) { const [w, l, s] = ka > kb ? [a, b, -1] : [b, a, 1]; if (l.hit(w)) { l.freeze = 0; l.kv.addScaledVector(v1, s * 34); w.ram = 0; this.fx.burst(l.p, { n: 20, color: [w.ch.col, 0xffffff], speed: 24, size: 1.8, life: .6, k: K.star }); } continue; }
      if (ka === 0) continue; const T = a.wt + b.wt; for (const [r, s, w] of [[a, 1, b.wt], [b, -1, a.wt]]) if (!r.remote) { r.p.addScaledVector(v1, s * (rr - d) * .5); r.kv.addScaledVector(v1, s * 16 * w / T * 2); } if ((a.human || b.human) && this.t - (this.kn || 0) > .25) { this.kn = this.t; this.on('knock', a.human ? a : b); this.fx.burst(v2.copy(a.p).lerp(b.p, .5), { n: 8, color: 0xffffff, speed: 12, size: 1, life: .35, k: K.star }); } }
  }
  update(dt, input) {
    const N = this.net; this.clock(dt); const H = this.human, A = this.app; this.decor?.update(this.t); FXU.uT.value = this.t; TOON.uTime.value = this.t;
    if (this.state === 'intro') { if (N) this.introT = Math.max(0, this.t); else this.introT += dt; if (this.introT > (N ? 4.2 : 5) || !N && input.any && this.introT > .4) { this.state = 'count'; this.cnt = 3.6; A.onRace('count'); } } else if (this.state === 'count') { const a = Math.ceil(this.cnt); if (N) this.cnt = 7.8 - this.t; else this.cnt -= dt; const b = Math.ceil(this.cnt); if (a !== b && b >= 0 && b < 4) { A.hud.count(b); A.audio.play(b ? 'beep' : 'go'); } if (this.cnt <= 0) { this.state = 'race'; A.onRace('go'); for (const r of this.racers) { r.v = r.top * .3; r.inv = 1; } } }
    const go = this.state === 'race'; if (go && this.left > 0) { if (N) this.time = Math.max(0, this.t - 7.8); else this.time += dt; const a = Math.ceil(this.left); this.left = Math.max(0, this.limit - this.time); const b = Math.ceil(this.left); if (a !== b) { if (b === 30) this.on('last', H); else if (b > 0 && b <= 5) { A.hud.count(b); A.audio.play('beep'); } } if (this.left <= 0) { this.updateRanks(); for (const r of this.racers) { if (r.resc > 0) { r.resc = 0; if (!r.remote) r.spawn(r.spA); } r.done = true; r.time = this.time; r.spin = r.freeze = r.rew = r.fog = 0; r.dr = r.lvl = 0; } this.on('finish', H); } }
    for (const o of this.rings) { if (o.off > 0) o.off -= dt; o.obj.visible = o.off <= 0; if (o.type === 'item') { o.obj.rotation.y += dt * 1.3; o.obj.children[1].rotation.x += dt * 2; } else o.obj.children.forEach((c, i) => { if (i) c.material.opacity = .25 + .75 * Math.max(0, Math.sin(this.t * 9 - i * 1.1)); }); }
    this.feathers.forEach((o, i) => { if (o.off > 0) o.off -= dt; M4.compose(o.p, q1.setFromAxisAngle(UP, this.t * 2.6 + i * .5), v1.setScalar(o.off > 0 ? 0 : 1.15)); this.fIM.setMatrixAt(i, M4); }); this.fIM.count = this.feathers.length; this.fIM.instanceMatrix.needsUpdate = true;
    for (const o of this.rotors) o.rot.rotation.z = this.t * .8; for (const o of this.hazards) { const a = o.a + this.t * o.w; o.p.set(Math.sin(a) * o.r, o.y + Math.sin(this.t * .7 + o.a) * 5, Math.cos(a) * o.r); const h = this.block(o.p, 5); if (h) o.p.addScaledVector(h.n, h.d); o.obj.children[5].visible = Math.sin(this.t * 11 + o.a) > -.3; }
    for (const o of this.movers) { o.p.y = o.y0 + Math.sin(this.t * 1.5 + o.i) * 2; o.sq = Math.max(0, o.sq - dt * 1.6); const k = .05 * Math.sin(this.t * 3.4 + o.i) + .34 * o.sq * Math.cos(o.sq * 18); o.obj.children[0].scale.set(1 + k, 1 - k, 1 + k); }
    for (const r of this.racers) { if (r.remote) { r.follow(dt); continue; } const I = r.inp ||= { steer: 0, pitch: 0, drift: false }; if (r.human && !r.done && !A.bot) Object.assign(I, input); else if (this.state !== 'intro') r.think(dt, I); if (this.state !== 'intro') r.update(dt, I); }
    if (go) { if (this.left > 0) this.collide(); this.items.update(dt); if (this.stopT > 0) this.stopT -= dt; } for (const r of this.racers) this.visual(r, dt); this.float(dt); this.fx.update(dt); this.camera(dt, input); this.point();
  }
  // ---- ふうせんと目印 ----
  balloons() {
    const g = merge([[new THREE.SphereGeometry(1, seg(16), seg(12)), '#ffffff', M4.clone().makeScale(1, 1.18, 1)], [new THREE.ConeGeometry(.24, .32, 6), '#ffffff', M4.clone().makeTranslation(0, -1.28, 0)]]), n = this.racers.length * 5, m = this.bIM = new THREE.InstancedMesh(g, toon({ vc: true, rim: .7 }), n), s = this.sIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.045, .045, 1, 4).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n), c = new THREE.Color(); m.frustumCulled = s.frustumCulled = false; this.racers.forEach((r, i) => { for (let k = 0; k < 5; k++) m.setColorAt(i * 5 + k, c.set(k % 2 ? r.ch.col2 : r.ch.col)); }); this.scene.add(m, s);
  }
  float(dt) { // 背中のふうせん。少しおくれてついてくる
    const Z = V(0, 0, 0); this.racers.forEach((r, i) => { const S = r.sizeK, show = r.m.root.visible && !(r.train > 0) && !(r.resc > 1.5); for (let k = 0; k < 5; k++) { const on = show && k < r.bal, n = i * 5 + k, q = r.bv[k], me = r.human && !r.done, w = (k - (r.bal - 1) / 2) * .62, d = v1.copy(r.p).addScaledVector(r.dir, -1.5 * S).addScaledVector(UP, 1 * S), t = v2.copy(d).addScaledVector(r.f.r, Math.sin(w) * 2.7 * S).addScaledVector(UP, (1.9 + Math.cos(w) * 1) * S + Math.sin(this.t * 2.4 + k + i) * .15).addScaledVector(r.dir, -.9 * S); if (me) t.copy(r.p).addScaledVector(r.f.r, w * 2.5 * S).addScaledVector(UP, (1.75 - Math.abs(w) * .55) * S + Math.sin(this.t * 2.4 + k) * .08).addScaledVector(r.dir, -1.1 * S); if (q.distanceToSquared(t) > 160) q.copy(t); else q.lerp(t, 1 - Math.exp(-(9 + r.v * .22) * dt)); const L = v3.copy(q).sub(d).length() || 1; q2.setFromUnitVectors(UP, v3.multiplyScalar(1 / L)); M4.compose(q, q2, on ? ONE.setScalar((me ? .5 : 1.08) * Math.sqrt(S)) : Z); this.bIM.setMatrixAt(n, M4); M4.compose(d, q2, on ? ONE.set(1, Math.max(.1, L - (me ? .6 : 1.3) * S), 1) : Z); this.sIM.setMatrixAt(n, M4); } }); this.bIM.instanceMatrix.needsUpdate = this.sIM.instanceMatrix.needsUpdate = true;
  }
  marks() { // 遠くの相手の顔と、ねらいの輪
    const sp = (d, o = {}) => { const c = document.createElement('canvas'); c.width = c.height = 128; d(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthTest: false, depthWrite: false, sizeAttenuation: false, ...o })); s.renderOrder = 8; s.visible = false; this.scene.add(s); return s; };
    for (const r of this.racers) if (!r.human) { r.mk = sp(() => { }); const im = new Image(); im.onload = () => { const g = r.mk.material.map.image.getContext('2d'), w = Math.min(im.naturalWidth, im.naturalHeight); g.fillStyle = '#1c2350'; g.beginPath(); g.moveTo(44, 96); g.lineTo(84, 96); g.lineTo(64, 126); g.fill(); g.beginPath(); g.arc(64, 54, 53, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(64, 54, 46, 0, 7); g.clip(); g.fillStyle = r.ch.col; g.fillRect(0, 0, 128, 128); g.drawImage(im, (im.naturalWidth - w) / 2, (im.naturalHeight - w) * .08, w, w, 18, 8, 92, 92); g.restore(); r.mk.material.map.needsUpdate = true; }; im.src = `assets/icon/${r.ch.id}.webp`; }
    this.ret = sp(g => { g.translate(64, 64); for (const [c, w] of [['#1c2350', 15], ['#ffd34d', 8]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, 48, i * 1.5708 + .35, i * 1.5708 + 1.22); g.stroke(); } } });
  }
  point() { const H = this.human, on = this.state !== 'intro' && !H.done; for (const r of this.racers) if (r.mk) { const d = r.p.distanceTo(this.cam.position), s = r.mk; s.visible = on && d > 34 && r.live && !(r.ghost > 0); if (!s.visible) continue; const k = clamp(1.15 - d / 420, .6, 1) * .1; s.scale.set(k, k, 1); s.position.copy(r.p).addScaledVector(UP, 5 + d * .028); s.material.opacity = clamp((d - 34) / 16, 0, .95); } const L = on && H.live ? H.lock : null; this.ret.visible = !!L; if (L) { this.ret.position.copy(L.p); const k = .13 * (1 + .07 * Math.sin(this.t * 9)); this.ret.scale.set(k, k, 1); this.ret.material.rotation = this.t * 1.5; } }
  camera(dt, input) {
    const r = this.human, f = r.f, c = this.c, cam = this.cam, go = this.state === 'race'; if (r.freeze > 0) dt *= .4; const boost = r.bT > 0 || r.train > 0 || r.bolt > 0 || r.star > 0, sp = clamp(r.v / 70, 0, 1.7);
    c.yaw += wrap(r.yaw - c.yaw) * (1 - Math.exp(-(r.dr ? 4.6 : 6.5) * dt)); c.th = damp(c.th, r.th * .7, 7, dt); c.d = damp(c.d, r.train > 0 ? 17 : r.mochi > 0 ? 15 : boost ? 10.6 : 9.2, 5, dt); c.roll = damp(c.roll, -(r.steer * .07 + r.dr * .06), 6, dt); c.back = input.back && !r.done ? 1 : 0; c.fov = damp(c.fov, go ? 72 + sp * 8 + (boost ? 10 : 0) : 68, 5, dt); c.h = damp(c.h || 0, r.train > 0 ? 7 : 0, 4, dt);
    const yaw = c.yaw + (c.back ? Math.PI : 0) + (r.done ? Math.PI + Math.sin(this.t * .3) * .5 : 0), th = c.back || r.done ? 0 : c.th; v1.set(Math.sin(yaw) * Math.cos(th), Math.sin(th), Math.cos(yaw) * Math.cos(th)); const h = r.done ? 1.6 : 3.4 + (c.d - 9.2) * .22 + c.h; const d = c.d * (r.done ? .8 : 1);
    cam.position.copy(r.p).addScaledVector(v1, -d).addScaledVector(UP, h); for (let i = 0; i < 3; i++) { const b = this.block(cam.position, 1.4); if (!b) break; cam.position.addScaledVector(b.n, b.d); } // 島の中に入らないように、外へ押し出す
    v2.copy(r.p).addScaledVector(v1, r.done ? 0 : 14).addScaledVector(UP, r.done ? .3 : 1.7);
    if (this.state === 'intro') { const k = smooth(0, 1, this.introT / (this.net ? 4.2 : 5)), a = r.yaw + Math.PI + (1 - k) * 2.6, q = lerp(this.def.R * .98, this.def.R * .8 + 10, k); cam.position.lerp(v3.set(Math.sin(a) * q, MID + lerp(this.def.H * 1.5, 4, k), Math.cos(a) * q), 1); v2.lerp(v3.set(0, MID - 6, 0), 1 - k * k); cam.up.copy(UP); } else cam.up.copy(UP).applyAxisAngle(v1, -c.roll); cam.lookAt(v2);
    this.camEnd(dt, r, sp, boost, go); this.dot.visible = r.live && this.state !== 'intro'; this.dot.position.set(r.p.x, MID - this.def.H - 1.6, r.p.z); this.dot.scale.setScalar(1.6);
  }
  dispose() { for (const s of [this.ret, ...(this.racers || []).map(r => r.mk)]) if (s) { s.material.map.dispose(); s.material.dispose(); } super.dispose(); }
}
