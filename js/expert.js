// 全界級の操縦。通常の走者と同じ入力だけを返し、位置、速度、所持品は変更しない。
import { clamp, mod, firePhase } from './track.js?v=1.12.0';
import { forkAim, forkItems } from './forks.js?v=1.12.0';

const sq = x => x * x;
const boostItem = i => i === 'boost' || i === 'triple' || i === 'cape' || i === 'star';
const fuelTime = r => r.fuel() + Math.max(0, r.bT - Math.max(r.cape, r.star));

// 進路上の目標を通過する時刻を予測。道の中心から内側へ入ると短くなる分も含める。
function targets(r, speed, range) {
  const R = r.race, tr = R.track, events = [];
  const gap = h => mod(h.s - r.s, tr.L);
  const add = (d, x, y, radius, value, wide = false, tall = false) => {
    events.push({ d, x, y, radius, value, wide, tall });
  };
  const time = d => d / speed * clamp(1 - .5 * r.x * r.f.k, .8, 1.18);
  for (const h of R.good) {
    const d = gap(h);
    if (d < 3 || d > range || !tr.sees(h) || h.off > time(d) || h.life <= time(d)) continue;
    let v = 21;
    if (h.type === 'item') {
      if (r.items.length >= 2 || r.roul > 0 && time(d) < r.roul) continue;
      v = r.items.length ? 13 : 26;
    } else if (h.type === 'feather') {
      if (r.fe >= 10 || r.mag > .5) continue;
      v = r.fe === 4 ? 7 : 2.6;
    } else if (r.bT > time(d) + .6) v = 4;
    const [x, y] = h.xy ? h.xy(R.t + time(d), r) : [h.x, h.y];
    add(d, x, y, h.r || 2.6, v);
  }
  for (const h of R.hoops) {
    const d = gap(h);
    if (d < 2 || d > range || d > (h.near || range) || !tr.sees(h)) continue;
    const [x, y] = h.xy(R.t + time(d), r);
    add(d, x, y, Math.min(5, h.r || 4), 37);
  }
  for (const h of R.dangers(r)) {
    if (h.own === r || h.type === 'fire' || h.train || !tr.sees(h)) continue;
    const d = gap(h);
    if (d < 1 || d > range) continue;
    let x = h.x;
    if (h.amp != null && h.x0 != null) x = h.x0 + Math.sin((R.t + time(d)) * .9 + h.ph * Math.PI) * h.amp;
    add(d, x, h.y, h.r + 2.5, -58, h.wide, h.tall);
  }
  for (const h of R.fires) {
    const d = gap(h);
    if (d < 1 || d > range || !tr.sees(h)) continue;
    const phase = firePhase(R.t + time(d), h.ph);
    if (phase > 1.33 && phase < 2.82) add(d, h.x, 0, h.r + 2.8, -58, false, true);
    else if (phase >= 2.82 && phase < 4) add(d, h.x, 0, 5, 21, false, true);
  }
  for (const o of R.rotors) {
    const d = gap(o);
    if (d < 2 || d > range || !tr.sees(o)) continue;
    const step = 2 * Math.PI / o.n, angle = o.rot.rotation.z + o.spd * time(d);
    for (let j = 0; j < o.n; j++) {
      const a = angle + (j + .5) * step;
      add(d, Math.cos(a) * 11.5, Math.sin(a) * 9, 3.3, 37);
    }
  }
  for (const o of R.trains) {
    for (let d = 12; d < range; d += 24) {
      const z = tr.gap(r.s + d, o.s + 90 * R.cls.k * time(d));
      if (z > 11 || z < -o.len - 4) continue;
      const [x, y] = R.tx(r.s + d);
      add(d, x, y, 6.8, -54);
    }
  }
  for (const [start, end, x, y, radius] of R.def.wind) {
    for (let d = 24; d < range; d += 40) {
      const q = mod(r.s + d, tr.L) / tr.L;
      if (q > start && q < end && !tr.cur) add(d, r.f.w * x, r.f.h * y, radius, 8);
    }
  }
  // 風よけの成立直前には、相手を抜くより少し後ろに残るラインを重視する。
  for (const o of R.racers) {
    const d = o.prog - r.prog;
    if (o === r || o.out || o.done || o.br !== r.br || d < 3 || d > 65) continue;
    if (o.star > 0 || o.train > 0 || o.mochi > 0 || o.bolt > 0) add(d, o.x, o.y, 6, -45);
    else if (!o.safe && (r.star > 0 || r.mochi > 0 || r.bolt > 0)) add(d, o.x, o.y, 3, 12);
    else if (d < 30 && r.bT <= 0 && o.v > r.top * .8 && Math.abs(o.v - r.v) < 15)
      add(28, o.x, o.y, 3.8, 2 + r.slip * 11);
  }
  return events;
}

