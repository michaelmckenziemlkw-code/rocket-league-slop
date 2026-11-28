import * as T from 'three';
import { barrierDistance, course, elevation, finish, nearest, roadHalfWidth, runoffWidth, samples, start, lapLength, trackBounds, trackId, tracks } from './course.js';
import { driverName } from './nickname.js';

const asphaltColor = 0x4b4b49;
const ink = 0x1d2021;
const ghostTint = new T.Color(0x75d9ff);
const nameplateRangeSquared = 300 ** 2;
const mat = (color) => new T.MeshStandardMaterial({ color, roughness: .91, flatShading: true });
const mesh = (geometry, material, parent, x = 0, y = 0, z = 0) => {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
};
const box = (parent, material, x, y, z, width, height, length) =>
  mesh(new T.BoxGeometry(width, height, length), material, parent, x, y, z);

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function flatGeometry(vertices, colors, uv) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  if (colors) geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

function ribbon(parent, material, from, to, y, skip = () => false) {
  const vertices = [];
  const uv = [];
  const near = typeof from === 'function' ? from : () => from;
  const far = typeof to === 'function' ? to : () => to;
  samples.forEach((p, index) => {
    if (skip(index)) return;
    const q = samples[(index + 1) % samples.length];
    for (const [s, offset, row] of [[p, near(p), index], [q, near(q), index + 1], [p, far(p), index],
      [p, far(p), index], [q, near(q), index + 1], [q, far(q), index + 1]]) {
      vertices.push(s.x + s.nx * offset, s.y + y, s.z + s.nz * offset);
      uv.push((offset - near(s)) / 3, row / 1.7);
    }
  });
  const trackMesh = mesh(flatGeometry(vertices, null, uv), material, parent);
  trackMesh.material.side = T.DoubleSide;
  return trackMesh;
}

function canvasMap(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function sky(parent) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: new T.Vector3(.46, .145, -.91).normalize() } },
    vertexShader: `
      varying vec3 direction;
      void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: `
      uniform vec3 sun;
      varying vec3 direction;
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);
        float b=fract(sin(dot(i+vec2(1,0),vec2(127.1,311.7)))*43758.5453);
        float c=fract(sin(dot(i+vec2(0,1),vec2(127.1,311.7)))*43758.5453);
        float d=fract(sin(dot(i+vec2(1,1),vec2(127.1,311.7)))*43758.5453);
        return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
      }
      void main() {
        vec3 d=normalize(direction);
        float h=max(0.,d.y);
        float glow=max(dot(d,sun),0.);
        vec3 col=mix(vec3(.78,.59,.43),vec3(.15,.29,.43),pow(smoothstep(0.,.68,h),.54));
        col=mix(col,vec3(1.,.72,.42),pow(glow,13.)*.59);
        vec2 p=vec2(atan(d.x,-d.z)*4.,h*24.);
        float cloud=noise(p)*.60+noise(p*2.2)*.3+noise(p*5.5)*.10;
        float coverage=smoothstep(.53,.74,cloud)*smoothstep(.025,.14,h)*.73;
        col=mix(col,mix(vec3(.49,.52,.56),vec3(.96,.75,.52),pow(glow,7.)),coverage);
        col+=pow(glow,130.)*.21+smoothstep(.99963,.99980,glow)*vec3(1.15,.85,.37);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  return mesh(new T.SphereGeometry(1600, 32, 20), material, parent);
}

