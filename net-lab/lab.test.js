import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import WebSocket from 'ws';
import { createLab } from './server.js';
import { move, replay } from './shared.js';

test('unconfirmed commands replay from the authoritative position', () => {
  const state = { x: 100, y: 100 };
  const predicted = {};
  replay(predicted, state, [{ input: [1, 0] }, { input: [0, 1] }]);
  const expected = { ...state };
  move(expected, [1, 0]);
  move(expected, [0, 1]);
  assert.deepEqual(predicted, expected);
});

test('two clients receive the same state and can overlap', { timeout: 5000 }, async () => {
  const server = createLab();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const clients = [];

  function connect() {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    clients.push(socket);
    return new Promise(resolve => {
      socket.on('message', data => {
        const message = JSON.parse(data);
        if (message.type === 'welcome') resolve([socket, message.id]);
      });
    });
  }

  try {
    const [left, leftId] = await connect();
    const [right, rightId] = await connect();
    const observed = new Map();
    const shared = new Promise(resolve => {
      for (const socket of [left, right]) socket.on('message', data => {
        const message = JSON.parse(data);
        if (message.type !== 'state') return;
        const a = message.cubes.find(cube => cube.id === leftId);
        const b = message.cubes.find(cube => cube.id === rightId);
        if (!a || !b || a.ack < 82 || b.ack < 82) return;
        const other = observed.get(message.sequence);
        if (other) resolve([message, other, a, b]);
        else observed.set(message.sequence, message);
      });
    });
    for (let first = 1; first <= 84; first += 12) {
      const steps = Array.from({ length: 12 }, () => [1, 0]);
      left.send(JSON.stringify({ type: 'input', first, steps }));
      right.send(JSON.stringify({ type: 'input', first, steps: steps.map(() => [-1, 0]) }));
    }
    const [received, other, a, b] = await shared;
    assert.deepEqual(received, other);
    assert.ok(Math.abs(a.x - b.x) < 20);
    assert.equal(a.y, b.y);
  } finally {
    clients.forEach(socket => socket.terminate());
    await new Promise(resolve => server.close(resolve));
  }
});

test('a delayed burst finishes without subsequent input', { timeout: 5000 }, async () => {
  const server = createLab();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const socket = new WebSocket(`ws://127.0.0.1:${server.address().port}/ws`);
  try {
    await once(socket, 'open');
    await new Promise(resolve => setTimeout(resolve, 650));
    const started = performance.now();
    const finished = new Promise(resolve => {
      socket.on('message', data => {
        const message = JSON.parse(data);
        const cube = message.cubes?.[0];
        if (cube?.ack === 72) resolve(cube);
      });
    });
    for (let first = 1; first <= 72; first += 24) {
      const steps = Array.from({ length: 24 }, () => [1, 0]);
      socket.send(JSON.stringify({ type: 'input', first, steps }));
    }
    const cube = await finished;
    assert.equal(cube.queued, 0);
    assert.ok(Math.abs(cube.x - 461) < .001);
    assert.ok(performance.now() - started < 450);
  } finally {
    socket.terminate();
    await new Promise(resolve => server.close(resolve));
  }
});

test('health reports a blocked event loop', { timeout: 5000 }, async () => {
  const server = createLab();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/health`;
  try {
    await new Promise(resolve => setTimeout(resolve, 90));
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 145);
    await new Promise(resolve => setTimeout(resolve, 820));
    const { loop } = await fetch(url).then(response => response.json());
    assert.ok(loop.max >= 100, JSON.stringify(loop));
    assert.ok(loop.p95 < loop.max);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
