export const profiles = {
  Low: { distance: 550, trees: 40, shadows: 0, reflections: 0, scale: 75, fog: 100 },
  Medium: { distance: 850, trees: 65, shadows: 1, reflections: 1, scale: 90, fog: 100 },
  High: { distance: 1350, trees: 85, shadows: 2, reflections: 2, scale: 100, fog: 100 },
  Ultra: { distance: 1800, trees: 100, shadows: 3, reflections: 3, scale: 115, fog: 100 },
}
export const ranges = {
  distance: [450, 1800, 50],
  trees: [0, 100, 5],
  shadows: [0, 3, 1],
  reflections: [0, 3, 1],
  scale: [50, 125, 5],
  fog: [0, 180, 5],
}
export const shadowSizes = [512, 1024, 2048, 4096]
export const mirrorScales = [0.32, 0.52, 0.76, 1]
export const settingsKey = 'apex.genesis.graphics.v1'

export function normalize(input) {
  const values = { ...profiles.High }
  for (const [key, [min, max, step]] of Object.entries(ranges)) {
    const value = input?.[key]
    if (Number.isFinite(value))
      values[key] = Math.max(min, Math.min(max, Math.round(value / step) * step))
  }
  return values
}
export function readGraphics() {
  try {
    return normalize(JSON.parse(localStorage.getItem(settingsKey)))
  } catch {
    return normalize()
  }
}
export function profileOf(settings) {
  return Object.keys(profiles).find((name) =>
    Object.entries(profiles[name]).every(([k, v]) => settings[k] === v),
  )
}

export function frameStats(samples) {
  if (!samples.length) return null
  const frequency = (items) => (1000 * items.length) / items.reduce((total, t) => total + t, 0)
  const worst = Math.ceil(samples.length / 100)
  const avg = frequency(samples)
  return {
    fps: frequency(samples.slice(-15)),
    avg,
    low:
      samples.length >= 100 ? frequency([...samples].sort((a, b) => b - a).slice(0, worst)) : null,
    ms: samples.at(-1),
  }
}

export function performancePanel() {
  const panel = document.getElementById('performance')
  const button = document.getElementById('monitor')
  const graph = panel.querySelector('canvas').getContext('2d')
  const samples = []
  let last = 0,
    painted = 0
  function reset() {
    last = painted = samples.length = 0
    for (const node of panel.querySelectorAll('b')) node.textContent = '—'
    graph.clearRect(0, 0, 240, 36)
  }
  function toggle() {
    panel.hidden = !panel.hidden
    button.setAttribute('aria-pressed', !panel.hidden)
    reset()
  }
  button.onclick = toggle
  document.addEventListener('visibilitychange', reset)
  function sample(ms, renderer) {
    if (panel.hidden || document.hidden) return
    if (last && ms > last) samples.push(ms - last)
    last = ms
    if (samples.length > 600) samples.shift()
    if (painted && ms - painted < 300) return
    painted = ms
    const info = renderer.info.render
    const values = frameStats(samples)
    const display = [
      values?.fps.toFixed(values.fps < 10 ? 1 : 0),
      values?.avg?.toFixed(1),
      values?.low?.toFixed(1),
      values?.ms?.toFixed(1),
      info.triangles.toLocaleString('ru-RU'),
      info.calls,
    ]
    panel.querySelectorAll('b').forEach((el, i) => (el.textContent = display[i] ?? '—'))
    const { width, height } = renderer.domElement
    panel.querySelector('small').textContent = width + ' × ' + height
    graph.clearRect(0, 0, 240, 36)
    const data = samples.slice(-120)
    data.forEach((v, i) => {
      graph.fillStyle = v > 33.4 ? '#ff6735' : '#77dace'
      graph.fillRect(240 - 2 * (data.length - i), 36, 1.6, -Math.min(35, v * 0.8))
    })
  }
  return {
    toggle,
    reset,
    sample,
    get active() {
      return !panel.hidden
    },
  }
}
