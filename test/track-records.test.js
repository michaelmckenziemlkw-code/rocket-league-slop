import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { TrackRecords } from '../src/track-records.js';

test('keeps the fastest lap and its driver separately for each track after restart', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'apex-records-'));
  const file = join(directory, 'track-records.json');
  try {
    const records = new TrackRecords(file);
    await records.load();
    assert.equal(records.record('blackridge', 'Луна', 48000), true);
    assert.equal(records.record('spa', 'Гриф', 145300), true);
    assert.equal(records.record('blackridge', 'Ещё игрок', 49000), false);
    assert.equal(records.record('blackridge', 'Гриф', 45990), true);
    await records.writes;

    const restored = new TrackRecords(file);
    await restored.load();
    assert.deepEqual(restored.entries, {
      blackridge: { name: 'Гриф', elapsedMs: 45990 },
      spa: { name: 'Гриф', elapsedMs: 145300 },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('preserves legacy server records and persists the best lap independently for each browser profile', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'apex-personal-'));
  const file = join(directory, 'track-records.json');
  const first = '1'.repeat(32);
  const second = '2'.repeat(32);
  try {
    await writeFile(file, JSON.stringify({ spa: { name: 'Луна', elapsedMs: 180000 } }));
    const records = new TrackRecords(file);
    await records.load();
    assert.equal(records.record('spa', 'Гриф', 210000, first), false);
    assert.equal(records.record('spa', 'Гриф', 183000, first), false);
    assert.equal(records.record('spa', 'Гриф', 189000, first), false);
    assert.equal(records.record('spa', 'Гриф', 195000, second), false);
    assert.equal(records.record('blackridge', 'Гриф', 55000, second), true);
    await records.writes;

    const restored = new TrackRecords(file);
    await restored.load();
    assert.deepEqual(restored.entries.spa, { name: 'Луна', elapsedMs: 180000 });
    assert.deepEqual(restored.forProfile(first), { spa: 183000 });
    assert.deepEqual(restored.forProfile(second), { blackridge: 55000, spa: 195000 });
    assert.deepEqual(restored.forProfile('3'.repeat(32)), {});
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
