import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stream } from '../client/sync.js';
import { describe, frame } from '../shared/wire.js';
import { IDLE, DASH, HULL } from '../shared/motion.js';
import { PROTOCOL } from '../shared/design.js';
import { waypoint } from '../shared/course.js';
import { near, crossesRock } from '../shared/math.js';
import { application } from '../server/application.js';
import { Rooms } from '../server/rooms.js';
import { Game } from '../server/game.js';
const join = { t: 'join', name: 'QA', code: '', v: PROTOCOL, paint: 0 };
const fixture = () => {
  const g = new Game();
  const me = g.add('QA', 0),
    other = g.add('QA 2', 1);
  g.start(791);
  const meta = describe(g, 'ABCDE'),
    stream = new Stream();
  stream.reset(meta, me.id);
  return { g, me, other, meta, stream };
};

test('Short tap and directional dash survive the next packet releasing them before a tick', () => {
  const r = new Rooms();
  const c = r.attach({ send() {}, close() {} }, 0);
  r.accept(c, join, 0);
  r.accept(c, { t: 'start', r: 0 }, 1);
  const { g } = c.room,
    p = c.p;
  const rev = g.rev;
  g.foes = [];
  g.gifts = [];
  p.x = 1400;
  p.y = 120;
  const input = (seq, x, buttons, at) => r.accept(c, [rev, seq, x, 0, buttons], at);
  input(1, 1, 0, 3);
  input(2, 0, 0, 6);
  assert.equal(frame(g, 7).p[0][17], 0);
  r.tick(18);
  assert.ok(p.x > 1400 && p.vx > 20);
  assert.equal(frame(g, 18).p[0][17], 2);
  const v = p.vx;
  r.tick(36);
  assert.ok(p.vx < v);
  input(3, -1, DASH, 38);
  input(4, 0, 0, 40);
  input(3, 1, DASH, 43);
  assert.equal(frame(g, 43).p[0][17], 2);
  r.tick(54);
  assert.ok(p.vx < -500 && p.dx === -1);
  assert.equal(p.applied, 4);
  assert.equal(p.u.a, 0);
  assert.ok(!p.u.tap && !p.u.aim);
  r.close();
});

test('Five-slot HTTP inbox reorders commands, rejects repeated or oversized sequences, then drains', async () => {
  const app = application({ site: 'public' }),
    url = 'http://127.0.0.1:' + (await app.listen());
  const post = async (b, status = 200) => {
    const response = await fetch(url + '/relay', {
      method: 'POST',
      headers: { origin: url, 'content-type': 'application/json' },
      body: JSON.stringify(b),
    });
    assert.equal(response.status, status);
    return response.json();
  };
  try {
    const open = await post({ open: true, q: [join] });
    assert.equal(open.seen, 0);
    assert.equal(open.page, 0);
    const id = open.id,
      g = Array.from(app.rooms.rooms.values())[0].g;
    const late = await post({
      id,
      i: 2,
      q: [
        [1, 1, -1, 0, DASH],
        [1, 2, 0, 0, 0],
      ],
    });
    assert.equal(late.page, 1);
    assert.equal(late.seen, 0);
    assert.equal(g.players[0].ack, 0);
    for (const i of [2, 0, 1.1, 6, '1']) await post({ id, i, q: [] }, 400);
    await post({ id, i: 1, q: Array(25).fill([]) }, 400);
    await post({ id, i: 1, q: ['m'.repeat(4096)] }, 413);
    const first = await post({ id, i: 1, q: [{ t: 'start', r: 0 }] });
    assert.equal(first.page, 2);
    assert.equal(first.seen, 2);
    assert.equal(g.phase, 'dive');
    assert.equal(g.players[0].ack, 2);
    await post({ id, i: 2, q: [] }, 400);
    const delta = await post({ id, i: 3, q: [{ t: 'ping', sent: 42 }] });
    assert.equal(delta.seen, 3);
    assert.ok(delta.packets.some((q) => q.t === 'pong' && q.sent === 42));
    await post({ id, q: [{ t: 'leave' }] });
    assert.equal(app.health().rooms, 0);
  } finally {
    await app.close();
  }
});

