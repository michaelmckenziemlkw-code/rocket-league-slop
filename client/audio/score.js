// The six masters are 32 kHz MP3. Keep compressed bytes, not a decoded
// playlist, on the device. Only the two sides of a transition need PCM.
const backoff = [1.5, 6];
const due = (retry, now) => now >= retry.at && globalThis.navigator?.onLine !== false;
const phases = ['tide', 'drift', 'forest', 'abyss'];
const overlap = { tide: 1.35, drift: 3.8, forest: 1.4, abyss: 4.5, lights: 4.7 };

export function loopTail(buffer, seconds) {
  // Overprint the head over the last bars, including the MP3 padding.
  // The jump back to loopStart now continues at the very next sample.
  const length = Math.min(buffer.length >> 1, Math.round(seconds * buffer.sampleRate));
  const tail = buffer.length - length;
  if (!length) return;
  const first = new Float32Array(length),
    last = new Float32Array(length);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    // Touch just the overlapped windows, not the entire decoded track.
    buffer.copyFromChannel(first, ch, 0);
    buffer.copyFromChannel(last, ch, tail);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const a = t * t * (3 - 2 * t);
      last[i] += (first[i] - last[i]) * a;
    }
    buffer.copyToChannel(last, ch, tail);
  }
}

function fadeOut(track, now, duration) {
  const { source, level } = track;
  const gain = level.gain;
  const from = gain.value;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(from, now);
  gain.linearRampToValueAtTime(0, now + duration);
  source.stop(now + duration + 0.02);
}

function keyOf({ scene, stage = 1, finale }) {
  if (scene === 'win') return 'lights';
  if (scene === 'loss') return null;
  if (scene === 'rise' || (scene === 'dive' && finale)) return 'ascent';
  if (scene === 'dive' || scene === 'interlude' || scene === 'camp') return phases[stage] || 'drift';
  return 'tide';
}

export class Score {
  constructor(context, output) {
    this.context = context;
    this.output = output;
    this.cache = new Map();
    this.retry = new Map();
    this.requests = new AbortController();
    this.transition = 0;
    try {
      // Avoid doubling the decoded score size on 48/96 kHz devices.
      this.decoder = new OfflineAudioContext(2, 1, 32000);
    } catch {
      this.decoder = context;
    }
  }

