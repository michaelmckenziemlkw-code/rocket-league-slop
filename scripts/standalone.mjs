import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const files = await readdir('dist/assets')
const bundle = async (ext) =>
  readFile('dist/assets/' + files.find((name) => name.endsWith(ext)), 'utf8')
const art = {}
for (const name of await readdir('dist/art')) {
  art[name] = (await readFile('dist/art/' + name)).toString('base64')
}
const notices = []
for (const name of await readdir('dist/licenses')) {
  notices.push(await readFile('dist/licenses/' + name, 'utf8'))
}
const html = await readFile('dist/index.html', 'utf8')
const css = await bundle('.css')
const js = await bundle('.js')
const output = html
  .replace(/<link rel="stylesheet" [^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    /<script type="module" [^>]+><\/script>/,
    () =>
      '<script>window.embeddedArt=' +
      JSON.stringify(art) +
      '</script>\n<script type="module">' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
  .replace(
    '</body>',
    () =>
      '<pre hidden id="licenses">' +
      notices.join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</pre></body>',
  )
if (output.includes('./assets/index-') || !output.includes('window.embeddedArt='))
  throw Error('Missing inline resources')
await mkdir('release', { recursive: true })
const file = resolve('release', 'Apex-Genesis.html')
await writeFile(file, output)
console.log(file, Math.round(Buffer.byteLength(output) / 1048576) + ' MiB')
