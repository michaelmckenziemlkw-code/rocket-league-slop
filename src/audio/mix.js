import { acoustics } from './buffers.js'
import { ramp, unit } from './telemetry.js'

export const defaults = { master: 74, engine: 90, road: 82, world: 72, muted: false }
const stops = [1950, 4450, 5700, 6800, 7920]
export function weights(rpm) {
  // Adjacent recordings share third-order phase, so linear fades keep
  // their common pressure pulse level through the crossover.
  const a = stops.slice(1).map((end, i) => ramp(rpm, stops[i], end))
  return [1 - a[0], a[0] - a[1], a[1] - a[2], a[2] - a[3], a[3]]
}

export function createMix(ctx, bank, output = ctx.destination) {
  const fx = acoustics(ctx)
  const bus = (target, level = 1) => {
    const g = ctx.createGain()
    g.gain.value = level
    g.connect(target)
    return g
  }
  const filter = (target, type, hz, q = 0.707) => {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    f.Q.value = q
    f.connect(target)
    return f
  }
  const pan = (target, x = 0) => {
    const node = ctx.createStereoPanner()
    node.pan.value = x
    node.connect(target)
    return node
  }
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -8
  limiter.knee.value = 6
  limiter.ratio.value = 12
  limiter.attack.value = 0.002
  limiter.release.value = 0.15
  limiter.connect(output)
  const master = bus(filter(limiter, 'highpass', 31), 0)
  const engine = bus(master, 0),
    road = bus(master, 0),
    world = bus(master, 0)
  const room = ctx.createConvolver()
  room.buffer = fx.room
  room.connect(master)
  const echo = bus(room, 0)
  engine.connect(echo)
  road.connect(echo)
  const motor = pan(engine)
  const exhaust = filter(motor, 'lowpass', 2500)
  const inlet = filter(motor, 'bandpass', 980, 0.69)
  const now = ctx.currentTime
  const sources = []
  const targets = new WeakMap()
  function glide(p, value, time, tau = 0.024) {
    if (targets.get(p) === value) return
    targets.set(p, value)
    p.setTargetAtTime(value, time, tau)
  }
  function loop(name, target, offset = 0) {
    const source = ctx.createBufferSource(),
      g = bus(target, 0)
    source.loop = true
    source.buffer = bank[name] || fx[name]
    source.connect(g)
    sources.push([source, offset])
    return (time, level, rate = 1, tau = 0.025) => {
      glide(g.gain, level, time, tau)
      glide(source.playbackRate, rate, time, 0.018)
    }
  }
  function tone(target) {
    const osc = ctx.createOscillator(),
      g = bus(target, 0)
    osc.connect(g)
    sources.push([osc, 0])
    return (time, level, hz) => {
      glide(osc.frequency, hz, time, 0.027)
      glide(g.gain, level, time, 0.03)
    }
  }
  function shot(target, b, time, level, rate = 1, x = 0) {
    const voice = ctx.createBufferSource()
    voice.buffer = b
    voice.playbackRate.value = rate
    const p = pan(target, x)
    const g = bus(p, level)
    voice.connect(g)
    voice.onended = () => {
      voice.disconnect()
      g.disconnect()
      p.disconnect()
    }
    voice.start(time)
  }
  const pull = ['low', 'throat', 'pull', 'howl', 'peak'].map((key) => loop(key, exhaust))
  const coast = loop('coast', exhaust),
    trailing = loop('trailing', exhaust)
  const idle = loop('idle', exhaust)
  const induction = loop('induction', filter(motor, 'lowpass', 6900))

  const hiss = loop('noise', inlet)
  const mesh = tone(engine),
    whine = tone(engine),
    drive = tone(engine)
  const tyre = [-1, 1].map((side, i) => {
    const p = pan(road, side * 0.56)
    return { skid: loop('rubber', p, 0.61 * i), roll: loop('rolling', p, 1.34 * i) }
  })
  const verge = pan(road)
  const ribs = loop('ribs', filter(verge, 'lowpass', 640))
  const rattle = loop('rolling', filter(verge, 'lowpass', 540), 0.7)
  const gravel = loop('noise', filter(verge, 'bandpass', 1650), 0.9)
  const windLP = filter(road, 'lowpass', 380)
  const wind = loop('noise', filter(windLP, 'highpass', 74))
  const spray = loop('noise', filter(road, 'bandpass', 3900, 0.5), 1.8)
  const friction = loop('noise', filter(road, 'bandpass', 1500, 2.4), 0.35)
  const forest = loop('forest', world),
    rain = loop('rain', world)
  const far = pan(world, -0.49)
  const track = loop('paddock', filter(far, 'lowpass', 1150))
  // Start the entire crank bank on the same render quantum.
  const start = Math.max(now, ctx.currentTime) + 0.005
  for (const [node, off] of sources) node.start(start, off)
  let lastKnock = -1
  function update(s, weather, settings, hidden = false, time = ctx.currentTime) {
    const wet = weather === 'rain' ? 1 : weather === 'sunset' ? 0.35 : 0
    const quiet = hidden || settings.muted || s?.paused
    glide(master.gain, quiet ? 0 : settings.master * 0.0105, time, quiet ? 0.013 : 0.075)
    if (quiet) return
    const speed = s?.speed || 0
    const v = unit(speed / 72)
    const pit = s?.pit ?? 1
    const roof = !!s?.roof
    const pace = s?.slow ? 0.55 : 1
    const live = s && !s.garage
    const ear = s?.garage ? s.near : 1
    const load = s?.throttle || 0
    const torque = s?.torque || 0
    const rpm = Math.min(9200, Math.max(950, s?.rpm || 1050))
    const rev = unit((rpm - 1050) / 7450)
    const cut = rpm >= 8500 ? 0.4 : 1
    const throttle = Math.sqrt(load) * cut
    const rise = ramp(rpm, 1020, 1880)
    const on = weights(rpm)
    const upper = ramp(rpm, 4700, 6750)
    const rate = (pace * rpm) / 2400
    const body = (0.43 + 0.64 * throttle + 0.12 * torque) * (0.78 + 0.46 * rev) * rise
    glide(engine.gain, settings.engine * 0.01 * (s ? ear : 0), time, 0.052)
    glide(road.gain, settings.road * 0.01 * (live ? 1 : 0), time, 0.052)
    glide(world.gain, settings.world * 0.01, time, 0.08)
    glide(echo.gain, 0.09 + pit * 0.39, time, 0.19)
    glide(
      motor.pan,
      s?.garage ? s.pan : s?.side ? -0.34 : 0.23 * Math.sin(s?.view || 0),
      time,
      0.06,
    )
    glide(
      exhaust.frequency,
      Math.min(11000, (1400 + 4650 * throttle + 3800 * rev) * (roof ? 0.72 : 1) * pace),
      time,
      0.035,
    )
    const wobble = Math.sin(time * 5.2) + 0.55 * Math.sin(time * 11.4)
    idle(
      time,
      (1 - rise) * (0.37 + 0.11 * load),
      pace * (1 + 0.008 * wobble) * Math.min(1.7, rpm / 1050),
    )
    for (let i = 0; i < 5; i++) pull[i](time, body * on[i] * (0.27 + 0.73 * throttle), rate)
    coast(time, body * (1 - throttle) * (1 - upper) * 0.85, rate)
    trailing(time, body * (1 - throttle) * upper * 0.85, rate)
    induction(time, (roof ? 0.56 : 0.35) * throttle * ramp(rpm, 3900, 7450), rate)
    glide(inlet.frequency, pace * (660 + rev * 1800), time)
    hiss(time, (roof ? 1.38 : 1) * (0.0018 + 0.043 * load * rev + 0.007 * rev), pace)
    const shaft = (pace * speed) / (2 * Math.PI * 0.3388)
    const gear =
      (0.006 + 0.012 * torque) * ramp(speed, 2, 18) * (s?.reverse ? 2 : 1) * (roof ? 1.23 : 0.86)
    mesh(time, gear, shaft * 43)
    whine(time, gear * 0.32, shaft * 86)
    drive(time, (0.002 + 0.012 * rev + 0.008 * load) * rise, (rpm / 60) * pace * 4.5)
    for (const [i, t] of tyre.entries()) {
      const slip = i ? s?.right : s?.left
      const grit = slip || 0
      t.skid(
        time,
        grit * (0.79 - 0.38 * wet),
        pace * (0.84 + 0.07 * i + v * 0.19 + 0.1 * grit + 0.015 * Math.sin(time * 18 + i)),
      )
      t.roll(
        time,
        (s?.roll || 0) * (0.064 + 0.14 * v) * ramp(speed, 0, 9),
        pace * (0.52 + 0.96 * v + 0.03 * i),
      )
    }
    glide(verge.pan, s?.edge || 0, time)
    // Raised kerb ribs repeat once per metre along the Spa ribbon.
    ribs(
      time,
      (s?.kerb || 0) * ramp(speed, 2, 9) * 0.86,
      pace * Math.max(0.1, (s?.along || 0) / 30),
      0.01,
    )
    rattle(
      time,
      ((s?.kerb || 0) * 0.52 + (s?.rough || 0) * 0.88) * ramp(speed, 1, 7),
      pace * (0.5 + 2 * v),
      0.012,
    )
    gravel(time, (s?.rough || 0) * 0.17 * ramp(speed, 1, 15), pace)
    glide(windLP.frequency, 430 + v * 980, time)
    wind(time, (roof ? 1.7 : 1) * v ** 1.55 * (0.34 + 0.021 * wobble), pace)
    spray(time, (s?.roll || 0) * wet * v ** 0.83 * 0.094, pace)
    friction(time, (s?.brake || 0) * ramp(speed, 1, 10) * (0.024 + (s?.abs ? 0.025 : 0)), pace)
    const calm = 1 - ramp(speed, 0, 37)
    forest(
      time,
      (0.04 + 0.125 * calm) * (weather === 'rain' ? 0.19 : weather === 'day' ? 1 : 0.72),
      1,
      0.38,
    )
    rain(time, weather === 'rain' ? (roof ? 0.41 : 0.32) : 0, 1, 0.26)
    track(time, (live ? 0 : 0.084) * (0.66 + 0.34 * Math.sin(time * 0.26)), 1, 0.65)
    glide(far.pan, 0.65 * Math.sin(time * 0.59), time, 0.2)
    if (!live) return
    if (s.shift)
      shot(engine, bank[s.shift > 0 ? 'shift0' : 'shift1'], time, 0.65, pace * 1.08, -0.11)
    if (s.knock > 0.04 && time - lastKnock > 0.067) {
      lastKnock = time
      shot(road, fx.knock, time, 0.9 * Math.sqrt(s.knock), pace * (1.17 - 0.26 * s.knock), s.pan)
    }
    if (s.hit) shot(road, fx.impact, time, s.hit * 1.15, pace)
    if (s.burst > 0.14) {
      shot(engine, fx.pop, time + 0.055, s.burst * 0.44, pace * 0.93, 0.17)
      if (s.burst > 0.67) shot(engine, fx.pop, time + 0.138, 0.18 * s.burst, pace * 1.26, -0.12)
    }
  }
  return { update }
}
