import { TAU, random } from '../../shared/math.js';
import { path, oval, dot, grad, glow } from './actors/paint.js';
import { make } from './optics.js';

function arc(c, x, y, width, height, fill) {
  const a = width * 0.5;
  return path(c, `M${x - a} ${y}v${-height + a}a${a} ${a} 0 0 1 ${width} 0 v${height - a}Z`, fill);
}
function building(c, r, x, y, w, h, top, lights = false) {
  const l = x - w * 0.5;
  const t = y - h;
  const light = lights ? '#ffc483' : '#23899988';
  const wall = grad(c, l, t, l + w, t, '#103a5b', '#0a4362', '#123c60', '#0c294d');
  c.fillStyle = wall;
  c.fillRect(l, t, w, h);
  if (top === 1) {
    path(
      c,
      `M${l - 3} ${t + 1} Q${l - 3} ${t - w * 0.6} ${x} ${t - w * 0.86} Q${l + w + 3} ${t - w * 0.55} ${l + w + 3} ${t + 1}Z`,
      grad(c, l, t, l + w, t - w * 0.5, '#102b50', '#174967', '#106885'),
    );
    path(c, `M${x - 4} ${t - w * 0.82}l4 ${-w * 0.67} 4 ${w * 0.67}Z`, '#103452');
  } else if (top === 2) {
    path(c, `M${l - 6} ${t + 2} L${x} ${t - w * 1.35}L${l + w + 6} ${t + 2}Z`, '#0e395c');
  } else if (top === 3) {
    c.fillStyle = '#0a3556';
    c.fillRect(l - 6, t - 5, w + 12, 14);
    for (let dx = 0; dx < w; dx += 9) c.fillRect(l + dx, t - 9, 3, 7);
  }
  for (let i = 0; i < 3; i++) {
    const k = t + i * 5;
    c.fillStyle = i === 1 ? '#3995a2' : '#143857';
    c.fillRect(l - 3, k, w + 6, 3);
  }
  const n = Math.max(1, Math.floor(w / 18));
  for (let row = 0; row < Math.min(5, h / 37); row++)
    for (let j = 0; j < n; j++) {
      const xx = l + ((j + 0.5) * w) / n,
        base = t + 37 + row * 36;
      const lit = r() < 0.17;
      arc(c, xx, base, Math.min((w / n) * 0.57, 10), r(15, 21), lit ? light : '#062443cc');
      if (lit && lights) glow(c, xx, base - 9, 16, '#ffb644', 0.45);
    }
  c.fillStyle = '#29728c77';
  c.fillRect(l, t + 5, 4, h - 4);
}
function bridge(c, r, x, y, length, count) {
  const w = length / count;
  c.fillStyle = '#163a58';
  c.fillRect(x, y, length, 14);
  c.fillRect(x - 4, y - 15, length + 8, 5);
  for (let i = 0; i < count * 6; i++) c.fillRect(x + (i * w) / 6, y - 15, 2, 20);
  for (let i = 0; i < count; i++) {
    const b = x + i * w;
    path(
      c,
      `M${b} ${y}h${w} v${w}h-4V${y + 73}Q${b + w - 8} ${y + 17} ${b + w * 0.5} ${y + 17}Q${b + 6} ${y + 17} ${b + 4} ${y + 80}V${y + w}h-4Z`,
      '#153955',
    );
    c.fillStyle = '#0e3956';
    c.fillRect(b - 6, y + 3, 12, 512);
    for (let j = 0; j < 7; j++) {
      const xx = r(b - 12, b + 14),
        h = r(6, 87);
      path(c, `M${xx} ${y}q-10 ${h * 0.52} -5 ${h}`, null, '#0b394f', r(0.7, 3.8));
    }
  }
}
function city(c, w, h) {
  const r = random(530);
  for (let pass = 0; pass < 2; pass++) {
    c.globalAlpha = pass ? 0.87 : 0.42;
    for (let i = 0; i < 40; i++) {
      const x = r(24, w - 24),
        dw = r(15, 54);
      const max = 160 + Math.cos(x * 0.015) * 62 + 248 * Math.exp(-((x - w * 0.44) ** 2) / 22000);
      building(c, r, x, h, dw, 86 + max * r(0.35, 1), Math.floor(r(0, 4)), pass === 1);
    }
  }
  c.globalAlpha = 1;
  bridge(c, r, 4, h * 0.58, w - 6, 9);
  building(c, r, 292, h, 81, 304, 1, true);
  building(c, r, 803, h, 103, 335, 1, true);
  building(c, r, 914, h, 46, 242, 2);
  for (let i = 0; i < 105; i++) {
    const x = r(0, w),
      k = r(60, 162);
    path(
      c,
      `M${x} ${h} Q${x + 24} ${h - k * 0.45} ${x + 5} ${h - k} Q${x + 41} ${h - k * 0.46} ${x + 23} ${h}Z`,
      '#0c2949',
    );
  }
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = grad(c, 0, h * 0.65, 0, h, '#fff', '#ffffff00');
  c.fillRect(0, 0, w, h);
  c.fillStyle = grad(c, 0, 0, w, 0, '#ffffff00', [0.15, '#fff'], [0.89, '#fff'], '#ffffff00');
  c.fillRect(0, 0, w, h);
}

