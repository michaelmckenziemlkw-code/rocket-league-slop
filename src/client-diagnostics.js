const rounded = n => Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
const push = (rows, entry) => {
  rows.push(entry);
  if (rows.length > 600) rows.shift();
};

export class ClientDiagnostics {
  constructor() {
    this.startedAt = Date.now();
    this.events = [];
    this.samples = [];
    this.serverReports = [];
    this.serverSamples = [];
    this.resetWindow();
  }

  resetWindow() {
    this.window = { snapshots: 0, snapshotSequenceGaps: 0, maxArrivalGapMs: 0, maxServerGapMs: 0,
      maxFrameMs: 0, frames: 0, frameTotalMs: 0, corrections: 0, snaps: 0, maxCorrectionM: 0 };
  }

  event(type, data = {}) {
    push(this.events, { type, at: Date.now(), clientMs: rounded(performance.now()), boot: this.boot, player: this.player, ...data });
  }

  join(message) {
    this.boot = message.diagnostics?.boot;
    this.build = message.diagnostics?.build;
    this.player = message.id;
    this.snapshot = null;
    this.serverPeer = null;
    this.rtt = null;
    this.event('connected', { build: this.build, protocol: message.protocol });
  }

  received(message, now) {
    if (this.snapshot) {
      const gap = Math.max(0, message.sequence - this.snapshot.sequence - 1);
      const arrivalGap = now - this.snapshot.arrival;
      const serverGap = message.time - this.snapshot.time;
      this.window.snapshotSequenceGaps += gap;
      this.window.maxArrivalGapMs = Math.max(this.window.maxArrivalGapMs, arrivalGap);
      this.window.maxServerGapMs = Math.max(this.window.maxServerGapMs, serverGap);
      if (gap || arrivalGap > 180 || serverGap > 180) {
        this.event('snapshot-gap', { sequence: message.sequence, gap, arrivalGapMs: rounded(arrivalGap), serverGapMs: rounded(serverGap) });
      }
    }
    this.window.snapshots++;
    this.snapshot = { sequence: message.sequence, time: message.time, arrival: now };
    this.serverPeer = message.connection ?? null;
  }

  correction(result, snapshot, prediction) {
    if (!result || result.distance < .05 && Math.abs(result.turn) < .025) return;
    this.window.corrections++;
    if (result.snap) this.window.snaps++;
    this.window.maxCorrectionM = Math.max(this.window.maxCorrectionM, result.distance);
    if (result.snap || result.distance >= .45) {
      this.event('correction', {
        distanceM: rounded(result.distance), turnRad: rounded(result.turn), snap: result.snap, impact: result.impact,
        sequence: this.snapshot?.sequence, serverMs: this.snapshot?.time, inputAck: snapshot.inputAck,
        pending: prediction.history.length, serverPeer: this.serverPeer,
      });
    }
  }

  frame(now, frameMs, state) {
    if (frameMs > 0) {
      this.window.frames++;
      this.window.frameTotalMs += frameMs;
      this.window.maxFrameMs = Math.max(this.window.maxFrameMs, frameMs);
    }
    if (now - (this.lastSample ?? 0) < 1000) return;
    this.lastSample = now;
    const stats = Object.fromEntries(Object.entries(this.window).map(([key, value]) => [key, rounded(value)]));
    this.latest = {
      at: Date.now(), clientMs: rounded(now), boot: this.boot, player: this.player,
      ...stats, rttMs: this.rtt, snapshotAgeMs: this.snapshot ? rounded(now - this.snapshot.arrival) : null,
      sequence: this.snapshot?.sequence, serverMs: this.snapshot?.time, serverPeer: this.serverPeer, ...state,
    };
    push(this.samples, this.latest);
    this.resetWindow();
  }

  retain(report) {
    const existing = this.serverReports.findIndex(record => record.boot === report.boot && record.player === report.player);
    if (existing >= 0) this.serverReports.splice(existing, 1);
    this.serverReports.push(report);
    if (this.serverReports.length > 3) this.serverReports.shift();
  }

  export() {
    return {
      format: 1, createdAt: new Date().toISOString(), startedAt: this.startedAt, client: { events: this.events, samples: this.samples },
      server: this.serverReports, serverSamplesReceived: this.serverSamples,
    };
  }
}
