// Run after "node scripts/build.mjs --qa". All clients connect via a real
// loopback server, with independent storage, renderers and audio contexts.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { installDriver } from './control.mjs';
import { chromium, webkit, firefox } from 'playwright-core';
import { application } from '../server/application.js';
import { near } from '../shared/math.js';

const flag = (s) => process.argv.includes('--' + s);
const duo = flag('duo'),
  tour = duo || flag('tour'),
  engine = flag('webkit') ? 'webkit' : flag('firefox') ? 'firefox' : 'chromium',
  useGL = flag('gl');
const dir = 'out/browser/' + engine + (useGL ? '-gl' : '') + (duo ? '-duo' : tour ? '-tour' : '');
await mkdir(dir, { recursive: true });
const options = { headless: true };
if (engine === 'chromium')
  Object.assign(options, {
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: [
      '--disable-dev-shm-usage',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      useGL ? '--enable-unsafe-swiftshader' : '--disable-gpu',
    ],
  });
if (engine === 'webkit' && process.env.PW_WEBKIT_LOCAL) options.executablePath = process.env.PW_WEBKIT_LOCAL;
const host = application({ site: 'out/qa/site' });
const origin = 'http://127.0.0.1:' + (await host.listen()) + '/';
const br = await { chromium, webkit, firefox }[engine].launch(options);
const pages = [],
  errors = [];
async function until(fn, msg, ms = 15500) {
  const start = Date.now();
  do {
    if (errors.length) throw Error(errors.join('\n'));
    if (await fn()) return;
    await wait(70);
  } while (Date.now() - start < ms);
  throw Error('Timed out: ' + msg);
}
const doIt = async (page, name, touch = false) => {
  const b = page.locator('button[data-do="' + name + '"]:visible').last();
  if (touch) await b.tap();
  else await b.click();
};
const snap = async (p, s) => {
  if (flag('frames')) await p.screenshot({ path: dir + '/' + s + '.png', timeout: 30000 });
};
const state = async (p) =>
  p.evaluate(() => ({
    mode: game.mode,
    id: game.net.id,
    ready: game.net.ready,
    net: game.net.transport,
    ping: Math.round(game.net.stream.rtt),
    rev: game.meta?.rev,
    count: game.meta?.roster.length,
    fps: Math.round(game.fps),
    gl: !!game.r?.gl,
    lit: game.lastSample?.lit,
    score: game.meta?.score,
    modal: game.modal,
    t: Math.round(game.lastSample?.time || 0),
  }));
