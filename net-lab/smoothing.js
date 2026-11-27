import { clamp, height, size, speed, width } from './shared.js';

export const maxPredictionMs = 150;
const correctionMs = 120;
const maxCorrection = speed * maxPredictionMs / 1000;
const half = size / 2;

function inside(x, y) {
  return { x: clamp(x, half, width - half), y: clamp(y, half, height - half) };
}

export function sampleOpponent(a, b, at, extrapolate) {
  if (!b || b.time <= a.time) return { position: b ?? a, forecastMs: 0 };
  const interval = b.time - a.time;
  if (!extrapolate || at <= b.time) {
    const fraction = clamp((at - a.time) / interval, 0, 1);
    return { position: inside(a.x + fraction * (b.x - a.x), a.y + fraction * (b.y - a.y)), forecastMs: 0 };
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // A gap between the two samples makes the previous direction unreliable.
  if (interval > maxPredictionMs || Math.hypot(dx, dy) < .001) return { position: b, forecastMs: 0 };
  const forecastMs = Math.min(maxPredictionMs, at - b.time);
  const distanceLimit = speed * forecastMs / 1000;
  const scale = Math.min(forecastMs / interval, distanceLimit / Math.hypot(dx, dy));
  return { position: inside(b.x + dx * scale, b.y + dy * scale), forecastMs };
}

export function correctionOffset(correction, now) {
  const factor = correction ? clamp(1 - (now - correction.start) / correctionMs, 0, 1) : 0;
  return { x: (correction?.x ?? 0) * factor, y: (correction?.y ?? 0) * factor };
}

export function nextCorrection(previous, before, corrected, now) {
  const dx = before.x - corrected.x;
  const dy = before.y - corrected.y;
  if (Math.hypot(dx, dy) < .001) return previous;
  const old = correctionOffset(previous, now);
  const x = old.x + dx;
  const y = old.y + dy;
  if (Math.hypot(dx, dy) > maxCorrection || Math.hypot(x, y) > maxCorrection) return null;
  return { x, y, start: now };
}

export function displayPosition(position, correction, now) {
  const offset = correctionOffset(correction, now);
  return inside(position.x + offset.x, position.y + offset.y);
}
