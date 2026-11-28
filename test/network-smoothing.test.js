import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gridSpawn, validVehicleState, vehicleState } from '../src/network-state.js';
import { drawRemote, poseOf, PoseSmoothing, sampleRemote } from '../src/network-smoothing.js';
import { OnlineSession } from '../src/online.js';
import { cars, compounds, Vehicle } from '../src/physics.js';

const makeCar = () => new Vehicle(cars[0], compounds[0], gridSpawn(0));

function snapshot(car, time) {
  return { time, state: vehicleState(car) };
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

function makeSession(t) {
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: false } });
  t.after(() => delete globalThis.document);
  const client = new OnlineSession();
  client.id = 1;
  client.limit = 12;
  client.lobby = { rulesRevision: 0 };
  return client;
}

test('relayed own poses are ignored and stale opponent poses do not restart extrapolation', t => {
  const client = makeSession(t);
  const opponent = makeCar();
  opponent.vz = -20;
  const state = { ...vehicleState(opponent), id: 2, slot: 1, car: 0, tire: 0, revision: 1, poseTime: 1000 };
  client.receive([{ id: 1 }, state], 1050);
  client.receive([{ id: 1 }, state], 1080);
  const [peer] = client.peers.values();
  assert.equal(client.peers.size, 1);
  assert.equal(peer.frames.length, 1);
  assert.equal(sampleRemote(peer.vehicle, peer.frames, 3000), true);
  assert.ok(Math.abs(peer.vehicle.z - (state.motion[1] - 3)) < .001);
});

test('a blocked sender resumes with the current local pose and skips obsolete positions', t => {
  const client = makeSession(t);
  client.socket = { bufferedAmount: 0 };
  client.reset({ car: 0, tire: 0, front: 0, rear: 0 });
  const sent = [];
  client.send = (type, message) => Boolean(sent.push({ type, ...message }));
  const car = makeCar();
  for (let now = 0; now < 1000; now += 40) client.publish(car, now);
  assert.equal(sent.length, 6);
  car.z -= 100;
  client.poseAck = 6;
  client.publish(car, 1000);
  assert.equal(sent.length, 7);
  assert.equal(sent.at(-1).type, 'pose');
  assert.equal(sent.at(-1).state.motion[1], vehicleState(car).motion[1]);
  assert.ok(validVehicleState(sent.at(-1).state));
  assert.equal(validVehicleState({ ...sent.at(-1).state, velocity: [0, null, 0] }), false);
});
