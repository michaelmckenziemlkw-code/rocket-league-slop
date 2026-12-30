import { PROTOCOL, isLive } from '../shared/design.js';
import { Stream } from './sync.js';

const now = () => performance.now();
export const failureText = {
  missing: 'Комната не найдена. Проверь код или попроси у друга новую ссылку.',
  full: 'В комнате все четыре места заняты.',
  capacity: 'Все комнаты заняты. Попробуйте чуть позже.',
  rate: 'Слишком много запросов. Зайдите ещё раз.',
  replaced: 'Вход продолжен в другой вкладке.',
  version: 'На сервере новая версия. Обновите страницу.',
  invalid: 'Не удалось прочитать данные подключения.',
  idle: 'Комната закрылась после 20 минут бездействия.',
  offline: 'Нет связи с сервером. Проверьте подключение и повторите вход.',
};
export class Session {
  constructor(on) {
    this.on = on;
    this.live = false;
    this.pass = 0;
    this.ready = false;
    this.send = this.send.bind(this);
    this.stream = new Stream();
    addEventListener('online', () => {
      if (this.live && !this.ready) this.dial();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.ready && this.meta) this.stream.suspend(this.meta, this.send);
      if (!document.hidden && this.live) {
        if (!this.ready || (now() - this.rx > 5000 && this.ws?.readyState !== 1)) this.dial();
        else {
          this.rx = Math.max(this.rx, now() - 4600);
          this.send({ t: 'sync' });
          this.ping();
        }
      }
    });
  }
  start(profile, code = '', resume = '') {
    this.stop();
    this.intent = { t: 'join', v: PROTOCOL, code, resume, ...profile };
    this.stream = new Stream();
    this.live = true;
    this.retry = 0;
    this.wsFailures = 0;
    this.began = now();
    this.dial();
  }
  dial() {
    if (!this.live) return;
    this.teardown();
    this.ready = false;
    this.rx = now();
    this.on.status(this.id ? 'again' : 'opening');
    const serial = this.pass;
    if (this.wsFailures >= 2) this.openHTTP(serial);
    else this.openSocket(serial);
    if (serial !== this.pass) return;
    this.beat = setInterval(() => {
      if (serial !== this.pass) return;
      const age = now() - this.rx;
      if (!document.hidden && age > (this.ready ? 6200 : 5300)) return this.lost(serial);
      if (this.ready) {
        this.ping();
        if (this.meta && isLive(this.meta.phase) && !this.meta.paused && now() - this.stream.arrival > 1900)
          this.on.status('delay');
      }
    }, 1200);
  }
  openSocket(serial) {
    this.transport = 'WS';
    let ws;
    try {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    } catch {
      return this.lost(serial);
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.pass === serial) this.send(this.intent);
    };
    ws.onmessage = (e) => {
      if (serial !== this.pass) return;
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return this.lost(serial);
      }
      this.message(m);
    };
    ws.onclose = () => this.lost(serial);
    ws.onerror = () => {};
  }
  openHTTP(serial) {
    this.transport = 'HTTP';
    const pipe = { queue: [this.intent], id: '', signal: new AbortController() };
    this.pipe = pipe;
    // Poll in a bounded window. Aim for four outstanding requests at high
    // latency so a direction change can usually go through immediately.
    let issued = -1,
      accepted = -1,
      page = 0,
      next = 0,
      soonest = 0;
    const pending = new Map();
    const plan = (urgent = false) => {
      if (serial !== this.pass) return;
      const active = this.meta && isLive(this.meta.phase) && !this.meta.paused;
      if (urgent) next = Math.min(next, soonest);
      clearTimeout(this.nextPoll);
      if (issued - accepted >= (pipe.ordered && active ? 5 : 1)) return;
      if (urgent && document.hidden) cycle();
      else this.nextPoll = setTimeout(cycle, Math.max(1, next - now()));
    };
    pipe.wake = () => plan(true);
    const cycle = async () => {
      if (serial !== this.pass) return;
      const start = now(),
        q = pipe.queue.splice(0, 20);
      for (const msg of q) if (msg.t === 'ping') msg.sent = Math.round(start);
      const i = ++issued;
      const obj = pipe.id ? { id: pipe.id, i, q } : { open: true, q };
      const active = this.meta && isLive(this.meta.phase) && !this.meta.paused;
      next = start + (active && !document.hidden ? Math.max(50, this.stream.rtt * 0.25) : 210);
      soonest = start + 35;
      plan();
      try {
        const data = await fetch('/relay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(obj),
          signal: pipe.signal.signal,
        });
        if (!data.ok) throw Error('HTTP ' + data.status);
        const b = await data.json();
        if (serial !== this.pass) return;
        pipe.id = b.id;
        pipe.ordered = Number.isSafeInteger(b.page);
        pending.set(b.page ?? i, b);
        while (pending.has(page)) {
          const batch = pending.get(page);
          pending.delete(page);
          accepted = batch.seen ?? page;
          page++;
          for (const m of batch.packets) if (serial === this.pass) this.message(m);
          if (serial !== this.pass) return;
          this.rx = now();
        }
        plan();
      } catch {
        this.lost(serial);
      }
    };
    cycle();
  }
  message(m) {
    if (!this.live) return;
    this.rx = now();
    if (m.t === 'hello') {
      this.ready = true;
      this.retry = 0;
      this.id = m.id;
      this.intent.code = m.code;
      this.intent.resume = m.resume;
      this.on.ticket(m);
      this.needsReset = true;
      this.ping();
    } else if (m.t === 'state') {
      if (m.v !== PROTOCOL) {
        this.fail('version');
        return;
      }
      const old = this.meta;
      const changed = this.needsReset || old?.rev !== m.rev;
      if (changed) this.stream.reset(m, this.id);
      this.needsReset = false;
      this.meta = m;
      this.on.status('ok');
      this.on.state(m, old, changed);
    } else if (m.t === 'f' && this.meta && m.r === this.meta.rev) {
      this.on.status('ok');
      this.stream.push(m, this.meta, this.rx);
      if (m.e?.length && this.stream.latest?.players && this.stream.latest.stamp === m.m)
        this.on.effects(m.e, this.stream.latest);
    } else if (m.t === 'pong') {
      this.stream.clock(this.rx - m.sent, m.now, this.rx);
      this.on.ping(this.stream.rtt, this.transport);
    } else if (m.t === 'error') {
      if (m.why === 'expired' && this.intent.resume) {
        this.intent.resume = '';
        this.dial();
        return;
      }
      this.fail(m.why);
    }
  }
  ping() {
    this.send({ t: 'ping', sent: Math.round(now()) });
  }
  fail(why) {
    this.stop(false);
    this.on.error(why);
  }
  lost(serial) {
    if (!this.live || serial !== this.pass) return;
    if (!this.ready && this.transport === 'WS') this.wsFailures++;
    this.ready = false;
    this.teardown();
    if (!this.id && now() - this.began > 14000) {
      this.fail('offline');
      return;
    }
    this.on.status('again');
    const delay = Math.min(4400, 390 * Math.pow(1.69, this.retry++));
    this.timer = setTimeout(() => this.dial(), delay);
  }
  send(msg) {
    if (!this.live) return false;
    if (this.pipe) {
      if (this.pipe.queue.length >= 23) return false;
      this.pipe.queue.push(msg);
      if (Array.isArray(msg)) {
        const old = this.pipe.last;
        if (msg[4] || !old || Math.hypot(msg[2] - old[2], msg[3] - old[3]) > 0.45 || document.hidden)
          this.pipe.wake();
        this.pipe.last = msg;
      } else if (document.hidden && msg.t === 'pause') this.pipe.wake();
      return true;
    }
    if (this.ws?.readyState !== 1 || this.ws.bufferedAmount > 32000) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }
  command(t, data = {}) {
    return this.ready && this.send({ t, r: this.meta?.rev, ...data });
  }
  sample(u, dt, t) {
    return this.meta && this.stream.sample(this.meta, u, dt, t, this.send);
  }
  teardown() {
    this.pass++;
    clearTimeout(this.timer);
    clearInterval(this.beat);
    clearTimeout(this.nextPoll);
    if (this.pipe) this.pipe.signal.abort();
    this.pipe = null;
    if (this.ws?.readyState < 2) this.ws.close();
    this.ws = null;
  }
  stop(leave = true) {
    if (this.live && leave) {
      if (this.pipe?.id) {
        fetch('/relay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: this.pipe.id, q: [{ t: 'leave' }] }),
          keepalive: true,
        }).catch(() => {});
      } else this.send({ t: 'leave' });
    }
    this.live = false;
    this.ready = false;
    this.id = null;
    this.meta = null;
    this.teardown();
  }
}
