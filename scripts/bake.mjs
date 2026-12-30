import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { mkdir, writeFile, access } from 'node:fs/promises';
const out = 'public/illustrations';
await mkdir(out, { recursive: true });
const src = await build({ entryPoints: ['scripts/atlas.js'], bundle: true, format: 'iife', write: false });
const executablePath =
  process.env.CHROMIUM ||
  (await access('/usr/bin/chromium').then(
    () => '/usr/bin/chromium',
    () => undefined,
  ));
const br = await chromium.launch({ executablePath, args: ['--disable-gpu'] });
try {
  const p = await br.newPage();
  p.on('pageerror', (err) => console.error(err));
  await p.addScriptTag({ content: src.outputFiles[0].text });
  const save = async (name, data) => writeFile(out + '/' + name + '.webp', Buffer.from(data, 'base64'));
  for (const tier of ['full', 'compact']) {
    const map = await p.evaluate((k) => window.makePages(k), tier === 'full' ? 1 : 0.53);
    await writeFile(out + '/' + tier + '.json', JSON.stringify(map));
    for (let i = 0; i < map.sheets; i++)
      await save(tier + '-' + i, await p.evaluate((i) => window.encodePage(i), i));
    console.log(tier, map.sheets, 'sheets,', map.metadata.length, 'sprites');
  }
  for (let i = 1; i <= 4; i++) await save('zone-' + i, await p.evaluate((i) => window.thumb(i), i));
  for (let i = 0; i < 6; i++) await save('pilot-' + i, await p.evaluate((i) => window.avatar(i), i));
} finally {
  await br.close();
}
