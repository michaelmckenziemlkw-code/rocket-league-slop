// Render repeatable input through the production Web Audio graph without WebGL.
import { decodeBank } from '../src/audio/buffers.js'
import { createMix, defaults } from '../src/audio/mix.js'
import { telemetry } from '../src/audio/telemetry.js'
import { newTrial, stepTrial } from '../src/drive/trial.js'
import { STEP } from '../src/drive/spec.js'

const rate = Number(new URLSearchParams(location.search).get('rate')) || 48000
const seconds = 24
function wav(buffer) {
  const bytes = new ArrayBuffer(44 + 4 * buffer.length)
  const data = new DataView(bytes)
  const tag = (i, s) => [...s].forEach((ch, k) => data.setUint8(i + k, ch.charCodeAt(0)))
  tag(0, 'RIFF')
  data.setUint32(4, bytes.byteLength - 8, true)
  tag(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 2, true)
  data.setUint32(24, rate, true)
  data.setUint32(28, rate * 4, true)
  data.setUint16(32, 4, true)
  data.setUint16(34, 16, true)
  tag(36, 'data')
  data.setUint32(40, bytes.byteLength - 44, true)
  for (let channel = 0; channel < 2; channel++) {
    const src = buffer.getChannelData(channel)
    for (let i = 0; i < src.length; i++)
      data.setInt16(44 + 4 * i + channel * 2, Math.max(-1, Math.min(1, src[i])) * 32767, true)
  }
  return new Blob([bytes], { type: 'audio/wav' })
}

async function render() {
  const bank = await decodeBank(await (await fetch('../src/audio/bank.flac')).arrayBuffer())
  const ctx = new OfflineAudioContext(2, seconds * rate, rate)
  const mix = createMix(ctx, bank)
  const tap = telemetry()
  let trial
  const report = []
  for (let i = 0; i < seconds / STEP; i++) {
    const t = i * STEP
    if (i === 0 || i === 13 / STEP) {
      trial = newTrial(i === 0 ? 'brake' : 'pad')
      tap.reset(trial.car)
    }
    const wet = t >= 13
    const gas = wet ? t >= 14 && t < 21 : t >= 2 && t < 8
    const controls = {
      gas: +gas,
      brake: +(!wet && t >= 8.7),
      wet: +wet,
      steer: wet && t >= 17 ? 0.065 : 0,
      handbrake: wet && t >= 17.8 && t < 18.4,
      tc: !wet,
    }
    stepTrial(trial, controls)
    tap.step(trial, STEP)
    if (i % 4) continue
    const info = tap.frame(trial, { roof: wet }, 0, (t >= 12 && t < 13) || t >= 23.6)
    mix.update(
      t < 1 || (t >= 21.8 && t < 23.6) ? null : info,
      wet ? 'rain' : 'day',
      defaults,
      false,
      t,
    )
    if (i % 240 === 0)
      report.push([
        Math.round(info.rpm),
        Math.round(info.speed * 3.6),
        trial.car.gear,
        trial.impact ? '×' : '',
      ])
  }
  const result = await ctx.startRendering()
  for (let c = 0; c < 2; c++) {
    const tail = result.getChannelData(c).subarray(12.5 * rate, 13 * rate)
    if (tail.some((x) => Math.abs(x) > 1e-4)) throw Error('Сигнал в паузе')
  }
  const rows = ['с   RPM    км/ч   передача   RMS дБ   пик дБ']
  const db = (x) => (20 * Math.log10(Math.max(1e-8, x))).toFixed(1)
  for (let t = 0; t < seconds; t++) {
    let peak = 0,
      sum = 0
    for (let c = 0; c < 2; c++)
      for (const x of result.getChannelData(c).subarray(t * rate, (t + 1) * rate)) {
        peak = Math.max(peak, Math.abs(x))
        sum += x * x
      }
    if (!Number.isFinite(peak) || peak >= 1 || (t >= 2 && t <= 7 && sum < rate * 0.0002))
      throw Error('Проверь уровень на секунде ' + t)
    const [rpm, kmh, gear, hit] = report[t]
    rows.push(
      [t, rpm, kmh, gear + hit, db(Math.sqrt(sum / (rate * 2))), db(peak)]
        .map((s, i) => String(s).padStart([2, 6, 7, 9, 10, 9][i]))
        .join(''),
    )
  }
  document.querySelector('audio').src = URL.createObjectURL(wav(result))
  return rows.join('\n')
}
render()
  .then((report) => (document.querySelector('pre').textContent = report))
  .catch((e) => {
    document.querySelector('pre').textContent = e.message
    throw e
  })
