import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, mesh, box, label, texture } from './shapes.js';
const black = 0x141823,
  rubber = 0x111217,
  alloy = 0x8e99a7,
  white = 0xf5f2e9;
const glass = 0x193043;
// Sweep rounded cross sections down longitudinal splines. Shoulder radius
// and roof taper are independent, so glass, sidepods and chassis share seams.
function shell(body, paint, sections, base) {
  const curves = [];
  const n = 28,
    steps = sections.length * 6;
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * PI) / n;
    curves.push(
      new T.CatmullRomCurve3(
        sections.map(([z, w, h, inset = 0.82]) => {
          const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45;
          const t = 0.5 + 0.5 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.53;
          return new T.Vector3(x * w * (1 - (1 - inset) * t ** 3), base + (h - base) * t, z);
        }),
      ),
    );
  }
  const xyz = [],
    index = [];
  for (let j = 0; j <= steps; j++)
    for (let i = 0; i < n; i++) {
      xyz.push(...curves[i].getPoint(j / steps).toArray());
      if (j === steps) continue;
      const a = j * n + i,
        b = j * n + ((i + 1) % n);
      index.push(a, b, b + n, a, b + n, a + n);
    }
  for (let i = 2; i < n; i++) {
    const e = steps * n;
    index.push(0, i, i - 1, e, e + i - 1, e + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const window = paint === glass;
  const mat = new T.MeshPhysicalMaterial({
    color: paint,
    metalness: window ? 0.68 : 0.41,
    roughness: window ? 0.08 : 0.237,
    clearcoat: 1,
    clearcoatRoughness: 0.152,
  });
  mesh(body, g, mat, 0, 0, 0);
}
function printed(body, text, x, y, z, w, h, bg, ink = '#fff') {
  const mat = new T.MeshBasicMaterial({ map: label(text, ink, bg, 512, 96), side: T.DoubleSide });
  const m = mesh(body, new T.PlaneGeometry(w, h), mat, x, y, z);
  m.castShadow = false;
  return m;
}
function wheel(w, r, width, accent) {
  const spin = new T.Group();
  w.add(spin);
  function disc(color, radius, thick, offset, shine = 0) {
    const obj = mesh(spin, new T.CylinderGeometry(radius, radius, thick, 32), color, offset, 0, 0, shine);
    obj.rotation.z = PI / 2;
    return obj;
  }
  const profile = [
    [-0.5, 0.57],
    [-0.508, 0.82],
    [-0.482, 0.956],
    [-0.438, 0.993],
    [-0.387, 1],
    [0.387, 1],
    [0.438, 0.993],
    [0.482, 0.956],
    [0.508, 0.82],
    [0.5, 0.57],
  ];
  const tire = mesh(
    spin,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(y * r, x * width)),
      64,
    ),
    new T.MeshStandardMaterial({ color: 0x17181c, roughness: 0.65, side: T.DoubleSide }),
    0,
    0,
    0,
  );
  tire.rotation.z = PI / 2;
  for (let k = 0; k < 3; k++) {
    const line = mesh(
      spin,
      new T.TorusGeometry(r * 0.997, 0.002, 5, 52),
      rubber,
      (k - 1) * width * 0.25,
      0,
      0,
    );
    line.rotation.y = PI / 2;
  }
  disc(black, r * 0.66, width + 0.014, 0, 0.8);
  disc(alloy, r * 0.47, width + 0.022, 0, 0.9);
  disc(0x303542, r * 0.36, width + 0.028, 0);
  disc(accent, r * 0.145, width + 0.056, 0, 0.8);
  for (let i = 0; i < 6; i++)
    box(spin, 0x29303a, 0, 0, 0, width + 0.042, 0.032, r * 1.25, 0.7).rotation.x = (i * PI) / 6;
  for (const s of [-1, 1]) {
    const line = mesh(
      spin,
      new T.TorusGeometry(r * 0.83, 0.008, 5, 36),
      accent,
      s * (width * 0.5 + 0.002),
      0,
      0,
    );
    line.rotation.y = PI / 2;
  }
  batchRigid(spin);
  return spin;
}
// Merge rigid details in local space. The four spinning wheels, steerable
// front pivots, brake lights, glass and display remain separate.
function batchRigid(parent) {
  const groups = new Map();
  for (const m of parent.children) {
    if (
      !m.isMesh ||
      m.material.type !== 'MeshStandardMaterial' ||
      m.material.map ||
      m.userData.window ||
      m.material.side !== T.FrontSide
    )
      continue;
    const key = Math.round(m.material.roughness * 5);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  for (const items of groups.values()) {
    if (items.length < 2) continue;
    const geometries = items.map((m) => {
      m.updateMatrix();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let j = 0; j < colors.length; j += 3) m.material.color.toArray(colors, j);
      g.setAttribute('color', new T.BufferAttribute(colors, 3));
      m.removeFromParent();
      return g;
    });
    const mat = items[0].material.clone();
    mat.color.set(0xffffff);
    mat.vertexColors = true;
    mesh(parent, mergeGeometries(geometries), mat, 0, 0, 0);
  }
}

