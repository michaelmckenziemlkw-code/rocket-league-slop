import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { statSync, createReadStream, existsSync, statfsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { availableParallelism, totalmem, freemem } from 'node:os';
import { Rooms, CLIENT_LIMIT, Buckets, token } from './rooms.js';
import { VERSION, PROTOCOL } from '../shared/design.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};
const MiB = 1024 ** 2;
const RELAY_WINDOW = 5;
function facts(root) {
  const d = statfsSync(root);
  return {
    cpus: availableParallelism(),
    ramMiB: Math.round(totalmem() / MiB),
    freeMiB: Math.round(freemem() / MiB),
    diskFreeMiB: Math.round((d.bavail * d.bsize) / MiB),
    node: process.versions.node,
  };
}
function validOrigin(req) {
  const h = req.headers.host,
    origin = req.headers.origin;
  return !!h && (origin === 'http://' + h || origin === 'https://' + h);
}
function rejectUpgrade(socket, status) {
  socket.end('HTTP/1.1 ' + status + ' Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
}
function serveFile(req, res, site, path, stamp) {
  if (path === '/') path = '/index.html';
  const type = TYPES[extname(path)];
  if (!type || !/^\/[A-Za-z0-9_][A-Za-z0-9_.\/-]*$/.test(path) || path.includes('..') || path.includes('/.'))
    return false;
  const file = site + path;
  const info = statSync(file, { throwIfNoEntry: false });
  if (!info?.isFile()) return false;
  // Only serve a precompressed variant when the client explicitly accepts it.
  const compressed =
    (req.headers['accept-encoding'] || '').split(',').some((item) => {
      const m = /^\s*gzip\s*(?:;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)\s*)?$/i.exec(item);
      return m && (m[1] === undefined || Number(m[1]) > 0);
    }) && existsSync(file + '.gz');
  const actual = compressed ? file + '.gz' : file;
  const size = compressed ? statSync(actual).size : info.size;
  const tag = '"' + stamp + (compressed ? '-gz-' : '-') + size + '-' + Math.round(info.mtimeMs) + '"';
  res.setHeader('content-type', type);
  res.setHeader('etag', tag);
  res.setHeader('vary', 'Accept-Encoding');
  res.setHeader('cache-control', 'no-cache');
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304);
    res.end();
    return true;
  }
  if (compressed) res.setHeader('content-encoding', 'gzip');
  res.setHeader('content-length', size);
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  const stream = createReadStream(actual);
  res.once('close', () => stream.destroy());
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  return true;
}
function json(res, obj, status = 200) {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.writeHead(status);
  res.end(JSON.stringify(obj));
}
function body(req, max) {
  return new Promise((ok, fail) => {
    const chunks = [];
    let count = 0;
    req.on('data', (v) => {
      count += v.length;
      if (count <= max) chunks.push(v);
      else fail();
    });
    req.on('end', () => {
      try {
        ok(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        fail();
      }
    });
    req.on('aborted', fail);
    req.on('error', fail);
  });
}
function restHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' ws: wss:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
}
export function application({ site, source = 'local', revision = 'local', probe = false }) {
  site = resolve(site);
  const rooms = new Rooms({ source, revision });
  const sockets = new WebSocketServer({
    noServer: true,
    clientTracking: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  const relay = new Map(),
    origins = new Map();
  const startup = facts(site);
  let ready = !probe,
    selfTest = null,
    draining = false;
  function rate(socket, join) {
    const ip = socket.remoteAddress;
    let row = origins.get(ip);
    if (!row) {
      if (origins.size >= 1024) return false;
      origins.set(ip, (row = { opens: new Buckets(30, 4), posts: new Buckets(220, 146) }));
    }
    row.time = performance.now();
    return join ? row.opens.take() : row.posts.take();
  }
  function health() {
    return {
      service: 'surprise',
      version: VERSION,
      protocol: PROTOCOL,
      revision,
      source,
      ready,
      players: [...rooms.rooms.values()].reduce((s, r) => s + r.links.size, 0),
      rooms: rooms.rooms.size,
      transports: rooms.clients.size,
      boot: startup,
      selfTest,
    };
  }
  // An HTTP fallback for browsers whose public network blocks WebSocket.
  // A short-lived transport key stays in the POST body, out of request URLs.
  async function handleRelay(req, res) {
    if (!ready || draining || !validOrigin(req) || req.headers['content-type'] !== 'application/json')
      return json(res, {}, 403);
    if (!rate(req.socket, false)) return json(res, {}, 429);
    if (
      !Number.isInteger(Number(req.headers['content-length'])) ||
      Number(req.headers['content-length']) > 4096
    )
      return json(res, {}, 413);
    let b;
    try {
      b = await body(req, 4096);
    } catch {
      return json(res, {}, 400);
    }
    if (!b || !Array.isArray(b.q) || b.q.length > 24 || draining) return json(res, {}, 400);
    let row;
    if (b.open === true) {
      if (b.q[0]?.t !== 'join' || !rate(req.socket, true)) return json(res, {}, 429);
      row = {
        key: token(),
        queue: [],
        latest: null,
        credit: new Buckets(44, 34),
        inbox: new Map(),
        seen: 0,
        page: 0,
      };
      const wire = {
        send(data, isFrame) {
          if (!isFrame) {
            if (row.queue.length < 32) row.queue.push(JSON.parse(data));
            else {
              relay.delete(row.key);
              rooms.detach(row.c);
            }
          } else {
            const f = JSON.parse(data);
            if (row.latest?.e?.length && f.r === row.latest.r) f.e = row.latest.e.concat(f.e || []).slice(-64);
            row.latest = f;
          }
        },
        close() {
          relay.delete(row.key);
        },
      };
      relay.set(row.key, row);
      row.c = rooms.attach(wire, performance.now(), b.q[0]);
      if (!row.c) return json(res, {}, 429);
    } else row = relay.get(b.id);
    if (!row || !row.c) return json(res, {}, 410);
    if (!row.credit.take()) return json(res, {}, 429);
    row.c.last = performance.now();
    // Distinct HTTP connections may reorder both requests and replies.
    // Bound the inbox by the same five-request window as the client.
    if (b.open === true || b.i === undefined) {
      for (const msg of b.q) rooms.accept(row.c, msg);
    } else {
      const i = b.i;
      if (!Number.isSafeInteger(i) || i <= row.seen || i > row.seen + RELAY_WINDOW || row.inbox.has(i))
        return json(res, {}, 400);
      row.inbox.set(i, b.q);
      while (row.inbox.has(row.seen + 1)) {
        const n = ++row.seen;
        for (const msg of row.inbox.get(n)) rooms.accept(row.c, msg);
        row.inbox.delete(n);
      }
    }
    const packets = row.queue.splice(0);
    if (row.latest) {
      packets.push(row.latest);
      row.latest = null;
    }
    json(res, { id: row.key, packets, page: row.page++, seen: row.seen });
  }
  const server = createServer(
    { maxHeaderSize: 8192, requestTimeout: 10000, headersTimeout: 8000, keepAliveTimeout: 5000 },
    (req, res) => {
      restHeaders(res);
      const path = req.url.split('?', 1)[0];
      if (path === '/relay' && req.method === 'POST') {
        handleRelay(req, res).catch(() => res.destroy());
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, {}, 405);
      if (path === '/health') return json(res, health(), ready && !draining ? 200 : 503);
      if (!ready || draining) return json(res, {}, 503);
      try {
        if (serveFile(req, res, site, path, source)) return;
      } catch {
        res.destroy();
        return;
      }
      json(res, {}, 404);
    },
  );
  // Reserve a complete HTTP/1.1 request window per client, plus static files and health checks.
  server.maxConnections = CLIENT_LIMIT * RELAY_WINDOW + 32;
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {});
    if (
      !validOrigin(req) ||
      req.url !== '/ws' ||
      draining ||
      (!ready && req.socket.remoteAddress !== req.socket.localAddress)
    )
      return rejectUpgrade(socket, 403);
    if (rooms.clients.size >= CLIENT_LIMIT || !rate(socket, true)) return rejectUpgrade(socket, 429);
    sockets.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => {});
      const wire = {
        send(data, disposable) {
          if (ws.readyState !== 1) return;
          if (ws.bufferedAmount > 256 * 1024) return ws.terminate();
          if (!disposable || ws.bufferedAmount < 48 * 1024) ws.send(data);
        },
        close() {
          ws.close(1000);
          setTimeout(() => {
            if (ws.readyState !== 3) ws.terminate();
          }, 450).unref();
        },
      };
      const c = rooms.attach(wire);
      if (!c) return;
      ws.on('message', (data, binary) => {
        if (binary) return rooms.invalid(c);
        let msg;
        try {
          msg = JSON.parse(data.toString('utf8'));
        } catch {
          return rooms.invalid(c);
        }
        rooms.accept(c, msg);
      });
      ws.on('close', () => rooms.detach(c));
    });
  });
  const timer = setInterval(() => {
    if (rooms.clients.size || rooms.rooms.size) rooms.tick();
  }, 1000 / 120);
  timer.unref();
  const gc = setInterval(() => {
    const now = performance.now();
    for (const [ip, c] of origins) if (now - c.time > 60000) origins.delete(ip);
  }, 30000);
  gc.unref();
  function close() {
    draining = true;
    clearInterval(timer);
    clearInterval(gc);
    rooms.close();
    relay.clear();
    for (const w of sockets.clients) w.terminate();
    sockets.close();
    return new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
  return {
    server,
    rooms,
    health,
    close,
    listen(host = '127.0.0.1', port = 0) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          resolve(server.address().port);
        });
      });
    },
    markReady(results) {
      selfTest = results;
      ready = true;
    },
    drain() {
      if (!ready || draining || rooms.rooms.size || rooms.clients.size || sockets.clients.size) return false;
      draining = true;
      return close();
    },
  };
}
