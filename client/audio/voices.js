// Short sounds are built at the time of the event. One spatial position
// per actor/action, with several moving resonances, transients and noise bands.
export const rand = (low, high) => low + Math.random() * (high - low);
export const unit = (value) => Math.min(1, Math.max(0, Number(value) || 0));

export function send(c, destination, amount) {
  const node = c.createGain();
  node.gain.value = amount;
  node.connect(destination);
  return node;
}

export function filter(c, destination, type, hz, q = 0.65) {
  const node = c.createBiquadFilter();
  node.type = type;
  node.frequency.value = hz;
  node.Q.value = q;
  node.connect(destination);
  return node;
}

export function waves(c, harmonics) {
  const imaginary = Float32Array.of(0, ...harmonics);
  return c.createPeriodicWave(new Float32Array(imaginary.length), imaginary);
}

export function noise(c, stereo = false) {
  const n = Math.round(c.sampleRate * 2.31);
  const buffer = c.createBuffer(stereo ? 2 : 1, n, c.sampleRate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    let seed = (Math.random() * 0x100000000) | 0;
    for (let i = 0; i < n; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      data[i] = seed / 0x80000000;
    }
  }
  return buffer;
}

// Stereo reflections in the surrounding water and along the pressure hull.
// Different arrival times at each ear followed by a progressively darker wash.
function chamber(c, output, foam) {
  const ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.25), c.sampleRate);
  for (let ear = 0; ear < 2; ear++) {
    const data = ir.getChannelData(ear);
    const texture = foam.getChannelData(0);
    let dark = 0;
    for (let i = Math.floor(c.sampleRate * 0.032); i < data.length; i++) {
      const t = i / data.length;
      const white = texture[i + ear * (data.length >> 1)];
      dark += (white - dark) * (0.32 - 0.27 * t);
      const fall = (1 - t) * (1 - t);
      data[i] = fall * fall * (0.65 * dark + 0.024 * white);
    }
    for (const [t, strength] of [
      [0.023, 1],
      [0.051, -0.73],
      [0.124, 0.64],
      [0.298, 0.5],
      [0.41, -0.27],
    ]) {
      data[Math.floor(c.sampleRate * (t + ear * rand(-0.006, 0.006)))] += strength;
    }
  }
  const convolver = c.createConvolver();
  convolver.buffer = ir;
  convolver.connect(filter(c, send(c, output, 1.38), 'highpass', 110));
  const echo = c.createDelay(0.35);
  echo.delayTime.value = 0.253;
  convolver.connect(echo);
  echo.connect(filter(c, send(c, output, 0.51), 'lowpass', 1680, -4));
  return convolver;
}

class Voice {
  constructor(rack, destination, pan, volume, wet) {
    this.rack = rack;
    const c = (this.c = rack.context);
    this.time = c.currentTime + 0.003;
    this.voices = 0;
    this.variance = rand(0.962, 1.038);
    const stereo = c.createStereoPanner();
    stereo.pan.value = Math.max(-1, Math.min(1, Number(pan) || 0)) * 0.86;
    stereo.connect(destination);
    this.stereo = stereo;
    if (wet) stereo.connect(send(c, rack.space, wet * (2 - unit(volume))));
    // Distant actions are quieter and lose their top end first.
    const dest = volume < 0.85 ? filter(c, stereo, 'lowpass', 920 + volume * 5300) : stereo;
    this.input = send(c, dest, volume);
  }

  // Soft calls use a different section from the close pass at the end.
  call(echo = false) {
    if (!this.rack.call) return;
    const source = this.c.createBufferSource();
    source.buffer = this.rack.call;
    source.playbackRate.value = echo ? rand(0.7, 0.94) : rand(0.91, 1.02);
    const level = send(this.c, this.input, echo ? 0.84 : 0.79);
    source.connect(level);
    this.track(source, level);
    source.start(this.time + (echo ? 0 : 0.22), echo ? 7.25 : 0, echo ? 3.85 : 7.1);
  }

