import { Score, loopTail } from './score.js';
import { Effects, filter, noise, rand, send, unit, waves } from './voices.js';

// Avoid pushing a new automation event on every draw at 165 Hz.
const previous = new WeakMap();
function glide(parameter, value, now, tau) {
  const old = previous.get(parameter);
  if (old === value || (value && Math.abs(old - value) < 0.004 * value)) return;
  previous.set(parameter, value);
  parameter.setTargetAtTime(value, now, tau);
}

function fade(node, value, now) {
  const p = node.gain;
  const from = p.value;
  p.cancelScheduledValues(now);
  p.setValueAtTime(from, now);
  p.linearRampToValueAtTime(value, now + 0.036);
}

// One continuous recording space. The propeller, its blade-pass rumble and
// the turbulence have different inertia when the pilot lets go of the stick.
class Water {
  constructor(c, world, effects, score) {
    this.score = score;
    this.ripple = rand(3, 7);
    this.echo = rand(9, 21);
    this.effects = effects;
    this.reef = send(c, world, 0);
    this.ambient = c.createBufferSource();
    this.ambient.connect(this.reef);
    this.bubbles = rand(1.3, 3.2);
    this.creak = rand(5, 14);
    this.heart = 0;
    this.bed = send(c, world, 0);
    this.flow = send(c, world, 0);
    this.hull = send(c, world, 0);
    this.low = filter(c, filter(c, this.bed, 'lowpass', 290, -5), 'bandpass', 129);
    this.high = filter(c, filter(c, this.flow, 'lowpass', 960, -4), 'bandpass', 520);
    const ocean = c.createBufferSource();
    ocean.buffer = noise(c, true);
    ocean.loop = true;
    ocean.connect(this.low);
    ocean.connect(this.high);
    ocean.start();

    const breathe = c.createOscillator();
    breathe.frequency.value = 0.082;
    breathe.connect(send(c, this.low.frequency, 24));
    breathe.start();

    this.rotor = c.createOscillator();
    this.rotor.setPeriodicWave(waves(c, [1, 0.46, 0.2, 0.31, 0.22, 0.11, 0.043]));
    this.rotor.frequency.value = 45;
    const motor = send(c, this.hull, 0.76);
    this.rotor.connect(motor);
    this.rotor.start();
    const grain = c.createBufferSource();
    grain.buffer = effects.foam;
    grain.loop = true;
    this.grit = filter(c, filter(c, send(c, motor, 3.9), 'lowpass', 680, -4), 'bandpass', 205, 0.94);
    grain.connect(this.grit);
    grain.start();
    const blade = (this.blade = c.createOscillator());
    blade.frequency.value = 10;
    blade.connect(send(c, motor.gain, 0.212));
    blade.start();
  }

  update(now, state, live, danger, hurt) {
    const zone = live ? state.zone || 0 : 0;
    if (!this.loaded) {
      this.loaded = true;
      this.score.fx('call', (buffer) => {
        this.effects.call = buffer;
      });
      this.score.fx('reef', (buffer) => {
        loopTail(buffer, 1.5);
        this.ambient.buffer = buffer;
        this.ambient.loop = true;
        this.ambient.loopStart = 1.5;
        this.ambient.loopEnd = buffer.duration;
        this.ambient.start();
      });
    }
    const drive = live && !state.paused ? 1 - 0.93 * hurt : 0;
    const thrust = unit(state.thrust) * drive;
    const speed = unit(state.speed) * drive;
    const depth = unit(state.depth);
    const rev = 0.57 * Math.sqrt(thrust) + 0.43 * speed;
    const changed = Math.abs(rev - (this.lastRev || 0)) > 0.1;
    if (changed) {
      this.revTime = now;
      this.lastRev = rev;
    }
    const steady = Math.min(1, Math.max(0, now - (this.revTime || 0) - 0.8) * 0.44);
    glide(this.reef.gain, 0.79 + depth * 0.12 - 0.38 * danger, now, 0.66);
    glide(this.ambient.playbackRate, 1.09 - 0.23 * depth + 0.118 * speed, now, 0.73);
    glide(this.low.frequency, 158 - 67 * depth + 27 * danger, now, 0.28);
    glide(this.bed.gain, 0.082 + (live ? 0.025 : 0) + 0.046 * danger + (zone === 4 ? 0.039 : 0), now, 0.51);
    glide(this.high.frequency, 390 + 468 * speed + 87 * thrust - 158 * depth, now, 0.11);
    glide(this.flow.gain, 0.0038 + 0.027 * speed + 0.007 * thrust + (zone === 2 ? 0.009 : 0), now, 0.12);
    glide(this.rotor.frequency, 42 + rev * 57 - 5 * Number(Boolean(state.carry)), now, 0.123);
    glide(this.blade.frequency, 9.3 + rev * 16.4, now, 0.087);
    glide(this.grit.frequency, 147 + rev * 310, now, 0.119);
    glide(this.hull.gain, (0.004 * drive + 0.016 * thrust + 0.0058 * speed) * (1 - 0.38 * steady), now, 0.081);
    if (state.paused) return;
    if (now > this.echo && (state.scene === 'menu' || state.scene === 'lobby' || (zone === 0 && live))) {
      this.echo = now + rand(34, 62);
      this.effects.play('echo', rand(-0.74, 0.74), rand(0.43, 0.64));
    }
    if (live && now >= this.ripple) {
      this.ripple = now + rand(7, 17);
      this.effects.play('ripple', rand(-0.79, 0.79), rand(0.41, 0.78), zone);
    }
    if (now >= this.bubbles) {
      this.bubbles = now + rand(1.75, 4.8) / (0.47 + 0.6 * thrust + 0.41 * depth);
      this.effects.play('foam', rand(-0.88, 0.88), rand(0.24, 0.53) + 0.32 * thrust);
    }
    if (live && now >= this.creak) {
      this.creak = now + rand(7, 23);
      this.effects.play('creak', rand(-0.75, 0.75), rand(0.19, 0.32) + 0.44 * depth);
    }
    const stress = Math.max(danger, hurt);
    if (live && stress > 0.41 && now >= this.heart) {
      this.heart = now + 1.04 - 0.51 * stress;
      this.effects.play('heart', 0, (stress - 0.32) * 1.17);
    }
  }
}

