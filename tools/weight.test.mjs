// node --test tools/weight.test.mjs（Node.js 22.7以降）
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/race.js';
import { Racer } from '../js/racer.js';
import { CHAR, CHARS } from '../js/chars.js';
import { STAGES } from '../js/stages.js';
import { Track } from '../js/track.js';

const track = new Track(STAGES[0]);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, `${x} ≠ ${y}`);
const input = { steer: 0, pitch: 0 };
function pair(first = CHAR[7], second = CHAR[1]) {
  const race = new Race({ save: { assist: 0 }, onRace() {} }, STAGES[0], 1);
  race.track = track;
  race.state = 'race';
  race.fx = { burst() {} };
  for (const k of ['rings', 'feathers', 'clouds', 'rotors', 'fires', 'movers', 'trains']) race[k] = [];
  race.racers = [first, second].map((ch, i) => {
    const r = new Racer(race, ch, i, true);
    r.place(300, i * 2, 0);
    r.v = 100;
    return r;
  });
  return [race, ...race.racers];
}

test('通常レンシェーは重さ10、イベント衣装は特長が12。全員の合計は30', () => {
  assert.deepEqual(CHAR[7].st, [8, 3, 4, 10, 5]);
  assert.equal(CHAR[16].st[3], 12);
  assert.equal(CHAR[10].st[1], 12);
  for (const ch of CHARS) assert.equal(ch.st.reduce((a, b) => a + b), 30);
});

test('同じ接触では何フレーム経っても1回だけ押し、離れると再度押せる', () => {
  const [race, heavy, light] = pair();
  const [same, a, b] = pair(CHAR[6], CHAR[6]);
  same.collide();
  near(a.kx, -b.kx);
  assert.ok(b.kx > 13);
  for (let i = 0; i < 120; i++) race.collide();
  near(heavy.kx, a.kx * .4);
  near(light.kx, b.kx * 2.5);
  near(heavy.v, 100);
  near(light.v, 97);
  light.place(300, 5, 0);
  race.collide();
  light.place(300, 2, 0);
  race.collide();
  near(light.v, 97 * .97);
});

test('新春レンシェーの重さ12と聖夜ルミフィアの加速12が走行にも反映される', () => {
  const [race, ren, light] = pair(CHAR[16], CHAR[1]);
  const [same, a, b] = pair(CHAR[1], CHAR[1]);
  race.collide();
  same.collide();
  near(ren.kx, a.kx * .25);
  near(light.kx, b.kx * 2.875);
  const [, santa, regular] = pair(CHAR[10], CHAR[6]);
  for (const r of [santa, regular]) {
    r.v = 0;
    for (let i = 0; i < 30; i++) r.update(1 / 60, input);
  }
  assert.ok(santa.v > regular.v);
  near(santa.acc, .62 + .105 * 12);
});

test('オンラインで各端末が自分の走者にだけ適用しても、オフラインと同じ力になる', () => {
  const [race, ...both] = pair();
  race.collide();
  for (const i of [0, 1]) {
    const [peer, ...players] = pair();
    const remote = players[1 - i];
    remote.remote = true;
    const pos = remote.p.clone();
    peer.collide();
    near(players[i].kx, both[i].kx);
    near(players[i].v, both[i].v);
    near(players[i].p.distanceTo(both[i].p), 0);
    near(remote.kx, 0);
    near(remote.v, 100);
    near(remote.p.distanceTo(pos), 0);
  }
});

test('重いほど被弾直後の速さが残る。スピン時間と泡の防御は共通', () => {
  for (const ch of CHARS) {
    const [, r, src] = pair(ch);
    const w = (ch.st[3] - 2) / 8;
    const resist = ch.st[3] === 12 ? .4375 : .35 * w * (.5 + .5 * w);
    r.shield = 1;
    assert.equal(r.hit(src), false);
    near(r.v, 100);
    r.inv = 0;
    assert.ok(r.hit(src));
    near(r.spin, 1.05);
    near(r.v, 30 + 70 * resist);
    assert.equal(r.hit(src), false);
    const [, custom] = pair(ch);
    custom.hit(src, { t: .7, v: .5 });
    near(custom.spin, .7);
    near(custom.v, 50 + 50 * resist);
  }
});

test('岩の直撃、スピンする障害物、減速するチョコの滝に同じ耐性が効く', () => {
  for (const ch of CHARS) {
    const [race, r] = pair(ch);
    const w = (ch.st[3] - 2) / 8;
    const resist = ch.st[3] === 12 ? .5 : .4 * w * (.5 + .5 * w);
    race.solids.push({ x: 1, y: 0, s: 300, r: 3 });
    race.checkHazards(r, 0, 1 / 60);
    near(r.v, 42 + 58 * resist);
    r.v = 100;
    r.hit(null);
    near(r.v, 50 + 50 * resist);
    near(r.spin, .75);
    race.touch({ x: 0, y: 0, s: 300, r: 5, type: 'choco' }, r, 1, 1, 0, 1 / 60);
    near(r.slowK, .62 + .38 * resist);
  }
});

test('重さだけが違うとき、差が出るのはダッシュが終わった後。ブレーキや被弾で解除', () => {
  const light = { ...CHAR[7], st: [8, 3, 4, 2, 5] };
  const [, a, b] = pair(CHAR[7], light);
  const dt = 1 / 60;
  for (const r of [a, b]) {
    r.place(300, 0, 0);
    r.v = r.top;
    r.boost(dt, 1.36);
    r.update(dt, input);
  }
  near(a.v, b.v);
  const vt = a.top * (1 - a.f.t.y * .09), excess = a.v - vt;
  for (const r of [a, b]) r.update(dt, input);
  near(a.v, vt + excess * Math.exp(-1.25 * .65 * dt));
  near(b.v, vt + excess * Math.exp(-1.25 * dt));
  assert.ok(a.v > b.v);
  a.update(dt, { ...input, brake: true });
  b.hit(a);
  near(a.coast, 0);
  near(b.coast, 0);
});

test('ブレーキ・コース外・向かい風に速度維持を持ち越さない', () => {
  for (const reason of ['brake', 'off', 'gale']) {
    const [, r] = pair();
    r.coast = 1.5;
    if (reason === 'off') r.place(300, r.f.w + 3, 0);
    if (reason === 'gale') { r.slow = .2; r.slowK = .55; }
    r.update(1 / 60, { ...input, brake: reason === 'brake' });
    near(r.coast, 0);
  }
});

test('幻影と無敵の体当たり、バトルでの被弾は従来どおり', () => {
  const [race, a, b] = pair();
  a.ghost = 1;
  race.collide();
  near(b.kx, 0);
  a.ghost = 0;
  b.star = 1;
  race.collide();
  near(a.spin, 1.05);
  near(a.kx, -30);
  const [battle, r, other] = pair();
  battle.bt = true;
  r.hit(other);
  near(r.v, 30);
  near(r.spin, 1.05);
});