test('The interpolation clock keeps moving on uneven arrivals at 0–400 ms RTT', () => {
  for (const rtt of [0, 80, 150, 250, 400]) {
    const { g, other, meta, stream } = fixture();
    const epoch = 17430;
    stream.clock(rtt, epoch - rtt * 0.5, 0);
    assert.equal(stream.skew, epoch);
    const send = () => true;
    let seq = 0,
      lastX,
      lastAt,
      steady = 0;
    for (let i = 1; i <= 360; i++) {
      const now = (i * 1000) / 60;
      while (seq * 50 + rtt * 0.5 + 23 * Math.sin(seq * 1.93) <= now) {
        const at = seq * 50;
        other.x = 350 + at * 0.305;
        other.vx = 305;
        stream.push(frame(g, epoch + at), meta, now + 4);
        seq++;
      }
      const s = stream.sample(meta, IDLE, 1 / 60, now, send);
      if (!s) continue;
      const remote = s.players.find((p) => p.id === other.id);
      assert.ok(Number.isFinite(s.me.x) && Number.isFinite(remote.x));
      if (lastX !== undefined && i > 75) {
        assert.ok(stream.sampleAt > lastAt);
        assert.ok(
          remote.x > lastX + 3.8 && remote.x < lastX + 6.65,
          'RTT ' + rtt + ', delta ' + (remote.x - lastX),
        );
        steady++;
      }
      lastX = remote.x;
      lastAt = stream.sampleAt;
    }
    assert.ok(steady > 250);
    const state = stream.latest;
    stream.push(frame(g, epoch + 4200), meta, 6500);
    assert.equal(stream.latest, state, 'drop delayed frames');
    stream.clock(2900, 90000, 11700);
    assert.equal(stream.skew, epoch);
  }
});

test('A half-second network stall catches up without teleporting the remote pilot', () => {
  const { g, other, meta, stream } = fixture();
  stream.clock(250, 875, 1000);
  let last,
    largest = 0;
  for (let i = 0; i < 172; i++) {
    const t = 1000 + (i * 1000) / 60;
    if (i % 3 === 0 && (i < 51 || i > 87)) {
      other.x = 350 + 0.305 * t;
      other.vx = 305;
      stream.push(frame(g, t - 125), meta, t);
    }
    const s = stream.sample(meta, IDLE, 1 / 60, t, () => true);
    const x = s.players.find((p) => p.id === other.id).x;
    if (last && i >= 87) largest = Math.max(largest, Math.abs(x - last));
    last = x;
  }
  assert.ok(largest < 14 && largest > 6);
  assert.ok(Math.abs(last - other.x) < 26, 'no residual displacement');
});

test('Suspending sends a release and clears speculative motion without reusing sequence numbers', () => {
  const { g, meta, stream } = fixture(),
    log = [],
    send = (m) => !!log.push(m);
  stream.push(frame(g, 120), meta, 1000);
  stream.sample(meta, { x: 1, y: 0, a: DASH }, 1 / 60, 1000, send);
  stream.suspend(meta, send);
  assert.deepEqual(log, [
    [meta.rev, 1, 1, 0, DASH],
    [meta.rev, 2, 0, 0, 0],
  ]);
  assert.equal(stream.latest, null);
  assert.equal(stream.frames.length, 0);
  assert.equal(stream.predictor.recent.length, 0);
  assert.equal(stream.sample(meta, IDLE, 1 / 60, 5000, send), null);
  stream.push(frame(g, 4200), meta, 5080);
  stream.sample(meta, IDLE, 1 / 60, 5080, send);
  assert.equal(log.at(-1)[1], 3);
});

test('Direction marker looks past nearly reached corners and can turn out from a wall', () => {
  const g = new Game();
  g.add('QA', 0);
  g.start(3 * 332751, 1);
  g.load(2, 2);
  const p = { x: 2685, y: 696 },
    dest = g.map.dock;
  assert.ok(crossesRock(p, dest, g.map.rocks, HULL + 2), 'reproduces the corner on this seed');
  const next = waypoint(g.map, p, dest);
  assert.ok(!near(p, next, 12) && !crossesRock(p, next, g.map.rocks, HULL - 1));
  const single = { width: 1200, height: 800, rocks: [{ x: 600, y: 400, rx: 121, ry: 80 }] };
  const from = { x: 745, y: 400 },
    to = { x: 225, y: 400 };
  const bend = waypoint(single, from, to);
  assert.ok(!crossesRock(from, bend, single.rocks, HULL - 0.76));
  assert.notDeepEqual(bend, to);
});
