import { width, height, size, tickMs, move, replay } from './shared.js';
import { displayPosition, nextCorrection, sampleOpponent } from './smoothing.js';

const get = id => document.getElementById(id);
const status = get('status');
const ctx = get('field').getContext('2d');
const controlKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
const keys = new Set();
const cube = { x: 320, y: 270 };
let socket;
let id;
let hostCube;
let remoteFrames = [];
let history = [];
let outbox = [];
let sequence = 0;
let lastSnapshot;
let offset;
let delay;
let playhead;
let ownCorrection = null;
let serverLoop;
let serverGap;
let serverDroppedBaseline = 0;
let report;

function resetReport() {
  serverDroppedBaseline = hostCube?.dropped ?? 0;
  report = { rtts: [], gaps: [], serverGaps: [], corrections: 0, maxCorrection: 0, disconnects: 0, missedSnapshots: 0, intervals: [], delivery: [], droppedOutbound: 0, droppedServer: 0, maxExtrapolationMs: 0 };
}
resetReport();

function push(list, value) {
  list.push(value);
  if (list.length > 600) list.shift();
}

function send(message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function flush() {
  if (!outbox.length || socket?.readyState !== WebSocket.OPEN || socket.bufferedAmount > 12_000) return;
  const batch = outbox.splice(0, 24);
  send({ type: 'input', first: batch[0].id, steps: batch.map(command => command.input) });
}

function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  let roomFull = false;
  socket.addEventListener('message', event => {
    const data = JSON.parse(event.data);
    const now = performance.now();
    if (data.type === 'full') {
      roomFull = true;
      status.textContent = 'Комната заполнена · 2 / 2';
    }
    if (data.type === 'welcome') {
      id = data.id;
      cube.x = data.x;
      cube.y = data.y;
      history = [];
      outbox = [];
      remoteFrames = [];
      hostCube = undefined;
      serverDroppedBaseline = 0;
      lastSnapshot = undefined;
      serverLoop = undefined;
      serverGap = undefined;
      offset = undefined;
      delay = 100;
      playhead = undefined;
      ownCorrection = null;
      sequence = 0;
      status.textContent = 'В сети';
      send({ type: 'ping', clientTime: now });
    }
    if (data.type === 'pong') push(report.rtts, now - data.clientTime);
    if (data.type !== 'state' || id === undefined) return;
    if (lastSnapshot) {
      push(report.gaps, now - lastSnapshot.arrival);
      serverGap = data.time - lastSnapshot.time;
      push(report.serverGaps, serverGap);
      report.missedSnapshots += Math.max(0, data.sequence - lastSnapshot.sequence - 1);
    }
    lastSnapshot = { sequence: data.sequence, arrival: now, time: data.time };
    serverLoop = data.loop;
    const transit = now - data.time;
    offset = Math.min(transit, (offset ?? transit) + .09);
    delay = Math.min(350, Math.max(100 + transit - offset, delay - 1));
    const own = data.cubes.find(peer => peer.id === id);
    const other = data.cubes.find(peer => peer.id !== id);
    status.textContent = `В сети · ${data.cubes.length} / 2`;
    if (own) {
      hostCube = own;
      report.droppedServer = (own.dropped ?? 0) - serverDroppedBaseline;
      history = history.filter(command => command.id > own.ack);
      const predicted = {};
      replay(predicted, own, history);
      const delta = Math.hypot(cube.x - predicted.x, cube.y - predicted.y);
      if (delta > 2) report.corrections++;
      report.maxCorrection = Math.max(report.maxCorrection, delta);
      if (get('self').value === 'reconcile') {
        ownCorrection = get('vector').checked ? nextCorrection(ownCorrection, cube, predicted, now) : null;
        Object.assign(cube, predicted);
      }
    }
    if (!other || remoteFrames.at(-1)?.id !== other.id) remoteFrames.length = 0;
    if (other) push(remoteFrames, { ...other, time: data.time });
  });
  socket.addEventListener('close', () => {
    if (roomFull) return;
    report.disconnects++;
    id = undefined;
    keys.clear();
    remoteFrames = [];
    hostCube = undefined;
    ownCorrection = null;
    status.textContent = 'Связь потеряна · повтор…';
    setTimeout(connect, 1500);
  });
}
connect();

function readInput() {
  return [
    Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')),
    Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')),
  ];
}

