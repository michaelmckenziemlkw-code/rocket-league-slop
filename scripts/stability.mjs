// Chromium QA only. Shorten each stage in the isolated local room to stress
// scene turnover; never send test commands to a public service.
import { chromium } from 'playwright-core';
import { application } from '../server/application.js';
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';

const flag = (name) => process.argv.includes('--' + name);
const restore = flag('restore'),
  auto = flag('adaptive'),
  cycles = Number(process.argv.find((a) => /^\d+$/.test(a)) || 12);
const app = application({ site: 'out/qa/site' });
const origin = 'http://127.0.0.1:' + (await app.listen()) + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: [
    '--disable-dev-shm-usage',
    '--enable-precise-memory-info',
    auto || restore ? '--enable-unsafe-swiftshader' : '--disable-gpu',
  ],
});
try {
  const page = await browser.newPage({
    viewport: auto ? { width: 1280, height: 766 } : { width: 760, height: 490 },
  });
  const cdp = await page.context().newCDPSession(page);
  const faults = [];
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) faults.push([r.status(), r.url()].join(' '));
  });
  page.on('console', (m) => {
    if (m.type() === 'error') faults.push(m.text());
  });
  // Release protocol handles, otherwise DevTools itself pins removed HUD nodes.
  const until = async (fn, args) => {
    const handle = await page.waitForFunction(fn, args, { timeout: 35000 });
    await handle.dispose();
  };
  const click = (key) =>
    page
      .locator('button[data-do="' + key + '"]:visible')
      .last()
      .click();
  await page.addInitScript(
    (q) => localStorage.setItem('glow:v1:prefs', JSON.stringify({ quality: q, master: 0.1 })),
    auto ? -1 : 1,
  );
  await page.goto(origin + (!restore && !auto ? '?cpu' : ''));
  await page.locator('.cover').waitFor();
  await page.locator('#startup').waitFor({ state: 'hidden' });
  if (auto) {
    const paths = [];
    for (let i = 0; i < 22; i++) {
      await wait(1000);
      const p = await page.evaluate(() => [
        !!game.r.gl,
        game.level,
        Math.round(game.fps),
        game.recovering === true,
      ]);
      paths.push(p);
      console.log('auto', i + 1, ...p);
      if (p[0] === false && p[3] === false && i >= 16) break;
    }
    assert.ok(
      paths.some((p) => p[0]),
      'WebGL context required to test quality reduction',
    );
    assert.ok(paths.at(-1)[2] > 0);
    assert.equal(await page.locator('#sea').count(), 1);
  }
  await click('create');
  await page.locator('.roomcode').waitFor();
  const [room] = app.rooms.rooms.values(),
    g = room.g;
  const sample = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const counts = await cdp.send('Memory.getDOMCounters');
    const sizes = await cdp.send('Runtime.getHeapUsage');
    const info = await page.evaluate(() => ({
      audio: game.sound.context?.state,
      voices: game.sound.effects?.active,
      musicCached: game.sound.score?.cache.size,
      audioLoads: performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.mp3')).length,
      canvases: document.querySelectorAll('canvas').length,
      held: game.dive.bursts.length + game.dive.echoes.length,
      history: game.net.stream.frames.length,
      commands: game.net.stream.predictor.recent.length,
      fps: Math.round(game.fps),
      gl: !!game.r.gl,
    }));
    return {
      ...counts,
      heapMiB: +(sizes.usedSize / 1048576).toFixed(2),
      externalMiB: +(sizes.backingStorageSize / 1048576).toFixed(2),
      ...info,
    };
  };
  const checkpoint = async () => {
    const entry = await sample();
    console.log(JSON.stringify(entry));
    return entry;
  };
  let base, last;
  for (let i = 0; i < (auto || restore ? 1 : cycles); i++) {
    await click('start');
    await page.locator('#pulse').waitFor();
    await until(() => game.lastSample?.me?.online);
    const c = g.online.length;
    assert.equal(c, 1);
    if (restore) {
      await page.evaluate(() => game.r.gl.getExtension('WEBGL_lose_context').loseContext());
      await until(() => !game.recovering && !game.r.gl && game.meta.paused && game.modal === 'pause');
      await page.keyboard.press('Escape');
      await until(() => game.active);
      assert.equal(await page.locator('#sea').count(), 1);
    }
    await page.keyboard.press('Space');
    await page.keyboard.down('KeyW');
    await until(() => game.lastSample?.me?.vy < -40);
    await page.keyboard.up('KeyW');
    await page.keyboard.press('Tab');
    await until(() => game.hud.big);
    await page.keyboard.press('Escape');
    await until(() => !game.hud.big);
    await page.keyboard.press('Escape');
    await until(() => game.modal === 'pause' && game.meta.paused);
    await click('prefs');
    await click('dismiss');
    await page.keyboard.press('Escape');
    await until(() => game.active);
    for (const z of [1 + (i % 2), 3 + (i % 2)]) {
      g.complete();
      await page.locator('.pick').first().waitFor();
      await page
        .locator('.pick')
        .nth(i % 3)
        .click();
      await page
        .locator('.route')
        .nth((z - 1) % 2)
        .click();
      await click('ready');
      await until(() => game.self.pick >= 0);
      g.nextStage();
      await until(
        (zone) => game.meta.zone === zone && game.mode === 'dive' && game.lastSample?.map?.zone === zone,
        z,
      );
      await page.keyboard.press('Shift');
      await wait(235);
    }
    g.complete();
    await until(() => game.mode === 'rise' && game.lastSample?.map?.zone === 5);
    await wait(300);
    if (i % 2 === 0) {
      g.end(true);
      await page.locator('.vista').waitFor();
      await click('reveal');
    } else g.end(false);
    await page.locator('.results').waitFor();
    await click('lobby');
    await page.locator('.roomcode').waitFor();
    await wait(375);
    if (i === 2 || i === cycles - 1 || i % 4 === 0) {
      console.log('cycle', i + 1);
      last = await checkpoint();
      if (i === 2) base = last;
    }
    assert.deepEqual(faults, []);
  }
  if (base && cycles >= 6) {
    await wait(3300);
    last = await checkpoint();
    if (flag('diagnose')) {
      await cdp.send('DOM.enable');
      await cdp.send('DOM.getDocument', { depth: 0 });
      const { detachedNodes } = await cdp.send('DOM.getDetachedDomNodes');
      console.log(
        'Detached',
        detachedNodes.length,
        detachedNodes
          .slice(0, 8)
          .map((d) => [d.treeNode.nodeName, d.treeNode.attributes, d.retainedNodeIds.length]),
      );
    }
    assert.ok(last.jsEventListeners <= base.jsEventListeners + 15);
    assert.ok(last.nodes <= base.nodes + 120);
    assert.ok(last.heapMiB < base.heapMiB + 4, 'JS heap growth');
    assert.ok(last.voices < 30);
    assert.equal(last.canvases, base.canvases);
    assert.equal(last.audio, 'running');
    assert.equal(last.history, 0);
    assert.equal(last.commands, 0);
    assert.ok(last.audioLoads <= 8);
  }
  await page.evaluate(() => game.net.stop());
  await wait(210);
  assert.equal(app.health().rooms, 0);
  assert.equal(app.rooms.clients.size, 0);
  assert.deepEqual(faults, []);
  console.log('PASS', restore ? 'restore' : auto ? 'auto' : 'turnover');
} finally {
  await browser.close();
  await app.close();
}
