import { STEP } from './spec.js'

// Count whole fixed steps before dispatching input. At exact multiples a
// small roundoff must not postpone a step to the next video frame.
export function createClock() {
  let phase = 0
  return {
    advance(seconds) {
      phase += seconds / STEP
      const steps = Math.floor(phase + 1e-10)
      phase = Math.max(0, phase - steps)
      return steps
    },
    get fraction() {
      return phase
    },
  }
}
