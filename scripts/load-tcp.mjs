// Local Linux benchmark. Example: node scripts/load-tcp.mjs 56 12 28 3
// Arguments: total players, timed seconds, HTTP players, keep-alive sockets per HTTP player.
// One POST per 50ms per player on rotating sockets. Five lanes model the worst
// connection pool size, not actual WAN timing. Server CPU excludes the client process.
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { Agent, request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocket } from 'ws';
import { application } from '../server/application.js';
import { CLIENT_LIMIT } from '../server/rooms.js';
import { MAX_PLAYERS, PROTOCOL } from '../shared/design.js';

const host = '127.0.0.1';
const now = () => performance.now();
const round = (n) => Math.round(n * 100) / 100;
function stats(a) {
  a.sort((x, y) => x - y);
  const at = (p) => round(a[Math.floor(p * (a.length - 1))] || 0);
  return { min: at(0), p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

async function serve() {
  const app = application({ site: import.meta.dirname });
  const tick = app.rooms.tick.bind(app.rooms),
    gaps = [],
    costs = [];
  let started,
    prev,
    cpu,
    marks,
    tcp = 0,
    peak = 0,
    drops = 0;
  app.server.on('connection', (s) => {
    peak = Math.max(peak, ++tcp);
    s.once('close', () => tcp--);
  });
  app.server.on('drop', () => drops++);
  app.rooms.tick = () => {
    const t = now();
    tick(t);
    if (!started) return;
    if (prev) gaps.push(t - prev);
    prev = t;
    costs.push(now() - t);
  };
  const counts = () => ({ rooms: app.rooms.rooms.size, clients: app.rooms.clients.size, tcp });
  process.once('disconnect', () => app.close());
  process.on('message', (cmd) => {
    const games = [...app.rooms.rooms.values()].map((r) => r.g);
    if (cmd === 'arm') {
      games.forEach((g, i) => {
        g.start(41 + 163 * i, 2);
        g.load(3, 3);
      });
    } else if (cmd === 'begin') {
      marks = games.map((g) => g.k);
      cpu = process.cpuUsage();
      started = now();
    } else if (cmd === 'end') {
      const ms = now() - started,
        used = process.cpuUsage(cpu);
      started = 0;
      process.send({
        ...counts(),
        seconds: round(ms / 1000),
        cpuPctOneCore: round((used.user + used.system) / (ms * 10)),
        peakRssMiB: round(process.resourceUsage().maxRSS / 1024),
        peakTcp: peak,
        drops,
        physicsHz: stats(games.map((g, i) => (1000 * (g.k - marks[i])) / ms)),
        timerGapMs: stats(gaps),
        tickWorkMs: stats(costs),
      });
      return;
    }
    process.send(counts());
  });
  process.send(await app.listen(host, 0));
}

async function run(total = 3, seconds = 10, httpCount = 0, lanes = 1) {
  if (
    ![total, seconds, httpCount, lanes].every(Number.isInteger) ||
    total < 1 ||
    total > CLIENT_LIMIT ||
    seconds < 1 ||
    seconds > 45 ||
    httpCount < 0 ||
    httpCount > total ||
    lanes < 1 ||
    lanes > 5
  )
    throw Error('Expected players 1..56, seconds 1..45, HTTP players 0..players, lanes 1..5');
  const child = fork(import.meta.filename, ['--child']);
  const recv = async () => (await once(child, 'message', { signal: AbortSignal.timeout(10000) }))[0];
  const ask = (cmd) => {
    const result = recv();
    child.send(cmd);
    return result;
  };
  const peers = [],
    errors = {},
    gaps = [],
    wsGap = [],
    httpGap = [];
  let measured = false,
    running = false,
    accepting = false,
    bytes = 0,
    polls = 0;
  const fail = (e) => {
    const key = e.code || e.message;
    errors[key] = (errors[key] || 0) + 1;
  };
  try {
    const port = await recv(),
      origin = 'http://' + host + ':' + port;
    async function enter(i, code = '') {
      // Each virtual household shares a Linux loopback address, including its rate limits.
      const localAddress = '127.0.0.' + (2 + Math.floor(i / MAX_PLAYERS));
      const http = Math.floor(((i + 1) * httpCount) / total) > Math.floor((i * httpCount) / total);
      const p = { seq: 0, ack: 0, frames: 0, http, i, queue: [] };
      peers.push(p);
      const join = { t: 'join', v: PROTOCOL, code, name: 'QA' + i, paint: i % 6 };
      function message(m) {
        if (m.t === 'error') fail(Error(m.why));
        if (m.t === 'hello') {
          p.code = m.code;
          p.id = m.id;
        }
        if (m.t !== 'f' || !m.p) return;
        p.rev = m.r;
        const me = m.p.find((q) => q[0] === p.id);
        if (!me) return;
        if (me[17] < p.ack) fail(Error('ACK decreased'));
        p.ack = me[17];
        if (!measured) return;
        p.frames++;
        const t = now();
        if (p.last) {
          gaps.push(t - p.last);
          (p.http ? httpGap : wsGap).push(t - p.last);
        }
        p.last = t;
      }
      if (!p.http) {
        const ws = (p.ws = new WebSocket('ws://' + host + ':' + port + '/ws', {
          origin,
          localAddress,
          handshakeTimeout: 3000,
        }));
        ws.on('error', fail);
        ws.on('message', (buf) => {
          if (measured) bytes += buf.length;
          message(JSON.parse(buf));
        });
        await once(ws, 'open');
        ws.send(JSON.stringify(join));
        await once(ws, 'message', { signal: AbortSignal.timeout(4000) });
      } else {
        const agents = (p.agents = Array.from(
          { length: lanes },
          () => new Agent({ keepAlive: true, maxSockets: 1 }),
        ));
        let seq = 0,
          turn = 0,
          id;
        p.post = async (q, leave = false) => {
          const body = JSON.stringify(id ? { id, i: seq, q } : { open: true, q });
          const agent = agents[leave ? 0 : turn++ % lanes];
          const response = await new Promise((ok, reject) => {
            const req = request(
              {
                host,
                port,
                path: '/relay',
                method: 'POST',
                agent,
                localAddress,
                headers: {
                  origin,
                  'Content-Type': 'application/json',
                  'Content-Length': Buffer.byteLength(body),
                },
              },
              ok,
            );
            req.setTimeout(3000, () => req.destroy(Error('timeout')));
            req.on('error', reject);
            req.end(body);
          });
          let data = '';
          for await (const chunk of response) data += chunk;
          if (response.statusCode !== 200) throw Error('HTTP ' + response.statusCode);
          if (measured) {
            bytes += Buffer.byteLength(data);
            polls++;
          }
          const b = JSON.parse(data);
          id = b.id;
          seq++;
          for (const m of b.packets) message(m);
        };
        await p.post([join]);
      }
      if (!p.code) throw Error('Join failed');
      return p;
    }
    await Promise.all(
      Array.from({ length: Math.ceil(total / MAX_PLAYERS) }, async (_, i) => {
        const first = i * MAX_PLAYERS,
          captain = await enter(first);
        for (let j = 1; j < MAX_PLAYERS && first + j < total; j++) await enter(first + j, captain.code);
      }),
    );
    const joined = await ask('arm');
    if (joined.clients !== total) throw Error('Missing clients');
    running = accepting = true;
    for (const p of peers) {
      p.input = setInterval(
        () => {
          if (!accepting || !p.rev) return;
          const a = p.i + now() * 0.0016;
          const u = [p.rev, ++p.seq, round(Math.cos(a)), round(Math.sin(a)), p.seq % 47 === 0 ? 3 : 0];
          if (p.http) p.queue.push(u);
          else if (p.ws.readyState === 1) p.ws.send(JSON.stringify(u));
        },
        [25, 33, 50][p.i % 3],
      );
      if (p.http)
        p.loop = (async () => {
          await sleep((p.i * 13) % 50);
          while (running) {
            const t = now();
            try {
              await p.post(p.queue.splice(0, 20));
            } catch (e) {
              p.failed = true;
              fail(e);
            }
            await sleep(Math.max(1, 50 - (now() - t)));
          }
        })();
    }
    await sleep(1200);
    await ask('begin');
    measured = true;
    await sleep(seconds * 1000);
    measured = accepting = false;
    const server = await ask('end');
    await sleep(250);
    running = false;
    await Promise.all(peers.map((p) => p.loop));
    const unacked = peers.filter((p) => !p.seq || p.ack !== p.seq).length;
    await Promise.all(
      peers.map(async (p) => {
        clearInterval(p.input);
        if (p.http) await p.post([{ t: 'leave' }], true).catch(fail);
        else if (p.ws.readyState === 1) p.ws.send(JSON.stringify({ t: 'leave' }));
        p.agents?.forEach((a) => a.destroy());
      }),
    );
    await sleep(300);
    const cleanup = await ask('cleanup');
    const rate = (http) => stats(peers.filter((p) => p.http === http).map((p) => p.frames / server.seconds));
    const traffic = {
      wsHz: rate(false),
      httpHz: rate(true),
      frameGapMs: stats(gaps),
      wsGapMs: stats(wsGap),
      httpGapMs: stats(httpGap),
      httpPeersWithErrors: peers.filter((p) => p.failed).length,
      payloadKiBpsEach: round(bytes / server.seconds / total / 1024),
      postsPerSec: round(polls / server.seconds),
      unacked,
    };
    console.log(JSON.stringify({ total, httpCount, lanes, server, traffic, errors, cleanup }, null, 2));
    if (
      unacked ||
      server.drops ||
      Object.keys(errors).length ||
      Object.values(cleanup).some(Boolean) ||
      server.clients !== total ||
      server.physicsHz.min < 58 ||
      peers.some((p) => !p.frames)
    )
      process.exitCode = 1;
  } finally {
    running = accepting = false;
    for (const p of peers) {
      clearInterval(p.input);
      p.ws?.terminate();
      p.agents?.forEach((a) => a.destroy());
    }
    if (child.connected) child.disconnect();
  }
}
if (process.send && process.argv[2] === '--child') await serve();
else await run(...process.argv.slice(2).map(Number));
