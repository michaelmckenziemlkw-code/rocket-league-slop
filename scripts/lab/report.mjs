const fmt = (n, digits) =>
  n === null ? '—' : (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toFixed(digits).replace('.', ',')
const road = ['Сухо', 'Влажно', 'Дождь']
const delays = ['hold', 100, 250, 450, 650]
const label = (delay) => (delay === 'hold' ? 'Фиксированный руль' : delay + ' мс')

export function compare(before, after, version, samples) {
  const lines = [
    '# Porsche 997 · измерения на стенде',
    '',
    `В каждой паре слева 0.4.4, справа ${version}. В Genesis выполнено ${after.length} заездов. [Методика и ограничения](README.md) · [Все метрики](summary.csv) · [Выборка во времени](samples.csv)`,
    '',
    '![Кузов, траектория и нагрузки в восьми сериях](responses.svg)',
    '',
    '## Круг радиусом 50 м',
    '',
    'Рейка подобрана на входе. Дальше машина проходит расчётную длину круга с тем же рулём. Ошибка измеряется по центру масс.',
  ]
  const base = new Map(before.map((r) => [r.id + '/' + r.wet, r]))
  function pair(r, key, digits = 2) {
    const a = base.get(r.id + '/' + r.wet)[key],
      b = r[key]
    return a === null && b === null ? '—' : fmt(a, digits) + ' → ' + fmt(b, digits)
  }
  function table(header, rows) {
    const row = (cells) => '| ' + cells.join(' | ') + ' |'
    lines.push('', row(header), row(header.map((_, i) => (i ? '---:' : '---'))), ...rows.map(row))
  }
  table(
    ['Покрытие', 'км/ч', 'Угол рейки, °', 'Пик ошибки, м', 'Пик β по модулю, °'],
    after
      .filter((r) => r.id.startsWith('pad-'))
      .map((r) => [
        road[r.wet * 2],
        Math.round(r.startKmh),
        pair(r, 'startRackDeg'),
        pair(r, 'maxErrorM', 3),
        pair(r, 'maxBetaDeg'),
      ]),
  )
  lines.push(
    '',
    '## Отпускание тормоза на сухом при 80 км/ч',
    '',
    'Тормоз 30% с одинаковой площадью под командой. Задержка считается от сигнала на 0,60 с. Пик ошибки и пиковый модуль β измерены за 4 с. Знак конечной ошибки положителен при выходе наружу.',
  )
  const lookup = (id, wet) => after.find((r) => r.id === id && r.wet === wet)
  table(
    ['Отпускание, с', 'Реакция', 'Пик β, °', 'Пик ошибки, м', 'В конце, м', 'Возврат, с'],
    [0, 400, 800].flatMap((ms) =>
      delays.map((delay) => {
        const r = lookup('trail-' + ms + '-' + delay, 0)
        return [
          fmt(ms / 1000, 1),
          label(delay),
          pair(r, 'maxBetaDeg'),
          pair(r, 'maxErrorM'),
          pair(r, 'endErrorM'),
          pair(r, 'returnS'),
        ]
      }),
    ),
  )
  lines.push(
    '',
    '## Занос в дождь при 65 км/ч',
    '',
    'Полный газ 250 мс без TC. Задержка от сброса газа. Время восстановления и возврата отсчитывается от первого достижения 5° по модулю β. Возврат требует также удержаться в полосе ±0,75 м. Прочерк означает отсутствие события или нехватку времени до конца записи. Различить их можно по slideAtS в CSV.',
  )
  table(
    ['Реакция', 'Пик β, °', 'Пик ошибки, м', 'Восстановление, с', 'Возврат, с'],
    delays.map((delay) => {
      const r = lookup('catch-' + delay, 1)
      return [
        label(delay),
        pair(r, 'maxBetaDeg'),
        pair(r, 'maxErrorM'),
        pair(r, 'recoverS'),
        pair(r, 'returnS'),
      ]
    }),
  )
  lines.push(
    '',
    '### Сброс по углу скольжения',
    '',
    'В дополнительной серии водитель отпускает газ, когда модуль β достигает 4° или 5°. Длительность газа до этого события приведена в секундах. Сравнение при одном угле оставляет различия в рыскании и пробуксовке. Реакция отсчитывается от сброса. Условия восстановления прежние.',
  )
  table(
    ['Порог', 'Реакция', 'Газ, с', 'Пик β, °', 'Пик ошибки, м', 'Восстановление, с', 'Возврат, с'],
    [4, 5].flatMap((threshold) =>
      delays.map((delay) => {
        const r = lookup('trigger' + threshold + '-' + delay, 1)
        return [
          threshold + '°',
          label(delay),
          pair(r, 'cueS', 3),
          pair(r, 'maxBetaDeg'),
          pair(r, 'maxErrorM'),
          pair(r, 'recoverS'),
          pair(r, 'returnS'),
        ]
      }),
    ),
  )
  function surfaces(rows) {
    table(
      ['Манёвр и величина', ...road],
      rows.map(([name, id, key, digits]) => [
        name,
        ...[0, 0.5, 1].map((wet) => pair(lookup(id, wet), key, digits)),
      ]),
    )
  }
  lines.push(
    '',
    '## Реакция на педали и руль',
    '',
    'На дуге начальная скорость по покрытиям 80, 75 и 65 км/ч соответственно. Прямой вход во все рулевые пробы при 80 км/ч. Здесь пик β дан по модулю, остаточное рыскание со знаком.',
  )
  surfaces([
    ['Сброс газа, пик β, °', 'lift', 'maxBetaDeg'],
    ['Полный газ с TC, пик β, °', 'power', 'maxBetaDeg'],
    ['Полный газ без TC, пик β, °', 'power-free', 'maxBetaDeg'],
    ['Ступень, время до 90% рыскания, с', 'step', 'step90S', 3],
    ['Синус с выдержкой, пик β, °', 'sine-left', 'maxBetaDeg'],
    ['Остаток через 1 с, °/с', 'sine-left', 'residual1DegS'],
    ['Остаток через 1,75 с, °/с', 'sine-left', 'residual175DegS'],
    ['Двойная переставка, пик ошибки, м', 'lane', 'maxErrorM'],
    ['Слалом, пик ошибки, м', 'slalom', 'maxErrorM'],
  ])
  lines.push(
    '',
    '## Путь от команды торможения до остановки, м',
    '',
    'Скорость на входе 100 км/ч после стабилизации. Уклон постоянный на всём измеряемом отрезке. ABS включена кроме специально отмеченного заезда.',
  )
  surfaces([
    ...[20, 40, 60, 80, 100].map((n) => [n + '%', 'stop-' + n, 'distanceM']),
    ['100% без ABS', 'stop-locked', 'distanceM'],
    ['100% на спуске 6%', 'downhill', 'distanceM'],
    ['100% на подъёме 6%', 'uphill', 'distanceM'],
  ])
  lines.push(
    '',
    '## Вертикальные профили',
    '',
    'Поребрик слева на 72 км/ч и плавный подъём на 144 км/ч.',
  )
  surfaces([
    ['Поребрик, отрыв одного или более колёс, мс', 'kerb', 'airMs', 1],
    ['Поребрик, пик сжатия, мм', 'kerb', 'maxTravelMm', 1],
    ['Поребрик, пик нагрузки на колесо, Н', 'kerb', 'maxWheelN', 0],
    ['Подъём, максимум суммарной нагрузки, Н', 'crest', 'maxSumFzN', 0],
    ['Подъём, минимум суммарной нагрузки, Н', 'crest', 'minSumFzN', 0],
  ])
  const temperatures = samples.filter(
    (r) => r.id === 'thermal' && r.RRSurfaceC !== null && [0, 56, 88].includes(r.t),
  )
  if (temperatures.length) {
    lines.push(
      '',
      '## Наружная задняя шина на 60 км/ч',
      '',
      'Только текущая модель. На входе 0 с, в конце дуги 56 с, после 30 с на прямой 88 с. Температуры и давление расчётные.',
    )
    table(
      ['Покрытие', 'Время, с', 'Поверхность, °C', 'Каркас, °C', 'Давление, бар'],
      temperatures.map((r) => [
        road[r.wet * 2],
        r.t,
        fmt(r.RRSurfaceC, 1),
        fmt(r.RRCarcassC, 1),
        fmt(r.RRBar, 2),
      ]),
    )
  }
  return lines.join('\n') + '\n'
}