// 4区間の各候補に、そこから先の最小コストを足して後ろから解く。
// 旋回の内側で稼ぐ距離、上下左右への移動量、通過できる輪や障害物を同じ単位で比べる。
function plan(r, a) {
  const tr = r.race.track, speed = Math.max(r.top * .76, r.v * .8 + r.top * .2);
  const span = clamp(speed * .5, 34, 49), events = targets(r, speed, span * 4.3);
  let next = null;
  for (let n = 4; n > 0; n--) {
    const center = (n - .17) * span;
    const here = events.filter(e => Math.max(1, Math.round(e.d / span + .17)) === n);
    let d = center, priority = 0;
    for (const e of here) {
      const p = Math.abs(e.value) / (1 + .03 * Math.abs(e.d - center));
      if (p > priority) { priority = p; d = e.d; }
    }
    const [A, i] = tr.cell(r.s + d), w = A.W[i] * .89, h = A.H[i] * .81;
    const [B, l] = tr.cell(r.s + d - span * .33), [D, u] = tr.cell(r.s + d + span * .33);
    const k = (B.K[l] + A.K[i] + D.K[u]) / 3, kp = (B.KP[l] + A.KP[i] + D.KP[u]) / 3;
    const nodes = [];
    function node(tx, ty) {
      const x = clamp(tx, -w, w), y = clamp(ty, -h, h);
      let cost = -span * (clamp(k, -.025, .025) * x + clamp(kp, -.02, .02) * y);
      let gain = 0;
      for (const e of here) {
        const dx = e.wide ? 0 : x - e.x, dy = e.tall ? 0 : y - e.y;
        const dist = (dx * dx + dy * dy) / sq(e.radius);
        if (e.value < 0) cost -= e.value * clamp(1.65 - dist, 0, 1);
        else gain = Math.max(gain, e.value * clamp(1 - .68 * dist, 0, 1));
      }
      if (next) {
        let best = Infinity;
        const len = Math.max(15, next.d - d);
        for (const q of next.nodes) {
          const dist = sq(q.x - x) + sq(q.y - y) * 1.18;
          best = Math.min(best, .85 * q.cost + .72 * dist / len + Math.max(0, dist - sq(len * .47)) / len);
        }
        cost += best;
      }
      nodes.push({ x, y, cost: cost - gain });
    }
    const bank = clamp(kp * 200, -1, 1) * h;
    node(0, bank); node(w, bank); node(-w, bank); node(r.x, r.y);
    for (const e of here) {
      if (e.value > 0) node(e.x, e.y);
      else {
        if (!e.wide) { node(e.x - e.radius - 2, bank); node(e.x + e.radius + 2, bank); }
        if (!e.tall) { node(r.x, e.y - e.radius - 2); node(r.x, e.y + e.radius + 2); }
      }
    }
    next = { d, nodes };
  }
  const len = Math.max(10, next.d), lead = Math.min(14, len * .65);
  const x = r.x + Math.sin(r.psi) * lead + r.kx * .15, y = r.y + Math.sin(r.th) * lead + r.ky * .15;
  let best = Infinity;
  for (const q of next.nodes) {
    const dist = sq(q.x - x) + sq(q.y - y) * 1.3;
    const score = q.cost + .8 * dist / len + Math.max(0, dist - sq(len * .4)) * 4 / len
      + .006 * (sq(q.x - a.tx) + sq(q.y - a.ty));
    if (score < best) { best = score; a.tx = q.x; a.ty = q.y; }
  }
  a.target = r.prog + next.d;
  a.t = .065;
}

