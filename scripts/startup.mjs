// Entry failures: the startup screen must offer a path back to the same invite
// even if script execution never begins. This test uses the production client.
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright-core';
import { application } from '../server/application.js';
const app = application({ site: 'dist/site' });
const origin = 'http://127.0.0.1:' + (await app.listen()) + '/?room=ABCDF';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--disable-webgl'],
});
try {
  for (const target of ['app.js', 'app.css', 'art']) {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 320, height: 568 },
    });
    const path = target === 'art' ? '**/illustrations/*.json' : '**/' + target;
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    let blocked = 0;
    await page.route(path, async (route) => {
      blocked++;
      await route.fulfill({ status: 503, body: 'Expected failure' });
    });
    await page.goto(origin);
    const retry = page.locator(target === 'app.js' ? '#boot-reload' : '#startup button');
    await retry.waitFor({ timeout: 17000 });
    assert.ok(blocked);
    if (target === 'art') assert.equal(blocked, 2);
    assert.ok(await retry.isVisible());
    const rect = await retry.boundingBox();
    assert.ok(rect.height >= 42 && rect.y + rect.height <= 568 && rect.x >= 0 && rect.x + rect.width <= 320);
    await page.unroute(path);
    await retry.tap();
    await page.locator('#startup').waitFor({ state: 'hidden', timeout: 16000 });
    await page.locator('.cover [data-do="enter"]').waitFor({ timeout: 4000 });
    assert.equal(page.url(), origin);
    assert.deepEqual(errors, []);
    console.log('Recovered from', target, 'and kept the invitation');
    await page.close();
  }
  assert.equal(app.rooms.rooms.size, 0);

  // A transient failure of a small decorative image must not prevent
  // entry. On the next screen the browser requests the same file again.
  for (const [width, height, touch] of [
    [960, 600, false],
    [390, 844, true],
  ]) {
    const page = await browser.newPage({ isMobile: touch, hasTouch: touch, viewport: { width, height } });
    const errors = [],
      responses = [];
    let blocked = false;
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      const file = new URL(r.url()).pathname;
      if (file.startsWith('/illustrations/pilot-')) responses.push([file, r.status()]);
    });
    await page.route('**/illustrations/pilot-*.webp', (route) => {
      if (blocked) return route.continue();
      blocked = true;
      return route.fulfill({ status: 503, body: 'Expected failure' });
    });
    const action = (name) => {
      const el = page.locator('button[data-do="' + name + '"]:visible').last();
      return touch ? el.tap() : el.click();
    };
    await page.goto(new URL('/', origin).href);
    await page.locator('#startup').waitFor({ state: 'hidden' });
    await action('create');
    await page.waitForFunction(() => document.querySelector('.seat .pilot')?.complete);
    assert.equal(responses[0][1], 503);
    await action('start');
    await page.locator('#pulse').waitFor();
    await page.waitForFunction(() => document.querySelector('.portrait img')?.naturalWidth > 0);
    assert.ok(responses.some(([file, status]) => file === responses[0][0] && status === 200));
    await action('pause');
    await action('quit');
    await action('leave');
    await page.locator('.cover').waitFor();
    assert.deepEqual(errors, []);
    console.log('Recovered from a temporary portrait error', width, height);
    await page.close();
  }
  assert.equal(app.rooms.rooms.size, 0);
} finally {
  await browser.close();
  await app.close();
}