function ring(c, w, h) {
  const r = random(8923);
  c.save();
  c.translate(w * 0.5, h * 0.45);
  const dark = '#092746',
    lit = '#37bdb3';
  dot(c, 0, 0, 203, null, dark, 39);
  dot(c, 0, 0, 227, null, dark, 4.2);
  for (let j = 0; j < 2; j++) dot(c, 0, 0, 187 + j * 32, null, '#3b96a276', 3);
  for (let i = 0; i < 36; i++) {
    c.rotate(TAU / 36);
    path(c, 'M-17 -220 H17 L14 -188 H-14Z', i % 3 === 0 ? '#266988' : '#1c5571', dark, 2);
    if (i % 3 === 0) path(c, 'M0 -240 L12 -206 L0 -179 L-12 -206Z', dark, lit, 2);
    else dot(c, 0, -203, 4, lit);
    if (i % 9 === 0) path(c, 'M0 -273 L23 -222 L14 -203 L0 -179 L-14 -203 L-23 -222Z', dark, lit, 2);
  }
  c.restore();
  const x = w * 0.5;
  for (const d of [-1, 1]) {
    const cx = x + d * 192,
      y = h * 0.45 + 83;
    c.fillStyle = '#0c3451';
    c.fillRect(cx - 28, y, 56, 428);
    for (let i = -1; i <= 1; i++) {
      c.fillStyle = '#225673';
      c.fillRect(cx + i * 17 - 4, y + 12, 7, 450);
    }
    for (const j of [0, 1, 7]) {
      c.fillStyle = '#0f3555';
      c.fillRect(cx - 37, y + j * 17, 74, 14);
      c.fillStyle = '#287782';
      c.fillRect(cx - 37, y + j * 17, 74, 4);
    }
    for (let i = 0; i < 13; i++) {
      const xx = cx + r(-47, 47),
        hh = r(37, 148);
      path(c, `M${xx} ${y + 8} q7 ${hh * 0.38} 0 ${hh}`, null, '#0c3851', r(1, 5));
    }
  }
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = grad(c, 0, h * 0.78, 0, h, '#fff', '#ffffff00');
  c.fillRect(0, 0, w, h);
}
function crag(c, r, w, h) {
  const bank = [];
  for (let i = -1; i < 28; i++) {
    const x = (w / 27) * i;
    const y = 122 + Math.sin(i * 0.41) * 55 + Math.cos(i * 0.83) * 33 + r(-31, 41);
    bank.push([x, y]);
    const dw = r(48, 137);
    path(
      c,
      `M${x} ${y} l${dw * 0.45} -13 ${dw * 0.5} 9 -3 ${r(87, 173)} 23 10 v${h} h${-dw - 42}Z`,
      grad(c, x, y, x + dw, y + h * 0.56, '#103451', '#0a2343', '#04142b'),
    );
    path(c, `M${x} ${y} l${dw * 0.43} -14 -11 85 -7 8 4 39 -18 50 Z`, '#4797a038');
    for (let j = 0; j < 8; j++) {
      const xx = x + r(-16, 23),
        len = r(23, 110);
      path(c, `M${xx} ${y + 16} q12 ${-len * 0.4} 0 ${-len} q26 ${len * 0.56} 9 ${len}Z`, '#0b2a47');
    }
  }
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = grad(c, 0, 0, w, 0, '#ffffff00', [0.13, '#fff'], [0.85, '#fff'], '#ffffff00');
  c.fillRect(0, 0, w, h);
  c.fillStyle = grad(c, 0, 0, 0, h, '#ffffff00', [0.13, '#fff'], [0.6, '#fff'], '#ffffff00');
  c.fillRect(0, 0, w, h);
}
function shoal(c, w, h) {
  const r = random(91321);
  for (let i = 0; i < 73; i++) {
    const x = r(29, w - 29);
    const u = x / w,
      l = (0.5 + r()) * (1 - Math.abs(0.54 - u) * 1.12);
    const y =
      h * 0.42 + Math.sin(u * 6.28 + 0.5) * 0.8 * h * 0.24 + r(-1, 1) * 0.52 * h * Math.sin(u * Math.PI) ** 2;
    c.save();
    c.translate(x, y);
    c.rotate(Math.cos(u * 6.28) * 0.29 + r(-0.16, 0.16));
    c.scale(l, l);
    path(c, 'M-11 0 Q-8 -5 1 -4 L6 -8 L5 -4 Q10 -3 13 0 L20 -6 Q17 1 19 6 L13 1 Q2 9 -11 0Z', '#132b46');
    path(c, 'M-10 -.5 Q-1 -6 11 -1 Q-2 -2 -10 -.5Z', '#6abeb5');
    c.restore();
  }
}
function fish(c) {
  path(
    c,
    'M5 33Q26 9 43 23Q59 3 65 7Q56 19 61 24L79 33L99 13Q88 34 99 53L79 35Q56 45 53 60L46 45Q17 49 5 33Z',
    grad(c, 33, 12, 41, 53, '#1f5b87', '#2c9ca2', '#ffe29c', '#fd8357'),
  );
  path(c, 'M21 21Q37 34 29 44L40 44Q46 34 34 19ZM46 19Q55 30 49 41L59 39Q63 30 56 19Z', '#0a3b61');
  dot(c, 18, 31, 3, '#083153');
  dot(c, 17, 30, 1, '#fffbcd');
}
export function buildCity(add) {
  const plate = make(add);
  plate('city', 1184, 700, city);
  plate('arch', 604, 712, ring);
  plate('bank', 1024, 474, (c, w, h) => crag(c, random(5568), w, h));
  plate('shoal', 704, 280, shoal);
  plate('fish', 108, 68, fish);
}