// 2枠を同時に評価。入れ替えと使用は走者の通常の入力処理に任せる。
function useRaceItems(r, inp, nextCut, dt) {
  const R = r.race, finish = R.goal - r.prog;
  if (r.roul > 0) inp.itemP = r.roul < 1.1 + dt;
  if (r.spin > 0 || r.freeze > 0 || r.train > 0) return;
  const threat = r.missT > 0 && (r.missG == null || r.missG < 58);
  const save = nextCut < 395 && nextCut < finish && fuelTime(r) < 4.5;
  const free = r.bT <= .09 && !(r.dr && r.lvl && r.ai.release);
  const dash = free && r.fe >= 5 && (!save || finish < 165) && (r.fe >= 8 || finish < 390 || r.v < r.top * .74 || r.slow > 0);
  if (!r.items.length || r.roul > 0) { inp.dashP = dash; return; }
  let ahead = Infinity, behind = Infinity, victim, cluster = 0;
  for (const o of R.racers) {
    if (o === r || o.done || o.out) continue;
    const d = o.prog - r.prog;
    if (d > 0 && d < ahead) { ahead = d; victim = o; }
    if (d < 0 && -d < behind) behind = -d;
    if (d > 0 && d < 228 && !o.safe) cluster++;
  }
  const clear = !victim?.safe, urgent = finish < 200 || r.holdT > 4.8;
  function score(it) {
    switch (it) {
      case 'shield': return r.safe || r.shield > 0 ? 0 : threat ? 130 : 60;
      case 'star': return r.safe ? 0 : threat ? 110 : save && nextCut > 280 ? 0 : 85;
      case 'comet': return r.rank > 2 || urgent ? 100 : 0;
      case 'boost': case 'triple': case 'cape':
        return free && (!save || urgent || r.off || r.slow > 0) ? 48 : 0;
      case 'uni':
        if (!R.items.uniQuiet() || R.time < 6) return 0;
        if (r.ch.id === 3 && ahead < 239 && clear) return 93;
        if (r.ch.id === 1 || r.ch.id === 9) return ahead < Infinity ? 80 : 0;
        if (r.ch.id === 10 || r.ch.id === 12) return ahead < Infinity || urgent ? 92 : 0;
        return free || threat || cluster > 1 || urgent ? 79 : 0;
      case 'magnet': return r.fe <= 5 ? 53 : 14;
      case 'hook': return clear && ahead > 24 && ahead < 227 ? 71 : 0;
      case 'homing': return clear && ahead < 295 ? 68 : behind < 58 ? 47 : 0;
      case 'shot': return clear && ahead < 89 && Math.abs(victim.x - r.x) < 6 ? 51 : behind < 48 ? 38 : 0;
      case 'bomb': return clear && ahead > 39 && ahead < 119 ? 55 : behind < 60 ? 34 : 0;
      case 'bell': case 'fog': return ahead < Infinity ? 57 : 0;
      case 'steal': return R.racers.some(o => o.prog > r.prog && o.items.length && !o.done) ? 50 : 0;
      case 'trap': case 'fake': case 'gale': return behind < 125 ? 35 : 0;
      default: return 0;
    }
  }
  const first = score(r.items[0]), second = score(r.items[1]);
  if (first || second || urgent && !boostItem(r.items[0]) && r.items[0] !== 'uni') {
    inp.swapP = second > first;
    inp.itemP = true;
    const it = r.items[+inp.swapP];
    inp.back = (it === 'shot' || it === 'bomb' || it === 'homing') && behind < 60 && Math.max(first, second) < 50;
  } else inp.dashP = dash;
}

