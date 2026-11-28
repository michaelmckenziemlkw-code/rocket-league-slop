import { createServer } from 'node:http';
import { readFile, access } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { ServerDiagnostics } from './src/server-diagnostics.js';
import { WebSocket, WebSocketServer } from 'ws';
import { cars, compounds, stepTime } from './src/physics.js';
import { defaultTrack, selectTrack, trackId, tracks } from './src/course.js';
import { drivingMode, modes, selectMode } from './src/arcade.js';
import { Rival, difficultyOptions } from './src/rival.js';
import { RaceResults } from './src/race-results.js';
import { LapTimer } from './src/lap-timer.js';
import { TrackRecords } from './src/track-records.js';
import { validLapProfile } from './src/lap-profile.js';
import { driverName, normalizeNickname } from './src/nickname.js';
import { BrowserUpdates } from './src/browser-updates.js';
import { gridSpawn, playerLimit, protocolVersion, raceCountdownMs, validVehicleState, vehicleState } from './src/network-state.js';

const webRoot = fileURLToPath(new URL('./dist/', import.meta.url));
await access(resolve(webRoot, 'index.html')).catch(() => {
  console.error('Client build is missing. Run npm run build before npm start.');
  process.exit(1);
});
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};
const commitPattern = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const build = process.env.APEX_BUILD ?? null;
const deployedAt = Number.isFinite(Date.parse(process.env.APEX_DEPLOYED_AT)) ? process.env.APEX_DEPLOYED_AT : null;
const historyPath = process.env.APEX_DEPLOY_HISTORY;
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';
const updates = new BrowserUpdates({ repo: process.env.APEX_BROWSER_UPDATE_REPO,
  file: process.env.APEX_BROWSER_UPDATE_STATE, host, port, build });
const records = new TrackRecords(process.env.APEX_RECORDS_PATH ?? fileURLToPath(new URL('./.apex-track-records.json', import.meta.url)));
await records.load();
selectTrack(defaultTrack);

async function deploymentHistory() {
  const history = historyPath ? await readFile(historyPath, 'utf8').catch(() => '') : '';
  return history.trim().split('\n').slice(-12).reverse().flatMap(line => {
    const [deployedAt, build] = line.split('\t');
    return commitPattern.test(build) && Number.isFinite(Date.parse(deployedAt)) ? [{ build, deployedAt }] : [];
  });
}

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === '/api/update' && (request.method === 'GET' || request.method === 'POST')) {
      if (request.method === 'POST' && !validUpdateRequest(request)) {
        response.writeHead(403).end();
        return;
      }
      const update = request.method === 'POST' ? await updates.start() : await updates.status();
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(update));
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    if (pathname === '/api/version') {
      const data = JSON.stringify({ build, deployedAt, history: await deploymentHistory() });
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : data);
      return;
    }
    if (pathname === '/api/session') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify({ protocol: protocolVersion, players: players.size, bots: bots.size, track: trackId, mode: drivingMode, limit: playerLimit,
        build, deployedAt }));
      return;
    }
    const page = pathname === '/' ? '/index.html' : pathname === '/version' ? '/version.html' : pathname;
    const file = resolve(webRoot, '.' + page);
    const type = types[extname(file)];
    if (!file.startsWith(resolve(webRoot) + sep) || !type) {
      response.writeHead(404).end();
      return;
    }
    const source = await readFile(file);
    let body = source;
    if (file === resolve(webRoot, 'index.html')) {
      const clientBuild = commitPattern.test(build) ? `<meta name="apex-client-build" content="${build}">` : '';
      const updateMeta = updates.enabled ? '<meta name="apex-browser-updates" content="enabled">' : '';
      body = Buffer.from(source.toString().replace('</head>', `<meta name="apex-online" content="same-origin">${clientBuild}${updateMeta}</head>`));
    }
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

function validUpdateRequest({ headers }) {
  const origin = headers.origin;
  return (origin === `http://${headers.host}` || origin === `https://${headers.host}`) &&
    (!headers['sec-fetch-site'] || headers['sec-fetch-site'] === 'same-origin') &&
    !headers['transfer-encoding'] && !Number(headers['content-length']);
}