  async read(key) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const deadline = setTimeout(cancel, 25000);
    this.requests.signal.addEventListener('abort', cancel, { once: true });
    try {
      const response = await fetch('/audio/' + key + '.mp3', {
        signal: controller.signal,
        priority: 'low',
      });
      if (!response.ok) {
        const error = new Error('Audio unavailable');
        error.status = response.status;
        throw error;
      }
      return await response.arrayBuffer();
    } finally {
      clearTimeout(deadline);
      this.requests.signal.removeEventListener('abort', cancel);
    }
  }

  file(key) {
    if (!this.cache.has(key)) {
      const transfer = this.read(key);
      this.cache.set(key, transfer);
      // A shared prefetch and active scene count as one attempt. Keep
      // terminal failures cached so revisiting a scene cannot flood a 404.
      transfer.then(
        () => this.retry.delete(key),
        (error) => {
          const transient = !error?.status || [408, 429, 500, 502, 503, 504].includes(error.status);
          const count = this.retry.get(key)?.count || 0;
          const delay = transient && backoff[count];
          if (delay && !this.requests.signal.aborted) {
            this.retry.set(key, { count: count + 1, at: this.context.currentTime + delay });
            this.cache.delete(key);
          } else this.retry.delete(key);
        },
      );
    }
    return this.cache.get(key);
  }

  update(state, audible, effects = true) {
    if (this.requests.signal.aborted) return;
    const now = this.context.currentTime;
    // Drive retries from the normal sound update. Hidden, muted or offline
    // tabs spend no attempts. An old score will only retry if needed again.
    if (effects && this.retry.size) {
      for (const [name, retry] of this.retry) {
        if (!retry.fx || !due(retry, now)) continue;
        this.fx(name, retry.fx);
        retry.fx = null;
      }
    }
    const wanted = keyOf(state);
    // Mute the bus but keep time if a theme is already in flight.
    const key = audible || this.playing?.key === wanted ? wanted : null;
    this.elapsed = Number.isFinite(state.finaleTime) ? Math.max(0, state.finaleTime) : undefined;
    this.progress = Math.min(1, Math.max(0, Number(state.finaleProgress) || 0));
    if (key !== this.key) {
      this.key = key;
      this.transition++;
      // A stalled transfer from the previous scene need not hold up the
      // next one. PCM decoding remains serial to limit peak memory.
      if (this.busy === 'fetch') this.busy = null;
      this.since = now;
      this.hold = this.gameClock = null;
      this.extensions = 0;
      this.ready = false;
      this.prefetch = null;
      if (!key && this.playing) {
        this.retire(now, 0.7);
      }
    }
    if (!key || this.busy || (now - this.since < 0.1 && key !== 'ascent')) return;
    if (!this.ready) {
      if (this.playing?.key === key) this.ready = true;
      else {
        const retry = this.retry.get(key);
        if (!retry || due(retry, now)) this.load(key);
        else if (this.playing) this.retire(now, 0.6);
      }
      return;
    }
    if (key === 'ascent') {
      // A solo pause stops game time while the filtered cue keeps playing.
      // In a hidden multiplayer tab the opposite can happen. Rejoin the
      // orchestra at the crew's progress using the same decoded buffer.
      if (state.paused) {
        if (this.playing && !this.hold) this.hold = { at: now, buffer: this.playing.source.buffer };
        return;
      }
      const clock = this.elapsed > 0 ? now - this.elapsed : null;
      const resumed = this.hold && (now - this.hold.at > 1 || !this.playing);
      const jump = clock != null && this.gameClock != null && Math.abs(clock - this.gameClock) > 1.5;
      const buffer = this.hold?.buffer || this.playing?.source.buffer;
      this.hold = null;
      if (clock != null) this.gameClock = clock;
      if (buffer && (resumed || jump)) this.replace(key, buffer, now + 0.01, this.anchor(now), 0.38);
      else this.adapt(now);
    }

    // Every prefetch is optional. No extra downloads in data saver mode.
    if (!audible || now - this.since < 1.5 || globalThis.navigator?.connection?.saveData) return;
    const next =
      state.scene === 'lobby'
        ? 'drift'
        : key === 'ascent'
          ? 'lights'
          : key === 'abyss'
            ? 'ascent'
            : state.scene === 'interlude' || state.scene === 'camp'
              ? phases[(state.stage || 1) + 1]
              : null;
    if (next && this.prefetch !== next) {
      this.prefetch = next;
      if (!this.retry.has(next)) this.file(next);
    }
  }

  async fx(name, ready) {
    const { signal } = this.requests;
    if (signal.aborted || this.cache.has(name)) return;
    try {
      const bytes = await this.file(name);
      if (signal.aborted) return;
      const buffer = await this.decoder.decodeAudioData(bytes.slice(0));
      if (!signal.aborted) ready(buffer);
    } catch {
      const retry = this.retry.get(name);
      if (retry) retry.fx = ready;
    }
  }

  async load(key) {
    const transition = this.transition;
    this.busy = 'fetch';
    let decoding = false;
    try {
      const bytes = await this.file(key);
      if (transition !== this.transition) return;
      this.busy = 'decode';
      decoding = true;
      const buffer = await this.decoder.decodeAudioData(bytes.slice(0));
      if (transition !== this.transition) return;
      if (overlap[key]) loopTail(buffer, overlap[key]);
      const at = this.context.currentTime + 0.01;
      const offset = key === 'ascent' ? this.anchor(at) : 0;
      this.replace(key, buffer, at, offset, key === 'ascent' ? 0.38 : 1.32);
      this.ready = true;
    } catch {
      // Broken media or a failed fetch must never affect input or SFX.
      if (decoding) this.cache.delete(key);
      if (transition === this.transition) {
        this.ready = !this.retry.has(key);
        if (this.playing) this.retire(this.context.currentTime, 0.6);
      }
    } finally {
      if (decoding || transition === this.transition) this.busy = null;
    }
  }

  anchor(at) {
    return Math.min(32, Math.max(this.elapsed ?? at - this.since, this.progress * 33.67));
  }

  retire(at, duration) {
    if (this.outgoing) fadeOut(this.outgoing, this.context.currentTime, 0.035);
    this.outgoing = this.playing;
    this.playing = null;
    fadeOut(this.outgoing, at, duration);
  }

  replace(key, buffer, at, offset, fade) {
    const c = this.context;
    const source = c.createBufferSource();
    source.buffer = buffer;
    if (overlap[key]) {
      source.loop = true;
      source.loopStart = overlap[key];
      source.loopEnd = buffer.duration;
    }
    const level = c.createGain();
    source.connect(level).connect(this.output);
    if (this.playing) this.retire(at, fade);
    else fade = 0.09;
    level.gain.value = 0;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(1, at + fade);
    source.start(at, offset);
    const track = { source, level, key, at, offset };
    this.playing = track;
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      if (this.playing === track) this.playing = null;
      if (this.outgoing === track) this.outgoing = null;
    };
  }

  // Four auditioned bar-to-bar transitions in the 38 s live finale cue.
  // Re-estimate the cadence as the party rises. Never bend the orchestra's
  // pitch, even for a very fast rescue, a stall or a background tab.
  adapt(now) {
    const track = this.playing;
    if (!track || !this.progress || now < track.at) return;
    const pos = now - track.at + track.offset;
    const elapsed = this.elapsed ?? now - this.since;
    const lead = 33.67 - pos - (elapsed * (1 - this.progress)) / this.progress;
    let splice;
    if (pos >= 7 && pos < 8.58 && lead > 12) splice = [8.96, 24.8];
    else if (pos >= 8.6 && pos < 10.36 && lead > 6.1) splice = [10.74, 19.55];
    else if (pos >= 17.8 && pos < 19.15 && lead > 2.2 && !this.extensions) splice = [19.55, 23.06];
    else if (pos >= 21 && pos < 22.65 && lead < -3.2 && this.extensions < 2) {
      this.extensions++;
      splice = [23.06, 17.76];
    }
    if (splice) {
      const [from, to] = splice;
      this.replace('ascent', track.source.buffer, now + from - pos - 0.2, to - 0.2, 0.4);
    }
  }

  destroy() {
    this.key = null;
    this.transition++;
    this.hold = null;
    this.requests.abort();
    this.cache.clear();
    this.retry.clear();
    this.playing?.source.stop();
    this.outgoing?.source.stop();
  }
}
