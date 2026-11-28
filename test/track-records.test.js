import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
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
