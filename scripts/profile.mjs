// End-to-end appearance, record, and emulated Gamepad API checks.
// Scripted completion affects only this process's loopback room.
import { strict as assert } from 'node:assert';
import { mkdir } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright-core';
import { application } from '../server/application.js';

const dir = 'out/browser/profile';
await mkdir(dir, { recursive: true });
const host = application({ site: 'out/qa/site' });
const origin = 'http://127.0.0.1:' + (await host.listen()) + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: [
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-webgl',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
  ],
});
const errors = [];
const play = (page, key) =>
  page
    .locator('button[data-do="' + key + '"]:visible')
    .last()
    .click();
const shot = async (page, key) => {
  await wait(450);
  const clipped = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.popup,.window,.scroll,.room-wrap,.wake-list button'))
      .filter((x) => x.scrollWidth - x.clientWidth > 2)
      .map((x) => [x.className, x.scrollWidth - x.clientWidth]),
  );
  if (process.argv.includes('--frames')) await page.screenshot({ path: dir + '/' + key + '.png' });
  const offset = await page.evaluate(() => [
    document.body.scrollLeft,
    document.body.scrollTop,
    document.querySelector('#overlay').getBoundingClientRect().x,
    document.querySelector('#overlay').getBoundingClientRect().y,
  ]);
  console.log(key, offset);
  assert.deepEqual(offset, [0, 0, 0, 0]);
  assert.deepEqual(clipped, [], key);
};
const ready = async (page, fn, arg) => {
  const handle = await page.waitForFunction(fn, arg, { timeout: 15000 });
  await handle.dispose();
};
const enter = async (mobile) => {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1100, height: 720 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ' / ' + r.status());
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem('glow:v1:prefs'))
      localStorage.setItem(
        'glow:v1:prefs',
        JSON.stringify({ name: 'Большой странник', paint: 0, muted: true, quality: 1 }),
      );
    const pad = (window.pad = {
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  return page;
};
const gamepad = async (page, btn) => {
  await page.evaluate((i) => (window.pad.buttons[i].pressed = true), btn);
  await ready(page, (i) => game.input.padKeys[i], btn);
  await page.evaluate((i) => (window.pad.buttons[i].pressed = false), btn);
  await ready(page, (i) => !game.input.padKeys[i], btn);
};
try {
  const phone = await enter(true);
  await phone.goto(origin + '?cpu');
  await phone.locator('#startup').waitFor({ state: 'hidden' });
  await play(phone, 'book');
  await play(phone, 'wakes');
  await shot(phone, 'locked');
  assert.equal(await phone.locator('[data-do="wake"]:disabled').count(), 5);
  await phone.keyboard.press('Escape');
  await phone.keyboard.press('Escape');
  await play(phone, 'create');
  await phone.locator('.roomcode').waitFor();
  const pc = await enter(false);
  await pc.goto(phone.url() + '&cpu');
  await pc.locator('#startup').waitFor({ state: 'hidden' });
  await play(pc, 'enter');
  await pc.locator('.roomcode').waitFor();
  const [room] = host.rooms.rooms.values(),
    g = room.g;
  const [a, b] = g.players;
  assert.notEqual(a.paint, b.paint);
  await play(phone, 'start');
  await ready(pc, () => game.active && game.lastSample?.n >= 15);
  g.score = 6677;
  g.total = 14;
  g.lap = 2;
  for (const p of g.players)
    Object.assign(p, { saved: 7, best: 3, ran: true, passes: 1, hits: 1, duets: 4, relics: 15 });
  g.end(true);
  await phone.locator('.results').waitFor();
  await shot(phone, 'results');
  await play(phone, 'wakes');
  await shot(phone, 'unlocked');
  assert.equal(await phone.locator('[data-do="wake"]:disabled').count(), 0);
  await phone.locator('[data-do="wake"][data-n="3"]').tap();
  await ready(pc, () => game.meta.roster[0].wake === 3);
  await play(phone, 'dismiss');
  await play(phone, 'lobby');
  await phone.locator('.roomcode').waitFor();
  await play(pc, 'wakes');
  await pc.locator('[data-do="wake"][data-n="5"]').click();
  await play(pc, 'dismiss');
  await ready(phone, () => game.meta.roster[1].wake === 5);
  await shot(pc, 'wide');
  await shot(phone, 'phone');
  await phone.setViewportSize({ width: 320, height: 568 });
  await shot(phone, 'small');
  await play(phone, 'wakes');
  await shot(phone, 'small-wakes');
  await phone.setViewportSize({ width: 568, height: 320 });
  await shot(phone, 'landscape-wakes');
  await play(phone, 'dismiss');
  await shot(phone, 'landscape');
  await pc.reload();
  await ready(pc, () => game.net.ready && game.self?.wake === 5 && game.meta.roster[0].wake === 3);
  assert.equal(g.players[1], b);
  await play(phone, 'start');
  await ready(pc, () => game.active && game.lastSample?.me?.wake === 5);
  await pc.evaluate(() => (window.pad.axes = [0.99, 0.02]));
  await ready(pc, () => game.lastSample?.me?.vx > 75);
  const moves = [];
  const issue = g.emit.bind(g);
  g.emit = (type, p, ...rest) => {
    if (p.id === b.id) moves.push([type, Math.round(g.time * 10) / 10]);
    issue(type, p, ...rest);
  };
  await gamepad(pc, 0);
  await ready(pc, () => game.lastSample?.me?.pulse > 0.1);
  await gamepad(pc, 1);
  await ready(pc, () => game.lastSample?.me?.boost > 0);
  await pc.evaluate(() => (window.pad.axes = [0, 1]));
  await shot(pc, 'wake-on');
  assert.ok(moves.some(([type]) => type === 'pulse'));
  assert.ok(moves.some(([type]) => type === 'boost'));
  await pc.evaluate(() => (window.pad.axes = [0, 0]));
  await gamepad(pc, 3);
  await ready(pc, () => game.hud.big);
  await gamepad(pc, 15);
  await ready(pc, () => !game.hud.big);
  await phone.locator('.reaction b').filter({ hasText: 'Ура!' }).first().waitFor();
  await gamepad(pc, 3);
  await ready(pc, () => game.hud.big);
  await gamepad(pc, 9);
  await ready(pc, () => !game.hud.big);
  await gamepad(pc, 9);
  await ready(pc, () => game.modal === 'pause');
  await gamepad(pc, 1);
  await ready(pc, () => game.active);
  g.end(false);
  await pc.locator('.results').waitFor();
  await play(pc, 'leave');
  await play(phone, 'leave');
  await ready(phone, () => game.mode === 'menu');
  await phone.setViewportSize({ width: 390, height: 844 });
  await play(phone, 'book');
  await shot(phone, 'progress');
  await pc.reload();
  await ready(pc, () => game.mode === 'menu' && game.ready);
  assert.equal(await pc.evaluate(() => game.prefs.wake), 5);
  await play(pc, 'create');
  await ready(pc, () => game.self?.wake === 5);
  await play(pc, 'back');
  await wait(250);
  assert.deepEqual(errors, []);
  assert.equal(host.health().rooms, 0);
  console.log('PASS profile, persisted unlocks, two clients, rejoin and emulated controller');
} finally {
  await browser.close();
  await host.close();
}
