import { createServer } from 'node:http';
import { readFile, access } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { WebSocket, WebSocketServer } from 'ws';
import { cars, compounds, stepTime, Vehicle } from './src/physics.js';
import { course } from './src/course.js';
import { commandBatch, decodeCommand, maxPending, physicsState, stepCommand } from './src/prediction.js';
import { resolveVehicleContact, vehicleContact } from './src/vehicle-contact.js';
import { gridSpawn, neutralInput, playerLimit, protocolVersion, vehicleState } from './src/network-state.js';

const webRoot = fileURLToPath(new URL('./dist/', import.meta.url));
await access(resolve(webRoot, 'index.html')).catch(() => {
  console.error('Client build is missing. Run npm run build before npm start.');
  process.exit(1);
});
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};
const server = createServer(async (request, response) => {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === '/api/session') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify({ protocol: protocolVersion, players: players.size, limit: playerLimit }));
      return;
    }
    const file = resolve(webRoot, '.' + (pathname === '/' ? '/index.html' : pathname));
    const type = types[extname(file)];
    if (!file.startsWith(resolve(webRoot) + sep) || !type) {
      response.writeHead(404).end();
      return;
    }
    const source = await readFile(file);
    const body = file === resolve(webRoot, 'index.html')
      ? Buffer.from(source.toString().replace('</head>', '<meta name="apex-online" content="same-origin"></head>'))
      : source;
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': body.length,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end();
  }
});

const wsServer = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
const players = new Map();
let nextId = 1;
let snapshotSequence = 0;
const snapshotWindow = 8;
const clamp = (value, min, max, fallback = 0) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
const index = (value, list) => Number.isInteger(value) && value >= 0 && value < list.length ? value : 0;

function send(socket, data) {
  if (socket.readyState !== WebSocket.OPEN || socket.bufferedAmount >= 65536) return false;
  socket.send(typeof data === 'string' ? data : JSON.stringify(data));
  return true;
}

server.on('upgrade', (request, socket, head) => {
  if (request.url !== '/ws') {
    socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    return;
  }
  wsServer.handleUpgrade(request, socket, head, peer => wsServer.emit('connection', peer));
});

wsServer.on('connection', socket => {
  socket.on('error', () => {});
  if (players.size >= playerLimit) {
    send(socket, { type: 'error', message: 'Сервер заполнен' });
    socket.close(1008);
    return;
  }
  const slots = new Set(Array.from(players.values(), peer => peer.slot));
  const slot = Array.from({ length: playerLimit }, (_, i) => i).find(i => !slots.has(i));
  const peer = {
    socket, slot, id: nextId++, visible: true, queue: [], inputAck: 0, receivedInput: 0,
    pendingSnapshots: [], lastPong: performance.now(),
    revision: 0, lastInput: 0, windowStart: performance.now(), count: 0,
  };
  players.set(peer.id, peer);
  send(socket, { type: 'welcome', protocol: protocolVersion, id: peer.id, slot, limit: playerLimit });
  socket.on('close', (code, reason) => {
    players.delete(peer.id);
    if (code !== 1000 && code !== 1001) console.warn(`Player ${peer.id} disconnected: ${code} ${reason}`);
  });
  socket.on('pong', () => { peer.lastPong = performance.now(); });
  socket.on('message', text => {
    const now = performance.now();
    if (now - peer.windowStart >= 1000) {
      peer.windowStart = now;
      peer.count = 0;
    }
    // A delayed burst of WebSocket events can contain several seconds of valid traffic.
    // Ignore excess messages for this window while keeping the session alive.
    const overloaded = ++peer.count > 150;
    let message;
    try { message = JSON.parse(text.toString()); } catch { return; }
    if (!message || typeof message !== 'object') return;
    if (overloaded && message.type !== 'ack' && message.type !== 'presence') return;
    if (message.type === 'ack') {
      if (Number.isSafeInteger(message.sequence)) {
        peer.pendingSnapshots = peer.pendingSnapshots.filter(sequence => sequence > message.sequence);
      }
    } else if (message.type === 'presence') {
      peer.visible = message.visible === true;
      peer.queue.length = 0;
      peer.inputAck = peer.receivedInput;
      peer.pendingSnapshots.length = 0;
    } else if (message.type === 'setup') {
      if (!Number.isSafeInteger(message.revision) || message.revision <= peer.revision) return;
      peer.revision = message.revision;
      peer.car = index(message.car, cars);
      peer.tire = index(message.tire, compounds);
      peer.front = clamp(message.front, -.15, .15);
      peer.rear = clamp(message.rear, -.15, .15);
      const transmission = message.transmission === 'manual' ? 'manual' : 'auto';
      peer.vehicle = new Vehicle(cars[peer.car], compounds[peer.tire], gridSpawn(slot), transmission, {
        front: peer.front, rear: peer.rear, stability: message.stability !== false,
      });
      const occupied = [...players.values()].filter(other => other !== peer && other.vehicle);
      for (let offset = 0; offset < playerLimit; offset++) {
        peer.vehicle.reset(gridSpawn((slot + offset) % playerLimit));
        if (!occupied.some(other => vehicleContact(peer.vehicle, other.vehicle))) break;
      }
      peer.queue.length = 0;
      peer.inputAck = 0;
      peer.receivedInput = 0;
      peer.lastInput = 0;
    } else if (peer.visible && peer.vehicle && message.revision === peer.revision && message.type === 'input') {
      const { first, steps } = message;
      if (!Number.isSafeInteger(first) || !Array.isArray(steps) || !steps.length || steps.length > commandBatch ||
          first <= peer.receivedInput || !Number.isSafeInteger(first + steps.length - 1)) return;
      const commands = steps.map(decodeCommand);
      if (commands.some(command => !command)) return;
      commands.forEach((command, i) => peer.queue.push({ sequence: first + i, command }));
      if (peer.queue.length > maxPending) peer.queue.splice(0, peer.queue.length - maxPending);
      peer.receivedInput = first + steps.length - 1;
      peer.lastInput = now;
    }
  });
});

