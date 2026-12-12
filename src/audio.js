// Motor harmonics are engine orders (cycles per crankshaft turn). A filtered
// noise bus models the exhaust, road, tyres and air independently of RPM.
const rnd = Math.random;
// Precompute a bank of uneven combustion pulses and the first two
// reflected pressure waves. 16 rotations at a reference speed of 4200 rpm
// provide enough cycle variation to avoid a single repeated oscillator.
function exhaust(c, cylinders) {
  const rotations = 16,
    base = 70;
  const count = Math.floor((c.sampleRate * rotations) / base);
  const buffer = c.createBuffer(1, count, c.sampleRate);
  const data = buffer.getChannelData(0);
  const interval = 2 / (base * cylinders);
  for (let n = 0; n < (rotations * cylinders) / 2; n++) {
    const start = Math.round((n + 0.023 * (rnd() - 0.5)) * interval * c.sampleRate);
    const strength = (n % 2 ? 0.76 : 1) * (0.87 + 0.22 * rnd());
    for (let i = 0; i < 0.035 * c.sampleRate; i++) {
      const t = i / c.sampleRate;
      const attack = (1 - Math.exp(-t * 9500)) * Math.exp(-t * 540);
      const pressure = Math.sin(6.283 * (191 * t + 0.24 * (1 - Math.exp(-1150 * t))));
      const bark = Math.sin(6.283 * t * 758) * 0.4 + (rnd() - 0.5) * 0.49;
      const tail = Math.sin(6.283 * 123 * t) * Math.exp(-t * 126);
      const wave = strength * (attack * (pressure + bark) + tail * 0.58);
      for (const [delay, gain] of [
        [0, 1],
        [0.0035, -0.38],
        [0.0057, 0.27],
      ]) {
        const offset = (start + i + Math.round(c.sampleRate * delay) + count) % count;
        data[offset] += wave * gain;
      }
    }
  }
  const mean = data.reduce((a, b) => a + b) / count;
  for (let i = 0; i < count; i++) data[i] = Math.tanh((data[i] - mean) * 1.3);
  const source = c.createBufferSource(),
    gain = c.createGain();
  gain.gain.value = 0;
  source.buffer = buffer;
  source.loop = true;
  source.start();
  source.connect(gain);
  return { source, gain, cylinders };
}