export function model(spec, paint = spec.paint, ghost = false) {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  const formula = spec.body === 'formula',
    hatch = spec.body === 'hatch',
    buggy = spec.body === 'buggy';
  const accent = formula ? 0xffdc38 : 0xf9f4dc;
  const W = spec.width / 2,
    L = spec.length / 2,
    H = spec.height,
    r = spec.tire;
  const rear = spec.wheelbase * spec.loadFront,
    front = rear - spec.wheelbase;
  const parts = (...args) => box(body, ...args);
  const lamp = new T.MeshBasicMaterial({ color: 0xe72718 });
  const led = new T.MeshBasicMaterial({ color: 0xfff8d3 });
  const base = parts(black, 0, 0.155, 0, W * (formula ? 1.38 : 1.9), 0.087, 2 * L * (formula ? 0.57 : 0.95));
  if (formula) {
    shell(
      body,
      paint,
      [
        [-L, 0.115, 0.32],
        [front, 0.215, 0.5],
        [-0.42, 0.34, 0.61],
        [0.57, 0.4, 0.69],
        [rear, 0.23, 0.49],
        [L * 0.82, 0.2, 0.39],
      ],
      0.18,
    );
    shell(
      body,
      black,
      [
        [0.25, 0.22, 0.85],
        [0.7, 0.24, H],
        [1.3, 0.14, 0.71],
        [rear + 0.22, 0.16, 0.51],
      ],
      0.36,
    );
    parts(accent, 0, H, 0.79, 0.317, 0.035, 0.291);
    const number = printed(body, '07', 0, 0.448, -1.978, 0.181, 0.227, '#121522', '#ffda30');
    number.rotation.x = -1.411;
    for (let k = 0; k < 3; k++) {
      parts(black, 0, 0.227 + 0.054 * k, -L + 0.056 + k * 0.085, W * 1.86, 0.017, 0.097).rotation.x = 0.18;
      for (const s of [-1, 1]) {
        parts(black, 0.6 * s, 0.267 + k * 0.045, -L + 0.23 + k * 0.039, 0.57, 0.018, 0.074).rotation.x = 0.24;
        parts(accent, 0.91 * s, 0.339, -L + 0.127, 0.01, 0.018, 0.38);
      }
    }
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        parts(black, s * 0.574, 0.562 - k * 0.009, 0.285 + k * 0.071, 0.155, 0.019, 0.036).rotation.z =
          -s * 0.16;
      }
      const sponsor = printed(body, 'A P E X', s * 0.808, 0.398, 0.333, 0.53, 0.138, '#10151f');
      sponsor.rotation.y = (s * PI) / 2;
      const bar = parts(black, s * 0.193, 0.786, 0.21, 0.03, 0.18, 0.051);
      bar.rotation.x = -0.44;
    }
    parts(black, 0, 0.22, -L + 0.13, W * 1.93, 0.085, 0.38);
    parts(paint, 0, 0.945, L - 0.28, W * 1.12, 0.1, 0.35);
    parts(black, 0, 0.81, L - 0.21, W * 1.09, 0.18, 0.26);
    parts(accent, 0, 0.951, L - 0.098, W * 1.115, 0.018, 0.036);
    printed(body, 'A P E X   /   0 7', 0, 0.86, L - 0.076, W * 1.09, 0.16, '#111720');
    parts(black, 0, 0.205, L - 0.61, W * 1.28, 0.116, 1.13).rotation.x = -0.114;
    for (let k = -4; k <= 4; k++)
      parts(black, k * 0.15, 0.195, L - 0.32, 0.024, 0.214, 0.51).rotation.x = -0.15;
    for (let k = 0; k < 4; k++) parts(lamp, 0, 0.32 + 0.04 * k, L - 0.051, 0.115, 0.029, 0.057);
    const exhaust = mesh(
      body,
      new T.CylinderGeometry(0.076, 0.076, 0.31, 12),
      alloy,
      0,
      0.561,
      L - 0.27,
      0.8,
    );
    exhaust.rotation.x = PI / 2;
    parts(black, 0, 0.56, L - 0.11, 0.113, 0.113, 0.055);
    parts(black, 0, 0.633, L - 0.16, 1.04, 0.037, 0.13);
    parts(black, 0, 1.019, L - 0.15, 1.21, 0.02, 0.082);
    for (const s of [-1, 1]) {
      parts(black, s * 0.43, 0.46, rear + 0.19, 0.84, 0.025, 0.054).rotation.z = s * 0.23;
      parts(black, s * 0.39, 0.29, rear + 0.25, 0.79, 0.026, 0.067).rotation.z = -s * 0.18;
      parts(accent, s * 0.33, 0.603, 0.41, 0.035, 0.025, 0.94).rotation.x = 0.086;
      parts(black, s * 0.36, 0.382, L - 0.42, 0.45, 0.045, 0.36);
    }
    for (const s of [-1, 1]) {
      const pod = new T.Group();
      body.add(pod);
      pod.position.x = s * W * 0.48;
      shell(
        pod,
        paint,
        [
          [-0.55, 0.18, 0.43],
          [-0.22, 0.31, 0.59],
          [0.59, 0.335, 0.54],
          [rear - 0.35, 0.15, 0.31],
        ],
        0.18,
      );
      parts(black, s * W * 0.51, 0.43, -0.54, 0.34, 0.2, 0.08);
      parts(accent, s * W * 0.75, 0.31, 0.05, 0.04, 0.063, 1);
      parts(black, s * 0.114, 0.58, L - 0.26, 0.045, 0.58, 0.21);
      parts(paint, s * W * 0.57, 0.83, L - 0.22, 0.045, 0.37, 0.45);
      parts(accent, s * W * 0.57, 1.02, L - 0.22, 0.052, 0.025, 0.46);
      parts(black, s * W * 0.91, 0.276, -L + 0.13, 0.045, 0.23, 0.43);
      for (const z of [rear, front])
        for (const side of [-1, 1]) {
          parts(black, 0.5 * s, r, z + side * 0.15, 0.78, 0.044, 0.058).rotation.y = s * side * 0.48;
        }
      parts(black, s * 0.37, 0.61, -0.39, 0.24, 0.036, 0.035);
      parts(paint, s * 0.49, 0.66, -0.4, 0.15, 0.09, 0.11);
    }
    const halo = mesh(body, new T.TorusGeometry(0.298, 0.028, 8, 26), black, 0, 0.8, -0.028);
    halo.rotation.x = PI / 2;
    halo.scale.y = 1.46;
    halo.position.y = 0.856;
    parts(black, 0, 0.71, -0.46, 0.036, 0.21, 0.045).userData.window = true;
    mesh(body, new T.SphereGeometry(0.167, 32, 20), accent, 0, 0.777, 0.11).userData.window = true;
    parts(glass, 0, 0.8, -0.012, 0.29, 0.066, 0.085).userData.window = true;
  } else {
    const back = hatch ? L * 0.82 : L * 0.54;
    shell(
      body,
      paint,
      [
        [-L, W * 0.77, 0.46],
        [-L * 0.91, W * 0.96, 0.61],
        [front, W, 0.72],
        [-0.86, W * 0.98, 0.75],
        [0.56, W, 0.77],
        [L * 0.8, W, 0.81],
        [L, W * 0.92, 0.66],
      ],
      0.22,
    );
    shell(
      body,
      glass,
      [
        [-1.05, 0.84 * W, 0.72],
        [-0.39, 0.69 * W, H - 0.055],
        [back * 0.61, 0.69 * W, H - 0.03],
        [back + 0.29, 0.86 * W, 0.78],
      ],
      0.68,
    );
    shell(
      body,
      paint,
      [
        [-0.448, 0.56 * W, H - 0.034],
        [-0.29, 0.625 * W, H],
        [back * 0.48, 0.6 * W, H + 0.018],
        [back * 0.67, 0.54 * W, H - 0.012],
      ],
      H - 0.068,
    );
    body.children.at(-1).userData.window = true;
    parts(black, 0, 0.52, L - 0.002, 1.83 * W, 0.235, 0.055);
    parts(black, 0, 0.225, L, 0.94, 0.18, 0.073);
    parts(black, 0, 0.38, -L, 1.52 * W, 0.17, 0.054);
    parts(lamp, 0, 0.565, L + 0.029, 1.54 * W, 0.026, 0.015);
    printed(body, 'NEXT    07', 0, 0.405, L + 0.035, 0.38, 0.09, '#edf0e4', '#13181d');
    for (const s of [-1, 1]) {
      parts(black, s * 0.717 * W, (H + 0.67) / 2, 0.215, 0.044, H - 0.747, 0.047);
      parts(paint, s * 0.97 * W, 0.81, -0.63, 0.19, 0.09, 0.15);
      parts(black, s * 0.982 * W, 0.23, 0, 0.067, 0.135, spec.wheelbase * 0.81);
      parts(accent, s * 0.992 * W, 0.33, 0, 0.03, 0.046, spec.wheelbase * 0.72);
      parts(led, s * 0.577 * W, 0.535, -L * 0.977, 0.432, 0.054, 0.13).rotation.y = -s * 0.18;
      for (let k = 0; k < 3; k++)
        parts(lamp, s * (0.42 + 0.138 * k) * W, 0.53, L + 0.04, 0.091, 0.119, 0.022).rotation.z = -0.22;
      parts(black, s * 0.49, 0.78, L * 0.83, 0.044, 0.423, 0.127).rotation.x = 0.26;
      parts(black, s * 0.928 * W, 1.005, L * 0.853, 0.035, 0.15, 0.271);
      const pipe = mesh(
        body,
        new T.CylinderGeometry(0.065, 0.065, 0.185, 12),
        alloy,
        s * 0.613,
        0.218,
        L - 0.023,
        0.8,
      );
      pipe.rotation.x = PI / 2;
      parts(rubber, s * 0.614, 0.218, L + 0.07, 0.087, 0.097, 0.012);
      if (buggy) parts(black, s * 0.67, 0.99, 0.42, 0.072, 0.089, 1.55);
    }
    parts(black, 0, 1.01, L * 0.859, W * 1.87, 0.067, 0.225);
    parts(paint, 0, 1.017, L * 0.919, W * 1.86, 0.03, 0.025);
  }
  // Sill details, mirrors and the in-car instrument binnacle.
  if (!formula) {
    for (const side of [-1, 1]) {
      for (const z of [front, rear]) {
        const fender = mesh(
          body,
          new T.TorusGeometry(r + 0.055, 0.038, 8, 36, Math.PI),
          paint,
          side * (W - 0.018),
          r,
          z,
        );
        fender.rotation.y = PI / 2;
      }
      const badge = printed(body, '07', side * (W + 0.008), 0.509, 0.073, 0.3, 0.192, '#edf0e3', '#181d26');
      badge.rotation.y = (side * PI) / 2;
      parts(black, side * 0.69, 0.909, -0.64, 0.047, 0.53, 0.069).rotation.x = 0.86;
    }
    for (const s of [-1, 1]) {
      parts(black, s * 0.63, 0.42, -L * 0.958, 0.479, 0.091, 0.087).rotation.y = -s * 0.18;
      for (let i = 0; i < 6; i++) parts(black, s * 0.47, 0.748, -1.03 - i * 0.036, 0.227, 0.017, 0.024);
    }
  }
  const wheels = [];
  for (const z of [front, rear])
    for (const sign of [-1, 1]) {
      const pivot = new T.Group();
      root.add(pivot);
      pivot.position.set((sign * (spec.track ?? spec.width - 0.23)) / 2, r, z);
      wheels.push({
        pivot,
        spin: wheel(pivot, r, formula ? (z === front ? 0.31 : 0.386) : 0.261, formula ? accent : alloy),
      });
    }
  const cockpit = new T.Group();
  root.add(cockpit);
  if (formula) box(body, black, 0, 0.637, -0.135, 0.49, 0.032, 0.57);
  cockpit.position.set(0, formula ? 0.724 : 0.871, formula ? -0.39 : -0.466);
  const rim = mesh(
    cockpit,
    new T.TorusGeometry(0.164, 0.019, 14, 62),
    new T.MeshStandardMaterial({ color: 0x151819, roughness: 0.65 }),
    0,
    0,
    0,
  );
  if (formula) rim.scale.y = 0.61;
  const weave = texture(64, 64, (c) => {
    c.fillStyle = '#16171d';
    c.fillRect(0, 0, 64, 64);
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        c.fillStyle = (i + j) % 4 < 2 ? '#31343b' : '#1c2026';
        c.fillRect(i * 4, j * 4, 4, 3);
      }
  });
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.repeat.set(5, 2);
  const carbon = new T.MeshStandardMaterial({ map: weave, roughness: 0.46, metalness: 0.15 });
  box(cockpit, carbon, 0, 0, 0, 0.273, 0.136, 0.049);
  const lcd = texture(384, 192, () => {});
  const screen = mesh(
    cockpit,
    new T.PlaneGeometry(0.146, 0.073),
    new T.MeshBasicMaterial({ map: lcd, toneMapped: false }),
    0,
    0.01,
    0.026,
  );
  screen.castShadow = false;
  let before;
  function instruments(v) {
    const key = [v.gear, Math.round(v.speed * 3.6), Math.round(v.rpm / 50) * 50].join('-');
    if (before === key) return;
    before = key;
    const c = lcd.image.getContext('2d');
    c.fillStyle = '#0a0d16';
    c.fillRect(0, 0, 384, 192);
    c.font = 'bold 102px sans-serif';
    c.fillStyle = '#e2ff4d';
    c.fillText(v.gear < 0 ? 'R' : v.gear, 24, 124);
    c.fillStyle = '#ffffff';
    c.font = 'bold 59px monospace';
    c.fillText(String(Math.round(v.speed * 3.6)).padStart(3, ' '), 133, 89);
    c.font = 'bold 24px monospace';
    c.fillStyle = '#92c3dd';
    c.fillText('KM/H', 261, 89);
    c.fillText('RPM   ' + Math.round(v.rpm / 50) * 50, 136, 130);
    c.fillText('APEX  /  RACE CONTROL', 24, 174);
    for (let i = 0; i < 18; i++) {
      c.fillStyle =
        (v.rpm / v.redline) * 18 < i ? '#202934' : i < 9 ? '#6bfd70' : i < 14 ? '#ffcd42' : '#ff421c';
      c.fillRect(13 + 20 * i, 7, 17, 14);
    }
    lcd.needsUpdate = true;
  }
  for (const s of [-1, 1]) {
    const glove = mesh(
      cockpit,
      new T.SphereGeometry(0.052, 20, 16),
      new T.MeshStandardMaterial({ color: 0x262a34, roughness: 0.8 }),
      s * 0.159,
      -0.008,
      0.011,
    );
    glove.scale.set(0.74, 1.32, 0.93);
    box(cockpit, paint, s * 0.17, -0.036, 0.052, 0.045, 0.009, 0.011);
    box(cockpit, carbon, s * 0.12, 0.028, -0.033, 0.051, 0.15, 0.008);
    for (let i = 0; i < 3; i++) {
      const dial = mesh(
        cockpit,
        new T.CylinderGeometry(0.01, 0.012, 0.008, 16),
        [0xe43421, 0x4abde1, 0xf5c03a][i],
        s * 0.101,
        0.044 - i * 0.035,
        0.029,
      );
      dial.rotation.x = PI / 2;
    }
    for (const x of [0.082, 0.118])
      for (const y of [0.056, -0.056]) {
        mesh(cockpit, new T.SphereGeometry(0.0036, 6, 6), alloy, s * x, y, 0.026);
      }
  }
  if (!formula) {
    const dash = new T.Group();
    root.add(dash);
    box(dash, carbon, 0, 0.788, -0.67, 1.52, 0.092, 0.29);
    box(dash, black, 0, 0.712, -0.186, 1.65, 0.048, 0.719);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) box(dash, black, s * 0.43, 0.845, -0.65 - i * 0.022, 0.18, 0.01, 0.012);
      box(dash, black, s * 0.594, 1.02, -0.475, 0.081, 0.71, 0.084).rotation.x = 0.755;
    }
    dash.userData.interior = true;
  }
  const flame = mesh(
    root,
    new T.ConeGeometry(0.15, 1.25, 8),
    new T.MeshBasicMaterial({ color: 0x59e5ff }),
    0,
    0.277,
    L + 0.6,
  );
  flame.rotation.x = PI / 2;
  const shadow = mesh(
    root,
    new T.PlaneGeometry(W * 2.88, L * 2.6),
    new T.MeshBasicMaterial({
      map: texture(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 15, 64, 64, 64);
        g.addColorStop(0, '#000e');
        g.addColorStop(0.68, '#0008');
        g.addColorStop(1, '#0000');
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.04,
    0,
  );
  shadow.rotation.x = -PI / 2;
  shadow.castShadow = false;
  if (!formula)
    body.traverse((o) => {
      if (o.material?.color?.getHex() === glass) o.userData.window = true;
    });
  batchRigid(body);
  if (ghost)
    root.traverse((o) => {
      if (o.material) {
        o.material.transparent = true;
        o.material.depthWrite = false;
        o.castShadow = false;
        o.material.color.set(0xbde2ed);
      }
    });
  return { root, body, cockpit, instruments, spec, paint, wheels, lamp, flame, shadow, base };
}
