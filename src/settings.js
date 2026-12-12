import { profiles, profileOf, ranges, settingsKey, shadowSizes, mirrorScales } from './graphics.js'
import { setupUpdates } from './update.js'
const $ = (id) => document.getElementById(id)
const names = {
  scale: 'Масштаб рендера',
  distance: 'Дальность прорисовки',
  fog: 'Плотность тумана',
  shadows: 'Детализация теней',
  reflections: 'Отражения на дороге',
  trees: 'Растительность',
}
const label = (key, v) =>
  key === 'shadows'
    ? shadowSizes[v] + '²'
    : key === 'distance'
      ? v + ' м'
      : (key === 'reflections' ? Math.round(mirrorScales[v] * 100) : v) + '%'
export function settingsPanel(values, apply) {
  const inputs = {}
  function save() {
    const profile = profileOf(values)
    for (const b of $('profiles').children)
      b.setAttribute('aria-pressed', profile === b.textContent)
    for (const [k, input] of Object.entries(inputs)) {
      input.value = values[k]
      input.previousElementSibling.querySelector('output').textContent = label(k, values[k])
    }
    try {
      localStorage.setItem(settingsKey, JSON.stringify(values))
    } catch {
      $('storage').hidden = false
    }
    apply()
  }
  for (const [name, settings] of Object.entries(profiles)) {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => {
      Object.assign(values, settings)
      save()
    }
    $('profiles').append(b)
  }
  for (const [key, title] of Object.entries(names)) {
    const [min, max, step] = ranges[key]
    const row = document.createElement('div')
    row.innerHTML =
      '<label class="setting" for="opt-' + key + '">' + title + '<output></output></label>'
    const input = document.createElement('input')
    Object.assign(input, { type: 'range', min, max, step, id: 'opt-' + key })
    inputs[key] = input
    input.oninput = () => {
      values[key] = input.valueAsNumber
      save()
    }
    row.append(input)
    $('options').append(row)
  }
  save()
  setupUpdates()
}
