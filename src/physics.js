import { arcadeStep, drivingMode, resetAir, stuntPhysics } from './arcade.js';

export const cars = [
  { name: 'Vortex RS', type: 'СПОРТКАР', paint: 0xf05d31, power: 340, mass: 1280, drive: 'RWD', loadFront: .53, wheelbase: 2.57, width: 1.86, height: 1.18, length: 4.28, center: .49, rearGrip: 1.07, tire: .325, gears: [67, 108, 152, 198, 250, 295] },
  { name: 'Kestrel GT', type: 'ГРАН-ТУРИЗМО', paint: 0x6394b2, power: 465, mass: 1620, drive: 'AWD', loadFront: .55, wheelbase: 2.76, width: 1.98, height: 1.32, length: 4.62, center: .56, tire: .35, gears: [73, 119, 161, 212, 262, 310] },
  { name: 'Monarch R', type: 'ТРЕКОВЫЙ', paint: 0xc7bc9a, power: 285, mass: 1040, drive: 'RWD', loadFront: .46, wheelbase: 2.4, width: 1.79, height: 1.1, length: 3.96, center: .44, rearGrip: 1.08, tire: .314, gears: [63, 97, 138, 186, 232, 280] },
  { name: 'Rivet SX', type: 'РАЛЛИЙНЫЙ ХЭТЧБЕК', body: 'hatch', paint: 0x56b79b, power: 245, mass: 1160, drive: 'FWD', loadFront: .61, wheelbase: 2.48, width: 1.77, height: 1.43, length: 3.83, center: .52, tire: .33, gears: [58, 93, 132, 177, 229] },
  { name: 'Dustjack R', type: 'СПОРТИВНЫЙ БАГГИ', body: 'buggy', paint: 0xe0aa48, power: 320, mass: 995, drive: 'AWD', loadFront: .44, wheelbase: 2.54, width: 1.93, height: 1.46, length: 3.64, center: .57, tire: .39, track: 1.83, gears: [62, 99, 138, 185, 238] },
  { name: 'Apex F1', type: 'ФОРМУЛА-1', body: 'formula', paint: 0xc92d42, accent: 0xf3c65a, power: 985, mass: 798, drive: 'RWD', loadFront: .46, wheelbase: 3.59, width: 2, height: 1.03, length: 5.38, center: .31, tire: .36, track: 1.72, aero: 2.15, drag: .55, launch: 13, steerLock: .44, steerResponse: 7.4, rearGrip: 1.17,
    brakes: { forcePerMass: 26, frontBias: .57 }, gears: [95, 132, 172, 213, 253, 289, 321, 355] },
  { name: 'Apex F4', type: 'ФОРМУЛА-4', body: 'formula', paint: 0x526fc1, accent: 0xe1e7ed, power: 180, mass: 570, drive: 'RWD', loadFront: .47, wheelbase: 2.75, width: 1.75, height: .99, length: 4.53, center: .34, tire: .295, track: 1.50, aero: .55, drag: .44, launch: 11, steerLock: .49, steerResponse: 7.4, rearGrip: 1.12,
    brakes: { forcePerMass: 17, frontBias: .60 }, gears: [65, 94, 123, 151, 180, 230] },
];

export const compounds = [
  { name: 'Спорт', mu: 1.04, stiffness: 1, detail: 'Дорожные спортивные', tread: true },
  { name: 'Слики', mu: 1.29, stiffness: 1.17, detail: 'Для сухого асфальта', tread: false },
];

export const stepTime = 1 / 120;
const gravity = 9.81;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const redline = 7900;
const peakTireDemand = 1.05;
const move = (value, target, rate) => value + clamp(target - value, -rate, rate);

export const maxSteerAngle = .68;
const lateralStiffness = (front, compound) => (front ? 7.4 : 8.7) * compound.stiffness;

function longitudinalDemand(slip, speed) {
  const ratio = slip / Math.max(3.5, Math.abs(speed));
  return 1.85 * Math.tanh(ratio * 8.8 / 1.85);
}