  // One breath. As in the adult's call, the first overtone carries
  // the onset, then falls behind the softer, wavering fundamental.
  calf(hz, pressure, duration, level, delay) {
    const start = this.time + delay;
    const span = duration * rand(0.94, 1.06);
    const pitch = hz.map((f) => f * this.variance * rand(0.987, 1.013));
    for (const [ratio, shape] of [
      [1, pressure],
      [2, [0, 0.36, 0.31, 0.19, 0.14, 0.17, 0.1, 0.04, 0]],
      [3.004, [0, 0.081, 0.049, 0.028, 0.015, 0]],
    ]) {
      const voice = this.c.createOscillator();
      const env = send(this.c, this.input, 0);
      voice.connect(env);
      const partial = pitch.map((f) => f * ratio);
      const envelope = shape.map((a) => a * level);
      voice.frequency.setValueCurveAtTime(partial, start, span);
      env.gain.setValueCurveAtTime(envelope, start, span);
      this.track(voice, env);
      voice.start(start);
      voice.stop(start + span + 0.004);
    }
    this.spray(410, 1070, span * 0.76, level * 0.52, delay - 0.032, span * 0.14, 1.8);
    this.spray(236, 119, span, level * 0.74, delay, span * 0.36, 1.35);
  }

  component(type, hz, length, volume, delay, attack, body) {
    const c = this.c;
    const start = this.time + delay;
    const stop = start + length;
    const env = send(c, this.input, 0);
    const gain = env.gain;
    let source, pitch;
    if (type === 'noise') {
      source = c.createBufferSource();
      source.buffer = this.rack.foam;
      source.loop = true;
      const cutoff = Math.min(6400, 1470 + 1.6 * hz[0]);
      const band = filter(c, filter(c, env, 'lowpass', cutoff, -4), 'bandpass', hz[0], body);
      pitch = band.frequency;
      volume *= 1.08 * Math.sqrt((1400 * body) / Math.max(140, hz[0]));
      body = 0.26;
      source.connect(band);
    } else {
      source = c.createOscillator();
      if (type !== 'sine') source.setPeriodicWave(this.rack.colors[type]);
      source.connect(env);
      pitch = source.frequency;
    }

    pitch.setValueAtTime(hz[0] * this.variance, start);
    for (let i = 1; i < hz.length; i++) {
      pitch.exponentialRampToValueAtTime(hz[i] * this.variance, start + (length * i) / (hz.length - 1));
    }
    gain.setValueAtTime(0, start);
    gain.linearRampToValueAtTime(volume, start + attack);
    gain.exponentialRampToValueAtTime(volume * 0.36, start + attack + (length - attack) * body);
    gain.exponentialRampToValueAtTime(volume * 0.002, stop);
    gain.linearRampToValueAtTime(0, stop + 0.004);
    this.track(source, env);
    if (type === 'noise') source.start(start, rand(0, source.buffer.duration));
    else source.start(start);
    source.stop(stop + 0.005);
  }

  track(source, env) {
    this.voices++;
    this.rack.active++;
    source.onended = () => {
      source.disconnect();
      env.disconnect();
      this.rack.active--;
      if (--this.voices === 0) {
        this.input.disconnect();
        this.stereo.disconnect();
      }
    };
  }

  tone(hz, seconds, volume, delay = 0, attack = 0.005, wave = 'sine', body = 0.24) {
    this.component(wave, hz, seconds, volume, delay, attack, body);
  }

  spray(from, to, seconds, volume, delay = 0, attack = 0.012, width = 0.85) {
    this.component('noise', [from, to], seconds, volume, delay, attack, width);
  }

  ring(hz, seconds, level, delay = 0, metal = false) {
    // Inharmonic overtones distinguish the shell from the much lighter glass.
    this.tone([hz, hz * 0.993], seconds, level, delay);
    this.tone([hz * (metal ? 1.48 : 2.69)], seconds * 0.57, level * 0.33, delay);
    this.tone([hz * (metal ? 3.17 : 4.07)], seconds * 0.31, level * 0.13, delay);
  }

  tick(delay = 0, level = 1) {
    this.spray(3800, 900, 0.044, 0.16 * level, delay, 0.0013);
    this.tone([350, 205, 178], 0.105, 0.087 * level, delay, 0.0018, 'shell');
    this.spray(1140, 300, 0.064, 0.083 * level, delay + 0.021, 0.003);
  }

