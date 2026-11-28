import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drivingMode, selectMode, stuntPhysics } from '../src/arcade.js';
import { steeringCurve } from '../src/bindings.js';
import * as circuit from '../src/course.js';
import { discardStaleInputs } from '../src/input-queue.js';
import { cars, compounds, Vehicle } from '../src/physics.js';
import { decodeCommand, encodeCommand, physicsState, restoreState } from '../src/prediction.js';
import { neutralInput, vehicleState } from '../src/network-state.js';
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

test('stunt mode jumps, rolls, boosts and lands, retaining replay state', () => {
  const vehicle = new Vehicle(cars[0], compounds[0], circuit.start);
  vehicle.step({ ...neutralInput, jump: true, boost: true }, circuit.course);
  assert.equal(vehicle.airHeight, 0);
  assert.equal(vehicle.boost, 100);
  assert.equal(drivingMode, 'race');

  selectMode('stunt');
  try {
    const input = { ...neutralInput, jump: true, boost: true, pitch: 0, roll: 1, freeRoll: true };
    const wire = encodeCommand(input, 'auto', true, 0);
    assert.equal(decodeCommand(wire).freeRoll, true);
    vehicle.step(input, circuit.course);
    for (let i = 0; i < 25; i++) vehicle.step({ ...input, jump: false }, circuit.course);
    assert.ok(vehicle.airHeight > .45);
    assert.ok(vehicle.airRoll < 0);
    assert.ok(vehicle.boost < 100 && vehicle.speed > 1);
    vehicle.step({ ...input, steer: .8 }, circuit.course);
    assert.equal(vehicle.airJumps, 2);
    assert.ok(vehicle.flipTimer > 0 && vehicle.flipRoll < 0);
    const restored = new Vehicle(cars[0], compounds[0], circuit.start);
    restoreState(restored, { ...vehicleState(vehicle), physics: physicsState(vehicle) });
    assert.equal(restored.flipTimer, vehicle.flipTimer);
    assert.ok(Math.abs(restored.airHeight - vehicle.airHeight) < .001);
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

test('the server acknowledges stale inputs and keeps only the recent controls after a burst', () => {
  const peer = { queue: Array.from({ length: 90 }, (_, i) => ({ sequence: i + 1 })), inputAck: 0 };
  discardStaleInputs(peer);
  assert.equal(peer.inputAck, 78);
  assert.equal(peer.queue.length, 12);
  assert.equal(peer.queue[0].sequence, 79);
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