function formulaTireForce(slip, lateral, referenceSpeed, sideDemand, peak) {
  const longDemand = 8.8 * slip / referenceSpeed;
  const demand = Math.hypot(longDemand, sideDemand);
  const ratio = demand / peakTireDemand;
  if (ratio <= 1) {
    const scale = peak / peakTireDemand * (1 + ratio - ratio * ratio);
    return { fx: longDemand * scale, fy: sideDemand * scale, demand };
  }

  // Past the adhesion peak, the force approaches kinetic friction opposing contact patch slip.
  const slide = Math.min(1, (ratio - 1) / 3);
  const blend = slide * slide * (3 - 2 * slide);
  const rollingScale = peak * (1 - blend) / demand;
  const slidingScale = .78 * peak * blend / Math.hypot(slip, lateral);
  return { fx: longDemand * rollingScale + slip * slidingScale,
    fy: sideDemand * rollingScale - lateral * slidingScale, demand };
}

function solveFormulaContact(forward, lateral, stiffness, peak, drivenOmega, brakeStep, radius, angularResponse, bodyResponse) {
  const referenceSpeed = Math.max(3.5, Math.abs(forward));
  const sideDemand = -Math.atan2(lateral, Math.max(2.4, Math.abs(forward))) * stiffness;
  const direction = Math.sign(move(drivenOmega, 0, brakeStep) * radius - forward);
  let lower = 0;
  let upper = peak * Math.abs(direction);
  // Find the tire force and wheel speed together after brake torque and road reaction.
  for (let i = 0; i < 9 && direction; i++) {
    const force = (lower + upper) / 2;
    const candidate = direction * force;
    const omega = move(drivenOmega - candidate * angularResponse, 0, brakeStep);
    const slip = omega * radius - forward - candidate * bodyResponse;
    const { fx } = formulaTireForce(slip, lateral, referenceSpeed, sideDemand, peak);
    if (direction * fx > force) lower = force;
    else upper = force;
  }
  const fx = direction * (lower + upper) / 2;
  const omega = move(drivenOmega - fx * angularResponse, 0, brakeStep);
  const { fy, demand } = formulaTireForce(omega * radius - forward - fx * bodyResponse, lateral, referenceSpeed, sideDemand, peak);
  return { fx, fy, demand, omega };
}

function gripSteeringAngle(requested, forward, lateral, tireSpeed, stiffness, rearGripFactor) {
  if (requested === 0) return 0;
  const motion = clamp((Math.abs(forward) - 2) / 6, 0, 1);
  const travelAngle = Math.atan2(lateral * Math.sign(forward), Math.max(2.4, Math.abs(forward)));
  const longDemand = longitudinalDemand(tireSpeed - forward, forward);
  // Keep the contact patch near the peak of the combined longitudinal and lateral tire curve.
  const lateralBudget = Math.sqrt(Math.max(.09, peakTireDemand ** 2 - longDemand ** 2));
  const gripLimit = travelAngle + Math.sign(requested) * lateralBudget * rearGripFactor / stiffness;
  const usableAngle = clamp(gripLimit, Math.min(0, requested), Math.max(0, requested));
  return requested + (usableAngle - requested) * motion;
}

export class Vehicle {
  constructor(spec, compound, start, transmission = 'auto', tuning = {}) {
    this.spec = spec;
    this.yawInertia = spec.mass * (spec.wheelbase ** 2 + spec.width ** 2) / 10;
    this.transmission = transmission;
    this.stability = tuning.stability ?? true;
    const track = spec.track ?? spec.width - .22;
    this.frontTrack = track + (tuning.front ?? 0);
    this.rearTrack = track + (tuning.rear ?? 0);
    this.compound = compound;
    this.reset(start);
  }

