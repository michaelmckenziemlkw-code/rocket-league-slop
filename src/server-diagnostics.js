import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { availableParallelism, loadavg } from 'node:os';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';

const rounded = n => Math.round(n * 10) / 10;
const boundedPush = (rows, entry) => {
  rows.push(entry);
  if (rows.length > 600) rows.shift();
};

function parseCpu(text) {
  const [user, nice, system, idle, iowait, irq, softirq, steal] = text.split('\n')[0].trim().split(/\s+/).slice(1, 9).map(Number);
  return { total: user + nice + system + idle + iowait + irq + softirq + steal, idle, iowait, steal };
}

function parseTcp(text) {
  const [fields, values] = text.split('\n').filter(line => line.startsWith('Tcp:')).map(line => line.trim().split(/\s+/));
  return { retransmitted: Number(values[fields.indexOf('RetransSegs')]), sent: Number(values[fields.indexOf('OutSegs')]) };
}

async function readKernel() {
  try {
    const [cpu, tcp] = await Promise.all([readFile('/proc/stat', 'utf8'), readFile('/proc/net/snmp', 'utf8')]);
    return { cpu: parseCpu(cpu), tcp: parseTcp(tcp) };
  } catch {
    return null;
  }
}

export class ServerDiagnostics {
  constructor() {
    this.boot = randomUUID();
    this.samples = [];
    this.events = [];
    this.histogram = monitorEventLoopDelay({ resolution: 10 });
    this.enabled = false;
    this.generation = 0;
  }

  setEnabled(enabled) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    this.generation++;
    this.histogram.reset();
    this.samples.length = 0;
    this.events.length = 0;
    this.kernel = this.previousKernel = null;
    if (!enabled) {
      this.histogram.disable();
      return;
    }
    this.histogram.enable();
    this.previousCpu = process.cpuUsage();
    this.previousLoop = performance.eventLoopUtilization();
    this.previousAt = performance.now();
    this.counters = { snapshots: 0, maxTickGapMs: 0, skippedSimulationMs: 0, ticks: 0 };
  }

  event(type, data = {}) {
    if (!this.enabled) return;
    boundedPush(this.events, { type, at: Date.now(), serverMs: Math.round(performance.now()), ...data });
  }

  report(player) {
    return {
      boot: this.boot, build: process.env.APEX_BUILD ?? null, cpuCount: availableParallelism(),
      player, samples: this.samples,
      events: this.events.filter(event => event.player === undefined || event.player === player),
    };
  }

  sample(players, bots) {
    const now = performance.now();
    const cpu = process.cpuUsage();
    const loop = performance.eventLoopUtilization();
    const duration = now - this.previousAt;
    const current = this.kernel;
    const previous = this.previousKernel;
    const total = current && previous ? current.cpu.total - previous.cpu.total : 0;
    const kernel = total > 0 ? {
      idlePct: rounded(100 * (current.cpu.idle - previous.cpu.idle) / total),
      stealPct: rounded(100 * (current.cpu.steal - previous.cpu.steal) / total),
      ioWaitPct: rounded(100 * (current.cpu.iowait - previous.cpu.iowait) / total),
      tcpRetransmitted: Math.max(0, current.tcp.retransmitted - previous.tcp.retransmitted),
      tcpSent: Math.max(0, current.tcp.sent - previous.tcp.sent),
    } : null;
    this.previousKernel = current;
    if (!this.readingKernel) {
      this.readingKernel = true;
      const generation = this.generation;
      readKernel().then(value => {
        if (this.generation === generation) this.kernel = value;
      }).finally(() => { this.readingKernel = false; });
    }
    const snapshot = {
      at: Date.now(), serverMs: Math.round(now), durationMs: rounded(duration),
      loopP95Ms: this.histogram.count ? rounded(this.histogram.percentile(95) / 1e6) : null,
      loopMaxMs: this.histogram.count ? rounded(this.histogram.max / 1e6) : null,
      loopBusyPct: rounded(100 * performance.eventLoopUtilization(loop, this.previousLoop).utilization),
      cpuPct: rounded((cpu.user - this.previousCpu.user + cpu.system - this.previousCpu.system) / (duration * 10)),
      rssMiB: rounded(process.memoryUsage.rss() / 1048576),
      load1m: rounded(loadavg()[0]), kernel, players, bots, ...this.counters,
    };
    boundedPush(this.samples, snapshot);
    this.previousCpu = cpu;
    this.previousLoop = loop;
    this.previousAt = now;
    this.histogram.reset();
    this.counters = { snapshots: 0, maxTickGapMs: 0, skippedSimulationMs: 0, ticks: 0 };
  }
}
