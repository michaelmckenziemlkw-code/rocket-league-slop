export class RaceAudio {
  constructor() {
    this.enabled = true;
  }

  unlock() {
    if (!this.enabled) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!this.context) {
      this.context = new AudioContext();
      this.output = this.context.createGain();
      this.output.gain.value = .24;
      this.output.connect(this.context.destination);

      this.engine = this.context.createOscillator();
      this.engine.type = 'triangle';
      this.engineVolume = this.context.createGain();
      this.engineVolume.gain.value = 0;
      this.engine.connect(this.engineVolume).connect(this.output);
      this.engine.start();

      const buffer = this.context.createBuffer(1, 4800, 12000);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 8) data.fill(Math.random() * 2 - 1, i, i + 8);
      const noise = this.context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      this.skidVolume = this.context.createGain();
      this.skidVolume.gain.value = 0;
      noise.connect(this.skidVolume).connect(this.output);
      noise.start();
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.unlock();
    if (this.context) this.output.gain.setTargetAtTime(enabled ? .24 : 0, this.context.currentTime, .025);
  }

  note(frequency, duration = .11) {
    if (!this.enabled || this.context?.state !== 'running') return;
    const time = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.17, time);
    gain.gain.exponentialRampToValueAtTime(.001, time + duration);
    oscillator.connect(gain).connect(this.output);
    oscillator.start(time);
    oscillator.stop(time + duration);
  }

  update(vehicle, running) {
    if (this.context?.state !== 'running') return;
    const time = this.context.currentTime;
    const slip = Math.max(...vehicle.wheels.map(wheel => wheel.demand));
    const skid = Math.min(.16, Math.max(0, (slip - .95) * .052));
    this.skidVolume.gain.setTargetAtTime(running && vehicle.speed > 3 ? skid : 0, time, .045);
    this.engine.frequency.setTargetAtTime(24 + Math.round(vehicle.rpm / 66), time, .06);
    this.engineVolume.gain.setTargetAtTime(running ? .14 + vehicle.throttle * .13 : 0, time, .05);
  }
}
