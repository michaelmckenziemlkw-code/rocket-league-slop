import { Rooms, CLIENT_LIMIT, ROOM_LIMIT } from '../server/rooms.js';
import { PROTOCOL } from '../shared/design.js';

const rooms = Number(process.argv[2] || 4);
const peers = Number(process.argv[3] || 3);
const secs = Number(process.argv[4] || 120);
if (
  !Number.isInteger(rooms) ||
  !Number.isInteger(peers) ||
  rooms < 1 ||
  peers < 1 ||
  rooms > ROOM_LIMIT ||
  peers * rooms > CLIENT_LIMIT ||
  peers > 4
)
  throw Error('Use 1..16 rooms, 1..4 players, <=56 total');
const hub = new Rooms(),
  clients = [];
const costs = [];
let sent = 0,
  bytes = 0;
function sink(data, frame) {
  bytes += Buffer.byteLength(data);
  if (frame) sent++;
}
const cpuStart = process.cpuUsage();
for (let i = 0; i < rooms; i++) {
  const party = [];
  let code = '';
  for (let k = 0; k < peers; k++) {
    const c = hub.attach({ send: sink, close() {} }, 0);
    hub.accept(c, { t: 'join', name: 'А', v: PROTOCOL, code }, 0);
    code = c.room.code;
    party.push(c);
    clients.push(c);
  }
  const g = party[0].room.g;
  g.start(i * 616532, 2);
  g.load(3, 3);
}
let max = 0;
for (let i = 0; i < secs * 120; i++) {
  const now = (i / 120) * 1000;
  const t = performance.now();
  if (i % 4 === 0)
    for (let k = 0; k < clients.length; k++) {
      const c = clients[k],
        g = c.room.g;
      if (g.phase !== 'dive') {
        g.start(4342, 2);
        g.load(3, 3);
      }
      hub.accept(
        c,
        [g.rev, i + 1, Math.cos(i * 0.003 + k), Math.sin(i * 0.004 - k), i % 64 === 0 ? 3 : 0],
        now,
      );
    }
  hub.tick(now);
  costs.push(performance.now() - t);
  if (i % 120 === 0) max = Math.max(max, process.memoryUsage().rss);
}
const cpu = process.cpuUsage(cpuStart);
costs.sort((a, b) => a - b);
console.log({
  rooms,
  peers,
  secs,
  delivered: sent,
  HzPerPlayer: sent / clients.length / secs,
  KiBpsPerPlayer: bytes / clients.length / secs / 1024,
  cpuPercentOfOneCore: (cpu.user + cpu.system) / 1e4 / secs,
  maxSampledRssMiB: max / 1048576,
  p99ms: costs[Math.floor(0.99 * costs.length)],
  slowestMs: costs.at(-1),
});
hub.close();
