const panels = [
  [
    'trail-400-250',
    'betaDeg',
    'Торможение на дуге · β, °',
    'Сухо, 80 км/ч, отпускание 0,4 с',
    0,
    4,
  ],
  [
    'trail-400-250',
    'errorM',
    'Отклонение от круга, м',
    'Реакция через 250 мс, наружу со знаком +',
    0,
    4,
  ],
  ['trigger4-100', 'betaDeg', 'Занос под тягой · β, °', 'Дождь, 65 км/ч, сброс при |β| = 4°', 0, 4],
  ['trigger4-100', 'errorM', 'Отклонение от круга, м', 'Реакция через 100 мс после сброса', 0, 4],
  ['step', 'yawDegS', 'Ступень руля · рыскание, °/с', 'Сухо, 80 км/ч, угол 3° на 1,5 с', 0, 3],
  [
    'sine-left',
    'yawDegS',
    'Синус с выдержкой · рыскание, °/с',
    'Дождь, 80 км/ч, амплитуда 7°',
    0,
    4,
  ],
  ['kerb', 'FLFz', 'Поребрик · нагрузка, кН', 'Переднее левое колесо, 72 км/ч', 0.5, 1.3, 1e-3],
  [
    'crest',
    'sumFzN',
    'Подъём · суммарная нагрузка, кН',
    'Все колёса, 144 км/ч на входе',
    0,
    4.5,
    1e-3,
  ],
]

const number = (x) => String(+x.toFixed(3)).replace('.', ',')
const color = ['#b14726', '#006397']
const path = (points, i) =>
  `<path d="M${points}" fill="none" stroke="${color[i]}" stroke-width="${i ? 2.8 : 3.2}" ${i ? '' : 'stroke-dasharray="7 5"'}/>`
function panel([id, key, title, caption, from, to, scale = 1], index, lines) {
  const traces = lines.map((data) => data.filter((r) => r.id === id && r.t >= from && r.t <= to))
  const ys = traces.flat().map((r) => r[key] * scale)
  const min = Math.min(0, ...ys),
    max = Math.max(0, ...ys)
  const unit = 10 ** Math.floor(Math.log10((max - min) / 4))
  const step = unit * [1, 2, 2.5, 5, 10].find((v) => unit * v >= (max - min) / 5)
  const lo = Math.floor(min / step),
    hi = Math.ceil(max / step)
  const left = 74 + (index % 2) * 534,
    top = 171 + Math.floor(index / 2) * 244
  const x = (t) => +(left + (440 * (t - from)) / (to - from)).toFixed(2)
  const y = (v) => +(top + (134 * (hi - v / step)) / (hi - lo)).toFixed(2)
  const elements = [
    `<text x="${left - 30}" y="${top - 44}" class="heading">${title}</text>`,
    `<text x="${left - 30}" y="${top - 21}" class="caption">${caption}</text>`,
  ]
  for (let i = lo; i <= hi; i++) {
    const pos = y(i * step)
    elements.push(
      `<path d="M${left} ${pos}h440" stroke="${i ? '#dae5ed' : '#9aafbc'}"/>`,
      `<text x="${left - 11}" y="${pos + 5}" text-anchor="end">${number(i * step)}</text>`,
    )
  }
  for (let i = 0; i <= 4; i++) {
    const t = from + ((to - from) * i) / 4
    elements.push(
      `<text x="${x(t)}" y="${top + 157}" text-anchor="middle">${number(t)}${i === 4 ? ' с' : ''}</text>`,
    )
  }
  for (const i of [1, 0]) {
    const points = traces[i].map((r) => x(r.t) + ' ' + y(r[key] * scale)).join('L')
    elements.push(path(points, i))
  }
  return elements.join('\n')
}

export function plot(baseline, latest, version) {
  const charts = panels.map((p, i) => panel(p, i, [baseline, latest]))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
<title>Porsche 997 · переходные процессы в Genesis</title>
<style>
text { font: 14px 'DejaVu Sans',sans-serif; fill:#36556d }
.heading { font-weight:700; font-size:18px; fill:#122d47 }
.caption { font-size:15px }
</style>
<rect width="1080" height="1080" fill="#fff"/>
<text x="44" y="46" class="heading" style="font-size:26px">Porsche 997 · переходные процессы</text>
<text x="44" y="74" class="caption">APEX Genesis   /   Численная модель, время от начала манёвра</text>
${path('727 43h44', 0)}<text x="782" y="48" class="caption">0.4.4</text>
${path('867 43h44', 1)}<text x="922" y="48" class="caption">${version}</text>
<path d="M44 94h992" stroke="#b5c5d1"/>
${charts.join('\n')}
</svg>\n`
}
