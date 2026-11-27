import { nearest, samples, start, course, lapLength } from './course.js';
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

const sampleDistance = lapLength / samples.length;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const sampleAt = index => samples[(index + samples.length) % samples.length];
export const sampleDelta = (index, previous) =>
  ((index - previous + samples.length * 1.5) % samples.length) - samples.length / 2;

// Measure the bend over several samples to keep the target speed continuous.
const curvature = samples.map(({ index }) =>
  Math.abs(wrap(sampleAt(index + 3).heading - sampleAt(index - 3).heading)) / (6 * sampleDistance),
);

const grid = sampleAt(start.index - 3);
const lane = 1.95;
const gridPosition = { ...grid, x: grid.x + grid.nx * lane, z: grid.z + grid.nz * lane };
const rivalSpec = { ...cars[1], paint: 0x569fea };

export class Rival {
  constructor(difficulty) {
    this.settings = settings[difficulty];
    this.vehicle = new Vehicle(rivalSpec, compounds[1], gridPosition, 'auto', { stability: false });
    this.reset();
  }

  reset() {
    this.vehicle.reset(gridPosition);
    this.progress = sampleDelta(grid.index, start.index);
    this.lastSample = grid.index;
    this.braking = false;
  }

  step() {
    const v = this.vehicle;
    const { topSpeed, cornering, acceleration, braking } = this.settings;
    const { point } = nearest(v.x, v.z);
    const lookAhead = Math.round(4 + v.speed / 5.5);
    const target = sampleAt(point.index + lookAhead);
    const dx = target.x + lane * target.nx - v.x;
    const dz = target.z + lane * target.nz - v.z;
    const headingError = wrap(Math.atan2(dx, -dz) - v.heading);
    const targetAngle = Math.atan(v.spec.wheelbase * 2.8 * Math.sin(headingError) / Math.max(2, Math.hypot(dx, dz)));
    // The opponent plans a conservative angle from its path and cornering speed.
    const corneringAngle = Math.min(maxSteerAngle, Math.atan(v.spec.wheelbase * 9.6 / Math.max(22, v.speed ** 2)));
    const steer = Math.max(-1, Math.min(1, targetAngle / corneringAngle - v.yaw * .18)) * corneringAngle / maxSteerAngle;
    let speedLimit = topSpeed;
    for (let i = 1; i < 30; i += 2) {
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
