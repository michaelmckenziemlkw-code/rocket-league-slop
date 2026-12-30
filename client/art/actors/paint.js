// The drawing coordinates in the plates are also the animation rig. Each part is
// cut out once, then posed as a quad around a joint, even in the CPU fallback.
export const TAU = Math.PI * 2;
export const ink = '#091929';
export const cream = '#fff6cc';

export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function mix(a, b, t) {
  let color = '#';
  for (const i of [1, 3, 5]) {
    const x = parseInt(a.slice(i, i + 2), 16);
    const y = parseInt(b.slice(i, i + 2), 16);
    color += Math.round(x + t * (y - x))
      .toString(16)
      .padStart(2, '0');
  }
  return color;
}

function stops(g, colors) {
  colors.forEach((v, i) => {
    if (typeof v === 'string') g.addColorStop(i / (colors.length - 1), v);
    else g.addColorStop(v[0], v[1]);
  });
  return g;
}

export function grad(c, x1, y1, x2, y2, ...colors) {
  return stops(c.createLinearGradient(x1, y1, x2, y2), colors);
}

export function halo(c, x, y, radius, ...colors) {
  return stops(c.createRadialGradient(x, y, 0, x, y, radius), colors);
}

export function path(c, d, fill, line, weight = 1) {
  const shape = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) {
    c.fillStyle = fill;
    c.fill(shape);
  }
  if (line && weight > 0) {
    c.strokeStyle = line;
    c.lineWidth = weight;
    c.stroke(shape);
  }
  return shape;
}

export function oval(c, x, y, rx, ry, fill, line, weight, angle = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, angle, 0, TAU);
  return path(c, p, fill, line, weight);
}

export function dot(c, x, y, r, ...args) {
  return oval(c, x, y, r, r, ...args);
}

export function clip(c, p, paint) {
  c.save();
  c.clip(typeof p === 'string' ? new Path2D(p) : p);
  paint();
  c.restore();
}

export function glow(c, x, y, r, color, strength = 1) {
  const alpha = c.globalAlpha;
  c.globalAlpha *= strength;
  dot(c, x, y, r, halo(c, x, y, r, color, [0.35, color + '64'], color + '00'));
  c.globalAlpha = alpha;
}

export function glint(c, x, y, r, color = '#fffffa') {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  path(c, 'M0 -1Q.06 -.1 .78 0Q.06 .09 0 1Q-.06 .09 -.78 0Q-.06 -.1 0 -1', color);
  c.restore();
}

function paper() {
  const rng = random(54);
  const s = document.createElement('canvas');
  s.width = s.height = 192;
  const g = s.getContext('2d');
  const data = g.createImageData(192, 192);
  for (let i = 0; i < data.data.length; i += 4) {
    const value = rng();
    data.data[i] = value > 0.48 ? 255 : 12;
    data.data[i + 1] = value > 0.48 ? 233 : 30;
    data.data[i + 2] = value > 0.48 ? 196 : 53;
    data.data[i + 3] = value > 0.48 ? (value - 0.48) * 55 : (0.48 - value) * 50;
  }
  g.putImageData(data, 0, 0);
  return s;
}

export const plates = Object.create(null);

export function createPlates(add) {
  const grain = paper();
  return (key, dx, dy, w, h, painter, scale = 1, texture = 0.7) => {
    const sheet = document.createElement('canvas');
    sheet.width = Math.ceil(w * scale);
    sheet.height = Math.ceil(h * scale);
    const c = sheet.getContext('2d');
    c.scale(sheet.width / w, sheet.height / h);
    c.translate(-dx, -dy);
    c.lineCap = c.lineJoin = 'round';
    painter(c);
    if (texture > 0) {
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = texture;
      c.fillStyle = c.createPattern(grain, 'repeat');
      c.fillRect(dx, dy, w, h);
    }
    const id = 'actors/' + key;
    plates[key] = { id, x: dx + w / 2, y: dy + h / 2, w, h };
    add(id, sheet);
  };
}

// A negative width mirrors a plate before rotation. Angles here are relative
// to the animal's nose (positive always tilts down, including when facing left).
export function rig(draw, x, y, unit, cx, cy, sign = 1, tilt = 0) {
  const cos = Math.cos(tilt) * unit;
  const sin = Math.sin(tilt) * unit;
  return (key, px = 0, py = 0, angle = 0, sx = 1, sy = 1, alpha = 1, dx = 0, dy = 0) => {
    const p = plates[key];
    const a = Math.cos(angle),
      b = Math.sin(angle);
    const u = (p.x - px) * sx,
      v = (p.y - py) * sy;
    const rx = px - cx + a * u - b * v + dx;
    const ry = py - cy + a * v + b * u + dy;
    draw(
      p.id,
      x + sign * (rx * cos - ry * sin),
      y + rx * sin + ry * cos,
      sign * p.w * unit * sx,
      p.h * unit * sy,
      sign * (tilt + angle),
      alpha,
    );
  };
}