const wsServer = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
const players = new Map();
const bots = new Map();
const maxBots = 6;
const diagnostics = new ServerDiagnostics();
let nextId = 1;
let snapshotSequence = 0;
let rulesRevision = 0;
let race = null;
let finishOrder = [];
const snapshotWindow = 8;
const clamp = (value, min, max, fallback = 0) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
const index = (value, list) => Number.isInteger(value) && value >= 0 && value < list.length ? value : 0;

function send(socket, data) {
  if (socket.readyState !== WebSocket.OPEN || socket.bufferedAmount >= 65536) return false;
  socket.send(typeof data === 'string' ? data : JSON.stringify(data));
  return true;
}

function lobbyState() {
  return {
    type: 'lobby', track: trackId, mode: drivingMode, rulesRevision, startsAt: race?.startsAt ?? null,
    serverTime: performance.now(), maxBots, finishOrder,
    players: [...players.keys()],
    names: Object.fromEntries([...players.values()].map(peer => [peer.id, driverName(peer.name, peer.id)])),
    trackRecords: records.entries,
    bots: [...bots.values()].map(({ id, car, difficulty }) => ({ id, car, difficulty })),
  };
}

function broadcastLobby() {
  const message = JSON.stringify(lobbyState());
  for (const peer of players.values()) peer.lobbyPending = !send(peer.socket, message);
}

function freeSlot() {
  const slots = new Set([...players.values(), ...bots.values()].map(entry => entry.slot));
  return Array.from({ length: playerLimit }, (_, i) => i).find(i => !slots.has(i));
}

function resetGrid(deadline) {
  race = deadline === null ? null : new RaceResults(deadline);
  if (race) finishOrder = race.entries;
  rulesRevision++;
  for (const peer of players.values()) {
    peer.pose = null;
    peer.lapTimer = new LapTimer();
    race?.add(peer);
  }
  for (const bot of bots.values()) {
    bot.rival.reset(gridSpawn(bot.slot));
    bot.revision++;
    bot.lapTimer = new LapTimer();
    race?.add(bot, true);
  }
}

function changeLobby(message) {
  if (message.action === 'start-race') {
    const now = performance.now();
    if (race?.startsAt > now) return;
    resetGrid(now + raceCountdownMs);
  } else if (message.action === 'add-bot' && bots.size < maxBots &&
      Number.isInteger(message.car) && cars[message.car] &&
      Object.hasOwn(difficultyOptions, message.difficulty) && message.difficulty !== 'off') {
    const slot = freeSlot();
    if (slot === undefined) return;
    const id = nextId++;
    const rival = new Rival(message.difficulty, cars[message.car], gridSpawn(slot));
    const bot = { id, slot, car: message.car, difficulty: message.difficulty, rival, vehicle: rival.vehicle, revision: 1, tire: 1,
      lapTimer: new LapTimer() };
    bots.set(id, bot);
    if (race?.startsAt > performance.now()) race.add(bot, true);
  } else if (message.action === 'remove-bot') {
    if (!bots.delete(message.target)) return;
    race?.remove(message.target);
  } else if (message.action === 'track' || message.action === 'mode') {
    const changed = message.action === 'track'
      ? Object.hasOwn(tracks, message.value) && selectTrack(message.value)
      : Object.hasOwn(modes, message.value) && selectMode(message.value);
    if (!changed) return;
    resetGrid(null);
  } else return;
  broadcastLobby();
}

function observeLap(driver, x, z, now) {
  if (race?.startsAt > now) return false;
  const elapsedMs = driver.lapTimer.observe(x, z, now);
  if (!(elapsedMs > 0)) return false;
  const finished = race?.finish(driver.id, elapsedMs, driver.lapTimer.startedAt);
  if (!driver.socket) return finished;

  const previousBest = records.forProfile(driver.profile)[trackId];
  const newTrackRecord = records.record(trackId, driverName(driver.name, driver.id), elapsedMs, driver.profile);
  const best = records.forProfile(driver.profile)[trackId];
  const bestMs = Math.min(best ?? elapsedMs, driver.pendingLaps.get(trackId)?.bestMs ?? Infinity);
  const lap = { type: 'lap', track: trackId, elapsedMs, bestMs, rulesRevision };
  if (send(driver.socket, lap)) driver.pendingLaps.delete(trackId);
  else driver.pendingLaps.set(trackId, lap);
  if (best !== previousBest) {
    for (const peer of players.values()) {
      if (peer !== driver && peer.profile === driver.profile) sendLapProfile(peer);
    }
  }
  return newTrackRecord || finished;
}

