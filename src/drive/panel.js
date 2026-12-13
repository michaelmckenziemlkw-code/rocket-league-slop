import './panel.css'
import { balance } from './balance.js'
import { spec } from './gt3.js'
import { modes } from './trial.js'
const labels = { pad: 'Полигон', brake: '0 — 100 — 0', slalom: 'Слалом' }
const tests = modes
  .map((mode) => `<button class="glass" data-trial="${mode}">${labels[mode]}</button>`)
  .join('')
const number = (n, k = 2) => n.toFixed(k).replace('.', ',')
const progress = (node, n) => (node.style.transform = 'scaleX(' + n + ')')
const text = (node, value) => {
  if (node.textContent !== value) node.textContent = value
}
export function instruments() {
  const root = document.createElement('section')
  root.id = 'driving'
  root.hidden = true
  root.innerHTML = `
 <div class="trial-info glass">
   <small>911 GT3 RS 4.0 <span id="surface"></span></small>
   <strong id="stageName"></strong>
   <div id="reading"></div>
   <div id="best"></div>
 </div>
 <div class="test-tools">
  ${tests}
  <button class="glass" id="driveMenu">Q · Меню</button>
 </div>
 <div id="cue"></div>
 <div class="telemetry glass">
  <small>Нагрузка · кН</small>
  <div id="forces">${['ПЛ', 'ПП', 'ЗЛ', 'ЗП'].map((w) => '<div>' + w + ' <b></b><i><em></em></i></div>').join('')}</div>
  <div id="acceleration"></div>
  <div id="balance"><span id="beta"></span><b id="slide"></b></div>
 </div>
 <div class="cluster glass">
   <div class="tacho"><em id="revbar"></em></div>
   <div class="digits"><strong id="speed"></strong><small>км/ч</small><span id="gear"></span>
   <div><b id="rpm"></b><div><span id="traction">TC</span> · <span id="antiLock">ABS</span></div></div></div>
   <div class="pedals"><i><em id="braking"></em></i><i><em id="throttle"></em></i></div>
   <div class="rack"><span id="steering"></span></div>
 </div>
 <div id="driveHints"></div>
 <div class="pause" hidden>
   <div class="glass">
    <small>SPA · ИСПЫТАНИЯ</small>
    <h2>Пауза</h2>
    <button class="accent" id="resume">Продолжить</button>
    <button id="restart">Начать заново</button>
    ${tests}
    <button id="direct"></button>
    <button id="auto"></button>
    <button id="tc"></button>
    <button id="abs"></button>
    <button id="leave">В гараж</button>
    <p>Смена настроек сбрасывает попытку. Прогрессивный руль уменьшает выворот на скорости. Прямой сохраняет полный диапазон.</p>
    <p>WASD / стрелки · Пробел — ручник · V — реверс · X / E — передачи · C — камера · R — повтор</p>
    <p>RT / LT — педали · LS — руль · RS — обзор · X — ручник · Y — реверс · LB / RB — передачи · A — камера · ↑ — повтор · Menu — пауза</p>
   </div>
 </div>`
  document.body.append(root)
  const el = Object.fromEntries([...root.querySelectorAll('[id]')].map((e) => [e.id, e]))
  const loads = root.querySelectorAll('#forces b'),
    bars = root.querySelectorAll('#forces em')
  const pause = root.querySelector('.pause')
  function configure(t, weather, prefs, best) {
    const braking = t.mode === 'brake'
    el.surface.textContent = { day: 'Сухо', sunset: 'Влажно', rain: 'Дождь' }[weather]
    el.stageName.textContent = labels[t.mode]
    for (const button of root.querySelectorAll('[data-trial]'))
      button.hidden = button.dataset.trial === t.mode
    el.direct.textContent = prefs.direct ? 'Руль · Прямой' : 'Руль · Прогрессивный'
    el.auto.textContent = prefs.auto ? 'Коробка · Автомат' : 'Коробка · Ручная'
    el.tc.textContent = 'TC · ' + (prefs.tc ? 'Вкл' : 'Выкл')
    el.abs.textContent = 'ABS · ' + (prefs.abs ? 'Вкл' : 'Выкл')
    el.best.textContent = best
      ? 'Лучший ' + (braking ? 'путь · ' : 'заезд · ') + number(best) + (braking ? ' м' : ' с')
      : ''
  }
  function update(t, pad, prefs) {
    const s = t.car,
      braking = t.mode === 'brake',
      done = t.result !== null
    text(el.speed, String(Math.round(Math.hypot(s.u, s.v) * 3.6)))
    text(el.gear, (prefs.auto ? 'A' : 'M') + (s.gear < 0 ? 'R' : s.gear))
    text(el.rpm, Math.round(s.rpm) + ' RPM')
    progress(el.revbar, Math.min(1, s.rpm / 8500))
    el.revbar.style.background = s.rpm > 7900 ? '#ff3a22' : '#fcfcfc'
    progress(el.throttle, s.gas)
    progress(el.braking, s.brake)
    el.steering.style.left = 50 - (49 * s.steer) / spec.lock + '%'
    el.traction.className = !prefs.tc ? 'off' : s.tc > 0.01 ? 'active' : ''
    el.antiLock.className = !prefs.abs ? 'off' : s.abs ? 'active' : ''
    text(el.acceleration, 'X ' + number(s.ay / 9.81, 1) + ' g   Y ' + number(s.ax / 9.81, 1) + ' g')
    const { beta, state } = balance(s)
    text(el.beta, 'β ' + number(beta, 1) + '°')
    text(el.slide, state)
    s.wheels.forEach((w, i) => {
      text(loads[i], number(w.load / 1000, 1))
      progress(bars[i], w.usage)
      bars[i].style.background = w.demand > 1 ? '#ff7340' : '#88ebdd'
    })
    let cue = ''
    const onPad = t.mode === 'pad'
    if (onPad) {
      const radius = Math.hypot(s.x, s.z)
      text(el.reading, 'От центра ' + number(radius, 1) + ' м')
      text(el.best, 'Боковая нагрузка ' + number(Math.abs(s.ay) / 9.81) + ' g')
      if (!t.started) cue = 'Держи жёлтый круг · 50 м'
    } else if (braking) {
      const meters = t.brakingAt === null ? '—' : number(s.distance - t.brakingAt)
      text(el.reading, number(t.acceleration ?? t.time) + ' с  /  ' + meters + ' м')
      if (!t.started) cue = pad ? 'RT · Разгон до 100' : 'W · Разгон до 100'
      else if (t.acceleration !== null)
        cue = done
          ? number(t.result) + ' м  ·  ' + (pad ? '↑' : 'R') + ' Повтор'
          : (pad ? 'LT' : 'S') + ' · Тормози'
    } else {
      text(el.reading, number(t.time) + ' с  /  ' + t.gate + ' из 8  /  +' + t.misses * 2 + ' с')
      if (!t.started) cue = 'Пройди 8 ворот · промах +2 с'
      if (done)
        cue =
          number(t.result) +
          (Math.hypot(s.u, s.v) > 0.1 ? ' с · Тормози' : ' с · ' + (pad ? '↑' : 'R') + ' Повтор')
    }
    if (t.impact)
      cue =
        (done ? number(t.result) + ' с' : 'Касание барьера') + ' · ' + (pad ? '↑' : 'R') + ' Повтор'
    else if (!onPad && !done && s.z > 80 && s.u > 0) cue = 'Конец прямой · Тормози'
    text(el.cue, cue)
    text(
      el.driveHints,
      pad ? 'A  Камера\n↑  Повтор\nMenu  Пауза' : 'WASD  Пилотаж\nC  Камера\nR  Повтор',
    )
  }
  return { root, el, pause, configure, update }
}
