import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { WebSocket, WebSocketServer } from 'ws';
import { move, tickMs, snapshotTicks } from './shared.js';

export function createLab() {
  const peers = new Map();
  let nextId = 0;
  const histogram = monitorEventLoopDelay({ resolution: 10 });
  histogram.enable();
  let previousUtilization = performance.eventLoopUtilization();
  let loop = null;
  const sampleLoop = setInterval(() => {
    const current = performance.eventLoopUtilization();
    const { utilization } = performance.eventLoopUtilization(current, previousUtilization);
    previousUtilization = current;
    if (histogram.count) {
      loop = {
        p95: Math.round(histogram.percentile(95) / 1e6),
        max: Math.round(histogram.max / 1e6),
        utilization: Math.round(utilization * 100),
      };
    }
    histogram.reset();
  }, 1000);
  const files = new Map([
    ['/', ['index.html', 'text/html']],
    ['/client.js', ['client.js', 'text/javascript']],
    ['/shared.js', ['shared.js', 'text/javascript']],
    ['/smoothing.js', ['smoothing.js', 'text/javascript']],
    ['/style.css', ['style.css', 'text/css']],
  ]);
  const server = createServer(async (request, response) => {
    const path = request.url?.split('?')[0];
    if (path === '/health') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(JSON.stringify({ players: peers.size, tickHz: 120, snapshotHz: 30, loop }));
      return;
    }
    const file = files.get(path);
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    try {
      const data = await readFile(new URL(file[0], import.meta.url));
      response.writeHead(200, { 'Content-Type': file[1] + '; charset=utf-8', 'Cache-Control': 'no-store' }).end(data);
    } catch {
      response.writeHead(500).end();
    }
  });
  const network = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  server.on('upgrade', (request, socket, head) => {
    if (request.url !== '/ws') return socket.destroy();
    network.handleUpgrade(request, socket, head, client => network.emit('connection', client));
  });

  const send = (socket, message) => {
    if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 12_000) socket.send(message);
  };
  network.on('connection', socket => {
    socket.on('error', () => {});
    if (peers.size >= 2) {
      send(socket, JSON.stringify({ type: 'full' }));
      socket.close(1008, 'Room full');
      return;
    }
    const slot = [...peers.values()].some(peer => peer.slot === 0) ? 1 : 0;
    const peer = { id: ++nextId, slot, x: slot ? 640 : 320, y: 270, ack: 0, last: 0, queue: [], credit: 0, dropped: 0, queueWait: null, pong: performance.now() };
    peers.set(socket, peer);
    send(socket, JSON.stringify({ type: 'welcome', id: peer.id, x: peer.x, y: peer.y }));
    socket.on('pong', () => { peer.pong = performance.now(); });
    socket.on('close', () => peers.delete(socket));
    socket.on('message', data => {
      let message;
      try { message = JSON.parse(data); } catch { return; }
      if (message?.type === 'ping' && Number.isFinite(message.clientTime)) {
        send(socket, JSON.stringify({ type: 'pong', clientTime: message.clientTime }));
      }
      if (message?.type !== 'input') return;
      const { first, steps } = message;
      if (!Number.isSafeInteger(first) || first <= peer.last || !Array.isArray(steps) || !steps.length || steps.length > 24 ||
          !Number.isSafeInteger(first + steps.length - 1) ||
          steps.some(input => !Array.isArray(input) || input.length !== 2 || input.some(v => ![-1, 0, 1].includes(v)))) return;
      const received = performance.now();
      steps.forEach((input, i) => peer.queue.push({ input, id: first + i, received }));
      const overflow = Math.max(0, peer.queue.length - 240);
      if (overflow) {
        peer.queue.splice(0, overflow);
        peer.dropped += overflow;
      }
      peer.last = first + steps.length - 1;
    });
  });

  let previous = performance.now();
  let accumulator = 0;
  let ticks = 0;
  let sequence = 0;
  const simulation = setInterval(() => {
    const now = performance.now();
    accumulator += Math.min(100, now - previous);
    previous = now;
    while (accumulator >= tickMs) {
      for (const peer of peers.values()) {
        // Delayed commands can spend unused simulation ticks. Keep the normal
        // one-step rate for a short queue and bound both credit and catch-up.
        peer.credit = Math.min(120, peer.credit + 1);
        const limit = peer.queue.length > 12 ? 6 : 1;
        for (let i = 0; i < limit && peer.credit && peer.queue.length; i++) {
          const command = peer.queue.shift();
          move(peer, command.input);
          peer.ack = command.id;
          peer.queueWait = Math.round(now - command.received);
          peer.credit--;
        }
      }
      ticks++;
      accumulator -= tickMs;
    }
    if (ticks < snapshotTicks || !peers.size) return;
    ticks %= snapshotTicks;
    const cubes = [...peers.values()].map(({ id, x, y, ack, queue, dropped, queueWait }) => ({ id, x, y, ack, queued: queue.length, dropped, queueWait }));
    const snapshot = JSON.stringify({ type: 'state', sequence: ++sequence, time: now, loop, cubes });
    for (const socket of peers.keys()) send(socket, snapshot);
  }, 8);
  const heartbeat = setInterval(() => {
    for (const [socket, peer] of peers) {
      if (performance.now() - peer.pong > 60_000) socket.terminate();
      else if (socket.readyState === WebSocket.OPEN) socket.ping();
    }
  }, 15000);
  server.on('close', () => {
    clearInterval(simulation);
    clearInterval(sampleLoop);
    histogram.disable();
    clearInterval(heartbeat);
    for (const socket of peers.keys()) socket.terminate();
    network.close();
  });
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const host = process.env.HOST ?? '0.0.0.0';
  const port = Number(process.env.PORT ?? 3101);
  const server = createLab();
  server.listen(port, host, () => console.log(`Net lab listening on http://${host}:${server.address().port}/`));
}