let previous = performance.now();
let accumulator = 0;
let ticks = 0;
const simulation = setInterval(() => {
  const now = performance.now();
  accumulator += Math.min(.1, (now - previous) / 1000);
  previous = now;
  const racers = [...players.values()].filter(peer => peer.vehicle);
  while (accumulator >= stepTime) {
    for (const peer of racers) {
      const next = peer.queue.shift();
      if (next) {
        stepCommand(peer.vehicle, next.command);
        peer.inputAck = next.sequence;
      } else if (!peer.visible || now - peer.lastInput > 350) {
        peer.vehicle.step(neutralInput, course);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      const touched = new Set();
      for (let i = 0; i < racers.length; i++) {
        const a = racers[i].vehicle;
        for (let j = i + 1; j < racers.length; j++) {
          const b = racers[j].vehicle;
          if (resolveVehicleContact(a, b)) {
            touched.add(a);
            touched.add(b);
          }
        }
      }
      for (const car of touched) {
        course.constrain(car);
        car.speed = Math.hypot(car.vx, car.vz);
      }
      if (!touched.size) break;
    }
    accumulator -= stepTime;
    ticks++;
  }
  if (ticks < 4) return;
  ticks %= 4;
  if (!players.size) return;
  const state = [...players.values()].filter(peer => peer.vehicle).map(peer => ({
    id: peer.id, slot: peer.slot, revision: peer.revision, car: peer.car, tire: peer.tire,
    front: peer.front, rear: peer.rear, inputAck: peer.inputAck,
    physics: physicsState(peer.vehicle), ...vehicleState(peer.vehicle),
  }));
  const sequence = ++snapshotSequence;
  const snapshot = JSON.stringify({ type: 'state', sequence, time: Math.round(now), players: state });
  for (const peer of players.values()) {
    if (peer.visible && peer.pendingSnapshots.length < snapshotWindow && send(peer.socket, snapshot)) {
      peer.pendingSnapshots.push(sequence);
    }
  }
}, 8);

const heartbeat = setInterval(() => {
  for (const peer of players.values()) {
    if (performance.now() - peer.lastPong > 60000) {
      console.warn(`Player ${peer.id}: no WebSocket pong for 60 seconds`);
      peer.socket.terminate();
    } else if (peer.socket.readyState === WebSocket.OPEN) {
      peer.socket.ping();
    }
  }
}, 15000);
heartbeat.unref();
server.on('close', () => clearInterval(simulation));

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';
server.listen(port, host, () => console.log(`Apex Circuit listening on http://${host}:${server.address().port} · ${playerLimit} players`));