  bubbles(count, delay, span, low, level) {
    for (let i = 0; i < count; i++) {
      const f = low * rand(0.73, 1.68);
      this.tone(
        [f, f * 1.34, f * 1.48],
        rand(0.05, 0.15),
        level * rand(0.45, 1),
        delay + (span * (i + Math.random())) / count,
        0.002,
      );
    }
  }
}

const controls = new Set(['hover', 'click', 'back', 'join', 'ping']);
const essential = new Set([
  'hit',
  'down',
  'revive',
  'bank',
  'duet',
  'weave',
  'lastLight',
  'victory',
  'defeat',
  'gate',
  'whale',
  'ping',
  'alert',
  'lock',
  'rush',
  'mirror',
]);

// Min spacing, send level, recipe. Strong transients are staggered so a
// successful pulse, catch and stun fit together instead of masking each other.
const cues = {
  hover: [
    0.09,
    0,
    (v) => {
      v.spray(2100, 1300, 0.065, 0.041, 0, 0.003);
      v.tone([630, 810], 0.106, 0.024);
    },
  ],
  click: [
    0.035,
    0.07,
    (v) => {
      v.tick(0, 0.86);
      v.ring(870, 0.22, 0.043, 0.018);
    },
  ],
  back: [
    0.07,
    0.09,
    (v) => {
      v.tick(0, 0.7);
      v.tone([566, 330, 314], 0.23, 0.055, 0.01);
    },
  ],
  join: [
    0.12,
    0.19,
    (v) => {
      v.ring(833, 0.8, 0.081);
      v.bubbles(3, 0.07, 0.15, 750, 0.06);
      v.ring(1250, 0.85, 0.044, 0.13);
    },
  ],
  launch: [
    0.8,
    0.22,
    (v) => {
      v.tick(0, 1.3);
      v.tick(0.115, 1.25);
      v.ring(168, 1.34, 0.16, 0.12, true);
      v.tone([88, 61, 43], 1.7, 0.24, 0.16, 0.05, 'shell');
      v.spray(1280, 132, 2.1, 0.41, 0.08, 0.23);
      v.spray(380, 65, 1.65, 0.35, 0.18, 0.22);
      v.bubbles(9, 0.28, 1.04, 490, 0.086);
    },
  ],
  pulse: [
    0.1,
    0.46,
    (v) => {
      v.spray(830, 103, 0.58, 0.21, 0, 0.025);
      v.tone([134, 64, 51], 0.68, 0.165, 0, 0.026, 'shell');
      const f = rand(730, 786);
      v.tone([f * 1.045, f, f * 0.972, f * 0.968], 0.84, 0.104, 0.024, 0.009);
      v.tone([f * 2.007, f * 1.956], 0.22, 0.023, 0.026);
      v.tone([f, f * 0.963], 0.68, 0.045, 0.325, 0.024);
      v.tone([f * 0.98, f * 0.932], 0.59, 0.017, 0.67, 0.034);
    },
  ],
  weave: [
    0.21,
    0.46,
    (v) => {
      v.spray(460, 2100, 0.59, 0.16, 0, 0.012);
      v.tone([540, 880, 1360, 1330], 0.44, 0.074, 0.015, 0.024);
      v.ring(891, 0.99, 0.083, 0.071);
      v.bubbles(4, 0.19, 0.35, 740, 0.043);
    },
  ],
  lastLight: [
    1.2,
    0.48,
    (v) => {
      v.spray(1835, 136, 1.02, 0.26, 0, 0.023);
      v.tone([164, 81, 75], 0.96, 0.16, 0.031, 0.017, 'shell');
      v.ring(410, 1.8, 0.1, 0.14, true);
      v.ring(421, 1.17, 0.075, 0.24, true);
    },
  ],
  duet: [
    0.18,
    0.56,
    (v) => {
      v.spray(110, 1250, 1.26, 0.36, 0, 0.054);
      v.tone([150, 88, 64], 1.13, 0.187, 0, 0.03, 'shell');
      v.ring(342, 1.72, 0.094, 0.06, true);
      v.tone([690, 682, 684], 1.86, 0.082, 0.072, 0.023);
      v.tone([711, 684, 682], 1.66, 0.058, 0.19, 0.14);
      v.ring(1028, 1.58, 0.047, 0.27);
      v.bubbles(5, 0.14, 0.67, 980, 0.04);
    },
  ],
  boost: [
    0.14,
    0.18,
    (v) => {
      v.tick(0, 0.68);
      v.spray(193, 910, 0.38, 0.47, 0, 0.048, 0.61);
      v.spray(1440, 260, 0.56, 0.24, 0.04, 0.07);
      v.tone([175, 72, 54], 0.45, 0.17, 0.014, 0.013, 'shell');
      v.bubbles(4, 0.095, 0.29, 330, 0.06);
    },
  ],
  hook: [
    0.07,
    0.34,
    (v, n) => {
      const f = 845 + n * 117;
      v.tick(0.044, 0.93);
      v.tone([400, 720, f], 0.173, 0.059, 0.058, 0.02);
      v.ring(f, 0.87, 0.08, 0.124);
      v.ring(f * 1.52, 0.61, 0.037, 0.189);
      v.bubbles(2 + n, 0.083, 0.26, 940, 0.053);
    },
  ],
  drop: [
    0.1,
    0.2,
    (v) => {
      v.tone([648, 320, 170], 0.29, 0.075, 0.075);
      v.bubbles(4, 0.074, 0.24, 315, 0.046);
      v.tick(0.09, 0.56);
    },
  ],
  bank: [
    0.19,
    0.48,
    (v, n) => {
      v.tone([148, 88, 68], 0.78, 0.19, 0, 0.018, 'shell');
      v.ring(406, 1.65, 0.127, 0, true);
      v.ring(817, 1.47, 0.084, 0.07);
      v.ring(1228, 1.08, 0.052, 0.14);
      for (let i = 0; i < n; i++) {
        v.ring(1638 * rand(0.985, 1.022), 1.19, 0.038, 0.27 + 0.095 * i);
      }
      v.bubbles(5, 0.17, 0.33, 1250, 0.035);
      v.spray(420, 2940, 0.94, 0.21, 0.04, 0.1);
    },
  ],
  combo: [
    0.17,
    0.38,
    (v) => {
      v.spray(1100, 3600, 0.63, 0.18, 0.24, 0.08);
      v.tone([614, 1226, 1240], 0.23, 0.052, 0.26, 0.08);
      v.ring(1632, 1.13, 0.051, 0.43);
      v.ring(2455, 0.83, 0.032, 0.51);
    },
  ],
  hit: [
    0.14,
    0.15,
    (v) => {
      v.spray(1760, 187, 0.29, 0.43, 0, 0.002);
      v.tone([138, 64, 50], 0.57, 0.273, 0, 0.003, 'bite');
      v.ring(243, 0.63, 0.113, 0, true);
      v.ring(470, 0.35, 0.064, 0.027, true);
      v.tick(0.105, 0.93);
      v.spray(260, 110, 0.44, 0.23, 0.077);
    },
  ],
  bump: [
    0.24,
    0.09,
    (v) => {
      v.spray(520, 134, 0.29, 0.34, 0, 0.004);
      v.tone([129, 78], 0.22, 0.16, 0, 0.0035, 'shell');
      v.ring(168, 0.32, 0.056, 0.018, true);
    },
  ],
  stun: [
    0.16,
    0.13,
    (v) => {
      v.spray(1960, 325, 0.36, 0.24, 0.054, 0.004);
      v.spray(610, 1180, 0.16, 0.19, 0.13, 0.006);
      v.tone([228, 166, 242, 98], 0.38, 0.072, 0.075, 0.003, 'bite');
    },
  ],
  revive: [
    0.21,
    0.4,
    (v) => {
      v.spray(140, 3370, 1.21, 0.25, 0, 0.17);
      v.tone([125, 232, 262], 1.12, 0.12, 0.03, 0.068, 'shell');
      v.tick(0.241);
      v.ring(532, 1.17, 0.079, 0.269);
      v.ring(1054, 1.12, 0.056, 0.34);
      v.bubbles(4, 0.18, 0.4, 950, 0.051);
    },
  ],
  down: [
    0.4,
    0.23,
    (v) => {
      v.spray(1080, 160, 1.24, 0.32, 0.125, 0.074);
      v.tone([249, 183, 89, 49], 1.52, 0.13, 0.115, 0.027, 'shell', 0.58);
      v.tone([107, 48, 39], 1.77, 0.21, 0.19, 0.12);
      v.bubbles(5, 0.52, 0.77, 301, 0.056);
    },
  ],
  bite: [
    0.14,
    0.21,
    (v) => {
      v.tone([98, 121, 57, 38], 0.55, 0.154, 0, 0.027, 'bite');
      v.spray(318, 106, 0.42, 0.38, 0, 0.025, 1.74);
      v.spray(1608, 820, 0.127, 0.265, 0.083, 0.002);
      v.spray(2640, 620, 0.077, 0.175, 0.119, 0.0022);
      v.bubbles(3, 0.087, 0.185, 225, 0.092);
    },
  ],
  charge: [
    0.31,
    0.29,
    (v) => {
      v.spray(162, 751, 0.73, 0.31, 0, 0.213, 1.58);
      v.tone([71, 135, 148, 91], 0.61, 0.135, 0, 0.108, 'bite', 0.47);
      v.tone([186, 326, 496, 397, 489, 288], 0.53, 0.089, 0.031, 0.122, 'reed');
      v.spray(1870, 544, 0.34, 0.17, 0.142, 0.073);
    },
  ],
  // Separate cooldowns keep a distant whale, bite or charge from
  // swallowing a shell response, mirror crossing or guardian flyby.
  lock: [
    0.4,
    0.31,
    (v) => {
      v.tick(0.083, 0.86);
      v.ring(541, 1.14, 0.099, 0.136, true);
      v.tone([1290, 1440, 1400], 0.38, 0.046, 0.18, 0.037);
    },
  ],
  mirror: [
    0.23,
    0.49,
    (v) => {
      v.spray(224, 2250, 0.43, 0.29, 0, 0.16);
      v.tone([184, 367, 821, 1600], 0.32, 0.081, 0, 0.09, 'shell');
      v.tone([1560, 672, 244, 139], 0.53, 0.067, 0.09, 0.084);
      v.ring(1433, 0.91, 0.052, 0.233);
    },
  ],
  rush: [
    0.57,
    0.37,
    (v) => {
      v.spray(126, 1288, 0.68, 0.38, 0, 0.19);
      v.spray(1330, 145, 1.09, 0.32, 0.19, 0.13);
      v.tone([89, 134, 76, 48], 0.95, 0.19, 0.04, 0.163, 'bite', 0.39);
      v.tone([204, 301, 198, 112], 0.81, 0.083, 0.087, 0.21, 'reed');
    },
  ],
  alert: [
    0.73,
    0.14,
    (v) => {
      for (const t of [0, 0.203]) {
        v.tone([405, 381, 374], 0.187, 0.115, t, 0.017, 'shell', 0.52);
        v.tone([828, 799], 0.168, 0.034, t, 0.012);
      }
    },
  ],
  calfWake: [
    1.72,
    0.47,
    (v) =>
      v.calf(
        [205, 255, 269, 251, 345, 453, 498, 487, 508, 448, 353, 284],
        [0, 0.19, 0.29, 0.17, 0.4, 0.82, 1, 0.75, 0.78, 0.42, 0.13, 0],
        1.08,
        0.09,
        0.124,
      ),
  ],
  calfCall: [
    1.18,
    0.57,
    (v) =>
      v.calf(
        [393, 352, 358, 379, 426, 447, 429, 408, 415, 376, 312],
        [0, 0.35, 0.61, 0.77, 0.94, 1, 0.76, 0.48, 0.41, 0.19, 0],
        0.91,
        0.066,
        0.142,
      ),
  ],
  calfHome: [
    1.78,
    0.43,
    (v) =>
      v.calf(
        [237, 343, 461, 528, 564, 570, 538, 477, 545, 574, 520, 459, 381],
        [0, 0.29, 0.62, 0.84, 1, 0.87, 0.58, 0.41, 0.8, 0.82, 0.39, 0.19, 0],
        1.02,
        0.09,
        0.174,
      ),
  ],
  whale: [
    2.4,
    0.58,
    (v) => {
      v.call();
      v.spray(152, 65, 4.34, 0.17, 0, 0.54);
      v.tone([61, 93, 88, 85, 91, 93, 75, 58, 42], 4.94, 0.16, 0, 0.58, 'shell', 0.42);
      v.tone([97, 130, 142, 136, 135, 156, 163, 150, 108, 76, 71, 65], 4.08, 0.097, 0.17, 0.31, 'reed', 0.39);
      if (!v.rack.call)
        v.tone([222, 252, 268, 320, 409, 423, 452, 401, 264, 228, 228], 2.64, 0.071, 0.82, 0.63, 'shell', 0.57);
      if (!v.rack.call) v.tone([246, 281, 328, 311, 216, 115], 2.88, 0.046, 2.81, 0.46, 'reed');
    },
  ],
  pickup: [
    0.084,
    0.2,
    (v, kind) => {
      v.tick(0, 0.72);
      if (kind === 0) {
        v.tick(0.078, 0.54);
        v.tick(0.156, 0.37);
        v.ring(1140, 0.92, 0.064, 0.16, true);
      } else if (kind === 2) {
        v.spray(219, 1450, 0.54, 0.28, 0.02, 0.086);
        v.tone([122, 205, 579], 0.28, 0.094, 0.02, 0.022, 'shell');
      } else {
        v.tone([395, 691, 842], 0.196, 0.055, 0.019, 0.019);
        v.ring(849, 0.71, 0.064, 0.112);
      }
    },
  ],
  heal: [
    0.24,
    0.27,
    (v) => {
      v.bubbles(4, 0, 0.31, 765, 0.06);
      v.tone([301, 521, 525], 0.69, 0.067, 0.062, 0.096, 'shell');
      v.ring(1064, 0.71, 0.047, 0.232);
    },
  ],
  gate: [
    0.9,
    0.49,
    (v) => {
      v.spray(243, 1485, 2.13, 0.27, 0.1, 0.61);
      v.tone([65, 91, 83, 54], 2.18, 0.19, 0.1, 0.29, 'reed');
      v.ring(149, 2.32, 0.143, 0.21, true);
      v.ring(596, 2.26, 0.058, 0.58);
      v.bubbles(6, 0.34, 0.7, 640, 0.033);
    },
  ],
  sign: [
    0.29,
    0.12,
    (v, n) => {
      const f = [620, 490, 735, 855][n - 1];
      v.tone([f * 0.76, f * 1.03], 0.112, 0.041, 0, 0.009, 'shell');
      v.ring(f * 1.47, 0.42, 0.031, 0.096);
    },
  ],
  ping: [
    0.28,
    0.21,
    (v, help) => {
      if (help) {
        for (const t of [0, 0.178, 0.356]) {
          v.tone([1321, 978], 0.113, 0.078, t, 0.003);
          v.tone([665, 491], 0.143, 0.047, t, 0.002, 'shell');
        }
        return;
      }
      v.ring(955, 0.39, 0.065);
      v.tone([955, 1370], 0.085, 0.056, 0.105);
      v.ring(1370, 0.61, 0.068, 0.154);
    },
  ],
  victory: [
    1,
    0.46,
    (v) => {
      v.ring(297, 2.34, 0.12, 0.04, true);
      v.ring(893, 2.39, 0.054, 0.198);
      v.spray(253, 1820, 2.62, 0.23, 0.046, 0.28);
      v.bubbles(8, 0.16, 1.43, 1117, 0.035);
    },
  ],
  defeat: [
    1,
    0.42,
    (v) => {
      v.ring(123, 1.8, 0.145, 0, true);
      v.tone([128, 62, 36], 2.46, 0.22, 0, 0.035, 'shell');
      v.spray(719, 45, 2.4, 0.34, 0, 0.15);
      v.tone([480, 330, 318], 1.41, 0.034, 0.31, 0.145);
    },
  ],
  heart: [
    0.39,
    0,
    (v) => {
      v.tone([89, 61, 46], 0.19, 0.13, 0, 0.021, 'shell');
      v.tone([96, 53], 0.21, 0.081, 0.142, 0.032, 'shell');
    },
  ],
  foam: [0.16, 0.29, (v) => v.bubbles(4, 0, rand(0.18, 0.65), rand(290, 760), 0.059)],
  echo: [
    12,
    0.76,
    (v) => {
      v.call(true);
      v.spray(136, 56, 3.9, 0.1, 0, 0.8);
    },
  ],
  ripple: [
    1.4,
    0.47,
    (v, zone) => {
      // Rare background sounds. Regions share one sea, each has its own life.
      const f = rand(0.87, 1.15);
      if (zone === 1) {
        v.bubbles(7, 0, 0.57, 1340, 0.027);
        v.tone([740, 1285, 1594, 783], 0.41, 0.046, 0, 0.14);
      } else if (zone === 2) {
        v.ring(954 * f, 2.72, 0.036);
        v.ring(2551 * f, 1.6, 0.021, 0.12);
        v.spray(653, 1330, 2.49, 0.059, 0, 0.93, 2.8);
      } else if (zone === 3) {
        v.ring(166 * f, 4.21, 0.077, 0, true);
        v.ring(372 * f, 3.67, 0.053, 0.56, true);
        v.tone([212, 244, 211], 3.52, 0.045, 0.4, 0.97, 'reed');
      } else if (zone === 4) {
        v.spray(129, 281, 1.87, 0.26, 0, 0.47);
        v.tone([71, 49], 1.7, 0.115, 0, 0.35, 'shell');
        v.bubbles(6, 0.36, 0.59, 227, 0.072);
      } else {
        v.spray(103, 563, 2.33, 0.146, 0, 0.58);
        v.bubbles(4, 0.48, 0.85, 390, 0.035);
      }
    },
  ],
  creak: [
    1.5,
    0.38,
    (v) => {
      const f = rand(118, 196);
      v.tone([f * 0.94, f, f * 1.08, f * 1.05, f], 1.76, 0.057, 0, 0.24, 'reed');
      v.spray(123, 560, 1.31, 0.13, 0.038, 0.16, 2);
      v.tick(0.44, 0.28);
    },
  ],
};

