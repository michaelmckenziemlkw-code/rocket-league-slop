export const cars = [
  { name: 'Vortex RS', type: 'СПОРТКАР', paint: 0xf05d31, power: 340, mass: 1280, drive: 'RWD', loadFront: .53, wheelbase: 2.57, width: 1.86, height: 1.18, length: 4.28, center: .49, tire: .325, gears: [67, 108, 152, 198, 250, 295] },
  { name: 'Kestrel GT', type: 'ГРАН-ТУРИЗМО', paint: 0x6394b2, power: 465, mass: 1620, drive: 'AWD', loadFront: .55, wheelbase: 2.76, width: 1.98, height: 1.32, length: 4.62, center: .56, tire: .35, gears: [73, 119, 161, 212, 262, 310] },
  { name: 'Monarch R', type: 'ТРЕКОВЫЙ', paint: 0xc7bc9a, power: 285, mass: 1040, drive: 'RWD', loadFront: .46, wheelbase: 2.4, width: 1.79, height: 1.1, length: 3.96, center: .44, tire: .314, gears: [63, 97, 138, 186, 232, 280] },
  { name: 'Rivet SX', type: 'РАЛЛИЙНЫЙ ХЭТЧБЕК', body: 'hatch', paint: 0x56b79b, power: 245, mass: 1160, drive: 'FWD', loadFront: .61, wheelbase: 2.48, width: 1.77, height: 1.43, length: 3.83, center: .52, tire: .33, gears: [58, 93, 132, 177, 229] },
  { name: 'Dustjack R', type: 'СПОРТИВНЫЙ БАГГИ', body: 'buggy', paint: 0xe0aa48, power: 320, mass: 995, drive: 'AWD', loadFront: .44, wheelbase: 2.54, width: 1.93, height: 1.46, length: 3.64, center: .57, tire: .39, track: 1.83, gears: [62, 99, 138, 185, 238] },
];

export const compounds = [
  { name: 'Спорт', mu: 1.04, stiffness: 1, detail: 'Дорожные спортивные', tread: true },
  { name: 'Слики', mu: 1.29, stiffness: 1.17, detail: 'Для сухого асфальта', tread: false },
];

export const stepTime = 1 / 120;
const gravity = 9.81;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const redline = 7900;
const move = (value, target, rate) => value + clamp(target - value, -rate, rate);

export const steeringLimit = (spec, speed) =>
  Math.min(.68, Math.atan(spec.wheelbase * gravity * .98 / Math.max(22, speed ** 2)));

export class Vehicle {
  constructor(spec, compound, start, transmission = 'auto', tuning = {}) {
    this.spec = spec;
    this.transmission = transmission;
    this.stability = tuning.stability ?? true;
    const track = spec.track ?? spec.width - .22;
    this.frontTrack = track + (tuning.front ?? 0);
    this.rearTrack = track + (tuning.rear ?? 0);
    this.compound = compound;
    this.reset(start);
  }

  reset({ x, z, heading }) {
    Object.assign(this, { x, z, heading, vx: 0, vz: 0, yaw: 0, steer: 0, throttle: 0, ax: 0, ay: 0, gear: 1, rpm: 950, speed: 0 });
    this.selectedGear = 1;
    this.shiftTime = 0;
    this.braking = false;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.pitchRate = 0;
    this.rollRate = 0;
    const { wheelbase, loadFront, mass } = this.spec;
    this.wheels = Array.from({ length: 4 }, (_, index) => {
      const front = index < 2;
      const side = index % 2 ? 1 : -1;
      return {
        front, side, x: side * (front ? this.frontTrack : this.rearTrack) / 2,
        y: wheelbase * (front ? 1 - loadFront : -loadFront),
        omega: 0, spin: 0, angle: 0, load: mass * gravity * (front ? loadFront : 1 - loadFront) / 2,
        demand: 0, grip: 0,
      };
    });
  }

  shift(direction) {
    if (this.transmission !== 'manual') return false;
    const next = clamp(this.selectedGear + direction, -1, this.spec.gears.length);
    if (next === this.selectedGear || (next === -1 && this.speed > 1)) return false;
    this.selectedGear = next;
    this.gear = next;
    this.shiftTime = .16;
    return true;
  }

