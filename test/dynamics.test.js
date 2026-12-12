import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cars, compounds, Vehicle } from '../src/physics.js';
import { selectMode } from '../src/arcade.js';
const road = { surface: () => ({ grip: 1, drag: 0.014 }), grade: () => null, constrain() {} };
const start = { x: 0, z: 0, heading: 0 };
function run(v, n, u) {
  for (let i = 0; i < n; i++) v.step(u, road);
}
function stop(s, c, abs) {
  const v = new Vehicle(s, c, start, { abs });
  for (let i = 0; i < 1300 && v.speed < 100 / 3.6; i++) v.step({ gas: 1 }, road);
  assert.ok(v.speed >= 100 / 3.6);
  const z = v.z,
    front = v.wheels[0].load;
  run(v, 20, { brake: 1 });
  assert.ok(v.wheels[0].load > front);
  assert.ok(v.braking);
  run(v, 690, { brake: 1 });
  assert.ok(Math.abs(v.x) < 0.001);
  assert.ok(v.speed < 0.005);
  assert.equal(v.gear, 1);
  return z - v.z;
}
for (const s of cars)
  test(s.name + ' straight-line braking, load transfer, ABS and grip', () => {
    const sport = stop(s, compounds[0], true);
    assert.ok(sport < stop(s, compounds[0], false));
    assert.ok(sport > stop(s, compounds[1], true));
  });
test('manual shifting, steering geometry and handbrake without stop lamps', () => {
  const v = new Vehicle(cars[5], compounds[1], start, { transmission: 'manual' });
  run(v, 480, { gas: 1 });
  assert.equal(v.gear, 1);
  v.shift(1);
  assert.equal(v.gear, 2);
  run(v, 45, { steer: 0.12 });
  assert.ok(v.wheels[0].load > v.wheels[1].load);
  assert.ok(v.wheels[0].angle < v.wheels[1].angle);
  assert.ok(v.yaw > 0);
  run(v, 18, { slide: 1 });
  assert.equal(v.braking, false);
});
test('jump and held boost, directional dodge and recovery are confined to stunt mode', () => {
  const v = new Vehicle(cars[1], compounds[0], start);
  run(v, 16, { jump: 1, boost: 1 });
  assert.equal(v.airHeight, 0);
  selectMode('stunt');
  run(v, 18, { jump: 1, boost: 1 });
  assert.ok(v.airHeight > 0);
  assert.ok(v.boost < 100);
  run(v, 2, {});
  run(v, 11, { jump: 1, pitch: 1 });
  assert.ok(v.airPitch < -0.9);
  run(v, 480, {});
  assert.equal(v.airHeight, 0);
  selectMode('race');
});
