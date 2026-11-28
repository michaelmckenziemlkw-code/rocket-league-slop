import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drivingMode, selectMode, stuntPhysics } from '../src/arcade.js';
import { steeringCurve } from '../src/bindings.js';
import * as circuit from '../src/course.js';
import { cars, compounds, Vehicle } from '../src/physics.js';
import { neutralInput } from '../src/network-state.js';
import { Rival } from '../src/rival.js';

test('Spa is a full GP loop with a height profile and driveable AI line', () => {
  circuit.selectTrack('spa');
  try {
    assert.ok(Math.abs(circuit.lapLength - 7004) < 15);
    assert.equal(circuit.finish.index, 0);
    const heights = circuit.samples.map(point => point.y);
    assert.ok(Math.max(...heights) - Math.min(...heights) > 95);
    const bot = new Rival('hard', cars.at(-1));
    for (let i = 0; i < 45000 && bot.progress < circuit.samples.length; i++) {
      bot.step();
      assert.ok(circuit.nearest(bot.vehicle.x, bot.vehicle.z).distance < 5.8);
    }
    assert.ok(bot.progress >= circuit.samples.length);
  } finally {
    circuit.selectTrack('blackridge');
  }
});

test('Spa Bus Stop has paved runoff and a barrier beyond the end of the escape route', () => {
  circuit.selectTrack('spa');
  try {
    const approach = circuit.samples[3290];
    const vehicle = new Vehicle(cars[5], compounds[0], approach);
    const place = distance => {
      const x = approach.x + distance * Math.sin(approach.heading);
      const z = approach.z - distance * Math.cos(approach.heading);
      vehicle.x = x;
      vehicle.z = z;
      circuit.course.constrain(vehicle);
      return { x, z, deflection: Math.hypot(vehicle.x - x, vehicle.z - z) };
    };
    const open = place(47);
    assert.equal(open.deflection, 0);
    assert.equal(circuit.course.surface(open.x, open.z).grip, 1);
    assert.ok(place(58).deflection > 1);
    const point = circuit.nearest(open.x, open.z).point;
    assert.equal(circuit.barrierDistance(point, 1), circuit.wallDistance);
  } finally {
    circuit.selectTrack('blackridge');
  }
});

test('stunt mode jumps, rolls, boosts and lands', () => {
  const vehicle = new Vehicle(cars[0], compounds[0], circuit.start);
  vehicle.step({ ...neutralInput, jump: true, boost: true }, circuit.course);
  assert.equal(vehicle.airHeight, 0);
  assert.equal(vehicle.boost, 100);
  assert.equal(drivingMode, 'race');

  selectMode('stunt');
  try {
    const input = { ...neutralInput, jump: true, boost: true, pitch: 0, roll: 1, freeRoll: true };
    vehicle.step(input, circuit.course);
    for (let i = 0; i < 25; i++) vehicle.step({ ...input, jump: false }, circuit.course);
    assert.ok(vehicle.airHeight > .45);
    assert.ok(vehicle.airRoll < 0);
    assert.ok(vehicle.boost < 100 && vehicle.speed > 1);
    vehicle.step({ ...input, steer: .8 }, circuit.course);
    assert.equal(vehicle.airJumps, 2);
    assert.ok(vehicle.flipTimer > 0 && vehicle.flipRoll < 0);
    for (let i = 0; i < 350; i++) vehicle.step(neutralInput, circuit.course);
    assert.equal(vehicle.airHeight, 0);
    assert.equal(vehicle.airJumps, 0);
  } finally {
    selectMode('race');
  }
});

test('steering preserves full travel while reducing small stick inputs', () => {
  assert.equal(steeringCurve(0), 0);
  assert.equal(steeringCurve(1), 1);
  assert.equal(steeringCurve(-1), -1);
  assert.ok(steeringCurve(.5) < .5);
  assert.equal(steeringCurve(-.5), -steeringCurve(.5));
});

test('a softer brake curve lowers partial brake pressure and preserves full braking and reverse', () => {
  const dry = { surface: () => ({ grip: 1, drag: .014 }), constrain() {} };
  const spec = cars.at(-2);
  const spawn = { x: 0, z: 0, heading: 0 };
  const drive = (pedal, curve, speed = 20) => {
    const vehicle = new Vehicle(spec, compounds[1], spawn);
    vehicle.vz = -speed;
    for (const wheel of vehicle.wheels) wheel.omega = speed / spec.tire;
    for (let i = 0; i < 24; i++) {
      vehicle.step({ ...neutralInput, reverse: pedal, brake: steeringCurve(pedal, curve) }, dry);
    }
    return vehicle;
  };
  const linear = drive(.5, 0);
  const softened = drive(.5, 1);
  assert.equal(linear.brakePressure, .5);
  assert.equal(softened.brakePressure, .125);
  assert.ok(softened.speed > linear.speed);
  assert.equal(drive(1, 0).brakePressure, drive(1, 1).brakePressure);
  assert.equal(drive(.5, 1, 0).gear, -1);
  assert.equal(drive(.5, 1, 0).speed, drive(.5, 0, 0).speed);
});

