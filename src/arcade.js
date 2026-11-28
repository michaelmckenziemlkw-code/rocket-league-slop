export const modes = { race: 'Кольцо', stunt: 'Воздушный' };
export let drivingMode = 'race';

export function selectMode(mode) {
  if (!Object.hasOwn(modes, mode) || drivingMode === mode) return false;
  drivingMode = mode;
  return true;
}

// Published RLBot / RocketSim measurements. Linear values use 1 uu = 1 cm.
export const stuntPhysics = Object.freeze({
  gravity: 6.5, jumpImpulse: 875 / 300, jumpHoldAcceleration: 4375 / 300,
  jumpMinHold: .025, jumpMaxHold: .20, stickyAcceleration: 3.25, secondJumpWindow: 1.25,
  groundBoost: 2975 / 300, airBoost: 3175 / 300, boostUse: 100 / 3,
  airThrottle: 2 / 3, maxAngularSpeed: 5.5, rollAcceleration: 38.34, pitchAcceleration: 12.46, yawAcceleration: 9.11,
});

const tau = Math.PI * 2;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function resetAir(car) {
  Object.assign(car, { airHeight: 0, airPitch: 0, airRoll: 0, airVy: 0, airTime: 0, airJumps: 0,
    jumpLatch: 0, jumpHoldTime: 0, jumpReleased: 0, flipTimer: 0, flipPitch: 0, flipRoll: 0,
    airRollRate: 0, airPitchRate: 0, airYawRate: 0, boost: 100 });
}

function jumpUp(car, impulse) {
  const roll = Math.cos(car.airRoll);
  const along = -Math.sin(car.airPitch) * roll;
  const across = -Math.sin(car.airRoll);
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  car.vx += impulse * (along * sin + across * cos);
  car.vz += impulse * (-along * cos + across * sin);
  car.airVy += impulse * Math.cos(car.airPitch) * roll;
}

function angularStep(rate, input, acceleration, damping, dt) {
  const command = clamp(input, -1, 1);
  return rate * Math.exp(-damping * (1 - Math.abs(command)) * dt) + command * acceleration * dt;
}

function airSteering(car, input, steer, pitch, dt) {
  const { rollAcceleration, pitchAcceleration, yawAcceleration, maxAngularSpeed } = stuntPhysics;
  car.airRollRate = angularStep(car.airRollRate, -(input.roll || 0) - (input.freeRoll ? steer : 0), rollAcceleration, 4.47, dt);
  car.airPitchRate = angularStep(car.airPitchRate, -pitch, pitchAcceleration, 2.8, dt);
  car.airYawRate = angularStep(car.airYawRate, input.freeRoll ? 0 : steer, yawAcceleration, 1.89, dt);
  const scale = Math.min(1, maxAngularSpeed / Math.hypot(car.airRollRate, car.airPitchRate, car.airYawRate));
  car.airRollRate *= scale;
  car.airPitchRate *= scale;
  car.airYawRate *= scale;
  car.airRoll = wrap(car.airRoll + car.airRollRate * dt);
  car.airPitch = wrap(car.airPitch + car.airPitchRate * dt);
  car.heading += car.airYawRate * dt;
}

export function arcadeStep(car, input, course, dt) {
  const spec = stuntPhysics;
  const jump = Number(Boolean(input.jump));
  const pressed = jump && !car.jumpLatch;
  car.jumpLatch = jump;
  const steer = input.steer || 0;
  const pitch = input.pitch || 0;
  const usingBoost = input.boost && car.boost > 0;
  car.boost = clamp(car.boost + (usingBoost ? -spec.boostUse : car.airJumps ? 0 : 11) * dt, 0, 100);
  if (pressed && !car.airJumps) {
    car.airVy = spec.jumpImpulse;
    car.airJumps = 1;
    car.airTime = 0;
    car.jumpHoldTime = 0;
    car.jumpReleased = 0;
    car.bodyPitch = 0;
    car.bodyRoll = 0;
  } else if (pressed && car.airJumps === 1 && car.airTime < spec.secondJumpWindow + car.jumpHoldTime) {
    car.airJumps = 2;
    const length = Math.hypot(steer, pitch);
    if (length > .22) {
      const f = pitch / length;
      const side = steer / length;
      const sin = Math.sin(car.heading);
      const cos = Math.cos(car.heading);
      car.vx += 6.2 * (f * sin + side * cos);
      car.vz += 6.2 * (-f * cos + side * sin);
      car.airVy = Math.max(car.airVy, 1.65);
      car.flipPitch = -f;
      car.flipRoll = -side;
      car.flipTimer = .40;
      car.airRollRate = car.airPitchRate = car.airYawRate = 0;
    } else jumpUp(car, spec.jumpImpulse);
  }

  if (!car.airJumps) return { airborne: false, boost: usingBoost };

  if (car.airJumps === 1) {
    if (!jump) car.jumpReleased = 1;
    const heldUntil = car.jumpReleased ? spec.jumpMinHold : spec.jumpMaxHold;
    const hold = clamp(heldUntil - car.airTime, 0, dt);
    jumpUp(car, spec.jumpHoldAcceleration * hold);
    car.jumpHoldTime += hold;
  }
  car.airVy -= spec.stickyAcceleration * clamp(spec.jumpMinHold - car.airTime, 0, dt);
  car.airTime += dt;

  if (car.flipTimer > 0) {
    const step = Math.min(dt, car.flipTimer) * tau / .40;
    car.airPitch = wrap(car.airPitch + car.flipPitch * step);
    car.airRoll = wrap(car.airRoll + car.flipRoll * step);
    car.flipTimer = Math.max(0, car.flipTimer - dt);
  } else airSteering(car, input, steer, pitch, dt);

  const thrust = ((usingBoost ? spec.airBoost : 0) + spec.airThrottle * (input.throttle - .5 * Number(input.reverse))) * dt;
  const forward = Math.cos(car.airPitch) * thrust;
  car.vx += Math.sin(car.heading) * forward;
  car.vz -= Math.cos(car.heading) * forward;
  car.airVy += Math.sin(car.airPitch) * thrust;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.airVy -= spec.gravity * dt;
  car.airHeight += car.airVy * dt;
  if (car.airHeight <= 0) {
    car.airHeight = 0;
    car.airPitch = 0;
    car.airRoll = 0;
    car.airVy = 0;
    car.airTime = 0;
    car.airJumps = 0;
    car.flipTimer = 0;
    car.airRollRate = car.airPitchRate = car.airYawRate = 0;
  }
  car.braking = false;
  course.constrain(car);
  car.speed = Math.hypot(car.vx, car.vz);
  return { airborne: true, boost: usingBoost };
}
