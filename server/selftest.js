import WebSocket from 'ws';
import { PROTOCOL } from '../shared/design.js';

// An actual loop through the bound socket before the installer marks a build
// healthy. No HTTP endpoint can trigger this check or supply its parameters.
export async function selfTest(host, port, app) {
  const start = performance.now(),
    origin = 'http://' + host + ':' + port;
  const peers = [];
  function wait(p, test) {
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => {
        p.watch.delete(check);
        fail(Error('No startup response'));
      }, 2700);
      function check(m) {
        if (!test(m)) return;
        clearTimeout(timer);
        p.watch.delete(check);
        ok(m);
      }
      p.watch.add(check);
    });
  }
  async function connect(code = '', resume = '') {
    const ws = new WebSocket('ws://' + host + ':' + port + '/ws', { origin, handshakeTimeout: 2500 });
    const p = {
      ws,
      watch: new Set(),
      send(x) {
        ws.send(JSON.stringify(x));
      },
    };
    peers.push(p);
    ws.on('error', () => {});
    ws.on('message', (data) => {
      const msg = JSON.parse(data);
      if (msg.t === 'hello') p.hello = msg;
      if (msg.t === 'state') p.state = msg;
      for (const check of p.watch) check(msg);
    });
    ws.on('open', () => p.send({ t: 'join', v: PROTOCOL, name: 'Проверка', paint: 0, code, resume }));
    await wait(p, (m) => m.t === 'state');
    return p;
  }
  async function leave(p) {
    if (p.ws.readyState !== 1) return;
    const closed = new Promise((resolve) => p.ws.once('close', resolve));
    p.send({ t: 'leave' });
    await closed;
  }
  try {
    const first = await connect(),
      code = first.hello.code;
    const [two, three] = await Promise.all([connect(code), connect(code)]);
    const inPlay = Promise.all(peers.map((p) => wait(p, (m) => m.t === 'f' && m.p.length === 3)));
    first.send({ t: 'start', r: first.state.rev });
    const [f] = await inPlay;
    const x0 = f.p[0][1];
    const moved = wait(three, (m) => m.t === 'f' && m.p[0][1] > x0 + 80 && m.p[0][17] === 1);
    first.send([f.r, 1, 1, 0, 0]);
    await moved;
    const back = two.hello;
    const away = wait(first, (m) => m.t === 'state' && m.roster.some((p) => !p.online));
    two.ws.terminate();
    await away;
    const again = await connect(code, back.resume);
    if (again.hello.id !== back.id || again.state.phase !== 'dive' || again.state.roster.length !== 3)
      throw Error('Could not resume');
    await Promise.all([leave(first), leave(three), leave(again)]);
    if (app.rooms.rooms.size || app.rooms.clients.size) throw Error('Startup cleanup failed');
    return { clients: 3, sync: true, resume: true, ms: Math.round(performance.now() - start) };
  } finally {
    for (const p of peers) if (p.ws.readyState !== 3) p.ws.terminate();
  }
}
