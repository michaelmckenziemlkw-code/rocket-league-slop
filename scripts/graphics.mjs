// Verify quality switches, expected transport faults and fallback on a local server.
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright-core';
import { application } from '../server/application.js';

const gl = process.argv.includes('--gl');
const app = application({ site: 'out/qa/site' });
const origin = 'http://127.0.0.1:' + (await app.listen()) + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', gl ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
try {
  const page = await browser.newPage({ viewport: { width: 432, height: 790 }, isMobile: true, hasTouch: true });
  const errors = [];
  let block = 'compact';
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem('glow:v1:prefs', JSON.stringify({ quality: 1, muted: true })),
  );
  await page.route('**/illustrations/*-1.webp', async (route) => {
    const url = route.request().url();
    if (block && url.includes(block + '-1.webp')) return route.fulfill({ status: 503, body: 'Expected fault' });
    await route.continue();
  });
  const click = (key) =>
    page
      .locator('button[data-do="' + key + '"]:visible')
      .last()
      .click();
  const select = (n) => page.locator('.quality [data-n="' + n + '"]').click();
  const check = async (compact, level) => {
    await page.waitForFunction(() => game.r.pending === undefined);
    const data = await page.evaluate(() => ({
      compact: game.r.compact,
      level: game.level,
      gl: !!game.r.gl,
      width: game.r.art.get('city').w,
      n: game.r.art.size,
      sheets: game.r.impl.sheets?.length,
      views: document.querySelectorAll('#sea').length,
      code: game.r.gl?.getError() || 0,
    }));
    console.log(JSON.stringify(data));
    assert.equal(data.compact, compact);
    assert.equal(data.level, level);
    assert.equal(data.gl, gl);
    assert.ok(data.n >= 131);
    assert.equal(data.views, 1);
    assert.equal(data.code, 0);
    if (gl) assert.equal(data.sheets, 7);
    return data.width;
  };
  await page.goto(origin);
  await page.locator('#startup').waitFor({ state: 'hidden', timeout: 33000 });
  const w = await check(false, 1);
  await click('prefs');
  await select(0);
  assert.equal(await check(false, 0), w);
  block = null;
  await select(0);
  assert.ok((await check(true, 0)) < w);
  await page.evaluate(() => {
    document.querySelector('.quality [data-n="2"]').click();
    document.querySelector('.quality [data-n="0"]').click();
  });
  await check(true, 0);
  await select(2);
  assert.equal(await check(false, 2), w);
  await click('dismiss');
  await click('create');
  await click('start');
  await page.locator('#pulse').waitFor();
  await page.keyboard.press('Escape');
  await click('prefs');
  await select(1);
  assert.ok((await check(true, 1)) < w);
  await click('dismiss');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => game.active);
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => game.lastSample?.me?.vx > 50);
  await page.keyboard.up('KeyD');
  await page.evaluate(() => game.net.stop());
  await wait(300);
  assert.equal(app.health().rooms, 0);
  assert.deepEqual(errors, []);
  console.log('PASS', gl ? 'WebGL2' : 'Canvas', 'quality switches and interrupted transfers');
} finally {
  await browser.close();
  await app.close();
}