const report = async () => Promise.all(pages.map(state));
const go = async (p, url) => {
  if (!useGL) url += (url.includes('?') ? '&' : '?') + 'cpu=1';
  await p.goto(url);
  await p.waitForSelector('.cover');
  await p.waitForSelector('#startup', { state: 'hidden' });
};
async function open(i, url) {
  const mobile = i === 2;
  const p = await br.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : i === 1
        ? { width: 782, height: 510 }
        : { width: 1066, height: 632 },
    hasTouch: mobile,
    isMobile: mobile && engine !== 'firefox',
    deviceScaleFactor: 1,
  });
  p.setDefaultTimeout(15500);
  pages.push(p);
  p.on('pageerror', (e) => {
    errors.push(i + ': ' + e + ' ' + e.stack);
    console.error(errors.at(-1));
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(i + ' HTTP ' + r.status() + ' ' + r.url().replace(origin, ''));
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(engine, 'console:', m.text().slice(0, 200));
  });
  if (flag('relay') && mobile)
    await p.addInitScript(() => {
      window.WebSocket = class {
        constructor() {
          throw Error('offline WS');
        }
      };
    });
  await go(p, url);
  return p;
}
async function multiTouch(p, g) {
  const c = await p.context().newCDPSession(p);
  const touch = (type, ...touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints });
  const stick = await p.locator('#stick').boundingBox(),
    pulse = await p.locator('#pulse').boundingBox();
  const start = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2, id: 2 };
  const target = { ...start, y: start.y + stick.height * 0.41 };
  const extra = { x: pulse.x + pulse.width / 2, y: pulse.y + pulse.height / 2, id: 3 };
  const here = { x: g.players[2].x, y: g.players[2].y };
  await touch('touchStart', start);
  await touch('touchMove', target);
  await until(() => g.players[2].u.y > 0.5, 'analog touch');
  await touch('touchStart', target, extra);
  await until(() => g.players[2].pulse > 0, 'second finger');
  await until(() => !near(g.players[2], here, 72), 'touch movement');
  await touch('touchEnd');
  await until(() => g.players[2].u.y === 0, 'joystick released');
  // A non-primary finger doesn't necessarily synthesize a click. Press
  // while steering, then release both fingers together.
  for (const [selector, check, close] of [
    ['#map-key', () => game.hud.big, '#map-note button'],
    ['#game [data-do="pause"]', () => game.modal === 'pause', '#overlay .cta'],
  ]) {
    const rect = await p.locator(selector).boundingBox();
    const button = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 5 };
    await touch('touchStart', start);
    await touch('touchMove', target);
    await until(() => g.players[2].u.y > 0.5, 'thumb held with ' + selector);
    await touch('touchStart', target, button);
    await touch('touchEnd');
    await until(() => p.evaluate(check), 'second finger ' + selector);
    await p.tap(close);
    await until(() => p.evaluate(() => game.active && !game.hud.big), 'resume after secondary touch');
  }
  await c.detach();
}
async function play(g) {
  const start = Date.now();
  for (const p of pages) await installDriver(p);
  let last = -1,
    logAt = 0;
  const sampled = new Set();
  do {
    if (errors.length) throw Error(errors.join('\n'));
    const state = g.phase + g.zone;
    if (!sampled.has(state) && g.time > 2.65) {
      sampled.add(state);
      await snap(pages[0], state);
      if (g.phase === 'rise' || g.zone === 2) await snap(pages.at(-1), state + '-small');
    }
    if (g.phase === 'camp' && g.rev !== last) {
      last = g.rev;
      await Promise.all(pages.map((p) => p.waitForSelector('.pick')));
      await wait(610);
      await snap(pages[0], 'camp' + g.stage);
      await snap(pages.at(-1), 'camp' + g.stage + '-small');
      for (const [i, p] of pages.entries()) {
        await p.locator('.pick').nth(i).click();
        await p
          .locator('.route')
          .nth(g.stage % 2)
          .click();
        await doIt(p, 'ready', i === 2);
      }
    }
    if (Date.now() > logAt) {
      console.log(
        't',
        Math.round((Date.now() - start) / 1000),
        g.phase,
        g.zone,
        g.lit + '/' + g.quota,
        'score',
        g.score,
        g.players.map((p) => [Math.round(p.x), Math.round(p.y), p.count, p.saved, p.hits]),
        'fps',
        (await report()).map((p) => p.fps),
      );
      logAt = Date.now() + 9500;
    }
    if (g.phase === 'win' || g.phase === 'loss') break;
    await wait(235);
  } while (Date.now() - start < 565000);
  await Promise.all(pages.map((p) => p.waitForSelector('.results')));
  await wait(550);
  await snap(pages[0], 'result');
  await snap(pages.at(-1), 'result-small');
  console.log('Finished', g.phase, g.score, g.results);
  assert.equal(g.phase, 'win');
  for (const s of await report()) assert.equal(s.score, g.score);
}
async function run() {
  const first = await open(0, origin);
  await doIt(first, 'create');
  await first.waitForSelector('.roomcode');
  const [r] = host.rooms.rooms.values(),
    g = r.g;
  const url = first.url();
  assert.equal(url, origin + '?room=' + r.code);
  await doIt(first, 'invite');
  assert.equal(await first.inputValue('#shareurl'), url);
  await first.keyboard.press('Escape');
  const second = await open(1, url);
  await doIt(second, 'enter');
  await until(() => g.online.length === 2, 'second user');
  await doIt(first, 'start');
  await Promise.all(pages.map((p) => p.waitForSelector('#pulse')));
  await first.keyboard.press('Space');
  await second.keyboard.press('KeyE');
  await until(() => g.players.every((p) => p.duets > 0), 'synchronized action');
  await first.keyboard.down('w');
  await until(() => g.lit >= 1, 'first delivery');
  await first.keyboard.up('w');
  if (duo) {
    await play(g);
    return replay(g, first, second);
  }
  const phone = await open(2, origin);
  await doIt(phone, 'code', true);
  if (engine === 'chromium') {
    const wrong = r.code === 'AAAAA' ? 'BBBBB' : 'AAAAA';
    await phone.setViewportSize({ width: 320, height: 280 });
    await phone.fill('#code', 'R');
    await phone.keyboard.press('Enter');
    const note = await phone.locator('#field-error').boundingBox();
    assert.ok(note.y >= 0 && note.y + note.height <= 280);
    await phone.setViewportSize({ width: 390, height: 844 });
    await phone.fill('#code', wrong);
    await doIt(phone, 'join', true);
    await doIt(phone, 'retry', true);
    assert.equal(await phone.inputValue('#code'), wrong);
    for (const text of [' ' + r.code + ' ', url]) {
      const pasted = await phone.evaluate((text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', text);
        const box = document.getElementById('code');
        box.value = '';
        box.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
        return box.value;
      }, text);
      assert.equal(pasted, r.code);
    }
  }
  await phone.fill('#code', r.code.toLowerCase());
  await doIt(phone, 'join', true);
  await phone.waitForSelector('#pulse');
  await until(() => g.online.length === 3, 'late mobile user');
  if (flag('relay')) assert.equal((await state(phone)).net, 'HTTP');
  if (engine === 'chromium') await multiTouch(phone, g);
  else await phone.tap('#pulse');
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.tap('#boost');
  await until(() => g.players[2].boost > 0, 'boost after landscape rotation');
  await snap(phone, 'landscape');
  await phone.tap('#map-key');
  await phone.waitForSelector('.enlarged #map-note');
  await snap(phone, 'chart');
  const box = await phone.locator('#chart').boundingBox();
  await phone.touchscreen.tap(box.x + box.width * 0.68, box.y + box.height * 0.45);
  await until(
    async () =>
      (await Promise.all(pages.map((p) => p.evaluate(() => game.hud.pins?.length)))).every((n) => n === 1),
    'map marker',
  );
  const pins = await Promise.all(
    pages.map((p) =>
      p.evaluate(() => {
        const { x, y, id } = game.hud.pins[0];
        return { x, y, id };
      }),
    ),
  );
  assert.deepEqual(pins[0], pins[1]);
  assert.deepEqual(pins[0], pins[2]);
  assert.equal(pins[0].id, g.players[2].id);
  await first.keyboard.press('Tab');
  await first.waitForSelector('.enlarged #map-note');
  await snap(first, 'chart-friend');
  await first.keyboard.press('Escape');
  assert.equal(await first.locator('.enlarged').count(), 0);
  await phone.tap('#map-key');
  await phone.tap('button[data-do="sign"][data-n="1"]');
  await Promise.all(
    pages.map((p) => p.locator('.reaction b').filter({ hasText: 'Дай пас!' }).first().waitFor()),
  );
  await first.keyboard.press('Digit1');
  await Promise.all(
    pages.map((p) => p.locator('.reaction b').filter({ hasText: 'Спасибо!' }).first().waitFor()),
  );
  await snap(phone, 'signs');
  await phone.setViewportSize({ width: 390, height: 844 });
  const id = g.players[1].id;
  const conn = r.links.get(id);
  conn.wire.close();
  await until(() => r.links.get(id) && r.links.get(id) !== conn && g.online.length === 3, 'WebSocket resume');
  const who = await state(second);
  await until(async () => (await state(second)).ready, 'second user ready');
  assert.equal((await state(second)).id, id);
  const rel = r.links.get(id);
  await second.reload();
  await second.waitForSelector('#pulse');
  await until(() => r.links.get(id) && r.links.get(id) !== rel && g.online.length === 3, 'reload');
  assert.equal((await state(second)).id, id);
  console.log('Room healthy', await report());
  await snap(first, 'trio');
  if (tour) await play(g);
  else {
    if (flag('escort')) await escort(g, first, phone);
    // Short path expedites timer expiry only in this isolated test process.
    g.remaining = 0.15;
    await Promise.all(pages.map((p) => p.waitForSelector('.results')));
    await snap(phone, 'loss-phone');
    assert.equal(g.phase, 'loss');
  }
  await replay(g, first, second, phone);
}
// Isolated deterministic fixture on a real trio. The server places the
// participants in a clear lane. Only ordinary player input may wake the calf,
// switch its guide or earn points. Never used with the full-game driver.
async function escort(g, first, phone) {
  g.seed = 1;
  g.load(2, 2);
  g.foes = [];
  const base = g.score;
  const { x, y } = g.map.dock;
  const [pilot, , friend] = g.players;
  Object.assign(pilot, { x, y: y + 516 });
  Object.assign(g.calf, { x, y: y + 671 });
  Object.assign(friend, { x, y: y + 236 });
  const ready = (check) => Promise.all(pages.map((p) => p.waitForFunction(check)));
  await ready(() => game.lastSample?.calf?.mode === 0);
  await first.keyboard.press('Space');
  await until(() => g.calf?.guide === pilot.id, 'first guide');
  await Promise.all(pages.map((p) => p.waitForFunction((id) => game.lastSample?.calf?.guide === id, pilot.id)));
  await snap(first, 'escort');
  await wait(920);
  await phone.tap('#pulse');
  await until(() => g.calf?.guide === friend.id, 'guide transfer');
  await until(() => g.rescued, 'home with two guides');
  await ready(() => game.meta?.rescued && game.meta.roster.every((q) => q.family));
  assert.equal(g.score, base + 1600);
  await snap(phone, 'together');
  await ready(() => game.lastSample?.calf === null);
  console.log('Trio escort synchronized on every device');
}
async function replay(g, first, second, phone) {
  const id = g.players[1].id;
  await doIt(first, 'start');
  await Promise.all(pages.map((p) => p.waitForSelector('#pulse')));
  await until(
    () => g.total === 0 && g.stage === 1 && g.online.length === pages.length && g.phase === 'dive',
    'rematch',
  );
  await first.keyboard.press('Escape');
  await doIt(first, 'quit');
  await doIt(first, 'leave');
  await until(() => g.host === id && g.online.length === pages.length - 1, 'host transfer');
  await first.waitForSelector('.cover');
  if (phone) {
    await phone.tap('[data-do="pause"]');
    await doIt(phone, 'quit', true);
    await doIt(phone, 'leave', true);
  }
  await until(() => g.players.length === 1, 'last player');
  await second.keyboard.press('Escape');
  await until(() => g.paused, 'solo pause');
  await doIt(second, 'dismiss');
  await until(() => !g.paused, 'resume');
  await second.keyboard.press('Escape');
  await doIt(second, 'quit');
  await doIt(second, 'leave');
  await until(() => host.health().rooms === 0 && host.health().transports === 0, 'complete cleanup');
  assert.deepEqual(errors, []);
  console.log(engine, 'passed', tour ? 'full game' : 'smoke', flag('relay') ? 'with backup' : 'WS');
}
try {
  await run();
} catch (e) {
  console.error(await report().catch(() => null));
  for (const [i, p] of pages.entries())
    await p.screenshot({ path: dir + '/error-' + i + '.png', timeout: 8000 }).catch(() => {});
  throw e;
} finally {
  await br.close();
  await host.close();
}