function buildSpaLandscape(scene) {
  const [left, right, top, bottom] = trackBounds;
  const step = 24;
  const x0 = left - 360;
  const z0 = top - 360;
  const cols = Math.ceil((right - left + 720) / step);
  const rows = Math.ceil((bottom - top + 720) / step);
  const floor = Math.min(...samples.map(p => p.y)) - 3;
  const clearance = new Float32Array((rows + 1) * (cols + 1)).fill(Infinity);
  const id = (row, col) => row * (cols + 1) + col;
  for (const p of samples) {
    const col = Math.round((p.x - x0) / step);
    const row = Math.round((p.z - z0) / step);
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const k = id(row + dz, col + dx);
      clearance[k] = Math.min(clearance[k], p.y - .45);
    }
  }
  const vertices = [];
  const colors = [];
  const random = randomGenerator(62);
  const terrain = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: cols + 1 }, (_, col) => {
      const x = x0 + col * step;
      const z = z0 + row * step;
      const nearby = clearance[id(row, col)];
      const y = Number.isFinite(nearby) ? nearby : floor + (Math.sin(x * .008) * Math.cos(z * .006) + 1) * 30;
      return [x, y, z];
    }));
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const a = terrain[row][col], b = terrain[row + 1][col], d = terrain[row][col + 1], e = terrain[row + 1][col + 1];
    for (const triangle of [[a, b, d], [d, b, e]]) {
      const tint = new T.Color(0x526643).multiplyScalar(.70 + random() * .46);
      vertices.push(...triangle.flat());
      for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b);
    }
  }
  mesh(flatGeometry(vertices, colors), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }), scene);
  const positions = [];
  for (let i = 0; i < samples.length; i += 6) {
    const p = samples[i];
    if (i < 120 || i > samples.length - 55) continue;
    for (const side of [-1, 1]) {
      const distance = (18 + random() * 48) * side;
      const x = p.x + p.nx * distance, z = p.z + p.nz * distance;
      const nearestTrack = nearest(x, z);
      const point = nearestTrack.point;
      const verge = Math.sign((x - point.x) * point.nx + (z - point.z) * point.nz);
      if (nearestTrack.distance < Math.max(15, barrierDistance(point, verge) + 2)) continue;
      const row = Math.round((z - z0) / step), col = Math.round((x - x0) / step);
      positions.push([x, terrain[row][col][1], z, 6 + random() * 12]);
    }
  }
  const trees = new T.InstancedMesh(new T.ConeGeometry(1, 1, 6), mat(0xffffff), positions.length);
  const handle = new T.Object3D();
  positions.forEach(([x, y, z, h], i) => {
    handle.position.set(x, y + h / 2 - 1, z);
    handle.scale.set(h * .24, h, h * .24);
    handle.rotation.y = random() * Math.PI;
    handle.updateMatrix();
    trees.setMatrixAt(i, handle.matrix);
    trees.setColorAt(i, new T.Color(0x345341).multiplyScalar(.64 + random() * .62));
  });
  scene.add(trees);
}

function buildLandscape(scene) {
  if (trackId === 'spa') {
    buildSpaLandscape(scene);
    return;
  }
  const random = randomGenerator(21);
  const colors = [];
  const vertices = [];
  const size = 49;
  const span = 1000;
  const terrain = Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => {
    const x = (col / (size - 1) - .5) * span + (random() - .5) * 14;
    const z = (row / (size - 1) - .5) * span + (random() - .5) * 14;
    const fade = Math.min(1, Math.max(0, (Math.hypot(x * .87, z) - 206) / 140));
    const hill = (Math.sin(x * .016) * Math.cos(z * .022) + 1) * 21 +
      (Math.sin((x + z) * .045) + 1) * 7;
    // Preserve a level corridor wider than a terrain triangle on either side
    // of the circuit. Interpolation at triangle edges must also clear the road.
    const corridor = T.MathUtils.smoothstep(nearest(x, z).distance, 55, 104);
    return [x, -.15 + hill * fade * corridor, z];
  }));
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const a = terrain[r][c];
      const b = terrain[r + 1][c];
      const d = terrain[r][c + 1];
      const e = terrain[r + 1][c + 1];
      for (const tri of [[a, b, d], [d, b, e]]) {
        const shade = new T.Color(0x596247).multiplyScalar(.77 + random() * .42);
        vertices.push(...tri.flat());
        for (let i = 0; i < 3; i++) colors.push(shade.r, shade.g, shade.b);
      }
    }
  }
  mesh(flatGeometry(vertices, colors), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }), scene);

  const mountainMaterial = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 15; i++) {
      const mountain = [];
      const shades = [];
      const angle = (i + ring * .48) * Math.PI * 2 / 15;
      const distance = 552 + ring * 410 + random() * 110;
      const height = (ring ? 185 : 108) + random() * (ring ? 153 : 130);
      const radius = 113 + random() * 94 + ring * 60;
      const cx = Math.sin(angle) * distance;
      const cz = -Math.cos(angle) * distance;
      const top = [cx + (random() - .5) * radius, height, cz + (random() - .5) * radius * .43];
      const layers = [0, .34, .65].map((level) => Array.from({ length: 10 }, (_, j) => {
        const spin = j * Math.PI / 5;
        const offset = radius * (1 - level) * (.72 + random() * .55);
        return [T.MathUtils.lerp(cx, top[0], level) + Math.cos(spin) * offset,
          level * height * (.8 + random() * .31) - 21,
          T.MathUtils.lerp(cz, top[2], level) + Math.sin(spin) * offset];
      }));
      for (let l = 0; l < 3; l++) {
        for (let j = 0; j < 10; j++) {
          const next = (j + 1) % 10;
          const triangles = l === 2 ? [[layers[l][j], top, layers[l][next]]] :
            [[layers[l][j], layers[l + 1][j], layers[l][next]], [layers[l][next], layers[l + 1][j], layers[l + 1][next]]];
          for (const tri of triangles) {
            const tint = new T.Color(l === 2 && ring ? 0x9f9b94 : ring ? 0x676c77 : 0x4c5352).multiplyScalar(.75 + random() * .48);
            mountain.push(...tri.flat());
            for (let k = 0; k < 3; k++) shades.push(tint.r, tint.g, tint.b);
          }
        }
      }
      mesh(flatGeometry(mountain, shades), mountainMaterial, scene);
    }
  }

  const trees = [];
  for (let index = 0; index < 2200; index++) {
    const x = (random() - .5) * 570;
    const z = (random() - .5) * 570;
    if (nearest(x, z).distance < 14 || Math.hypot(x * .87, z) > 219) continue;
    if (z > -23 && z < 30 && Math.abs(x) < 50) continue;
    trees.push([x, z, 2.9 + random() ** 1.4 * 8, random() * 6.3, random()]);
  }
  const crown = new T.InstancedMesh(new T.ConeGeometry(1, 1, 5), mat(0xffffff), trees.length * 3);
  const trunk = new T.InstancedMesh(new T.CylinderGeometry(.09, .15, 1, 5), mat(0x4e4033), trees.length);
  const handle = new T.Object3D();
  trees.forEach(([x, z, h, rot, shade], i) => {
    handle.rotation.y = rot;
    handle.position.set(x, h * .24, z);
    handle.scale.set(1, h * .55, 1);
    handle.updateMatrix();
    trunk.setMatrixAt(i, handle.matrix);
    for (let l = 0; l < 3; l++) {
      const width = h * (.215 - l * .043);
      handle.position.y = h * (.42 + l * .19);
      handle.scale.set(width, h * (.53 - l * .06), width);
      handle.updateMatrix();
      crown.setMatrixAt(i * 3 + l, handle.matrix);
      crown.setColorAt(i * 3 + l, new T.Color(0x35503e).multiplyScalar(.58 + shade * .75 + l * .1));
    }
  });
  scene.add(trunk, crown);
}

