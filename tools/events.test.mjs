// node --test tools/events.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/race.js';
import { Racer } from '../js/racer.js';
import { Items } from '../js/items.js';
import { Track } from '../js/track.js';
import { Fx } from '../js/fx.js';
import { STAGES } from '../js/stages.js';
import { CHAR } from '../js/chars.js';
import { Net } from '../js/net.js';
import { BItems } from '../js/bitems.js';
import { Battle, Flyer } from '../js/battle.js';
import { ARENAS, MID } from '../js/arenas.js';

function app() {
  return { save: { cpu: 2 }, onRace() {}, audio: { at() {} }, hud: { flash() {} } };
}
function tick(race, frames) {
  for (let i = 0; i < frames; i++) {
    race.items.update(1 / 60);
    race.fx.update(1 / 60);
  }
}
function setup() {
  const race = new Race(app(), STAGES[0], 1);
  race.track = new Track(STAGES[0]);
  race.fx = new Fx(race.scene);
  race.items = new Items(race);
  race.state = 'race';
  race.feathers = [];
  race.racers = [0, 75, 153, 231, 270].map((gap, i) => {
    const r = new Racer(race, CHAR[i ? 1 : 16], i, !i);
    r.idx = i;
    r.place(300 + gap, 0, 0);
    return r;
  });
  race.human = race.racers[0];
  race.human.items = ['uni'];
  return race;
}

test('紅梅の初日の出は3段。泡で防御でき、本人と範囲外の相手には当たらない', () => {
  const race = setup();
  const [ren, first, second, third, outside] = race.racers;
  second.shield = 1;
  race.items.use(ren, false);
  assert.ok(ren.bT > 0);
  tick(race, 24);
  assert.equal(first.spin, 0);
  tick(race, 2);
  assert.ok(first.spin > 0);
  assert.equal(second.shield, 1);
  tick(race, 22);
  assert.equal(second.shield, 0);
  assert.equal(third.spin, 0);
  tick(race, 23);
  assert.ok(third.spin > 0);
  tick(race, 120);
  for (const r of [ren, second, outside]) assert.equal(r.spin, 0);
  assert.equal(race.fx.list.length, 0);
});

function peer(race, local) {
  const net = race.net = Object.create(Net.prototype);
  net.app = race.app;
  net.app.race = race;
  race.rid = net.rid = 1;
  net.evId = () => 99;
  const sent = [];
  net.send = (type, event) => sent.push([type, structuredClone(event)]);
  race.human = race.racers[local];
  for (const r of race.racers) {
    r.human = r.idx === local;
    r.remote = !r.human;
  }
  return sent;
}

test('通信相手が移動済みでも発動時の位置に咲き、被弾は自分の端末で判定する', () => {
  const a = setup(), b = setup(), sent = peer(a, 0);
  peer(b, 1);
  b.racers[0].place(500, 0, 0);
  a.items.use(a.human, false);
  b.net.onEvent(...sent.find(([type]) => type === 'use'));
  assert.equal(b.racers[0].s, 500);
  assert.equal(b.fx.list.length, 3);
  for (let i = 0; i < 3; i++) assert.ok(b.fx.list[i].obj.position.distanceTo(a.fx.list[i].obj.position) < .001);
  tick(a, 75);
  tick(b, 75);
  assert.equal(a.racers[1].spin, 0);
  assert.ok(b.racers[1].spin > 0);
  assert.equal(b.racers[2].spin, 0);
});

test('バトルの梅は正面と左右の相手を1回ずつ攻撃し、背後の相手には届かない', () => {
  const battle = new Battle(app(), ARENAS[0], 1);
  battle.fx = new Fx(battle.scene);
  battle.items = new BItems(battle);
  battle.state = 'race';
  battle.racers = [[0, 0], [0, 60], [34, 42], [-34, 42], [0, -60]].map(([x, z], i) => {
    const r = new Flyer(battle, CHAR[i ? 1 : 16], i, !i);
    r.idx = i;
    r.p.set(x, MID, z);
    r.frame();
    return r;
  });
  const ren = battle.human = battle.racers[0];
  ren.items = ['uni'];
  battle.items.use(ren, false);
  tick(battle, 30);
  assert.deepEqual(battle.racers.map(r => r.bal), [3, 2, 3, 3, 3]);
  tick(battle, 90);
  assert.deepEqual(battle.racers.map(r => r.bal), [3, 2, 2, 2, 3]);
  assert.equal(ren.pt, 3);
});
