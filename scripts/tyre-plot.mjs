// SVG generated from the same raw rig data that feeds the CSV.
const colors = ['#006b70', '#b75013', '#3658b1']

export function plot(d) {
  function panel(x, y, title, abscissa, xmax, ymin, ymax, series) {
    const rows = [
      `<g transform="translate(${x} ${y})">`,
      `<text x="0" y="-62" font-size="18" font-weight="bold">${title}</text>`,
    ]
    for (let i = 0; i <= 4; i++) {
      const px = i * 105
      const py = 180 - i * 45
      const ux = (xmax * i) / 4
      const uy = ymin + ((ymax - ymin) * i) / 4
      rows.push(
        `<path d="M0 ${py}h420 M${px} 0v180" stroke="#d7dee4"/>`,
        `<text x="${px}" y="202" text-anchor="middle">${ux}</text>`,
        `<text x="-10" y="${py + 5}" text-anchor="end">${uy}</text>`,
      )
    }
    rows.push(`<text x="210" y="229" text-anchor="middle">${abscissa}</text>`)
    let offset = 0
    for (const [i, [label, samples, getX, getY]] of series.entries()) {
      const points = samples.map((row) => {
        const px = (420 * getX(row)) / xmax
        const py = (180 * (ymax - getY(row))) / (ymax - ymin)
        return `${px.toFixed(1)},${py.toFixed(1)}`
      })
      rows.push(
        `<text x="${offset}" y="-28" fill="${colors[i]}" font-weight="bold">${label}</text>`,
        `<polyline stroke="${colors[i]}" fill="none" stroke-width="2.8" points="${points.join(' ')}"/>`,
      )
      offset += 26 + 9 * label.length
    }
    return rows.join('\n') + '</g>'
  }
  const slip = (r) => r.kappa * 100
  const angle = (r) => r.alphaDeg
  const time = (r) => r.t
  const traction = (r) => r.Fx
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1110" height="680" viewBox="0 0 1110 680">',
    '<title>Испытание передней шины при нагрузке 3,8 кН и скорости 25 м/с</title>',
    '<rect width="100%" height="100%" fill="white"/>',
    '<g font-family="sans-serif" font-size="14" fill="#233442">',
    panel(80, 90, 'Продольная сила, Н', 'Скольжение κ, %', 50, 0, 5000, [
      ['Сухо', d.dry, slip, traction],
      ['Сухо, α = 4,56°', d.combined, slip, traction],
      ['Дождь', d.wet, slip, traction],
    ]),
    panel(635, 90, 'Боковая сила, Н', 'Угол увода α, °', 20, 0, 5000, [
      ['Сухо, свободное качение', d.lateral, angle, (r) => r.Fy],
    ]),
    panel(80, 430, 'Модуль возвращающего момента, Н·м', 'Угол увода α, °', 20, 0, 80, [
      ['Сухо, свободное качение', d.lateral, angle, (r) => -r.Mz],
    ]),
    panel(635, 430, 'Температура при блокировке на 4 с, °C', 'Время, с', 40, 40, 120, [
      ['Поверхность', d.lock, time, (r) => r.treadC],
      ['Каркас', d.lock, time, (r) => r.coreC],
    ]),
    '</g></svg>',
  ].join('\n')
}