function buildCircuit(scene) {
  const asphaltMap = canvasMap(128, 128, (ctx, width, height) => {
    const random = randomGenerator(44);
    const image = ctx.createImageData(width, height);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = 194 + random() * 53 - (random() < .12 ? 50 : 0);
      image.data.set([v, v, v, 255], i);
    }
    ctx.putImageData(image, 0, 0);
  });
  asphaltMap.wrapS = asphaltMap.wrapT = T.RepeatWrapping;
  asphaltMap.anisotropy = 8;
  const road = mat(asphaltColor);
  road.map = asphaltMap;
  const shoulder = mat(0x746b56);
  ribbon(scene, shoulder, -7.1, 7.1, -.032);
  ribbon(scene, road, -roadHalfWidth, roadHalfWidth, .007);
  const white = mat(0xd5d0ba);
  const red = mat(trackId === 'spa' ? 0xc6382d : 0xbb4432);
  const curbLight = trackId === 'spa' ? mat(0xe0bb45) : white;
  const rail = mat(0x9a9488);
  for (const side of [-1, 1]) {
    const barrier = point => side * barrierDistance(point, side);
    const apron = point => side * (7.05 + runoffWidth(point, side));
    ribbon(scene, white, side * (roadHalfWidth - .19), side * (roadHalfWidth - .04), .025);
    if (trackId === 'spa') {
      ribbon(scene, mat(0x61764e), apron, barrier, -.05);
      if (side === -1) ribbon(scene, mat(0x55534f), -7.05, apron, -.024,
        i => !runoffWidth(samples[i], side) && !runoffWidth(samples[(i + 1) % samples.length], side));
    }
    ribbon(scene, curbLight, side * roadHalfWidth, side * (roadHalfWidth + .67), .017, (i) => i % 4 >= 2);
    ribbon(scene, red, side * roadHalfWidth, side * (roadHalfWidth + .67), .018, (i) => i % 4 < 2);
    ribbon(scene, rail, barrier, point => barrier(point) + side * .08, .54);
    const edge = mat(0x6c6861);
    const vertices = [];
    samples.forEach((a, i) => {
      const b = samples[(i + 1) % samples.length];
      const x = a.x + a.nx * barrier(a);
      const z = a.z + a.nz * barrier(a);
      const bx = b.x + b.nx * barrier(b);
      const bz = b.z + b.nz * barrier(b);
      vertices.push(x, a.y + .36, z, bx, b.y + .36, bz, x, a.y + .55, z, x, a.y + .55, z, bx, b.y + .36, bz, bx, b.y + .55, bz);
    });
    edge.side = T.DoubleSide;
    mesh(flatGeometry(vertices), edge, scene);
    const posts = new T.InstancedMesh(new T.BoxGeometry(.08, .64, .1), edge, Math.ceil(samples.length / 3));
    const transform = new T.Matrix4();
    samples.forEach((p, i) => {
      if (i % 3) return;
      transform.makeTranslation(p.x + p.nx * barrier(p), p.y + .25, p.z + p.nz * barrier(p));
      posts.setMatrixAt(i / 3, transform);
    });
    scene.add(posts);
  }

  const grid = new T.Group();
  grid.position.set(start.x, start.y + .026, start.z);
  grid.rotation.set(Math.atan(start.slope), -start.heading, 0, 'YXZ');
  scene.add(grid);
  const dark = mat(0x333433);
  const timingLine = new T.Group();
  timingLine.position.set(finish.x, finish.y + .026, finish.z);
  timingLine.rotation.set(Math.atan(finish.slope), -finish.heading, 0, 'YXZ');
  scene.add(timingLine);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 30; col++) {
      box(timingLine, (row + col) % 2 ? white : dark, (col - 14.5) * .378, 0, (row - .5) * .37, .38, .006, .37);
    }
  }
  for (let index = 0; index < 7; index++) {
    const offset = (index % 2 ? -1 : 1) * 2.75;
    const z = -2 + index * 6.1;
    box(grid, white, offset, 0, z, 2.45, .008, .12);
    for (const side of [-1, 1]) box(grid, white, offset + side * 1.22, 0, z + .49, .12, .008, 1.04);
  }

  const boardMap = canvasMap(1024, 144, (ctx, w, h) => {
    ctx.fillStyle = '#232424';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e85c37';
    ctx.fillRect(0, h - 11, w, 11);
    ctx.font = 'italic bold 85px sans-serif';
    ctx.fillStyle = '#f1e7d3';
    ctx.textAlign = 'center';
    ctx.fillText(tracks[trackId].mapName, w / 2, 95, w - 60);
  });
  const gantry = new T.Group();
  const anchor = samples[29];
  gantry.position.set(anchor.x, anchor.y, anchor.z);
  gantry.rotation.y = -anchor.heading;
  scene.add(gantry);
  for (const side of [-1, 1]) {
    box(gantry, mat(0x343733), side * 6.8, 2.6, 0, .26, 5.2, .37);
    box(gantry, mat(0x928e7e), side * 6.8, .24, 0, .67, .48, .72);
  }
  box(gantry, mat(0x30312d), 0, 5.18, 0, 14, .89, .34);
  mesh(new T.PlaneGeometry(13.4, 1.02), new T.MeshBasicMaterial({ map: boardMap }), gantry, 0, 5.25, .19);

  if (trackId === 'spa') {
    const corners = [[230, 'LA SOURCE'], [900, 'EAU ROUGE'], [1080, 'RAIDILLON'], [1430, 'KEMMEL'],
      [2250, 'LES COMBES'], [2390, 'MALMEDY'], [2880, 'BRUXELLES'], [3220, 'SPEAKER’S CORNER'],
      [3750, 'POUHON'], [4400, 'FAGNES'], [4900, 'STAVELOT'], [5260, 'PAUL FRÈRE'],
      [5850, 'BLANCHIMONT'], [6590, 'BUS STOP']];
    for (const [distance, label] of corners) {
      const p = samples[Math.round((distance - 36) / lapLength * samples.length)];
      const marker = new T.Group();
      marker.position.set(p.x + p.nx * 8.1, p.y, p.z + p.nz * 8.1);
      marker.rotation.y = -p.heading;
      scene.add(marker);
      box(marker, dark, 0, 1.05, 0, .12, 2.1, .12);
      const map = canvasMap(512, 112, (ctx, w, h) => {
        ctx.fillStyle = '#272925';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#e3b74d';
        ctx.fillRect(0, h - 12, w, 12);
        ctx.fillStyle = '#fffaf2';
        ctx.font = 'bold 56px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, w * .5, h * .62, w - 24);
      });
      mesh(new T.PlaneGeometry(3.6, .79), new T.MeshBasicMaterial({ map }), marker, 0, 2, .08);
    }
    const pit = new T.Group();
    const p = samples[48];
    pit.position.set(p.x + p.nx * 23, p.y, p.z + p.nz * 23);
    pit.rotation.y = -p.heading;
    scene.add(pit);
    box(pit, mat(0x7f8275), 0, 1.4, 0, 18, 2.8, 74);
    box(pit, mat(0x504a40), 0, 3.0, 0, 19, .4, 75);
    for (let i = -5; i <= 5; i++) box(pit, dark, -9.05, 1.15, i * 6, .1, 2.3, 4.25);
  }

  for (let i = 44; i < samples.length; i += 29) {
    const p = samples[i];
    const sign = new T.Group();
    sign.position.set(p.x + p.nx * 8.2, p.y, p.z + p.nz * 8.2);
    sign.rotation.y = -p.heading;
    scene.add(sign);
    box(sign, dark, 0, .6, 0, .11, 1.2, .08);
    box(sign, white, 0, 1.33, 0, .74, .48, .1);
    box(sign, red, 0, 1.33, .06, .58, .14, .03);
  }
}