export function raceInput(r, dt, inp, C) {
  const R = r.race, tr = R.track, a = r.ai;
  inp.steer = inp.pitch = 0;
  inp.drift = false;
  if (R.state !== 'race' || r.done || r.resc > 0 || r.rew > 0) return;
  let nextCut = Infinity;
  if (!r.out && !a.cut && r.spin <= 0 && !r.train && !r.fog) {
    for (const c of tr.cuts) {
      const d = mod(c.a - r.s, tr.L);
      nextCut = Math.min(nextCut, d);
      if (d > 92 || d < 32 || a.cutNo === c.i + r.lap * 9) continue;
      const need = c.len / (r.top * 1.29) - (c.ring ? 1.1 : 0);
      if (fuelTime(r) - Math.min(r.bT, d / r.top) < Math.max(.82, need - .83)) continue;
      a.cut = c; a.cutT = 0; a.cutNo = c.i + r.lap * 9;
      break;
    }
  }
  if (a.cut || r.out) {
    r.thinkCut(dt, inp, C, a);
    if (r.roul > 0) { inp.itemP = r.roul < 1.1 + dt; inp.swapP = false; }
    return;
  }
  if (a.t <= 0 || a.target == null || a.target <= r.prog) { plan(r, a); if (tr.forks.length && !r.br && forkAim(r, a)) a.target = Math.min(a.target, r.prog + 45); }
  // 入力から実際に機首が回るまでの遅れと、次のカーブの曲率を補う。
  const v = Math.max(30, r.v), g = a.target - r.prog;
  const val = (n, d) => { const [A, i] = tr.cell(r.s + d); return A[n][i]; };
  const k = (r.f.k + 2 * val('K', v * .10) + val('K', v * .21)) * .25;
  const kp = val('KP', v * .15);
  const curve = (val('K', 16) + val('K', 37) + val('K', 58)) / 3;
  const auth = r.hnd * (1.06 - .1 * Math.min(1.4, v / r.top)) * (r.bolt > 0 ? 1.35 : 1) * (r.cape > 0 ? 1.22 : 1);
  const bend = k * v / (auth * clamp(1 - r.x * k - r.y * kp, .62, 1.36));
  const desired = clamp((a.tx - r.x - .18 * r.kx) / clamp(g * .72, v * .205, v * .40), -.66, .66);
  const turn = bend + (desired - r.psi) * 5.8 / auth;
  // 操舵の微調整で毎回ドリフトを切らず、逆カーブや壁が近い場合は早めに離す。
  const over = r.dr * (r.psi - desired);
  const holding = r.dr * curve > .0016 && over < .22 || r.dr * turn > .5;
  const charge = r.dr && !r.lvl && r.drT > .22 && over < .33 && r.dr * r.x < r.f.w * .86;
  if (r.dr) {
    inp.drift = (holding || charge) && !(r.lvl && (r.lvl === 3 || R.goal - r.prog < v * 1.5));
  } else {
    inp.drift = R.time >= (a.drN || 0) && Math.abs(turn) > .33 &&
      Math.sign(turn) * curve > .0035 && r.trick <= 0 && r.trickW <= 0;
  }
  a.release = r.dr && !inp.drift;
  if (a.release) a.drN = R.time + (r.lvl ? .13 : .28);
  inp.steer = clamp(r.dr && inp.drift ? (turn - r.dr * .86) / .62 : turn, -1, 1);
  const pitch = (a.ty - r.y - .17 * r.ky) / Math.max(v * .15, g * .54);
  inp.pitch = clamp((pitch - r.th * .43 + kp * v * .19) / .6, -1, 1);
  if (r.trickW > 0 && (r.bT < .17 || r.trickW < .1)) inp.driftP = true;
  if (!forkItems(r, inp, C)) useRaceItems(r, inp, nextCut, dt);
}