function masterBus(c) {
  // A soft ceiling remains linear throughout normal play. The safety knee
  // catches coincident impacts from multiple clients in one snapshot.
  const ceiling = c.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1;
    curve[i] = Math.abs(x) < 0.79 ? x : Math.sign(x) * (0.79 + 0.15 * Math.tanh((Math.abs(x) - 0.79) / 0.15));
  }
  ceiling.curve = curve;
  ceiling.connect(c.destination);
  const master = send(c, ceiling, 0);
  const compressor = c.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 8;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.23;
  compressor.connect(master);
  return { master, bus: filter(c, compressor, 'highpass', 32) };
}

const emphasis = new Set(['bank', 'gate', 'hit', 'revive', 'duet', 'down', 'charge']);

export class Sound {
  constructor() {
    this.prefs = { master: 0.8, music: 0.7, effects: 0.85, muted: false };
    this.frame = { scene: 'menu' };
    this.next = this.focus = 0;
    this.visibility = () => {
      clearTimeout(this.sleep);
      const c = this.context;
      if (!c) return;
      this.volume();
      if (document.hidden) {
        this.sleep = setTimeout(() => {
          if (document.hidden && c.state === 'running') c.suspend().catch(() => {});
        }, 68);
      } else {
        this.next = 0;
        this.unlock();
      }
    };
  }

  unlock() {
    this.gesture = true;
    const Device = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Device || this.disabled || typeof document === 'undefined' || document.hidden) return;
    if (this.prefs.muted || !this.prefs.master) return;
    if (this.context?.state === 'closed') this.destroy();
    if (!this.context) {
      try {
        const c = (this.context = new Device({ latencyHint: 'interactive' }));
        const { bus, master } = masterBus(c);
        this.master = master;
        this.music = send(c, bus, 0);
        this.fx = send(c, bus, 0);
        this.color = filter(c, this.music, 'lowpass', 13500);
        this.space = filter(c, this.fx, 'lowpass', 14800);
        this.bed = send(c, this.color, 1);
        this.score = new Score(c, this.bed);
        this.effects = new Effects(c, this.space, this.fx);
        this.water = new Water(c, this.space, this.effects, this.score);
        this.volume();
        document.addEventListener('visibilitychange', this.visibility);
      } catch {
        this.disabled = true;
        this.destroy();
        return;
      }
    }
    const c = this.context;
    if (c.state === 'running') return;
    return c.resume().catch(() => {});
  }

  settings(values) {
    const p = this.prefs;
    for (const key of ['master', 'music', 'effects']) {
      if (Number.isFinite(values[key])) p[key] = unit(values[key]);
    }
    if ('muted' in values) p.muted = !!values.muted;
    this.volume();
    if (this.gesture) this.unlock();
  }

  volume() {
    if (!this.context) return;
    const now = this.context.currentTime;
    const p = this.prefs;
    fade(this.master, p.muted || document.hidden ? 0 : p.master, now);
    fade(this.music, p.music, now);
    fade(this.fx, p.effects, now);
  }

  play(name, pan = 0, gain = 1, count) {
    const p = this.prefs;
    if (
      !this.context ||
      this.context.state === 'closed' ||
      (this.context.state !== 'running' && this.context.currentTime > 0) ||
      document.hidden ||
      !p.master ||
      !p.effects ||
      p.muted
    )
      return;
    if (gain > 0.54 && emphasis.has(name)) this.focus = this.context.currentTime + 0.24;
    this.effects.play(name, pan, gain, count);
  }

  update(frame) {
    const c = this.context;
    if (!c || document.hidden || c.state !== 'running') return;
    const now = c.currentTime;
    if (now < this.next && this.frame.scene === frame.scene && this.frame.finale === frame.finale) return;
    this.frame = frame;
    this.next = now + 1 / 48;
    const p = this.prefs;
    const audible = p.master && !p.muted;
    this.score.update(frame, audible && p.music, audible && p.effects);
    const live = frame.scene === 'dive' || frame.scene === 'rise';
    const danger = live ? unit(frame.danger) : 0;
    const hurt = live ? unit(frame.hurt) : 0;
    const depth = unit(frame.depth);
    const soft = frame.paused || frame.scene === 'interlude' || frame.scene === 'camp';
    const space = Math.max(hurt, frame.paused ? 0.88 : 0);
    const focus = now < this.focus;
    const base = (soft ? 0.64 : 1) * (focus ? 0.69 : 1);
    glide(this.bed.gain, base * (1 - 0.32 * hurt - 0.09 * danger), now, focus ? 0.036 : 0.24);
    glide(this.color.frequency, 14200 * (1 - 0.94 * space) * (1 - 0.21 * depth), now, 0.13);
    glide(this.space.frequency, 14300 * (1 - 0.916 * space) * (1 - 0.43 * depth), now, 0.095);
    if (audible && p.effects) this.water.update(now, frame, live, danger, hurt);
  }

  destroy() {
    clearTimeout(this.sleep);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.visibility);
    this.score?.destroy();
    this.context?.close().catch(() => {});
    this.context = this.water = this.effects = this.score = null;
    this.master = this.fx = this.music = this.space = this.color = this.bed = null;
    this.gesture = false;
    this.focus = this.next = 0;
  }
}
