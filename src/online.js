import { cars, compounds, Vehicle } from './physics.js';
import { applyVehicleState, gridSpawn, protocolVersion } from './network-state.js';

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

export class OnlineSession {
  constructor(onStatus) {
    this.onStatus = onStatus;
    this.peers = new Map();
    this.id = null;
    this.revision = 0;
  }

  get connected() {
    return this.id !== null;
  }

  connect(address) {
    if (this.socket) return;
    let socket;
    try {
      socket = new WebSocket(websocketUrl(address));
    } catch (error) {
      this.onStatus('offline', error.message);
      return;
    }
    this.socket = socket;
    this.closeMessage = '';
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
          this.onStatus('online');
        } else if (message.type === 'state' && this.connected) {
          this.receive(message.players);
        }
      } catch {
        this.closeMessage = 'Сервер прислал неверные данные.';
        socket.close();
      }
    });
    socket.addEventListener('close', () => {
      if (socket !== this.socket) return;
      clearTimeout(this.timeout);
      this.closeMessage ||= this.connected ? 'Связь с сервером потеряна' : 'Не удалось подключиться';
      this.socket = null;
      this.id = null;
      this.self = null;
      this.peers.clear();
      this.onStatus('offline', this.closeMessage);
    });
  }

  disconnect() {
    this.closeMessage = 'Одиночный режим';
    this.socket?.close();
  }

  receive(players) {
    if (!Array.isArray(players) || players.length > this.limit) throw new Error('Invalid player list');
    const seen = new Set();
    for (const state of players) {
      if (!Number.isSafeInteger(state.id) || !cars[state.car] || !compounds[state.tire] ||
          state.motion?.length !== 10 || !state.motion.every(Number.isFinite) ||
          state.wheels?.length !== 4 || !state.wheels.every(wheel => wheel?.length === 5 && wheel.every(Number.isFinite))) {
        throw new Error('Invalid vehicle state');
      }
      if (state.id === this.id) {
        if (state.revision === this.revision) this.self = state;
        continue;
      }
      seen.add(state.id);
      const previous = this.peers.get(state.id);
      if (previous?.target.revision === state.revision) {
        previous.target = state;
        continue;
      }
      const vehicle = new Vehicle(cars[state.car], compounds[state.tire], gridSpawn(state.slot), 'auto', {
        front: state.front, rear: state.rear,
      });
      applyVehicleState(vehicle, state, 1);
      this.peers.set(state.id, { vehicle, target: state });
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
    this.waitingForSpawn = true;
    this.lastSent = -Infinity;
    this.send('setup', setup);
  }

  controls(now, active, input) {
    if (now - this.lastSent < 32 && active === this.lastActive) return;
    this.lastSent = now;
    this.lastActive = active;
    this.send('input', { active, ...input });
  }

  interpolate(vehicle, dt) {
    const alpha = 1 - Math.exp(-dt * 24);
    const spawned = Boolean(this.self && this.waitingForSpawn);
    if (this.self) {
      applyVehicleState(vehicle, this.self, spawned ? 1 : alpha);
      this.waitingForSpawn = false;
    }
    for (const peer of this.peers.values()) applyVehicleState(peer.vehicle, peer.target, alpha);
    return spawned;
  }
}
