import { course } from './course.js';
import { applyVehicleState } from './network-state.js';
import { PoseSmoothing, poseOf } from './network-smoothing.js';
import { maxQueuedInputs } from './input-queue.js';

const fields = ['vx', 'vz', 'yaw', 'steer', 'selectedGear', 'shiftTime', 'pitchRate', 'rollRate',
  'airVy', 'airTime', 'airJumps', 'jumpLatch', 'flipTimer', 'flipPitch', 'flipRoll',
  'jumpHoldTime', 'jumpReleased', 'airRollRate', 'airPitchRate', 'airYawRate'];
export const physicsStateLength = fields.length + 6;
export const commandBatch = 16;
export const maxPending = 240;

const bounded = (value, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : 0;
const rounded = value => Math.round(value * 1000) / 1000;

export function encodeCommand(input, transmission, stability, shift) {
  return [rounded(input.throttle), rounded(input.reverse), rounded(input.steer),
    Number(input.handbrake), Number(transmission === 'manual'), Number(stability), shift,
    Number(Boolean(input.jump)), Number(Boolean(input.boost)), rounded(input.pitch ?? 0),
    rounded(input.roll ?? 0), Number(Boolean(input.freeRoll))];
}

export function decodeCommand(value) {
  if (!Array.isArray(value) || value.length !== 12) return null;
  return {
    throttle: bounded(value[0], 0, 1), reverse: bounded(value[1], 0, 1), steer: bounded(value[2], -1, 1),
    handbrake: value[3] === 1, manual: value[4] === 1, stability: value[5] === 1,
    shift: value[6] === -1 || value[6] === 1 ? value[6] : 0,
    jump: value[7] === 1, boost: value[8] === 1, pitch: bounded(value[9], -1, 1),
    roll: bounded(value[10], -1, 1), freeRoll: value[11] === 1,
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
  vehicle.transmission = state.physics[fields.length + 4] === 1 ? 'manual' : 'auto';
  vehicle.stability = state.physics[fields.length + 5] === 1;
}

export class LocalPrediction {
  constructor() {
    this.smoothing = new PoseSmoothing();
    this.reset();
  }

  reset() {
    this.sequence = 0;
    this.acknowledged = 0;
    this.lastContact = 0;
    this.history = [];
    this.sent = 0;
    this.smoothing.clear();
  }

  suspend() {
    this.history.length = 0;
    this.sent = this.sequence;
    this.smoothing.clear();
  }

  step(vehicle, input, transmission, stability, shift) {
    const wire = encodeCommand(input, transmission, stability, shift);
    const command = decodeCommand(wire);
    this.history.push({ sequence: ++this.sequence, wire, command });
    if (this.history.length > maxPending) this.history.shift();
    stepCommand(vehicle, command);
  }

  flush(send) {
    const pending = this.history.filter(entry => entry.sequence > this.sent);
    const batch = pending.length > maxQueuedInputs ? pending.slice(-commandBatch) : pending.slice(0, commandBatch);
    if (!batch.length || !send(batch[0].sequence, batch.map(entry => entry.wire))) return;
    const skipped = Math.max(0, batch[0].sequence - this.sent - 1);
    this.sent = batch.at(-1).sequence;
    return skipped;
  }

  reconcile(vehicle, state, spawned, now) {
    if (state.inputAck < this.acknowledged) return;
    this.acknowledged = state.inputAck;
    this.history = this.history.filter(entry => entry.sequence > state.inputAck);
    const old = poseOf(vehicle);
    const displayed = this.smoothing.poseAt(vehicle, now);
    restoreState(vehicle, state);
    for (const entry of this.history) stepCommand(vehicle, entry.command);
    const hasImpactTelemetry = Number.isSafeInteger(state.contactSerial);
    const impact = hasImpactTelemetry && state.contactSerial > this.lastContact;
    if (hasImpactTelemetry) this.lastContact = state.contactSerial;
    if (spawned) {
      this.smoothing.clear();
      return;
    }

    const distance = Math.hypot(old.x - vehicle.x, old.z - vehicle.z);
    const heading = old.heading - vehicle.heading;
    const turn = Math.atan2(Math.sin(heading), Math.cos(heading));
    if (distance <= .001 && Math.abs(turn) <= .001) return;
    const visualDistance = Math.hypot(displayed.x - vehicle.x, displayed.z - vehicle.z);
    const settle = hasImpactTelemetry && !impact && visualDistance > 2.5
      ? { distanceLimit: 8, duration: 280 }
      : undefined;
    const snap = this.smoothing.retarget(displayed, vehicle, now, settle);
    return { distance, turn, snap, impact };
  }

  renderPose(vehicle, now) {
    return Object.assign(Object.create(vehicle), this.smoothing.poseAt(vehicle, now));
  }
}