  step(input, course, dt = stepTime) {
    const car = this.spec;
    const forward = { x: Math.sin(this.heading), z: -Math.cos(this.heading) };
    const right = { x: Math.cos(this.heading), z: Math.sin(this.heading) };
    const longitudinal = this.vx * forward.x + this.vz * forward.z;
    const lateral = this.vx * right.x + this.vz * right.z;
    this.speed = Math.hypot(this.vx, this.vz);
    // A key press requests curvature. At speed even a small road-wheel angle uses
    // most of the tires' lateral grip, so scale steering with speed squared.
    const steeringTarget = clamp(input.steer, -1, 1) * steeringLimit(car, this.speed);
    this.steer += (steeringTarget - this.steer) * (1 - Math.exp(-dt * (this.speed > 12 ? 8 : 12)));
    this.throttle = move(this.throttle, input.throttle, dt * 3.8);

    const automatic = this.transmission === 'auto';
    const kmh = Math.abs(longitudinal) * 3.6;
    const reverseRequested = automatic && input.reverse && !input.throttle &&
      (this.speed < .55 || (this.gear === -1 && longitudinal < .15));
    if (automatic && !reverseRequested) {
      const previousGear = this.selectedGear;
      if (previousGear < car.gears.length && kmh >= car.gears[previousGear - 1] * .93) {
        this.selectedGear++;
      } else if (previousGear > 1 && kmh <= car.gears[previousGear - 2] * .75) {
        this.selectedGear--;
      }
      if (previousGear !== this.selectedGear) this.shiftTime = .14;
    }
    this.gear = reverseRequested ? -1 : this.selectedGear;
    this.shiftTime = Math.max(0, this.shiftTime - dt);
    const braking = reverseRequested ? 0 : Number(input.reverse) || 0;
    this.braking = braking > .04;
    const rearAxle = Math.abs(this.wheels[2].omega + this.wheels[3].omega) * .5;
    const frontAxle = Math.abs(this.wheels[0].omega + this.wheels[1].omega) * .5;
    const drivenAxle = car.drive === 'AWD' ? (rearAxle + frontAxle) * .5 : car.drive === 'FWD' ? frontAxle : rearAxle;
    const transmissionSpeed = Math.max(drivenAxle * car.tire, Math.abs(longitudinal));
    const gearLimit = this.gear === -1 ? 37 : car.gears[this.gear - 1];
    const targetRpm = gearLimit
      ? clamp(transmissionSpeed * 3.6 / gearLimit * 7600 + this.throttle * 450, 950, redline)
      : 950 + this.throttle * 6800;
    this.rpm += (targetRpm - this.rpm) * (1 - Math.exp(-dt * 17));
    const torqueCurve = .55 + .45 * Math.sin((this.rpm / 8200) ** .7 * Math.PI * .8);
    const limiter = clamp((7875 - Math.max(targetRpm, this.rpm)) / 480, 0, 1);
    const engaged = !braking && this.shiftTime === 0 && this.gear !== 0;
    let force = 0;
    if (engaged && this.gear < 0) {
      force = -(automatic ? Number(input.reverse) : this.throttle) * car.mass * 2.6 * limiter;
    } else if (engaged) {
      force = this.throttle * torqueCurve * limiter *
        Math.min(car.power * 735.5 * .84 / Math.max(4, transmissionSpeed), car.mass * (9.6 - (this.gear - 1) * .96));
    }

    // ESC compares the actual yaw with a grip-limited reference. Single-wheel
    // braking helps turn in on understeer and counters excess yaw on oversteer.
    let stabilityWheel = -1;
    let stabilityBrake = 0;
    if (this.stability && !input.handbrake && longitudinal > 7) {
      const maxYaw = this.compound.mu * gravity * .82 / longitudinal;
      const targetYaw = clamp(longitudinal * Math.tan(this.steer) / car.wheelbase, -maxYaw, maxYaw);
      const slipAngle = Math.atan2(lateral, longitudinal);
      const correction = targetYaw - this.yaw + slipAngle * 2.5;
      const oversteer = Math.abs(this.yaw) > Math.abs(targetYaw) + .13 || Math.abs(slipAngle) > .105;
      if (oversteer && Math.abs(correction) > .12) {
        stabilityWheel = correction > 0 ? 1 : 0;
        stabilityBrake = Math.min(.54, (Math.abs(correction) - .12) * .9);
        force *= 1 - stabilityBrake;
      } else if (Math.abs(targetYaw) > .12 && correction * Math.sign(targetYaw) > .14) {
        stabilityWheel = targetYaw > 0 ? 3 : 2;
        stabilityBrake = Math.min(.22, (Math.abs(correction) - .14) * .62);
        force *= 1 - stabilityBrake * 1.5;
      }
    }

    const transferF = car.mass * this.ax * car.center / car.wheelbase;
    const rollMoment = car.mass * this.ay * car.center;
    const frontLoad = clamp(car.mass * gravity * car.loadFront - transferF, car.mass * gravity * .12, car.mass * gravity * .88);
    const wheelInertia = 1.65;
    const yawInertia = car.mass * (car.wheelbase ** 2 + car.width ** 2) / 10;
    let totalF = -longitudinal * (9 + .48 * Math.abs(longitudinal));
    let totalL = -lateral * 12;
    let moment = 0;

    for (const [index, wheel] of this.wheels.entries()) {
      const axleLoad = wheel.front ? frontLoad : car.mass * gravity - frontLoad;
      const rollSplit = wheel.front ? .55 : .45;
      const track = wheel.front ? this.frontTrack : this.rearTrack;
      const sideLoad = clamp(rollMoment * rollSplit / track, -axleLoad * .48, axleLoad * .48);
      wheel.load = axleLoad * .5 - wheel.side * sideLoad;

      // Ackermann geometry gives the inside front wheel a tighter radius.
      const tangent = Math.tan(this.steer);
      wheel.angle = wheel.front ? Math.atan(tangent / (1 - wheel.x * tangent / car.wheelbase)) : 0;
      const sin = Math.sin(wheel.angle);
      const cos = Math.cos(wheel.angle);
      const f = longitudinal - this.yaw * wheel.x;
      const l = lateral + this.yaw * wheel.y;
      const wheelF = f * cos + l * sin;
      const wheelL = l * cos - f * sin;
      const surface = course.surface(this.x + forward.x * wheel.y + right.x * wheel.x, this.z + forward.z * wheel.y + right.z * wheel.x);
      const peak = this.compound.mu * surface.grip * wheel.load *
        (wheel.load / (car.mass * gravity / 4)) ** -.09;

      const driveFraction = car.drive === 'AWD' ? (wheel.front ? .21 : .29) : wheel.front === (car.drive === 'FWD') ? .5 : 0;
      const driveTorque = force * driveFraction * car.tire;
      const brakeTorque = (braking * car.mass * (wheel.front ? 1.11 : .68)) +
        (input.handbrake && !wheel.front ? car.mass * 1.27 : 0) +
        (index === stabilityWheel ? car.mass * stabilityBrake : 0);
      const nextOmega = move(wheel.omega + driveTorque * dt / wheelInertia, 0, brakeTorque * dt / wheelInertia);
      const slip = nextOmega * car.tire - wheelF;
      const slipRatio = slip / Math.max(3.5, Math.abs(wheelF));
      const slipAngle = Math.atan2(wheelL, Math.max(2.4, Math.abs(wheelF)));
      // Bound the sliding demand so a spinning driven wheel can still carry lateral force.
      const longDemand = 1.85 * Math.tanh(slipRatio * 8.8 / 1.85);
      const corneringStiffness = wheel.front ? 7.4 : 8.7;
      const sideDemand = -slipAngle * corneringStiffness * this.compound.stiffness;
      const demand = Math.hypot(longDemand, sideDemand);
      const fade = 1 - .22 * Math.tanh(Math.max(0, demand - 1.05) * .85);
      const scale = peak * fade / Math.max(1, demand);
      const matchingForce = slip / (dt * (car.tire ** 2 / wheelInertia + 1 / car.mass));
      const fx = clamp(longDemand * scale, Math.min(0, matchingForce), Math.max(0, matchingForce));
      const fy = sideDemand * scale;
      wheel.omega = nextOmega - fx * car.tire * dt / wheelInertia;
      if (brakeTorque && Math.abs(nextOmega) < .01) {
        wheel.omega = move(wheel.omega, 0, brakeTorque * dt / wheelInertia);
      }
      wheel.spin = (wheel.spin + wheel.omega * dt) % (2 * Math.PI);
      wheel.demand = demand;
      wheel.grip = Math.hypot(fx, fy) / peak;

      const along = fx * cos - fy * sin - clamp(wheelF, -1, 1) * surface.drag * wheel.load;
      const across = fx * sin + fy * cos;
      totalF += along;
      totalL += across;
      moment += wheel.y * across - wheel.x * along;
    }

    const ax = totalF / car.mass;
    const ay = totalL / car.mass;
    this.ax += (ax - this.ax) * Math.min(1, dt * 11);
    this.ay += (ay - this.ay) * Math.min(1, dt * 11);
    // Damped chassis movement follows the load transfer without snapping on weight changes.
    this.pitchRate += ((this.ax * .0039 - this.bodyPitch) * 101 - this.pitchRate * 14) * dt;
    this.rollRate += ((this.ay * .0052 - this.bodyRoll) * 86 - this.rollRate * 12) * dt;
    this.bodyPitch += this.pitchRate * dt;
    this.bodyRoll += this.rollRate * dt;
    this.vx += (forward.x * ax + right.x * ay) * dt;
    this.vz += (forward.z * ax + right.z * ay) * dt;
    this.yaw += (moment / yawInertia - this.yaw * .15) * dt;
    this.heading += this.yaw * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    course.constrain(this);
    this.speed = Math.hypot(this.vx, this.vz);
  }
}
