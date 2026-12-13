import { STEP } from './spec.js'
// Interpolate all visible degrees of freedom on one time line, including
// wheel spin through the modulo boundary. Never write into the simulation.
const mix = (a, b, t) => a + (b - a) * t
const tau = 2 * Math.PI
export function motion(car) {
  const previous = { wheels: car.wheels.map(() => ({})) }
  const view = { wheels: car.wheels.map((w) => ({ unloadedRise: w.unloadedRise })) }
  function capture() {
    previous.x = car.x
    previous.z = car.z
    previous.yaw = car.yaw
    previous.roll = car.roll
    previous.pitch = car.pitch
    previous.heave = car.heave
    for (let i = 0; i < car.wheels.length; i++) {
      const a = previous.wheels[i],
        w = car.wheels[i]
      a.spin = w.spin
      a.hub = w.hub
      a.steer = w.steer
      a.toe = w.toe
      a.inclination = w.inclination
      a.road = w.road + STEP * w.roadSpeed
    }
  }
  capture()
  function sample(t) {
    view.x = mix(previous.x, car.x, t)
    view.z = mix(previous.z, car.z, t)
    view.yaw = mix(previous.yaw, car.yaw, t)
    view.heave = mix(previous.heave, car.heave, t)
    view.pitch = mix(previous.pitch, car.pitch, t)
    view.roll = mix(previous.roll, car.roll, t)
    view.brake = car.brake
    view.steer = car.steer
    view.u = car.u
    for (let i = 0; i < car.wheels.length; i++) {
      const a = previous.wheels[i],
        b = car.wheels[i],
        v = view.wheels[i]
      const delta = b.spin - a.spin
      v.spin = a.spin + (delta - tau * Math.round(delta / tau)) * t
      v.steer = mix(a.steer, b.steer, t)
      v.hub = mix(a.hub, b.hub, t)
      v.toe = mix(a.toe, b.toe, t)
      v.inclination = mix(a.inclination, b.inclination, t)
      v.road = mix(a.road, b.road + STEP * b.roadSpeed, t)
    }
    return view
  }
  return { capture, sample }
}
