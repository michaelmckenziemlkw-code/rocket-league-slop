// Read-only translation from the fixed-step simulation to sound controls.
// Short impulses are accumulated across all physics steps of a video frame.
export const unit = (x) => Math.max(0, Math.min(1, x))
export const ramp = (x, a, b) => {
  const t = unit((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function telemetry() {
  let car, lastGear, impact, burst, shift, knock, hit, pan, lastLoad, cooldown, station, along
  function reset(s) {
    car = s
    lastGear = s.gear
    station = null
    along = 0
    impact = false
    burst = shift = knock = hit = pan = lastLoad = cooldown = 0
  }
  function step(t, dt) {
    const s = t.car
    if (car !== s) reset(s)
    if (impact) return
    if (station !== null) along = Math.abs(t.station - station) / dt
    station = t.station
    if (s.gear !== lastGear) {
      shift = Math.sign(Math.abs(s.gear) - Math.abs(lastGear)) || 1
      lastGear = s.gear
    }
    if (t.impact) {
      hit = 0.2 + 0.8 * unit(Math.hypot(s.u, s.v) / 38)
      impact = true
      return
    }
    const load = s.gas * (1 - s.tc)
    cooldown = Math.max(0, cooldown - dt)
    if (
      lastLoad > 0.4 &&
      load < lastLoad &&
      s.gas < 0.95 &&
      s.rpm > 4250 &&
      cooldown === 0 &&
      !s.shiftTime
    ) {
      burst = unit((s.rpm - 4000) / 3800) * lastLoad
      cooldown = 0.56
    }
    lastLoad = load
    for (const w of s.wheels) {
      const impulse = ramp(w.load / w.staticLoad, 1.35, 3) * ramp(Math.abs(w.hubSpeed), 0.19, 1.3)
      if (impulse > knock) {
        knock = impulse
        pan = -w.side * 0.53
      }
    }
  }
  function frame(t, prefs, look, paused) {
    const s = t.car
    if (car !== s) reset(s)
    const speed = Math.hypot(s.u, s.v)
    const wheels = [0, 0]
    let rolling = 0,
      rough = 0,
      kerb = 0,
      edge = 0
    for (const w of s.wheels) {
      if (w.load <= 0) continue
      const force = unit(w.load / w.staticLoad)
      const slide = Math.hypot(w.across, w.omega * w.radius - w.forward)
      // Real sliding speed includes a burnout at zero chassis speed.
      const skid = force * ramp(w.usage, 0.48, 0.97) * ramp(slide, 0.5, 4.2)
      const side = w.side > 0 ? 0 : 1
      wheels[side] = Math.max(wheels[side], skid * (w.surfaceGrip < 0.7 ? 0.16 : 1))
      rolling += 0.25 * force
      if (w.surfaceGrip === 0.87) kerb += 0.5 * force
      if (w.surfaceGrip < 0.7) rough += 0.5 * force
      if (w.surfaceGrip < 0.9) edge -= 0.38 * w.side
    }
    const closed = t.impact
    const info = {
      rpm: closed ? 1050 : s.rpm,
      speed: closed ? 0 : speed,
      along,
      throttle: closed ? 0 : s.gas * (1 - s.tc) * unit(1 - s.shiftTime / 0.08),
      torque: closed ? 0 : unit(Math.abs(s.clutchTorque || 0) / 440),
      brake: closed ? 0 : s.brake,
      abs: s.abs,
      reverse: s.gear < 0,
      left: closed ? 0 : wheels[0],
      right: closed ? 0 : wheels[1],
      roll: rolling,
      rough: unit(rough),
      kerb: unit(kerb),
      edge,
      shift,
      knock,
      pan,
      hit,
      burst,
      slow: t.slow,
      paused,
      roof: prefs.roof,
      side: prefs.side && t.mode === 'bumps',
      view: look,
      pit:
        t.mode === 'spa'
          ? 1 - ramp(t.station, 100, 245)
          : ['brake', 'slalom'].includes(t.mode)
            ? 1
            : 0,
    }
    burst = shift = knock = hit = pan = 0
    return info
  }
  return { step, frame, reset }
}
