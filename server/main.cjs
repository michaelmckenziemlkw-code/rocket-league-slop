const { application } = require('./application.js');
const { selfTest } = require('./selftest.js');
const { join } = require('node:path');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4104);
const app = application({
  site: join(__dirname, 'site'),
  source: process.env.SOURCE,
  revision: process.env.RELEASE,
  probe: true,
});
async function start() {
  const actual = await app.listen(host, port);
  const check = await selfTest(host === '0.0.0.0' ? '127.0.0.1' : host, actual, app);
  app.markReady(check);
  console.log('Ready on http://' + host + ':' + actual + '/');
}
process.on('SIGUSR2', () => {
  const closing = app.drain();
  if (closing) closing.then(() => process.exit(0));
});
process.on('SIGTERM', () => app.close().then(() => process.exit(0)));
start().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
