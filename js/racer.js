// 走者：飛行の物理、ドリフト、ターボ、CPUの操縦
import * as THREE from 'three';
import { clamp, lerp, damp, mod, smooth } from './track.js';
const V = () => new THREE.Vector3();
export const BASE = 70, CLASSES = [{ name: 'そよかぜ', k: .84 }, { name: 'はやて', k: 1 }, { name: 'しっぷう', k: 1.13 }];
// CPUの強さ。base=基本の速さ、low/up=自分が遅れた時/先行した時の加減、rocket=ロケットスタート率、use=アイテムを使うまでの間、dodge=回転する羽根をよける率
export const CPUS = [
  { name: 'よわい', base: .88, low: -.12, up: .06, rocket: .25, use: 1.3, dodge: .45 },
  { name: 'ふつう', base: .94, low: -.08, up: .08, rocket: .5, use: 1, dodge: .6 },
  { name: 'つよい', base: 1, low: -.035, up: .1, rocket: .8, use: .7, dodge: .8 },
  { name: 'おに', base: 1.03, low: -.02, up: .11, rocket: 1, use: .45, dodge: .93 },
];
export const DR = [.75, 1.75, 3], DRCOL = ['#5fd8ff', '#ffb03a', '#d47bff'], DRB = [.65, 1.25, 2.1]; // ドリフトの段階：ためる秒数、色、加速の秒数
const X = 1.7;

