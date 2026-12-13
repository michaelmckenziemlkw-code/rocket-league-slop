// Temperatures in °C, inflation pressure in bar above ambient. Each tyre
// starts on a warm running lap. Cold pressures are specified at 20 °C.
const atmosphere = 1.01325
const reference = 293.15

export function inflation(coldBar, temperature) {
  return ((coldBar + atmosphere) * (temperature + 273.15)) / reference - atmosphere
}

export function thermalState(front) {
  const targetBar = front ? 2.2 : 2.4
  const carcassTemp = 58
  const coldBar = ((targetBar + atmosphere) * reference) / (carcassTemp + 273.15) - atmosphere
  return {
    surfaceTemp: 65,
    carcassTemp,
    coldBar,
    pressureBar: targetBar,
    targetBar,
    radialScale: 1,
    slipPower: 0,
  }
}

// Broad operating window with continuous slopes. Apply it to friction,
// separately from the pressure-dependent elastic stiffness of the carcass.
export function gripFactor(w) {
  const c = w.compound
  const cold = Math.max(0, c.warm - w.surfaceTemp) / c.coldScale
  const hot = Math.max(0, w.surfaceTemp - c.hot) / c.hotScale
  const pressure = (w.pressureBar - w.targetBar) / 3.2
  return (0.55 + 0.45 / (1 + cold * cold + hot * hot)) / (1 + pressure * pressure)
}

// Two well-mixed thermal masses; heat rates in W, conductances in W/K,
// capacities in J/K. Internal conduction has equal and opposite signs.
export function updateHeat(w, forward, across, wet, dt) {
  const speed = Math.hypot(forward, across)
  const size = w.front ? 1 : 1.24
  const air = 23 - 7 * wet
  const road = 34 - 16 * wet
  const convection = size * (10 + 1.1 * speed + wet * (4 + 0.6 * speed))
  const contact = 20 * size * Math.sqrt(w.load / w.staticLoad)
  const transfer = 110 * size * (w.surfaceTemp - w.carcassTemp)
  // Work dissipated by sliding at the patch. During a direction change the
  // elastic state can give energy back. Only losses become a heat source.
  w.slipPower = Math.max(0, w.fx * (w.omega * w.radius - forward) - w.fy * across)
  const rolling = 0.009 * w.load * Math.abs(forward)
  const tread =
    0.36 * w.slipPower -
    transfer -
    convection * (w.surfaceTemp - air) -
    contact * (w.surfaceTemp - road)
  const core = transfer + rolling - size * (3 + 0.25 * speed) * (w.carcassTemp - air)
  w.surfaceTemp += (dt * tread) / (size * 3100)
  w.carcassTemp += (dt * core) / (size * 13700)
  w.pressureBar = inflation(w.coldBar, w.carcassTemp)
  w.radialScale = Math.min(1.2, Math.max(0.8, 0.4 + (0.6 * w.pressureBar) / w.targetBar))
}
