import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SpinDetector } from '../src/spin-detector.js';

const dt = 1 / 120;

function drive(detector, frames, headingAt, travelAt = () => 0, airHeight = 0) {
  let spins = 0;
  for (let frame = 0; frame < frames; frame++) {
    const travel = travelAt(frame);
    const sample = { heading: headingAt(frame), vx: 8 * Math.sin(travel), vz: -8 * Math.cos(travel), airHeight };
    spins += Number(detector.step(sample, dt));
  }
  return spins;
}

test('signals one spin when a forward-moving car swings around and slides backwards', () => {
  for (const direction of [-1, 1]) {
    const detector = new SpinDetector();
    const start = 3.05;
    const heading = frame => start + direction * Math.PI * Math.min(frame / 88, 1);
    assert.equal(drive(detector, 30, () => start, () => start), 0);
    assert.equal(drive(detector, 120, heading, () => start + .25), 1);
    assert.equal(drive(detector, 120, () => heading(120), () => start + .25), 0);
  }
});

test('ignores reversing from a stop and a U-turn with the car pointed into the turn', () => {
  const detector = new SpinDetector();
  assert.equal(drive(detector, 120, () => Math.PI), 0);
  const turn = frame => Math.PI * frame / 119;
  assert.equal(drive(detector, 30, () => 0), 0);
  assert.equal(drive(detector, 120, turn, turn), 0);
});

test('catches a spin where the car almost stops before it can slide backwards', () => {
  const detector = new SpinDetector();
  drive(detector, 30, () => 0);
  assert.equal(drive(detector, 85, frame => 2.7 * frame / 85), 0);
  let detected = false;
  for (let frame = 0; frame < 10; frame++) {
    detected ||= detector.step({ heading: Math.PI, vx: 0, vz: -.9, airHeight: 0 }, dt);
  }
  assert.ok(detected);
});

test('clears the approach when resetting or leaving the ground', () => {
  const detector = new SpinDetector();
  drive(detector, 30, () => 0);
  detector.reset();
  assert.equal(drive(detector, 120, () => Math.PI), 0);
  drive(detector, 30, () => 0);
  assert.equal(drive(detector, 120, frame => Math.PI * frame / 119, () => 0, .2), 0);
  assert.equal(drive(detector, 120, () => Math.PI), 0);
});
