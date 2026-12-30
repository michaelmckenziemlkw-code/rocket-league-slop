// Observe only our own room's normal inbound snapshots, keeping tickets and links out of logs.
// Use the unmodified public game. The only output to it is keyboard and touch input.
import { chromium } from 'playwright-core';
import { application } from '../server/application.js';
import { driver } from './driver.js';
import { makeMap } from '../shared/world.js';
import { unpack } from '../shared/wire.js';
import { isLive, isEnd, VERSION, PROTOCOL } from '../shared/design.js';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
// This test creates one real room. By default run on loopback with dist/site.
// Only --vps and the expected 40-character web revision select the live game.
const vps = process.argv.indexOf('--vps');
const remote = vps !== -1;
if (remote) assert.match(process.argv[vps + 1] || '', /^[a-f0-9]{40}$/, 'Pass release SHA after --vps');
const opts = {
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: [
    '--disable-dev-shm-usage',
    '--disable-webgl',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-gpu',
  ],
};
if (remote && process.env.HTTP_PROXY) {
  const u = new URL(process.env.HTTP_PROXY);
  opts.proxy = { server: u.origin };
  if (u.username)
    Object.assign(opts.proxy, {
      username: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
    });
}
const browser = await chromium.launch(opts);
const host = remote ? null : application({ site: 'dist/site' });
const target = remote ? 'http://91.205.220.52:3104/' : 'http://127.0.0.1:' + (await host.listen()) + '/';
const people = [],
  errors = [],
  failures = {},
  good = {},
  startTime = Date.now();
