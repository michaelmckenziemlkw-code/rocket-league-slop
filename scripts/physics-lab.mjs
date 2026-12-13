import { readFileSync, writeFileSync } from 'node:fs'
import { scenarios, metrics } from './lab/scenarios.mjs'
import { collect, csv, read } from './lab/csv.mjs'
import { plot } from './lab/plot.mjs'
import { compare } from './lab/report.mjs'

const file = (name) => new URL('../docs/physics/lab/' + name, import.meta.url)
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version
const [option, trace] = process.argv.slice(2)
if (option !== undefined && (option !== '--trace' || !trace)) {
  throw Error('Usage: node scripts/physics-lab.mjs [--trace path.csv]')
}
const { summary, samples } = collect(scenarios(), metrics, trace)
const previous = read(file('base-summary.csv'))
const reference = read(file('base-samples.csv'))
const report = compare(previous, summary, version, samples)
const chart = plot(reference, samples, version)
writeFileSync(file('summary.csv'), csv(summary))
writeFileSync(file('samples.csv'), csv(samples))
writeFileSync(file('report.md'), report)
writeFileSync(file('responses.svg'), chart)
console.log(summary.length, 'заездов · docs/physics/lab/report.md')
