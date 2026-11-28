import { cars, compounds, Vehicle } from './physics.js';
import { applyVehicleState, gridSpawn, protocolVersion, validVehicleState, vehicleState } from './network-state.js';
import { SnapshotTimeline } from './snapshot-timeline.js';
import { drawRemote, PoseSmoothing } from './network-smoothing.js';
import { ClientDiagnostics } from './client-diagnostics.js';

const poseWindow = 6;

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
  constructor(onStatus, autoReconnect = false, onLobby = () => {}, onLap = () => {}) {
    this.onStatus = onStatus;
    this.onLobby = onLobby;
    this.onLap = onLap;
    this.autoReconnect = autoReconnect;
    this.retries = 0;
    this.visible = !document.hidden;
    this.timeline = new SnapshotTimeline();
    this.diagnostics = null;
    this.probeId = 0;
    this.reportId = 0;
    this.peers = new Map();
    this.id = null;
    this.revision = 0;
    this.poseSequence = 0;
    this.poseAck = 0;
    this.lastSent = -Infinity;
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
    this.diagnostics?.event('connect-attempt', { retry: retrying });
    this.probe = null;
    this.closeMessage = '';
    this.connectedAt = 0;
    this.onStatus('connecting');
    this.timeout = setTimeout(() => {
      this.closeMessage = 'Сервер не ответил. Проверьте адрес и порт.';
      socket.close();
    }, 7000);

    socket.addEventListener('error', () => this.diagnostics?.event('websocket-error'));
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
          this.welcome = message;
          this.boot = message.diagnostics.boot;
          this.diagnostics?.join(message);
          if (this.diagnostics) this.send('diagnostics-enabled', { enabled: true });
          this.id = message.id;
          this.slot = message.slot;
          this.limit = message.limit;
          this.connectedAt = performance.now();
          this.send('presence', { visible: this.visible });
          this.lobby = message.lobby;
          this.lobbyArrival = performance.now();
          this.onStatus('online');
          this.onLobby(this.lobby);
        } else if (message.type === 'lobby' && this.connected) {
          this.lobby = message;
          this.lobbyArrival = performance.now();
          this.onLobby(message);
        } else if (message.type === 'lap' && this.connected) {
          this.onLap(message.track, message.bestMs ?? message.elapsedMs, message);
        } else if (message.type === 'personal-bests' && this.connected && message.laps) {
          for (const [track, elapsedMs] of Object.entries(message.laps)) this.onLap(track, elapsedMs);
        } else if (message.type === 'probe' && this.diagnostics && this.probe?.id === message.id) {
          const now = performance.now();
          this.diagnostics.rtt = Math.round(now - this.probe.sent);
          if (this.diagnostics.rtt >= 150) this.diagnostics?.event('slow-probe', {
            rttMs: this.diagnostics.rtt, serverMs: message.serverMs, serverAt: message.at,
          });
          this.probe = null;
        } else if (message.type === 'server-sample' && this.diagnostics && message.sample) {
          const rows = this.diagnostics.serverSamples;
          rows.push({ boot: this.diagnostics.boot, ...message.sample });
          if (rows.length > 600) rows.shift();
        } else if (message.type === 'diagnostics' && this.diagnostics && this.reportRequest?.id === message.id) {
          this.diagnostics.retain(message.report);
          this.reportRequest.finish(true);
        } else if (message.type === 'state' && this.connected) {
          if (!Number.isSafeInteger(message.sequence) || !Number.isFinite(message.time)) {
            throw new Error('Invalid snapshot timestamp');
          }
          this.send('ack', { sequence: message.sequence });
          const { poseAck } = message.connection ?? {};
          if (Number.isSafeInteger(poseAck) && poseAck <= this.poseSequence) this.poseAck = Math.max(this.poseAck, poseAck);
          if (this.visible && message.rulesRevision === this.lobby.rulesRevision) {
            const arrival = performance.now();
            this.diagnostics?.received(message, arrival);
            this.timeline.receive(message.time, arrival);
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
      this.diagnostics?.event('websocket-close', { code: event.code, clean: event.wasClean, transient, wasConnected });
      this.reportRequest?.finish(false);
      this.closeMessage ||= event.reason || (wasConnected ? 'Связь с сервером потеряна' : 'Не удалось подключиться');
      this.socket = null;
      this.id = null;
      this.lobby = null;
      this.peers.clear();
      this.timeline.reset();
      this.poseSequence = 0;
      this.poseAck = 0;
      this.lastSent = -Infinity;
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
    this.diagnostics?.event('visibility', { visible });
    if (this.diagnostics) this.diagnostics.snapshot = null;
    this.timeline.reset();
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
      if (state?.id === this.id) continue;
      if (!Number.isSafeInteger(state?.id) || !cars[state.car] || !compounds[state.tire] || !validVehicleState(state)) {
        throw new Error('Invalid vehicle state');
      }
      seen.add(state.id);
      const poseTime = state.bot ? time : state.poseTime;
      if (!Number.isFinite(poseTime) || poseTime > time) throw new Error('Invalid pose timestamp');
      const previous = this.peers.get(state.id);
      if (previous?.target.revision === state.revision) {
        if (poseTime > (previous.frames.at(-1)?.time ?? -Infinity)) record(previous.frames, poseTime, state);
        continue;
      }
      const spec = state.bot ? { ...cars[state.car], paint: [0x73b3e9, 0xcd8af0, 0x76ca8a][state.id % 3] } : cars[state.car];
      const vehicle = new Vehicle(spec, compounds[state.tire], gridSpawn(state.slot), 'auto', {
        front: state.front, rear: state.rear,
      });
      applyVehicleState(vehicle, state, 1);
      this.peers.set(state.id, { vehicle, target: state, bot: Boolean(state.bot), frames: [{ time: poseTime, state }], smoothing: new PoseSmoothing() });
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
    this.setup = setup;
    this.lastSent = -Infinity;
  }

  publish(vehicle, now) {
    if (!this.connected || !this.visible || this.socket.bufferedAmount > 16384 ||
        this.poseSequence - this.poseAck >= poseWindow || now - this.lastSent < 32) return;
    // Serialize the current car only after the send window opens. There is no backlog to replay.
    const sequence = this.poseSequence + 1;
    if (this.send('pose', { ...this.setup, rulesRevision: this.lobby.rulesRevision, sequence, state: vehicleState(vehicle) })) {
      this.poseSequence = sequence;
      this.lastSent = now;
    }
  }

  raceDeadline() {
    if (!Number.isFinite(this.lobby?.startsAt)) return null;
    const offset = this.timeline.offset ?? (this.lobbyArrival - this.lobby.serverTime);
    return this.lobby.startsAt + offset;
  }

  setDiagnostics(enabled) {
    this.reportRequest?.finish(false);
    this.diagnostics = enabled ? new ClientDiagnostics() : null;
    this.probe = null;
    this.lastProbe = -Infinity;
    if (this.connected) {
      if (this.diagnostics) this.diagnostics.join(this.welcome);
      this.send('diagnostics-enabled', { enabled });
    }
  }

  sampleDiagnostics(now, frameMs, context) {
    if (!this.diagnostics) return;
    if (this.connected && now - (this.lastProbe ?? -Infinity) >= 1000) {
      if (this.probe) this.diagnostics?.event('probe-timeout', { ageMs: Math.round(now - this.probe.sent) });
      const id = ++this.probeId;
      if (this.send('probe', { id })) this.probe = { id, sent: now };
      this.lastProbe = now;
    }
    this.diagnostics.frame(now, frameMs, {
      connected: this.connected, readyState: this.socket?.readyState ?? null, bufferedBytes: this.socket?.bufferedAmount ?? 0,
      poseSequence: this.poseSequence, poseAck: this.poseAck, posesInFlight: this.poseSequence - this.poseAck,
      interpolatorDelayMs: Math.round(this.timeline.delay), ...context,
    });
  }

  async exportDiagnostics() {
    const diagnostics = this.diagnostics;
    let included = false;
    if (this.connected && !this.reportRequest) {
      const id = ++this.reportId;
      included = await new Promise(resolve => {
        const timer = setTimeout(() => this.reportRequest?.finish(false), 2200);
        this.reportRequest = { id, finish: value => {
          clearTimeout(timer);
          this.reportRequest = null;
          resolve(value);
        } };
        if (!this.send('diagnostics', { id })) this.reportRequest.finish(false);
      });
    }
    return diagnostics === this.diagnostics && diagnostics ? { included, report: diagnostics.export() } : null;
  }

  interpolate(now) {
    const at = this.timeline.advance(now);
    if (at !== undefined) {
      for (const peer of this.peers.values()) drawRemote(peer, at, now);
    }
  }
}