export class Sound {
  constructor(settings) {
    this.settings = settings;
    for (const name of ['keydown', 'pointerdown']) window.addEventListener(name, () => this.unlock());
  }
  unlock() {
    if (!this.settings.sound || !window.AudioContext) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const c = (this.ctx = new AudioContext());
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -16;
    limit.ratio.value = 5;
    this.master = c.createGain();
    this.master.gain.value = 0.45;
    this.master.connect(limit).connect(c.destination);
    this.motor = c.createBiquadFilter();
    this.motor.type = 'lowpass';
    this.motor.Q.value = 0.85;
    this.motor.connect(this.master);
    this.echo = c.createDelay(0.5);
    this.echo.delayTime.value = 0.083;
    this.reflections = c.createGain();
    this.motor.connect(this.echo).connect(this.reflections).connect(this.master);
    const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = rnd() * 2 - 1;
    this.buffer = buffer;
    this.banks = [4, 6, 8].map((n) => exhaust(c, n));
    for (const bank of this.banks) bank.gain.connect(this.motor);
    this.layers = [];
    for (const [type, frequency, q, bus] of [
      ['bandpass', 110, 1.7, this.motor],
      ['lowpass', 360, 0.61],
      ['bandpass', 1400, 4],
      ['highpass', 2100, 0.4],
      ['bandpass', 840, 1.2],
    ]) {
      const noise = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      noise.buffer = buffer;
      noise.loop = true;
      noise.start(0, rnd() * 2);
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      gain.gain.value = 0;
      noise
        .connect(filter)
        .connect(gain)
        .connect(bus ?? this.master);
      this.layers.push({ filter, gain });
    }
    this.notes = Array.from({ length: 10 }, (_, i) => {
      const tone = c.createOscillator(),
        gain = c.createGain();
      tone.type = i === 0 ? 'triangle' : 'sine';
      gain.gain.value = 0;
      tone.connect(gain).connect(this.motor);
      tone.start();
      return { tone, gain };
    });
    this.pass = c.createOscillator();
    this.pass.type = 'sawtooth';
    this.pan = c.createStereoPanner();
    this.rival = c.createGain();
    this.rival.gain.value = 0;
    this.pass.connect(this.pan).connect(this.rival).connect(this.master);
    this.pass.start();
  }
  hit(frequency = 90, volume = 0.24, length = 0.14, noise = false) {
    if (!this.ctx || !this.settings.sound) return;
    const c = this.ctx,
      t = c.currentTime;
    const source = noise ? c.createBufferSource() : c.createOscillator();
    if (noise) {
      source.buffer = this.buffer;
      source.playbackRate.value = 0.25;
    } else {
      source.frequency.value = frequency;
      source.frequency.exponentialRampToValueAtTime(frequency * 0.6, t + length);
    }
    const out = c.createGain();
    out.gain.setValueAtTime(volume, t);
    out.gain.exponentialRampToValueAtTime(0.0001, t + length);
    source.connect(out).connect(this.master);
    source.start(t);
    source.stop(t + length);
  }
  update(v, others, paused) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const set = (param, value, k = 0.04) => param.setTargetAtTime(value, t, k);
    const prefs = this.settings;
    set(this.master.gain, prefs.sound && !document.hidden ? (prefs.volume / 100) * (paused ? 0.24 : 0.8) : 0);
    const load = v.shiftTime ? 0.08 : v.throttle;
    const order = v.spec.power > 800 ? 3 : v.spec.drive === 'FWD' || v.spec.body === 'formula' ? 2 : 4;
    for (const { source, gain, cylinders } of this.banks) {
      set(source.playbackRate, v.rpm / 4200, 0.014);
      set(gain.gain, order * 2 === cylinders ? 0.195 + load * 0.34 : 0);
    }
    const crank = (v.rpm / 60) * (1 + Math.sin(t * 21) * 0.003 + rnd() * 0.002);
    const speed = v.speed / 85;
    const slip = Math.min(1, Math.max(0, ...v.wheels.map((w) => w.demand - 1.08)));
    const rumble = v.wheels.some((w) => w.curb);
    set(this.motor.frequency, (prefs.cockpit ? 540 : 830) + v.rpm * (0.095 + load * 0.155));
    set(this.reflections.gain, Math.abs(v.x) < 12 && Math.abs(v.z) < 160 ? 0.22 : 0.052);
    const orders = [
      1,
      0.5,
      order,
      order * 2,
      order * 3,
      order * 4,
      order * 0.5,
      order + 0.5,
      order * 1.005,
      11.8,
    ];
    const gain = [0.093, 0.043, 0.19, 0.102, 0.069, 0.047, 0.097, 0.043, 0.057, 0.032];
    this.notes.forEach(({ tone, gain: g }, i) => {
      set(tone.frequency, Math.max(20, orders[i] * crank), 0.019);
      set(g.gain, gain[i] * 0.66 * (i === 9 ? speed : 0.31 + load * 0.74), 0.02);
    });
    const values = [
      0.11 + load * 0.42,
      v.airHeight > 0 ? 0 : (rumble ? 0.58 : 0.19) * speed,
      0.25 * slip * Math.min(1, speed * 8),
      0.065 * speed * speed,
      v.jet ? 0.32 : 0,
    ];
    this.layers.forEach(({ gain }, i) => set(gain.gain, values[i]));
    set(this.layers[0].filter.frequency, 70 + crank * 1.5);
    set(this.layers[1].filter.frequency, rumble ? 640 : 150 + speed * 370);
    set(this.layers[2].filter.frequency, 950 + slip * 440 + Math.sin(t * 44) * 70);
    if (this.gear && this.gear !== v.gear) {
      this.hit();
      this.hit(0, 0.1, 0.078, true);
    }
    if (this.load > 0.6 && load < 0.18 && v.rpm > 4000) this.hit(0, 0.22, 0.115, true);
    if (this.previous - v.speed > 3) {
      this.hit(0, 0.52, 0.33, true);
      this.hit(115, 0.65, 0.27);
    }
    if (rumble && v.speed > 4 && t > (this.nextCurb || 0)) {
      this.hit(67, 0.14, 0.08);
      this.nextCurb = t + 1.6 / v.speed;
    }
    this.load = load;
    this.gear = v.gear;
    this.previous = v.speed;
    let nearest = 68;
    for (const [key, p] of others) {
      if (key === 'ghost') continue;
      const x = p.x - v.x,
        z = p.z - v.z,
        d = Math.hypot(x, z) + 1;
      if (d >= nearest) continue;
      nearest = d;
      const radial = (x * (p.vx - v.vx) + z * (p.vz - v.vz)) / d;
      set(this.pan.pan, (x * Math.cos(v.heading) + z * Math.sin(v.heading)) / d);
      set(this.pass.frequency, ((70 + (p.speed % 24) * 7) * 343) / Math.max(120, 343 + radial));
    }
    set(this.rival.gain, nearest < 68 ? 0.14 / (1 + nearest * 0.23) : 0);
  }
}
