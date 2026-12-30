import { buildActors, drawSub } from '../client/art/actors/index.js';
import { plates } from '../client/art/actors/paint.js';
import { buildCalf } from '../client/art/calf.js';
import { buildWhale } from '../client/art/whale.js';
import { buildGarden } from '../client/art/garden.js';
import { buildCity } from '../client/art/city.js';
import { buildRelics } from '../client/art/relics.js';
import { buildFirmament } from '../client/art/firmament.js';
import { buildWarden } from '../client/art/warden.js';
import { buildLandmarks } from '../client/art/landmarks.js';
import { buildOptics } from '../client/art/optics.js';

function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function pack(art, ratio) {
  const limit = Math.round(2048 * ratio);
  const pages = [],
    gap = 6;
  for (const mat of art.values()) {
    const s = mat.source,
      k = Math.min(ratio, (limit - gap * 2) / Math.max(s.width, s.height));
    mat.w = Math.ceil(s.width * k);
    mat.h = Math.ceil(s.height * k);
  }
  for (const m of [...art.values()].sort((a, b) => b.h - a.h)) {
    let done = false;
    for (let j = 0; !done; j++) {
      const p = pages[j] ?? (pages[j] = { rows: [], bottom: 0, right: 0 });
      const w = m.w + gap * 2,
        h = m.h + gap * 2;
      let row = p.rows.find((r) => h <= r.height && r.right + w <= limit);
      if (!row) {
        if (p.bottom + h > limit) continue;
        row = { height: h, right: 0, top: p.bottom };
        p.bottom += h;
        p.rows.push(row);
      }
      m.page = j;
      m.left = row.right + gap;
      m.top = row.top + gap;
      row.right += w;
      p.right = Math.max(p.right, row.right);
      done = true;
    }
  }
  const list = [];
  for (const [page, p] of pages.entries()) {
    const c = sheet(p.right, p.bottom),
      ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    for (const m of art.values())
      if (m.page === page) {
        ctx.drawImage(m.source, m.left, m.top, m.w, m.h);
        m.u = m.left / c.width;
        m.v = m.top / c.height;
        m.s = m.w / c.width;
        m.t = m.h / c.height;
      }

    list.push(c);
  }
  return list;
}
const encode = (canvas, q = 0.87) => canvas.toDataURL('image/webp', q).split(',')[1];
const art = new Map();
const add = (name, source) => art.set(name, { name, source });
for (const build of [
  buildActors,
  buildWhale,
  buildGarden,
  buildCity,
  buildOptics,
  buildLandmarks,
  buildWarden,
  buildFirmament,
  buildRelics,
  buildCalf,
])
  build(add);
window.thumb = (n) => {
  const canvas = sheet(300, 300),
    ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art.get('landmark' + n).source, 0, 0, 300, 300);
  return encode(canvas, 0.84);
};
window.makePages = (ratio) => {
  const list = pack(art, ratio);
  window.pages = list;
  const metadata = Array.from(art.values(), ({ source, ...data }) => data);
  return { sheets: list.length, plates, metadata };
};
window.encodePage = (idx) => encode(window.pages[idx]);
window.avatar = (paint) => {
  const canvas = sheet(242, 179),
    ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  drawSub(
    (id, x, y, w, h, ang = 0, alpha = 1) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.scale(w < 0 ? -1 : 1, 1);
      ctx.globalAlpha = alpha;
      ctx.drawImage(art.get(id).source, -Math.abs(w) / 2, -h / 2, Math.abs(w), h);
      ctx.restore();
    },
    128,
    100,
    226,
    0.76,
    { paint, tilt: -0.045 },
  );
  return encode(canvas);
};
