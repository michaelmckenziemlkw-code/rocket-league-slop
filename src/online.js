import { cars, compounds, Vehicle } from './physics.js';
import { applyVehicleState, gridSpawn, protocolVersion, sampleVehicleState } from './network-state.js';
import { SnapshotTimeline, trimSnapshots } from './snapshot-timeline.js';

function websocketUrl(address) {
  const entered = address.trim();
  const target = new URL(entered && !entered.includes('://')
    ? `${location.protocol === 'https:' ? 'https:' : 'http:'}//${entered}`
    : entered || location.origin);
  if (target.protocol === 'https:') target.protocol = 'wss:';
  if (target.protocol === 'http:') target.protocol = 'ws:';
  if (!['ws:', 'wss:'].includes(target.protocol) || target.username || target.password ||
      (location.protocol === 'https:' && target.protocol === 'ws:')) {
    throw new Error('Укажите HTTP(S)- или WS(S)-адрес сервера. Для страницы HTTPS нужен WSS.');
  }
  if (target.pathname === '/' || !target.pathname) target.pathname = '/ws';
  target.hash = '';
  target.search = '';
  return target;
}

function record(frames, time, state) {
  frames.push({ time, state });
  if (frames.length > 24) frames.shift();
}

function drawSnapshot(vehicle, frames, at) {
  if (!frames.length) return;
  trimSnapshots(frames, at);
  const [first, next] = frames;
  if (!next) {
    applyVehicleState(vehicle, first.state, 1);
    return;
  }
  const mix = Math.max(0, Math.min(1, (at - first.time) / (next.time - first.time)));
  sampleVehicleState(vehicle, first.state, next.state, mix);
}

export class OnlineSession {
  constructor(onStatus, autoReconnect = false) {
    this.onStatus = onStatus;
    this.autoReconnect = autoReconnect;
    this.retries = 0;
    this.visible = !document.hidden;
    this.timeline = new SnapshotTimeline();
    this.selfFrames = [];
    this.peers = new Map();
    this.id = null;
    this.revision = 0;
  }

  get connected() {
    return this.id !== null;
  }