function shellGeometry(sections) {
  const corners = sections.map(([z, width, bottom, upper, top]) => [
    [-width, bottom, z], [width, bottom, z], [width * .91, upper, z], [width * .70, top, z],
    [-width * .70, top, z], [-width * .91, upper, z],
  ]);
  const vertices = [];
  const quad = (a, b, c, d) => vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < corners.length - 1; i++) {
    for (let j = 0; j < 6; j++) {
      const next = (j + 1) % 6;
      quad(corners[i][next], corners[i][j], corners[i + 1][j], corners[i + 1][next]);
    }
  }
  for (const [index, reverse] of [[0, true], [corners.length - 1, false]]) {
    for (let j = 1; j < 5; j++) {
      const ring = corners[index];
      vertices.push(...ring[0], ...ring[j + Number(reverse)], ...ring[j + Number(!reverse)]);
    }
  }
  return flatGeometry(vertices);
}

export function buildCar(model, wheels, compound) {
  const car = new T.Group();
  const chassis = new T.Group();
  car.add(chassis);
  const paint = new T.MeshStandardMaterial({ color: model.paint, flatShading: true, roughness: .46, metalness: .18, side: T.DoubleSide });
  const glass = new T.MeshStandardMaterial({ color: 0x28343c, flatShading: true, roughness: .28, metalness: .32, side: T.DoubleSide });
  const carbon = mat(ink);
  const trim = mat(0x232525);
  const metal = mat(0x9b9d9a);
  const lamp = new T.MeshBasicMaterial({ color: 0xffdfbc });
  const brake = new T.MeshBasicMaterial({ color: 0xf73727 });
  const w = model.width * .5;
  const length = model.length;
  const h = model.height;
  const front = -length * .49;
  const rear = length * .51;
  if (model.body === 'formula') {
    const accent = mat(model.accent);
    mesh(shellGeometry([[front, w * .20, .15, .25, .33], [front + .68, w * .27, .16, .40, .49],
      [-.48, w * .62, .16, .47, .54], [.55, w * .63, .17, .55, .82], [rear, w * .32, .18, .35, .55]]), paint, chassis);
    box(chassis, accent, 0, .235, front + .26, model.width * .91, .08, .43);
    box(chassis, carbon, 0, .154, .18, w * 1.35, .05, 2.55);
    box(chassis, carbon, 0, .59, -.01, .47, .14, .77);
    mesh(new T.SphereGeometry(.20, 9, 6), accent, chassis, 0, .81, .08);
    box(chassis, carbon, 0, .9, -.3, .46, .055, .05);
    box(chassis, carbon, 0, .79, -.49, .062, .24, .055).rotation.x = -.43;
    box(chassis, accent, 0, h - .1, rear - .22, w * 1.47, .09, .44);
    for (const side of [-1, 1]) {
      box(chassis, accent, side * w * .77, .25, front + .25, .068, .19, .46);
      box(chassis, carbon, side * w * .70, h - .23, rear - .22, .06, .34, .44);
      box(chassis, carbon, side * .28, .88, .10, .048, .055, .79);
    }
    box(chassis, brake, 0, .35, rear + .029, .18, .09, .055);
  } else if (model.body === 'hatch') {
    mesh(shellGeometry([
      [front, w * .84, .28, .55, .65], [front + .42, w, .26, .72, .78],
      [-.74, w, .23, .81, .87], [rear - .25, w, .24, .84, .90], [rear, w * .91, .31, .78, .83],
    ]), paint, chassis);
    mesh(shellGeometry([
      [-.87, w * .91, .79, .86, .89], [-.26, w * .84, .82, 1.26, h],
      [rear - .38, w * .88, .84, 1.24, h - .035], [rear - .17, w * .86, .83, 1.04, 1.19],
    ]), glass, chassis);
    box(chassis, paint, 0, h - .026, .60, w * 1.20, .06, 1.62);
    box(chassis, carbon, 0, 1.32, rear - .15, w * 1.6, .055, .34);
    box(chassis, trim, 0, .63, front - .012, w * 1.01, .10, .045);
  } else if (model.body === 'buggy') {
    mesh(shellGeometry([
      [front, w * .50, .42, .58, .68], [front + .39, w * .65, .39, .72, .81],
      [-.50, w * .70, .31, .75, .84], [.55, w * .69, .31, .74, .84],
      [rear, w * .52, .41, .65, .74],
    ]), paint, chassis);
    for (const side of [-1, 1]) {
      const rails = [[side * .60, .69, -.88], [side * .46, h, -.35], [side * .46, h, .56], [side * .59, .71, 1.15]];
      rails.slice(1).forEach((point, i) => {
        const from = new T.Vector3(...rails[i]);
        const to = new T.Vector3(...point);
        const length = from.distanceTo(to);
        const center = from.clone().lerp(to, .5);
        const tube = mesh(new T.CylinderGeometry(.043, .043, length, 7), carbon, chassis, center.x, center.y, center.z);
        tube.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.sub(from).normalize());
      });
    }
    box(chassis, paint, 0, h, .11, 1, .055, .96);
    box(chassis, glass, 0, 1.03, .24, .78, .30, .62);
    box(chassis, metal, 0, .50, rear + .06, 1.32, .10, .12);
  } else {
    mesh(shellGeometry([
      [front, w * .83, .30, .52, .59], [front + .32, w * .98, .27, .66, .72],
      [-1.05, w, .26, .68, .75], [.52, w * .96, .24, .65, .73],
      [rear - .28, w, .26, .65, .71], [rear, w * .92, .30, .56, .64],
    ]), paint, chassis);
    mesh(shellGeometry([
      [-1.04, w * .77, .69, .73, .75], [-.43, w * .72, .72, h * .86, h],
      [.39, w * .70, .72, h * .88, h * .99], [1.16, w * .78, .69, .73, .76],
    ]), glass, chassis);
    mesh(shellGeometry([
      [-.41, w * .66, h * .88, h * .997, h * 1.015], [.39, w * .64, h * .88, h * .981, h * 1.003],
    ]), paint, chassis);
  }
  if (model.body !== 'formula') {
    box(chassis, carbon, 0, .33, front + .027, w * 1.70, .106, .15);
    box(chassis, carbon, 0, .36, rear + .012, w * 1.70, .17, .12);
    box(chassis, trim, 0, .465, rear + .01, .47, .10, .02);
    for (const side of [-1, 1]) {
      box(chassis, lamp, side * w * .62, .525, front - .012, w * .39, .067, .032);
      box(chassis, brake, side * w * .62, .542, rear + .023, w * .43, .072, .035);
      box(chassis, trim, side * w * .88, .80, -.70, .25, .088, .19);
      box(chassis, metal, side * w * .78, .32, rear + .052, .13, .087, .12);
      if (!model.body) box(chassis, carbon, side * w * .62, .78, rear - .30, .08, .27, .13);
    }
    if (!model.body) {
      box(chassis, carbon, 0, .93, rear - .27, w * 1.99, .067, .28);
      for (const side of [-1, 1]) box(chassis, paint, side * w * .985, .94, rear - .27, .034, .13, .29);
    }

  }
  const cockpitRig = new T.Group();
  cockpitRig.visible = false;
  car.add(cockpitRig);
  const hoodHeight = model.body === 'formula' ? .43 : .70;
  const hoodWidth = model.body === 'formula' ? w * .28 : w * .91;
  mesh(shellGeometry([[front, hoodWidth * .83, .30, hoodHeight - .14, hoodHeight - .09],
    [-1.22, hoodWidth, .33, hoodHeight - .03, hoodHeight],
    [-.82, hoodWidth, .35, hoodHeight, hoodHeight + .07]]), paint, cockpitRig);
  box(cockpitRig, carbon, 0, model.body === 'formula' ? .59 : .87, -.79, hoodWidth * 1.62, .09, .18);
  const pivots = wheels.map((wheel) => {
    const steer = new T.Group();
    steer.position.set(wheel.x, model.tire, -wheel.y);
    const spin = new T.Group();
    steer.add(spin);
    car.add(steer);
    const rubber = mesh(new T.CylinderGeometry(model.tire, model.tire, .25, 16), mat(0x222424), spin);
    rubber.rotation.z = Math.PI / 2;
    const rim = mesh(new T.CylinderGeometry(model.tire * .64, model.tire * .64, .018, 12), trim, spin, wheel.side * .132);
    rim.rotation.z = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const spoke = box(spin, metal, wheel.side * .145, 0, 0, .017, model.tire * 1.12, .029);
      spoke.rotation.x = i * Math.PI / 5;
    }
    if (compound.tread) {
      for (const side of [-1, 1]) {
        const groove = mesh(new T.CylinderGeometry(model.tire + .001, model.tire + .001, .013, 16), carbon, spin, side * .076);
        groove.rotation.z = Math.PI / 2;
      }
    }
    return { steer, spin };
  });
  return { car, chassis, pivots, brake, cockpitRig };
}