export class Racer {
  constructor(race, ch, slot, human) {
    this.race = race; this.ch = ch; this.human = human; this.slot = slot; const [a, b, c, d, e] = ch.st;
    this.top = BASE * race.cls.k * (.962 + .0072 * a); this.acc = .62 + .105 * b; this.hnd = (1.2 + .062 * c) * Math.sqrt(race.cls.k); this.wt = .65 + .075 * d; this.tb = .74 + .052 * e;
    this.p = V(); this.f = {}; this.dir = V(); this.s = 0; this.prog = 0; this.x = this.y = 0; this.v = 0; this.psi = this.th = 0; this.kx = this.ky = 0; this.steer = this.pit = 0;
    this.dr = 0; this.drT = 0; this.lvl = 0; this.bT = 0; this.bK = 1.3; this.spin = 0; this.spinD = 1; this.inv = 0; this.star = 0; this.shield = 0; this.slow = 0; this.slowK = 1; this.freeze = 0; this.rew = 0; this.fog = 0; this.ghost = 0; this.train = 0; this.mochi = 0; this.bolt = 0; this.shrink = 0; this.mag = 0; this.sizeK = 1;
    this.trick = 0; this.trickW = 0; this.slip = 0; this.wind = 0; this.off = false; this.fe = 0; this.items = []; this.roul = 0; this.holdT = 0; this.rank = slot + 1; this.lap = 1; this.done = false; this.time = 0; this.hist = []; this.hT = 0; this.roll = 0; this.yawV = 0; this.uniMiss = 0; this.cast = 0; this.missT = 0;
    this.ai = { lane: (Math.random() - .5) * 1.1, ly: (Math.random() - .5) * .9, t: 0, tx: 0, ty: 0, use: 0, skill: .955 + Math.random() * .045 };
    this.last = {};
  }
  place(prog, x, y) { const t = this.race.track; this.prog = prog; this.s = mod(prog, t.L); this.x = x; this.y = y; t.at(this.s, this.f); t.pos(this.s, x, y, this.p); this.setDir(); }
  setDir() { const f = this.f, c = Math.cos(this.th); this.dir.copy(f.t).multiplyScalar(Math.cos(this.psi) * c).addScaledVector(f.r, Math.sin(this.psi) * c).addScaledVector(f.u, Math.sin(this.th)); }
  get safe() { return this.inv > 0 || this.star > 0 || this.train > 0 || this.mochi > 0 || this.bolt > 0 || this.ghost > 0; }
  boost(t, k = 1.32, kick = true) { this.bT = Math.max(this.bT, t * (k > 1.29 ? this.tb : 1)); this.bK = this.bT > 0 ? Math.max(this.bK, k) : k; if (kick) this.v = Math.max(this.v, this.top * (k - .1)); this.race.on('boost', this, t); }
  // 攻撃を受ける。防いだら false
  hit(src, o = {}) {
    if (this.done && !o.force) return false; if (this.mochi > 0 && src && src !== this) { this.race.items.reflect(this, src); return false; } if (this.safe) return false;
    if (this.shield > 0) { this.shield = 0; this.inv = .8; this.race.on('guard', this); return false; }
    this.spin = o.t ?? (src ? 1.05 : .75); this.spinD = this.spin; this.v *= o.v ?? (src ? .3 : .5); this.inv = this.spin + 1.5; this.dr = 0; this.drT = 0; this.bT = 0; this.trick = 0; const n = Math.min(3, this.fe); this.fe -= n; this.race.on('hit', this, src, n); return true;
  }
  update(dt, inp) {
    const R = this.race, tr = R.track, cd = R.state === 'count'; if (cd) { this.hover(dt, inp); return; }
    if (!this.done) this.time = R.time;
    for (const k of ['inv', 'star', 'shield', 'slow', 'fog', 'ghost', 'train', 'mochi', 'bolt', 'shrink', 'mag', 'trick', 'trickW', 'cast', 'wind', 'missT', 'freeze']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.rew > 0) { // 時間を巻き戻される
      this.rew -= dt; const n = this.hist.length; if (n > 1) { this.hbk = (this.hbk || 0) + dt * 15; while (this.hbk >= 1 && this.hist.length > 1) { this.hist.pop(); this.hbk--; } const h = this.hist[this.hist.length - 1], q = 1 - Math.exp(-14 * dt); this.place(lerp(this.prog, h[0], q), lerp(this.x, h[1], q), lerp(this.y, h[2], q)); this.psi = h[3]; this.v = this.top * .6; } if (this.rew <= 0) this.inv = 1; return;
    }
    if ((this.hT += dt) > .1) { this.hT = 0; this.hist.push([this.prog, this.x, this.y, this.psi]); if (this.hist.length > 40) this.hist.shift(); }
    let sd = dt; if (this.freeze > 0) sd = dt * .1;
    let st = clamp(inp.steer, -1, 1), pi = clamp(inp.pitch, -1, 1); if (this.spin > 0) { this.spin = Math.max(0, this.spin - sd); st = pi = 0; }
    if (this.train > 0) { st = clamp(-this.psi * 2 - this.x * .06 + this.f.k * this.v / this.hnd, -1.6, 1.6); pi = clamp(-this.y * .1, -1, 1); }
    this.steer = damp(this.steer, st, Math.abs(st) > Math.abs(this.steer) ? 11 : 15, sd); this.pit = damp(this.pit, pi, 10, sd);
    // --- ドリフト
    const canD = this.spin <= 0 && this.v > this.top * .45 && !this.train && this.freeze <= 0;
    if (inp.driftP && this.trickW > 0 && canD) { this.trickW = 0; this.trick = .6; this.boost(.95, 1.3); R.on('trick', this); }
    if (inp.drift && canD) { if (!this.dr && Math.abs(st) > .25 && this.trick <= 0) { this.dr = Math.sign(st); this.drT = 0; this.lvl = 0; R.on('drift', this); } }
    if (this.dr) {
      this.drT += sd * (.75 + .55 * clamp(st * this.dr, -.4, 1)) * (.9 + .02 * this.ch.st[4]); const l = this.drT > DR[2] ? 3 : this.drT > DR[1] ? 2 : this.drT > DR[0] ? 1 : 0; if (l > this.lvl) { this.lvl = l; R.on('charge', this, l); }
      if (!inp.drift || !canD || this.off && this.bT <= 0) { if (this.lvl && canD && !inp.drift) { this.boost(DRB[this.lvl - 1], [1.26, 1.3, 1.34][this.lvl - 1]); R.on('mini', this, this.lvl); } this.dr = 0; this.drT = 0; this.lvl = 0; }
    }
    // --- 向き
    const spd = clamp(this.v / this.top, 0, 1.4), auth = smooth(0, .35, spd) * (1.06 - .1 * spd);
    let rate = this.steer * this.hnd; if (this.dr) rate = this.dr * this.hnd * (.86 + .62 * this.steer * this.dr); if (this.bolt > 0 || this.train > 0) rate *= 1.35;
    this.yawV = rate; this.psi += rate * auth * sd;
    { // 手を離したら、コースの向きへやさしく戻す
      const free = 1 - Math.min(1, Math.abs(st) * 1.6), as = this.human ? R.assist : 1.2; if (this.human && R.assist > 0 && !this.train) { const g = R.assist > 2 ? .85 : .55; this.psi += this.f.k * this.v * sd * g * (this.dr ? .5 : 1); const e = Math.abs(this.x) / this.f.w; if (e > .72 && this.x * this.psi > 0) this.psi *= Math.exp(-(e - .72) * (R.assist > 2 ? 14 : 8) * sd * (this.dr ? .6 : 1)); } const aim = clamp(-this.x / this.f.w * .22, -.25, .25); if (!this.dr) this.psi += (aim - this.psi) * (1 - Math.exp(-as * free * sd));
      const lim = 1.05; if (Math.abs(this.psi) > lim) this.psi = damp(this.psi, Math.sign(this.psi) * lim, 7, sd);
    }
    const ey = this.y / this.f.h; let tp = this.pit * .6; if (ey > .8 && tp > 0) tp *= clamp((1.12 - ey) / .32, 0, 1); if (ey < -.8 && tp < 0) tp *= clamp((1.12 + ey) / .32, 0, 1); this.th = damp(this.th, tp, 7, sd);
    // --- 速さ
    const over = Math.max(Math.abs(this.x) - this.f.w, (Math.abs(this.y) - this.f.h) * 1.2); this.off = over > (this.human ? 1.6 : .4);
    const bst = this.bT > 0, free = bst || this.star > 0 || this.safe && this.inv <= 0; if (bst) this.bT -= sd; else this.bK = 1.2;
    let vt = this.top * (1 + .0055 * this.fe) * (bst ? this.bK : 1) * (this.star > 0 ? 1.17 : 1) * (this.wind > 0 ? 1.16 : 1) * (this.train > 0 ? 1.62 : 1) * (this.bolt > 0 ? 1.45 : 1) * (this.mochi > 0 ? 1.13 : 1) * (this.ghost > 0 ? 1.12 : 1);
    if (this.off && !free) vt *= this.human ? .7 : .56; if (this.slow > 0 && !free) vt *= this.slowK; if (this.shrink > 0) vt *= .8; vt *= 1 - this.f.t.y * .09; if (inp.brake) vt *= .45; if (this.dr) vt *= .985; vt *= 1 - .035 * Math.abs(this.steer) * (this.dr ? 0 : 1); if (!this.human || this.done) vt *= this.rub || 1; if (this.done) vt *= .82; if (this.spin > 0) vt *= .4;
    this.v += (vt - this.v) * (1 - Math.exp(-(this.v > vt ? (inp.brake ? 3 : this.off && !free ? 2.4 : 1.25) : bst || this.train || this.bolt ? 5 : this.acc) * sd));
    // --- 移動
    this.setDir(); const f = this.f; this.p.addScaledVector(this.dir, this.v * sd).addScaledVector(f.r, this.kx * sd).addScaledVector(f.u, this.ky * sd); this.kx *= Math.exp(-3.6 * sd); this.ky *= Math.exp(-3.6 * sd);
    const s0 = this.s, hx = this.dir.clone(); let s1 = tr.project(this.p, this.s); const ds = s1 - s0; this.s = mod(s1, tr.L); this.prog += ds; tr.at(this.s, f);
    const dx = this.p.x - f.p.x, dy = this.p.y - f.p.y, dz = this.p.z - f.p.z; this.x = dx * f.r.x + dy * f.r.y + dz * f.r.z; this.y = dx * f.u.x + dy * f.u.y + dz * f.u.z;
    this.psi = Math.atan2(hx.dot(f.r), Math.max(.02, hx.dot(f.t)));
    // 風の道の外は、押し戻される
    const ex = Math.abs(this.x) - f.w, eyy = Math.abs(this.y) - f.h; if (ex > 0) { const m = 9; this.x -= Math.sign(this.x) * Math.min(ex, ex * (1.6 + ex * .22) * sd); if (Math.abs(this.x) > f.w + m) this.x = Math.sign(this.x) * (f.w + m); } if (eyy > 0) { this.y -= Math.sign(this.y) * Math.min(eyy, eyy * 4.5 * sd); if (Math.abs(this.y) > f.h + 6) this.y = Math.sign(this.y) * (f.h + 6); }
    if (ex > 0 || eyy > 0) this.p.copy(f.p).addScaledVector(f.r, this.x).addScaledVector(f.u, this.y);
    this.ds = ds; this.s0 = s0; R.checkHazards(this, ds, sd);
    // --- 周回
    const lap = Math.floor(this.prog / tr.L) + 1; if (lap > this.lap) { this.lap = lap; R.on('lap', this, lap); }
    // --- アイテム
    if (this.roul > 0) { this.roul -= dt; if (inp.itemP && this.roul < 1.1) this.roul = 0; if (this.roul <= 0) { this.roul = 0; this.items.push(R.items.draw(this)); this.holdT = 0; R.on('got', this); } }
    else if (inp.itemP && this.items.length && this.spin <= 0 && this.freeze <= 0 && !this.train && !this.done) R.items.use(this, inp.back);
    this.holdT += dt;
  }
  hover(dt, inp) { this.steer = damp(this.steer, inp.steer * .4, 6, dt); this.rev = inp.drift || inp.driftP; }

