import { LapTimer } from './lap-timer.js';
import { interpolate } from './network-state.js';

const periodMs = 1000 / 30;
const maxLapMs = 30 * 60 * 1000;
const poseFields = ['x', 'z', 'heading', 'bodyPitch', 'bodyRoll', 'airHeight', 'airPitch', 'airRoll'];
const brakeOffset = poseFields.length + 1;
const wheelOffset = brakeOffset + 1;
export const frameSize = wheelOffset + 8;
const wrapped = new Set([3, 7, 8, wheelOffset + 1, wheelOffset + 3, wheelOffset + 5, wheelOffset + 7]);

function capture(vehicle, frame) {
  poseFields.forEach((field, i) => { frame[i + 1] = vehicle[field]; });
  frame[brakeOffset] = Number(vehicle.braking);
  vehicle.wheels.forEach((wheel, i) => {
    frame[wheelOffset + i * 2] = wheel.angle;
    frame[wheelOffset + i * 2 + 1] = wheel.spin;
  });
}

export class GhostLap {
  constructor(vehicle, setup) {
    this.setup = setup;
    this.timer = new LapTimer();
    this.clock = 0;
    this.frames = [];
    this.previous = new Float32Array(frameSize);
    this.current = new Float32Array(frameSize);
    capture(vehicle, this.previous);
    this.timer.observe(vehicle.x, vehicle.z, 0);
  }

  get playbackMs() {
    return this.timer.startedAt === null ? null : this.clock - this.timer.startedAt;
  }

  append(time, alpha) {
    this.frames.push(time);
    for (let i = 1; i < frameSize; i++) {
      this.frames.push(interpolate(this.previous[i], this.current[i], alpha, wrapped.has(i)));
    }
  }

  step(vehicle, dtMs) {
    const oldClock = this.clock;
    const oldStart = this.timer.startedAt;
    this.clock += dtMs;
    capture(vehicle, this.current);
    const elapsedMs = this.timer.observe(vehicle.x, vehicle.z, this.clock);
    const start = this.timer.startedAt;
    if (elapsedMs > 0 && this.frames.length && elapsedMs <= maxLapMs) {
      const duration = start - oldStart;
      this.append(duration, (start - oldClock) / dtMs);
      return { ...this.setup, elapsedMs, frames: Float32Array.from(this.frames) };
    }

    if (start === null || this.playbackMs > maxLapMs) this.frames.length = 0;
    else if (start !== oldStart) {
      this.frames.length = 0;
      this.append(0, (start - oldClock) / dtMs);
      this.nextSample = periodMs;
    } else if (this.frames.length && this.playbackMs >= this.nextSample) {
      while (this.playbackMs >= this.nextSample) {
        this.append(this.nextSample, (start + this.nextSample - oldClock) / dtMs);
        this.nextSample += periodMs;
      }
    }
    const previous = this.previous;
    this.previous = this.current;
    this.current = previous;
    return null;
  }
}

export function validGhost(record) {
  return record?.frames instanceof Float32Array && record.frames.length >= frameSize * 2 &&
    record.frames.length % frameSize === 0 && Number.isSafeInteger(record.elapsedMs) &&
    record.elapsedMs > 0 && record.elapsedMs <= maxLapMs && record.frames[0] === 0 &&
    Math.abs(record.frames.at(-frameSize) - record.elapsedMs) <= 1;
}

export function sampleGhost(record, ms, vehicle) {
  const { frames } = record;
  let low = 0;
  let high = frames.length / frameSize - 1;
  if (!Number.isFinite(ms) || ms < 0 || ms > frames[high * frameSize]) return false;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (frames[middle * frameSize] <= ms) low = middle;
    else high = middle;
  }
  const before = low * frameSize;
  const after = high * frameSize;
  const span = frames[after] - frames[before];
  const alpha = span > 0 ? (ms - frames[before]) / span : 1;
  const field = i => interpolate(frames[before + i], frames[after + i], alpha, wrapped.has(i));
  poseFields.forEach((key, i) => { vehicle[key] = field(i + 1); });
  vehicle.braking = field(brakeOffset) >= .5;
  vehicle.wheels.forEach((wheel, i) => {
    wheel.angle = field(wheelOffset + i * 2);
    wheel.spin = field(wheelOffset + i * 2 + 1);
  });
  return true;
}
