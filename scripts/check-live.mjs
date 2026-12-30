// GET-only verification against the reviewed web commit, no gameplay or update.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { VERSION, PROTOCOL } from '../shared/design.js';

const run = promisify(execFile);
const web = process.argv[2];
assert.match(web || '', /^[a-f0-9]{40}$/, 'Pass the full release commit of surprise-web');
const origin = 'http://91.205.220.52:3104';
const bytes = async (tool, args) =>
  (await run(tool, args, { encoding: 'buffer', maxBuffer: 24 * 1024 * 1024, timeout: 48000 })).stdout;
const git = (...args) => bytes('git', args);
const get = (path, gzip = false) =>
  bytes('curl', [
    '-q',
    '--fail',
    '--silent',
    '--show-error',
    '--connect-timeout',
    '6',
    '--max-time',
    '34',
    '-H',
    'Cache-Control: no-cache',
    '-H',
    'Accept-Encoding: ' + (gzip ? 'gzip' : 'identity'),
    origin + path,
  ]);
const source = (await git('show', web + ':source-revision')).toString().trim();
assert.match(source, /^[a-f0-9]{40}$/);
const files = (await git('ls-tree', '-r', '--name-only', '-z', web, 'site/'))
  .toString()
  .split('\0')
  .filter(Boolean);
assert.ok(files.includes('site/index.html') && files.includes('site/app.js'));
async function status() {
  const h = JSON.parse((await get('/health')).toString());
  assert.equal(h.service, 'surprise');
  assert.equal(h.version, VERSION);
  assert.equal(h.protocol, PROTOCOL);
  assert.equal(h.ready, true);
  assert.equal(h.revision, web);
  assert.equal(h.source, source);
  assert.ok(h.selfTest.clients === 3 && h.selfTest.sync && h.selfTest.resume);
  console.log(
    'Verified',
    web,
    source,
    h.version,
    h.protocol,
    h.selfTest,
    'players',
    h.players,
    'rooms',
    h.rooms,
  );
}
await status();
let total = 0,
  compressed = 0;
for (const file of files) {
  assert.ok(/^site\/[\w./-]+$/.test(file) && !file.includes('..'));
  const gzip = file.endsWith('.gz');
  const path = file
    .slice(4)
    .replace(/\.gz$/, '')
    .replace(/^\/index\.html$/, '/');
  const [actual, expected] = await Promise.all([get(path, gzip), git('show', web + ':' + file)]);
  assert.ok(expected.equals(actual), 'Release differs at ' + file);
  total += actual.length;
  if (gzip) compressed++;
}
console.log(
  'Verified',
  files.length,
  'public files, including',
  compressed,
  'precompressed variants.',
  total,
  'bytes',
);
await status();
