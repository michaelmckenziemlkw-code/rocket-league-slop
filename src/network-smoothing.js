import { course } from './course.js';
import { applyVehicleState, sampleVehicleState } from './network-state.js';
import { trimSnapshots } from './snapshot-timeline.js';

export const maxExtrapolationMs = 150;
const correctionMs = 120;
const maxCorrectionDistance = 2.5;
const maxCorrectionTurn = .6;

export const poseOf = ({ x, z, heading }) => ({ x, z, heading });

export class PoseSmoothing {
  clear() {
    this.offset = null;
  }

  poseAt(vehicle, now) {
    if (!this.offset) return poseOf(vehicle);
    const fraction = Math.max(0, 1 - (now - this.offset.time) / this.offset.duration);
    if (fraction === 0) this.clear();
    const { x, z, heading } = this.offset ?? { x: 0, z: 0, heading: 0 };
    return {
      x: vehicle.x + x * fraction,
      z: vehicle.z + z * fraction,
      heading: vehicle.heading + heading * fraction,
    };
  }

  retarget(before, after, now, { distanceLimit = maxCorrectionDistance, duration = correctionMs } = {}) {
    const x = before.x - after.x;
    const z = before.z - after.z;
    const angle = before.heading - after.heading;
    const heading = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (Math.hypot(x, z) > distanceLimit || Math.abs(heading) > maxCorrectionTurn) {
      this.clear();
      return true;
    }
    this.offset = { x, z, heading, time: now, duration };
    return false;
  }
}

export function sampleRemote(vehicle, frames, at) {
  if (!frames.length) return false;
  trimSnapshots(frames, at);
  const [first, next] = frames;
  const latest = next ?? first;
  if (next && at <= next.time && next.time > first.time) {
    const mix = Math.max(0, (at - first.time) / (next.time - first.time));
    sampleVehicleState(vehicle, first.state, next.state, mix);
    return false;
  }

  applyVehicleState(vehicle, latest.state, 1);
  // The first three physics fields are the server's world velocities and yaw rate.
  const [vx, vz, yaw] = latest.state.physics ?? [];
  const dt = Math.min(maxExtrapolationMs, at - latest.time) / 1000;
  if (dt <= 0 || ![vx, vz, yaw].every(Number.isFinite) || (vx === 0 && vz === 0 && yaw === 0)) return false;
  vehicle.x += vx * dt;
  vehicle.z += vz * dt;
  vehicle.heading += yaw * dt;
  vehicle.vx = vx;
  vehicle.vz = vz;
  vehicle.yaw = yaw;
  course.constrain(vehicle);
  return true;
}

export function drawRemote(peer, at, now) {
  if (!peer.frames.length) return;
  const latestTime = peer.frames.at(-1).time;
  const before = peer.forecastFrom !== undefined && latestTime > peer.forecastFrom ? poseOf(peer.vehicle) : null;
  peer.forecastFrom = sampleRemote(peer.vehicle, peer.frames, at) ? latestTime : undefined;
  if (before) peer.smoothing.retarget(before, peer.vehicle, now);
  Object.assign(peer.vehicle, peer.smoothing.poseAt(peer.vehicle, now));
}