function sendLapProfile(peer) {
  peer.profilePending = !send(peer.socket, { type: 'personal-bests', laps: records.forProfile(peer.profile) });
}

server.on('upgrade', (request, socket, head) => {
  if (request.url !== '/ws') {
    socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    return;
  }
  wsServer.handleUpgrade(request, socket, head, peer => wsServer.emit('connection', peer));
});

wsServer.on('connection', socket => {
  socket.on('error', error => diagnostics.event('socket-error', { code: error.code }));
  const slot = freeSlot();
  if (slot === undefined) {
    send(socket, { type: 'error', message: 'Сервер заполнен' });
    socket.close(1008);
    return;
  }
  const peer = {
    socket, slot, id: nextId++, visible: true, pose: null, poseAck: 0,
    name: '', lapTimer: new LapTimer(), pendingLaps: new Map(),
    pendingSnapshots: [], lastPong: performance.now(), snapshotsSkipped: 0, windowStart: performance.now(), count: 0,
  };
  players.set(peer.id, peer);
  if (race?.startsAt > performance.now()) race.add(peer);
  send(socket, { type: 'welcome', protocol: protocolVersion, id: peer.id, slot, limit: playerLimit, lobby: lobbyState(),
    diagnostics: { boot: diagnostics.boot, build: process.env.APEX_BUILD ?? null } });
  diagnostics.event('connected', { player: peer.id, track: trackId, mode: drivingMode });
  broadcastLobby();
  socket.on('close', code => {
    diagnostics.event('closed', { player: peer.id, code });
    players.delete(peer.id);
    race?.remove(peer.id);
    diagnostics.setEnabled([...players.values()].some(player => player.diagnostics));
    broadcastLobby();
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
    if (overloaded && peer.count === 151) diagnostics.event('message-limit', { player: peer.id });
    if (overloaded && !['ack', 'presence', 'pose'].includes(message.type)) return;
    if (message.type === 'diagnostics-enabled') {
      peer.diagnostics = message.enabled === true;
      diagnostics.setEnabled([...players.values()].some(player => player.diagnostics));
    } else if (message.type === 'probe' && peer.diagnostics && Number.isSafeInteger(message.id)) {
      if (now - (peer.lastProbe ?? -Infinity) >= 450) {
        peer.lastProbe = now;
        send(socket, { type: 'probe', id: message.id, serverMs: Math.round(now), at: Date.now() });
      }
    } else if (message.type === 'diagnostics' && peer.diagnostics && Number.isSafeInteger(message.id)) {
      if (now - (peer.lastReport ?? -Infinity) >= 2000) {
        peer.lastReport = now;
        send(socket, { type: 'diagnostics', id: message.id, report: diagnostics.report(peer.id) });
      }
    } else if (message.type === 'lobby') {
      changeLobby(message);
    } else if (message.type === 'lap-profile' && !peer.profile && validLapProfile(message.profile)) {
      peer.profile = message.profile;
      sendLapProfile(peer);
    } else if (message.type === 'nickname' && typeof message.nickname === 'string') {
      const name = normalizeNickname(message.nickname);
      if (name !== peer.name) {
        peer.name = name;
        broadcastLobby();
      }
    } else if (message.type === 'ack') {
      if (Number.isSafeInteger(message.sequence)) {
        peer.pendingSnapshots = peer.pendingSnapshots.filter(sequence => sequence > message.sequence);
      }
    } else if (message.type === 'presence') {
      const visible = message.visible === true;
      if (peer.visible !== visible) peer.lapTimer.reset();
      peer.visible = visible;
      diagnostics.event('visibility', { player: peer.id, visible: peer.visible });
      peer.pendingSnapshots.length = 0;
    } else if (message.type === 'pose') {
      const { sequence, revision, state } = message;
      if (!Number.isSafeInteger(sequence) || sequence <= peer.poseAck) return;
      peer.poseAck = sequence;
      if (overloaded || !peer.visible || message.rulesRevision !== rulesRevision ||
          !Number.isSafeInteger(revision) || revision < (peer.pose?.revision ?? 1) || !validVehicleState(state)) return;
      const car = index(message.car, cars);
      if (revision !== peer.pose?.revision) {
        peer.lapTimer.reset();
        diagnostics.event('spawn', { player: peer.id, revision, car, track: trackId, mode: drivingMode });
      }
      const { motion, velocity, gear, braking, wheels } = state;
      peer.pose = { id: peer.id, slot, revision, car, tire: index(message.tire, compounds),
        front: clamp(message.front, -.15, .15), rear: clamp(message.rear, -.15, .15), poseTime: now,
        motion, velocity, gear, braking, wheels };
      if (observeLap(peer, motion[0], motion[1], now)) broadcastLobby();
    }
  });
});