// バトルでは、曲がり切れる距離にある宝玉と、追いつける相手を比較する。
const wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
const strong = r => r.star > 0 || r.mochi > 0 || r.bolt > 0 || r.train > 0;
function battleGoal(r, a) {
  const R = r.race, attack = strong(r) || r.ram > 0;
  const turn = p => Math.abs(wrap(r.yaw - Math.atan2(p.x - r.p.x, p.z - r.p.z)));
  const radius = r.v / (r.hnd * 1.43);
  let closest = Infinity, foe = null, danger = null, box = null;
  for (const o of R.racers) {
    if (o === r || !o.live || o.ghost > 0) continue;
    const d = o.p.distanceTo(r.p);
    if (!attack && (strong(o) || o.ram > 0) && d < 49) danger = o;
    const score = d + turn(o.p) * 34 + (o.safe ? 135 : 0) + (o.shield > 0 ? 27 : 0)
      - (o.freeze > 0 ? 90 : 0) - (o.bal === 1 ? 19 : 0) - (o.rank === 1 ? 13 : 0) - (a.foe === o ? 24 : 0);
    if (score < closest) { closest = score; foe = o; }
  }
  a.foe = foe;
  a.danger = danger;
  if (!attack && r.items.length < 2 && !(foe?.freeze > 0)) {
    let best = r.items.length ? 113 : Infinity;
    for (const q of R.rings) {
      if (q.type !== 'item') continue;
      const d = r.p.distanceTo(q.p), angle = turn(q.p);
      if (q.off > (d - 6) / Math.max(30, r.v) || r.roul > 0 && d < 24) continue;
      const overshoot = Math.max(0, 2 * radius * Math.sin(angle) - d + 4);
      const cost = d + angle * 39 + overshoot * 4 + Math.abs(q.p.y - r.p.y) * .48 - (a.box === q ? 18 : 0);
      if (cost < best) { best = cost; box = q; }
    }
  }
  a.box = box;
  a.t = .095;
}

// 射程と射線はプレイヤーと共通。振り返って使える攻撃は後方も探索する。
function battleItems(r, inp, aim, dt) {
  const R = r.race, I = R.items, f = r.ai.foe;
  if (r.spin > 0 || r.train > 0 || r.freeze > 0) return;
  const threat = r.missT > 0 && (r.missG == null || r.missG < 52) || r.ai.danger;
  const late = r.holdT > 4 || R.left < 4;
  const line = o => (o.p.x - r.p.x) * r.dir.x + (o.p.y - r.p.y) * r.dir.y + (o.p.z - r.p.z) * r.dir.z;
  const d = f ? r.p.distanceTo(f.p) : Infinity;
  const ram = f && !f.safe && d < 48 && line(f) > d * .95;
  if (r.fe >= 5 && (ram || threat) && !r.safe) inp.dashP = true;
  if (r.roul > 0) { inp.itemP = r.roul < 1 + dt; return; }
  if (!r.items.length || r.ai.use > 0 && !threat) return;
  let best = 0, slot = -1;
  function choose(i, score, back = false) {
    if (score > best) { best = score; slot = i; inp.back = back; }
  }
  for (let i = 0; i < r.items.length; i++) {
    const it = r.items[i];
    if (aim[it]) {
      for (const back of [false, true]) {
        if (back && it === 'hook') continue;
        const o = I.aim(r, aim[it], back);
        if (!o || o.safe) continue;
        const dist = o.p.distanceTo(r.p);
        if (it === 'bomb' && dist < 17 && !r.safe) continue;
        if (it !== 'homing' && dist > (it === 'shot' ? 93 : 118) && !late) continue;
        choose(i, 90 - dist * .19 + (o.bal === 1 ? 9 : 0), back);
      }
    } else {
      const near = range => R.racers.filter(o => o !== r && o.live && !o.safe && o.p.distanceToSquared(r.p) < range * range);
      switch (it) {
        case 'shield': if (!r.shield && !r.safe) choose(i, threat ? 160 : 65); break;
        case 'star': if (!strong(r)) choose(i, threat ? 140 : 100); break;
        case 'bell': if (near(95).length >= (late ? 1 : 2)) choose(i, 109); break;
        case 'steal': if (near(127).length) choose(i, 98); break;
        case 'trap': case 'fake':
          if (near(90).some(o => line(o) < 0) || r.ai.box && r.p.distanceTo(r.ai.box.p) < 22) choose(i, 55);
          break;
        case 'boost': if (ram || threat || late) choose(i, 60); break;
        case 'fog': choose(i, 36); break;
        case 'uni': {
          const id = r.ch.id;
          if (id === 1 && r.bal === 3 && near(140).length < 2 && !late) break;
          if (id === 10 && near(127).length < (late ? 1 : 2)) break;
          if ([7, 13, 14, 16].includes(id) && !near(id === 14 ? 195 : 96).some(o =>
            line(o) > o.p.distanceTo(r.p) * (id === 16 ? .68 : id === 7 ? .91 : .8))) break;
          if (id === 9 || near(165).length || late) choose(i, 99);
          break;
        }
      }
    }
    if (late) choose(i, 1);
  }
  if (slot >= 0) {
    inp.swapP = slot === 1;
    inp.itemP = true;
    inp.dashP = false;
    r.ai.use = .17;
  }
}

