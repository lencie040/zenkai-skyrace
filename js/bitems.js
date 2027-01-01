// バトルのアイテム。レースと同じ顔ぶれを、広い空のどこへでも飛ばせるようにしたもの
import * as THREE from '../lib/three.module.min.js?v=1.13.0';
import { Items, makeTrain, makeTree, makePumpkin } from './items.js?v=1.13.0';
import { clamp } from './track.js?v=1.13.0';
import { K, matAdd } from './fx.js?v=1.13.0';
import { toon } from './model.js?v=1.13.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), v1 = V(), v2 = V(), v3 = V();
// 出やすさ。キャラクターの得意なアイテム（pool）は2倍出やすい
export const BW = { shot: 4, homing: 3.4, bomb: 3.4, trap: 2.2, fake: 1.6, boost: 1.8, shield: 2, hook: 1.8, steal: 1.2, star: .8, fog: .7, bell: .45 };
export const AIM = { shot: [190, .3], homing: [230, .75], bomb: [135, .4], hook: [150, .45] }; // ねらえる距離と、正面からの角度
// バトルでの固有アイテムの効き方
export const BUNI = { 1: '近くの2人の時間を巻き戻し、自分のふうせんを1つ取り戻す', 3: '幻影になって相手と場所を入れ替え、入れ替わった先で闇が弾ける', 5: '夢の列車に乗りこみ、ふれた相手をはね飛ばす', 6: 'ねらった相手の頭上に、巨大な光の球を落とす', 7: '木槌の衝撃波が走り、正面に巨木が次々と生える', 9: '1位めがけて、巨大なチョコの隕石を落とす', 10: '近くの相手の時を止める。止まった相手は、ふれるだけで割れる', 11: '巨大な餅になり、攻撃を跳ね返しながら体当たり', 12: '稲妻になって駆け抜け、近くの相手に雷の鉄槌を下す', 13: '正面に墓場をひらく。中の相手は遅くなり、最後にかぼちゃが弾ける', 14: '正面へまっすぐ伸びる光で、相手をつらぬく', 16: '正面と左右に炎の梅を咲かせ、爆風でふうせんを割る' };