  reset({ x, z, heading }) {
    resetAir(this);
    Object.assign(this, { x, z, heading, vx: 0, vz: 0, yaw: 0, steer: 0, throttle: 0, ax: 0, ay: 0, gear: 1, rpm: 950, speed: 0 });
    this.selectedGear = 1;
    this.shiftTime = 0;
    this.braking = false;
    this.brakePressure = 0;
    this.reverseArmed = true;
    this.longitudinalTireAcceleration = 0;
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
    const arcade = drivingMode === 'stunt' ? arcadeStep(this, input, course, dt) : null;
    if (arcade?.airborne) return;
    const forward = { x: Math.sin(this.heading), z: -Math.cos(this.heading) };
    const right = { x: Math.cos(this.heading), z: Math.sin(this.heading) };
    const longitudinal = this.vx * forward.x + this.vz * forward.z;
    const lateral = this.vx * right.x + this.vz * right.z;
    this.speed = Math.hypot(this.vx, this.vz);
    const steeringTarget = clamp(input.steer, -1, 1) * (car.steerLock ?? maxSteerAngle);
    this.steer += (steeringTarget - this.steer) * (1 - Math.exp(-dt * (car.steerResponse ?? 8.5)));
    this.throttle = move(this.throttle, input.throttle, dt * 3.8);

    const automatic = this.transmission === 'auto';
    const brakes = drivingMode === 'race' ? car.brakes : null;
    const brakePedal = clamp(Number(input.reverse) || 0, 0, 1);
    const kmh = Math.abs(longitudinal) * 3.6;
    if (brakes && (this.speed >= .55 || !brakePedal || input.throttle)) {
      this.reverseArmed = this.speed < .55 && !input.throttle;
    }
    const reverseRequested = automatic && brakePedal && !input.throttle &&
      ((this.speed < .55 && (!brakes || this.reverseArmed)) || (this.gear === -1 && longitudinal < .15));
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
    const brakeTarget = reverseRequested ? 0 : clamp(input.brake ?? brakePedal, 0, 1);
    this.brakePressure = brakes ? move(this.brakePressure, brakeTarget, dt / (brakeTarget > this.brakePressure ? .16 : .09)) : brakeTarget;
    this.braking = this.brakePressure > .04;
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
    const engaged = !brakeTarget && this.shiftTime === 0 && this.gear !== 0;
    let force = 0;
    if (engaged && this.gear < 0) {
      force = -(automatic ? brakePedal : this.throttle) * car.mass * 2.6 * limiter;
    } else if (engaged) {
      force = this.throttle * torqueCurve * limiter *
        Math.min(car.power * 735.5 * .84 / Math.max(4, transmissionSpeed), car.mass * (car.launch ?? 9.6) * (1 - (this.gear - 1) * .1));
    }

    const pitchAcceleration = brakes ? this.longitudinalTireAcceleration : this.ax;
    const transferF = car.mass * pitchAcceleration * car.center / car.wheelbase;
    const rollMoment = car.mass * this.ay * car.center;
    const downforce = (car.aero ?? 0) * this.speed ** 2;
    // While the rear steps outward, steer for a smaller front slip angle so the
    // front axle does not keep increasing yaw. Brake and engine inputs are untouched.
    const rearSlip = Math.atan2(lateral - this.yaw * car.wheelbase * car.loadFront, Math.max(2.4, Math.abs(longitudinal)));
    const oversteer = Math.max(0, -rearSlip * Math.sign(this.steer) - .035);
    const rearGripFactor = drivingMode === 'race' && longitudinal > 0 && !input.handbrake
      ? clamp(1 - oversteer * 5.5, .28, 1) : 1;
    const frontLoad = clamp(car.mass * gravity * car.loadFront - transferF, car.mass * gravity * .12, car.mass * gravity * .88);
    const wheelInertia = 1.65;
    const brakeTorquePerWheel = brakes ? this.brakePressure * brakes.forcePerMass * car.mass * car.tire / 2 : 0;
    let totalF = -longitudinal * (9 + (car.drag ?? .48) * Math.abs(longitudinal));
    if (arcade?.boost) totalF += car.mass * stuntPhysics.groundBoost;
    let totalL = -lateral * 12;
    const grade = course.grade?.(this.x, this.z);
    if (grade) {
      const slopeForce = car.mass * gravity * grade.slope;
      totalF -= (forward.x * grade.nz - forward.z * grade.nx) * slopeForce;
      totalL -= (right.x * grade.nz - right.z * grade.nx) * slopeForce;
    }
    let moment = 0;
    let longitudinalTireForce = 0;

    for (const wheel of this.wheels) {
      const axleLoad = wheel.front ? frontLoad + .44 * downforce : car.mass * gravity - frontLoad + .56 * downforce;
      const rollSplit = wheel.front ? .55 : .45;
      const track = wheel.front ? this.frontTrack : this.rearTrack;
      const sideLoad = clamp(rollMoment * rollSplit / track, -axleLoad * .48, axleLoad * .48);
      wheel.load = axleLoad * .5 - wheel.side * sideLoad;

      const f = longitudinal - this.yaw * wheel.x;
      const l = lateral + this.yaw * wheel.y;
      const stiffness = lateralStiffness(wheel.front, this.compound);
      const surface = course.surface(this.x + forward.x * wheel.y + right.x * wheel.x, this.z + forward.z * wheel.y + right.z * wheel.x);
      const peak = this.compound.mu * surface.grip * wheel.load * (wheel.front ? 1 : car.rearGrip ?? 1) *
        (wheel.load / (car.mass * gravity / 4)) ** -.09;

      const driveFraction = car.drive === 'AWD' ? (wheel.front ? .21 : .29) : wheel.front === (car.drive === 'FWD') ? .5 : 0;
      const driveTorque = force * driveFraction * car.tire;
      const serviceTorque = brakes ? brakeTorquePerWheel * (wheel.front ? brakes.frontBias : 1 - brakes.frontBias) :
        this.brakePressure * car.mass * (wheel.front ? 1.11 : .68);
      const brakeTorque = serviceTorque + (input.handbrake && !wheel.front ? car.mass * 1.27 : 0);
      const drivenOmega = wheel.omega + driveTorque * dt / wheelInertia;
      const brakeStep = brakeTorque * dt / wheelInertia;
      const nextOmega = move(drivenOmega, 0, brakeStep);
      // Ackermann geometry gives the inside front wheel a tighter radius.
      const tangent = Math.tan(this.steer);
      const requested = wheel.front ? Math.atan(tangent / (1 - wheel.x * tangent / car.wheelbase)) : 0;
      wheel.angle = this.stability
        ? gripSteeringAngle(requested, f, l, (brakes ? wheel.omega : nextOmega) * car.tire, stiffness, rearGripFactor)
        : requested;
      const sin = Math.sin(wheel.angle);
      const cos = Math.cos(wheel.angle);
      const wheelF = f * cos + l * sin;
      const wheelL = l * cos - f * sin;
      let fx, fy;
      if (brakes) {
        const contact = solveFormulaContact(wheelF, wheelL, stiffness, peak, drivenOmega, brakeStep,
          car.tire, car.tire * dt / wheelInertia, dt / car.mass);
        ({ fx, fy, omega: wheel.omega, demand: wheel.demand } = contact);
      } else {
        const slip = nextOmega * car.tire - wheelF;
        const slipAngle = Math.atan2(wheelL, Math.max(2.4, Math.abs(wheelF)));
        const longDemand = longitudinalDemand(slip, wheelF);
        const sideDemand = -slipAngle * stiffness;
        wheel.demand = Math.hypot(longDemand, sideDemand);
        const fade = 1 - (wheel.front ? .22 : .18) * Math.tanh(Math.max(0, wheel.demand - peakTireDemand) * .85);
        const scale = peak * fade / Math.max(1, wheel.demand);
        const matchingForce = slip / (dt * (car.tire ** 2 / wheelInertia + 1 / car.mass));
        fx = clamp(longDemand * scale, Math.min(0, matchingForce), Math.max(0, matchingForce));
        fy = sideDemand * scale;
        wheel.omega = nextOmega - fx * car.tire * dt / wheelInertia;
        if (brakeTorque && Math.abs(nextOmega) < .01) wheel.omega = move(wheel.omega, 0, brakeStep);
      }
      wheel.spin = (wheel.spin + wheel.omega * dt) % (2 * Math.PI);
      wheel.grip = Math.hypot(fx, fy) / peak;

      const along = fx * cos - fy * sin - clamp(wheelF, -1, 1) * surface.drag * wheel.load;
      const across = fx * sin + fy * cos;
      totalF += along;
      longitudinalTireForce += along;
      totalL += across;
      moment += wheel.y * across - wheel.x * along;
    }

    const ax = totalF / car.mass;
    const ay = totalL / car.mass;
    this.longitudinalTireAcceleration = longitudinalTireForce / car.mass;
    this.ax += (ax - this.ax) * Math.min(1, dt * 11);
    this.ay += (ay - this.ay) * Math.min(1, dt * 11);
    // Damped chassis movement follows the load transfer without snapping on weight changes.
    this.pitchRate += ((this.ax * .0039 - this.bodyPitch) * 101 - this.pitchRate * 14) * dt;
    this.rollRate += ((this.ay * .0052 - this.bodyRoll) * 86 - this.rollRate * 12) * dt;
    this.bodyPitch += this.pitchRate * dt;
    this.bodyRoll += this.rollRate * dt;
    this.vx += (forward.x * ax + right.x * ay) * dt;
    this.vz += (forward.z * ax + right.z * ay) * dt;
    this.yaw += (moment / this.yawInertia - this.yaw * .15) * dt;
    this.heading += this.yaw * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    course.constrain(this);
    this.speed = Math.hypot(this.vx, this.vz);
  }
}