window.addEventListener('keydown', event => {
  if (!controlKeys.has(event.code) || event.target instanceof HTMLSelectElement) return;
  keys.add(event.code);
  event.preventDefault();
});
window.addEventListener('keyup', event => {
  if (keys.delete(event.code)) flush();
});
function releaseControls() {
  keys.clear();
  flush();
}
window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', releaseControls);
// Finish sending the last movement even after input stops or rendering pauses.
setInterval(flush, 32);
for (const id of ['self', 'vector', 'smooth']) {
  get(id).addEventListener('change', () => {
    ownCorrection = null;
    get('field').focus({ preventScroll: true });
  });
}
get('reset').addEventListener('click', resetReport);
get('export').addEventListener('click', () => {
  const output = {
    mode: get('self').value, smoothOpponent: get('smooth').checked, vectorSmoothing: get('vector').checked, ...report,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(output, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'apex-net-lab.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
setInterval(() => {
  send({ type: 'ping', clientTime: performance.now() });
}, 700);

function opponent(now) {
  if (!remoteFrames.length) return null;
  const target = now - offset - delay;
  playhead = Math.max(playhead ?? target, target);
  while (remoteFrames.length > 2 && remoteFrames[1].time <= playhead) remoteFrames.shift();
  if (!get('smooth').checked) return remoteFrames.at(-1);
  const [a, b] = remoteFrames;
  const { position, forecastMs } = sampleOpponent(a, b, playhead, get('vector').checked);
  report.maxExtrapolationMs = Math.max(report.maxExtrapolationMs, forecastMs);
  return position;
}

function draw(player, color, outline = false) {
  if (!player) return;
  const x = player.x - size / 2;
  const y = player.y - size / 2;
  if (outline) {
    ctx.strokeStyle = color;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(x - 2, y - 2, size + 4, size + 4);
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
  }
}

function paint(now) {
  ctx.fillStyle = '#141e25';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#25343d';
  ctx.beginPath();
  for (let x = 40; x < width; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 40; y < height; y += 40) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  draw(opponent(now), '#5ad7d3');
  const mode = get('self').value;
  const own = mode === 'server' ? hostCube : displayPosition(cube, ownCorrection, now);
  draw(own, '#ff9053');
  draw(hostCube, '#f4ccae', true);
}

const ms = value => Number.isFinite(value) ? `${Math.round(value)} мс` : '—';
const max = values => values.length ? Math.max(...values) : undefined;
const percentile = values => {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * .95) - 1];
};

function showMetrics(now) {
  const snapshotAge = lastSnapshot ? now - lastSnapshot.arrival : null;
  const ackAge = history.length ? now - history[0].time : 0;
  const serverQueue = hostCube?.queued ?? null;
  const serverQueueWait = hostCube?.queueWait ?? null;
  push(report.delivery, { snapshotAge, ackAge, serverQueue, outbound: outbox.length,
    serverLoop: serverLoop ?? null, serverGap: serverGap ?? null, serverQueueWait });
  get('loop').textContent = serverLoop ? `${ms(serverLoop.p95)} / ${ms(serverLoop.max)} · ${serverLoop.utilization}%` : '—';
  get('server-gaps').textContent = `${ms(serverGap)} / ${ms(max(report.serverGaps))}`;
  get('server-queue-wait').textContent = serverQueueWait === null ? '—' : ms(serverQueueWait);
  get('delivery').textContent = `${snapshotAge === null ? '—' : ms(snapshotAge)} / ${ms(ackAge)}`;
  get('queues').textContent = `${outbox.length} / ${serverQueue ?? '—'}`;
  get('dropped').textContent = `${report.droppedOutbound} / ${report.droppedServer}`;

  get('rtt').textContent = `${ms(report.rtts.at(-1))} / ${ms(percentile(report.rtts))}`;
  get('gaps').textContent = `${ms(report.gaps.at(-1))} / ${ms(max(report.gaps))}`;
  get('pending').textContent = history.length;
  get('corrections').textContent = `${report.corrections} / ${report.maxCorrection.toFixed(1)} px`;
  get('loss').textContent = `${report.disconnects} / ${report.missedSnapshots}`;
  const recent = report.intervals.slice(-60);
  get('fps').textContent = recent.length ? Math.round(recent.length * 1000 / recent.reduce((a, b) => a + b, 0)) : '—';
}

let previous = performance.now();
let accumulator = 0;
let lastMetrics = 0;
function frame(now) {
  const elapsed = Math.max(0, now - previous);
  previous = now;
  if (!document.hidden) {
    if (elapsed > 0 && elapsed < 2000) push(report.intervals, elapsed);
    accumulator += Math.min(elapsed, 100);
    while (accumulator >= tickMs) {
      const input = readInput();
      move(cube, input);
      if (id !== undefined && (input[0] || input[1])) {
        const command = { id: ++sequence, input, time: now };
        history.push(command);
        outbox.push(command);
        if (history.length > 240) history.shift();
        if (outbox.length > 240) {
          outbox.shift();
          report.droppedOutbound++;
        }
      }
      accumulator -= tickMs;
    }
    paint(now);
    if (now - lastMetrics >= 200) { showMetrics(now); lastMetrics = now; }
  } else accumulator = 0;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