let previous = performance.now();
let accumulator = 0;
let ticks = 0;
const simulation = setInterval(() => {
  const now = performance.now();
  const elapsed = now - previous;
  if (diagnostics.enabled) {
    diagnostics.counters.maxTickGapMs = Math.max(diagnostics.counters.maxTickGapMs, Math.round(elapsed));
    diagnostics.counters.skippedSimulationMs += Math.round(Math.max(0, elapsed - 100));
    if (elapsed >= 180) diagnostics.event('server-tick-gap', { gapMs: Math.round(elapsed) });
  }
  accumulator += Math.min(.1, elapsed / 1000);
  previous = now;
  while (accumulator >= stepTime) {
    accumulator -= stepTime;
    if (players.size && now - accumulator * 1000 >= (race?.startsAt ?? -Infinity)) {
      for (const bot of bots.values()) bot.rival.step();
    }
    ticks++;
    if (diagnostics.enabled) diagnostics.counters.ticks++;
  }
  if (ticks < 4) return;
  ticks %= 4;
  if (!players.size) return;
  const state = [...players.values()].flatMap(peer => peer.pose ? [peer.pose] : []);
  for (const bot of bots.values()) {
    const { id, slot, revision, car, tire, vehicle } = bot;
    if (race && observeLap(bot, vehicle.x, vehicle.z, now)) broadcastLobby();
    state.push({ id, slot, revision, car, tire, bot: true, ...vehicleState(vehicle) });
  }
  const sequence = ++snapshotSequence;
  if (diagnostics.enabled) diagnostics.counters.snapshots++;
  const snapshot = JSON.stringify({ type: 'state', sequence, rulesRevision, time: now, players: state });
  for (const peer of players.values()) {
    if (peer.lobbyPending) peer.lobbyPending = !send(peer.socket, lobbyState());
    if (peer.profilePending) sendLapProfile(peer);
    for (const [track, lap] of peer.pendingLaps) {
      if (!send(peer.socket, lap)) break;
      peer.pendingLaps.delete(track);
    }
    if (!peer.visible) continue;
    const connection = {
      poseAck: peer.poseAck,
      snapshotsSkipped: peer.snapshotsSkipped, inFlight: peer.pendingSnapshots.length,
      bufferedBytes: peer.socket.bufferedAmount,
    };
    const data = snapshot.slice(0, -1) + ',"connection":' + JSON.stringify(connection) + '}';
    if (peer.pendingSnapshots.length < snapshotWindow && send(peer.socket, data)) peer.pendingSnapshots.push(sequence);
    else peer.snapshotsSkipped++;
  }
}, 8);

const diagnosticsTimer = setInterval(() => {
  if (!diagnostics.enabled) return;
  diagnostics.sample(players.size, bots.size);
  const message = JSON.stringify({ type: 'server-sample', sample: diagnostics.samples.at(-1) });
  for (const peer of players.values()) {
    if (peer.diagnostics && peer.visible && peer.pendingSnapshots.length < snapshotWindow) send(peer.socket, message);
  }
}, 1000);
diagnosticsTimer.unref();
const heartbeat = setInterval(() => {
  for (const peer of players.values()) {
    if (performance.now() - peer.lastPong > 60000) {
      diagnostics.event('heartbeat-timeout', { player: peer.id });
      peer.socket.terminate();
    } else if (peer.socket.readyState === WebSocket.OPEN) {
      peer.socket.ping();
    }
  }
}, 15000);
heartbeat.unref();
server.on('close', () => {
  clearInterval(simulation);
  clearInterval(heartbeat);
  clearInterval(diagnosticsTimer);
  diagnostics.histogram.disable();
});

server.listen(port, host, () => console.log(`Apex Circuit listening on http://${host}:${server.address().port} · ${playerLimit} players`));