  connect(address, retrying = false) {
    if (this.socket) return;
    clearTimeout(this.retryTimer);
    if (!retrying) this.retries = 0;
    let socket;
    try {
      socket = new WebSocket(websocketUrl(address));
    } catch (error) {
      this.onStatus('offline', error.message);
      return;
    }
    this.socket = socket;
    this.closeMessage = '';
    this.connectedAt = 0;
    this.onStatus('connecting');
    this.timeout = setTimeout(() => {
      this.closeMessage = 'Сервер не ответил. Проверьте адрес и порт.';
      socket.close();
    }, 7000);

    socket.addEventListener('message', event => {
      if (socket !== this.socket) return;
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'error') {
          this.closeMessage = String(message.message);
          socket.close();
        } else if (message.type === 'welcome' && !this.connected) {
          if (message.protocol !== protocolVersion) {
            this.closeMessage = 'Версии клиента и сервера различаются.';
            socket.close();
            return;
          }
          clearTimeout(this.timeout);
          this.id = message.id;
          this.slot = message.slot;
          this.limit = message.limit;
          this.connectedAt = performance.now();
          this.send('presence', { visible: this.visible });
          this.onStatus('online');
          this.keepalive = setInterval(() => {
            if (this.lastInput) this.controls(performance.now(), this.lastInput.active, this.lastInput);
          }, 160);
        } else if (message.type === 'state' && this.connected) {
          if (!Number.isSafeInteger(message.sequence) || !Number.isFinite(message.time)) {
            throw new Error('Invalid snapshot timestamp');
          }
          this.send('ack', { sequence: message.sequence });
          if (this.visible) {
            this.timeline.receive(message.time, performance.now());
            this.receive(message.players, message.time);
          }
        }
      } catch {
        this.closeMessage = 'Сервер прислал неверные данные.';
        socket.close();
      }
    });
    socket.addEventListener('close', event => {
      if (socket !== this.socket) return;
      clearTimeout(this.timeout);
      clearInterval(this.keepalive);
      const wasConnected = this.connected;
      const transient = !this.closeMessage && [1006, 1011, 1012, 1013].includes(event.code);
      if (wasConnected && performance.now() - this.connectedAt > 30000) this.retries = 0;
      this.closeMessage ||= event.reason || (wasConnected ? 'Связь с сервером потеряна' : 'Не удалось подключиться');
      this.socket = null;
      this.id = null;
      this.self = null;
      this.peers.clear();
      this.selfFrames.length = 0;
      this.timeline.reset();
      if (this.autoReconnect && transient && (wasConnected || retrying || event.code === 1012) && this.retries < 3) {
        const delay = 1000 * (2 ** this.retries++);
        this.retryTimer = setTimeout(() => this.connect(address, true), delay);
        this.onStatus('offline', this.closeMessage + ' · переподключение…');
      } else this.onStatus('offline', this.closeMessage);
    });
  }

  disconnect() {
    clearTimeout(this.retryTimer);
    this.closeMessage = 'Одиночный режим';
    this.socket?.close();
  }

  setVisibility(visible) {
    if (this.visible === visible) return;
    this.visible = visible;
    this.timeline.reset();
    this.selfFrames.length = 0;
    for (const peer of this.peers.values()) peer.frames.length = 0;
    this.lastInput = null;
    this.lastSent = -Infinity;
    if (this.connected) this.send('presence', { visible });
  }

  receive(players, time) {
    if (!Array.isArray(players) || players.length > this.limit) throw new Error('Invalid player list');
    const seen = new Set();
    for (const state of players) {
      if (!Number.isSafeInteger(state.id) || !cars[state.car] || !compounds[state.tire] ||
          state.motion?.length !== 10 || !state.motion.every(Number.isFinite) ||
          state.wheels?.length !== 4 || !state.wheels.every(wheel => wheel?.length === 5 && wheel.every(Number.isFinite))) {
        throw new Error('Invalid vehicle state');
      }
      if (state.id === this.id) {
        if (state.revision === this.revision) {
          this.self = state;
          record(this.selfFrames, time, state);
        }
        continue;
      }
      seen.add(state.id);
      const previous = this.peers.get(state.id);
      if (previous?.target.revision === state.revision) {
        record(previous.frames, time, state);
        continue;
      }
      const vehicle = new Vehicle(cars[state.car], compounds[state.tire], gridSpawn(state.slot), 'auto', {
        front: state.front, rear: state.rear,
      });
      applyVehicleState(vehicle, state, 1);
      this.peers.set(state.id, { vehicle, target: state, frames: [{ time, state }] });
    }
    for (const id of this.peers.keys()) {
      if (!seen.has(id)) this.peers.delete(id);
    }
  }

  send(type, data) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, revision: this.revision, ...data }));
    }
  }

  reset(setup) {
    this.revision++;
    this.self = null;
    this.selfFrames.length = 0;
    this.waitingForSpawn = true;
    this.lastInput = null;
    this.lastSent = -Infinity;
    this.send('setup', setup);
  }

  controls(now, active, input) {
    if (!this.visible || this.socket?.bufferedAmount > 16384) return;
    const value = { active, ...input };
    const changed = Object.keys(value).some(key => value[key] !== this.lastInput?.[key]);
    const since = now - this.lastSent;
    if (active === this.lastInput?.active && since < (changed ? 32 : 160)) return;
    this.lastSent = now;
    this.lastInput = value;
    this.send('input', value);
  }

  interpolate(vehicle, now) {
    const at = this.timeline.advance(now);
    if (at === undefined) return false;
    const spawned = Boolean(this.self && this.waitingForSpawn);
    if (this.selfFrames.length) {
      drawSnapshot(vehicle, this.selfFrames, spawned ? this.selfFrames[0].time : at);
      this.waitingForSpawn = false;
    }
    for (const peer of this.peers.values()) drawSnapshot(peer.vehicle, peer.frames, at);
    return spawned;
  }
}
