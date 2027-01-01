// 走者：飛行の物理、ドリフト、ターボ、CPUの操縦
import * as THREE from '../lib/three.module.min.js?v=1.15.0';
import { clamp, lerp, damp, mod, smooth, CR } from './track.js?v=1.15.0';
import { forkPlan, forkAim, forkItems, nextFork, ready } from './forks.js?v=1.15.0';
import { raceInput } from './expert.js?v=1.15.0';
const V = () => new THREE.Vector3();
export const BASE = 70, CLASSES = [{ name: 'そよかぜ', k: .84 }, { name: 'はやて', k: 1 }, { name: 'しっぷう', k: 1.13 }];
// CPUの強さ。飛ぶ速さは全員プレイヤーと同じで、ちがうのは腕前だけ
// line=インを攻める度合い、drift=ドリフトする率、lvl=ためる段階、sight=先を見る距離、err=ねらいのずれ、dodge=よけ方を読める率、cut=近道をねらう率、rocket=ロケットスタート率、use=アイテムを使うまでの間、smart=アイテムの使い分け、trick=ピンクの輪で加速する率、slip=前の相手の風よけをねらう率、pick=輪や羽を見つけて取りに行く率、brk=急カーブで減速してしまう率、brkV=どこまで減速するか、wide=カーブで外側へふくらんでしまう率
export const CPUS = [
  { name: 'よわい', line: 0, drift: 0, lvl: 1, sight: 40, err: .5, dodge: .15, cut: 0, rocket: 0, use: 3, smart: 0, trick: 0, slip: 0, pick: .08, brk: .85, brkV: .66, wide: .65 },
  { name: 'ふつう', line: .15, drift: .25, lvl: 1, sight: 48, err: .34, dodge: .3, cut: .05, rocket: .2, use: 2, smart: 0, trick: 0, slip: 0, pick: .12, brk: .8, brkV: .69, wide: .45 },
  { name: 'つよい', line: .35, drift: .55, lvl: 1, sight: 62, err: .25, dodge: .5, cut: .3, rocket: .45, use: 1.1, smart: .4, trick: .75, slip: 0, pick: .55, brk: .4, brkV: .78, wide: .12 },
  { name: 'おに', line: .65, drift: .8, lvl: 2, sight: 80, err: .15, dodge: .75, cut: .6, rocket: .75, use: .8, smart: .8, trick: .9, slip: .6, pick: .85, brk: .08, brkV: .78, wide: 0 },
  { name: '超おに', line: 1, drift: 1, lvl: 2, sight: 105, err: .02, dodge: .98, cut: 1, rocket: 1, use: .45, smart: 1, trick: 1, slip: .85, pick: 1, brk: 0, brkV: .78, wide: 0 },
  // 全界級は専用の進路探索・アイテム判断を使う。スタートと射撃の精度だけ共通。
  { name: '全界級', expert: true, rocket: 1, err: 0 },
];
export const DASH = 5; // 羽ばたきダッシュで使う羽の数
export const DR = [.75, 1.75, 3], DRCOL = ['#5fd8ff', '#ffb03a', '#d47bff'], DRB = [.65, 1.25, 2.1]; // ドリフトの段階：ためる秒数、色、加速の秒数
const X = 1.7, UP = new THREE.Vector3(0, 1, 0), OUT = 3; // OUT=これ以上はみ出すと、自由飛行に切りかわる

