// node --test tools/forks.test.mjs  1本道と分かれ道の形
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, CUPS, WORLDS, stageOf } from '../js/stages.js';
import { Track } from '../js/track.js';
import { KIND, useful } from '../js/forks.js';
import { CHARS } from '../js/chars.js';

const all = [false, true].flatMap(m => STAGES.map((_, i) => new Track(stageOf(i, m))));

test('杯とコースの対応がそろっている', () => {
  assert.deepEqual(CUPS.flatMap(c => c.st), STAGES.map((_, i) => i));
  assert.ok(CUPS.every(c => (c.w || 0) < WORLDS.length));
});

test('周回コースのゴールは今までどおり、全長×周回数', () => {
  for (const t of all) if (!t.def.open) assert.equal(t.goal, t.L * t.def.laps);
});

test('1本道は、スタートの手前とゴールの先に道が続き、つなぎ目は通り道の外にある', () => {
  const o = all.filter(t => t.open); assert.ok(o.length);
  for (const t of o) {
    assert.ok(t.goal > 3000 && t.end - t.goal > 300 && t.L - t.end > 100);
    for (let i = 0; i < t.N; i++) if (i !== t.brk) assert.ok(t.P[i].distanceTo(t.P[(i + 1) % t.N]) < t.ds * 1.5, t.def.id + ' ' + i);
  }
});

test('分かれ道は本道とつながり、難しい道の方が短い', () => {
  let n = 0;
  for (const t of all) for (const F of t.forks) {
    n++; assert.ok(KIND[F.type]); assert.ok(F.S - F.len > 120, t.def.id); assert.ok(F.a > 150 && F.b < Math.min(t.L, t.goal));
    const at = (k, s) => t.on(k, () => t.pos(s, 0, 0).clone()), f = t.on(F.i, () => t.at(F.a, {})), m = t.at(F.a, {}), d = f.p.clone().sub(m.p);
    assert.ok(Math.abs(d.dot(m.r)) <= m.w && Math.abs(d.dot(m.u)) <= m.h, '入口は本道の中');
    assert.ok(at(F.i, F.b - .01).distanceTo(at(0, F.b)) < 3, '出口は本道の上');
    for (let i = 0; i < F.n; i++) assert.ok(Math.abs(F.K[i]) < .022 && Math.abs(F.KP[i]) < .022 && F.P[i].distanceTo(F.P[i + 1]) < t.ds * 1.2);
    for (let s = F.a + 80; s < F.b - 130; s += 20) t.on(F.i, () => { const p = t.pos(s, 3, -2).clone(); assert.ok(Math.abs(t.gap(t.project(p, s + 4), s)) < 3); }); // 位置から s を読み直せる
  }
  assert.ok(n >= 14);
});

test('別の道にいる人どうし・物どうしは、出会わない', () => {
  const t = all.find(t => t.forks.length), F = t.forks[0], s = (F.a + F.b) / 2;
  assert.ok(!t.same(s, 0, s, F.i)); assert.ok(t.same(s, F.i, s, F.i)); assert.ok(t.same(F.a - 20, 0, s, F.i)); assert.ok(t.same(s, 0, s, 0));
  assert.ok(!t.sees({ s, br: F.i })); assert.ok(t.on(F.i, () => t.sees({ s, br: F.i }))); assert.ok(t.sees({ s: F.a - 20, br: 0 }));
});

test('どのキャラも、結晶・逆風・番人の道で使えるアイテムか固有アイテムを持つ', () => {
  for (const k of ['seal', 'gust', 'guard']) for (const ch of CHARS) assert.ok([...ch.pool, 'uni'].some(i => useful(k, i, { ch })), ch.name + ' ' + k);
});

test('リズムモードと闘技場のコースも、分かれ道なしとして扱える', async () => {
  const { songTrack } = await import('../js/rtrack.js'), { SONGS } = await import('../js/songs.js'), { ARENAS, rim } = await import('../js/arenas.js');
  for (const t of [songTrack(SONGS[0], 3, 60), rim(ARENAS[0])]) { assert.deepEqual([...t.forks], []); assert.equal(t.cur, 0); assert.equal(t.span(10), null); assert.ok(isFinite(t.at(30, {}).w)); }
});
