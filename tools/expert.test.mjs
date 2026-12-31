// node --test tools/expert.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CPUS, Racer } from '../js/racer.js';
import { Race } from '../js/race.js';
import { CHAR, CHARS } from '../js/chars.js';
import { STAGES, stageOf } from '../js/stages.js';
import { Track } from '../js/track.js';
import { Battle, Flyer } from '../js/battle.js';
import { BItems } from '../js/bitems.js';
import { ARENAS, MID } from '../js/arenas.js';
import { finish, isOpen, topCpu, winCpu } from '../js/unlock.js';
import { Net } from '../js/net.js';

const app = { save: { cpu: 5 }, onRace() {} };
function setup(def = STAGES[0]) {
  const race = new Race(app, def, 1);
  race.track = new Track(def);
  race.goal = race.track.goal;
  race.state = 'race';
  race.time = race.t = 22;
  race.items = { uniQuiet: () => true };
  for (const k of ['moving', '_dg', 'hoops', 'fires', 'rotors', 'trains']) race[k] = [];
  const r = new Racer(race, CHAR[6], 0, false);
  race.racers = [r];
  r.place(250, 0, 0);
  r.v = r.top;
  return r;
}

test('従来の番号を維持し、全界級で優勝すると下位の難易度にも解放を反映する', () => {
  assert.deepEqual(CPUS.map(c => c.name), ['よわい', 'ふつう', 'つよい', 'おに', '超おに', '全界級']);
  const sv = {};
  for (const cup of [0, 1, 2]) finish(sv, cup, 4, 2, 1, false);
  assert.equal(topCpu(sv, 3, 2), 4);
  assert.equal(isOpen(sv, 3, 5, 1), false);
  for (const cup of [0, 1, 2]) finish(sv, cup, 5, 1, 1, true);
  assert.equal(topCpu(sv, 3, 1), 5);
  assert.equal(topCpu(sv, 3, 2), 4);
  assert.ok(isOpen(sv, 3, 4, 0));
  assert.equal(winCpu(sv, '0-1m'), '全界級');
  assert.equal(winCpu(sv, '0-2'), '超おに');
});

test('全コースの通常とミラーで入力は操作範囲内。判断だけでは速度・位置・所持品が変化しない', () => {
  for (const mir of [false, true]) for (let i = 0; i < STAGES.length; i++) {
    const r = setup(stageOf(i, mir)), tr = r.race.track;
    for (let j = 0; j < 24; j++) {
      r.place(tr.L * j / 24 - 3, j % 2 ? 5 : -5, 2);
      r.items = ['triple', 'shield'];
      r.ai.t = 0;
      const p = r.p.clone(), inp = {};
      r.think(1 / 60, inp);
      assert.ok(Math.abs(inp.steer) <= 1 && Math.abs(inp.pitch) <= 1);
      assert.equal(r.v, r.top);
      assert.ok(r.p.equals(p));
      assert.deepEqual(r.items, ['triple', 'shield']);
    }
  }
});

test('正面の岩をよけ、ほぼ同じ位置の加速リングに突っ込まない', () => {
  const r = setup();
  r.race.good = [{ type: 'boost', s: r.s + 35, x: 0, y: 0, r: 4.9 }];
  r.race._dg = [{ s: r.s + 35, x: 0, y: 0, r: 5, tall: true }];
  r.think(1 / 60, {});
  assert.ok(Math.abs(r.ai.tx) >= 7.5);
});

test('追い星への防御は加速より優先し、2枠目の泡に持ち替える', () => {
  const r = setup(), inp = {};
  r.items = ['boost', 'shield'];
  r.missT = .22;
  r.missG = 24;
  r.think(1 / 60, inp);
  assert.equal(inp.swapP, true);
  assert.equal(inp.itemP, true);
  assert.equal(inp.dashP, false);
});

test('近道の直前は加速を温存。ゴール前は使い切る', () => {
  const r = setup(), inp = {}, tr = r.race.track;
  r.items = ['boost'];
  r.place(tr.cuts[0].a - 150, 0, 0);
  r.think(1 / 60, inp);
  assert.equal(inp.itemP, false);
  r.place(tr.L * r.race.laps - 100, 0, 0);
  r.think(1 / 60, inp);
  assert.equal(inp.itemP, true);
});

test('バトルでは背後の相手をとらえ、遮蔽物があると撃たない', () => {
  const battle = new Battle(app, ARENAS[0], 1);
  battle.state = 'race';
  battle.items = new BItems(battle);
  battle.hazards = battle.rings = [];
  const [r] = battle.racers = [0, -45].map((z, i) => {
    const f = new Flyer(battle, CHAR[1], i, false);
    f.p.set(0, MID, z);
    f.frame();
    return f;
  });
  r.items = ['shot'];
  const inp = {};
  r.think(1 / 60, inp);
  assert.ok(inp.itemP && inp.back);
  battle.solids.push({ x: 0, y0: MID - 10, y1: MID + 10, z: -22, r: 6 });
  r.think(.2, inp);
  assert.equal(inp.itemP, false);
});

test('オンラインの部屋と出走表で超おにと全界級を混在できる', () => {
  const cfg = { stage: 0, lv: 1, mode: 0, mir: 0, arena: 0, btT: 1 };
  const net = Object.create(Net.prototype);
  net.pid = 1;
  net.app = { onRoom() {} };
  net.begin = msg => { net.ros = msg.ros; };
  const cpus = CHARS.slice(1, 8).map(({ id }, i) => ({ ch: id, lv: i % 2 ? 4 : 5 }));
  net.fromHost({ k: 'room', room: { ...cfg, players: [{ id: 1, ch: 1, name: 'プレイヤー' }], cpus } });
  assert.deepEqual(net.room.cpus, cpus);
  const ros = [{ own: 1, ch: 1, lv: 1, name: 'プレイヤー' }, ...cpus.map(c => ({ ...c, own: 0 }))];
  net.fromHost({ k: 'start', rid: 1, ...cfg, ros });
  assert.equal(net.ros[1].lv, 5);
  const race = new Race(app, STAGES[0], 1);
  race.net = { pid: 0 };
  for (const q of net.ros.slice(1)) {
    const r = race.enlist(new Racer(race, CHAR[q.ch], 0, false), q);
    assert.equal(r.cpu.name, q.lv === 5 ? '全界級' : '超おに');
  }
});
