export const cars = [
  { name: 'Vortex RS', type: 'СПОРТКАР', paint: 0xf05d31, power: 340, mass: 1280, drive: 'RWD', loadFront: .53, wheelbase: 2.57, width: 1.86, height: 1.18, length: 4.28, center: .49, tire: .325, gears: [67, 108, 152, 198, 250, 295] },
  { name: 'Kestrel GT', type: 'ГРАН-ТУРИЗМО', paint: 0x6394b2, power: 465, mass: 1620, drive: 'AWD', loadFront: .55, wheelbase: 2.76, width: 1.98, height: 1.32, length: 4.62, center: .56, tire: .35, gears: [73, 119, 161, 212, 262, 310] },
  { name: 'Monarch R', type: 'ТРЕКОВЫЙ', paint: 0xc7bc9a, power: 285, mass: 1040, drive: 'RWD', loadFront: .46, wheelbase: 2.4, width: 1.79, height: 1.1, length: 3.96, center: .44, tire: .314, gears: [63, 97, 138, 186, 232, 280] },
];

export const compounds = [
  { name: 'Спорт', mu: 1.04, stiffness: 1, detail: 'Дорожные спортивные', tread: true },
  { name: 'Слики', mu: 1.29, stiffness: 1.17, detail: 'Для сухого асфальта', tread: false },
];

export const stepTime = 1 / 120;
const gravity = 9.81;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const move = (value, target, rate) => value + clamp(target - value, -rate, rate);

export class Vehicle {
  constructor(spec, compound, start) {
    this.spec = spec;
    this.compound = compound;
    this.reset(start);
  }

  reset({ x, z, heading }) {
    Object.assign(this, { x, z, heading, vx: 0, vz: 0, yaw: 0, steer: 0, throttle: 0, ax: 0, ay: 0, gear: 1, rpm: 950, speed: 0 });
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.pitchRate = 0;
    this.rollRate = 0;
    const { wheelbase, loadFront, width, mass } = this.spec;
    this.wheels = Array.from({ length: 4 }, (_, index) => {
      const front = index < 2;
      const side = index % 2 ? 1 : -1;
      return {
        front, side, x: side * (width - .22) / 2,
        y: wheelbase * (front ? 1 - loadFront : -loadFront),
        omega: 0, spin: 0, angle: 0, load: mass * gravity * (front ? loadFront : 1 - loadFront) / 2,
        demand: 0, grip: 0,
      };
    });
  }

  step(input, course, dt = stepTime) {
    const car = this.spec;
    const forward = { x: Math.sin(this.heading), z: -Math.cos(this.heading) };
    const right = { x: Math.cos(this.heading), z: Math.sin(this.heading) };
    const longitudinal = this.vx * forward.x + this.vz * forward.z;
    const lateral = this.vx * right.x + this.vz * right.z;
    this.speed = Math.hypot(this.vx, this.vz);
    this.steer = move(this.steer, input.steer * Math.min(.56, 9 / (this.speed + 14)), dt * 1.95);
    this.throttle = move(this.throttle, input.throttle, dt * 3.8);

    const reversing = input.reverse && !input.throttle && longitudinal < .45 && this.speed < 9;
    const braking = input.reverse && !reversing;
    const kmh = Math.abs(longitudinal) * 3.6;
    const index = car.gears.findIndex((limit) => kmh < limit * .95);
    this.gear = reversing ? -1 : index < 0 ? car.gears.length : index + 1;
    const rearAxle = Math.abs(this.wheels[2].omega + this.wheels[3].omega) * .5;
    const frontAxle = Math.abs(this.wheels[0].omega + this.wheels[1].omega) * .5;
    const drivenSpeed = car.tire * (car.drive === 'AWD' ? (rearAxle + frontAxle) * .5 : rearAxle);
    const transmissionSpeed = Math.max(drivenSpeed, Math.abs(longitudinal));
    this.rpm = reversing ? 1000 + kmh * 160 : clamp(transmissionSpeed * 3.6 / car.gears[this.gear - 1] * 7600 + this.throttle * 450, 950, 7900);
    const torqueCurve = .55 + .45 * Math.sin((this.rpm / 8200) ** .7 * Math.PI * .8);
    const limiter = clamp((7875 - this.rpm) / 480, 0, 1);
    const force = reversing ? -car.mass * 2.6 : this.throttle * torqueCurve * limiter *
      Math.min(car.power * 735.5 * .84 / Math.max(4, transmissionSpeed), car.mass * (9.6 - (this.gear - 1) * .96));

    const transferF = car.mass * this.ax * car.center / car.wheelbase;
    const transferL = car.mass * this.ay * car.center / (car.width - .22);
    const frontLoad = clamp(car.mass * gravity * car.loadFront - transferF, car.mass * gravity * .12, car.mass * gravity * .88);
    const wheelInertia = 1.65;
    const yawInertia = car.mass * (car.wheelbase ** 2 + car.width ** 2) / 10;
    let totalF = -longitudinal * (9 + .48 * Math.abs(longitudinal));
    let totalL = -lateral * 12;
    let moment = 0;

    for (const wheel of this.wheels) {
      const axleLoad = wheel.front ? frontLoad : car.mass * gravity - frontLoad;
      const rollSplit = wheel.front ? .55 : .45;
      const sideLoad = clamp(transferL * rollSplit, -axleLoad * .48, axleLoad * .48);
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

      const driveFraction = car.drive === 'AWD' ? (wheel.front ? .21 : .29) : wheel.front ? 0 : .5;
      const driveTorque = force * driveFraction * car.tire;
      const brakeTorque = (braking ? car.mass * (wheel.front ? 1.11 : .68) : 0) +
        (input.handbrake && !wheel.front ? car.mass * 1.27 : 0);
      const nextOmega = move(wheel.omega + driveTorque * dt / wheelInertia, 0, brakeTorque * dt / wheelInertia);
      const slip = nextOmega * car.tire - wheelF;
      const slipRatio = slip / Math.max(3.5, Math.abs(wheelF));
      const slipAngle = Math.atan2(wheelL, Math.max(2.4, Math.abs(wheelF)));
      const longDemand = slipRatio * 8.8;
      const sideDemand = -slipAngle * 7.8 * this.compound.stiffness;
      const demand = Math.hypot(longDemand, sideDemand);
      const fade = 1 - .28 * Math.min(1, Math.max(0, demand - 1.1) / 3.4);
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
  }
}