test('published stunt acceleration and angular speed are applied in the simulation', () => {
  selectMode('stunt');
  try {
    const dry = { surface: () => ({ grip: 1, drag: 0 }), constrain() {} };
    const a = new Vehicle(cars[0], compounds[0], circuit.start);
    a.step({ ...neutralInput, boost: true }, dry);
    assert.ok(Math.abs(a.speed * 120 - stuntPhysics.groundBoost) < 1e-7);
    const b = new Vehicle(cars[0], compounds[0], { x: 0, z: 0, heading: 0 });
    b.step({ ...neutralInput, jump: true, boost: true }, dry);
    assert.ok(Math.abs(b.speed * 120 - stuntPhysics.airBoost) < 1e-7);
    const firstTick = stuntPhysics.jumpImpulse + (stuntPhysics.jumpHoldAcceleration - stuntPhysics.gravity - stuntPhysics.stickyAcceleration) / 120;
    assert.ok(Math.abs(b.airVy - firstTick) < 1e-7);
    for (let i = 0; i < 25; i++) b.step({ ...neutralInput, jump: true, roll: 1 }, dry);
    assert.ok(Math.abs(Math.abs(b.airRollRate) - 5.5) < 1e-7);
    assert.ok(Math.abs(b.jumpHoldTime - .20) < 1e-7);
  } finally { selectMode('race'); }
});

test('formula cars hold a moderate fast turn without the rear spinning out', () => {
  const dry = { surface: () => ({ grip: 1, drag: .014 }), constrain() {} };
  for (const car of cars.slice(-2)) {
    const v = new Vehicle(car, compounds[1], { x: 0, z: 0, heading: 0 });
    v.vz = -49;
    v.wheels.forEach(wheel => { wheel.omega = 49 / car.tire; });
    v.selectedGear = car.gears.findIndex(limit => 49 * 3.6 < limit * .88) + 1 || car.gears.length;
    for (let i = 0; i < 158; i++) {
      v.step({ ...neutralInput, throttle: .7, steer: i < 122 ? .29 : 0 }, dry);
      const front = v.vx * Math.sin(v.heading) - v.vz * Math.cos(v.heading);
      const side = v.vx * Math.cos(v.heading) + v.vz * Math.sin(v.heading);
      assert.ok(Math.abs(Math.atan2(side, front)) < .22);
    }
  }
});

test('locked front tires give up turn-in until the brake pedal is released', () => {
  const dry = { surface: () => ({ grip: 1, drag: .014 }), constrain() {} };
  const spec = cars.at(-2);
  const entry = brake => {
    const vehicle = new Vehicle(spec, compounds[1], { x: 0, z: 0, heading: 0 }, 'auto', { stability: false });
    vehicle.vz = -120 / 3.6;
    for (const wheel of vehicle.wheels) wheel.omega = -vehicle.vz / spec.tire;
    for (let i = 0; i < 66; i++) vehicle.step({ ...neutralInput, reverse: 1 }, dry);
    for (let i = 0; i < 48; i++) vehicle.step({ ...neutralInput, reverse: brake, steer: .35 }, dry);
    return vehicle;
  };
  const locked = entry(1);
  const released = entry(0);
  assert.ok(locked.wheels[0].omega * spec.tire < locked.speed * .1);
  assert.ok(released.wheels[0].omega * spec.tire > released.speed * .7);
  assert.ok(released.heading > locked.heading + .09);
});

test('light braking loads the front tires while both axles keep rolling below peak slip', () => {
  const dry = { surface: () => ({ grip: 1, drag: .014 }), constrain() {} };
  for (const spec of cars.slice(-2)) {
    const moving = () => {
      const vehicle = new Vehicle(spec, compounds[1], { x: 0, z: 0, heading: 0 });
      vehicle.vz = -110 / 3.6;
      for (const wheel of vehicle.wheels) wheel.omega = -vehicle.vz / spec.tire;
      return vehicle;
    };
    const braking = moving();
    const coasting = moving();
    for (let i = 0; i < 8; i++) {
      braking.step({ ...neutralInput, reverse: .32 }, dry);
      coasting.step(neutralInput, dry);
    }
    assert.ok(braking.wheels[0].load > coasting.wheels[0].load + 100);
    assert.ok(braking.wheels[2].load < coasting.wheels[2].load - 100);
    assert.ok(braking.wheels.every(wheel => wheel.omega * spec.tire > braking.speed * .9));
    assert.ok(braking.wheels.every(wheel => wheel.demand < 1));
  }
});

test('the formula brake stays a brake through a stop, then reverses on a fresh press', () => {
  const dry = { surface: () => ({ grip: 1, drag: .014 }), constrain() {} };
  for (const spec of cars.slice(-2)) {
    const vehicle = new Vehicle(spec, compounds[0], { x: 0, z: 0, heading: 0 });
    vehicle.vz = -8;
    for (const wheel of vehicle.wheels) wheel.omega = 8 / spec.tire;
    for (let i = 0; i < 360; i++) vehicle.step({ ...neutralInput, reverse: 1 }, dry);
    assert.ok(vehicle.speed < .02);
    assert.equal(vehicle.gear, 1);
    assert.ok(vehicle.braking);
    vehicle.step(neutralInput, dry);
    for (let i = 0; i < 45; i++) vehicle.step({ ...neutralInput, reverse: 1 }, dry);
    assert.equal(vehicle.gear, -1);
    assert.ok(vehicle.vz > .5);
  }
});