export class BItems extends Items {
  foes(r) { return this.race.racers.filter(o => o !== r && o.live); }
  // ---- オンライン ---- 使った瞬間の位置と、ねらい・向きを知らせ、それぞれの画面で同じことを起こす
  note(r, o) { return { i: r.idx, id: this.race.net.evId(), st: [r.p.x, r.p.y, r.p.z, r.yaw, r.th, r.v, this.race.t], ...o }; }
  replay(k, r, d) {
    const R = this.race, [x, y, z, yaw, th, v, t] = d.st, kp = r.p.clone(), k0 = [r.yaw, r.th, r.v], n0 = this.ents.length; r.p.set(x, y, z); [r.yaw, r.th, r.v] = [yaw, th, v]; r.frame();
    this.ev = d; d.n = 0; try { if (k === 'refl') this.reflect(r, R.racers[d.tg]); else this.fire(r, d.it, !!d.bk); } finally { this.ev = null; r.p.copy(kp); [r.yaw, r.th, r.v] = k0; r.frame(); }
    const late = clamp(R.t - t, 0, .4); for (const e of this.ents.slice(n0)) e.lag = late; // 届くまでにおくれたぶんは、少し速く動かして追いつかせる
  }
  pickN(r, L) { const e = this.ev; if (!e) return L; if (r.remote) return (e.tl || []).map(i => this.race.racers[i]).filter(o => o && o !== r); e.tl = L.map(o => o.idx); return L; }
  way(r, d) { const e = this.ev; if (e) { if (r.remote) { if (e.d) d.set(...e.d); } else e.d = [d.x, d.y, d.z]; } return d; }
  draw(r) {
    if (r.uniMiss >= 4) { r.uniMiss = 0; return 'uni'; } const back = (r.rank - 1) / 7, L = Object.entries(BW).filter(([k]) => !(r.items.includes(k) && k === 'star')).map(([k, w]) => [k, w * (r.ch.pool.includes(k) ? 2 : 1) * (k === 'star' || k === 'bell' ? .4 + 1.6 * back : 1)]), tot = L.reduce((a, b) => a + b[1], 0); L.push(['uni', tot * (.1 + .12 * back)]);
    let q = Math.random() * L.reduce((a, b) => a + b[1], 0); for (const [k, w] of L) if ((q -= w) <= 0) { r.uniMiss = k === 'uni' ? 0 : r.uniMiss + 1; return k; } return 'shot';
  }
  // 正面（back なら後ろ）で、いちばんねらいやすい相手
  aim(r, [range, cone] = AIM.homing, back) {
    let best = null, bs = 1e9; for (const o of this.foes(r)) { if (o.ghost > 0) continue; v1.copy(o.p).sub(r.p); const d = v1.length(); if (d > range || d < 1) continue; const a = Math.acos(clamp(v1.dot(r.dir) / d * (back ? -1 : 1), -1, 1)); if (a > cone) continue; const s = d * .5 + a * 110 + (o.safe ? 40 : 0); if (s < bs && this.race.open(r.p, o.p)) { bs = s; best = o; } } return best;
  }
  // 相手の動きを読んだ向き
  lead(r, o, v) { const t = o.p.distanceTo(r.p) / v; return V().copy(o.p).addScaledVector(o.dir, o.v * t * .92).sub(r.p).normalize(); }
  dirTo(r, kind, back) { // 投げる向き。相手をとらえていれば少し手伝い、CPUは腕前のぶんだけずれる
    if (this.ev && r.remote) return [this.way(r, r.dir.clone())]; const o = this.aim(r, AIM[kind], back), d = o ? this.lead(r, o, kind === 'bomb' ? 105 : 125) : r.dir.clone().multiplyScalar(back ? -1 : 1); if (!r.human || this.race.app.bot) { const e = (r.cpu || this.race.cpu).err * .3; d.x += (Math.random() - .5) * e; d.y += (Math.random() - .5) * e * .6; d.z += (Math.random() - .5) * e; d.normalize(); } return [this.way(r, d), o];
  }
  fire(r, it, back) {
    const R = this.race, fx = R.fx, foes = this.foes(r); r.cast = .45; R.on('use', r, it);
    if (it === 'boost') { r.boost(1.5, 1.4); r.ram = 1.6; }
    else if (it === 'shield') r.shield = 14; else if (it === 'star') { r.star = 7; r.v = Math.max(r.v, r.top * 1.1); }
    else if (it === 'bell') { R.flash('#fff3b0', .5); for (const o of foes) if (o.p.distanceTo(r.p) < 95) { fx.bolt(o.p.clone().addScaledVector(UP, 50), o.p, 0xffe04a, .5); if (o.hit(r, { t: .7, v: .5 })) o.shrink = 4; } fx.ring(r.p, UP, 0xffe04a, 4, 95, .6); }
    else if (it === 'fog') { for (const o of foes) if (!(o.star > 0)) { o.fog = 5; fx.burst(o.p, { n: 14, color: [0xffffff, 0xcfd8f0], k: K.puff, add: 0, size: 5, speed: 7, life: 1.2 }); } R.on('fog', r, foes); }
    else if (it === 'uni') { R.on('uni', r); this['u' + r.ch.id](r, foes); } else this[it](r, back);
  }
  add(e) { e.p = e.obj.position; return super.add(e); }
  put(e, p) { e.obj.position.copy(p); return this.add(e); }
  shot(r, back) { const [d] = this.dirTo(r, 'shot', back), m = new THREE.Group(), a = new THREE.Mesh(this.gShot, toon({ color: '#69dba0', emissive: r.ch.col, ei: .35 })); a.scale.setScalar(1.25); m.add(a); this.put({ type: 'shot', own: r, vel: d.multiplyScalar(125), r: 3.8, life: 4.2, bn: 3, obj: m, spin: a, col: '#69dba0' }, r.p.clone().addScaledVector(d.clone().normalize(), 4)); }
  star(r, d, tg, life = 4.6, col = r.ch.col, v = 100) { const m = new THREE.Group(), a = new THREE.Mesh(this.gHoming, toon({ color: col, emissive: col, ei: .5 })), h = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 8), matAdd(r.ch.col2, .25)); a.scale.setScalar(1.2); m.add(a, h); this.put({ type: 'homing', own: r, tg, vel: d.clone().multiplyScalar(v), v, r: 3.2, life, obj: m, spin: a, col }, r.p.clone().addScaledVector(d, 4)); }
  homing(r, back) { const o = this.pick(r, this.aim(r, AIM.homing, back)), d = r.dir.clone().multiplyScalar(back ? -1 : 1); this.star(r, d, o); }
  trap(r) { // 雷雲を3つ、後ろに広げて置く
    for (const [x, y, z] of [[0, 0, -7], [7, 2, -10], [-7, -2, -10]]) { const p = r.p.clone().addScaledVector(r.dir, z).addScaledVector(r.f.r, x).addScaledVector(UP, y); this.race.keep(p); super.trap(r, 0, 0, 0, r); const e = this.ents.at(-1); e.p.copy(p); e.r = 4; e.life = 26; e.big = 1.25; }
  }
  fake(r) { super.fake(r); const e = this.ents.at(-1); e.p.copy(r.p).addScaledVector(r.dir, -7); e.r = 4.6; e.big = 1.35; }
  bomb(r, back) {
    const R = this.race, [d] = this.dirTo(r, 'bomb', back), m = new THREE.Group(), b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 2), toon({ color: '#5a78f0', emissive: r.ch.col, ei: .4 })); m.add(b, new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8), matAdd(0xffd34d, .25))); d.multiplyScalar(105);
    this.put({ type: 'bomb', own: r, r: 0, life: 4, obj: m, col: '#ffd34d', upd: (dt, e) => { e.p.addScaledVector(d, dt); b.rotation.x += dt * 9; if (Math.random() < dt * 60) R.fx.burst(e.p, { n: 1, color: [0xffd34d, 0xff6d8f], speed: 4, size: 1.4, life: .4, k: K.star }); let go = e.t > 1.15 || !!R.block(e.p, 1.5) || R.edge(e.p) > 0; for (const q of this.foes(r)) if (e.t > .12 && q.p.distanceTo(e.p) < 8) go = true; if (!go) return; const p = e.p.clone(); R.fx.boom(p, [r.ch.col, r.ch.col2, 0xffffff], 16, UP.clone()); for (const c of [0xff6d8f, 0xffd34d, 0x6fe0ff]) R.fx.burst(p, { n: 24, color: c, speed: 44, size: 1.5, life: 1, k: K.star, drag: 2.6 }); R.sound('bigboom', p); R.shake(p, .6); this.blast(r, p, 15.5, { t: .95, push: 26 }); return false; } }, r.p.clone());
  }
  hook(r) { // 鎖でたぐり寄せ、そのまま体当たり
    const R = this.race, o = this.pick(r, this.aim(r, AIM.hook)), E = this.ev, md = E && r.remote ? E.md : !o || o.star > 0 ? 0 : o.shield > 0 ? 1 : 2, nr = r.remote ? 9 : 6.5; if (E) E.md = md; if (!o || !md) { r.boost(.9, 1.35); r.ram = 1; return; } if (md === 1) { o.shield = 0; R.on('guard', o); r.boost(.6, 1.25); return; } R.on('hook', o, r);
    const n = 22, m = new THREE.InstancedMesh(new THREE.TorusGeometry(.42, .13, 6, 10), matAdd(0xffd34d, 1), n), q = new THREE.Object3D(); m.frustumCulled = false; o.slow = 1.6; o.slowK = .72;
    R.fx.run(m, 1.9, (k, dt, e) => { for (let i = 0; i < n; i++) { q.position.lerpVectors(r.p, o.p, (i + .5) / n); q.lookAt(o.p); if (i % 2) q.rotateZ(1.57); q.rotateX(1.57); q.updateMatrix(); m.setMatrixAt(i, q.matrix); } m.instanceMatrix.needsUpdate = true; const g = r.p.distanceTo(o.p); if (!o.live || !r.live || r.spin > 0 || g < nr) { if (g < nr && r.spin <= 0) { if (o.hit(r)) o.kv.addScaledVector(r.dir, 30); else if (o.remote) r.ram = Math.max(r.ram, .6); } e.dead = true; return; } r.pull = o.p; r.pullT = .1; r.bT = Math.max(r.bT, .14); r.bK = 1.7; });
  }
  steal(r) { // かすめ風：いちばん近い相手から、ふうせんとアイテムを1つずつ
    const R = this.race, E = this.ev, o = this.pick(r, this.foes(r).filter(o => o.p.distanceTo(r.p) < 130 && !(o.inv > 0)).sort((a, b) => a.p.distanceToSquared(r.p) - b.p.distanceToSquared(r.p))[0]), told = E && r.remote; r.ghost = 2.5; if (!o) return; const gd = told ? E.gd : o.shield > 0 || o.star > 0 ? 1 : 0; if (E) E.gd = gd; if (gd) { o.shield = 0; R.on('guard', o); return; }
    const it = told ? E.sit : o.items[0], ix = o.items.indexOf(it); if (E) E.sit = it; if (ix >= 0) o.items.splice(ix, 1); if (it && r.items.length < 2) r.items.push(it); R.on('steal', o, r, it); const a = o.p.clone(), m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), matAdd(o.ch.col, .9)); o.inv = 1.2; R.fx.burst(a, { n: 20, color: [0xffd34d, 0xc9a2ff], speed: 16, size: 1.5, life: .6, k: K.star }); R.fx.run(m, .55, k => m.position.lerpVectors(a, r.p, k)); r.bal = Math.min(5, r.bal + 1); R.pop(o, r);
  }
  reflect(r, src, told) { const R = this.race; if (r.refT > R.time) return; if (R.net && !told && !r.remote) { const was = this.ev, e = this.ev = this.note(r, { tg: src?.idx ?? -1 }); this.reflect(r, src, true); this.ev = was; delete e.n; R.net.send('refl', e); return; } r.refT = R.time + .4; R.fx.ring(r.p, r.dir, 0xfff1a8, 2, 11, .4); R.on('reflect', r); if (src?.live && src !== r) this.star(r, V().copy(src.p).sub(r.p).normalize(), src, 3.5, '#f2c93a'); }
  blast(own, p, rad, o = {}) { let n = 0; for (const q of this.race.racers) { if (q === own || !q.live) continue; const d = q.p.distanceTo(p); if (d < rad && q.hit(own, o)) { n++; if (o.push) q.kv.addScaledVector(v1.copy(q.p).sub(p).normalize(), o.push); } } return n; }
  update(dt0) {
    const R = this.race, fx = R.fx;
    for (let i = this.ents.length - 1; i >= 0; i--) {
      const e = this.ents[i], lg = Math.min(e.lag || 0, dt0), dt = dt0 + lg; if (lg) e.lag -= lg; e.t += dt; e.life -= dt; let dead = e.life <= 0;
      if (e.upd) { if (e.upd(dt, e) === false) dead = true; }
      else {
        if (e.spin) { e.spin.rotation.z += dt * 12; e.spin.rotation.y += dt * 7; } if (e.arm) e.obj.scale.setScalar(Math.min(1, e.t * 3) * (e.big || 1) * (1 + .06 * Math.sin(e.t * 5)));
        if (e.tg) { const o = e.tg; if (!o.live || o.ghost > 0) e.tg = null; else { v1.copy(o.p).addScaledVector(o.dir, o.v * Math.min(.5, o.p.distanceTo(e.p) / e.v) * .7).sub(e.p); const g = v1.length(); v1.normalize(); v2.copy(e.vel).normalize(); const a = Math.acos(clamp(v1.dot(v2), -1, 1)), k = a > .001 ? Math.min(1, 2.5 * dt / a) : 1; v2.lerp(v1, k).normalize(); e.vel.copy(v2).multiplyScalar(e.v); if (g < 170) { o.missT = .25; o.missG = g; o.missF = v3.copy(e.p).sub(o.p).dot(o.dir) > 0; } if (a > 1.9 && g < 30) e.tg = null; } }
        const a = v3.copy(e.p); if (e.vel) {
          e.p.addScaledVector(e.vel, dt); e.obj.lookAt(v1.copy(e.p).add(e.vel)); if (Math.random() < dt * 60) fx.burst(e.p, { n: 1, color: e.col, speed: 2, size: 1.6, life: .45, k: K.star });
          let n = null; const h = R.block(e.p, 1); if (h) n = v1.copy(h.n); else if (R.edge(e.p) > 0) n = R.edgeN(e.p, v1); if (n) { if (e.bn-- > 0) { e.vel.addScaledVector(n, -2 * Math.min(0, e.vel.dot(n))); if (h) e.p.addScaledVector(n, h.d); else R.keep(e.p); fx.burst(e.p, { n: 6, color: e.col, speed: 10, size: 1.2, life: .3 }); } else { dead = true; fx.burst(e.p, { n: 12, color: e.col, speed: 14, size: 1.4, life: .4 }); } }
        }
        if (!dead) for (const q of R.racers) { if (!q.live || q === e.own && e.t < (e.arm ? 1 : .8) || e.arm && e.t < e.arm || q.remote && !e.vel) continue; const rr = e.r * (q.mochi > 0 ? 2 : 1); if (seg(a, e.p, q.p) > rr * rr) continue; q.hit(e.own === q ? null : e.own); if (e.nid && !q.remote) R.net?.send('kill', { i: q.idx, id: e.nid }); fx.burst(e.p, { n: 18, color: [e.col, 0xffffff], speed: 18, size: 1.6, life: .5, k: K.star }); dead = true; break; }
        if (!dead && e.vel) for (const o of this.ents) if (o.arm && o.p.distanceToSquared(e.p) < 26) { dead = true; o.life = 0; fx.burst(e.p, { n: 16, color: [e.col, 0x8a7bd8], speed: 16, size: 1.5, life: .5 }); }
      }
      if (dead) { e.end?.(e); e.obj.removeFromParent(); this.ents.splice(this.ents.indexOf(e), 1); }
    }
  }
  near(r, d) { return this.foes(r).filter(o => o.p.distanceTo(r.p) < d).sort((a, b) => a.p.distanceToSquared(r.p) - b.p.distanceToSquared(r.p)); }

  // ============ 固有アイテム ============
  u1(r) { // 時戻しの星界
    const R = this.race, c = 0x8fc8ff, g = new THREE.Group(); R.flash('#7fb8ff', .7); R.tintAll('#4a8ef2', 1.7); g.add(new THREE.Mesh(new THREE.TorusGeometry(26, .9, 8, 64), matAdd(c)), new THREE.Mesh(new THREE.TorusGeometry(21, .3, 6, 64), matAdd(0xffe04a))); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(i % 3 ? .7 : 1.4, i % 3 ? 3 : 5, .5), matAdd(0xfff3b0)), a = i / 12 * 6.283; m.position.set(Math.sin(a) * 22.5, Math.cos(a) * 22.5, 0); m.rotation.z = -a; g.add(m); }
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 19, .6).translate(0, 9, 0), matAdd(0xffffff)); g.add(h1); R.fx.run(g, 2, (k, dt) => { g.position.copy(r.p).addScaledVector(r.dir, 70).setY(r.p.y + 8); g.lookAt(r.p); g.scale.setScalar(Math.min(1, k * 6)); h1.rotation.z += dt * 17; g.traverse(o => { if (o.material) o.material.opacity = Math.min(1, (1 - k) * 3) * .9; }); });
    if (r.bal < 3) { if (!r.remote) r.bal++; R.fx.ball(r.p, c, 1, 8, .5); } for (const o of this.pickN(r, this.near(r, 150).slice(0, 2))) if (o.hit(r, { t: .4 })) { o.rew = 1.15; o.spin = 0; o.hbk = 0; R.on('rewind', o, r); R.fx.ring(o.p, o.dir, c, 1, 7, .6); } r.boost(1.1, 1.34);
  }
  u3(r) { // 真宵の入れ替わり
    const R = this.race, E = this.ev, told = E && r.remote, o = this.pick(r, this.aim(r, [200, 1.2]) || this.near(r, 260)[0]), dark = [0x7a3aff, 0xc41f3a, 0x2a1050], bats = p => { for (let i = 0; i < 3; i++) R.fx.burst(p, { n: 16, color: dark, speed: 26, size: 2.4, life: 1, k: i ? K.leaf : K.puff, add: i ? 1 : 0, drag: 2 }); R.fx.ball(p, 0x7a3aff, 1, 12, .6, .7); }; R.flash('#2a1050', .75); r.ghost = 3.5; if (!o || (told ? !E.sw : o.star > 0)) { r.boost(1, 1.32); return; }
    const [A, B] = told ? E.sw : [r, o].map(q => [q.p.x, q.p.y, q.p.z, q.yaw]), b = V(B[0], B[1], B[2]); if (E) E.sw = [A, B]; const go = (q, k) => { q.p.set(k[0], k[1], k[2]); q.yaw = k[3]; q.frame(); }; bats(b); bats(V(A[0], A[1], A[2])); if (!r.remote) go(r, B); if (o.live) { go(o, A); if (o.remote) o.hold = R.t + .5; } r.hist.length = o.hist.length = 0; if (r.human) R.c.yaw = r.yaw; if (o.human) R.c.yaw = o.yaw; R.on('swap', r, o); R.fx.run(null, .2, null, () => { R.fx.boom(o.p.clone(), dark, 13); o.hit(r); this.blast(r, r.remote ? b : r.p, 17, { push: 24 }); }); r.boost(1, 1.32);
  }
  u5(r) { // 夢の特急
    const R = this.race, t = makeTrain(4), H = []; r.train = 5; r.inv = 0; const at = (q, o) => { for (let i = 1; i < H.length; i++) { const a = H[i - 1], b = H[i]; if (b.d >= q) return o.lerpVectors(a.p, b.p, b.d > a.d ? (q - a.d) / (b.d - a.d) : 0); } return o.copy(H.at(-1).p); };
    R.fx.run(t, 5, (k, dt) => { const mv = H[0] ? H[0].p.distanceTo(r.p) : 0; if (mv > 25) H.length = 0; for (const h of H) h.d += mv; H.unshift({ p: r.p.clone(), d: 0 }); while (H.length > 3 && H.at(-2).d > 60) H.pop(); const sc = Math.max(.01, Math.min(1, k * 12, (1 - k) * 12)); t.userData.cars.forEach((c, i) => { at(i * 10.5, c.position); at(Math.max(0, i * 10.5 - 3.2), v1); if (v1.distanceToSquared(c.position) < .01) v1.copy(c.position).add(r.dir); c.position.y -= 1; v1.y -= 1; c.lookAt(v1); c.scale.setScalar(sc); }); if (Math.random() < dt * 50) R.fx.burst(r.p, { n: 2, color: [0xffe08a, 0xffb0dc, 0x9fe8ff], speed: 9, size: 2, life: .9, k: K.star, spread: 3 }); }, () => { r.inv = 1; r.boost(.6, 1.25); });
  }
  u6(r) { r.shield = Math.max(r.shield, 6); r.boost(1.2, 1.34); const o = this.pick(r, this.aim(r, [240, 1.6]) || this.near(r, 400)[0]); if (o) this.drop(r, o, { rad: 23, wait: 1.4, col: [0xfff3b0, 0xffb0dc, 0x9fd0ff], size: 11, mat: new THREE.MeshBasicMaterial({ color: 0xfff6d0 }), halo: 0xffe28a }); }
  u9(r) { const o = this.pick(r, this.race.order.find(o => o !== r && o.live)); r.boost(1, 1.32); if (o) this.drop(r, o, { rad: 28, wait: 1.9, col: [0xff7a2a, 0xffc04a, 0x7a3a1a], size: 14, det: 1, mat: toon({ color: '#6a3418', ramp: 'rock', emissive: '#ff5a1a', ei: .35 }), halo: 0xff6a2a }); }
  drop(r, tg, o) { // 空から大きなものを落とす
    const R = this.race, g = new THREE.Group(), b = new THREE.Mesh(new THREE.IcosahedronGeometry(o.size, o.det ?? 4), o.mat), mk = new THREE.Group(), c = tg.p.clone(), T = o.wait + .5; g.add(b, new THREE.Mesh(new THREE.SphereGeometry(o.size * 1.4, 20, 14), matAdd(o.halo, .35))); for (const y of [-6, 0, 6]) { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), matAdd(o.halo, y ? .35 : .9)); m.position.y = y; mk.add(m); } R.scene.add(mk); R.on('drop', r, tg);
    this.add({ type: 'fx', r: 0, life: 9, obj: g, upd: (dt, e) => {
      if (e.t < o.wait && tg.live) { v1.copy(tg.p).addScaledVector(tg.dir, tg.v * (T - e.t) * .85); R.keep(v1); c.lerp(v1, 1 - Math.exp(-7 * dt)); if (tg.human) { tg.missT = .3; tg.missG = null; } } mk.position.copy(c); const s = o.rad * (1.5 - .5 * Math.min(1, e.t / o.wait)); mk.scale.set(s, 1, s);
      const k = clamp((e.t - o.wait) / .5, 0, 1); g.position.copy(c); g.position.y += 95 * (1 - k * k); b.rotation.x += dt * 4; g.scale.setScalar(Math.min(1, e.t / o.wait * 1.05)); if (k > 0 && Math.random() < dt * 90) R.fx.burst(g.position, { n: 3, color: o.col, speed: 8, size: 4, life: .7, spread: o.size * .6 });
      if (k >= 1) { R.fx.boom(c.clone(), o.col, o.rad, UP.clone()); R.shake(c, 1.2); R.flash('#' + new THREE.Color(o.halo).getHexString(), .35); this.blast(r, c, o.rad, { t: 1.2, push: 30 }); R.sound('bigboom', c); return false; } }, end: () => mk.removeFromParent() });
  }
  u7(r) { // 巨木の大進撃
    const R = this.race, h = new THREE.Group(); h.add(new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 16, 10).translate(0, 8, 0), toon({ color: '#8a5a38' })), new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 11, 18).rotateX(Math.PI / 2).translate(0, 17, 0), toon({ color: '#b07a48' }))); for (const z of [-5.4, 5.4]) h.add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, .9, 18).rotateX(Math.PI / 2).translate(0, 17, z), toon({ color: '#8cbf4a' })));
    let hit = false; R.fx.run(h, .8, k => { h.position.copy(r.p).addScaledVector(r.dir, 4); h.position.y -= 2; h.lookAt(v1.copy(h.position).add(r.dir)); h.rotateX(-1 + 2.6 * Math.min(1, (k / .5) ** 3)); h.scale.setScalar(Math.min(1, k * 8) * (k > .8 ? (1 - k) * 5 : 1) + .01); if (k > .5 && !hit) { hit = true; const p = r.p.clone().addScaledVector(r.dir, 14); R.fx.boom(p, [0xffd36a, 0x8cbf4a], 20, r.dir.clone()); R.shake(p, 1); R.sound('bigboom', p); this.blast(r, p, 21, { t: 1.1, push: 30 }); wave(p, r.dir.clone()); } }); r.boost(1, 1.32);
    const wave = (p0, d) => { let n = 0; R.fx.run(null, 1.8, k => { while (n < 8 && n * 20 < k * 200) { const p = p0.clone().addScaledVector(d, 16 + n * 19).addScaledVector(v1.crossVectors(d, UP).normalize(), [0, -8, 8][n % 3]); n++; if (R.edge(p) > 0) { n = 8; break; } const t = makeTree(), o = { x: p.x, z: p.z, y0: p.y - 11, y1: p.y + 12, r: 3, own: r }; t.position.copy(p); R.solids.push(o); R.fx.burst(p, { n: 14, color: [0x8cd45a, 0xffd36a], k: K.leaf, speed: 22, size: 1.8, life: .9 }); this.blast(r, p, 13, { t: 1.1, push: 22 }); this.add({ type: 'fx', r: 0, life: 7, obj: t, upd: (dt, e) => { const g = Math.min(1, e.t * 3.2, e.life * 2); t.scale.set(g, Math.max(.01, g), g); }, end: () => R.solids.splice(R.solids.indexOf(o), 1) }); } }); };
  }
  u10(r) { // 聖夜の静止
    const R = this.race; R.flash('#ffffff', .8); R.stopT = 2.8; for (const o of this.near(r, 130)) { if (o.star > 0 || o.mochi > 0) continue; if (o.shield > 0) { o.shield = 0; continue; } o.freeze = 2.8; o.inv = 0; R.fx.ring(o.p, o.dir, 0xdff4ff, 1, 6, .8); R.on('freeze', o, r); } r.boost(2.8, 1.35);
    R.fx.run(null, 2.8, () => { for (let i = 0; i < 3; i++) R.fx.burst(v1.copy(r.p).addScaledVector(r.dir, 30).add(v2.set((Math.random() - .5) * 90, 14 + Math.random() * 12, (Math.random() - .5) * 90)), { n: 1, color: [0xffffff, 0xdff4ff, 0xffe28a], speed: 3, size: 1.5, life: 1.6, k: i ? K.glow : K.star, grav: 9 }); });
  }
  u11(r) { const R = this.race; r.mochi = 7; r.inv = 0; R.fx.ball(r.p, 0xfff1a8, 1, 14, .6); R.fx.ring(r.p, r.dir, 0xf2c93a, 2, 16, .6); }
  u12(r) { // 神撃
    const R = this.race; r.bolt = 4.2; r.inv = 0; R.flash('#ffd0ea', .6); R.fx.bolt(r.p.clone().addScaledVector(UP, 80), r.p, 0xff8fc0, 1.4, .5); let t = 0; R.fx.run(null, 4.2, (k, dt) => { t -= dt; if (Math.random() < dt * 40) R.fx.burst(r.p, { n: 3, color: [0xff8fc0, 0xffe88a, 0xffffff], speed: 16, size: 1.6, life: .4, k: K.star }); if (t > 0) return; t = .4; const o = this.near(r, 38).find(q => !(q.inv > 0)); if (!o) return; this.hammer(o.p.clone(), UP); R.fx.bolt(o.p.clone().addScaledVector(UP, 70), o.p, 0xffe88a, 1.1, .4); R.fx.boom(o.p.clone(), [0xffe88a, 0xff8fc0], 9); o.hit(r, { t: 1.1 }); R.sound('thunder', o.p); });
  }
  u13(r) { // 夕闇の墓場
    const R = this.race, c = R.keep(r.p.clone().addScaledVector(r.dir, 62), 20), g = new THREE.Group(), P = [], RAD = 44; R.flash('#5a2a8a', .55); g.position.copy(c); const s = new THREE.Mesh(new THREE.SphereGeometry(RAD, 32, 18), new THREE.MeshBasicMaterial({ color: 0x5a2a9a, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, fog: false })); g.add(s); for (let i = 0; i < 9; i++) { const m = makePumpkin(2.8), a = i * 2.4, q = RAD * (.3 + .6 * (i % 3) / 2); m.position.set(Math.cos(a) * q, Math.sin(i * 1.9) * 16, Math.sin(a) * q); m.rotation.y = a; g.add(m); P.push(m); }
    this.add({ type: 'fx', r: 0, life: 6, obj: g, upd: (dt, e) => { const k = Math.min(1, e.t * 3); g.scale.setScalar(k); P.forEach((m, i) => { m.rotation.y += dt; m.position.y += Math.sin(e.t * 2 + i) * dt * 2; }); for (const q of this.foes(r)) if (!q.safe && q.p.distanceTo(c) < RAD) { q.slow = .2; q.slowK = .62; } if (Math.random() < dt * 60) R.fx.burst(v1.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(RAD * 1.3).add(c), { n: 1, color: [0xa86aff, 0xf07f22], speed: 4, size: 3, life: .9 }); }, end: () => { for (const m of P) { const p = m.position.clone().add(c); R.fx.boom(p, [0xf07f22, 0xa86aff], 12); this.blast(r, p, 17, { t: 1.1 }); } R.sound('bigboom', c); } }); r.boost(1, 1.32);
  }
  u16(r) { // 紅梅の初日の出。発動時に向いていた方向に扇状に広がる。
    const R = this.race, axis = r.dir.clone();
    for (const side of [0, -1, 1]) {
      const p = r.p.clone().addScaledVector(axis, side ? 42 : 60).addScaledVector(r.f.r, side * 34);
      R.keep(p, 20);
      this.bloom(p, axis, side ? .72 : .42, 23, () => this.blast(r, p, 23));
    }
  }
  u14(r) { // 貫く光
    const R = this.race, m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), matAdd(0xa8f4ec, .42)), c = new THREE.Mesh(m.geometry, matAdd(0xffffff, .85)), d = r.dir.clone(); c.scale.set(.45, .45, 1); m.add(c); m.frustumCulled = c.frustumCulled = false; r.shield = Math.max(r.shield, 5); R.flash('#dff8ff', .5); const o = this.aim(r, [220, .5]); if (o) d.copy(this.lead(r, o, 300)); this.way(r, d);
    R.fx.run(m, 2.7, (k, dt) => { d.lerp(r.dir, 1 - Math.exp(-3 * dt)).normalize(); const len = 230 * Math.min(1, k * 5), w = 4.6 * Math.min(1, k * 8, (1 - k) * 6) * (1 + .08 * Math.sin(k * 160)); m.position.copy(r.p).addScaledVector(d, 4); m.lookAt(v1.copy(m.position).add(d)); m.scale.set(w, w, len); for (const q of this.foes(r)) { v1.copy(q.p).sub(r.p); const a = v1.dot(d); if (a > 2 && a < len && v1.addScaledVector(d, -a).length() < w + 2.6 && q.hit(r, { t: 1.1 })) R.fx.boom(q.p.clone(), [0xa8f4ec, 0x94a6e4], 9); } });
  }
}

const seg = (a, b, p) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = x * x + y * y + z * z, k = l ? clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / l, 0, 1) : 0; return (a.x + x * k - p.x) ** 2 + (a.y + y * k - p.y) ** 2 + (a.z + z * k - p.z) ** 2; };
