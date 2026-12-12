import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { BrowserUpdates } from '../src/browser-updates.js';

test('release targets are restricted and redemption survives restart', async t => {
  const dir = await mkdtemp(tmpdir() + '/apex-switch-');
  t.after(() => rm(dir, {recursive:true,force:true}));
  const opts = {repo:dir, file: dir + '/state', host:'localhost', port:3100};
  const code = 'a'.repeat(32);
  await writeFile(opts.file + '.codes',JSON.stringify({address:'localhost:3100', hashes:[createHash('sha256').update(code).digest('hex')]}));
  const service = new BrowserUpdates(opts);
  assert.equal(await service.start('dev',code),null);
  assert.equal(await service.start('apex-next','bad'),null);
  assert.equal(await new BrowserUpdates({...opts,port:1234}).authorize(code),false);
  assert.equal(await service.authorize(code),true);
  assert.equal(await new BrowserUpdates(opts).authorize(code),false);
});
