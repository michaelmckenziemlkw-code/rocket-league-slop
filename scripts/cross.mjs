// Run locally with the release client, three different browser engines
// on desktop and a fourth player joining by touch after the start.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright-core';
import { application } from '../server/application.js';
import { SIGNS } from '../shared/design.js';

const app = application({ site: 'dist/site' });
const origin = 'http://127.0.0.1:' + (await app.listen()) + '/';
const browsers = [],
  users = [],
  errors = [];
async function launch(engine, settings = {}) {
  const b = await engine.launch({ headless: true, ...settings });
  browsers.push(b);
  console.log(engine.name(), b.version());
  return b;
}
async function open(b, url, touch = false) {
  const page = await b.newPage({
    locale: 'ru-RU',
    viewport: touch ? { width: 390, height: 844 } : { width: 920, height: 568 },
    hasTouch: touch,
    ...(touch ? { isMobile: true } : {}),
  });
  const i = users.length;
  users.push(page);
  page.setDefaultTimeout(28000);
  page.on('pageerror', (e) => errors.push([i, 'script', e.name]));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([i, r.status(), new URL(r.url()).pathname]);
  });
  await page.addInitScript(
    ({ i, touch }) => {
      localStorage.setItem(
        'glow:v1:prefs',
        JSON.stringify({ name: 'Гость ' + (i + 1), quality: 1, stats: true }),
      );
      // Exercise the WebSocket and HTTP transports together.
      if (touch)
        window.WebSocket = class {
          constructor() {
            throw Error('Offline WS');
          }
        };
    },
    { i, touch },
  );
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('#startup').waitFor({ state: 'hidden', timeout: 55000 });
  await page.locator('.cover').waitFor();
  return page;
}
const button = async (page, key) => {
  const el = page.locator('button[data-do="' + key + '"]:visible').last();
  if (page === users[3]) await el.tap();
  else await el.click();
};
const all = (fn) => Promise.all(users.map(fn));
const checkPlaying = (p) => p.locator('#pulse').waitFor();
async function signals(i) {
  const p = users[i];
  await all((q) => q.waitForFunction(() => document.querySelector('#signals')?.hidden === false));
  const seen = all(async (q, j) => {
    try {
      await q.locator('.reaction b').filter({ hasText: SIGNS[i] }).first().waitFor({ timeout: 13500 });
    } catch (e) {
      console.error(
        'Missing signal',
        i + 1,
        'on client',
        j + 1,
        await q
          .locator('#readout')
          .textContent()
          .catch(() => '?'),
      );
      throw e;
    }
  });
  const send = async () => {
    if (i === 3) {
      await p.tap('#map-key');
      await p.tap('[data-do="sign"][data-n="3"]');
    } else await p.keyboard.press('Digit' + (i + 1));
  };
  await Promise.all([seen, send()]);
  console.log('Command from', i + 1, 'recognized on', users.length, 'screens');
}
try {
  const ch = await launch(chromium, {
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: [
      '--disable-dev-shm-usage',
      '--disable-webgl',
      '--disable-gpu',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  const ff = await launch(firefox);
  const wk = await launch(
    webkit,
    process.env.PW_WEBKIT_LOCAL ? { executablePath: process.env.PW_WEBKIT_LOCAL } : {},
  );
  const first = await open(ch, origin);
  await button(first, 'create');
  await first.locator('.roomcode').waitFor();
  const link = first.url();
  const second = await open(ff, link);
  await button(second, 'enter');
  const third = await open(wk, link);
  await button(third, 'enter');
  await all((p) => p.locator('.seat:not(.empty):not(.offline)').nth(2).waitFor());
  // Leave time for the fourth browser and the reload on slow headless hosts.
  await first.locator('[data-do="mode"][data-n="0"]').click();
  await button(first, 'start');
  await all(checkPlaying);
  console.log('Started on all three engines');
  await first.keyboard.press('Space');
  await first.keyboard.down('w');
  try {
    await all((p) => p.waitForFunction(() => parseInt(document.querySelector('#lit')?.textContent) > 0));
  } finally {
    await first.keyboard.up('w');
  }
  await Promise.all([second.keyboard.press('Space'), third.keyboard.press('Space')]);
  for (let i = 0; i < 3; i++) await signals(i);
  const fourth = await open(ch, link, true);
  await button(fourth, 'enter');
  await checkPlaying(fourth);
  assert.equal(app.health().players, 4);
  await signals(3);
  await fourth.tap('#boost');
  await fourth.waitForFunction(() => !!document.querySelector('#boost strong')?.textContent);
  await third.reload({ waitUntil: 'domcontentloaded' });
  await checkPlaying(third);
  await signals(2);
  const scores = await all((p) => p.locator('#reward').textContent());
  assert.equal(new Set(scores).size, 1);
  assert.ok(Number(scores[0].replace(/\D/g, '')) > 0);
  console.log('Shared score', scores[0], await all((p) => p.locator('#readout').innerText()));
  for (const p of [first, second, third, fourth]) {
    if (!(await p.locator('button[data-do="quit"]:visible').count())) await button(p, 'pause');
    await button(p, 'quit');
    await button(p, 'leave');
    await p.locator('.cover').waitFor();
  }
  await first.waitForFunction(
    async () => {
      const r = await fetch('/health', { cache: 'no-store' });
      const x = await r.json();
      return x.rooms === 0 && x.players === 0 && x.transports === 0;
    },
    {},
    { timeout: 6500, polling: 150 },
  );
  assert.deepEqual(errors, []);
  console.log('PASS 3 engines, fourth touch player, WebKit rejoin, room cleanup');
} finally {
  if (errors.length) console.log('Errors', errors);
  await Promise.all(browsers.map((b) => b.close()));
  await app.close();
}
