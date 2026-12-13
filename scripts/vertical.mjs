import { newTrial, stepTrial } from '../src/drive/trial.js'
import { STEP } from '../src/drive/gt3.js'

// Reproducible driver for the suspension strip. Only feeds the pedals.
export function strip(kmh, wet = 0) {
  const t = newTrial('bumps'),
    s = t.car
  let peakRoll = 0,
    peakPitch = 0,
    firstSpeed = 0,
    maxY = 0,
    minY = 0
  for (let n = 0; n < 35 / STEP && s.z < 77 && !t.impact; n++) {
    const gas = Math.max(0, Math.min(1, 0.13 + (kmh / 3.6 - s.u) * 1.5))
    stepTrial(t, { gas, wet })
    if (!firstSpeed && s.z >= -43.46) firstSpeed = s.u * 3.6
    if (s.z < -46) continue
    peakRoll = Math.max(peakRoll, Math.abs(s.roll))
    peakPitch = Math.max(peakPitch, Math.abs(s.pitch))
    maxY = Math.max(maxY, s.heave)
    minY = Math.min(minY, s.heave)
  }
  return {
    firstSpeed,
    peakRoll: (peakRoll * 180) / Math.PI,
    peakPitch: (peakPitch * 180) / Math.PI,
    maxY,
    minY,
    trial: t,
  }
}
if (import.meta.main)
  console.table(
    [20, 40, 60, 80].map((kmh) => {
      const { firstSpeed, peakRoll, peakPitch, maxY, minY, trial: t } = strip(kmh)
      return {
        kmh,
        entry: firstSpeed.toFixed(1),
        roll: peakRoll.toFixed(2),
        pitch: peakPitch.toFixed(2),
        heaveMm: Math.round((maxY - minY) * 1000),
        compressionMm: Math.round(t.maxTravel * 1000),
        peakKN: (t.peakLoad / 1000).toFixed(2),
        airMs: Math.round(t.airTime * 1000),
        endZ: t.car.z.toFixed(1),
        endX: t.car.x.toFixed(2),
      }
    }),
  )
