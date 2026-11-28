import { samples, start } from './course.js';

export const protocolVersion = 10;
export const raceCountdownMs = 5000;
export const playerLimit = 12;
export const neutralInput = { throttle: 0, reverse: 0, steer: 0, handbrake: false };
const motionFields = ['x', 'z', 'heading', 'speed', 'rpm', 'ax', 'ay', 'bodyPitch', 'bodyRoll', 'throttle', 'airHeight', 'airPitch', 'airRoll', 'boost'];
const velocityFields = ['vx', 'vz', 'yaw'];
const wheelFields = ['angle', 'spin', 'load', 'grip', 'demand'];
const precise = value => Math.round(value * 1000) / 1000;

export function gridSpawn(slot) {
  const point = samples[(start.index - Math.floor(slot / 2) * 3 + 3 + samples.length) % samples.length];
  const lane = slot % 2 ? 2.15 : -2.15;
  return { ...point, x: point.x + point.nx * lane, z: point.z + point.nz * lane };
}

export function vehicleState(vehicle) {
  return {
    motion: motionFields.map(key => precise(vehicle[key])),
    velocity: velocityFields.map(key => precise(vehicle[key])),
    gear: vehicle.gear, braking: vehicle.braking,
    wheels: vehicle.wheels.map(wheel => wheelFields.map(key => precise(wheel[key]))),
  };
}

function validVector(vector, length) {
  return Array.isArray(vector) && vector.length === length && vector.every(value => Number.isFinite(value) && Math.abs(value) <= 1e6);
}

export function validVehicleState(state) {
  return Boolean(state && validVector(state.motion, motionFields.length) && validVector(state.velocity, velocityFields.length) &&
    Array.isArray(state.wheels) && state.wheels.length === 4 && state.wheels.every(wheel => validVector(wheel, wheelFields.length)) &&
    Number.isInteger(state.gear) && state.gear >= -1 && state.gear <= 8 && typeof state.braking === 'boolean');
}

export function interpolate(from, to, alpha, wraps) {
  const delta = to - from;
  return from + (wraps ? Math.atan2(Math.sin(delta), Math.cos(delta)) : delta) * alpha;
}

export function applyVehicleState(vehicle, state, alpha) {
  motionFields.forEach((key, index) => {
    vehicle[key] = interpolate(vehicle[key], state.motion[index], alpha, ['heading', 'airPitch', 'airRoll'].includes(key));
  });
  vehicle.gear = state.gear;
  vehicle.braking = state.braking;
  vehicle.wheels.forEach((wheel, i) => {
    wheelFields.forEach((key, j) => {
      wheel[key] = interpolate(wheel[key], state.wheels[i][j], alpha, key === 'spin');
    });
  });
}

export function sampleVehicleState(vehicle, from, to, alpha) {
  applyVehicleState(vehicle, from, 1);
  if (from !== to && alpha > 0) applyVehicleState(vehicle, to, alpha);
}
