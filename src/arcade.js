export const modes = { race: 'Кольцо', stunt: 'Воздушный' };
export let drivingMode = 'race';

export function selectMode(mode) {
  if (!Object.hasOwn(modes, mode) || drivingMode === mode) return false;
  drivingMode = mode;
  return true;
}

// Published RLBot / RocketSim measurements. Linear values use 1 uu = 1 cm.
export const stuntPhysics = Object.freeze({
  gravity: 6.5,
  jumpImpulse: 875 / 300,
  jumpHoldAcceleration: 4375 / 300,
  jumpMinHold: 0.025,
  jumpMaxHold: 0.2,
  stickyAcceleration: 3.25,
  secondJumpWindow: 1.25,
  groundBoost: 2975 / 300,
  airBoost: 3175 / 300,
  boostUse: 100 / 3,
  airThrottle: 2 / 3,
  maxAngularSpeed: 5.5,
  rollAcceleration: 38.34,
  pitchAcceleration: 12.46,
  yawAcceleration: 9.11,
});

export function fly(v, u, dt) {
  const p = stuntPhysics;
  const fire = u.jump && !v.jumpLatch;
  v.jumpLatch = u.jump;
  v.jet = !!u.boost && v.boost > 0;
  v.boost = Math.min(100, Math.max(0, v.boost + dt * (v.jet ? -p.boostUse : v.airJumps ? 0 : 14)));
  if (fire && !v.airJumps) {
    v.airVy = p.jumpImpulse;
    v.airJumps = 1;
    v.held = true;
    v.yaw = 0;
  } else if (fire && v.airJumps === 1 && v.airTime < p.secondJumpWindow + v.jumpHoldTime) {
    v.airJumps++;
    const len = Math.hypot(u.pitch, u.steer);
    if (len < 0.2) v.airVy += p.jumpImpulse;
    else {
      const f = u.pitch / len,
        r = u.steer / len;
      v.vx += 6.2 * (f * Math.sin(v.heading) + r * Math.cos(v.heading));
      v.vz += 6.2 * (-f * Math.cos(v.heading) + r * Math.sin(v.heading));
      v.flipTimer = 0.43;
      v.flipPitch = -f;
      v.flipRoll = -r;
      v.airVy = Math.max(1.7, v.airVy);
    }
  }
  if (!v.airJumps) return false;
  v.held &&= !!u.jump;
  const hold = Math.min(dt, Math.max(0, (v.held ? p.jumpMaxHold : p.jumpMinHold) - v.airTime));
  v.jumpHoldTime += hold;
  v.airVy +=
    hold * p.jumpHoldAcceleration - dt * (p.gravity + (v.airTime < p.jumpMinHold ? p.stickyAcceleration : 0));
  v.airTime += dt;
  const axis = (rate, input, a, d) => rate * Math.exp(-dt * d * (1 - Math.abs(input))) + dt * a * input;
  if (v.flipTimer > 0) {
    const t = (Math.min(dt, v.flipTimer) * 2 * Math.PI) / 0.43;
    v.airPitch += v.flipPitch * t;
    v.airRoll += v.flipRoll * t;
    v.flipTimer -= dt;
  } else {
    const pitch = axis(v.airPitchRate, -u.pitch, p.pitchAcceleration, 2.8);
    const roll = axis(v.airRollRate, -u.roll - (u.freeRoll ? u.steer : 0), p.rollAcceleration, 4.47);
    const yaw = axis(v.airYawRate, u.freeRoll ? 0 : u.steer, p.yawAcceleration, 1.89);
    const s = Math.min(1, p.maxAngularSpeed / Math.hypot(pitch, roll, yaw));
    v.airPitch += (v.airPitchRate = pitch * s) * dt;
    v.airRoll += (v.airRollRate = roll * s) * dt;
    v.heading += (v.airYawRate = yaw * s) * dt;
  }
  const dv = dt * ((v.jet ? p.airBoost : 0) + u.gas * p.airThrottle);
  v.vx += dv * Math.cos(v.airPitch) * Math.sin(v.heading);
  v.vz -= dv * Math.cos(v.airPitch) * Math.cos(v.heading);
  v.airVy += dv * Math.sin(v.airPitch);
  v.airHeight += dt * v.airVy;
  if (v.airHeight <= 0) {
    const { boost, jumpLatch } = v;
    resetAir(v);
    Object.assign(v, { boost, jumpLatch });
  }
  return true;
}
export function resetAir(car) {
  Object.assign(car, {
    airHeight: 0,
    airPitch: 0,
    airRoll: 0,
    airVy: 0,
    airTime: 0,
    airJumps: 0,
    jumpLatch: 0,
    jumpHoldTime: 0,
    jumpReleased: 0,
    flipTimer: 0,
    flipPitch: 0,
    flipRoll: 0,
    airRollRate: 0,
    airPitchRate: 0,
    airYawRate: 0,
    boost: 100,
  });
}