export class Effects {
  constructor(context, world, ui) {
    this.context = context;
    this.world = world;
    this.ui = ui;
    this.foam = noise(context);
    this.active = 0;
    this.cooldown = new Map();
    this.colors = {
      shell: waves(context, [1, 0.23, 0.28, 0.06, 0.04]),
      reed: waves(context, [1, 0.52, 0.19, 0.13, 0.76, 0.28, 0.14, 0.08, 0.065, 0.05]),
      bite: waves(context, [1, 0.72, 0.47, -0.37, 0.12, 0.43, 0.35, 0.27, 0.36, 0.28, 0.16, 0.18]),
    };
    this.space = context.createGain();
    const attach = () => {
      if (context.state === 'closed') return;
      try {
        this.space.connect(chamber(context, world, this.foam));
      } catch {
        // Keep the dry graph on devices that refuse a convolution buffer.
      }
    };
    if (globalThis.requestIdleCallback) requestIdleCallback(attach, { timeout: 340 });
    else setTimeout(attach, 55);
  }

  play(name, pan = 0, gain = 1, count) {
    const now = this.context.currentTime;
    if (!Object.hasOwn(cues, name) || this.cooldown.get(name) > now) return;
    if (this.active > (essential.has(name) ? 106 : 75)) return;
    const volume = Math.min(1.3, Number(gain) || 0);
    if (volume < 0.015) return;
    const [gap, wet, render] = cues[name];
    this.cooldown.set(name, now + gap * (2 - unit(volume)));
    const output = controls.has(name) ? this.ui : this.world;
    const n = Math.round(count);
    const value =
      name === 'ping' || name === 'pickup' || name === 'ripple' ? n || 0 : Math.min(4, Math.max(1, n || 1));
    render(new Voice(this, output, pan, volume, wet), value);
  }
}
