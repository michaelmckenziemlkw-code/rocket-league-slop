import { Room } from './room.js';
import { pose, protocolVersion, Timeline, unpack } from './network-state.js';
export class Session {
  online = !!document.querySelector('meta[name=apex-online]');
  client = document.querySelector('meta[name=apex-client-build]')?.content;
  state = 'Подключение';
  logs = [];
  frames = new Map();
  delay = 90;
  skew = 0;
  sent = -1e6;
  pingAt = 0;
  constructor(profile, onLobby) {
    this.profile = profile;
    this.onLobby = onLobby;
  }
  connect() {
    if (!this.online) {
      this.state = 'Локально';
      this.room = new Room();
      this.local = this.room.add();
      this.id = this.local.id;
      this.identify();
      return;
    }
    const socket = (this.ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws',
    ));
    socket.onmessage = ({ data }) => {
      const msg = JSON.parse(data),
        now = performance.now();
      this.last = now;
      if (msg.type === 'welcome') {
        this.stale = true;
        this.state = 'Обнови вкладку';
        socket.close();
        return;
      }
      if (msg.type === 'hello') {
        if (msg.protocol !== protocolVersion || (this.client && msg.build !== this.client)) {
          this.state = 'Обнови вкладку';
          this.stale = true;
          socket.close();
          return;
        }
        this.boot = msg.boot;
        this.id = msg.id;
        this.state = 'В сети';
        this.frames.clear();
        this.identify();
        this.ticket = msg.ticket;
        this.ping();
      }
      if (msg.type === 'lobby' && !this.stale) this.lobby(msg, now);
      if (msg.type === 'frame' && msg.rev === this.data?.rev) {
        if (this.arrival) {
          const gap = now - this.arrival;
          this.delay +=
            (Math.min(190, 72 + Math.abs(gap - 33) * 2.5) - this.delay) * (gap > 60 ? 0.35 : 0.04);
          this.maxGap = Math.max(this.maxGap || 0, gap);
          this.gaps = (this.gaps || 0) + Math.max(0, msg.seq - this.seq - 1);
        }
        this.seq = msg.seq;
        this.arrival = now;
        for (const [id, p, stamp] of msg.poses) {
          if (id === this.id) continue;
          if (!this.frames.has(id)) this.frames.set(id, new Timeline());
          this.frames.get(id).push(stamp, p);
        }
      }
      if (msg.type === 'pong') {
        this.rtt = Math.round(now - msg.sent);
        this.skew += (msg.time + this.rtt * 0.5 - now - this.skew) * 0.25;
        this.log({
          rtt: this.rtt,
          maxGap: this.maxGap,
          skipped: this.gaps,
          server: msg.stats,
          maxFrame: this.frameMax,
        });
        this.maxGap = this.gaps = this.frameMax = 0;
      }
    };
    socket.onclose = () => {
      this.frames.clear();
      this.arrival = null;
      if (this.stale) return;
      this.state = 'Повторное подключение';
      this.log({ event: 'disconnect' });
      setTimeout(() => this.connect(), 1700);
    };
  }
  log(row) {
    if (!this.profile.diagnostics) return;
    this.logs.push({ at: Date.now(), ...row });
    if (this.logs.length > 600) this.logs.shift();
  }
  lobby(msg, now) {
    if (msg.id) this.id = msg.id;
    if (!this.data || this.lastBoot !== this.boot) this.skew = msg.time - now;
    const changed =
      !this.data || this.data.rev !== msg.rev || this.data.track !== msg.track || this.data.mode !== msg.mode;
    if (changed) this.frames.clear();
    this.lastBoot = this.boot;
    for (const key of this.frames.keys()) if (!msg.drivers.some((d) => d.id === key)) this.frames.delete(key);
    this.data = msg;
    this.onLobby(msg, changed);
  }
  identify() {
    this.send({
      type: 'join',
      resume: this.ticket,
      paint: this.profile.paint,
      name: this.profile.nickname,
      car: this.profile.index,
      profile: this.profile.lapProfile,
    });
  }
  ping() {
    this.pingAt = performance.now();
    this.send({ type: 'ping', sent: this.pingAt, logs: this.profile.diagnostics });
  }
  send(msg) {
    if (this.room) {
      const time = performance.now();
      if (this.room.command(this.local, msg, time)) this.lobby(this.room.lobby(time), time);
      return true;
    }
    if (this.ws?.readyState !== 1 || this.ws.bufferedAmount > 8192) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }
  tick(v, dt, now) {
    const others = new Map();
    this.frameMax = Math.max(this.frameMax || 0, dt * 1000);
    if (this.room?.tick(dt, now)) this.lobby(this.room.lobby(now), now);
    if (this.online && now - this.pingAt >= 1000 && this.ws?.readyState === 1) {
      if (now - this.last > 8000) this.ws.close();
      else this.ping();
    }
    if (!this.data) return others;
    if (now - this.sent >= 31) {
      this.sent = now;
      this.send({ type: 'pose', p: pose(v), rev: this.data.rev });
    }
    for (const d of this.data.drivers) {
      if (d.id === this.id) continue;
      const p =
        this.room?.drivers.get(d.id)?.p ?? this.frames.get(d.id)?.sample(now + this.skew - this.delay, dt);
      if (p) others.set(d.id, { ...unpack(p, d.car), paint: d.paint, name: d.name, bot: d.bot });
    }
    return others;
  }
}
