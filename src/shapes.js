import * as T from 'three';
export const PI = Math.PI;
export function random(seed = 7) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function texture(w, h, paint) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  paint(el.getContext('2d'), w, h);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function label(text, color = '#f7f6ec', bg = '#141c26', w = 1024, h = 128) {
  return texture(w, h, (c, w, h) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'italic 1000 ' + h * 0.75 + 'px sans-serif';
    c.fillText(text, w / 2, h * 0.54, w * 0.91);
  });
}
const colors = new Map();
function rgb(color) {
  if (!colors.has(color)) colors.set(color, new T.Color(color));
  return colors.get(color);
}
// Static scenery shares flat-shaded, vertex-coloured geometry per track chunk.
export class Batch {
  xyz = [];
  tint = [];
  uv = [];
  point(a, color, u, v) {
    this.xyz.push(...a);
    const c = rgb(color);
    this.tint.push(c.r, c.g, c.b);
    this.uv.push(u, v);
  }
  quad(a, b, c, d, color, u = 0, v = 0, w = 1, h = 1) {
    this.point(a, color, u, v);
    this.point(b, color, w, v);
    this.point(c, color, w, h);
    this.point(c, color, w, h);
    this.point(d, color, u, h);
    this.point(a, color, u, v);
  }
  box(x, y, z, w, h, d, color, angle = 0) {
    const a = Math.cos(angle),
      b = Math.sin(angle);
    const pt = (i, j, k) => [
      x + (i * w * a) / 2 - (k * d * b) / 2,
      y + (j * h) / 2,
      z + (i * w * b) / 2 + (k * d * a) / 2,
    ];
    const l = pt(-1, -1, 1),
      r = pt(1, -1, 1),
      t = pt(1, 1, 1),
      u = pt(-1, 1, 1),
      L = pt(-1, -1, -1),
      R = pt(1, -1, -1),
      U = pt(-1, 1, -1),
      V = pt(1, 1, -1);
    this.quad(l, r, t, u, color);
    this.quad(R, L, U, V, color);
    this.quad(u, t, V, U, color);
    this.quad(r, R, V, t, color);
    this.quad(L, l, u, U, color);
    this.quad(L, R, r, l, color);
  }
  cone(x, y, z, r, h, color, n = 6, top = 0) {
    const p = (i, t) => [
      x + Math.cos((i * 2 * PI) / n) * (t ? top : r),
      y + t * h,
      z + Math.sin((i * 2 * PI) / n) * (t ? top : r),
    ];
    for (let i = 0; i < n; i++) this.quad(p(i + 1, 0), p(i, 0), p(i, 1), p(i + 1, 1), color);
  }
  mesh(parent, map, unlit = false) {
    const geo = new T.BufferGeometry();
    for (const [name, arr, size] of [
      ['position', this.xyz, 3],
      ['color', this.tint, 3],
      ['uv', this.uv, 2],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(arr, size));
    geo.computeVertexNormals();
    const Mat = unlit ? T.MeshBasicMaterial : T.MeshLambertMaterial;
    const m = new T.Mesh(geo, new Mat({ vertexColors: true, side: T.DoubleSide, map: map ?? null }));
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
}
export function mesh(parent, g, color, x, y, z, shine = 0) {
  const mat = color.isMaterial
    ? color
    : new T.MeshStandardMaterial({
        color,
        roughness: 0.65 - shine * 0.4,
        metalness: shine * 0.45,
        flatShading: true,
      });
  const m = new T.Mesh(g, mat);
  m.position.set(x, y, z);
  parent.add(m);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function box(parent, color, x, y, z, w, h, d, shine) {
  return mesh(parent, new T.BoxGeometry(w, h, d), color, x, y, z, shine);
}
export function dispose(group) {
  const retired = new Set();
  group.traverse((o) => {
    for (const item of [
      o.geometry,
      o.material,
      o.material?.map,
      o.material?.normalMap,
      o.material?.roughnessMap,
    ])
      if (item && !retired.has(item)) {
        item.dispose();
        retired.add(item);
      }
  });
  group.removeFromParent();
}
