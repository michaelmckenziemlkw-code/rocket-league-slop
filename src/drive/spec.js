// SI throughout, +Z forwards, +X left, positive yaw is a left turn.
// The rear axle is behind the centre of mass by 39% of the wheelbase.
export const STEP = 1 / 240
export const spec = {
  mass: 1360 + 75,
  wheelbase: 2.355,
  lock: 0.565,
  frontShare: 0.39,
  height: 0.475,
  yawInertia: 1990,
  ratios: [0, 3.82, 2.26, 1.64, 1.29, 1.06, 0.88],
  finalDrive: 3.89,
  reverse: 2.86,
  tracks: [1.509, 1.554],
  radii: [0.32705, 0.3388],
  aeroFront: 14 / 72,
  throttleRate: 3.65,
  driveFront: 0,
  redline: 8500,
  dragArea: 0.34 * 2.08,
  liftArea: 0.416,
}
export const clip = (x, l, h) => Math.max(l, Math.min(x, h))
export const approach = (x, target, rate) => x + clip(target - x, -rate * STEP, rate * STEP)
