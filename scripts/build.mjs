import { build } from 'esbuild';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile, cp, rm, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const qa = process.argv.includes('--qa');
const dist = resolve(root, qa ? 'out/qa' : 'dist'),
  site = join(dist, 'site');
await rm(dist, { recursive: true, force: true });
await mkdir(site, { recursive: true });
await cp('public', site, { recursive: true });
await cp('index.html', join(site, 'index.html'));
await mkdir(join(site, 'fonts'));
await mkdir(join(site, 'licenses'));
for (const font of ['manrope', 'cormorant-garamond']) {
  const src = 'node_modules/@fontsource-variable/' + font;
  for (const set of ['latin', 'cyrillic']) {
    const base = font + '-' + set;
    await cp(join(src, 'files', base + '-wght-normal.woff2'), join(site, 'fonts', base + '.woff2'));
  }
  await cp(join(src, 'LICENSE'), join(site, 'licenses', font + '.txt'));
}
await cp('node_modules/ws/LICENSE', join(site, 'licenses', 'ws.txt'));
await cp('NOTICES.md', join(site, 'licenses', 'readme.txt'));
const common = { bundle: true, logLevel: 'info', legalComments: 'inline', charset: 'utf8' };
await build({
  ...common,
  entryPoints: ['server/main.cjs'],
  outfile: join(dist, 'server.cjs'),
  format: 'cjs',
  target: 'node22',
  platform: 'node',
  external: ['bufferutil', 'utf-8-validate'],
  define: { 'process.env.WS_NO_BUFFER_UTIL': '"1"', 'process.env.WS_NO_UTF_8_VALIDATE': '"1"' },
});
await build({
  ...common,
  entryPoints: ['client/app.js'],
  outdir: site,
  format: 'esm',
  target: ['chrome104', 'safari16', 'firefox107'],
  minify: true,
  define: { __QA__: qa ? 'true' : 'false' },
  external: ['/fonts/*', '/illustrations/*'],
});
for (const p of ['app.js', 'app.css', 'index.html', 'illustrations/compact.json', 'illustrations/full.json']) {
  const bytes = await readFile(join(site, p));
  await writeFile(join(site, p + '.gz'), gzipSync(bytes, { level: 9 }));
}
