import test from 'node:test';
import assert from 'node:assert/strict';
import { application } from '../server/application.js';
import { Rooms, RESERVE_MS } from '../server/rooms.js';
import { selfTest } from '../server/selftest.js';
import { WebSocket } from 'ws';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';
import { gzipSync } from 'node:zlib';
import { PROTOCOL } from '../shared/design.js';

const join = (code = '', resume = '') => ({ t: 'join', name: '<Пилот>!', paint: 4, code, resume, v: PROTOCOL });
function enter(r, code = '', resume = '') {
  const list = [];
  const c = r.attach(
    {
      send(data) {
        list.push(JSON.parse(data));
      },
      close() {},
    },
    0,
  );
  r.accept(c, join(code, resume), 0);
  return { c, list, ...list[0] };
}
test('Room isolation, host-only commands and late entry', () => {
  const r = new Rooms();
  const a = enter(r),
    b = enter(r, a.code),
    z = enter(r);
  assert.notEqual(a.code, z.code);
  assert.equal(r.rooms.size, 2);
  assert.equal(a.c.p.name, 'Пилот');
  assert.equal(b.c.p.name, 'Пилот 2');
  assert.notEqual(a.c.p.paint, b.c.p.paint);
  r.accept(b.c, { t: 'start', r: 0 });
  assert.equal(b.c.room.g.phase, 'lobby');
  r.accept(a.c, { t: 'start', r: 0 });
  assert.equal(z.c.room.g.phase, 'lobby');
  const third = enter(r, a.code);
  assert.equal(third.c.room.g.phase, 'dive');
  assert.equal(third.c.p.hull, 3);
  enter(r, a.code);
  assert.equal(enter(r, a.code).why, 'full');
  assert.equal(enter(r, 'AAAAA' === a.code ? 'BBBBB' : 'AAAAA').why, 'missing');
  assert.ok(b.list.every((m) => !JSON.stringify(m).includes(a.resume)));
});
test('Reconnection replaces exactly one connection, rejecting unknown tickets', () => {
  const r = new Rooms(),
    a = enter(r),
    b = enter(r, a.code);
  assert.equal(enter(r, a.code, '123456').why, 'expired');
  const next = enter(r, a.code, a.resume);
  assert.equal(next.id, a.id);
  assert.equal(r.clients.size, 2);
  r.detach(a.c);
  assert.equal(next.c.p.online, true);
  r.detach(next.c, false, 200);
  const restored = enter(r, a.code, a.resume);
  assert.equal(restored.id, a.id);
  assert.equal(restored.c.room.g.host, b.id);
  assert.equal(restored.c.room.g.players.length, 2);
  r.detach(b.c, false, 220);
  r.detach(restored.c, false, 220);
  r.tick(RESERVE_MS + 300);
  assert.equal(r.clients.size, 0);
  assert.equal(r.rooms.size, 0);
});
test('Old input cannot restart movement. Silence stops thrust.', () => {
  const r = new Rooms(),
    { c } = enter(r);
  r.accept(c, { t: 'start', r: 0 }, 1);
  r.accept(c, [1, 7, -0.5, 0, 0], 5);
  r.accept(c, [1, 6, 1, 1, 0], 6);
  r.accept(c, [2, 8, 1, 1, 3], 12);
  assert.equal(c.p.u.x, -0.5);
  assert.equal(c.p.ack, 7);
  r.tick(400);
  assert.equal(c.p.u.x, 0);
});
test('Malformed and excessive input is bounded', () => {
  const r = new Rooms(),
    a = enter(r);
  r.accept(a.c, { t: 'start', r: 0 });
  for (const v of [1.01, {}, null, Infinity, '0', -17]) r.accept(a.c, [1, 1, v, 0, 0]);
  assert.equal(a.list.at(-1).why, 'invalid');
  const b = enter(r);
  for (let i = 0; i < 300; i++) r.accept(b.c, [0, i + 1, 0, 0, 0], 100);
  assert.equal(b.list.at(-1).why, 'rate');
  assert.equal(r.clients.size, 0);
});
test('Three clients play, disconnect and resume through a real HTTP/WS server', async () => {
  const app = application({ site: 'public', probe: true });
  const port = await app.listen();
  try {
    assert.equal((await fetch('http://127.0.0.1:' + port + '/health')).status, 503);
    app.markReady(await selfTest('127.0.0.1', port, app));
    const result = await (await fetch('http://127.0.0.1:' + port + '/health')).json();
    assert.ok(result.selfTest.resume);
    assert.equal(result.players, 0);
    assert.equal(result.rooms, 0);
  } finally {
    await app.close();
  }
});
test('Origin check, bounded payload, only static files under site', async () => {
  const app = application({ site: 'public' }),
    port = await app.listen(),
    url = 'http://127.0.0.1:' + port;
  try {
    for (const p of ['/../package.json', '/%2e%2e%2fserver.js', '/.git/config', '/server.cjs'])
      assert.equal((await fetch(url + p)).status, 404);
    await new Promise((ok, fail) => {
      const bad = new WebSocket(url + '/ws', { origin: 'http://example.org' });
      bad.on('error', (e) => (String(e).includes('403') ? ok() : fail(e)));
      bad.on('open', () => fail(Error('cross-origin')));
    });
    const result = await new Promise((ok, fail) => {
      const ws = new WebSocket(url + '/ws', { origin: url });
      ws.on('open', () => ws.send('x'.repeat(2000)));
      ws.on('close', ok);
      ws.on('error', fail);
    });
    assert.equal(result, 1009);
  } finally {
    await app.close();
  }
});
test('HTTP backup uses the same room and an ephemeral transport key', async () => {
  const app = application({ site: 'public' }),
    port = await app.listen(),
    url = 'http://127.0.0.1:' + port;
  const call = (b, origin = url) =>
    fetch(url + '/relay', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(b),
    });
  try {
    assert.equal((await call({ open: true, q: [join()] }, 'https://example.org')).status, 403);
    const one = await (await call({ open: true, q: [join()] })).json();
    const two = await (await call({ open: true, q: [join(one.packets[0].code)] })).json();
    assert.equal(app.health().players, 2);
    assert.equal(app.drain(), false);
    await call({ id: one.id, q: [{ t: 'start', r: 0 }] });
    const data = await (await call({ id: two.id, q: [] })).json();
    assert.ok(data.packets.some((p) => p.t === 'f' && p.p.length === 2));
    for (const id of [one.id, two.id]) await call({ id, q: [{ t: 'leave' }] });
    assert.equal(app.health().rooms, 0);
    assert.equal((await call({ id: one.id, q: [] })).status, 410);
  } finally {
    await app.close();
  }
});
test('Static files negotiate gzip, isolate cache variants and never expose sidecars', async () => {
  const site = await mkdtemp(pathJoin(tmpdir(), 'site-'));
  const app = application({ site });
  try {
    const data = 'Проверка кэша'.repeat(90);
    const gzip = gzipSync(data);
    await writeFile(pathJoin(site, 'index.html'), data);
    await writeFile(pathJoin(site, 'index.html.gz'), gzip);
    const url = 'http://127.0.0.1:' + (await app.listen()) + '/';
    const get = (enc, tag = '') => fetch(url, { headers: { 'accept-encoding': enc, 'if-none-match': tag } });
    const compressed = await get('br, GZIP; q=0.40, zstd');
    assert.equal(compressed.headers.get('content-encoding'), 'gzip');
    assert.equal(compressed.headers.get('vary'), 'Accept-Encoding');
    assert.equal(await compressed.text(), data);
    const etag = compressed.headers.get('etag');
    assert.equal((await get('gzip', etag)).status, 304);
    for (const enc of ['gzip;q=0', 'identity', 'br,gzip; q=0.000', 'x-gzipx']) {
      const plain = await get(enc, etag);
      assert.equal(plain.status, 200);
      assert.equal(plain.headers.get('content-encoding'), null);
      assert.notEqual(plain.headers.get('etag'), etag);
      assert.equal(await plain.text(), data);
    }
    const head = await fetch(url, { method: 'HEAD', headers: { 'accept-encoding': 'gzip' } });
    assert.equal(Number(head.headers.get('content-length')), gzip.length);
    assert.equal(await head.text(), '');
    assert.equal((await fetch(url + 'index.html.gz')).status, 404);
  } finally {
    await app.close();
    await rm(site, { recursive: true, force: true });
  }
});
test('Crew signals are server attributed, rate limited and scoped to a live group and revision', () => {
  const r = new Rooms(),
    a = enter(r),
    b = enter(r, a.code),
    g = a.c.room.g;
  const send = (c, n, rev = g.rev) =>
    r.accept(c, { t: 'sign', n, r: rev, id: 999, paint: 31, text: 'unexpected' });
  const signs = () => g.events.filter((e) => e[0] === 'sign');
  send(a.c, 0);
  assert.equal(signs().length, 0);
  r.accept(a.c, { t: 'start', r: 0 });
  send(a.c, 0, g.rev - 1);
  send(a.c, 9);
  send(a.c, 'yes');
  assert.equal(signs().length, 0);
  send(a.c, 1);
  send(a.c, 3);
  assert.equal(signs().length, 1);
  const p = a.c.p;
  assert.deepEqual(signs()[0], ['sign', p.id, Math.round(p.x), Math.round(p.y), 1, p.paint]);
  send(b.c, 2);
  assert.equal(signs().length, 2);
  g.time += 2.31;
  send(a.c, 3);
  assert.equal(signs().length, 3);
  r.detach(b.c);
  // A roster update sends and clears the previous frame.
  assert.equal(signs().length, 0);
  g.time += 2.31;
  send(a.c, 0);
  assert.equal(signs().length, 0);
});
