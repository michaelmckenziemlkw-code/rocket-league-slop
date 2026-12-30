import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from './index.js';
import { Score, loopTail } from './score.js';

test('sound is optional, settings are clamped, no context or gesture required to start the game', () => {
  const sound = new Sound();
  sound.settings({ master: 8, effects: -1, music: NaN, muted: true });
  assert.deepEqual(sound.prefs, { master: 1, effects: 0, music: 0.7, muted: true });
  sound.unlock();
  sound.play('boost');
  sound.update({ scene: 'dive', stage: 1 });
  sound.settings({ muted: false, effects: 0.5 });
  sound.unlock();
  assert.ok(!sound.context);
  sound.destroy();
  sound.destroy();
});

test('loop seam continues both channels at the next sample and preserves the intro', () => {
  const length = 8000,
    frames = 1000;
  const channels = [0, 1].map((ch) => Float32Array.from({ length }, (_, i) => Math.sin(i * 0.04 + ch)));
  const before = channels.map((x) => x.slice());
  loopTail(
    {
      length,
      sampleRate: 8000,
      numberOfChannels: 2,
      copyFromChannel(to, ch, start) {
        to.set(channels[ch].subarray(start, start + to.length));
      },
      copyToChannel(from, ch, start) {
        channels[ch].set(from, start);
      },
    },
    frames / 8000,
  );
  channels.forEach((arr, ch) => {
    assert.deepEqual(arr.subarray(0, length - frames), before[ch].subarray(0, length - frames));
    assert.ok(Math.abs(arr[length - 1] - before[ch][frames - 1]) < 0.00001);
  });
});

// These tests exercise the score director with a controllable clock. The
// native node graph, playback levels and clicks are checked in the browser.
function setup() {
  const context = { currentTime: 0, decodeAudioData: async () => ({ length: 0 }) };
  const score = new Score(context);
  const started = [];
  score.replace = (key, buffer, at, offset) => {
    score.playing = { key, source: { buffer }, at, offset };
    started.push({ key, at, offset });
  };
  score.retire = () => {
    score.playing = null;
  };
  score.file = async () => new ArrayBuffer(8);
  const step = (now, frame, audible = true) => {
    context.currentTime = now;
    score.update(frame, audible);
  };
  return { score, started, step };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test('a late response cannot replace the active scene, mute does not restart the piece', async () => {
  const { score, started, step } = setup();
  let resolve;
  const waiting = new Promise((done) => {
    resolve = done;
  });
  score.file = (key) => (key === 'tide' ? waiting : Promise.resolve(new ArrayBuffer(8)));
  step(0, { scene: 'menu' });
  step(0.3, { scene: 'lobby' });
  const live = { scene: 'dive', stage: 2 };
  step(1, live);
  step(1.2, live);
  await tick();
  assert.equal(score.playing?.key, 'forest');
  resolve(new ArrayBuffer(8));
  await tick();
  step(2, live, false);
  step(3, live, true);
  step(4, { scene: 'interlude', stage: 2 });
  assert.equal(score.playing?.key, 'forest');
  assert.equal(started.length, 1);
  step(5, { scene: 'loss' });
  assert.equal(score.playing, null);
});

test('a failed asset is skipped and a subsequent scene remains playable', async () => {
  const { score, step } = setup();
  score.file = async (key) => {
    if (key === 'drift') throw Error('unavailable');
    return new ArrayBuffer(8);
  };
  step(0, { scene: 'dive', stage: 1 });
  step(0.2, { scene: 'dive', stage: 1 });
  await tick();
  assert.equal(score.ready, true);
  assert.ok(!score.playing);
  step(1, { scene: 'win' });
  step(1.2, { scene: 'win' });
  await tick();
  assert.equal(score.playing?.key, 'lights');
});

test('four live edits keep the finale near the crest across fast and slow ascents', async () => {
  for (const duration of [17, 25, 30, 34, 39, 44]) {
    const { score, started, step } = setup();
    const update = (t) => step(t, { scene: 'rise', stage: 3, finaleTime: t, finaleProgress: t / duration });
    update(0);
    await tick();
    for (let i = 1; i <= duration * 30; i++) update(i / 30);
    assert.ok(started.length <= 3);
    const { offset, at, key } = score.playing;
    assert.equal(key, 'ascent');
    const crest = at + 33.67 - offset;
    assert.ok(Math.abs(duration - crest) < 1, 'duration ' + duration + ', predicted crest ' + crest);
  }
});

test('resuming a long final pause can reuse a finished cue without another load', async () => {
  const { score, started, step } = setup();
  const state = { scene: 'rise', stage: 3, finaleTime: 6, finaleProgress: 0.25 };
  step(0, state);
  await tick();
  const buffer = score.playing.source.buffer;
  step(0.1, state);
  step(0.2, { ...state, paused: true });
  score.playing = null;
  step(47, { ...state, paused: true });
  step(47.1, state);
  assert.equal(score.playing?.key, 'ascent');
  assert.equal(score.playing.source.buffer, buffer);
  assert.equal(started.length, 2);
  assert.equal(score.playing.offset, 33.67 * 0.25);
  step(48, { ...state, paused: true });
  step(49, { scene: 'menu' });
  assert.equal(score.hold, null);
});

test('the finale rejoins game time when an active crew advances in a hidden tab', async () => {
  const { score, started, step } = setup();
  const state = { scene: 'rise', stage: 3, finaleTime: 2, finaleProgress: 0.09 };
  step(0, state);
  await tick();
  step(0.1, state);
  const resumed = { ...state, finaleTime: 14, finaleProgress: 0.61 };
  step(0.2, resumed);
  step(0.3, resumed);
  assert.equal(started.length, 2);
  assert.equal(score.playing.offset, 33.67 * 0.61);
});

test('retry a missing background layer once audible, skip 404 and stop after destroy', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (path) => {
    calls.push(path);
    const status = path.endsWith('call.mp3') ? 404 : calls.length === 3 ? 200 : 502;
    return new Response(null, { status });
  });
  const context = { currentTime: 0, decodeAudioData: async () => ({}) };
  const score = new Score(context);
  const started = [];
  const step = async (now, effects = true) => {
    context.currentTime = now;
    score.update({ scene: 'loss' }, false, effects);
    await tick();
  };
  await score.fx('reef', () => started.push('reef'));
  await score.fx('call', () => started.push('call'));
  await step(1);
  await step(3, false);
  assert.equal(calls.length, 2);
  await step(4);
  await step(20);
  assert.deepEqual(started, ['reef']);
  assert.deepEqual(calls, ['/audio/reef.mp3', '/audio/call.mp3', '/audio/reef.mp3']);
  score.update({ scene: 'rise' }, true);
  await tick();
  score.destroy();
  context.currentTime = 60;
  score.update({ scene: 'rise' }, true);
  await tick();
  assert.equal(calls.length, 4);
  assert.equal(score.cache.size, 0);
});
