import { readFileSync, writeFileSync, appendFileSync } from 'node:fs'

// The lab writes only controlled scenario IDs and finite numeric columns.
// A missing measurement (e.g. temperature in 0.4.4) is an empty field.
export function csv(rows, header = true) {
  const keys = Object.keys(rows[0])
  const lines = header ? [keys.join(',')] : []
  for (const row of rows)
    lines.push(
      keys.map((k) => (typeof row[k] === 'number' ? +row[k].toFixed(6) : row[k])).join(','),
    )
  return lines.join('\n') + '\n'
}

export function read(file) {
  const [header, ...lines] = readFileSync(file, 'utf8').trimEnd().split(/\r?\n/)
  const keys = header.split(',')
  return lines.map((line) => {
    const cells = line.split(',')
    return Object.fromEntries(
      keys.map((k, i) => [k, !i ? cells[i] : cells[i] === '' ? null : +cells[i]]),
    )
  })
}

const sampleColumns = [
  't',
  'kmh',
  'betaDeg',
  'yawDegS',
  'errorM',
  'ax',
  'ay',
  'rackDeg',
  'brake',
  'gas',
  'sumFzN',
  'FLFz',
  'FRFz',
  'RLFz',
  'RRFz',
  'FLTravelMm',
  'RLFx',
  'RLFy',
  'RLSurfaceC',
  'RRSurfaceC',
  'RRCarcassC',
  'RRBar',
]
const traces = new Map([
  [0, ['trail-400-250', 'trail-400-hold', 'step', 'kerb', 'crest']],
  [1, ['catch-100', 'trigger4-100', 'sine-left']],
])
export function collect(series, metrics, full) {
  const summary = [],
    samples = []
  for (const event of series) {
    const { id, wet, rows } = event
    if (full) {
      const first = !summary.length
      const write = first ? writeFileSync : appendFileSync
      write(
        full,
        csv(
          rows.map((r) => ({ id, wet, ...r })),
          first,
        ),
      )
    }
    summary.push(metrics(event))
    if (id !== 'thermal' && !traces.get(wet)?.includes(id)) continue
    const stride = id === 'thermal' ? 480 : id === 'kerb' ? 3 : 12
    for (let i = 0; i < rows.length; i += stride) {
      const sample = { id, wet }
      for (const k of sampleColumns) sample[k] = rows[i][k]
      samples.push(sample)
    }
  }
  return { summary, samples }
}
