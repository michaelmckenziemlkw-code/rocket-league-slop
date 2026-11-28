import { nearest, samples, start, course, lapLength, trackId } from './course.js';
import { cars, compounds, maxSteerAngle, Vehicle } from './physics.js';

export const difficultyOptions = {
  off: 'Выкл.',
  easy: 'Лёгкий',
  medium: 'Средний',
  hard: 'Сложный',
};

const settings = {
  easy: { topSpeed: 19, cornering: 3.2, acceleration: .58, braking: 4.8 },
  medium: { topSpeed: 24, cornering: 3.95, acceleration: .72, braking: 5.7 },
  hard: { topSpeed: 28, cornering: 4.65, acceleration: .78, braking: 6.7 },
};

const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const sampleAt = index => samples[(index + samples.length) % samples.length];
export const sampleDelta = (index, previous) =>
  ((index - previous + samples.length * 1.5) % samples.length) - samples.length / 2;

const racingLines = new WeakMap();
function racingLine() {
  if (!racingLines.has(samples)) {
    const distance = lapLength / samples.length;
    const curvature = samples.map(({ index }) =>
      Math.abs(wrap(sampleAt(index + 5).heading - sampleAt(index - 5).heading)) / (10 * distance));
    racingLines.set(samples, { distance, curvature });
  }
  return racingLines.get(samples);
}
const rivalSpec = { ...cars[1], paint: 0x569fea };

export class Rival {
  constructor(difficulty, spec = rivalSpec, spawn) {
    this.settings = settings[difficulty];
    this.vehicle = new Vehicle(spec, compounds[1], start, 'auto', { stability: false });
    this.reset(spawn);
  }

  reset(spawn) {
    const grid = sampleAt(start.index - 3);
    const position = spawn ?? { ...grid, x: grid.x + grid.nx * 1.95, z: grid.z + grid.nz * 1.95 };
    this.vehicle.reset(position);
    this.lane = Math.max(-1.95, Math.min(1.95, (position.x - sampleAt(position.index).x) * position.nx +
      (position.z - sampleAt(position.index).z) * position.nz));
    this.progress = sampleDelta(position.index, start.index);
    this.lastSample = position.index;
    this.braking = false;
  }

  step() {
    const v = this.vehicle;
    const { topSpeed, cornering, acceleration, braking } = this.settings;
    const { distance: sampleDistance, curvature } = racingLine();
    const { point } = nearest(v.x, v.z);
    const lookAhead = Math.round(4 + v.speed / 5.5);
    const target = sampleAt(point.index + lookAhead);
    const dx = target.x + this.lane * target.nx - v.x;
    const dz = target.z + this.lane * target.nz - v.z;
    const headingError = wrap(Math.atan2(dx, -dz) - v.heading);
    const targetAngle = Math.atan(v.spec.wheelbase * 2.8 * Math.sin(headingError) / Math.max(2, Math.hypot(dx, dz)));
    // The opponent plans a conservative angle from its path and cornering speed.
    const steeringLock = v.spec.steerLock ?? maxSteerAngle;
    const corneringAngle = Math.min(steeringLock, Math.atan(v.spec.wheelbase * 9.6 / Math.max(22, v.speed ** 2)));
    const steer = Math.max(-1, Math.min(1, targetAngle / corneringAngle - v.yaw * .18)) * corneringAngle / steeringLock;
    let speedLimit = trackId === 'spa' ? topSpeed * 1.48 : topSpeed;
    for (let i = 1; i < (trackId === 'spa' ? 65 : 30); i += 2) {
      const index = sampleAt(point.index + i).index;
      const cornerSpeed = Math.sqrt(cornering / Math.max(.001, curvature[index]));
      speedLimit = Math.min(speedLimit, Math.sqrt(cornerSpeed ** 2 + 2 * braking * Math.max(0, i - 4) * sampleDistance));
    }
    this.braking = v.speed > speedLimit + .75;
    const throttle = Math.max(0, Math.min(acceleration, (speedLimit - v.speed) * .4));
    v.step({ throttle, steer, reverse: this.braking, handbrake: false }, course);
    const index = nearest(v.x, v.z).point.index;
    const delta = sampleDelta(index, this.lastSample);
    if (Math.abs(delta) < 10) this.progress += delta;
    this.lastSample = index;
  }
}