function carShadow(scene) {
  const map = canvasMap(64, 64, (ctx) => {
    const shade = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
    shade.addColorStop(0, '#080909d9');
    shade.addColorStop(.56, '#080909ad');
    shade.addColorStop(1, '#08090900');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 64, 64);
  });
  const object = mesh(new T.PlaneGeometry(4, 6.3), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), scene);
  object.rotation.x = -Math.PI / 2;
  object.position.y = .038;
  return object;
}

export function createView(canvas, labels) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const maxScale = Math.min(1.4, window.devicePixelRatio);
  let scale = maxScale;
  let frameCost = 1 / 60;
  let secondsAtScale = 0;
  renderer.setPixelRatio(scale);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xaaa397, .00185);
  const camera = new T.PerspectiveCamera(63, 1, .045, 2600);
  const skybox = sky(scene);
  const sun = new T.DirectionalLight(0xffd1a0, 2.95);
  sun.position.set(42, 36, -61);
  scene.add(new T.HemisphereLight(0xe9efff, 0x635744, 2.1), sun);
  let circuit;
  function rebuildCircuit() {
    if (circuit) {
      scene.remove(circuit);
      const materials = new Set();
      circuit.traverse(object => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        materials.add(object.material);
      });
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
    }
    circuit = new T.Group();
    buildLandscape(circuit);
    buildCircuit(circuit);
    scene.fog.density = trackId === 'spa' ? .00095 : .00185;
    scene.add(circuit);
  }
  rebuildCircuit();
  const shadow = carShadow(scene);
  const backwards = new T.Vector3();
  const lookBack = new T.Vector3();
  const peerModels = new Map();
  const desired = new T.Vector3();
  const target = new T.Vector3();
  const labelPosition = new T.Vector3();
  let model;
  let ghostModel;
  let renderedGhost;
  let ghostOpacity = .32;
  const ghostMaterials = new Set();
  let snap = true;
  let lastW;
  let lastH;
  let lastBrake;

  function createLabel() {
    const label = document.createElement('bdi');
    label.className = 'driver-label';
    label.hidden = true;
    labels.append(label);
    return label;
  }

  function positionLabel(label, name, car, height, width, viewportHeight) {
    if (car.position.distanceToSquared(model.car.position) > nameplateRangeSquared) {
      label.hidden = true;
      return;
    }
    labelPosition.copy(car.position);
    labelPosition.y += height + .48;
    labelPosition.project(camera);
    const { x: horizontal, y: vertical, z: depth } = labelPosition;
    label.hidden = Math.abs(horizontal) > 1 || Math.abs(vertical) > 1 || Math.abs(depth) > 1;
    if (label.hidden) return;
    if (label.textContent !== name) label.textContent = name;
    label.style.transform = `translate3d(${(horizontal + 1) * width / 2}px, ${(1 - vertical) * viewportHeight / 2}px, 0) translate(-50%, -100%)`;
  }

  function replaceModel(previous, vehicle) {
    if (previous) {
      scene.remove(previous.car);
      const materials = new Set();
      previous.car.traverse((object) => {
        if (object.isMesh) {
          object.geometry.dispose();
          materials.add(object.material);
        }
      });
      materials.forEach(material => material.dispose());
    }
    if (!vehicle) return null;
    const next = buildCar(vehicle.spec, vehicle.wheels, vehicle.compound);
    scene.add(next.car);
    return next;
  }

  function setCar(vehicle) {
    model = replaceModel(model, vehicle);
    snap = true;
  }

  function setGhostOpacity(opacity) {
    ghostOpacity = opacity;
    for (const material of ghostMaterials) material.opacity = opacity;
    snap = true;
  }

  function positionModel(model, vehicle, braking, shadow) {
    const base = elevation(vehicle.x, vehicle.z);
    const grade = course.grade(vehicle.x, vehicle.z);
    const pitch = grade ? Math.atan(grade.slope * Math.cos(vehicle.heading - grade.heading)) : 0;
    model.car.position.set(vehicle.x, base + (vehicle.airHeight ?? 0), vehicle.z);
    model.car.rotation.set(pitch + (vehicle.airPitch ?? 0), -vehicle.heading, vehicle.airRoll ?? 0, 'YXZ');
    model.chassis.rotation.x = vehicle.bodyPitch;
    model.chassis.rotation.z = vehicle.bodyRoll;
    model.brake.color.setHex(braking ? 0xff5842 : 0xe23425);
    vehicle.wheels.forEach((wheel, i) => {
      model.pivots[i].steer.rotation.y = -wheel.angle;
      model.pivots[i].spin.rotation.x = -wheel.spin;
    });
    if (shadow) {
      shadow.position.set(vehicle.x, base + .038, vehicle.z);
      shadow.rotation.z = -vehicle.heading;
    }
  }

  function draw(vehicle, cockpit, braking, dt, active, peers, look, names, ghost) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    let resized = width !== lastW || height !== lastH;
    if (!active && !snap && !resized && braking === lastBrake) return;
    if (active) {
      frameCost += (dt - frameCost) * .08;
      secondsAtScale += dt;
      if (secondsAtScale >= .7 && frameCost > .026 && scale > .55) {
        scale = Math.max(.55, scale * .77);
        renderer.setPixelRatio(scale);
        secondsAtScale = 0;
        resized = true;
      }
    }
    lastBrake = braking;
    if (resized) {
      lastW = width;
      lastH = height;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    }
    model.chassis.visible = !cockpit;
    model.cockpitRig.visible = cockpit;
    for (const { steer } of model.pivots) steer.visible = !cockpit;
    positionModel(model, vehicle, braking, shadow);
    if (renderedGhost !== ghost) {
      renderedGhost = ghost;
      ghostModel = replaceModel(ghostModel, ghost);
      ghostMaterials.clear();
      ghostModel?.car.traverse(object => {
        if (!object.isMesh || ghostMaterials.has(object.material)) return;
        ghostMaterials.add(object.material);
        object.material.color.lerp(ghostTint, .65);
        object.material.transparent = true;
        object.material.opacity = ghostOpacity;
        object.material.depthWrite = false;
      });
    }
    if (ghostModel) positionModel(ghostModel, ghost, ghost.braking);
    for (const [id, entry] of peerModels) {
      if (peers.get(id)?.vehicle === entry.vehicle) continue;
      replaceModel(entry.model, null);
      scene.remove(entry.shadow);
      entry.label?.remove();
      peerModels.delete(id);
    }
    for (const [id, peer] of peers) {
      if (!peerModels.has(id)) {
        const peerShadow = shadow.clone();
        scene.add(peerShadow);
        peerModels.set(id, { vehicle: peer.vehicle, model: replaceModel(null, peer.vehicle), shadow: peerShadow,
          label: peer.bot ? null : createLabel() });
      }
      const entry = peerModels.get(id);
      positionModel(entry.model, peer.vehicle, peer.vehicle.braking, entry.shadow);
    }
    backwards.set(-Math.sin(vehicle.heading), 0, Math.cos(vehicle.heading));
    const lookHeading = vehicle.heading + look.yaw;
    lookBack.set(-Math.sin(lookHeading), 0, Math.cos(lookHeading));
    const tilt = Math.sin(look.pitch);
    const roadY = elevation(vehicle.x, vehicle.z) + (vehicle.airHeight ?? 0);
    if (cockpit) {
      desired.set(vehicle.x, roadY + vehicle.spec.height - .05, vehicle.z).addScaledVector(backwards, -.60);
      target.copy(desired).addScaledVector(lookBack, -22);
      target.y += (tilt + Math.sin(vehicle.airPitch ?? 0) * Math.cos(look.yaw)) * 22 - .36;
    } else {
      const distance = look.distance + Math.min(vehicle.speed / 61, 1) * look.speedPullback;
      desired.set(vehicle.x, roadY + 2.48 - tilt * 3.4, vehicle.z).addScaledVector(lookBack, distance);
      target.set(vehicle.x, roadY + 1.38 + tilt * 4.4, vehicle.z).addScaledVector(lookBack, -10.7);
    }
    camera.position.lerp(desired, snap || cockpit ? 1 : 1 - Math.exp(-dt * 9));
    camera.lookAt(target);
    snap = false;
    skybox.position.copy(camera.position);
    renderer.render(scene, camera);
    for (const [id, entry] of peerModels) {
      if (entry.label) positionLabel(entry.label, driverName(names?.[id], id), entry.model.car, entry.vehicle.spec.height, width, height);
    }
  }

  return { setCar, draw, setGhostOpacity, setTrack: () => { rebuildCircuit(); snap = true; }, snap: () => { snap = true; } };
}

export function carImages(canvas, vehicles) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(252, 100);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(31, 2.52, .1, 40);
  camera.position.set(4.2, 2.35, -5.65);
  camera.lookAt(0, .56, 0);
  const sun = new T.DirectionalLight(0xffe0b9, 3);
  sun.position.set(3, 7, -4);
  scene.add(new T.HemisphereLight(0xf0f0fa, 0x646164, 2.4), sun);
  const images = vehicles.map((vehicle) => {
    const model = buildCar(vehicle.spec, vehicle.wheels, vehicle.compound);
    scene.add(model.car);
    renderer.render(scene, camera);
    const url = canvas.toDataURL();
    scene.remove(model.car);
    return url;
  });
  renderer.dispose();
  renderer.forceContextLoss();
  return images;
}
