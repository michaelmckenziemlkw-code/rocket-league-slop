export const modes = { race: 'Кольцо', stunt: 'Воздушный' };
export let drivingMode = 'race';

export function selectMode(mode) {
  if (!Object.hasOwn(modes, mode) || drivingMode === mode) return false;
  drivingMode = mode;
  return true;
}

const gravity = 11.5;
const tau = Math.PI * 2;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function resetAir(car) {
  Object.assign(car, { airHeight: 0, airPitch: 0, airRoll: 0, airVy: 0, airTime: 0, airJumps: 0,
    jumpLatch: 0, flipTimer: 0, flipPitch: 0, flipRoll: 0, boost: 100 });
}

export function arcadeStep(car, input, course, dt) {
  const jump = Number(Boolean(input.jump));
  const pressed = jump && !car.jumpLatch;
  car.jumpLatch = jump;
  const steer = input.steer || 0;
  const pitch = input.pitch || 0;
  const usingBoost = input.boost && car.boost > 0;
  car.boost = clamp(car.boost + (usingBoost ? -34 : car.airJumps ? 0 : 11) * dt, 0, 100);
  if (pressed && !car.airJumps) {
    car.airVy = 5.25;
    car.airJumps = 1;
    car.airTime = 0;
    car.bodyPitch = 0;
    car.bodyRoll = 0;
  } else if (pressed && car.airJumps === 1 && car.airTime < 1.28) {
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
    } else car.airVy = Math.max(0, car.airVy) + 3.8;
  }

  if (!car.airJumps) return { airborne: false, boost: usingBoost };

  car.airTime += dt;
  if (car.flipTimer > 0) {
    const step = Math.min(dt, car.flipTimer) * tau / .40;
    car.airPitch = wrap(car.airPitch + car.flipPitch * step);
    car.airRoll = wrap(car.airRoll + car.flipRoll * step);
    car.flipTimer = Math.max(0, car.flipTimer - dt);
  } else {
    car.airPitch = wrap(car.airPitch - pitch * dt * 2.1);
    car.airRoll = wrap(car.airRoll - ((input.roll || 0) + (input.freeRoll ? steer : 0)) * dt * 2.75);
    car.heading += (input.freeRoll ? 0 : steer) * dt * 1.95;
  }
  if (usingBoost) {
    const forward = Math.cos(car.airPitch) * 15 * dt;
    car.vx += Math.sin(car.heading) * forward;
    car.vz -= Math.cos(car.heading) * forward;
    car.airVy += Math.sin(car.airPitch) * 15 * dt;
  }
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.airVy -= gravity * dt;
  car.airHeight += car.airVy * dt;
  if (car.airHeight <= 0) {
    car.airHeight = 0;
    car.airPitch = 0;
    car.airRoll = 0;
    car.airVy = 0;
    car.airTime = 0;
    car.airJumps = 0;
    car.flipTimer = 0;
  }
  car.braking = false;
  course.constrain(car);
  car.speed = Math.hypot(car.vx, car.vz);
  return { airborne: true, boost: usingBoost };
}
