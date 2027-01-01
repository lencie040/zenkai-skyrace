// アイテムと、キャラクターごとの固有アイテム
import * as THREE from '../lib/three.module.min.js?v=1.15.0';
import { ITEMS } from './chars.js?v=1.15.0';
import { clamp, damp, mod, lerp } from './track.js?v=1.15.0';
import { K, matAdd } from './fx.js?v=1.15.0';
import { toon } from './model.js?v=1.15.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), v0 = V(), M4 = new THREE.Matrix4();
const starShape = (r, n = 5, k = .5) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + Math.PI / 2, q = i % 2 ? r * k : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ExtrudeGeometry(s, { depth: r * .25, bevelEnabled: true, bevelSize: r * .08, bevelThickness: r * .08, bevelSegments: 1 }).center(); };
export const makeTrain = (cars = 1, cols = ['#5fc4c6', '#ffd9ec', '#ffe08a']) => { // 夢の列車
  const g = new THREE.Group(), body = toon({ color: cols[0] }), pale = toon({ color: cols[1] }), gold = toon({ color: cols[2] }), win = new THREE.MeshBasicMaterial({ color: '#fff6c8' }), dark = toon({ color: '#3a3568' });
  for (let i = 0; i < cars; i++) {
    const c = new THREE.Group(), z = -i * 10.5, B = (w, h, l, m, x, y, zz) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); q.position.set(x, y, zz); c.add(q); return q; };
    B(5, 4.2, 9.4, i % 2 ? pale : body, 0, .6, 0); B(5.3, .5, 9.7, gold, 0, -1.3, 0); B(4.4, .7, 9.6, i % 2 ? body : pale, 0, 3, 0); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { B(.1, 1.5, 1.9, win, s * 2.53, 1, -2.8 + k * 2.8); const w = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .5, 14).rotateZ(Math.PI / 2), dark); w.position.set(s * 2.2, -2, -3 + k * 3); c.add(w); }
    if (!i) { const n = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 3.4, 20).rotateX(Math.PI / 2), gold); n.position.set(0, .5, 6); c.add(n); const h = new THREE.Mesh(new THREE.CylinderGeometry(.7, .5, 2, 12), dark); h.position.set(0, 3.3, 6.4); c.add(h); const st = new THREE.Mesh(starShape(1.3), new THREE.MeshBasicMaterial({ color: '#fff3a8' })); st.position.set(0, .7, 7.9); c.add(st); const l = new THREE.Mesh(new THREE.ConeGeometry(5, 26, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 13), matAdd('#fff3a8', .13)); l.position.set(0, .7, 7.6); c.add(l); }
    c.position.z = z; g.add(c); g.userData.cars ||= []; g.userData.cars.push(c);
  } return g;
};
export const makeTree = () => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.6, 26, 9), toon({ color: '#8a5a38', ramp: 'rock' })); g.add(t); for (const [x, y, z, r, c] of [[0, 13, 0, 6.4, '#6fbf4a'], [-4, 10, 1, 4.4, '#8cd45a'], [4, 10.5, -1, 4.6, '#5aa843'], [0, 9.5, 4, 4, '#8cd45a'], [0, 16.5, -1, 4, '#a5e06a']]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), toon({ color: c })); m.position.set(x, y, z); g.add(m); } return g; };
export const makePumpkin = r => { const g = new THREE.Group(), m = toon({ color: '#f07f22' }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, s = new THREE.Mesh(new THREE.SphereGeometry(r * .62, 12, 10), m); s.scale.y = 1.25; s.position.set(Math.cos(a) * r * .42, 0, Math.sin(a) * r * .42); g.add(s); } const y = new THREE.MeshBasicMaterial({ color: '#fff08a' }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(r * .18, r * .3, 3), y); e.position.set(s * r * .32, r * .2, -r * .98); g.add(e); } const mo = new THREE.Mesh(new THREE.BoxGeometry(r * .7, r * .13, r * .1), y); mo.position.set(0, -r * .2, -r * .98); g.add(mo); const st = new THREE.Mesh(new THREE.CylinderGeometry(r * .1, r * .16, r * .5, 7), toon({ color: '#5a7a3a' })); st.position.y = r * .9; g.add(st); return g; };

// ほうき星：とがった目の星。後ろに光の尾を引く
export const makeComet = ch => {
  const g = new THREE.Group(), h = new THREE.Group(), st = new THREE.Mesh(starShape(2.7, 5, .56), toon({ color: '#ffd84d', emissive: '#ffb020', ei: .35 })), dark = new THREE.MeshBasicMaterial({ color: '#1c2350' }), wh = new THREE.MeshBasicMaterial({ color: '#ffffff' }); h.add(st);
  for (const z of [1, -1]) for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.36, 12, 10), z > 0 ? dark : toon({ color: ch.col })); e.scale.set(1, z > 0 ? 1.7 : 1, .5); e.position.set(s * .66, .2, z * .62); h.add(e); if (z < 0) continue; const w = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), wh); w.position.set(s * .66 + .08, .5, .8); h.add(w); const b = new THREE.Mesh(new THREE.BoxGeometry(.8, .17, .15), dark); b.position.set(s * .7, 1, .62); b.rotation.z = s * .38; h.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, .14, 6, 40), matAdd(ch.col2, .9)), halo = new THREE.Mesh(new THREE.SphereGeometry(3.3, 18, 12), matAdd(ch.col, .1)), T = [[1.7, 6.5, ch.col, .34], [1.05, 5, '#ffb84d', .42]].map(([r, l, c, o]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 18, 1, true).rotateX(-Math.PI / 2).translate(0, -.5, -l / 2 - .5), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); g.add(m); return m; });
  g.add(h, ring, halo); g.userData = { h, ring, T }; return g;
};
// ほうき星が出る確率。キャラクターに関係なく、後ろの半分だけ（8人なら5位から）。後ろほど出やすい
const LOW = k => k < .55 ? 0 : lerp(.05, .2, clamp((k - .57) / .43, 0, 1));

