import { spaPoint, SPA_FINISH } from './spa.js'

const width = 216
const altitude = (s) => 12 - spaPoint(s).y * 0.66
const line = Array.from(
  { length: width + 1 },
  (_, x) => x + ',' + altitude((SPA_FINISH * x) / width).toFixed(2),
).join(' ')
export const profile = `<svg id="profile" viewBox="-4 0 224 39" role="img" aria-label="Высотный профиль до финиша">
  <path d="M0 12H216" stroke="white" opacity=".27" stroke-dasharray="3 4"/>
  <polygon points="0,39 ${line} 216,39" fill="#85e7d8" opacity=".08"/>
  <polyline points="${line}" stroke="#98d4d0" stroke-width="1.75" fill="none"/>
  <circle id="positionDot" r="3.3" cx="0" cy="12" stroke="#1b2129" fill="#ff803f"/>
</svg>`

export function sectorReadout(el, t, pad, number, text) {
  const s = Math.min(SPA_FINISH, Math.max(0, t.station))
  const name =
    s < 154
      ? 'Spa · Старт'
      : s < 326
        ? 'La Source'
        : s < 840
          ? 'Спуск к Eau Rouge'
          : s < 953
            ? 'Eau Rouge'
            : s < 1195
              ? 'Raidillon'
              : 'Kemmel Straight'
  text(el.stageName, name)
  el.positionDot.setAttribute('cx', (width * s) / SPA_FINISH)
  el.positionDot.setAttribute('cy', altitude(s))
  const grade = (t.grade >= 0 ? '+' : '') + number(t.grade * 100, 1) + '%'
  text(el.reading, number(t.time) + ' с  ·  ' + Math.round(s) + ' м  ·  ' + grade)
  text(el.warning, t.invalid ? 'Выезд за линию · без рекорда' : '')
  if (t.result !== null)
    return number(t.result) + ' с · ' + (t.car.u > 1 ? 'Тормози' : (pad ? '↑' : 'R') + ' Повтор')
  if (!t.started) return 'До Kemmel · ' + number(SPA_FINISH / 1000, 2) + ' км'
  return ''
}
