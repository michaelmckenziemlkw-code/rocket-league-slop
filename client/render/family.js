import { clamp, crossesRock, mix } from '../../shared/math.js';
import { drawCalf } from '../art/calf.js';

// A slow double halo at rest. The second ring flares if its guide loses it.
// Keep the guide trail distinct from the threads used for collecting light.
export function escort(r, s, t, still) {
  const a = s.calf;
  const asleep = a.mode === 0,
    home = a.mode === 2;
  const age = home ? a.age : 0;
  const time = still ? 0 : t;
  const rising = still ? 0 : age;
  const alpha = clamp((3.1 - age) / 0.77, 0, 1);
  const x = a.x + a.dir * 49 * Math.sin(rising * 1.72);
  const y = a.y + (asleep ? 6 : 3) * Math.sin(time * 1.6) - rising * 41 - 27 * Math.sin(rising * 1.83);
  const tilt = still
    ? 0
    : home
      ? -0.43 + 0.35 * Math.sin(age * 1.8)
      : Math.atan2(a.vy, Math.max(145, Math.abs(a.vx))) * 0.57;
  const hue = 0xffac98;
  const who = a.guide && s.players.find((q) => q.id === a.guide && q.online && !q.down);
  if (!home && who && !crossesRock(a, who, s.map.rocks, 2)) {
    const d = Math.hypot(who.x - x, who.y - y);
    for (let i = 0; i < d / 19; i++) {
      const k = ((i + ((time * 2.7) % 1)) * 19) / d;
      if (k * d < 65 || (1 - k) * d < 55) continue;
      const dot = 5 + 1.6 * Math.cos(time * 2.7 + i);
      const u = mix(x, who.x, k),
        v = mix(y, who.y, k) + Math.sin(k * 8 - time * 3) * 6;
      r.draw('dot', u, v, dot, dot, 0, 0.91, 0xffddbe, true);
      r.draw('light', u, v, 5 * dot, 5 * dot, 0, 0.35, hue, true);
    }
  } else if (!home && !who) {
    for (let i = 0; i < 2; i++) {
      const phase = (time * (asleep ? 0.3 : 0.58) + i * 0.5 + 0.32) % 1;
      const size = 186 + phase * 117;
      r.draw('ring', x, y, size, size, 0, (1 - phase) * (asleep ? 0.33 : 0.63), hue, true);
    }
    for (let i = 0; i < 6; i++) {
      const p = (time * (0.21 + 0.04 * (i % 3)) + i * 0.151) % 1;
      const sz = (5 + 3 * (i % 3)) * (1 - p * 0.43);
      r.draw(
        'bubble',
        x + (36 + 14 * Math.cos(i * 2.4 + p * 5)) * a.dir,
        y - 22 - p * 85,
        sz,
        sz,
        0,
        0.89 * (1 - p * p),
        0xffead8,
        true,
      );
    }
  }
  r.draw('light', x, y, 396, 310, 0, 0.64 * alpha, hue, true);
  r.draw('light', x, y + 21, 222, 141, 0, 0.73 * alpha, 0x63acff, true);
  drawCalf(r, x, y, 191, time, {
    facing: a.dir,
    tilt,
    mood: asleep ? 'sleep' : home ? 'happy' : 'swim',
    alpha,
    reduced: still,
  });
  if (home || asleep) {
    const count = home ? 19 : 8;
    for (let i = 0; i < count; i++) {
      const theta = i * 4.12 + time * 0.36;
      const size = (home ? 9 : 6) * (1 + 0.66 * Math.sin(time * 3.1 + i * 3.3));
      const d = (i % 3) * 15 + 71 + rising * 6;
      r.draw(
        'spark',
        x + Math.cos(theta) * d,
        y + Math.sin(theta) * d * 0.71,
        size,
        size * 1.5,
        0.1,
        0.76 * alpha,
        0xffe6a1,
        true,
      );
    }
  }
}