export class Racer {
  constructor(race, ch, slot, human) {
    this.race = race; this.ch = ch; this.human = human; this.slot = slot; const [a, b, c, d, e] = ch.st;
    this.top = BASE * race.cls.k * (.962 + .0072 * a); this.acc = .62 + .105 * b; this.hnd = (1.2 + .062 * c) * Math.sqrt(race.cls.k); this.wt = .65 + .075 * d; this.tb = .74 + .052 * e;
    // レースの重さ補正。最軽量の2を基準に、イベント衣装の12まで反映する。
    this.weightK = clamp((d - 2) / 8, 0, 1.25);
    // 押し合いは重さの差に比例。速度維持と耐性は10まで従来の曲線、10を超えた分は直線で伸ばす。
    this.inertia = Math.min(this.weightK, this.weightK * (.5 + .5 * this.weightK));
    this.coast = 0;
    this.contacts = new Set();
    this.p = V(); this.f = {}; this.dir = V(); this.s = 0; this.prog = 0; this.x = this.y = 0; this.v = 0; this.psi = this.th = 0; this.kx = this.ky = 0; this.steer = this.pit = 0;
    this.dr = 0; this.drT = 0; this.lvl = 0; this.bT = 0; this.bK = 1.3; this.spin = 0; this.spinD = 1; this.inv = 0; this.star = 0; this.shield = 0; this.slow = 0; this.slowK = 1; this.freeze = 0; this.rew = 0; this.fog = 0; this.ghost = 0; this.train = 0; this.com = false; this.comX = 0; this.mochi = 0; this.bolt = 0; this.shrink = 0; this.mag = 0; this.sizeK = 1;
    this.trick = 0; this.trickW = 0; this.slip = 0; this.wind = 0; this.off = false; this.fe = 0; this.items = []; this.roul = 0; this.holdT = 0; this.rank = slot + 1; this.lap = 1; this.done = false; this.time = 0; this.hist = []; this.hT = 0; this.roll = 0; this.yawV = 0; this.uniMiss = 0; this.cast = 0; this.missT = 0; this.cape = 0; this.out = false; this.outT = 0; this.outD = 0; this.ok = 0; this.resc = 0; this.g = {}; this.br = 0; this.fkMiss = 0;
    this.ai = { lane: (Math.random() - .5) * 1.1, ly: (Math.random() - .5) * .9, t: 0, tx: 0, ty: 0, use: 0, ex: 0, ey: 0, dOK: true, cut: null };
    this.last = {};
  }
  place(prog, x, y) { const t = this.race.track; this.out = false; this.ok = this.prog = prog; this.s = mod(prog, t.L); this.x = x; this.y = y; t.at(this.s, this.f); t.pos(this.s, x, y, this.p); this.setDir(); }
  setDir() { const f = this.f, c = Math.cos(this.th); this.dir.copy(f.t).multiplyScalar(Math.cos(this.psi) * c).addScaledVector(f.r, Math.sin(this.psi) * c).addScaledVector(f.u, Math.sin(this.th)); }
  get safe() { return this.inv > 0 || this.star > 0 || this.train > 0 || this.mochi > 0 || this.bolt > 0 || this.ghost > 0; }
  get rush() { return this.bT > 0 || this.cape > 0 || this.star > 0 || this.train > 0 || this.mochi > 0 || this.bolt > 0 || this.ghost > 0; } // 近道や道の外でも失速しない状態。速さの計算と、近道の表示の両方で使う
  boost(t, k = 1.32, kick = true) { if (this.remote) return; this.bT = Math.max(this.bT, t * (k > 1.29 ? this.tb : 1)); this.bK = this.bT > 0 ? Math.max(this.bK, k) : k; if (kick) this.v = Math.max(this.v, this.top * (k - .1)); this.race.on('boost', this, t); }
  // 速度が落ちる分だけを軽減する。障害物とアイテムが重なっても、1回の衝撃に対して補正は1つ。
  impactSpeed(rate, attack = false) {
    if (this.race.bt || this.race.rh) return rate;
    return lerp(rate, 1, this.inertia * (attack ? .35 : .4));
  }
  // 攻撃を受ける。防いだら false
  hit(src, o = {}) {
    if (this.remote) return false; // 通信相手への攻撃は、当たったかどうかを相手の端末が決める
    if (this.done && !o.force) return false; if (this.mochi > 0 && src && src !== this) { this.race.items.reflect(this, src); return false; } if (this.safe) return false;
    if (this.shield > 0) { this.shield = 0; this.inv = .8; this.race.on('guard', this); return false; }
    this.spin = o.t ?? (src ? 1.05 : .75); this.spinD = this.spin;
    this.v *= this.impactSpeed(o.v ?? (src ? .3 : .5), !!src || o.item);
    this.coast = 0;
    this.inv = this.spin + 1.5; this.dr = 0; this.drT = 0; this.bT = 0; this.trick = 0; const n = Math.min(3, this.fe); this.fe -= n; this.race.on('hit', this, src, n); return true;
  }
  update(dt, inp) {
    const R = this.race, tr = R.track, cd = R.state === 'count'; if (cd) { this.hover(dt, inp); return; }
    if (!this.done) this.time = R.time;
    for (const k of ['inv', 'star', 'shield', 'slow', 'fog', 'ghost', 'train', 'mochi', 'bolt', 'shrink', 'mag', 'trick', 'trickW', 'cast', 'wind', 'missT', 'freeze', 'cape']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.com) { if (this.rank <= 2 && this.train > 0) this.train = Math.max(0, this.train - dt * 1.6); if (this.train <= 0) { this.com = false; this.inv = 1.4; this.boost(.6, 1.25); } } // ほうき星：上位まで上がると早めに切れる
    if (this.rew > 0) { // 時間を巻き戻される
      this.rew -= dt; const n = this.hist.length; if (n > 1) { this.hbk = (this.hbk || 0) + dt * 15; while (this.hbk >= 1 && this.hist.length > 1) { this.hist.pop(); this.hbk--; } const h = this.hist[this.hist.length - 1], q = 1 - Math.exp(-14 * dt); if (h[4] !== this.br) { this.br = tr.cur = h[4] || 0; this.x = h[1]; this.y = h[2]; } this.place(lerp(this.prog, h[0], q), lerp(this.x, h[1], q), lerp(this.y, h[2], q)); this.psi = h[3]; this.v = this.top * .6; } if (this.rew <= 0) this.inv = 1; return;
    }
    if (this.resc > 0) { // 風の精に運ばれて、コースへ戻る
      this.resc -= dt; const t = R.track.pos(this.ok, this.rx, this.ry, V()); this.p.lerp(t, 1 - Math.exp(-5 * dt)); if (this.resc <= 0) { this.place(this.ok, this.rx, this.ry); this.psi = this.th = 0; this.v = this.top * .55; this.inv = 1.2; } return;
    }
    if ((this.hT += dt) > .1) { this.hT = 0; this.hist.push([this.prog, this.x, this.y, this.psi, this.br]); if (this.hist.length > 40) this.hist.shift(); }
    let sd = dt; if (this.freeze > 0) sd = dt * .1;
    let st = clamp(inp.steer, -1, 1), pi = clamp(inp.pitch, -1, 1); if (this.spin > 0) { this.spin = Math.max(0, this.spin - sd); st = pi = 0; }
    if (this.com && this.out) { const I = this.comI ||= {}; this.thinkCut(0, I, R.cpu, this.ai); if (this.human) this.ai.cut = null; st = I.steer; pi = I.pitch; }
    else if (this.com) { // 近くの相手へ体当たりしに行く
      let o = null, bg = 75; for (const q of R.racers) { const g = q.prog - this.prog; if (q !== this && !q.done && !q.out && !q.safe && q.br === this.br && g > 2 && g < bg) { bg = g; o = q; } } const W = this.f.w * .7, H = this.f.h * .6; this.comX = damp(this.comX, o ? clamp(o.x, -W, W) : 0, 3, sd); this.comY = damp(this.comY || 0, o ? clamp(o.y, -H, H) : 0, 3, sd); const e = clamp((this.comX - this.x) / 42, -.5, .5); st = clamp((e - this.psi) * 3 + tr.at(this.s + this.v * .1, this._ck ||= {}).k * this.v / this.hnd / 1.6, -1.6, 1.6); pi = clamp((this.comY - this.y) * .14, -1, 1);
    } else if (this.train > 0) { st = clamp(-this.psi * 2 - this.x * .06 + this.f.k * this.v / this.hnd, -1.6, 1.6); pi = clamp(-this.y * .1, -1, 1); }
    this.steer = damp(this.steer, st, Math.abs(st) > Math.abs(this.steer) ? 11 : 15, sd); this.pit = damp(this.pit, pi, 10, sd);
    // --- ドリフト
    const canD = this.spin <= 0 && this.v > this.top * .45 && !this.train && this.freeze <= 0;
    if (inp.driftP && this.trickW > 0 && canD) { this.trickW = 0; this.trick = .6; this.boost(.95, 1.3); R.on('trick', this); }
    if (inp.drift && canD) { if (!this.dr && Math.abs(st) > .25 && this.trick <= 0) { this.dr = Math.sign(st); this.drT = 0; this.lvl = 0; R.on('drift', this); } }
    if (this.dr) {
      this.drT += sd * (.75 + .55 * clamp(st * this.dr, -.4, 1)) * (.9 + .02 * this.ch.st[4]); const l = this.drT > DR[2] ? 3 : this.drT > DR[1] ? 2 : this.drT > DR[0] ? 1 : 0; if (l > this.lvl) { this.lvl = l; R.on('charge', this, l); }
      if (!inp.drift || !canD || this.off && this.bT <= 0 && (this.out || Math.sign(this.x) * this.f.k >= .004)) { if (this.lvl && canD && !inp.drift) { this.boost(DRB[this.lvl - 1], [1.26, 1.3, 1.34][this.lvl - 1]); R.on('mini', this, this.lvl); } this.dr = 0; this.drT = 0; this.lvl = 0; }
    }
    // --- 向き
    const spd = clamp(this.v / this.top, 0, 1.4), auth = smooth(0, .35, spd) * (1.06 - .1 * spd);
    let rate = this.steer * this.hnd; if (this.dr) rate = this.dr * this.hnd * (.86 + .62 * this.steer * this.dr); if (this.bolt > 0 || this.train > 0) rate *= this.com ? 1.6 : 1.35; if (this.cape > 0) rate *= 1.22;
    this.yawV = rate; this.psi += rate * auth * sd;
    { // 手を離したら、コースの向きへやさしく戻す
      const free = 1 - Math.min(1, Math.abs(st) * 1.6), as = this.human ? R.assist : 1.2; const brave = this.bT > 0 || this.cape > 0 || this.star > 0; if (this.human && R.assist > 0 && !this.train && !this.out) { const g = R.assist > 2 ? .85 : .55; this.psi += this.f.k * this.v * sd * g * (this.dr ? .5 : 1); const e = Math.abs(this.x) / this.f.w; if (e > .72 && !brave && this.x * this.psi > 0) this.psi *= Math.exp(-(e - .72) * (R.assist > 2 ? 14 : 8) * sd * (this.dr ? .6 : 1)); } const aim = clamp(-this.x / this.f.w * .22, -.25, .25); if (this.out) { if (this.human && R.assist > 0 && !brave) { const q = tr.pos(this.s + 70, 0, 0, V()).sub(this.p), y = Math.atan2(q.dot(this.f.r), q.dot(this.f.t)), e = Math.atan2(Math.sin(y - this.psi), Math.cos(y - this.psi)); this.psi += e * (1 - Math.exp(-as * free * sd)); } } else if (!this.dr) this.psi += (aim - this.psi) * (1 - Math.exp(-as * free * sd));
      const lim = tr.cuts.some(c => { const q = tr.gap(this.s, c.a); return q > -45 && q < 70; }) ? 1.35 : 1.05; if (!this.out && Math.abs(this.psi) > lim) this.psi = damp(this.psi, Math.sign(this.psi) * lim, 7, sd);
    }
    const ey = this.y / this.f.h; let tp = this.pit * .6; const soft = !this.out && (!this.human || R.assist > 0) && !(this.bT > 0 || this.cape > 0) && !this.ai.cut; if (!soft); else if (ey > .8 && tp > 0) tp *= clamp((1.12 - ey) / .32, 0, 1); if (soft && ey < -.8 && tp < 0) tp *= clamp((1.12 + ey) / .32, 0, 1); this.th = damp(this.th, tp, 7, sd);
    // --- 速さ
    const over = Math.max(Math.abs(this.x) - this.f.w, (Math.abs(this.y) - this.f.h) * 1.2); this.off = over > 1.6; const wide = !this.out && Math.sign(this.x) * this.f.k < .004; // wide=カーブの外側へふくらんだだけ（内側を突っ切るのとは別あつかい）
    const bst = this.bT > 0, free = this.rush;
    if (bst) {
      this.bT -= sd;
      this.coast = this.bT <= 0 ? 1.5 : 0;
    } else this.bK = 1.2;
    // 夢の特急は加速が重なったときの上乗せを半分にする。ほうき星は従来どおり。
    const turbo = this.train > 0 && !this.com ? 1 + (this.bK - 1) * .5 : this.bK;
    let vt = this.top * (1 + .0055 * this.fe) * (bst ? turbo : 1) * (this.star > 0 ? 1.17 : 1) * (this.wind > 0 ? 1.16 : 1) * (this.train > 0 ? this.com ? 1.7 : 1.5 : 1) * (this.bolt > 0 ? 1.4 : 1) * (this.mochi > 0 ? 1.13 : 1) * (this.ghost > 0 ? 1.12 : 1);
    if (this.off && !free) vt *= this.out ? .45 : wide ? Math.abs(this.x) > this.f.w + 1.6 && tr.def.strict || .9 : .7; /* strict=★5だけ、カーブの外へはみ出すと大きく遅れる */ if (this.cape > 0) vt *= 1.04; if (this.out) vt *= 1 - Math.max(0, this.dir.y) * .4; if (this.slow > 0 && !free) vt *= this.slowK; if (this.shrink > 0) vt *= .8; vt *= 1 - this.f.t.y * .09; if (inp.brake && !(this.train > 0)) vt *= .45; if (this.dr) vt *= .985; vt *= 1 - .035 * Math.abs(this.steer) * (this.dr ? 0 : 1); if (this.done) vt *= tr.open ? .82 * clamp((tr.end - 40 - this.rank * 11 - this.prog) / 190, 0, 1) : .82; /* 1本道は、道が終わる前に止まる */ if (this.spin > 0) vt *= .4;
    // ダッシュが自然に切れた直後だけ、通常の速さへ戻るのを緩やかにする。
    let drag = inp.brake || this.done && tr.open ? 3 : 1.25;
    if (!bst && this.coast > 0) {
      if (inp.brake || this.off || this.out || this.slow > 0 || this.shrink > 0 || this.spin > 0 || this.done || this.v <= vt) this.coast = 0;
      else {
        drag *= 1 - .35 * this.inertia;
        this.coast = Math.max(0, this.coast - sd);
      }
    }
    this.v = damp(this.v, vt, this.v > vt ? drag : bst || this.train || this.bolt ? 5 : this.acc, sd);
    // --- 移動
    this.setDir(); const f = this.f; this.p.addScaledVector(this.dir, this.v * sd).addScaledVector(f.r, this.kx * sd).addScaledVector(f.u, this.ky * sd); this.kx *= Math.exp(-3.6 * sd); this.ky *= Math.exp(-3.6 * sd);
    const s0 = this.s, hx = this.dir.clone(), g = this.g; let ds = tr.project(this.p, this.s) - s0; const mx = this.v * sd * (this.out ? 5 : 3) + .6; ds = clamp(ds, -mx, mx); this.s = mod(s0 + ds, tr.L); this.prog += ds; tr.at(this.s, g); this.local(g); if (tr.forks.length && !this.out) this.fork(g);
    const ov = Math.max(Math.abs(this.x) - g.w, Math.abs(this.y) - g.h);
    if (!this.out) {
      const c = ov > OUT && !this.train && !this.done && Math.abs(this.x) > g.w ? tr.cuts.find(c => { const q = tr.gap(this.s, c.a); return q > -45 && q < 70 && this.x * c.sd > 0; }) : null;
      if (c) { this.out = true; this.cutR = c; this.outT = this.outD = 0; f.k = 0; R.on('leave', this, c); }
      else {
        tr.at(this.s, f); this.psi = Math.atan2(hx.dot(f.r), Math.max(.02, hx.dot(f.t))); this.ok = this.prog;
        // 近道の入口いがいは、風の壁がやわらかく押し戻す
        const ex = Math.abs(this.x) - f.w, ey = Math.abs(this.y) - f.h; if (ex > 0) this.x = Math.sign(this.x) * Math.min(f.w + 9, f.w + ex * (1 - Math.min(1, (Math.sign(this.x) * f.k < .004 ? 2.6 + ex * .35 : 1.6 + ex * .22) * sd))); if (ey > 0) this.y = Math.sign(this.y) * Math.min(f.h + 6, f.h + ey * (1 - Math.min(1, 4.5 * sd))); if (ex > 0 || ey > 0) tr.pos(this.s, this.x, this.y, this.p);
      }
    }
    if (this.out) this.fly(sd, g, ov);
    this.ds = ds; this.s0 = s0; R.checkHazards(this, ds, sd);
    // --- 周回
    const lap = R.lapOf(this.prog); if (lap > this.lap) { this.lap = lap; R.on('lap', this, lap); }
    // --- アイテム
    if (inp.dashP) this.dash(); if (inp.swapP) this.swap();
    if (this.roul > 0) { this.roul -= dt; if (inp.itemP && this.roul < 1.1) this.roul = 0; if (this.roul <= 0) { this.roul = 0; this.items.push(R.items.draw(this)); this.holdT = 0; R.on('got', this); } }
    else if (inp.itemP && this.items.length && this.spin <= 0 && this.freeze <= 0 && !this.train && !this.done) R.items.use(this, inp.back || inp.thr);
    this.holdT += dt;
  }
  // 分かれ道：入口の区間では、体がどちらの道の中にあるかで決まる。出口を過ぎたら本道に戻る
  fork(g) {
    const R = this.race, tr = R.track, a = this.ai, H = this.human && !R.app.bot && !R.app.auto;
    if (this.human) { const n = nextFork(this, 330), key = n && n[0].i + Math.floor(this.prog / tr.L) * 9; if (n && n[1] > 180 && this.fkMsg !== key && !this.done) { this.fkMsg = key; R.on('fork', this, n[0], ready(this, n[0])); } }
    if (this.br) {
      const F = tr.forks[this.br - 1], d = tr.gap(this.s, F.a); if (tr.gap(this.s, F.b) >= 0 && d > 0 || d < -1) { const t = R.time - (this.fkT || 0), won = tr.gap(this.s, F.b) >= 0; this.setBr(0, g); if (won) R.on('forkout', this, F, F.S / (this.top * 1.04) - t); return; }
      if (H && d < F.win) { const x = this.x, y = this.y, f = tr.on(0, () => tr.at(tr.project(this.p, this.s), this._k ||= {})), q = this.off2(f); if (Math.max(Math.abs(q[0]) / f.w, Math.abs(q[1]) / f.h) + .12 < Math.max(Math.abs(x) / g.w, Math.abs(y) / g.h)) this.setBr(0, g); }
      return;
    }
    const F = tr.span(this.s); if (!F) return; const d = tr.gap(this.s, F.a); if (d >= F.win || !H && a.plan !== F.i) { if (a.plan && d > 3) a.plan = 0; return; }
    const f = tr.on(F.i, () => tr.at(tr.project(this.p, this.s), this._k ||= {})), q = this.off2(f), nb = Math.max(Math.abs(q[0]) / f.w, Math.abs(q[1]) / f.h), nm = Math.max(Math.abs(this.x) / g.w, Math.abs(this.y) / g.h);
    if (H ? nb < 1.02 && nb + .12 < nm : nb < 1.7) { this.setBr(F.i, g); this.fkT = R.time - d / Math.max(40, this.v); this.fkMiss = 0; a.t = 0; R.on('forkin', this, F); }
  }
  off2(f) { const dx = this.p.x - f.p.x, dy = this.p.y - f.p.y, dz = this.p.z - f.p.z; return [dx * f.r.x + dy * f.r.y + dz * f.r.z, dx * f.u.x + dy * f.u.y + dz * f.u.z]; }
  // 道を乗りかえる。体の位置と向きはそのままで、測り方だけを新しい道に合わせる
  setBr(k, g) {
    const R = this.race, tr = R.track, f = this.f, d = this.dir, p0 = this.psi, t0 = this.th; this.br = tr.cur = k; this.ai.plan = 0; const s = tr.project(this.p, this.s); this.prog += tr.gap(s, this.s); this.s = mod(s, tr.L); this.ok = this.prog; tr.at(this.s, f); tr.at(this.s, g); this.local(g);
    this.psi = Math.atan2(d.dot(f.r), Math.max(.02, d.dot(f.t))); this.th = Math.asin(clamp(d.dot(f.u), -.9, .9)); if (this.human) { R.c.psi += (this.psi - p0) * .8; R.c.th += (this.th - t0) * .55; }
  }
  local(g) { const dx = this.p.x - g.p.x, dy = this.p.y - g.p.y, dz = this.p.z - g.p.z; this.x = dx * g.r.x + dy * g.r.y + dz * g.r.z; this.y = dx * g.u.x + dy * g.u.y + dz * g.u.z; }
  // 抜け道の中：地平線を基準に飛ぶ。加速していないと失速する
  fly(dt, g, ov) {
    const R = this.race, tr = R.track, f = this.f, c = this.cutR, P = this.p; this.outT += dt; this.outD += this.v * dt; f.w = g.w; f.h = g.h; f.k = 0; f.p.copy(g.p);
    f.u.lerp(UP, 1 - Math.exp(-1.8 * dt)).normalize(); f.t.addScaledVector(f.u, -f.t.dot(f.u)).normalize(); f.r.crossVectors(f.t, f.u);
    // 抜け道の筒からは出られない
    const q = V().copy(P).sub(c.A), k = clamp(q.dot(c.d), 0, c.len), m = q.addScaledVector(c.d, -k), l = m.length(); this.cutK = k; if (l > CR && ov > 0) P.addScaledVector(m, -(l - CR) / l * Math.min(1, 5 * dt)); if (l > CR + 7 && ov > 0) P.addScaledVector(m, -(l - CR - 7) / l);
    if (ov <= 0) return this.join(this.prog);
    // 出口のあたりの道に入ったら、近道成功
    let best = 5, at = 0; for (let e = -110; e <= 110; e += tr.ds * 2) { const i = mod(Math.round((c.b + e) / tr.ds), tr.N), C = tr.P[i], dx = P.x - C.x, dy = P.y - C.y, dz = P.z - C.z, t = tr.T[i], d = Math.abs(dx * t.x + dy * t.y + dz * t.z); if (d > best) continue; const r = tr.R[i], u = tr.U[i]; if (Math.abs(dx * r.x + dy * r.y + dz * r.z) < tr.W[i] + 1 && Math.abs(dx * u.x + dy * u.y + dz * u.z) < tr.H[i] + 1) { best = d; at = tr.gap(i * tr.ds, this.s); } }
    if (best < 5) return this.join(this.prog + at); if (this.outT > 12) this.rescue();
  }
  join(np) { // コースへ入り直す
    const R = this.race, tr = R.track, old = this.psi, gain = np - this.ok - this.outD; this.prog = np; this.s = mod(np, tr.L); this.out = false; tr.at(this.s, this.f); this.local(this.f); const d = this.dir, f = this.f; this.psi = Math.atan2(d.dot(f.r), d.dot(f.t)); this.th = Math.asin(clamp(d.dot(f.u), -.7, .7)); if (this.human) R.c.psi += this.psi - old; this.ok = np; if (gain > 40) R.on('short', this, Math.round(gain)); else R.on('join', this);
  }
  rescue() { this.rx = clamp(this.x, -this.f.w * .6, this.f.w * .6); this.ry = 0; this.resc = 1.1; if (this.com) this.train = 0; this.out = false; this.prog = this.ok; this.s = mod(this.ok, this.race.track.L); this.dr = this.drT = this.lvl = this.bT = this.coast = this.cape = 0; this.ai.cut = null; this.race.on('rescue', this); }
  dash() { if (this.fe < DASH || this.bT > .25 || this.spin > 0 || this.freeze > 0 || this.train > 0 || this.done) return; this.fe -= DASH; this.boost(1.05, 1.33); this.race.on('dash5', this); }
  swap() { if (this.items.length > 1) { this.items.reverse(); this.race.on('swapi', this); } }
  hover(dt, inp) { this.steer = damp(this.steer, inp.steer * .4, 6, dt); this.rev = inp.drift || inp.driftP; }

