import { cars, compounds, Vehicle } from './physics.js';
import { applyVehicleState, gridSpawn, motionFields, protocolVersion } from './network-state.js';
import { SnapshotTimeline } from './snapshot-timeline.js';
import { LocalPrediction, physicsStateLength } from './prediction.js';
import { drawRemote, PoseSmoothing } from './network-smoothing.js';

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

export class OnlineSession {
  constructor(onStatus, autoReconnect = false, onLobby = () => {}) {
    this.onStatus = onStatus;
    this.onLobby = onLobby;
    this.autoReconnect = autoReconnect;
    this.retries = 0;
    this.visible = !document.hidden;
    this.timeline = new SnapshotTimeline();
    this.prediction = new LocalPrediction();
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
          this.lobby = message.lobby;
          this.onStatus('online');
          this.onLobby(this.lobby);
        } else if (message.type === 'lobby' && this.connected) {
          this.lobby = message;
          this.onLobby(message);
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
      const wasConnected = this.connected;
      const transient = !this.closeMessage && [1006, 1011, 1012, 1013].includes(event.code);
      if (wasConnected && performance.now() - this.connectedAt > 30000) this.retries = 0;
      this.closeMessage ||= event.reason || (wasConnected ? 'Связь с сервером потеряна' : 'Не удалось подключиться');
      this.socket = null;
      this.id = null;
      this.lobby = null;
      this.self = null;
      this.peers.clear();
      this.prediction.reset();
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
    this.prediction.suspend();
    for (const peer of this.peers.values()) {
      peer.frames.length = 0;
      peer.forecastFrom = undefined;
      peer.smoothing.clear();
    }
    this.lastSent = -Infinity;
    if (this.connected) this.send('presence', { visible });
  }

  receive(players, time) {
    if (!Array.isArray(players) || players.length > this.limit) throw new Error('Invalid player list');
    const seen = new Set();
    for (const state of players) {
      if (!Number.isSafeInteger(state.id) || !cars[state.car] || !compounds[state.tire] ||
          state.motion?.length !== motionFields.length || !state.motion.every(Number.isFinite) ||
          state.wheels?.length !== 4 || !state.wheels.every(wheel => wheel?.length === 5 && wheel.every(Number.isFinite))) {
        throw new Error('Invalid vehicle state');
      }
      if (state.id === this.id) {
        if (state.revision === this.revision) {
          if (!Number.isSafeInteger(state.inputAck) || state.inputAck < 0 ||
              !Array.isArray(state.physics) || state.physics.length !== physicsStateLength || !state.physics.every(Number.isFinite)) {
            throw new Error('Invalid prediction state');
          }
          this.self = state;
        }
        continue;
      }
      seen.add(state.id);
      const previous = this.peers.get(state.id);
      if (previous?.target.revision === state.revision) {
        record(previous.frames, time, state);
        continue;
      }
      const spec = state.bot ? { ...cars[state.car], paint: [0x73b3e9, 0xcd8af0, 0x76ca8a][state.id % 3] } : cars[state.car];
      const vehicle = new Vehicle(spec, compounds[state.tire], gridSpawn(state.slot), 'auto', {
        front: state.front, rear: state.rear,
      });
      applyVehicleState(vehicle, state, 1);
      this.peers.set(state.id, { vehicle, target: state, bot: Boolean(state.bot), frames: [{ time, state }], smoothing: new PoseSmoothing() });
    }
    for (const id of this.peers.keys()) {
      if (!seen.has(id)) this.peers.delete(id);
    }
  }

  send(type, data) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, revision: this.revision, ...data }));
      return true;
    }
    return false;
  }

  reset(setup) {
    this.revision++;
    this.self = null;
    this.appliedSelf = null;
    this.prediction.reset();
    this.pendingShift = 0;
    this.waitingForSpawn = true;
    this.lastSent = -Infinity;
    this.send('setup', setup);
  }

  shift(direction) {
    this.pendingShift = direction;
  }

  predict(vehicle, input, transmission, stability) {
    this.prediction.step(vehicle, input, transmission, stability, this.pendingShift || 0);
    this.pendingShift = 0;
  }

  flush(now) {
    if (!this.visible || this.socket?.bufferedAmount > 16384 || now - this.lastSent < 32) return;
    this.lastSent = now;
    this.prediction.flush((first, steps) => this.send('input', { first, steps }));
  }

  interpolate(vehicle, now) {
    const at = this.timeline.advance(now);
    if (at !== undefined) {
      for (const peer of this.peers.values()) drawRemote(peer, at, now);
    }
    if (!this.self || this.self === this.appliedSelf) return false;
    const spawned = this.waitingForSpawn;
    this.prediction.reconcile(vehicle, this.self, spawned, now);
    this.appliedSelf = this.self;
    this.waitingForSpawn = false;
    return spawned;
  }
}
