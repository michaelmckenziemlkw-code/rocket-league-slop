// Run after "npm run build". Use the public client, local room and a long roster.
// Check horizontal overflow and hit testing, including narrow phones with text input.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { application } from '../server/application.js';

const dir = 'out/browser/layout';
await mkdir(dir, { recursive: true });
const host = application({ site: 'dist/site' });
const origin = 'http://127.0.0.1:' + (await host.listen()) + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--disable-webgl', '--disable-gpu'],
});
const screenSizes = [
  [320, 480],
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [393, 852],
  [412, 915],
  [430, 932],
  [420, 393],
  [480, 320],
  [500, 360],
  [568, 320],
  [620, 366],
  [640, 360],
  [667, 375],
  [736, 414],
  [812, 375],
  [844, 390],
  [932, 430],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1440, 900],
];
const errors = [];
let passes = 0;
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'ru-RU',
    reducedMotion: 'reduce',
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url().slice(origin.length).split('?')[0]]);
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      'glow:v1:prefs',
      JSON.stringify({ name: 'Большой странник', paint: 0, quality: 0, muted: true, stats: true }),
    );
    localStorage.setItem('glow:v1:book', JSON.stringify({ sessions: 3, wins: 1 }));
  });
  await page.goto(origin);
  await page.locator('#startup').waitFor({ state: 'hidden' });
  await page.evaluate(() => document.fonts.ready);
  const tap = (key) =>
    page
      .locator('button[data-do="' + key + '"]:visible')
      .last()
      .tap();
  async function inspect(key, sizes = screenSizes) {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      const defects = await page.evaluate(() => {
        const list = [];
        for (const node of document.querySelectorAll(
          '#overlay .popup, .room, .room-wrap, .modes, .customize, .window, .tr, .invite-line, .cards, .routes, .seats',
        )) {
          if (!node.closest('[inert]') && node.scrollWidth > node.clientWidth + 3)
            list.push([node.className, 'overflow', node.scrollWidth - node.clientWidth]);
        }
        const items = [...document.querySelectorAll('button:not(:disabled),input,#field-error,#stick')].filter(
          (el) => !el.closest('[inert]'),
        );
        for (const el of items) {
          const b = el.getBoundingClientRect();
          if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden') continue;
          const name = el.id || el.dataset.do || el.className;
          if (b.left < -2 || b.right > innerWidth + 2)
            list.push([name, 'edge', Math.round(b.left), Math.round(b.right)]);
          const y = b.top + b.height * 0.5;
          const x = b.left + b.width * 0.5;
          if (y < 0 || y >= innerHeight) {
            if (!el.closest('.room-wrap,.scroll,.intro,.stage,.popup')) list.push([name, 'unreachable']);
            continue;
          }
          if (
            el.matches('#field-error,#code,#nick,.writing button') &&
            (b.top < -2 || b.bottom > innerHeight + 2)
          )
            list.push([name, 'keyboard']);
          if (!el.matches('button,input') || getComputedStyle(el).pointerEvents === 'none') continue;
          const top = document.elementFromPoint(x, y);
          if (!el.contains(top)) list.push([name, 'covered', top?.id || top?.getAttribute('class')]);
        }
        return list;
      });
      passes++;
      if (defects.length) {
        console.log(key, width, height, JSON.stringify(defects));
        errors.push([key, width, height, defects]);
        await page.screenshot({ path: dir + '/' + key + '-' + width + 'x' + height + '.png' });
      }
    }
  }
  await inspect('home');
  await tap('code');
  await page.fill('#code', 'R');
  await page.keyboard.press('Enter');
  await page.locator('#field-error').waitFor();
  await inspect('keyboard', [
    [320, 265],
    [320, 280],
    [320, 315],
    [320, 320],
    [375, 334],
    [390, 350],
    [480, 154],
    [568, 139],
    [568, 157],
    [800, 168],
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await tap('dismiss');
  await tap('create');
  await page.locator('.roomcode').waitFor();
  const [{ g }] = host.rooms.rooms.values();
  for (const [i, name] of ['Звёздный капитан', 'Светлая-Гавань', 'Заблудившийся'].entries()) g.add(name, i + 1);
  g.dirty = true;
  await page.locator('.seat:not(.empty)').nth(3).waitFor();
  await inspect('lobby');
  await tap('start');
  await page.locator('#pulse').waitFor();
  await inspect('play');
  await page.setViewportSize({ width: 480, height: 320 });
  await page.tap('#map-key');
  await page.locator('#signals button').first().waitFor();
  await inspect('chart', [
    [480, 320],
    [568, 320],
    [844, 390],
    [390, 844],
    [320, 568],
    [1280, 720],
  ]);
  await page.locator('#map-note button').tap();
  for (const [width, height] of [
    [480, 320],
    [568, 320],
    [390, 844],
    [320, 480],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [i, p] of g.players.entries()) g.emit('sign', p, i, p.paint);
    await page.locator('.reaction').nth(3).waitFor();
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );
    const rects = await page
      .locator('.reaction')
      .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()));
    for (const [i, r] of rects.entries()) {
      assert.ok(r.left >= 0 && r.right <= width && r.top >= 0 && r.bottom <= height);
      for (const q of rects.slice(0, i))
        assert.ok(
          r.left >= q.right || r.right <= q.left || r.top >= q.bottom || r.bottom <= q.top,
          'signal overlap at ' + width + '×' + height,
        );
    }
    passes++;
  }
  g.lit = g.quota;
  g.complete();
  await page.locator('.interval').waitFor();
  await inspect('camp');
  g.nextStage();
  g.end(false);
  await page.locator('.results').waitFor();
  await inspect('end');
  console.log('Viewport cases', passes, 'issues', errors.length);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await host.close();
}
