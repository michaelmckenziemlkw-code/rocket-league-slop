import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../src/room.js';
import { Timeline, validPose, pose } from '../src/network-state.js';
import { selectTrack, samples, finish } from '../src/course.js';

test('two clients, stale packets, frozen grid, first timed lap only and continued free driving', () => {
  selectTrack('spa');
  const wins = [];
  const room = new Room((driver, result) => wins.push(result));
  const me = room.add(),
    peer = room.add();
  const send = (msg, t = 0) => room.command(me, msg, t);
  const point = (i) => samples[(finish.index + i + samples.length) % samples.length];
  const at = (i, t, rev = room.revision) => send({ type: 'pose', p: pose(point(i)), rev }, t);
  at(3, 0);
  assert.equal(wins.length, 0);
  assert.equal(room.command(peer, { type: 'race' }, 1000), true);
  at(4, 2000);
  at(3, 6300, 0);
  assert.equal(me.p[0] === point(4).x, false);
  assert.ok(me.p[1] > 0);
  for (let i = -2; i < samples.length * 2 + 10; i++) at(i, 6500 + 40 * i);
  assert.equal(wins.length, 1);
  assert.equal(wins[0].lapMs, samples.length * 40);
  assert.deepEqual(me.p, pose(point(9)));
  assert.equal(send({ type: 'rules', track: ['spa'], mode: 'stunt' }), false);
  assert.equal(send({ type: 'rules', track: 'blackridge', mode: 'race' }), true);
  assert.equal(room.race, null);
});

test('all AI levels finish both tracks, with at most six bots and no AI track record', () => {
  for (const id of ['spa', 'blackridge']) {
    selectTrack(id);
    const room = new Room(() => assert.fail('AI record'));
    const me = room.add();
    for (let i = 0; i < 7; i++)
      assert.equal(room.command(me, { type: 'bot', car: 5, level: i % 3 }, 0), i < 6);
    room.command(me, { type: 'race' }, 0);
    for (let i = 0; i < 30 * 300 && room.race.entries.length < 6; i++) room.tick(1 / 30, (i * 1000) / 30);
    assert.equal(room.race.entries.length, 6);
    const ids = room.race.entries.map((x) => room.drivers.get(x.id).level);
    assert.equal(ids[0], 2);
    assert.equal(ids.at(-1), 0);
  }
});

test('timeline uses the short arc across yaw wrap, holds during a stall, bounds its history', () => {
  const q = new Timeline();
  q.push(0, pose({ heading: 3.13, vx: 10 }));
  q.push(100, pose({ x: 1, heading: -3.13, vx: 10 }));
  assert.ok(Math.abs(q.sample(50, 0.05)[2]) > 3);
  for (let i = 0; i < 80; i++) q.sample(200 + i * 50, 0.05);
  assert.ok(Math.abs(q.sample(4300, 0.05)[0] - 2.4) < 0.001);
  for (let i = 200; i < 2000; i++) q.push(i, pose({ x: i / 100 }));
  assert.equal(q.frames.length, 20);
  assert.equal(validPose(pose({ vx: 2000 })), false);
  assert.equal(validPose([null]), false);
});