export function battleInput(r, dt, inp, aim, mid) {
  const R = r.race, a = r.ai, p = r.p;
  if (a.t <= 0 || !a.foe?.live) battleGoal(r, a);
  const g = a.g ||= p.clone(), f = a.foe;
  if (a.danger && !r.safe) {
    g.copy(p).multiplyScalar(2).sub(a.danger.p);
    if (R.edge(g) > -7) g.set(p.x * .53, mid, p.z * .53);
  } else if (a.box) g.copy(a.box.p);
  else if (f) {
    const t = clamp(p.distanceTo(f.p) / Math.max(48, r.v + 23), .06, .93);
    g.copy(f.p).addScaledVector(f.dir, f.v * t);
    R.keep(g, 3);
  } else g.set(0, mid, 0);
  const dx = g.x - p.x, dz = g.z - p.z, d = Math.max(1, Math.hypot(dx, dz));
  let angle = wrap(r.yaw - Math.atan2(dx, dz));
  let pitch = clamp(Math.atan2(g.y - p.y, Math.max(d, r.v * .11)) * 2.25 - r.th * .8, -1, 1);
  const look = clamp(r.v * .8, 27, 69);
  let closest = look;
  for (const o of R.solids) {
    if (o.own === r) continue;
    const x = o.x - p.x, z = o.z - p.z, along = x * r.f.t.x + z * r.f.t.z;
    if (along <= 0 || along - o.r >= closest || along > d + o.r) continue;
    const side = x * r.f.r.x + z * r.f.r.z;
    const y = p.y + Math.sin(r.th) * along;
    if (Math.abs(side) > o.r + 3 || y < o.y0 - o.r - 2 || y > o.y1 + o.r + 2) continue;
    closest = along - o.r;
    const up = o.y1 + o.r - y, down = y - o.y0 + o.r;
    if (Math.min(up, down) < along * .32) pitch = up < down ? 1 : -1;
    else angle = -(Math.sign(side) || 1) * clamp((o.r + 5 - Math.abs(side)) / along * 1.6, .39, 1.1);
  }
  for (const o of R.hazards) {
    if (o.p.distanceToSquared(p) > 32 * 32) continue;
    const x = o.p.x - p.x, z = o.p.z - p.z;
    if (x * r.f.t.x + z * r.f.t.z > 0) pitch = o.p.y > p.y ? -1 : 1;
  }
  if (r.missT > 0 && r.missG < 37 && !r.shield && !r.safe) {
    angle += (Math.sign(angle) || 1) * .8;
    pitch = p.y > mid ? -1 : 1;
  }
  inp.drift = r.dr ? r.dr * angle > .29 : Math.abs(angle) > .62;
  inp.steer = clamp(angle * 3.3 - .47 * r.steer, -1, 1);
  inp.pitch = pitch;
  battleItems(r, inp, aim, dt);
}