  // ---- CPU ----
  think(dt, inp) {
    const R = this.race, tr = R.track, a = this.ai, f = this.f; a.t -= dt; inp.driftP = inp.itemP = inp.back = inp.brake = false;
    if (a.t <= 0) { // 次に向かう場所を決める
      a.t = .22 + Math.random() * .15; if (Math.random() < .04) { a.lane = (Math.random() - .5) * 1.2; a.ly = (Math.random() - .5) * 1; }
      let tx = a.lane * f.w * .75 + clamp(tr.at(this.s + 50, a.f ||= {}).k * 420, -f.w * .55, f.w * .55), ty = a.ly * f.h * .7, best = 1e9;
      for (const h of R.good) { const g = mod(h.s - this.s, tr.L); if (g < 12 || g > 130 || h.off > 0) continue; if (h.type === 'item' && (this.items.length > 1 || this.roul > 0)) continue; const d = g * .5 + Math.hypot(h.x - this.x, h.y - this.y) * (h.type === 'boost' ? 1.6 : 2.4) + (h.type === 'feather' ? 70 : 0) + (h.idx % 7 === this.slot % 7 ? -14 : 0); if (d < best && Math.hypot(h.x - this.x, h.y - this.y) < g * .42) { best = d; tx = h.x; ty = h.y; } }
      a.avoid = 0; for (const h of R.dangers(this)) { const g = mod(h.s - this.s, tr.L); if (g > 75 || g < 1) continue; const dx = tx - h.x, dy = ty - h.y, r = h.r + 3; if (Math.abs(dx) < r && Math.abs(dy) < r) { if (Math.abs(this.x - h.x) > Math.abs(this.y - h.y) || h.tall) tx = h.x + (Math.sign(this.x - h.x) || 1) * (r + 1.5); else ty = h.y + (Math.sign(this.y - h.y) || 1) * (r + 1); if (Math.abs(tx) > f.w) tx = h.x - Math.sign(tx) * (r + 1.5); } }
      a.tx = clamp(tx, -f.w * .88, f.w * .88); a.ty = clamp(ty, -f.h * .82, f.h * .82);
      a.k = 0; for (const q of [15, 35, 55]) a.k += tr.at(this.s + q, a.f).k / 3;
      const lead = R.human && !R.human.done ? R.human.prog - this.prog : 0; this.rub = a.skill * R.cpu.base * (1 + clamp(lead / 900, R.cpu.low, R.cpu.up));
    }
    const look = 26 + this.v * .28, pd = clamp((a.tx - this.x) / look, -.7, .7), need = tr.at(this.s + this.v * .12, a.f).k * this.v / this.hnd; inp.steer = clamp((pd - this.psi) * 3.4 + need, -1, 1); inp.pitch = clamp((a.ty - this.y) * .16, -1, 1); if (this.fog > 0 || this.slow > 0 && this.slowK < .8) inp.steer = clamp(inp.steer + Math.sin(R.time * 3 + this.slot) * .25, -1, 1);
    const kn = a.k * this.v / this.hnd; if (!this.dr) { if (Math.abs(kn) > .52 && Math.sign(kn) === Math.sign(inp.steer) && Math.abs(inp.steer) > .3) { inp.drift = true; } else inp.drift = false; } else { const over = (this.psi - pd) * this.dr; inp.steer = clamp((pd - this.psi) * 3 + (need - this.dr * .86) / .62, -1, 1); inp.drift = !(Math.abs(kn) < .3 && (this.lvl > 0 || this.drT > .5) || over > .55 || this.lvl > 2 || a.k * this.dr < -.001); }
    if (this.trickW > 0 && Math.random() < .12) inp.driftP = true;
    // アイテムの使いどころ
    if (this.items.length && this.roul <= 0) { if (this.holdT < dt * 2) a.use = (1.2 + Math.random() * 4.5) * R.cpu.use; a.use -= dt; const it = this.items[0]; let ok = a.use <= 0;
      if (ok) { const near = (lo, hi) => R.racers.some(o => o !== this && !o.done && o.prog - this.prog > lo && o.prog - this.prog < hi); if (it === 'trap') ok = near(-70, -4) || a.use < -8; if (it === 'shot') ok = near(5, 70) && Math.abs(a.k) < .006 || a.use < -8; if (it === 'homing' || it === 'fog' || it === 'bell') ok = this.rank > 1 || a.use < -8; if (it === 'boost' || it === 'triple') ok = Math.abs(a.k) < .007 || this.off; if (it === 'shield') ok = this.missT > 0 || a.use < -3; if (it === 'uni') ok = R.time > 12 && R.items.uniQuiet() && (this.rank > 1 || a.use < -7); if (R.time < 5) ok = false; }
      if (ok) { inp.itemP = true; a.use = 1 + Math.random() * 2; } }
  }
}
export { X as SCALE };
