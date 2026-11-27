import { samples, start } from './course.js';

export const protocolVersion = 1;
export const playerLimit = 12;
export const neutralInput = { throttle: 0, reverse: 0, steer: 0, handbrake: false };
export const motionFields = ['x', 'z', 'heading', 'speed', 'rpm', 'ax', 'ay', 'bodyPitch', 'bodyRoll', 'throttle'];
const wheelFields = ['angle', 'spin', 'load', 'grip', 'demand'];

export function gridSpawn(slot) {
  const point = samples[(start.index - Math.floor(slot / 2) * 3 + 3 + samples.length) % samples.length];
  const lane = slot % 2 ? 2.15 : -2.15;
  return { ...point, x: point.x + point.nx * lane, z: point.z + point.nz * lane };
}

export function vehicleState(vehicle) {
  return {
    motion: motionFields.map(key => vehicle[key]),
    gear: vehicle.gear, braking: vehicle.braking,
    wheels: vehicle.wheels.map(wheel => wheelFields.map(key => wheel[key])),
  };
}

function interpolate(from, to, alpha, wraps) {
  const delta = to - from;
  return from + (wraps ? Math.atan2(Math.sin(delta), Math.cos(delta)) : delta) * alpha;
}

export function applyVehicleState(vehicle, state, alpha) {
  motionFields.forEach((key, index) => {
    vehicle[key] = interpolate(vehicle[key], state.motion[index], alpha, key === 'heading');
  });
  vehicle.gear = state.gear;
  vehicle.braking = state.braking;
  vehicle.wheels.forEach((wheel, i) => {
    wheelFields.forEach((key, j) => {
      wheel[key] = interpolate(wheel[key], state.wheels[i][j], alpha, key === 'spin');
    });
  });
}