const log = (...a) => console.log(Math.round((Date.now() - startTime) * 0.001), ...a);
const update = (s, obj) => (obj[s] = (obj[s] || 0) + 1);
function rx(c, m) {
  if (m.t === 'hello') {
    c.id = m.id;
    c.connections++;
    return;
  }
  if (m.t === 'state') {
    if (c.meta?.rev > m.rev) return;
    if (c.meta?.rev !== m.rev) {
      c.last = null;
      c.frame = null;
      c.map = isLive(m.phase) ? makeMap(m.seed, m.stage, m.zone, m.lap) : null;
      log('phase', c.i, m.phase, m.stage, m.rev, m.score);
    }
    delete m.code;
    c.meta = m;
    return;
  }
  if (m.t === 'f' && m.p && c.meta?.rev === m.r && (!c.frame || c.frame.n < m.n)) {
    c.frame = unpack(m, c.meta, c.map);
    c.frames++;
    const p = c.frame.players.find((q) => q.id === c.id);
    if (p) {
      c.last = p;
      c.saved = Math.max(c.saved, p.saved);
    }
  }
}
async function load(i, url) {
  const touch = i === 2;
  const page = await browser.newPage({
    locale: 'ru-RU',
    viewport: touch ? { width: 390, height: 844 } : { width: i ? 800 : 960, height: i ? 515 : 565 },
    isMobile: touch,
    hasTouch: touch,
  });
  const c = (people[i] = {
    page,
    i,
    touch,
    keys: new Set(),
    id: 0,
    connections: 0,
    frames: 0,
    saved: 0,
    acts: 0,
    inputs: 0,
    bufferMiss: 0,
  });
  page.on('pageerror', (e) => errors.push([i, e.name, e.message.slice(0, 100)]));
  page.on('websocket', (ws) =>
    ws.on('framereceived', (f) => {
      if (typeof f.payload === 'string')
        try {
          rx(c, JSON.parse(f.payload));
        } catch (e) {
          errors.push([i, e.name]);
        }
    }),
  );
  page.on('response', async (r) => {
    const path = new URL(r.url()).pathname;
    if (r.status() >= 400) update(i + ' ' + path + ' ' + r.status(), failures);
    if (r.status() === 200 && path.startsWith('/audio/')) update(i + ' ' + path, good);
    if (path !== '/relay' || r.status() !== 200) return;
    try {
      const b = await r.json();
      for (const m of b.packets) rx(c, m);
    } catch (e) {
      c.bufferMiss = (c.bufferMiss || 0) + 1;
    }
  });
  page.setDefaultTimeout(28000);
  await page.addInitScript(
    (i) =>
      localStorage.setItem(
        'glow:v1:prefs',
        JSON.stringify({ name: ['Проверка А', 'Проверка Б', 'Проверка В'][i], stats: true, quality: 1 }),
      ),
    i,
  );
  if (!remote && process.argv.includes('--relay')) {
    await page.addInitScript(() => {
      window.WebSocket = class {
        constructor() {
          throw Error('Simulate unavailable WS');
        }
      };
    });
  }
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('#startup').waitFor({ state: 'hidden', timeout: 85000 });
  await page.locator('.cover').waitFor();
  assert.ok(await page.evaluate(() => !window.game || window.game === document.getElementById('game')));
  c.choose = (el) => (touch ? el.tap() : el.click());
  c.btn = (k) => c.choose(page.locator('button[data-do="' + k + '"]:visible').last());
  if (touch) {
    c.cdp = await page.context().newCDPSession(page);
    c.tap = (type, ...touchPoints) => c.cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  }
  log('client ready', i);
  return c;
}
async function release(c) {
  if (c.touch) {
    if (c.finger) await c.tap('touchEnd');
    c.finger = null;
    c.center = null;
  } else {
    for (const k of c.keys) await c.page.keyboard.up(k);
    c.keys.clear();
  }
}
async function steer(c) {
  const m = c.meta,
    f = c.frame,
    p = c.last,
    page = c.page;
  if (!m || !isLive(m.phase) || !p || !f || !c.map || p.down || p.escaped) {
    await release(c);
    return;
  }
  const now = Date.now();
  // Predict some travel from the most recent received position, then steer with the ordinary controls.
  const who = { ...p, x: p.x + p.vx * 0.176, y: p.y + p.vy * 0.176 };
  const cmd = driver({ ...f, map: c.map, phase: m.phase, quota: m.quota }, who, { slow: true, greed: 530 });
  const fire = Boolean(cmd.a & 1 && now - (c.lastPulse || 0) > 590 && p.pulse < 0.09);
  if (fire) {
    c.lastPulse = now;
    c.acts++;
  }
  if (c.touch) {
    if (!c.center) {
      const stick = await page.locator('#stick').boundingBox({ timeout: 950 });
      const wave = await page.locator('#pulse').boundingBox({ timeout: 950 });
      if (!stick || !wave) return;
      c.center = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2, id: 21 };
      c.wave = { x: wave.x + wave.width / 2, y: wave.y + wave.height / 2, id: 22 };
      c.radius = stick.width * 0.405;
    }
    if (!c.finger) {
      c.finger = c.center;
      await c.tap('touchStart', c.center);
    }
    const x = c.center.x + cmd.x * c.radius,
      y = c.center.y + cmd.y * c.radius;
    if (Math.hypot(x - c.finger.x, y - c.finger.y) > 2) {
      c.inputs++;
      c.finger = { x, y, id: 21 };
      await c.tap('touchMove', c.finger);
    }
    if (fire) {
      await c.tap('touchStart', c.finger, c.wave);
      await c.tap('touchEnd');
      c.finger = null;
    }
  } else {
    const next = new Set();
    if (Math.abs(cmd.x) > 0.397) next.add(cmd.x < 0 ? 'a' : 'd');
    if (Math.abs(cmd.y) > 0.397) next.add(cmd.y < 0 ? 'w' : 's');
    for (const k of c.keys)
      if (!next.has(k)) {
        await page.keyboard.up(k);
        c.inputs++;
      }
    for (const k of next)
      if (!c.keys.has(k)) {
        await page.keyboard.down(k);
        c.inputs++;
      }
    c.keys = next;
    if (fire) await page.keyboard.press('Space');
  }
}
const health = (c) => c.page.evaluate(() => fetch('/health', { cache: 'no-store' }).then((r) => r.json()));
async function leave(c) {
  if (!c?.btn) return;
  const page = c.page;
  page.setDefaultTimeout(6600);
  await release(c).catch(() => {});
  if (await page.locator('.cover').isVisible()) return;
  if (await page.locator('#pulse').isVisible()) {
    if (!(await page.locator('[data-do="quit"]:visible').count())) await c.btn('pause');
    await c.btn('quit');
    await c.btn('leave');
  } else if (await page.locator('.roomcode').isVisible()) await c.btn('back');
  else if (await page.locator('.results').isVisible()) await c.btn('leave');
  await page.locator('.cover').waitFor();
}
let final;
try {
  const one = await load(0, target);
  const h = await health(one);
  assert.ok(h.ready && h.service === 'surprise' && h.version === VERSION && h.protocol === PROTOCOL);
  if (remote) assert.equal(h.revision, process.argv[vps + 1]);
  await one.btn('create');
  await one.page.locator('.roomcode').waitFor();
  const link = one.page.url(),
    code = new URL(link).searchParams.get('room');
  const [two, phone] = await Promise.all([load(1, link), load(2, target)]);
  await two.btn('enter');
  await one.page.locator('.seat:not(.empty):not(.offline)').nth(1).waitFor();
  if (process.argv.includes('--relaxed')) await one.page.locator('[data-do="mode"][data-n="0"]').click();
  await one.btn('start');
  await Promise.all([one, two].map((c) => c.page.locator('#pulse').waitFor()));
  await one.page.keyboard.press('Space');
  await two.page.keyboard.press('e');
  await phone.btn('code');
  await phone.page.fill('#code', code);
  await phone.btn('join');
  await phone.page.locator('#pulse').waitFor();
  const active = await health(one);
  assert.ok(active.players >= 3);
  log('Trio active', active.players, 'server players');
  let at = 0;
  const visited = new Set(),
    deadline = Date.now() + 520000;
  while (Date.now() < deadline) {
    if (errors.length) throw Error('page errors');
    if (people.every((c) => isEnd(c.meta?.phase))) break;
    await Promise.all(
      people.map(async (c) => {
        const m = c.meta;
        if (!m) return;
        visited.add(m.phase + m.stage);
        if (m.phase === 'camp' && c.camp !== m.rev) {
          c.camp = m.rev;
          await release(c);
          await c.page.locator('.pick').first().waitFor({ timeout: 4500 });
          await c.choose(c.page.locator('.pick').nth(c.i));
          await c.choose(c.page.locator('.route').nth(m.stage % 2));
          await c.btn('ready');
        } else if (isLive(m.phase))
          await steer(c).catch((e) => {
            if (e.name !== 'TimeoutError') throw e;
          });
        else await release(c);
      }),
    );
    if (Date.now() > at) {
      at = Date.now() + 12000;
      log(
        'run',
        one.meta?.phase,
        one.meta?.stage,
        one.frame?.lit,
        'of',
        one.meta?.quota,
        people.map((c) => [c.last?.saved, c.last?.count, c.connections, c.frames, c.acts]),
      );
    }
    await wait(97);
  }
  await Promise.all(people.map((c) => release(c)));
  await Promise.all(people.map((c) => c.page.locator('.results').waitFor()));
  const scores = await Promise.all(people.map((c) => c.page.locator('.score-total').innerText()));
  log(
    'Final',
    JSON.stringify(scores),
    JSON.stringify([...visited]),
    people.map((c) => ({
      i: c.i,
      score: c.meta?.score,
      saved: c.saved,
      inputs: c.inputs,
      pulses: c.acts,
      frames: c.frames,
      rejoins: c.connections - 1,
      missedReads: c.bufferMiss,
    })),
  );
  assert.equal(new Set(scores).size, 1);
  assert.equal(Number(scores[0].replace(/\D/g, '')), one.meta.score);
  assert.equal(new Set(people.map((c) => c.id)).size, 3);
  assert.ok(
    people.every((c) => c.saved > 0 && c.meta?.score === one.meta.score && c.inputs > 12 && c.acts >= 2),
  );
  assert.ok(people.every((c) => c.meta.phase === 'win'));
  await one.btn('start');
  await Promise.all(people.map((c) => c.page.locator('#pulse').waitFor()));
  log('Rematch started', await Promise.all(people.map((c) => c.page.locator('#readout').innerText())));
  await leave(one);
  await wait(1500);
  log('Transfer', two.meta.host === two.id, two.meta.roster.length);
  assert.equal(two.meta.host, two.id);
  assert.equal(two.meta.roster.length, 2);
} finally {
  for (const c of people) await leave(c).catch((e) => log('leave under change', e.name));
  await wait(1500);
  if (people[0]) {
    final = await health(people[0]).catch(() => ({}));
    log('Cleanup', final.players, final.rooms, final.transports);
  }
  log(
    'Page errors',
    JSON.stringify(errors),
    'HTTP errors',
    JSON.stringify(failures),
    'loaded audio',
    Object.keys(good).length,
  );
  await browser.close();
  if (host) await host.close();
}
assert.deepEqual(errors, []);
if (!remote) {
  assert.deepEqual(failures, {});
  assert.deepEqual([final.players, final.rooms, final.transports], [0, 0, 0]);
}
log('PASS full game, shared score, rematch and host transfer');
