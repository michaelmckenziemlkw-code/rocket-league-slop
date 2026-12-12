import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, access } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { ServerDiagnostics } from './src/server-diagnostics.js';
import { WebSocket, WebSocketServer } from 'ws';
import { Room } from './src/room.js';
import { defaultTrack, selectTrack, trackId } from './src/course.js';
import { drivingMode } from './src/arcade.js';

import { TrackRecords } from './src/track-records.js';

import { BrowserUpdates } from './src/browser-updates.js';
import { playerLimit, protocolVersion } from './src/network-state.js';

const webRoot = fileURLToPath(new URL('./dist/', import.meta.url));
await access(resolve(webRoot, 'index.html')).catch(() => {
  console.error('Client build is missing. Run npm run build before npm start.');
  process.exit(1);
});
const types = {
  '.jpg': 'image/jpeg',
  '.hdr': 'application/octet-stream',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};
const commitPattern = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const build = process.env.APEX_BUILD ?? null;
const deployedAt = Number.isFinite(Date.parse(process.env.APEX_DEPLOYED_AT))
  ? process.env.APEX_DEPLOYED_AT
  : null;
const historyPath = process.env.APEX_DEPLOY_HISTORY;
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';
const updates = new BrowserUpdates({
  repo: process.env.APEX_BROWSER_UPDATE_REPO,
  file: process.env.APEX_BROWSER_UPDATE_STATE,
  host,
  port,
  build,
  channel: 'apex-next',
});
const records = new TrackRecords(
  process.env.APEX_RACE_RECORDS_PATH ?? fileURLToPath(new URL('./.apex-race-records.json', import.meta.url)),
);
await records.load();
selectTrack(defaultTrack);

async function deploymentHistory() {
  const history = historyPath ? await readFile(historyPath, 'utf8').catch(() => '') : '';
  return history
    .trim()
    .split('\n')
    .slice(-12)
    .reverse()
    .flatMap((line) => {
      const [deployedAt, build] = line.split('\t');
      return commitPattern.test(build) && Number.isFinite(Date.parse(deployedAt))
        ? [{ build, deployedAt }]
        : [];
    });
}

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === '/api/genesis') {
      if (!updates.acceptsGenesis(request)) return response.writeHead(403).end();
      const state = await updates.companionUpdate(request.method === 'POST');
      response.writeHead(200, {
        'Access-Control-Allow-Origin': request.headers.origin,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        Vary: 'Origin',
      });
      response.end(JSON.stringify(state));
      return;
    }
    if (pathname === '/api/update' && (request.method === 'GET' || request.method === 'POST')) {
      if (request.method === 'POST' && !validUpdateRequest(request)) {
        response.writeHead(403).end();
        return;
      }
      const update =
        request.method === 'POST'
          ? await updates.start(request.headers['x-apex-channel'], request.headers['x-apex-code'])
          : await updates.status();
      if (!update) return response.writeHead(403).end();
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(update));
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    if (pathname === '/api/version') {
      const data = JSON.stringify({
        channel: updates.channel,
        build,
        deployedAt,
        history: await deploymentHistory(),
        genesis: await updates.genesisStatus(),
      });
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : data);
      return;
    }
    if (pathname === '/api/session') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(
        JSON.stringify({
          protocol: protocolVersion,
          players: players.size,
          bots: room.bots,
          track: trackId,
          mode: drivingMode,
          limit: playerLimit,
          build,
          deployedAt,
        }),
      );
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
      const clientBuild = commitPattern.test(build)
        ? `<meta name="apex-client-build" content="${build}">`
        : '';
      const updateMeta = updates.enabled ? '<meta name="apex-browser-updates" content="enabled">' : '';
      body = Buffer.from(
        source
          .toString()
          .replace(
            '</head>',
            `<meta name="apex-online" content="same-origin">${clientBuild}${updateMeta}</head>`,
          ),
      );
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
  return (
    (origin === `http://${headers.host}` || origin === `https://${headers.host}`) &&
    (!headers['sec-fetch-site'] || headers['sec-fetch-site'] === 'same-origin') &&
    !headers['transfer-encoding'] &&
    !Number(headers['content-length'])
  );
}

