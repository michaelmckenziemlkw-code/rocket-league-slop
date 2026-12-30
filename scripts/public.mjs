// Smoke-test the actual bundled server and the real user flow. No game globals,
// debug parameters, privileged commands or server hooks. --vps makes a real room
// on 3104, only for an authorized rollout. By default uses a private loopback port.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright-core';
import { VERSION } from '../shared/design.js';

const remote = process.argv.includes('--vps');
const fallback = process.argv.includes('--relay');
const target = 'http://91.205.220.52:3104/';
const clients = [],
  failures = [];
let server, browser, origin, before;
async function local() {
  server = spawn(process.execPath, ['dist/server.cjs'], {
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', RELEASE: 'local', SOURCE: 'local' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const reader = createInterface({ input: server.stdout });
  try {
    for await (const line of reader) {
      const m = /^Ready on (http:\/\/127\.0\.0\.1:\d+\/)$/.exec(line);
      if (m) return m[1];
    }
    throw Error('Local server exited before ready');
  } finally {
    reader.close();
  }
}
const health = async (page) =>
  page.evaluate(async () => {
    const response = await fetch('/health', { cache: 'no-store' });
    if (!response.ok) throw Error('Health ' + response.status);
    return response.json();
  });
const doIt = async (p, key) => {
  const b = p.locator('button[data-do="' + key + '"]:visible').last();
  if (p === clients[2]) await b.tap();
  else await b.click();
};
async function load(n, url) {
  const touch = n === 2;
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 1,
    locale: 'ru-RU',
  });
  clients[n] = page;
  page.setDefaultTimeout(35000);
  page.on('pageerror', (err) => failures.push([n, 'js', err.name, err.message.slice(0, 120)]));
  page.on('response', (res) => {
    if (res.status() >= 400) failures.push([n, res.status(), new URL(res.url()).pathname]);
  });
  page.on('requestfailed', (req) => {
    const error = req.failure()?.errorText;
    if (error !== 'net::ERR_ABORTED') failures.push([n, error, new URL(req.url()).pathname]);
  });
  // The same switch is available in settings. Only the diagnostic line and
  // fixed nicknames are preconfigured. Sound is unlocked with a real click.
  await page.addInitScript(
    ({ n, denyWS }) => {
      localStorage.setItem(
        'glow:v1:prefs',
        JSON.stringify({ name: ['Гость А', 'Гость Б', 'Гость В'][n], stats: true }),
      );
      if (denyWS)
        window.WebSocket = class {
          constructor() {
            throw Error('Simulated blocked WS');
          }
        };
    },
    { n, denyWS: !remote && fallback },
  );
  const start = Date.now();
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  await page.locator('#startup').waitFor({ state: 'hidden', timeout: 74000 });
  await page.locator('.cover').waitFor();
  // Named DOM access can expose the #game container as window.game.
  assert.ok(await page.evaluate(() => window.game == null || window.game === document.getElementById('game')));
  console.log('ready client', n, 'in ms', Date.now() - start);
  return page;
}
const count = async (p, n) =>
  p.waitForFunction((n) => Number(document.getElementById('lit')?.textContent?.split('/')[0] || 0) >= n, n);
const alive = (p) => p.locator('#pulse').waitFor();
const read = async (p) =>
  p.evaluate(() => [...document.querySelectorAll('#lit,#reward,#readout')].map((e) => [e.id, e.textContent]));
