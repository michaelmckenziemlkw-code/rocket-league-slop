import { randomBytes, randomInt } from 'node:crypto';
import { Game } from './game.js';
import {
  PROTOCOL,
  CODELETTERS,
  MAX_PLAYERS,
  SIGNS,
  isLive,
  isEnd,
  dailySeed,
  normalizeName,
  validWake,
} from '../shared/design.js';
import { STEP, DASH } from '../shared/motion.js';
import { describe, frame } from '../shared/wire.js';

export const ROOM_LIMIT = 16,
  CLIENT_LIMIT = 56;
export const RESERVE_MS = 75000;
const roomCode = () => Array.from({ length: 5 }, () => CODELETTERS[randomInt(CODELETTERS.length)]).join('');
export const token = () => randomBytes(24).toString('base64url');
function validInput(u) {
  return (
    u.length === 5 &&
    Number.isSafeInteger(u[1]) &&
    u[1] > 0 &&
    u[1] < 2 ** 31 &&
    Number.isFinite(u[2]) &&
    Math.abs(u[2]) <= 1 &&
    Number.isFinite(u[3]) &&
    Math.abs(u[3]) <= 1 &&
    Number.isInteger(u[4]) &&
    u[4] >= 0 &&
    u[4] < 8
  );
}
function availableName(g, name, p) {
  const taken = (str) => g.players.some((q) => q !== p && q.name.toLowerCase() === str.toLowerCase());
  if (!taken(name)) return name;
  const stem = Array.from(name).slice(0, 14).join('').trimEnd();
  let i = 2;
  while (taken(stem + ' ' + i)) i++;
  return stem + ' ' + i;
}
function availablePaint(g, paint, p) {
  const first = Number.isInteger(paint) && paint >= 0 && paint < 6 ? paint : 0;
  for (let i = 0; i < 6; i++)
    if (!g.players.some((q) => q !== p && q.paint === (first + i) % 6)) return (first + i) % 6;
  return first;
}
export class Buckets {
  constructor(size, perSecond) {
    this.size = size;
    this.a = size;
    this.speed = perSecond / 1000;
    this.last = performance.now();
  }
  take(now = performance.now()) {
    this.a = Math.min(this.size, this.a + Math.max(0, now - this.last) * this.speed);
    this.last = now;
    if (this.a < 1) return false;
    this.a--;
    return true;
  }
}
export class Rooms {
  rooms = new Map();
  clients = new Set();
  constructor({ revision = 'local', source = 'local' } = {}) {
    this.revision = revision;
    this.source = source;
  }
  attach(wire, now = performance.now(), join) {
    if (this.clients.size >= CLIENT_LIMIT) {
      // A relay rejoin immediately replaces the old link in the same request.
      const room = this.rooms.get(join?.code);
      const replacing =
        this.clients.size === CLIENT_LIMIT &&
        typeof join?.resume === 'string' &&
        room?.g.players.some((p) => p.resume === join.resume && room.links.has(p.id));
      if (!replacing) {
        wire.close();
        return null;
      }
    }
    const client = {
      wire,
      connected: now,
      last: now,
      input: now,
      spam: new Buckets(105, 65),
      buttons: new Buckets(20, 5),
      bad: 0,
      room: null,
      p: null,
    };
    this.clients.add(client);
    return client;
  }
  reject(c, why) {
    c.wire.send(JSON.stringify({ t: 'error', why }));
    this.detach(c, true);
    c.wire.close();
  }
  invalid(c) {
    if (++c.bad >= 6) this.reject(c, 'invalid');
  }
  join(c, msg, now) {
    if (msg.v !== PROTOCOL) {
      this.reject(c, 'version');
      return;
    }
    const code = msg.code;
    if (typeof code !== 'string' || code.length > 5 || typeof msg.name !== 'string' || msg.name.length > 64)
      return this.reject(c, 'invalid');
    let room = this.rooms.get(code);
    if (!code) {
      if (this.rooms.size >= ROOM_LIMIT) return this.reject(c, 'capacity');
      let fresh;
      do {
        fresh = roomCode();
      } while (this.rooms.has(fresh));
      room = { g: new Game(), code: fresh, links: new Map(), last: now, activity: now, acc: 0, sent: -1e4 };
      this.rooms.set(fresh, room);
    }
    if (!room) return this.reject(c, 'missing');
    const { g } = room;
    let p = typeof msg.resume === 'string' && msg.resume && g.players.find((q) => q.resume === msg.resume);
    if (!p) {
      if (msg.resume) return this.reject(c, 'expired');
      if (g.players.length >= MAX_PLAYERS) return this.reject(c, 'full');
      const name = normalizeName(msg.name) || 'Пилот';
      p = g.add(availableName(g, name), availablePaint(g, msg.paint));
      if (validWake(msg.wake)) p.wake = msg.wake;
      p.resume = token();
    } else {
      const old = room.links.get(p.id);
      if (old) {
        room.links.delete(p.id);
        this.clients.delete(old);
        old.wire.send(JSON.stringify({ t: 'error', why: 'replaced' }));
        old.wire.close();
      }
      p.ack = p.applied = 0;
      p.u = { x: 0, y: 0, a: 0 };
      g.returnPlayer(p);
    }
    c.room = room;
    c.p = p;
    room.links.set(p.id, c);
    room.activity = now;
    c.wire.send(
      JSON.stringify({
        t: 'hello',
        id: p.id,
        code: room.code,
        resume: p.resume,
        v: PROTOCOL,
        revision: this.revision,
        source: this.source,
      }),
    );
    this.send(room, now, true);
  }
  accept(c, msg, now = performance.now()) {
    if (!this.clients.has(c)) return;
    if (!c.spam.take(now)) return this.reject(c, 'rate');
    if (!msg || typeof msg !== 'object') return this.invalid(c);
    c.last = now;
    if (!c.room) {
      if (msg.t !== 'join') return this.reject(c, 'invalid');
      return this.join(c, msg, now);
    }
    const { p, room } = c,
      { g } = room;
    if (Array.isArray(msg)) {
      if (!validInput(msg)) return this.invalid(c);
      if (msg[0] !== g.rev || p.ack >= msg[1] || !isLive(g.phase) || g.paused) return;
      const [, seq, x, y, a] = msg;
      p.ack = seq;
      c.input = now;
      if (x || y || a) room.activity = now;
      // Preserve a tap and the dash direction when a burst arrives within one step.
      if (a & DASH) p.u.aim = { x, y, a };
      if (!p.u.x && !p.u.y && (x || y)) p.u.tap = { x, y, a };
      p.u.x = x;
      p.u.y = y;
      p.u.a |= a;
      return;
    }
    if (!c.buttons.take(now)) return this.invalid(c);
    if (msg.t === 'ping' && Number.isFinite(msg.sent)) {
      c.wire.send(JSON.stringify({ t: 'pong', sent: msg.sent, now: Math.round(now) }));
      return;
    }
    if (msg.t === 'leave') {
      this.detach(c, true, now);
      c.wire.close();
      return;
    }
    if (msg.t === 'sync') {
      c.wire.send(JSON.stringify(describe(g, room.code)));
      return;
    }
    if (msg.r !== g.rev) return;
    room.activity = now;
    const setup = g.phase === 'lobby' || isEnd(g.phase);
    if (msg.t === 'sign' && isLive(g.phase) && !g.paused) {
      if (!Number.isInteger(msg.n) || msg.n < 0 || msg.n >= SIGNS.length) return this.invalid(c);
      if (g.time - p.signAt < 2.2 || g.online.length < 2) return;
      p.signAt = g.time;
      g.emit('sign', p, msg.n, p.paint);
    } else if (msg.t === 'pin' && isLive(g.phase) && !g.paused) {
      if (
        !Number.isInteger(msg.x) ||
        !Number.isInteger(msg.y) ||
        msg.x < 0 ||
        msg.x > g.map.width ||
        msg.y < 0 ||
        msg.y > g.map.height
      )
        return this.invalid(c);
      if (g.time - p.pinAt < 1.38) return;
      p.pinAt = g.time;
      g.emit('pin', { x: msg.x, y: msg.y, id: p.id }, p.paint);
    } else if (msg.t === 'profile' && setup) {
      // A late response to a paint change cannot undo a recent rename.
      if (typeof msg.name === 'string' && msg.name.length <= 64)
        p.name = availableName(g, normalizeName(msg.name) || p.name, p);
      if (msg.paint !== undefined) p.paint = availablePaint(g, msg.paint, p);
      if (validWake(msg.wake)) p.wake = msg.wake;
      g.dirty = true;
    } else if (msg.t === 'pick') g.select(p, msg.pick, msg.vote);
    else if (p.id === g.host) {
      if (msg.t === 'options' && setup && [0, 1, 2].includes(msg.skill) && typeof msg.daily === 'boolean') {
        g.daily = msg.daily;
        g.skill = g.daily ? 1 : msg.skill;
        g.dirty = true;
      } else if (msg.t === 'start' && setup) {
        g.start(g.daily ? dailySeed() : randomInt(0x100000000), g.skill, g.daily);
      } else if (msg.t === 'continue' && g.phase === 'win' && !g.daily) {
        g.start(randomInt(0x100000000), g.skill, false, true);
      } else if (msg.t === 'lobby' && isEnd(g.phase)) g.lobby();
      else if (
        msg.t === 'pause' &&
        (isLive(g.phase) || g.phase === 'camp') &&
        g.online.length === 1 &&
        typeof msg.value === 'boolean'
      ) {
        g.paused = msg.value;
        p.u = { x: 0, y: 0, a: 0 };
        g.dirty = true;
      }
    }
    if (g.dirty) this.send(room, now, true);
  }
  detach(c, leave = false, now = performance.now()) {
    if (!this.clients.delete(c)) return;
    const { room, p } = c;
    if (!room || room.links.get(p.id) !== c) return;
    room.links.delete(p.id);
    if (leave) room.g.remove(p);
    else {
      p.lost = now;
      room.g.disconnect(p, true);
    }
    if (!room.g.players.length) this.rooms.delete(room.code);
    else this.send(room, now, true);
  }
  send(room, now, force = false) {
    const { g, links } = room;
    let meta;
    if (g.dirty || force) {
      meta = JSON.stringify(describe(g, room.code));
      g.dirty = false;
    }
    const active = isLive(g.phase) || g.phase === 'camp';
    const wait = g.paused
      ? now - room.sent < 990
      : g.phase === 'camp'
        ? now - room.sent < 198
        : g.k - room.sentTick < 3;
    if (!meta && (!active || wait)) return;
    // The positions belong to the last completed physics step, not the timer wake-up.
    const packet = active ? JSON.stringify(frame(g, room.last - room.acc * 1000)) : null;
    for (const c of links.values()) {
      if (meta) c.wire.send(meta);
      if (packet) c.wire.send(packet, true);
    }
    g.events.length = 0;
    room.sent = now;
    room.sentTick = g.k;
  }
  tick(now = performance.now()) {
    for (const c of this.clients) {
      if (now - c.last > (c.room ? 18000 : 6500)) {
        this.detach(c, false, now);
        c.wire.close();
      } else if (c.p && now - c.input > 360 && (c.p.u.x || c.p.u.y || c.p.u.tap)) {
        c.p.u.x = c.p.u.y = 0;
        c.p.u.tap = null;
      }
    }
    for (const room of this.rooms.values()) {
      const { g } = room;
      for (const p of g.players) if (!p.online && now - p.lost >= RESERVE_MS) g.remove(p);
      if (!g.players.length) {
        this.rooms.delete(room.code);
        continue;
      }
      if (now - room.activity > 1200000) {
        for (const c of room.links.values()) this.reject(c, 'idle');
        this.rooms.delete(room.code);
        continue;
      }
      const dt = Math.max(0, Math.min(0.2, (now - room.last) / 1000));
      room.last = now;
      if (!room.links.size) continue;
      if (isLive(g.phase) || g.phase === 'camp') {
        room.acc += dt;
        while (room.acc >= STEP) {
          room.acc -= STEP;
          g.step();
        }
      }
      this.send(room, now);
    }
  }
  close() {
    for (const c of this.clients) c.wire.close();
    this.clients.clear();
    this.rooms.clear();
  }
}