const players = new Map();
const disconnected = new Map();
function releaseDriver(token) {
  const pending = disconnected.get(token);
  if (!pending) return;
  clearTimeout(pending.timer);
  disconnected.delete(token);
  return pending.driver;
}
const room = new Room((driver, result) => {
  records.record(trackId, driver.name, result.lapMs, driver.profile);
});
const diagnostics = new ServerDiagnostics();
const sockets = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 1024 });
const now = () => performance.now();
function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65536)
    ws.send(typeof data === 'string' ? data : JSON.stringify(data));
}
function lobby() {
  const state = room.lobby(now());
  for (const [ws, d] of players)
    send(ws, {
      ...state,
      id: d.id,
      best: records.forProfile(d.profile)[trackId],
      record: records.entries[trackId],
    });
}

server.on('upgrade', (req, socket, head) => {
  if (
    req.url !== '/ws' ||
    players.size >= playerLimit ||
    (req.headers.origin &&
      !['http://' + req.headers.host, 'https://' + req.headers.host].includes(req.headers.origin))
  )
    return socket.destroy();
  sockets.handleUpgrade(req, socket, head, (ws) => {
    let d = room.add();
    const ticket = randomUUID();
    players.set(ws, d);
    ws.on('error', () => ws.terminate());
    ws.alive = true;
    ws.on('pong', () => (ws.alive = true));
    send(ws, { type: 'hello', ticket, protocol: protocolVersion, id: d.id, build, boot: diagnostics.boot });
    lobby();
    let budget = 120,
      last = now(),
      joined = false;
    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      const at = now();
      budget = Math.min(120, budget + (at - last) * 0.065);
      last = at;
      if (budget < 1 || !msg) return;
      budget--;
      if (msg.type === 'ping' && Number.isFinite(msg.sent)) {
        d.logs = msg.logs === true;
        send(ws, {
          type: 'pong',
          sent: msg.sent,
          time: at,
          stats: d.logs ? diagnostics.samples.at(-1) : undefined,
        });
        return;
      }
      if (msg.type !== 'pose') budget -= 12;
      if (msg.type === 'join' && !joined) {
        joined = true;
        const old = disconnected.get(msg.resume);
        if (old && old.rev === room.revision) {
          const replacement = releaseDriver(msg.resume);
          // Keep the new grid slot and the old lap timer. No authoritative
          // position is ever applied to this client during a reconnect.
          replacement.slot = d.slot;
          room.remove(d.id);
          d = replacement;
          room.drivers.set(d.id, d);
          players.set(ws, d);
        }
      }
      if (room.command(d, msg, at)) lobby();
    });
    ws.on('close', () => {
      players.delete(ws);
      room.drivers.delete(d.id);
      if (room.race?.racers.has(d.id)) {
        const expire = () => {
          if (releaseDriver(ticket)) room.race?.remove(d.id);
        };
        disconnected.set(ticket, {
          driver: d,
          rev: room.revision,
          timer: setTimeout(expire, 25000).unref(),
          expire,
        });
        if (disconnected.size > playerLimit) disconnected.values().next().value.expire();
      }
      lobby();
    });
  });
});
let previous = now(),
  sequence = 0;
setInterval(() => {
  const at = now(),
    gap = at - previous;
  previous = at;
  if (!players.size) return;
  if (room.tick(Math.min(0.12, gap / 1000), at)) lobby();
  const data = JSON.stringify({ ...room.frame(at), seq: ++sequence });
  for (const ws of players.keys()) if (ws.bufferedAmount < 4096) send(ws, data);
  if (diagnostics.enabled) {
    const c = diagnostics.counters;
    c.maxTickGapMs = Math.max(c.maxTickGapMs, gap);
    c.snapshots++;
    c.ticks++;
    c.skippedSimulationMs += Math.max(0, gap - 120);
  }
}, 1000 / 30);
setInterval(() => {
  diagnostics.setEnabled([...players.values()].some((d) => d.logs));
  if (diagnostics.enabled) diagnostics.sample(players.size, room.bots);
}, 1000);
setInterval(() => {
  for (const ws of players.keys()) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
}, 15000);
server.listen(port, host, () => console.log('Apex Next', host, port));
