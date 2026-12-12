import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars, compounds, Vehicle } from '../src/physics.js';
import { finish, samples } from '../src/course.js';
import { GhostLap, sampleGhost, validGhost } from '../src/ghost-lap.js';

const dt = 1000 / 120;
const pointAt = (offset) =>
  samples[(((finish.index + offset) % samples.length) + samples.length) % samples.length];

test('records a timed full lap and reproduces its path from the start to the finish line', () => {
  const car = cars[0];
  const tire = compounds[1];
  const vehicle = new Vehicle(car, tire, pointAt(-5));
  const recorder = new GhostLap(vehicle, { car: car.name, tire: tire.name, front: 0.05, rear: 0 });
  assert.equal(recorder.playbackMs, null);
  let saved;
  for (let i = -4; i <= samples.length + 1 && !saved; i++) {
    Object.assign(vehicle, pointAt(i));
    vehicle.airHeight = 0.5;
    vehicle.wheels[0].angle = 0.12;
    saved = recorder.step(vehicle, dt);
  }
  assert.ok(validGhost(saved));
  assert.equal(saved.elapsedMs, Math.round(samples.length * dt));
  assert.equal(saved.tire, tire.name);
  assert.equal(saved.front, 0.05);
  assert.equal(sampleGhost(saved, -1, vehicle), false);
  assert.equal(sampleGhost(saved, 0, vehicle), true);
  assert.ok(Math.hypot(vehicle.x - finish.x, vehicle.z - finish.z) < 0.001);
  assert.equal(sampleGhost(saved, (samples.length * dt) / 2, vehicle), true);
  const middle = pointAt(Math.round(samples.length / 2));
  assert.ok(Math.hypot(vehicle.x - middle.x, vehicle.z - middle.z) < 2);
  assert.equal(vehicle.airHeight, 0.5);
  assert.ok(Math.abs(vehicle.wheels[0].angle - 0.12) < 0.001);
  assert.equal(sampleGhost(saved, saved.elapsedMs + 10, vehicle), false);
});

test('an interrupted lap and a shortcut produce no recording', () => {
  const vehicle = new Vehicle(cars[0], compounds[0], pointAt(-2));
  const recorder = new GhostLap(vehicle, {});
  for (const offset of [-1, 0, 1, 2, samples.length - 2, samples.length - 1, 0, 1]) {
    Object.assign(vehicle, pointAt(offset));
    assert.equal(recorder.step(vehicle, dt), null);
  }
});

test('sector delta is measured on the same plane even when the cars use different lines', async () => {
  const { Splits } = await import('../src/splits.js');
  const v = new Vehicle(cars[5], compounds[0], pointAt(-2));
  const clock = new GhostLap(v, {});
  let record;
  for (let i = -1; i <= samples.length; i++) {
    Object.assign(v, pointAt(i));
    record = clock.step(v, dt);
  }
  const splits = new Splits(record);
  for (let i = 0; i < samples.length; i++) splits.observe(pointAt(i), dt * i);
  assert.equal(splits.next, 47);
  assert.ok(Math.abs(splits.delta) < 2);
});
