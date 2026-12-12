import http from 'node:http'
import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { pipeline } from 'node:stream'
import { isIPv4 } from 'node:net'
import { fileURLToPath } from 'node:url'

const host = process.argv[2]
const port = 3102
const revision = process.argv[3]
if (!isIPv4(host) || host === '0.0.0.0' || !/^[a-f0-9]{40}$/.test(revision)) {
  throw Error('Expected interface IPv4 and release commit')
}
const root = fileURLToPath(new URL('./site/', import.meta.url))
const source = readFileSync(
  new URL('./source-revision', import.meta.url),
  'utf8',
).trim()
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.hdr': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
}
const files = new Map()
function register(name) {
  const path = join(root, name)
  const info = statSync(path)
  if (!info.isFile() || !info.size || !types[extname(name)])
    throw Error('Invalid asset ' + name)
  files.set('/' + name, { path, size: info.size, mime: types[extname(name)] })
}
register('index.html')
for (const dir of ['assets', 'art', 'licenses']) {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (entry.isFile()) register(dir + '/' + entry.name)
  }
}
files.set('/', files.get('/index.html'))
const html = readFileSync(files.get('/').path, 'utf8')
const needed = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map(
  (m) => m[1],
)
if (needed.length < 2) throw Error('Missing Genesis entry points')
for (const name of [
  ...needed,
  'art/car.glb',
  'art/day.hdr',
  'art/rain.hdr',
  'art/sunset.hdr',
]) {
  if (!files.has('/' + name)) throw Error('Missing ' + name)
}
const health =
  JSON.stringify({ service: 'apex-genesis', revision, source }) + '\n'
const etag = '"' + revision + '"'
const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const route = req.url.split('?', 1)[0]
  if (route === '/health') {
    res
      .writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      })
      .end(health)
    return
  }
  // No filesystem paths from the request. Only the prebuilt client is addressable.
  const file = files.get(route)
  if (!file) return res.writeHead(404).end()
  res.setHeader('Cache-Control', 'public, no-cache')
  res.setHeader('ETag', etag)
  if (req.headers['if-none-match'] === etag) return res.writeHead(304).end()
  res.writeHead(200, { 'Content-Type': file.mime, 'Content-Length': file.size })
  if (req.method === 'HEAD') return res.end()
  pipeline(createReadStream(file.path), res, () => {})
})
server.maxConnections = 64
server.listen(port, host, () => console.log('Genesis', revision, host, port))