export class Items {
  constructor(race) { this.race = race; this.ents = []; this.uniT = 0; this.gHoming = starShape(1.1); this.gShot = new THREE.TorusKnotGeometry(.8, .28, 40, 6, 2, 3); }
  // 走者 q と、いま計算している道の上の点 s との差。別の道にいるときは、とても遠いことにする
  away(q, s) { const tr = this.race.track; return tr.same(q.s, q.br, s, tr.cur) ? tr.gap(q.s, s) : 1e6; }
  uniQuiet() { return this.race.time > this.uniT; }
  draw(r) {
    const R = this.race, n = R.racers.length, k = n > 1 ? (r.rank - 1) / (n - 1) : .5, W = w => k < .5 ? lerp(w[0], w[1], k * 2) : lerp(w[1], w[2], k * 2 - 1);
    if (n > 1 && !r.items.includes('comet') && Math.random() < LOW(k)) return 'comet';
    if (r.uniMiss >= 2 && !r.items.includes('uni')) { r.uniMiss = 0; return 'uni'; } // 3回に1回は必ず固有アイテム
    const L = r.ch.pool.filter(i => !(r.items.includes(i) && (i === 'star' || i === 'triple'))).map(i => [i, W(ITEMS[i].w)]), tot = L.reduce((a, b) => a + b[1], 0); L.push(['uni', r.items.includes('uni') ? 0 : tot * W([.14, .24, .34])]);
    let q = Math.random() * L.reduce((a, b) => a + b[1], 0); for (const [i, w] of L) if ((q -= w) <= 0) { r.uniMiss = i === 'uni' ? 0 : r.uniMiss + 1; return i; } return L[0][0];
  }
  use(r, back) {
    const R = this.race, it = r.items[0]; if (it === 'triple') { r.tri = (r.tri ?? 3) - 1; if (r.tri <= 0) { r.items.shift(); r.tri = undefined; } } else r.items.shift(); r.holdT = 0;
    if (!R.net) return this.fire(r, it, back); const e = this.ev = this.note(r, { it, bk: back ? 1 : 0 }); this.fire(r, it, back); this.ev = null; delete e.n; R.net.send('use', e);
  }
  // ---- オンライン ---- 使った瞬間の状態と、ねらった相手を全員に知らせ、それぞれの画面で同じことを起こす
  note(r, o) { return { i: r.idx, id: this.race.net.evId(), st: [r.prog, r.x, r.y, r.psi, r.th, r.v, this.race.t], ...o }; }
  replay(k, r, d) {
    const R = this.race, [prog, x, y, psi, th, v, t] = d.st, keep = [r.prog, r.x, r.y, r.psi, r.th, r.v], n0 = this.ents.length, out = r.out; R.track.cur = r.br | 0; if (!out) { r.prog = prog; r.s = mod(prog, R.track.L); r.x = x; r.y = y; R.track.at(r.s, r.f); r.psi = psi; r.th = th; r.v = v; R.track.pos(r.s, x, y, r.p); }
    this.ev = d; d.n = 0; R.track.cur = r.br | 0; try { if (k === 'refl') this.reflect(r, R.racers[d.tg]); else this.fire(r, d.it, !!d.bk); } finally { this.ev = null; if (!out) { [r.prog, r.x, r.y, r.psi, r.th, r.v] = keep; r.s = mod(r.prog, R.track.L); R.track.at(r.s, r.f); R.track.pos(r.s, r.x, r.y, r.p); } R.track.cur = 0; }
    const late = clamp(R.t - t, 0, .4); for (const e of this.ents.slice(n0)) if (e.v) { e.s = mod(e.s + e.v * late, R.track.L); if (e.vx) { e.x += e.vx * late; e.y += e.vy * late; } }
  }
  pick(r, o) { const e = this.ev; if (!e) return o; if (r.remote) return this.race.racers[e.tg]; e.tg = o ? o.idx : -1; return o; }
  kill(id) { const e = this.ents.find(e => e.nid === id); if (!e) return; e.life = 0; this.race.fx.burst(e.obj.position, { n: 18, color: [e.col, 0xffffff], speed: 18, size: 1.6, life: .5, k: K.star }); }
  fire(r, it, back) { const tr = this.race.track, was = this.own; this.own = r; try { tr.on(r.br, () => this.fire1(r, it, back)); } finally { this.own = was; } }
  fire1(r, it, back) {
    const R = this.race, fx = R.fx; r.cast = .45; R.on('use', r, it); R.lull?.(r, it);
    const ahead = R.racers.filter(o => o !== r && !o.done && o.prog > r.prog);
    if (it === 'boost' || it === 'triple') r.boost(it === 'boost' ? 1.5 : 1.15, 1.36);
    else if (it === 'cape') { r.cape = 5; r.boost(.5, 1.25); fx.ring(r.p, r.dir, 0x7dffb8, 2, 9, .45); }
    else if (it === 'comet') this.comet(r); else if (it === 'hook') this.hook(r); else if (it === 'fake') this.fake(r); else if (it === 'gale') this.gale(r); else if (it === 'steal') this.steal(r); else if (it === 'bomb') this.bomb(r, back);
    else if (it === 'shield') r.shield = 12;
    else if (it === 'magnet') { r.fe = Math.min(10, r.fe + 5); r.mag = 8; }
    else if (it === 'star') { r.star = 7; r.v = Math.max(r.v, r.top * 1.1); }
    else if (it === 'bell') { R.flash('#fff3b0', .5); for (const o of ahead) { fx.bolt(o.p.clone().addScaledVector(o.f.u, 50), o.p, 0xffe04a, .5); if (o.hit(r, { t: .7, v: .5 })) { o.shrink = 4; } } }
    else if (it === 'fog') { for (const o of ahead) { if (o.star > 0) continue; o.fog = 6; fx.burst(o.p, { n: 14, color: [0xffffff, 0xcfd8f0], k: K.puff, add: 0, size: 5, speed: 7, life: 1.2 }); } R.on('fog', r, ahead); }
    else if (it === 'homing') this.homing(r, back); else if (it === 'shot') this.shot(r, back); else if (it === 'trap') this.trap(r);
    else if (it === 'uni') { this.uniT = R.time + 5; R.on('uni', r); this['u' + r.ch.id](r, ahead); }
  }
  add(e) { e.t = 0; e.br = this.race.track.cur; if (this.ev) e.nid = this.ev.id + ':' + (this.ev.n = (this.ev.n || 0) + 1); this.race.scene.add(e.obj); this.ents.push(e); return e; }
  target(r) { return this.race.racers.filter(o => o !== r && !o.done && o.prog > r.prog).sort((a, b) => a.prog - b.prog)[0]; }
  homing(r, back) {
    const m = new THREE.Group(), a = new THREE.Mesh(this.gHoming, toon({ color: r.ch.col, emissive: r.ch.col, ei: .5 })), h = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 8), matAdd(r.ch.col2, .25)); m.add(a, h);
    this.add({ type: 'homing', own: r, tg: this.pick(r, back ? null : this.target(r)), s: r.s + (back ? -5 : 5), x: r.x, y: r.y, v: back ? -40 : 122, r: 2.7, life: back ? 6 : 9, obj: m, spin: a, col: r.ch.col, hits: 1 });
  }
  shot(r, back) { const m = new THREE.Group(), a = new THREE.Mesh(this.gShot, toon({ color: '#69dba0', emissive: r.ch.col, ei: .35 })); m.add(a); this.add({ type: 'shot', own: r, s: r.s + (back ? -5 : 5), x: r.x, y: r.y, v: back ? -55 : 138, vx: back ? 0 : Math.sin(r.psi) * 138, vy: Math.sin(r.th) * 60, r: 2.8, life: 6, obj: m, spin: a, col: '#69dba0', hits: 1 }); }
  trap(r, s = r.s - 6, x = r.x, y = r.y, own = r) { const g = new THREE.Group(), m = toon({ color: '#8a7bd8', emissive: '#4a3aa8', ei: .3 }); for (const [a, b, c, q] of [[0, 0, 0, 1.7], [1.6, -.2, 0, 1.2], [-1.6, -.2, 0, 1.2], [.6, .9, 0, 1.2], [-.7, .7, .4, 1.1]]) { const h = new THREE.Mesh(new THREE.SphereGeometry(q, 14, 10), m); h.position.set(a, b, c); g.add(h); } for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe04a' })); e.position.set(q * .6, .1, -1.6); g.add(e); } this.add({ type: 'trap', own, s, x, y, v: 0, r: 3, life: 40, obj: g, arm: .5, col: '#ffe04a', hits: 1 }); }
  comet(r) { // ほうき星：動きは夢の特急と同じ仕組み（train）。com が立っている間は星の姿で、前の相手へ寄っていく
    const R = this.race, n = R.racers.length, k = n > 1 ? (r.rank - 1) / (n - 1) : 1, c = makeComet(r.ch), u = c.userData, cols = [r.ch.col, r.ch.col2, 0xffd34d, 0xffffff]; r.com = true; r.train = lerp(4.5, 7, clamp((k - .5) * 2, 0, 1)); r.inv = 0; r.spin = r.dr = r.drT = r.lvl = 0; r.comX = r.x; if (!r.remote) r.v = Math.max(r.v, r.top * 1.2);
    R.fx.ball(r.p, 0xffe28a, 1, 9, .5, .8); R.fx.ring(r.p, r.dir, 0xffd34d, 2, 13, .5); R.fx.burst(r.p, { n: 34, color: cols, speed: 26, size: 1.7, life: .7, k: K.star }); if (r === R.human) R.flash('#ffe9a0', .5);
    R.fx.run(c, 14, (q, dt, e) => {
      if (!r.com) { e.dead = true; R.fx.burst(r.p, { n: 28, color: cols, speed: 24, size: 1.6, life: .6, k: K.star }); return; } const f = r.f, s = Math.min(1, e.t * 6, .35 + r.train * 1.3); c.position.copy(r.p); c.up.copy(f.u); c.lookAt(v0.copy(r.p).add(r.dir)); c.scale.setScalar(Math.max(.01, s)); u.h.rotation.z = Math.sin(e.t * 9) * .22 - r.steer * .3; u.ring.scale.setScalar(1 + .12 * Math.sin(e.t * 22)); u.ring.rotation.z += dt * 5; u.T.forEach((m, i) => m.scale.set(1, 1, .85 + .25 * Math.sin(e.t * (31 + i * 9))));
      if (Math.random() < dt * 45) R.fx.burst(v0.copy(r.p).addScaledVector(r.dir, -2), { n: 1, color: cols, speed: 13, size: 1.3, life: .8, k: K.star, spread: 2.6 });
    });
  }
  hook(r) { // たぐりの鎖：引き寄せて、追い越しざまに弾みをつける
    const R = this.race, o = this.pick(r, this.target(r)), E = this.ev, md = r.remote ? E.md : !o || o.prog - r.prog > 230 || o.safe ? 0 : o.shield > 0 ? 1 : 2; if (E) E.md = md; if (!md || !o) { r.boost(.9, 1.3); return; } if (md === 1) { o.shield = 0; R.on('guard', o); r.boost(.6, 1.25); return; }
    const n = 22, m = new THREE.InstancedMesh(new THREE.TorusGeometry(.42, .13, 6, 10), matAdd(0xffd34d, 1), n), q = new THREE.Object3D(); m.frustumCulled = false; o.slow = 1.5; o.slowK = .8; R.on('hook', o, r);
    R.fx.run(m, 1.7, (k, dt, e) => { for (let i = 0; i < n; i++) { q.position.lerpVectors(r.p, o.p, (i + .5) / n); q.lookAt(o.p); if (i % 2) q.rotateZ(1.57); q.rotateX(1.57); q.updateMatrix(); m.setMatrixAt(i, q.matrix); } m.instanceMatrix.needsUpdate = true; const g = o.prog - r.prog; if (g < 7 || r.spin > 0 || o.done || g > 300) { if (g < 7 && r.spin <= 0) r.boost(.7, 1.34); e.dead = true; return; } r.bT = Math.max(r.bT, .14); r.bK = 1.44; r.kx += clamp(o.x - r.x, -8, 8) * dt * 5; r.ky += clamp(o.y - r.y, -8, 8) * dt * 5; });
  }
  fake(r) { // にせの宝玉：色味と、中の「？」だけがちがう
    const g = new THREE.Group(), a = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), new THREE.MeshBasicMaterial({ color: 0xff9ad8, transparent: true, opacity: .5, depthWrite: false })), b = new THREE.Mesh(new THREE.OctahedronGeometry(.85), new THREE.MeshBasicMaterial({ color: 0xff3a8a })), h = new THREE.Mesh(new THREE.IcosahedronGeometry(1.95, 1), matAdd(0x8fe8ff, .3)); g.add(a, b, h); this.add({ type: 'fake', id: this.fid = (this.fid || 0) + 1, own: r, s: r.s - 6, x: r.x, y: r.y, v: 0, r: 3.2, life: 45, obj: g, arm: .5, col: '#ff9ad8', hits: 1 });
  }
  gale(r) { // 向かい風：コースの幅いっぱいの帯。加速中・無敵・マントなら影響なし
    const R = this.race, tr = R.track, s0 = mod(r.s - 58, tr.L), len = 50, g = new THREE.Group(), ms = []; for (let i = 0; i < 6; i++) { const f = tr.at(s0 + i * len / 5), m = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 5, 40), matAdd(i % 2 ? 0xffffff : 0xa8fff0, .8)); m.position.copy(f.p); M4.makeBasis(f.r.clone().multiplyScalar(-1), f.u, f.t); m.quaternion.setFromRotationMatrix(M4); m.userData.sc = [f.w, f.h]; g.add(m); ms.push(m); }
    this.add({ type: 'gale', own: r, s: s0, x: 0, y: 0, r: 0, life: 11, obj: g, upd: (dt, e) => { ms.forEach((m, i) => { const k = 1 - (e.t * 1.6 + i / 6) % 1, z = .35 + .65 * k; m.scale.set(m.userData.sc[0] * z, m.userData.sc[1] * z, 1); m.material.opacity = .85 * Math.min(1, e.life) * (1 - Math.abs(k - .5)); m.rotation.z += dt * 3; });
      if (Math.random() < dt * 40) { const s = s0 + Math.random() * len, f = tr.at(s, this.f4 ||= {}); R.fx.burst(tr.pos(s, (Math.random() - .5) * 2 * f.w, (Math.random() - .5) * 2 * f.h, V()), { n: 1, color: 0xd8fff8, speed: 1, size: 1.4, life: .6, k: K.leaf, vel: f.t.clone().multiplyScalar(-46) }); }
      for (const q of R.racers) { if (q === r || q.done || q.out || q.safe || q.cape > 0 || q.bT > 0) continue; const d = this.away(q, s0 + len * .5) + len * .5; if (d > 0 && d < len) { if (q.slow <= 0) R.on('gale', q); q.slow = Math.max(q.slow, .2); q.slowK = .55; } } } });
  }
  steal(r) { // かすめ風：アイテムを持つ、いちばん近い前の相手から
    const R = this.race, E = this.ev, A = R.racers.filter(o => o !== r && !o.done), o = this.pick(r, A.filter(o => o.prog > r.prog && o.items.length).sort((a, b) => a.prog - b.prog)[0] || A.filter(o => o.items.length).sort((a, b) => b.prog - a.prog)[0] || this.target(r)); r.ghost = 2; if (!o) return; const gd = r.remote ? E.gd : o.shield > 0 || o.star > 0 ? 1 : 0; if (E) E.gd = gd;
    if (gd) { o.shield = 0; R.on('guard', o); return; } let it; if (r.remote) { const i = o.items.indexOf(E.sit); it = E.sit; if (i >= 0) o.items.splice(i, 1); } else it = o.items.shift(); const n = Math.min(3, o.fe); if (E && !r.remote) E.sit = it; o.fe -= n; r.fe = Math.min(10, r.fe + n); if (it) { if (it === 'triple') { r.tri = o.tri; o.tri = undefined; } if (r.items.length < 2) r.items.push(it); } R.on('steal', o, r, it);
    R.fx.burst(o.p, { n: 20, color: [0xffd34d, 0xc9a2ff], speed: 16, size: 1.5, life: .6, k: K.star }); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), matAdd(0xffd34d, .9)), a = o.p.clone(); R.fx.run(m, .55, k => m.position.lerpVectors(a, r.p, k));
  }
  bomb(r, back) { // 花火玉
    const R = this.race, tr = R.track, m = new THREE.Group(), b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 2), toon({ color: '#5a78f0', emissive: r.ch.col, ei: .4 })); m.add(b, new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), matAdd(0xffd34d, .25))); const x0 = r.x, y0 = r.y, vx = back ? 0 : Math.sin(r.psi) * 60, D = back ? -26 : 62 + r.v * .75, T = .75, s0 = r.s;
    this.add({ type: 'bomb', own: r, s: s0, x: x0, y: y0, r: 0, life: 4, obj: m, upd: (dt, e) => { const k = Math.min(1, e.t / T), s = s0 + D * k, f = this.place(m, s, e.x = clamp(x0 + vx * e.t, -15, 15), e.y = y0); m.position.addScaledVector(f.u, Math.sin(k * 3.14) * 5); b.rotation.x += dt * 9; e.s = mod(s, tr.L); if (Math.random() < dt * 60) R.fx.burst(m.position, { n: 1, color: [0xffd34d, 0xff6d8f], speed: 4, size: 1.4, life: .4, k: K.star });
      let go = e.t > T + .35; for (const q of R.racers) if (q !== r && !q.done && !q.out && e.t > .15 && Math.hypot(this.away(q, e.s), q.x - e.x, q.y - e.y) < 5) go = true; if (!go) return; const p = m.position.clone(); R.fx.boom(p, [r.ch.col, r.ch.col2, 0xffffff], 15, f.u.clone()); for (const c of [0xff6d8f, 0xffd34d, 0x6fe0ff]) R.fx.burst(p, { n: 24, color: c, speed: 44, size: 1.5, life: 1, k: K.star, drag: 2.6 }); R.sound('bigboom', e.s); R.shake(e.s, .6); this.blast(r, e.s, e.x, e.y, 14, { t: .95 }); return false; } });
  }
  reflect(r, src, told) { const R = this.race; if (R.net && !told && !r.remote) { if (r.refT > R.time) return; const was = this.ev, e = this.ev = this.note(r, { tg: src?.idx ?? -1 }); this.reflect(r, src, true); this.ev = was; delete e.n; R.net.send('refl', e); return; } if (r.refT > R.time) return; r.refT = R.time + .4; R.fx.ring(r.p, r.f.t, 0xfff1a8, 2, 11, .4); R.on('reflect', r); if (src && src.prog !== undefined && !src.done && Math.abs(src.prog - r.prog) < 220) { const m = new THREE.Group(), a = new THREE.Mesh(this.gHoming, toon({ color: '#fff1a8', emissive: '#f2c93a', ei: .5 })); m.add(a); const d = src.prog > r.prog; this.add({ type: 'homing', own: r, tg: src, s: r.s + (d ? 5 : -5), x: r.x, y: r.y, v: d ? 130 : -20, r: 2.7, life: 6, obj: m, spin: a, col: '#f2c93a', hits: 1 }); } }
  // 範囲攻撃： s の近く・半径 rad
  blast(own, s, x, y, rad, o = {}) { const R = this.race; let n = 0; for (const w of R.seals || []) if (R.track.same(w.s, w.br, s, R.track.cur) && Math.abs(R.track.gap(w.s, s)) < rad + 6) w.smash(own); for (const q of R.racers) { if (q === own && !o.self) continue; const d = this.away(q, s); if (Math.hypot(d, q.x - x, q.y - y) < rad && q.hit(own, o)) { n++; if (o.push) { q.kx += (q.x - x || 1) * .8; } } } return n; }
  update(dt) {
    const R = this.race, tr = R.track, fk = tr.forks.length > 0; this.own = null;
    for (let i = this.ents.length - 1; i >= 0; i--) {
      const e = this.ents[i]; if (fk) { if (e.v && !tr.span(e.s)) e.br = e.tg && !e.tg.done ? e.tg.br : e.br || 0; tr.cur = e.br; } e.t += dt; e.life -= dt; let dead = e.life <= 0;
      if (e.upd) { if (e.upd(dt, e) === false) dead = true; }
      else {
        if (e.tg) { if (e.tg.done || e.tg.rew > 0 || e.tg.out) e.tg = null; else { const g = tr.gap(e.tg.s, e.s), k = Math.abs(g) < 90 ? 6.5 : 2; e.x = damp(e.x, e.tg.x, k, dt); e.y = damp(e.y, e.tg.y, k, dt); if (g > 0 && g < 160 || e.v < 0) { e.tg.missT = .25; e.tg.missG = Math.abs(g); e.tg.missF = e.v < 0; } if (e.v > 0 && g < -6) e.tg = null; } }
        if (e.vx) { e.x += e.vx * dt; e.y += e.vy * dt; const w = tr.at(e.s, this.f ||= {}); if (Math.abs(e.x) > w.w) { e.x = Math.sign(e.x) * w.w; e.vx *= -1; } if (Math.abs(e.y) > w.h) { e.y = Math.sign(e.y) * w.h; e.vy *= -1; } }
        { const q = tr.at(e.s, this.f ||= {}).q; if (fk && e.v) for (const w of R.seals) if (tr.sees(w)) { const g = tr.gap(w.s, e.s), d = e.v * dt / q; if (e.v > 0 ? g > -3 && g < d + 3 : g < 3 && g > d - 3) if (w.smash(e.own)) dead = true; } e.s = mod(e.s + e.v * dt / q, tr.L); } const f = tr.at(e.s, this.f ||= {}); tr.pos(e.s, e.x, e.y, e.obj.position); e.obj.up.copy(f.u); e.obj.lookAt(V().copy(e.obj.position).add(f.t)); if (e.spin) { e.spin.rotation.z += dt * 12; e.spin.rotation.y += dt * 7; } if (e.arm) e.obj.scale.setScalar(Math.min(1, e.t * 3) * (1 + .06 * Math.sin(e.t * 5)));
        if (e.v && Math.random() < dt * 60) R.fx.burst(e.obj.position, { n: 1, color: e.col, speed: 2, size: 1.6, life: .45, k: K.star });
        for (const q of R.racers) { if (q.done || q === e.own && e.t < (e.arm ?? 1.2) + (e.arm ? .5 : 0)) continue; if (e.arm && e.t < e.arm || q.out || q.remote && !e.v) continue; const g = this.away(q, e.s), rr = e.r * (q.mochi > 0 ? 2 : 1); if (Math.abs(g) < rr + Math.abs((q.ds || 0) * .5) && Math.hypot(q.x - e.x, q.y - e.y) < rr) { if (e.own === q) q.hit(null, { item: true }); else q.hit(e.own); if (e.nid && !q.remote) R.net?.send('kill', { i: q.idx, id: e.nid }); R.fx.burst(e.obj.position, { n: 18, color: [e.col, 0xffffff], speed: 18, size: 1.6, life: .5, k: K.star }); dead = true; break; } }
        if (!dead && e.v) for (const o of this.ents) if (o !== e && (o.type === 'trap' || o.type === 'fake') && (!fk || tr.sees(o)) && Math.abs(tr.gap(o.s, e.s)) < 3 && Math.hypot(o.x - e.x, o.y - e.y) < 3.4) { dead = true; o.life = 0; R.fx.burst(e.obj.position, { n: 16, color: [e.col, 0x8a7bd8], speed: 16, size: 1.5, life: .5 }); }
        if (!dead && e.v) for (const h of R.solids) if ((!fk || tr.sees(h)) && Math.abs(tr.gap(h.s, e.s)) < h.r && Math.hypot(h.x - e.x, h.y - e.y) < h.r) { dead = true; R.fx.burst(e.obj.position, { n: 12, color: e.col, speed: 14, size: 1.4, life: .4 }); break; }
      }
      if (dead) { e.end?.(e); e.obj.removeFromParent(); this.ents.splice(i, 1); }
    }
    tr.cur = 0;
  }
  place(obj, s, x, y) { const tr = this.race.track, f = tr.at(s, this.f2 ||= {}); tr.pos(s, x, y, obj.position); obj.up.copy(f.u); obj.lookAt(V().copy(obj.position).add(f.t)); return f; }

  // ============ 固有アイテム ============
  u1(r, ahead) { // フルリーア：時を巻き戻す大時計
    const R = this.race, tg = ahead.length ? ahead : R.racers.filter(o => o !== r && !o.done && r.prog - o.prog < 120); R.flash('#7fb8ff', .7); R.tintAll('#4a8ef2', 1.7);
    const g = new THREE.Group(), c = 0x8fc8ff; g.add(new THREE.Mesh(new THREE.TorusGeometry(26, .9, 8, 64), matAdd(c)), new THREE.Mesh(new THREE.TorusGeometry(21, .3, 6, 64), matAdd(0xffe04a))); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(i % 3 ? .7 : 1.4, i % 3 ? 3 : 5, .5), matAdd(0xfff3b0)); const a = i / 12 * 6.283; m.position.set(Math.sin(a) * 22.5, Math.cos(a) * 22.5, 0); m.rotation.z = -a; g.add(m); }
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 19, .6).translate(0, 9, 0), matAdd(0xffffff)), h2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12, .6).translate(0, 5.5, 0), matAdd(0xffe04a)); g.add(h1, h2);
    R.fx.run(g, 2.1, (k, dt) => { this.place(g, r.s + 85, 0, 6); g.scale.setScalar(Math.min(1, k * 6) * (1 + k * .15)); h1.rotation.z += dt * 17; h2.rotation.z += dt * 5; g.traverse(o => { if (o.material) o.material.opacity = Math.min(1, (1 - k) * 3) * .9; }); });
    for (const o of tg) { if (o.safe || o.shield > 0) { o.shield = 0; continue; } o.rew = 1.15; o.dr = 0; o.bT = o.coast = 0; o.hbk = 0; R.on('rewind', o, r); R.fx.ring(o.p, o.f.t, 0x8fc8ff, 1, 7, .6); } r.boost(1.1, 1.34);
  }
  u3(r, ahead) { // グラムシェー：入れ替わり
    // 2つ前まで。遠い相手や近道の中へは飛ばない。通信相手は発動側の判定を再生する。
    const R = this.race, E = this.ev, A = ahead.filter(o => o.prog - r.prog <= 240).sort((a, b) => a.prog - b.prog);
    const o = this.pick(r, A[1] || A[0]);
    const targetable = o && o !== r && !o.done && !o.safe && !o.out && !(o.resc > 0 || o.rew > 0);
    const canSwap = !r.out && targetable;
    const guarded = r.remote ? E.gd : canSwap && o.shield > 0;
    if (guarded && o) { if (E) E.gd = 1; o.shield = 0; R.on('guard', o); }
    const swap = r.remote ? o && E.sw : canSwap && !guarded;
    r.ghost = 2.5;
    const dark = [0x7a3aff, 0xc41f3a, 0x2a1050]; R.flash('#2a1050', .75);
    const bats = p => { for (let i = 0; i < 3; i++) R.fx.burst(p, { n: 16, color: dark, speed: 26, size: 2.4, life: 1, k: i ? K.leaf : K.puff, add: i ? 1 : 0, drag: 2 }); R.fx.ball(p, 0x7a3aff, 1, 12, .6, .7); };
    if (!swap) {
      for (let i = -1; i <= 1; i++) this.trap(r, r.s - 8 - Math.abs(i) * 3, i * 7, r.y);
      r.boost(1, 1.32);
      return;
    }
    const [a, b] = r.remote ? E.sw : [[r.prog, r.x, r.y], [o.prog, o.x, o.y]];
    if (![...a, ...b].every(Number.isFinite)) return;
    if (E) E.sw = [a, b];
    bats(r.p); bats(o.p);
    if (!r.remote) {
      const bb = o.br | 0; o.wasBr = r.br | 0; r.br = R.track.cur = bb; r.place(b[0] + 3, b[1], b[2]); r.hist.length = 0;
      r.lap = Math.max(r.lap, R.lapOf(r.prog)); r.v = Math.max(r.v, r.top);
    }
    if (!o.remote) { // 通知が届くまでにゴールや防御が間に合っていれば、相手を戻さない
      if (!targetable) return;
      if (o.shield > 0) { o.shield = 0; R.on('guard', o); return; }
      o.br = R.track.cur = (r.remote ? r.br : o.wasBr) | 0; o.place(a[0], a[1], a[2]); o.hist.length = 0; o.inv = 1.2;
    }
    R.on('swap', r, o);
  }
  u5(r) { // ミルキキシェー：夢の特急
    const R = this.race; r.train = 4.1; r.inv = 0; const t = makeTrain(4), tr = R.track, H = [], m = new THREE.Matrix4(), a = V(), b = V();
    // 各車両は、先頭が通った跡（進んだ距離ごとの位置）をたどる
    const at = (p, o) => { let i = 0; while (i < H.length - 1 && H[i + 1][0] > p) i++; const h = H[i], n = H[i + 1] || h, k = h[0] > n[0] ? clamp((h[0] - p) / (h[0] - n[0]), 0, 1) : 0; return tr.pos(p, lerp(h[1], n[1], k), lerp(h[2], n[2], k) - 1, o); };
    R.fx.run(t, r.train, (k, dt) => { if (H.length && r.prog < H[0][0] - 1) H.length = 0; H.unshift([r.prog, r.x, r.y]); while (H.length > 2 && H[H.length - 2][0] < r.prog - 60) H.pop(); const sc = Math.max(.01, Math.min(1, k * 12, (1 - k) * 12));
      t.userData.cars.forEach((c, i) => { const p = r.prog - i * 10.5; at(p, c.position); at(p + 3.2, a); at(p - 3.2, b); c.quaternion.setFromRotationMatrix(m.lookAt(a, b, tr.at(p, this.f3 ||= {}).u)); c.scale.setScalar(sc); });
      if (Math.random() < dt * 50) R.fx.burst(r.p, { n: 2, color: [0xffe08a, 0xffb0dc, 0x9fe8ff], speed: 9, size: 2, life: .9, k: K.star, spread: 3 }); }, () => { r.inv = 1; r.boost(.6, 1.25); });
  }
  u6(r, ahead) { // ルミフィア：光球おとし
    const R = this.race, A = ahead.sort((a, b) => a.prog - b.prog), tg = this.pick(r, A.find(o => o.prog - r.prog > 25) || A[0] || R.racers.filter(o => o !== r && !o.done).sort((a, b) => b.prog - a.prog)[0]);
    if (!r.remote) r.fe = Math.min(10, r.fe + 5); // 通信相手の枚数は位置の通知で届く
    r.mag = Math.max(r.mag, 5);
    r.shield = Math.max(r.shield, 6); r.boost(2.4, 1.35); if (!tg) return;
    this.drop(r, tg, { rad: 30, wait: 1.1, col: [0xfff3b0, 0xffb0dc, 0x9fd0ff], size: 11, mat: new THREE.MeshBasicMaterial({ color: 0xfff6d0 }), halo: 0xffe28a, end: (s, x, y) => { for (let i = 0; i < 12; i++) R.addFeather(s + 6 + i * 4, clamp(x + Math.sin(i) * 7, -13, 13), clamp(y + Math.cos(i * 1.7) * 5, -7, 7)); } });
  }
  drop(r, tg, o) { // 空から大きなものを落とす
    const R = this.race, g = new THREE.Group(), b = new THREE.Mesh(new THREE.IcosahedronGeometry(o.size, o.det ?? 4), o.mat), h = new THREE.Mesh(new THREE.SphereGeometry(o.size * 1.4, 20, 14), matAdd(o.halo, .35)); g.add(b, h); const mk = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), matAdd(o.halo, .9)); R.scene.add(mk); let s = tg.s, x = tg.x, y = tg.y, lead = 0; const T = o.wait + .55; R.on('drop', r, tg);
    this.add({ type: 'fx', s, x, y, r: 0, life: 9, obj: g, upd: (dt, e) => {
      if (e.t < o.wait) { e.br = R.track.cur = tg.br | 0; lead = tg.v * (T - e.t); s = tg.s + lead * .93; x = damp(x, tg.x, 5, dt); y = damp(y, tg.y, 5, dt); if (tg.human) { tg.missT = .3; tg.missG = null; } } const f = this.place(mk, s, x, y); mk.scale.setScalar(o.rad * (1.5 - .5 * Math.min(1, e.t / o.wait))); mk.material.opacity = .5 + .4 * Math.sin(e.t * 26);
      const k = clamp((e.t - o.wait) / .55, 0, 1); this.place(g, s, x, y); g.position.addScaledVector(f.u, 95 * (1 - k * k)).addScaledVector(f.t, -30 * (1 - k)); b.rotation.x += dt * 4; g.scale.setScalar(Math.min(1, e.t / o.wait * 1.05)); if (k > 0 && Math.random() < dt * 90) R.fx.burst(g.position, { n: 3, color: o.col, speed: 8, size: 4, life: .7, spread: o.size * .6 });
      if (k >= 1) { R.fx.boom(R.track.pos(s, x, y, V()), o.col, o.rad, f.u.clone()); R.shake(s, 1.2); R.flash('#' + new THREE.Color(o.halo).getHexString(), .4); this.blast(r, s, x, y, o.rad, { t: 1.3 }); R.sound('bigboom', s); o.end?.(mod(s, R.track.L), x, y); return false; } }, end: () => mk.removeFromParent() });
  }
  u7(r) { // レンシェー：木槌と巨木
    const R = this.race, h = new THREE.Group(); h.add(new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 16, 10).translate(0, 8, 0), toon({ color: '#8a5a38' })), new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 11, 18).rotateX(Math.PI / 2).translate(0, 17, 0), toon({ color: '#b07a48' }))); for (const z of [-5.4, 5.4]) h.add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, .9, 18).rotateX(Math.PI / 2).translate(0, 17, z), toon({ color: '#8cbf4a' })));
    let hit = false; R.fx.run(h, .8, k => { this.place(h, r.s + 4, r.x, r.y - 2); h.rotateX(-1 + 2.6 * Math.min(1, (k / .5) ** 3)); h.scale.setScalar(Math.min(1, k * 8) * (k > .8 ? (1 - k) * 5 : 1) + .01); if (k > .5 && !hit) { hit = true; const p = R.track.pos(r.s + 14, r.x, r.y - 2, V()); R.fx.boom(p, [0xffd36a, 0x8cbf4a], 20, r.f.t.clone()); R.shake(r.s, 1); R.sound('bigboom', r.s); this.blast(r, r.s + 6, r.x, r.y, 29, { t: 1.2 }); wave(); } });
    r.shield = Math.max(r.shield, 5); r.boost(3, 1.38);
    const wave = () => { let d = 34, n = 0, s0 = r.s; const e = R.fx.run(null, 2.6, (k) => { while (d < 34 + k * 330 && n < 11) { const s = mod(s0 + d, R.track.L), f = R.track.at(s), x = [-.5, .45, -.05, .6, -.6][n % 5] * f.w, t = makeTree(); this.place(t, s, x, -f.h - 4); const o = { type: 'tree', br: R.track.cur, s, x, y: 0, r: 2.6, tall: true, hard: true, own: r }; R.fx.burst(t.position, { n: 14, color: [0x8cd45a, 0xffd36a], k: K.leaf, speed: 22, size: 1.8, life: .9 }); for (const q of R.racers) if (q !== r && Math.abs(this.away(q, s)) < 13 && Math.abs(q.x - x) < 8) q.hit(r, { t: 1.2 }); R.solids.push(o); this.add({ type: 'fx', s, x, y: 0, r: 0, life: 9, obj: t, upd: (dt, e) => { const g = Math.min(1, e.t * 3.2, e.life * 2); t.scale.set(g, Math.max(.01, g * (1 + .25 * Math.sin(Math.min(1, e.t * 3.2) * Math.PI))), g); }, end: () => { R.solids.splice(R.solids.indexOf(o), 1); } }); d += 30; n++; } }); };
  }
  u9(r) { // フィレイシェー：チョコの隕石
    const R = this.race, A = R.racers.filter(o => !o.done).sort((a, b) => b.prog - a.prog), tg = this.pick(r, A[0] === r ? A[1] : A[0]); r.boost(1, 1.32); if (!tg) return;
    this.drop(r, tg, { rad: 34, wait: 2.3, col: [0xff7a2a, 0xffc04a, 0x7a3a1a], size: 14, det: 1, mat: toon({ color: '#6a3418', ramp: 'rock', emissive: '#ff5a1a', ei: .35 }), halo: 0xff6a2a, end: (s, x, y) => { for (let i = 0; i < 26; i++) { const p = R.track.pos(s + (Math.random() - .5) * 60, x + (Math.random() - .5) * 26, y + (Math.random() - .5) * 14, V()); R.fx.burst(p, { n: 2, color: [0x6a3418, 0x9a5228], k: K.puff, add: 0, size: 5, speed: 5, life: 2.2 }); } this.zone(r, s - 25, s + 30, 4.5, .68, '#8a4a22', .22); } });
  }
  zone(r, a, b, life, slow, col, op, upd, end) { // 通ると遅くなる場所
    const R = this.race, tr = R.track, g = new THREE.Group(), n = Math.max(3, Math.ceil((b - a) / 9)); for (let i = 0; i < n; i++) { const f = tr.at(a + (b - a) * i / (n - 1)), m = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 5, 40), matAdd(col, op * 2.6)); m.position.copy(f.p); m.up.copy(f.u); m.lookAt(V().copy(f.p).add(f.t)); m.scale.set(f.w, f.h, 40); g.add(m); }
    return this.add({ type: 'fx', s: a, x: 0, y: 0, r: 0, life, obj: g, a, b, upd: (dt, e) => { for (const q of R.racers) { const k = this.away(q, (a + b) / 2) + (b - a) / 2; if (k > 0 && k < b - a) { if (q !== r) { if (!q.safe) { q.slow = .2; q.slowK = slow; } } else q.wind = Math.max(q.wind, .2); } } upd?.(dt, e); }, end });
  }
  u10(r) { // 聖夜ルミフィア：時を止める
    const R = this.race; R.flash('#ffffff', .85); R.stopT = 2.5; R.stopBy = r; for (const o of R.racers) if (o !== r && !o.done) { if (o.star > 0 || o.mochi > 0 || o.com) continue; if (o.shield > 0) { o.shield = 0; continue; } o.freeze = 2.3; R.fx.ring(o.p, o.f.t, 0xdff4ff, 1, 6, .8); R.on('freeze', o, r); } r.boost(2.4, 1.32);
    R.fx.run(null, 2.5, (k, dt) => { for (let i = 0; i < 3; i++) { const p = R.track.pos(r.s + 20 + Math.random() * 90, (Math.random() - .5) * 50, 14 + Math.random() * 12, V()); R.fx.burst(p, { n: 1, color: [0xffffff, 0xdff4ff, 0xffe28a], speed: 3, size: 1.5, life: 1.6, k: i ? K.glow : K.star, grav: 9 }); } });
  }
  u11(r) { // もちのー：巨大な餅
    const R = this.race; r.mochi = 7; r.inv = 0; R.fx.ball(r.p, 0xfff1a8, 1, 14, .6); R.fx.ring(r.p, r.f.t, 0xf2c93a, 2, 16, .6);
  }
  u12(r, ahead) { // レンゲツシェー：神撃
    const R = this.race; r.bolt = 3.6; r.inv = 0; R.flash('#ffd0ea', .6); R.fx.bolt(r.p.clone().addScaledVector(r.f.u, 80), r.p, 0xff8fc0, 1.4, .5); let t = 0;
    R.fx.run(null, r.bolt, (k, dt) => { t -= dt; if (Math.random() < dt * 40) R.fx.burst(r.p, { n: 3, color: [0xff8fc0, 0xffe88a, 0xffffff], speed: 16, size: 1.6, life: .4, k: K.star }); if (t > 0) return; t = .28; const o = R.racers.filter(q => q !== r && !q.done && !(q.inv > 0) && Math.abs(this.away(q, r.s)) < 50).sort((a, b) => Math.abs(R.track.gap(a.s, r.s)) - Math.abs(R.track.gap(b.s, r.s)))[0]; if (o) { this.hammer(o.p.clone(), o.f.u.clone()); R.fx.bolt(o.p.clone().addScaledVector(o.f.u, 70), o.p, 0xffe88a, 1.1, .4); R.fx.boom(o.p.clone(), [0xffe88a, 0xff8fc0], 9, o.f.u.clone()); o.hit(r, { t: 1.2 }); R.sound('thunder', o.s); } else R.fx.bolt(r.p, R.track.pos(r.s + 40 + Math.random() * 40, (Math.random() - .5) * 40, (Math.random() - .5) * 24, V()), 0xff8fc0, .4, .25); });
  }
  hammer(p, u) { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(9, 5, 5), matAdd(0xffe88a, .85)), new THREE.Mesh(new THREE.BoxGeometry(1, 12, 1).translate(0, 7, 0), matAdd(0xffffff, .85))); g.quaternion.setFromUnitVectors(UP, u); this.race.fx.run(g, .4, k => { g.position.copy(p).addScaledVector(u, 26 * (1 - Math.min(1, k * 2.4)) + 3); g.children.forEach(c => c.material.opacity = 1 - k); }); }
  u13(r) { // キスプワシェー：夕闇の墓場
    const R = this.race, a = r.s + 15, b = a + 270, P = []; R.flash('#5a2a8a', .55); const e = this.zone(r, a, b, 7.5, .7, '#a86aff', .3, (dt, e) => { for (const [m, s, x, y, q] of P) { this.place(m, s, x, y + Math.sin(e.t * 2 + q) * 1.2); m.rotateY(Math.sin(e.t * 3 + q) * .4); m.scale.setScalar(Math.min(1, e.t * 3)); } if (Math.random() < dt * 60) R.fx.burst(R.track.pos(lerp(a, b, Math.random()), (Math.random() - .5) * 28, (Math.random() - .5) * 16, V()), { n: 1, color: [0xa86aff, 0xf07f22], speed: 4, size: 3, life: .9 }); }, () => { for (const [, s, x, y] of P) { R.fx.boom(R.track.pos(s, x, y, V()), [0xf07f22, 0xa86aff], 11); this.blast(r, s, x, y, 15, { t: 1.1 }); } R.sound('bigboom', a + 100); });
    for (let i = 0; i < 9; i++) { const s = a + 15 + i * 30, f = R.track.at(s), m = makePumpkin(2.6), x = Math.sin(i * 2.4) * f.w * .7, y = Math.cos(i * 1.9) * f.h * .6; e.obj.add(m); P.push([m, s, x, y, i]); }
    r.ghost = Math.max(r.ghost, 2); r.boost(2, 1.34);
  }
  // 初日の出を囲む五弁の梅。花が開ききる瞬間だけ当たり判定を出す。
  bloom(p, axis, delay, radius, explode) {
    const R = this.race, flower = new THREE.Group();
    const red = matAdd(0xff3016, .8), gold = matAdd(0xffc445, .94);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 2 * i / 5;
      const petal = new THREE.Mesh(R.fx.ballG, red);
      petal.position.set(Math.sin(a) * .54, Math.cos(a) * .54, 0);
      petal.rotation.z = -a;
      petal.scale.set(.35, .46, .14);
      flower.add(petal);
    }
    const sun = new THREE.Mesh(R.fx.ballG, gold);
    sun.scale.setScalar(.31);
    flower.add(sun);
    flower.position.copy(p);
    flower.quaternion.setFromUnitVectors(V(0, 0, 1), axis);
    flower.scale.setScalar(.001);
    let opened = false;
    R.fx.run(flower, delay + .4, (k, dt, e) => {
      const t = e.t - delay;
      flower.scale.setScalar(radius * (.05 + .95 * clamp(1 + t / .42, 0, 1)));
      flower.rotateZ(dt * 1.6);
      if (t < 0) return;
      if (!opened) {
        opened = true;
        R.fx.boom(p, [0xff4819, 0xffb236, 0xffeeee], radius, axis);
        explode();
      }
      red.opacity = gold.opacity = Math.max(0, 1 - t / .4) * .7;
    }, () => { red.dispose(); gold.dispose(); });
  }
  u16(r) { // 紅梅の初日の出。発動地点を基準に、通信相手の画面でも同じ位置に咲く。
    const R = this.race, tr = R.track;
    r.boost(4.35, 1.40);
    for (let i = 0; i < 3; i++) {
      const s = mod(r.s + 75 + i * 78, tr.L), f = tr.at(s);
      const x = (i - 1) * f.w * .3;
      this.bloom(tr.pos(s, x, 0, V()), f.t.clone(), .42 + .37 * i, 19, () => {
        this.blast(r, s, x, 0, 19);
        R.sound('bigboom', s);
      });
    }
  }
  u14(r) { // シェリア：貫く光
    const R = this.race, tr = R.track, n = 46, sg = 10, LEN = 340, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * (sg + 1) * 3), ix = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < sg; k++) { const a = i * (sg + 1) + k, b = a + sg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(ix);
    const m = new THREE.Mesh(geo, matAdd(0xa8f4ec, .42)), c = new THREE.Mesh(geo.clone(), matAdd(0xffffff, .85)); m.add(c); m.frustumCulled = c.frustumCulled = false; r.shield = Math.max(r.shield, 5); r.boost(1.8, 1.34); let bx = r.x, by = r.y; const f = {}; R.flash('#dff8ff', .5);
    R.fx.run(m, 2.7, (k, dt) => { bx = damp(bx, r.x, 4, dt); by = damp(by, r.y, 4, dt); const len = LEN * Math.min(1, k * 5), w = 6 * Math.min(1, k * 8, (1 - k) * 6) * (1 + .08 * Math.sin(k * 160)); for (const [q, W] of [[m, w], [c, w * .45]]) { const P = q.geometry.attributes.position; for (let i = 0; i < n; i++) { const s = r.s + 4 + len * i / (n - 1), e = Math.min(1, i / 2) * Math.min(1, (n - 1 - i) / 2); tr.at(s, f); for (let j = 0; j <= sg; j++) { const a = j / sg * 6.283, x = bx + Math.cos(a) * W * e, y = by + Math.sin(a) * W * e; P.setXYZ(i * (sg + 1) + j, f.p.x + f.r.x * x + f.u.x * y, f.p.y + f.r.y * x + f.u.y * y, f.p.z + f.r.z * x + f.u.z * y); } } P.needsUpdate = true; } for (const o of R.racers) { if (o === r || o.done) continue; const g = tr.gap(o.s, r.s); if (g > 2 && g < len && Math.hypot(o.x - bx, o.y - by) < w + 2.4) { if (o.hit(r, { t: 1.2 })) R.fx.boom(o.p.clone(), [0xa8f4ec, 0x94a6e4], 9); } } if (Math.random() < dt * 60) R.fx.burst(tr.pos(r.s + Math.random() * len, bx, by, V()), { n: 2, color: [0xffffff, 0xa8f4ec], speed: 18, size: 1.6, life: .5, k: K.star, spread: 4 }); }, () => { const s = r.s + LEN, p = tr.pos(s, bx, by, V()); R.fx.boom(p, [0xffffff, 0xa8f4ec], 24); this.blast(r, s, bx, by, 26, { t: 1.2 }); });
  }
}
