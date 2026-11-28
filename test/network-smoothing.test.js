import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gridSpawn, vehicleState } from '../src/network-state.js';
import { drawRemote, poseOf, PoseSmoothing, sampleRemote } from '../src/network-smoothing.js';
import { LocalPrediction, physicsState } from '../src/prediction.js';
import { cars, compounds, Vehicle } from '../src/physics.js';

const makeCar = () => new Vehicle(cars[0], compounds[0], gridSpawn(0));

function snapshot(car, time, inputAck = 0) {
  return { time, state: { ...vehicleState(car), physics: physicsState(car), inputAck } };
}

test('remote cars interpolate between snapshots and stop after the 150 ms forecast', () => {
  const car = makeCar();
  const remote = makeCar();
  car.vz = -30;
  car.yaw = .5;
  const first = snapshot(car, 1000);
  car.z -= 1.2;
  const latest = snapshot(car, 1040);
  const frames = [first, latest];
  assert.equal(sampleRemote(remote, frames, 1020), false);
  assert.ok(Math.abs(remote.z - (latest.state.motion[1] + .6)) < .001);
  assert.equal(sampleRemote(remote, frames, 1140), true);
  assert.ok(Math.abs(remote.z - (latest.state.motion[1] - 3)) < .001);
  const angle = remote.heading;
  sampleRemote(remote, frames, 1190);
  assert.ok(Math.abs(remote.z - (latest.state.motion[1] - 4.5)) < .001);
  assert.ok(Math.abs(remote.heading - angle - .025) < .001);
  const held = poseOf(remote);
  sampleRemote(remote, frames, 3000);
  assert.deepEqual(poseOf(remote), held);
});

test('a fresh snapshot eases a small error after extrapolation', () => {
  const car = makeCar();
  car.vz = -10;
  const peer = {
    vehicle: makeCar(),
    frames: [snapshot(car, 1000)],
    smoothing: new PoseSmoothing(),
  };
  drawRemote(peer, 1100, 2000);
  const before = poseOf(peer.vehicle);
  car.z -= .2;
  car.vz = 0;
  peer.frames.push(snapshot(car, 1100));
  drawRemote(peer, 1100, 2010);
  assert.deepEqual(poseOf(peer.vehicle), before);
  drawRemote(peer, 1160, 2070);
  assert.ok(Math.abs(peer.vehicle.z - (before.z + .4)) < .001);
  drawRemote(peer, 1220, 2130);
  assert.ok(Math.abs(peer.vehicle.z - car.z) < .001);
});

test('local reconciliation immediately updates physics and smooths only the rendered pose', () => {
  const car = makeCar();
  const authoritative = makeCar();
  const client = new LocalPrediction();
  authoritative.z -= .8;
  const before = poseOf(car);
  client.reconcile(car, snapshot(authoritative, 0).state, false, 1000);
  assert.ok(Math.abs(car.z - authoritative.z) < .001);
  assert.deepEqual(poseOf(client.renderPose(car, 1000)), before);
  assert.ok(Math.abs(client.renderPose(car, 1060).z - (before.z - .4)) < .001);
  assert.equal(client.renderPose(car, 1120).z, car.z);
  authoritative.z -= 4;
  client.reconcile(car, snapshot(authoritative, 100).state, false, 1130);
  assert.equal(client.renderPose(car, 1130).z, car.z);
});

test('a medium correction eases during free driving and stays quick after an impact', () => {
  const local = makeCar();
  const server = makeCar();
  const prediction = new LocalPrediction();
  const oldZ = local.z;
  server.z -= 5;
  const first = { ...snapshot(server, 100).state, contactSerial: 0 };
  assert.equal(prediction.reconcile(local, first, false, 1000).snap, false);
  assert.ok(Math.abs(prediction.renderPose(local, 1000).z - oldZ) < .001);
  assert.ok(Math.abs(prediction.renderPose(local, 1140).z - (oldZ - 2.5)) < .001);
  assert.equal(prediction.renderPose(local, 1280).z, local.z);
  server.z -= 5;
  const hit = { ...snapshot(server, 200).state, contactSerial: 1 };
  const result = prediction.reconcile(local, hit, false, 1300);
  assert.equal(result.impact, true);
  assert.equal(result.snap, true);
  assert.equal(prediction.renderPose(local, 1300).z, local.z);
});
