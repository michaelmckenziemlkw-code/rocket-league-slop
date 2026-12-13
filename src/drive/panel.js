import { profile, sectorReadout } from './sector-hud.js'
import './panel.css'
import { balance } from './balance.js'
import { spec } from './gt3.js'
import { obstacles } from './profiles.js'
import { modes, onPad } from './trial.js'
const labels = {
  spa: 'Spa · Kemmel',
  pad: 'Полигон',
  bumps: 'Подвеска',
  brake: '0 — 100 — 0',
  slalom: 'Слалом',
}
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
   ${profile}
   <div id="warning"></div>
   <div id="best"></div>
 </div>
 <div class="test-tools">
  ${tests}
  <button class="glass" id="driveMenu">Q · Меню</button>
 </div>
 <div id="cue"></div>
 <div class="telemetry glass">
  <small id="loadTitle">Нагрузка · кН</small>
  <div id="forces">${['ПЛ', 'ПП', 'ЗЛ', 'ЗП'].map((w) => '<div>' + w + ' <b></b><span></span><i><em></em></i></div>').join('')}</div>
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
    <button id="driveSound">Звук</button>
    <button id="restart">Начать заново</button>
    ${tests}
    <button id="direct"></button>
    <button id="auto"></button>
    <button id="tc"></button>
    <button id="abs"></button>
    <button id="leave">В гараж</button>
    <p id="spaHint">Финиш на прямой Kemmel. За выезд всеми колёсами за белую линию время не попадёт в рекорды. После касания барьера начни заново.</p>
    <p id="padNote" hidden>Браузер ограничил доступ к геймпаду. Для игры с контроллером открой автономную сборку или localhost.</p>
    <p id="slowHint">На полосе подвески нажми С или A для бокового вида. Z или ↓ на крестовине переключает замедление в четыре раза.</p>
    <p>Смена настроек сбрасывает попытку. Прогрессивный руль уменьшает выворот на скорости. Прямой сохраняет полный диапазон.</p>
    <p>WASD / стрелки · Пробел — ручник · V — реверс · X / E — передачи · C — камера · R — повтор</p>
    <p>RT / LT — педали · LS — руль · RS — обзор · X — ручник · Y — реверс · LB / RB — передачи · A — камера · ↑ — повтор · Menu — пауза</p>
   </div>
 </div>`
  document.body.append(root)
  const el = Object.fromEntries([...root.querySelectorAll('[id]')].map((e) => [e.id, e]))
  const loads = root.querySelectorAll('#forces b'),
    bars = root.querySelectorAll('#forces em'),
    travel = root.querySelectorAll('#forces span')
  const pause = root.querySelector('.pause')
  function configure(t, weather, prefs, best) {
    const braking = t.mode === 'brake'
    el.surface.textContent = { day: 'Сухо', sunset: 'Влажно', rain: 'Дождь' }[weather]
    el.stageName.textContent = labels[t.mode]
    el.profile.style.display = t.mode === 'spa' ? 'block' : 'none'
    el.spaHint.hidden = el.warning.hidden = t.mode !== 'spa'
    el.padNote.hidden = typeof navigator.getGamepads === 'function'
    el.slowHint.hidden = t.mode !== 'bumps'
    el.loadTitle.textContent =
      t.mode === 'bumps' ? 'Нагрузка · кН / ход · мм' : 'Нагрузка · кН / шины · °C'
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
      if (t.mode === 'bumps') {
        const mm = Math.round(w.travel * 1000)
        text(travel[i], (mm > 0 ? '+' : '') + mm)
        loads[i].classList.toggle('air', w.load === 0)
      } else {
        text(travel[i], String(Math.round(w.surfaceTemp)) + '°')
        loads[i].classList.toggle('air', w.load === 0)
        travel[i].classList.toggle('hot', w.surfaceTemp > w.compound.hot)
      }
      if (t.mode === 'bumps') travel[i].classList.remove('hot')
      progress(bars[i], w.usage)
      bars[i].style.background = w.demand > 1 ? '#ff7340' : '#88ebdd'
    })
    let cue = ''
    if (t.mode === 'bumps') text(el.stageName, labels.bumps + (t.slow ? '  ×0,25' : ''))
    if (t.mode === 'bumps') {
      text(
        el.reading,
        'Пик ' + number(t.peakLoad / 1000, 2) + ' кН · ' + Math.round(t.maxTravel * 1000) + ' мм',
      )
      text(el.best, 'Отрыв колёс · ' + Math.round(t.airTime * 1000) + ' мс')
      if (!t.started) cue = 'Держи 40–60 км/ч'
      else if (Math.abs(s.x) < 3 && s.u > 0 && Math.cos(s.yaw) > 0.8) {
        const next = obstacles.find((b) => s.z <= b.z + b.length / 2 + 1)
        if (next) cue = next.label + ' · ' + Math.round(next.height * 1000) + ' мм'
        else cue = (pad ? 'LT' : 'S') + ' · Тормози'
      }
    } else if (t.mode === 'spa') {
      cue = sectorReadout(el, t, pad, number, text)
    } else if (t.mode === 'pad') {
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
    else if (t.mode !== 'spa' && !onPad(t.mode) && !done && s.z > 80 && s.u > 0)
      cue = 'Конец прямой · Тормози'
    text(el.cue, cue)
    text(
      el.driveHints,
      (pad ? 'A  Камера\n↑  Повтор\nMenu  Пауза' : 'WASD  Пилотаж\nC  Камера\nR  Повтор') +
        (t.mode === 'bumps'
          ? '\n' + (pad ? '↓' : 'Z') + (t.slow ? '  Обычная скорость' : '  Замедлить ×4')
          : ''),
    )
  }
  return { root, el, pause, configure, update }
}
