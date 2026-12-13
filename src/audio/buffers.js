import layout from './bank.json' with { type: 'json' }

// Decode at the authoring rate. A 44.1 or 48 kHz hardware decoder would
// otherwise invalidate all sample offsets, including crank phase.
export async function decodeBank(bytes) {
  const rate = 24000
  const decoder = new OfflineAudioContext(1, 1, rate)
  const decoded = await decoder.decodeAudioData(bytes)
  const pcm = decoded.getChannelData(0)
  const bank = {}
  for (const [name, [start, length, channels]] of Object.entries(layout)) {
    if (start + length * channels > pcm.length) throw Error('Incomplete audio bank')
    const clip = decoder.createBuffer(channels, length, rate)
    for (let i = 0; i < channels; i++) {
      const pos = start + i * length
      clip.copyToChannel(pcm.subarray(pos, pos + length), i)
    }
    bank[name] = clip
  }
  return bank
}

// Deterministic noise beds, impacts and a decorrelated open-air reverb.
// Generate once per context, never on a frame or in the audio callback.
export function acoustics(ctx) {
  let seed = 341
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  function buffer(duration, n, write) {
    const sr = ctx.sampleRate
    const out = ctx.createBuffer(n, Math.floor(sr * duration), sr)
    for (let c = 0; c < n; c++) {
      const a = out.getChannelData(c)
      let low = 0
      for (let i = 0; i < a.length; i++) {
        const white = noise()
        low += 0.15 * (white - low)
        a[i] = write(i / sr, white, low, c)
      }
    }
    return out
  }
  const room = buffer(0.76, 2, (t, w, l) => (t < 0.055 ? 0 : l * Math.exp(-t * 9) * 0.26))
  for (let i = 0; i < 2; i++) {
    const a = room.getChannelData(i)
    for (const [ms, k] of [
      [24, 0.64],
      [39, -0.39],
      [57, 0.31],
      [85, -0.17],
      [134, 0.08],
    ]) {
      const pos = Math.floor(ctx.sampleRate * 0.001 * (ms + noise() * 4))
      for (let j = 0; j < 21; j++) a[pos + j] += k * Math.exp(-j * 0.25)
    }
  }
  const sine = (t) => Math.sin(2 * Math.PI * t)
  // Four tire modes excited by a train of shallow ribs, ten periods.
  const ribs = buffer(1 / 3, 1, (t, w, l) => {
    const a = 2 * Math.PI * 30 * t
    const contact = Math.max(0, Math.cos(a)) ** 4
    return (
      0.115 * sine(t * 60) +
      0.12 * sine(t * 90) +
      contact * (0.6 * l + 0.06 * w + 0.15 * sine(t * 210))
    )
  })
  const knock = buffer(
    0.26,
    1,
    (t, w, l) =>
      (0.36 * sine(68 * t + 1.1 * (1 - Math.exp(-t * 66))) + 0.32 * l) * Math.exp(-t * 23) +
      0.25 * w * Math.exp(-t * 170),
  )
  const pop = buffer(
    0.19,
    1,
    (t, w, l) =>
      0.9 * l * Math.exp(-t * 39) +
      0.32 * sine(115 * t + 1 - Math.exp(-110 * t)) * Math.exp(-t * 28) +
      0.48 * w * Math.exp(-t * 290),
  )
  const impact = buffer(0.72, 2, (t, w, l, c) => {
    const bounce = Math.max(0, t - 0.083)
    return (
      (0.47 * sine(t * 49 + 2 * (1 - Math.exp(-t * 70))) + l) * Math.exp(-t * 12) +
      (bounce > 0 ? (0.55 * l + 0.14 * w * sine(t * (45 + c * 6))) * Math.exp(-bounce * 9) : 0) +
      0.29 * w * Math.exp(-t * 64)
    )
  })
  return { room, ribs, knock, pop, impact, noise: buffer(3.21, 2, (_, w) => w) }
}
