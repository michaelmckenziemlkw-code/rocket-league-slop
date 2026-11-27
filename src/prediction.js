import { course } from './course.js';
import { applyVehicleState } from './network-state.js';

const fields = ['vx', 'vz', 'yaw', 'steer', 'selectedGear', 'shiftTime', 'pitchRate', 'rollRate'];
export const commandBatch = 16;
export const maxPending = 240;

const bounded = (value, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : 0;
const rounded = value => Math.round(value * 1000) / 1000;

export function encodeCommand(input, transmission, stability, shift) {
  return [rounded(input.throttle), rounded(input.reverse), rounded(input.steer),
    Number(input.handbrake), Number(transmission === 'manual'), Number(stability), shift];
}

export function decodeCommand(value) {
  if (!Array.isArray(value) || value.length !== 7) return null;
  return {
    throttle: bounded(value[0], 0, 1), reverse: bounded(value[1], 0, 1), steer: bounded(value[2], -1, 1),
    handbrake: value[3] === 1, manual: value[4] === 1, stability: value[5] === 1,
    shift: value[6] === -1 || value[6] === 1 ? value[6] : 0,
  };
}

export function stepCommand(vehicle, command) {
  vehicle.transmission = command.manual ? 'manual' : 'auto';
  vehicle.stability = command.stability;
  if (!command.manual && vehicle.selectedGear < 1) {
    vehicle.selectedGear = 1;
    vehicle.gear = 1;
  }
  if (command.shift) vehicle.shift(command.shift);
  vehicle.step(command, course);
}

export function physicsState(vehicle) {
  return [...fields.map(key => vehicle[key]), ...vehicle.wheels.map(wheel => wheel.omega),
    Number(vehicle.transmission === 'manual'), Number(vehicle.stability)];
}

export function restoreState(vehicle, state) {
  applyVehicleState(vehicle, state, 1);
  fields.forEach((key, index) => { vehicle[key] = state.physics[index]; });
  vehicle.wheels.forEach((wheel, index) => { wheel.omega = state.physics[fields.length + index]; });
  vehicle.transmission = state.physics[12] === 1 ? 'manual' : 'auto';
  vehicle.stability = state.physics[13] === 1;
}

export class LocalPrediction {
  constructor() {
    this.reset();
  }

  reset() {
    this.sequence = 0;
    this.acknowledged = 0;
    this.history = [];
    this.sent = 0;
    this.correction = { x: 0, z: 0, heading: 0 };
  }

  suspend() {
    this.history.length = 0;
    this.sent = this.sequence;
    this.correction = { x: 0, z: 0, heading: 0 };
  }

  step(vehicle, input, transmission, stability, shift) {
    const wire = encodeCommand(input, transmission, stability, shift);
    const command = decodeCommand(wire);
    this.history.push({ sequence: ++this.sequence, wire, command });
    if (this.history.length > maxPending) this.history.shift();
    stepCommand(vehicle, command);
  }

  flush(send) {
    const batch = this.history.filter(entry => entry.sequence > this.sent).slice(0, commandBatch);
    if (!batch.length || !send(batch[0].sequence, batch.map(entry => entry.wire))) return;
    this.sent = batch.at(-1).sequence;
  }

  reconcile(vehicle, state, spawned) {
    if (state.inputAck < this.acknowledged) return;
    this.acknowledged = state.inputAck;
    this.history = this.history.filter(entry => entry.sequence > state.inputAck);
    const old = { x: vehicle.x, z: vehicle.z, heading: vehicle.heading };
    restoreState(vehicle, state);
    for (const entry of this.history) stepCommand(vehicle, entry.command);
    const dx = old.x - vehicle.x;
    const dz = old.z - vehicle.z;
    const turn = old.heading - vehicle.heading;
    const heading = Math.atan2(Math.sin(turn), Math.cos(turn));
    const x = this.correction.x + dx;
    const z = this.correction.z + dz;
    if (spawned || Math.hypot(x, z) > 2.5 || Math.abs(this.correction.heading + heading) > .6) {
      this.correction = { x: 0, z: 0, heading: 0 };
    } else {
      this.correction = { x, z, heading: this.correction.heading + heading };
    }
  }

  renderPose(vehicle, dt) {
    const decay = Math.exp(-dt * 10);
    for (const key of ['x', 'z', 'heading']) this.correction[key] *= decay;
    return Object.assign(Object.create(vehicle), {
      x: vehicle.x + this.correction.x,
      z: vehicle.z + this.correction.z,
      heading: vehicle.heading + this.correction.heading,
    });
  }
}