  // ---- 通信相手 ----
  // 届いた最後の状態から「いま」の位置を予測し、なめらかに追いつく
  follow(dt) {
    const R = this.race, tr = R.track, f = this.f, q = this.nq, sw = !!q && (q.br | 0) !== this.br, pe = this.pe ||= V(); for (const k of ['bT', 'spin', 'inv', 'star', 'shield', 'freeze', 'rew', 'ghost', 'train', 'mochi', 'bolt', 'shrink', 'trick', 'cast', 'cape', 'fog', 'slow', 'missT', 'mag']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    this.kx = this.ky = 0; if (!q) return; const age = clamp(R.t - q.t, 0, .45), tp = q.prog + q.vs * age, p0 = this.prog, was = V().copy(this.p), jump = Math.abs(tp - p0) > 40, k = jump ? 1 : 1 - Math.exp(-9 * dt), wasOut = this.out;
    this.prog += (jump ? 0 : q.vs * dt); this.prog += (tp - this.prog) * k; this.s = mod(this.prog, tr.L); this.out = q.out; this.resc = q.resc ? .2 : 0; this.v = damp(this.v, q.v, 12, dt); this.steer = damp(this.steer, q.steer, 12, dt); if (sw) this.br = q.br | 0; tr.cur = this.br; this.dr = q.dr; this.lvl = q.lvl;
    const turn = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-14 * dt));
    if (q.out || q.resc) { // 近道の中や、運ばれているとき
      const g = tr.at(this.s, this.g); f.w = g.w; f.h = g.h; f.k = 0; f.p.copy(g.p); if (q.out) { this.wy = wasOut ? turn(this.wy ?? q.psi, q.psi) : q.psi; f.u.copy(UP); f.t.set(Math.sin(this.wy), 0, Math.cos(this.wy)); f.r.crossVectors(f.t, f.u); this.psi = 0; this.th = q.th; } this.p.set(...q.p); if (q.out) { this.setDir(); this.p.addScaledVector(this.dir, q.v * age); } this.local(g);
    } else { tr.at(this.s, f); const e = wasOut || jump || sw ? 1 : k, tx = clamp(q.x + q.vx * age, -f.w - 9, f.w + 9), ty = clamp(q.y + q.vy * age, -f.h - 6, f.h + 6); this.x += q.vx * dt * (e < 1); this.y += q.vy * dt * (e < 1); this.x += (tx - this.x) * e; this.y += (ty - this.y) * e; this.psi = wasOut ? q.psi : turn(this.psi, q.psi); this.th = damp(this.th, q.th, 12, dt); tr.pos(this.s, this.x, this.y, this.p); this.setDir(); }
    if (jump) pe.set(0, 0, 0); else if (wasOut !== this.out || q.out || q.resc || sw) { pe.copy(was).sub(this.p).addScaledVector(this.dir, this.v * dt); if (pe.lengthSq() > 900) pe.set(0, 0, 0); } pe.multiplyScalar(Math.exp(-9 * dt)); this.p.add(pe);
    this.ds = clamp(this.prog - p0, -12, 12); if (!q.out) { this.ok = this.prog; R.passBy(this, this.ds); } this.lap = Math.max(this.lap, R.lapOf(this.prog));
  }
  // 抜けた人の走者を、この端末のCPUが引き継ぐ
  takeover(cpu) { const v = this.v, d = this.done; this.remote = false; this.own = 0; this.cpu = cpu; this.nq = this.nl = null; this.rew = this.resc = 0; this.ai.cut = null; this.place(this.out ? this.ok : this.prog, clamp(this.x, -this.f.w, this.f.w), clamp(this.y, -this.f.h, this.f.h)); this.psi = clamp(this.psi, -.6, .6); this.v = v; this.done = d; this.hist = []; }

  // ---- CPU ----
  think(dt, inp) {
    const R = this.race, C = this.cpu || R.cpu, tr = R.track, a = this.ai, f = this.f, L = tr.L; a.t -= dt; inp.driftP = inp.itemP = inp.swapP = inp.dashP = inp.back = inp.brake = false; forkPlan(this, C);
    if (C.expert) return raceInput(this, dt, inp, C);
    if (!forkItems(this, inp, C)) this.useItems(dt, inp, C, a);
    if (a.cut || this.out) return this.thinkCut(dt, inp, C, a);
    if (a.t <= 0) { // 次に向かう場所を決める
      a.t = lerp(.34, .12, C.smart) + Math.random() * .12; if (Math.random() < .05) { a.lane = (Math.random() - .5) * 1.2; a.ly = (Math.random() - .5); a.ex = (Math.random() - .5) * 2 * C.err; a.ey = (Math.random() - .5) * 2 * C.err; }
      // 近道：入口が近づいたら、使える加速があるときだけねらう
      for (const c of tr.cuts) { const g = mod(c.a - this.s, L); if (g > 95 || g < 50 || a.cutNo === c.i + this.lap * 9) continue; a.cutNo = c.i + this.lap * 9; const need = c.len / 105 - (c.ring ? 1.1 : 0) - lerp(1.2, .5, C.smart); if (this.fuel() >= Math.max(.8, need) && Math.random() < C.cut && !this.done && this.spin <= 0 && this.fog <= 0) { a.cut = c; a.cutT = 0; return; } }
      // コース取り：カーブの内側をどこまで攻めるか
      a.k = 0; for (const q of [15, 35, 55]) a.k += tr.at(this.s + q, a.f ||= {}).k / 3; const kk = tr.at(this.s + 45, a.f).k, turn = clamp(Math.abs(kk) / .006, 0, 1);
      let tx = a.lane * f.w * .7 * (1 - turn * C.line) + clamp(kk * 160 * C.line, -.86, .86) * f.w * (C.line * .5 + .5), ty = a.ly * f.h * .7 * (1 - turn * C.line * .6), best = 1e9;
      for (const h of R.good) { const g = mod(h.s - this.s, L); if (g < 12 || !tr.sees(h) || g > 130 || h.off > 0 || ((h.idx ?? 0) * 53 + this.slot * 31 + this.lap * 17) % 100 >= C.pick * 100) continue; if (h.type === 'item' && (this.items.length > 1 || this.roul > 0) || h.type === 'trick' && !C.trick) continue; const dd = Math.hypot(h.x - this.x, h.y - this.y); if (dd > g * .42) continue; const d = g * .5 + dd * (h.type === 'boost' || h.type === 'mallow' || h.type === 'whirl' ? 1.4 : h.type === 'trick' ? 1.7 : 2.4) + (h.type === 'feather' ? this.fe >= 10 ? 200 : 58 - 25 * C.smart : 0) + (h.idx % 7 === this.slot % 7 ? -14 : 0) + Math.abs(h.x - tx) * turn * C.line; if (d < best) { best = d; tx = h.x; ty = h.y; } }
      // 風よけ：前の相手の真後ろにつく
      a.tow = false; if (C.slip && this.bT <= .1 && this.trickW <= 0 && R.time > (a.towW || 0)) { let o = null, bg = 34; for (const q of R.racers) { if (q === this || q.done || q.out || q.br !== this.br) continue; const g = q.prog - this.prog; if (g > 4 && g < bg && Math.abs(q.x - this.x) < 8 && Math.abs(q.y - this.y) < 7 && q.spin <= 0 && q.v > this.top * .6) { bg = g; o = q; } } if (o && Math.random() > C.slip) { a.towW = R.time + 2; o = null; } if (o) { if (a.towO !== o || R.time - a.towL > .6) a.towS = R.time; a.towL = R.time; a.tow = true; a.towO = o; if (R.time - a.towS > 3.2) { a.tow = false; a.towW = R.time + 3; } else { tx = o.x; ty = o.y; } } }
      if (!a.tow) { tx += a.ex * f.w; ty += a.ey * f.h; }
      const bw = tr.def.strict ? 1.05 : 1.12, bulge = a.wide && Math.abs(a.k * this.v / this.hnd) > .3; if (bulge) { a.tow = false; tx = -Math.sign(a.k) * f.w * bw; } // 曲がりきれず、外側へふくらむ
      const wx = tx, wy = ty; for (const h of R.dangers(this)) { if (h.type === 'tree' && h.own === this || !tr.sees(h)) continue; const g = mod(h.s - this.s, L); if (g > C.sight || g < 1 || h.fake && ((h.id * 37 + this.slot * 13) % 100) / 100 > C.dodge) continue; const dx = tx - h.x, dy = ty - h.y, r = h.r + 2.4; if ((h.wide || Math.abs(dx) < r) && Math.abs(dy) < r) { if (!h.wide && Math.abs(this.x - h.x) > Math.abs(this.y - h.y) || h.tall) tx = h.x + (Math.sign(this.x - h.x) || 1) * (r + 1); else ty = h.y + (Math.sign(this.y - h.y) || 1) * (r + .6); if (Math.abs(tx) > f.w) tx = h.x - Math.sign(tx) * (r + 1); if (Math.abs(ty) > f.h) ty = h.y - Math.sign(ty) * (r + .6); } }
      // 回る羽根：着くころの角度を読んで、すき間へ
      for (const o of R.rotors) { const g = mod(o.s - this.s, L); if (g > C.sight || g < 3 || !tr.sees(o)) continue; if (a.rot !== o) { a.rot = o; a.rotOK = Math.random() < C.dodge; } if (!a.rotOK) continue; const th = o.rot.rotation.z + o.spd * g / Math.max(30, this.v), st = 6.2832 / o.n, rr = Math.min(o.mill ? 9.5 : 8.6, f.h * 1.02); let bd = 1e9, bx = tx, by = ty; for (let i = 0; i < o.n; i++) { const q = th + (i + .5) * st, x = Math.cos(q) * rr * 1.25, y = clamp(Math.sin(q) * rr, -f.h * .86, f.h * .86), d = Math.hypot(x - this.x, (y - this.y) * 1.3); if (d < bd) { bd = d; bx = x; by = y; } } tx = bx; ty = by; }
      // 動く氷の輪：着くころの場所を読んで、まん中をくぐる
      for (const o of R.hoops) { const g = mod(o.s - this.s, L); if (g > Math.min(C.sight, o.near || 999) || g < 3 || !tr.sees(o)) continue; const hk = o.grp || o; if (a.hp !== hk) { a.hp = hk; a.hpOK = Math.random() < (tr.def.strict ? .75 + .25 * C.dodge : .35 + .65 * C.dodge); } if (!a.hpOK) continue; [tx, ty] = o.xy(R.t + g / Math.max(30, this.v), this); tx += a.ex * 5; ty += a.ey * 5; }
      if (tx !== wx || ty !== wy) a.tow = false; // よけるのが先
      a.tx = clamp(tx, -f.w * (bulge ? bw : .9), f.w * (bulge ? bw : .9)); a.ty = clamp(ty, -f.h * .86, f.h * .86);
      if (Math.abs(a.k * this.v / this.hnd) < .2) { a.dOK = Math.random() < C.drift; a.brk = Math.random() < C.brk * (tr.def.strict ? .4 : 1); a.wide = Math.random() < C.wide; }
      if (tr.forks.length) forkAim(this, a);
    }
    if (a.tow) { const o = a.towO, g = o.prog - this.prog; if (g < 3 || g > 40 || o.out || o.spin > 0 || o.br !== this.br) { a.tow = false; a.t = 0; } else { a.tx = clamp(o.x, -f.w * .95, f.w * .95); a.ty = clamp(o.y, -f.h * .9, f.h * .9); } } // 相手の動きに合わせ続ける
    const look = a.tow ? 26 : 24 + this.v * .26, pd = clamp((a.tx - this.x) / look, -.7, .7), need = tr.at(this.s + this.v * .12, a.f).k * this.v / this.hnd; inp.steer = clamp((pd - this.psi) * 3.4 + need, -1, 1); inp.pitch = clamp((a.ty - this.y) * (a.tow ? .3 : .16), -1, 1); if (this.fog > 0 || this.slow > 0 && this.slowK < .8) inp.steer = clamp(inp.steer + Math.sin(R.time * 3 + this.slot) * .25, -1, 1);
    const kn = a.k * this.v / this.hnd, lv = C.lvl; if (!this.dr) inp.drift = a.dOK && R.time > (a.drN || 0) && Math.abs(kn) > .5 && Math.sign(kn) === Math.sign(inp.steer) && Math.abs(inp.steer) > .28; else { const over = (this.psi - pd) * this.dr; inp.steer = clamp((pd - this.psi) * 3 + (need - this.dr * .86) / .62, -1, 1); inp.drift = !(Math.abs(kn) < .3 && (this.lvl > 0 || this.drT > .5) || over > .55 || this.lvl > lv || a.k * this.dr < -.001); if (!inp.drift) a.drN = R.time + .7; }
    if (a.brk && !this.dr && this.bT <= 0 && Math.abs(kn) > .42 - (.78 - C.brkV) * 1.4 && this.v > this.top * C.brkV) inp.brake = true;
    if (this.trickW > 0) { if (a.trW <= 0) a.trOK = Math.random() < C.trick; if (a.trOK && this.trickW < .42) inp.driftP = true; } a.trW = this.trickW;
  }
  // 近道に使える「加速」がどれだけあるか
  fuel() { let n = Math.max(this.cape, this.star, 0); for (const i of this.items) n += { boost: 1.5, cape: 5, star: 5, triple: 1.15 * (this.tri || 3) }[i] || 0; return n + Math.floor(this.fe / DASH) * 1.05; } // 秒数
  // 近道を飛ぶあいだの操縦
  thinkCut(dt, inp, C, a) {
    const R = this.race, tr = R.track, c = a.cut || this.cutR, f = this.f; a.cut = c; a.cutT = (a.cutT || 0) + dt; inp.drift = false; const g = tr.gap(this.s, c.a);
    if (!this.out && (g > 78 || a.cutT > 7 || this.spin > 0 && g > 20)) { a.cut = null; a.t = 0; return; }
    const q = V(); if (!this.out && g < -46) tr.pos(c.a - 20, c.sd * f.w * .35, 0, q); else if (!this.out) q.copy(c.A).addScaledVector(c.d, 62); else { const w = c.ring && this.cutK < c.len * .56 - 6 ? c.ring.p : c.B; q.copy(w); if (w === c.B) q.addScaledVector(tr.at(c.b, a.f ||= {}).t, 14); }
    q.sub(this.p); const l = q.length() || 1, y = Math.atan2(q.dot(f.r), q.dot(f.t)), e = Math.atan2(Math.sin(y - this.psi), Math.cos(y - this.psi)); inp.steer = clamp(e * 3.2 + (this.out ? 0 : f.k * this.v / this.hnd), -1, 1); inp.pitch = clamp(Math.asin(clamp(q.dot(f.u) / l, -.9, .9)) / .6 * 1.1, -1, 1);
    const free = this.bT > .15 || this.cape > .3 || this.star > .3; if ((this.out || g > 4) && !free && this.spin <= 0) { const ok = i => i === 'boost' || i === 'cape' || i === 'triple' || i === 'star'; if (ok(this.items[0]) && this.roul <= 0) inp.itemP = true; else if (ok(this.items[1])) inp.swapP = true; else inp.dashP = true; }
  }
  useItems(dt, inp, C, a) {
    if (!this.items.length || this.roul > 0 || this.done) { if (this.fe >= 9 && C.smart > .5 && !a.cut && this.bT <= 0 && Math.abs(a.k || 0) < .003 && this.race.time > 8) inp.dashP = true; return; }
    if (a.cut || this.out) return; const R = this.race; if (this.holdT < dt * 2) a.use = (1.2 + Math.random() * 4.5) * C.use; a.use -= dt; if (a.use > 0 || R.time < 5 || this.spin > 0) return;
    const near = (lo, hi) => R.racers.some(o => o !== this && !o.done && o.prog - this.prog > lo && o.prog - this.prog < hi), next = R.track.cuts.some(c => mod(c.a - this.s, R.track.L) < 420), late = a.use < -7, save = C.smart > .3 && next && !late && !this.off;
    const ok = it => { switch (it) {
      case 'trap': case 'fake': return near(-70, -4) || a.use < -8; case 'gale': return near(-110, -15) || a.use < -8; case 'shot': return near(5, 70) && Math.abs(a.k) < .006 || a.use < -8; case 'bomb': return near(50, 125) || a.use < -8;
      case 'homing': case 'fog': case 'bell': return this.rank > 1 || a.use < -8; case 'hook': return near(25, 210) || a.use < -8; case 'steal': return R.racers.some(o => o !== this && o.prog > this.prog && o.items.length) || a.use < -6;
      case 'boost': case 'cape': case 'triple': return !save && (it === 'cape' ? late || !next : Math.abs(a.k) < .007 || this.off); case 'star': return !save || this.rank > 5; case 'shield': return this.missT > 0 || C.smart < .3 && a.use < -3 || a.use < -14; case 'comet': return this.rank > 2 || a.use < -6; case 'uni': return R.time > 12 && R.items.uniQuiet() && (this.rank > 1 || a.use < -7); default: return true; } };
    if (ok(this.items[0])) { inp.itemP = true; a.use = (1 + Math.random() * 2) * C.use; } else if (this.items.length > 1 && C.smart > Math.random() * .6 && ok(this.items[1])) { inp.swapP = true; a.use = .15; a.swT = R.time; }
  }
}
export { X as SCALE };
