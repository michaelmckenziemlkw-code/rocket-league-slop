import { course } from './course.js';
import { drivingMode, fly, resetAir, stuntPhysics } from './arcade.js';
export { cars, compounds } from './catalog.js';

export const stepTime = 1 / 120;
const g = 9.81;
export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(x, max));
const approach = (a, b, d) => a + clamp(b - a, -d, d);
const neutral = { steer: 0, gas: 0, brake: 0, slide: 0, pitch: 0, roll: 0 };

// Forces are evaluated in the contact frame. Solve longitudinal force and
// angular velocity together, including static braking at zero wheel speed.
function contact(w, forward, sideways, torque, brake, radius, dt, stiffness) {
  const scale = Math.max(2.6, Math.abs(forward));
  const impulse = dt / w.inertia;
  const free = w.omega + impulse * torque;
  const lateral = -Math.atan2(sideways, scale) * stiffness * (w.front ? 9.8 : 11.2);
  let lo = -w.grip,
    hi = w.grip,
    fx = 0,
    fy = 0;
  for (let j = 0; j < 17; j++) {
    fx = (lo + hi) * 0.5;
    w.omega = approach(free - impulse * radius * fx, 0, brake * impulse);
    w.slip = (w.omega * radius - forward) / scale;
    const longitudinal = w.slip * 12 * stiffness;
    const d = (w.demand = Math.hypot(longitudinal, lateral));
    const peak = w.grip * (1 - 0.22 * clamp((d - 1.6) / 4));
    const k = peak / Math.pow(1 + d ** 4, 0.25);
    fy = lateral * k;
    if (longitudinal * k > fx) lo = fx;
    else hi = fx;
  }
  w.spin = (w.spin + w.omega * dt) % (Math.PI * 2);
  return [Math.abs(fx) < 0.2 ? 0 : fx, fy];
}

