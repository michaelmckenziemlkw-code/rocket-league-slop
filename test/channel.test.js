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

test('Next reports the companion deployment separately, without making it a switch target', async t => {
  const dir = await mkdtemp(tmpdir() + '/apex-companion-');
  t.after(() => rm(dir, {recursive:true,force:true}));
  const opts = {repo:dir, file:dir + '/state', host:'127.0.0.1', port:3100, channel:'apex-next', build:'b'.repeat(40)};
  const updates = new BrowserUpdates(opts);
  const now = Math.floor(Date.now()/1000);
  assert.equal(await updates.start('apex-genesis-web'), null);
  assert.equal(await updates.genesisStatus(), null);
  await writeFile(opts.file, [now,'deploying',opts.build].join('\t'));
  const record = (phase, when = now) => writeFile(opts.file+'.genesis',[when,phase,'a'.repeat(40)].join('\t'));
  await record('fetch');
  assert.equal((await updates.status()).status, 'deploying');
  await record('install-failed');
  assert.equal((await updates.status()).status, 'updated');
  assert.equal((await updates.status()).genesis.status, 'install-failed');
  await record('install', now-700);
  assert.equal((await updates.status()).genesis.status, 'timeout');
  await record('ready');
  assert.deepEqual(await updates.genesisStatus(), {status:'ready', revision:'a'.repeat(40)});
  assert.equal(await new BrowserUpdates({...opts,port:3101}).genesisStatus(), null);
  assert.equal(await new BrowserUpdates({...opts,channel:'main'}).genesisStatus(), null);
});

test('Genesis may only ask for its own release from its fixed sibling origin', async () => {
  const options = {repo:'/repo', file:'/state', host:'127.0.0.1', port:3100, channel:'apex-next'};
  const service = new BrowserUpdates(options);
  const headers = { host:'127.0.0.1:3100', origin:'http://127.0.0.1:3102' };
  const request = {method:'POST', headers};
  assert.equal(service.acceptsGenesis(request),true);
  assert.equal(service.acceptsGenesis({...request, method:'PUT'}),false);
  for (const extra of [{origin:'null'}, {host:'example.com'}, {origin:'http://127.0.0.1:3101'}, {'content-length':'10'}, {'transfer-encoding':'chunked'}]) {
    assert.equal(service.acceptsGenesis({...request, headers:{...headers,...extra}}),false);
  }
  assert.equal(new BrowserUpdates({...options,channel:'main'}).acceptsGenesis(request),false);
  service.syncStart = Date.now();
  assert.equal((await service.companionUpdate(true)).status,'cooldown');
  service.syncing = true;
  assert.equal((await service.companionUpdate(true)).status,'checking');
  assert.equal((await service.start()).status,'busy');
});
