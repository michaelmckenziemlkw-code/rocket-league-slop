// Local visual review. Requires Chromium, ffmpeg and the --qa build.
// The private recording stays under out/, with no audio, cookies or external uploads.
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright-core';
import { application } from '../server/application.js';
import { installDriver } from './control.mjs';
const dir = 'out/browser/sequence';
await mkdir(dir, { recursive: true });
const temp = await mkdtemp(dir + '/frames-');
const host = application({ site: 'out/qa/site' });
const origin = 'http://127.0.0.1:' + (await host.listen()) + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--disable-gpu', '--disable-webgl'],
});
const times = [],
  jobs = [],
  errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status());
  });
  await p.addInitScript(() =>
    localStorage.setItem('glow:v1:prefs', JSON.stringify({ quality: 1, muted: true })),
  );
  await p.goto(origin + '?cpu');
  await p.locator('#startup').waitFor({ state: 'hidden' });
  await p.click('[data-do="create"]');
  await p.locator('.roomcode').waitFor();
  const [{ g }] = host.rooms.rooms.values();
  await p.click('[data-do="start"]');
  await p.locator('#pulse').waitFor();
  await p.waitForFunction(() => game.lastSample?.me?.online);
  await installDriver(p);
  await p.evaluate(() => {
    window.trace = [];
    function measure(t) {
      const sample = game.lastSample,
        cam = game.dive.cam;
      if (sample?.me && cam)
        window.trace.push([
          t,
          sample.me.x,
          sample.me.y,
          cam.cx,
          cam.cy,
          cam.z,
          sample.me.count,
          sample.lit,
          sample.score,
        ]);
      if (window.trace.length < 6000) requestAnimationFrame(measure);
    }
    requestAnimationFrame(measure);
  });
  const dev = await p.context().newCDPSession(p);
  dev.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const i = times.push(metadata.timestamp) - 1;
    jobs.push(writeFile(temp + '/' + i + '.jpg', Buffer.from(data, 'base64')));
    dev.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await dev.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
  await wait(21600);
  await dev.send('Page.stopScreencast');
  const motion = await p.evaluate(() => trace);
  const saved = g.total;
  await dev.detach();
  await Promise.all(jobs);
  await writeFile(dir + '/motion.json', JSON.stringify({ times, motion }));
  assert.deepEqual(errors, []);
  assert.ok(saved > 0 && motion.length > 80 && times.length > 60);
  const stats = (values) => {
    values.sort((a, b) => a - b);
    return [0.5, 0.95, 0.99, 1].map((q) => Math.round(values[Math.floor((values.length - 1) * q)] * 10) / 10);
  };
  const sample = (fn) => stats(motion.slice(1).map((a, i) => fn(a, motion[i])));
  const drift = (a, b) =>
    Math.hypot((a[1] - a[3]) * a[5] - (b[1] - b[3]) * b[5], (a[2] - a[4]) * a[5] - (b[2] - b[4]) * b[5]);
  const numbers = {
    captures: times.length,
    samples: motion.length,
    saved,
    span: times.at(-1) - times[0],
    percentiles: [50, 95, 99, 100],
    animationMs: sample((a, b) => a[0] - b[0]),
    betweenCapturesMs: stats(times.slice(1).map((t, i) => (t - times[i]) * 1000)),
    pilotScreenMotionPx: sample(drift),
  };
  console.log(numbers);
  await writeFile(dir + '/stats.json', JSON.stringify(numbers, null, 2));
} finally {
  await browser.close();
  await host.close();
}
const file = times
  .map(
    (t, i) =>
      "file '" +
      i +
      ".jpg'\nduration " +
      (i + 1 < times.length ? Math.max(0.001, times[i + 1] - t) : 0.04).toFixed(6),
  )
  .join('\n');
await writeFile(temp + '/frames.txt', file + '\n');
const job = spawnSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'concat',
    '-safe',
    '1',
    '-i',
    temp + '/frames.txt',
    '-vf',
    'fps=30',
    '-c:v',
    'libx264',
    '-threads',
    '2',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-an',
    dir + '/review.mp4',
  ],
  { stdio: 'inherit' },
);
if (job.error) throw job.error;
assert.equal(job.status, 0);
await rm(temp, { recursive: true, force: true });