async function leave(p) {
  if (!p || p.isClosed() || (await p.locator('.cover').isVisible())) return;
  if (await p.locator('#pulse').isVisible()) {
    if (!(await p.locator('[data-do="quit"]:visible').count())) await doIt(p, 'pause');
    await doIt(p, 'quit');
    await doIt(p, 'leave');
  } else if (await p.locator('.roomcode').isVisible()) await doIt(p, 'back');
  else if (await p.locator('.results').isVisible()) await doIt(p, 'leave');
  await p.locator('.cover').waitFor({ timeout: 8000 });
}
async function run() {
  origin = remote ? target : await local();
  const options = {
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: [
      '--disable-dev-shm-usage',
      '--disable-webgl',
      '--disable-gpu',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
    ],
  };
  if (remote && process.env.HTTP_PROXY) {
    const u = new URL(process.env.HTTP_PROXY);
    options.proxy = { server: u.origin };
    if (u.username)
      Object.assign(options.proxy, {
        username: decodeURIComponent(u.username),
        password: decodeURIComponent(u.password),
      });
  }
  browser = await chromium.launch(options);
  const first = await load(0, origin);
  before = await health(first);
  assert.equal(before.ready, true);
  assert.equal(before.version, VERSION);
  assert.ok(before.selfTest.sync && before.selfTest.resume);
  console.log(
    'startup',
    before.version,
    before.revision,
    before.source,
    before.selfTest,
    'initial',
    before.rooms,
    before.players,
  );
  await doIt(first, 'create');
  await first.locator('.roomcode').waitFor();
  const link = first.url();
  const code = new URL(link).searchParams.get('room');
  assert.equal(code.length, 5);
  await doIt(first, 'invite');
  assert.ok((await first.inputValue('#shareurl')) === link);
  await first.keyboard.press('Escape');
  const [second, phone] = await Promise.all([load(1, link), load(2, origin)]);
  await doIt(second, 'enter');
  await first.locator('.seat:not(.empty):not(.offline)').nth(1).waitFor();
  await doIt(first, 'start');
  await Promise.all([alive(first), alive(second)]);
  await Promise.all([first.keyboard.press('Space'), second.keyboard.press('KeyE')]);
  await first.keyboard.down('w');
  try {
    await Promise.all([count(first, 1), count(second, 1)]);
  } finally {
    await first.keyboard.up('w');
  }
  console.log('joined and synchronized two');
  await doIt(phone, 'code');
  await phone.fill('#code', code.toLowerCase());
  await doIt(phone, 'join');
  await alive(phone);
  await count(phone, 1);
  const during = await health(first);
  assert.ok(during.players >= 3 && during.rooms >= 1);
  await phone.tap('#map-key');
  await phone.tap('[data-do="sign"][data-n="1"]');
  await Promise.all(
    clients.map((p) => p.locator('.reaction b').filter({ hasText: 'Дай пас!' }).first().waitFor()),
  );
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.tap('#boost');
  await phone.waitForFunction(() => !!document.querySelector('#boost strong')?.textContent);
  await first.keyboard.press('Digit4');
  await Promise.all(clients.map((p) => p.locator('.reaction b').filter({ hasText: 'Ура!' }).first().waitFor()));
  console.log('three clients', await Promise.all(clients.map(read)));
  const secondName = await phone.locator('#reward').textContent();
  await second.reload();
  await alive(second);
  await count(second, 1);
  assert.equal(await second.locator('#reward').textContent(), secondName);
  assert.ok(new URL(second.url()).searchParams.get('room') === code);
  await second.keyboard.press('Digit1');
  await Promise.all(
    clients.map((p) => p.locator('.reaction b').filter({ hasText: 'Спасибо!' }).first().waitFor()),
  );
  const scores = await Promise.all(clients.map((p) => p.locator('#reward').textContent()));
  assert.equal(new Set(scores).size, 1);
  console.log('reconnected and synchronized', scores[0]);
  await leave(first);
  await leave(phone);
  await leave(second);
  let end;
  for (let i = 0; i < 32; i++) {
    end = await health(first);
    if (end.rooms <= before.rooms && end.players <= before.players) break;
    await wait(260);
  }
  console.log('after test', end.rooms, end.players, end.transports);
  if (!remote) {
    assert.equal(end.rooms, 0);
    assert.equal(end.transports, 0);
  }
  assert.deepEqual(failures, []);
  console.log('PASS production UI, 2+1 players, touch, invitation, code, score, rejoin and leave');
}
try {
  await run();
} catch (e) {
  console.error('Client checks', failures);
  for (const [n, p] of clients.entries()) {
    if (p && !p.isClosed()) {
      console.log(
        n,
        await p
          .evaluate(() => [
            document.getElementById('loading')?.textContent,
            document.getElementById('banner')?.innerText,
            document.querySelector('.modal-title')?.textContent,
            document.querySelector('#readout')?.textContent,
          ])
          .catch(() => []),
      );
    }
  }
  for (const p of clients)
    if (p) {
      p.setDefaultTimeout(2700);
      await leave(p).catch(() => {});
    }
  throw e;
} finally {
  if (browser) await browser.close();
  if (server && server.exitCode === null) {
    const closed = once(server, 'exit');
    server.kill('SIGTERM');
    await closed;
  }
}