export class Vehicle {
  constructor(spec, compound, start, tuning = {}) {
    this.spec = spec;
    this.compound = compound;
    this.setup = tuning;
    this.reset(start);
  }
  reset({ x, z, heading }) {
    resetAir(this);
    Object.assign(this, {
      x,
      z,
      heading,
      vx: 0,
      vz: 0,
      yaw: 0,
      speed: 0,
      ax: 0,
      ay: 0,
      steer: 0,
      throttle: 0,
      braking: false,
      gear: 1,
      rpm: 1000,
      shiftTime: 0,
      reverseReady: true,
      jet: false,
      bodyPitch: 0,
      bodyRoll: 0,
      pitchRate: 0,
      rollRate: 0,
      heave: 0,
    });
    const s = this.spec;
    this.redline = s.power > 800 ? 13200 : s.body === 'formula' ? 8500 : 7800;
    this.wheels = Array.from({ length: 4 }, (_, i) => ({
      front: i < 2,
      side: i % 2 ? 1 : -1,
      omega: 0,
      spin: 0,
      angle: 0,
      slip: 0,
      inertia: s.mass * 0.009 * s.tire ** 2,
      load: (s.mass * g * (i < 2 ? s.loadFront : 1 - s.loadFront)) / 2,
      demand: 0,
      grip: 0,
      travel: 0,
      rate: 0,
    }));
  }
  shift(dir) {
    if (this.shiftTime > 0 || this.gear < 1) return;
    const gear = clamp(this.gear + dir, 1, this.spec.gears.length);
    if (gear !== this.gear && this.speed * 3.6 < this.spec.gears[gear - 1] * 1.05) {
      this.gear = gear;
      this.shiftTime = this.spec.body === 'formula' ? 0.064 : 0.16;
    }
  }
  step(input = {}, road = course) {
    const u = { ...neutral, ...input },
      dt = stepTime;
    const s = this.spec,
      c = this.compound,
      t = this.setup,
      m = s.mass,
      L = s.wheelbase;
    const sin = Math.sin(this.heading),
      cos = Math.cos(this.heading);
    const f = this.vx * sin - this.vz * cos,
      r = this.vx * cos + this.vz * sin;
    if (u.brake < 0.02) this.reverseReady = true;
    if (f > 1 || u.gas > 0.02) this.reverseReady = false;
    if (u.brake > 0.02 && this.reverseReady && f < 0.5) this.gear = -1;
    if (this.gear < 0 && u.gas > 0.02 && f > -0.5) this.gear = 1;
    const reverse = this.gear < 0;
    const brake = reverse ? u.gas : u.brake;
    this.braking = brake > 0.02;
    this.throttle = approach(this.throttle, reverse ? u.brake : u.gas, dt * 11);
    const top = (reverse ? 47 : s.gears[this.gear - 1]) / 3.6;
    const frontShare = s.drive === 'FWD' ? 1 : s.drive === 'AWD' ? 0.44 : 0;
    const ws = this.wheels;
    const driven =
      (frontShare * (ws[0].omega + ws[1].omega) + (1 - frontShare) * (ws[2].omega + ws[3].omega)) *
      s.tire *
      0.5;
    const fraction = Math.abs(driven) / top;
    this.rpm = approach(
      this.rpm,
      clamp(fraction, 0.13 + 0.14 * this.throttle, 1.035) * this.redline,
      dt * 36000,
    );
    this.shiftTime = Math.max(0, this.shiftTime - dt);
    if (!reverse && t.transmission !== 'manual') {
      if (f > top * 0.905) this.shift(1);
      else if (this.gear > 1 && f < (s.gears[this.gear - 2] * 0.74) / 3.6) this.shift(-1);
    }
    if (drivingMode === 'stunt' && fly(this, u, dt)) return this.move(road, dt);
    const aero = (s.aero ?? 0.09) * this.speed ** 2;
    const peakMu = c.mu * (s.power > 800 ? 1.26 : 1);
    let target = u.steer * (s.steerLock ?? 0.64);
    if (t.stability && f > 3) {
      const slip = Math.atan2(r + this.yaw * L * (1 - s.loadFront), f);
      const budget = (0.13 / c.stiffness) * Math.sqrt(1 - 0.7 * brake * brake);
      target = clamp(target, Math.min(0, slip - budget), Math.max(0, slip + budget));
    }
    this.steer = approach(this.steer, target, dt * (Math.abs(target) < Math.abs(this.steer) ? 3.7 : 2.1));
    const rev = this.rpm / this.redline;
    const engine = ((s.power * 745.7) / top) * (1.16 - 0.58 * (rev - 0.68) ** 2);
    const drive = (reverse ? -1 : 1) * engine * (this.shiftTime || fraction > 1.015 ? 0 : this.throttle);
    const normal = m * g + aero;
    const bias = clamp((t.bias ?? (s.brakes?.frontBias ?? 0.62) * 100) / 100, 0.45, 0.8);
    const frontLoad = clamp(
      s.loadFront * m * g + aero * (s.loadFront - 0.035) - (m * this.ax * s.center) / L,
      normal * 0.04,
      normal * 0.96,
    );
    const deltaOmega = [ws[1].omega - ws[0].omega, ws[3].omega - ws[2].omega];
    let longitudinal = 0,
      lateral = 0,
      moment = 0;
    for (let i = 0; i < 4; i++) {
      const w = ws[i],
        front = w.front;
      const track = (s.track ?? s.width - 0.23) + (front ? (t.front ?? 0) : (t.rear ?? 0));
      const x = w.side * track * 0.5,
        y = L * ((front ? 1 : 0) - s.loadFront);
      w.angle = front ? Math.atan2(L * Math.tan(this.steer), L - x * Math.tan(this.steer)) : 0;
      const cs = Math.cos(w.angle),
        sn = Math.sin(w.angle);
      const along = f - this.yaw * x,
        across = r + this.yaw * y;
      const a = along * cs + across * sn,
        b = across * cs - along * sn;
      const surface = road.surface(this.x + cos * x + sin * y, this.z + sin * x - cos * y);
      w.curb = surface.drag === 0.028;
      const axle = front ? frontLoad : normal - frontLoad;
      const staticWeight = m * g * (front ? s.loadFront : 1 - s.loadFront) * 0.5;
      const transfer = ((m * this.ay * s.center) / track) * (front ? s.loadFront + 0.04 : 0.96 - s.loadFront);
      const load = clamp(axle * 0.5 - w.side * transfer, 0, axle);
      // Damped sprung corner, solved in displacement relative to static sag.
      const hz = s.body === 'formula' ? 27 : 16;
      const springRate = (staticWeight / g) * hz ** 2;
      w.rate +=
        dt * (((load - staticWeight) / springRate) * hz ** 2 - hz ** 2 * w.travel - 1.65 * hz * w.rate);
      w.travel = clamp(w.travel + w.rate * dt, -0.14, 0.14);
      w.load = Math.max(0, staticWeight + springRate * (w.travel + (1.65 * w.rate) / hz));
      const sensitivity = clamp(1 - 0.065 * (w.load / staticWeight - 1), 0.76, 1.12);
      w.grip = w.load * peakMu * surface.grip * sensitivity * (front ? 1 : (s.rearGrip ?? 1.07));
      const share = front ? frontShare : 1 - frontShare;
      const diff = clamp(-w.side * deltaOmega[front ? 0 : 1] * 12, -380, 380);
      const tc = t.tc !== false ? clamp(1 - 4 * (Math.abs(w.slip) - 0.105), 0.07, 1) : 1;
      const torque = share * (drive * 0.5 * s.tire * tc + diff);
      const abs =
        t.abs !== false && Math.abs(a) > 3 ? clamp(1 - 6 * (-w.slip * Math.sign(a) - 0.085), 0.02, 1) : 1;
      const service = brake * abs * (front ? bias : 1 - bias) * m * (s.brakes?.forcePerMass ?? 15) * 0.5;
      const [traction, side] = contact(
        w,
        a,
        b,
        torque,
        (service + (front ? 0 : u.slide * m * 9)) * s.tire,
        s.tire,
        dt,
        c.stiffness,
      );
      const pull = traction * cs - side * sn - surface.drag * w.load * Math.tanh(along);
      const push = traction * sn + side * cs;
      longitudinal += pull;
      lateral += push;
      moment += push * y - pull * x;
    }
    this.ax = longitudinal / m;
    this.ay = lateral / m;
    const grade = road.grade(this.x, this.z);
    const drag = ((s.drag ?? 0.405) * this.speed) / m;
    const boost = this.jet ? stuntPhysics.groundBoost : 0;
    this.vx +=
      dt *
      ((this.ax + boost) * sin + this.ay * cos - drag * this.vx - g * (grade?.slope ?? 0) * (grade?.nz ?? 0));
    this.vz +=
      dt *
      (-(this.ax + boost) * cos +
        this.ay * sin -
        drag * this.vz +
        g * (grade?.slope ?? 0) * (grade?.nx ?? 0));
    this.yaw += (dt * moment) / (m * (L * L + s.width ** 2) * 0.128);
    this.heading = (this.heading + dt * this.yaw) % (Math.PI * 2);
    const [fl, fr, rl, rr] = ws.map((w) => w.travel);
    this.bodyPitch = (rl + rr - fl - fr) / (2 * L);
    this.bodyRoll = (fl + rl - fr - rr) / (2 * s.width);
    this.heave = (fl + fr + rl + rr) / 4;
    if (!u.gas && !u.brake && this.speed < 0.013 && Math.abs(grade?.slope ?? 0) < 0.014) {
      this.vx = this.vz = this.yaw = 0;
      for (const w of ws) w.omega = 0;
    }
    this.move(road, dt);
  }
  move(road, dt) {
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    road.constrain(this);
    this.speed = Math.hypot(this.vx, this.vz);
  }
}
