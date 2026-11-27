const baseline = 95;
const maximumDelay = 340;

export class SnapshotTimeline {
  constructor() {
    this.reset();
  }

  reset() {
    this.offset = undefined;
    this.delay = baseline;
    this.lastTime = undefined;
    this.playhead = undefined;
  }

  receive(time, arrival) {
    const transit = arrival - time;
    const elapsed = this.lastTime === undefined ? 0 : Math.max(0, time - this.lastTime);
    this.offset = Math.min(transit, (this.offset ?? transit) + elapsed * .002);
    this.lastTime = time;
    const extra = Math.max(0, transit - this.offset);
    this.delay = Math.min(maximumDelay, Math.max(baseline + extra, this.delay - elapsed * .04));
  }

  advance(now) {
    if (this.offset === undefined) return undefined;
    const target = now - this.offset - this.delay;
    // Delay increases must never rewind cars already shown on screen.
    this.playhead = Math.max(this.playhead ?? target, target);
    return this.playhead;
  }
}

export function trimSnapshots(frames, at) {
  while (frames.length > 2 && frames[1].time <= at) frames.shift();
}
