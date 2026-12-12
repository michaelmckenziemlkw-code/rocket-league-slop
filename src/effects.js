import * as T from 'three';
import { elevation } from './course.js';
import { texture } from './shapes.js';

// All contact patches feed the same bounded ring buffer of skid quads.
export function effects(scene) {
  const count = 920;
  const buffer = new T.BufferGeometry(),
    vertices = new Float32Array(count * 18);
  const coords = new T.BufferAttribute(vertices, 3);
  coords.setUsage(T.DynamicDrawUsage);
  buffer.setAttribute('position', coords);
  const marks = new T.Mesh(
    buffer,
    new T.MeshBasicMaterial({
      color: 0x101217,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  scene.add(marks);
  marks.frustumCulled = false;
  const mist = texture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#fff0');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const smoke = Array.from({ length: 42 }, () => {
    const p = new T.Sprite(new T.SpriteMaterial({ map: mist, depthWrite: false, transparent: true }));
    scene.add(p);
    p.visible = false;
    return p;
  });
  let index = 0,
    particle = 0;
  const prev = [];
  function clear() {
    vertices.fill(0);
    coords.needsUpdate = true;
    prev.length = 0;
    for (const p of smoke) p.visible = false;
  }
  function update(v, dt) {
    const co = Math.cos(v.heading),
      si = Math.sin(v.heading),
      s = v.spec;
    for (const p of smoke)
      if (p.visible) {
        p.position.y += dt * 1.1;
        p.position.x += dt * 0.78;
        p.scale.addScalar(dt * 2.7);
        p.material.opacity -= dt * 0.58;
        if (p.material.opacity <= 0) p.visible = false;
      }
    for (const [i, w] of v.wheels.entries()) {
      if (v.speed < 4 || v.airHeight > 0 || w.demand < 1.6) {
        prev[i] = null;
        continue;
      }
      const x0 = w.side * (s.track ?? s.width - 0.23) * 0.5,
        z0 = s.wheelbase * (w.front ? 1 - s.loadFront : -s.loadFront);
      const x = v.x + si * z0 + co * x0,
        z = v.z - co * z0 + si * x0,
        y = elevation(x, z) + 0.034;
      const a = [x + 0.11 * co, y, z + 0.11 * si],
        b = [x - 0.11 * co, y, z - 0.11 * si];
      const old = prev[i];
      if (old && Math.hypot(a[0] - old.a[0], a[2] - old.a[2]) < 5) {
        vertices.set([...a, ...b, ...old.b, ...old.b, ...old.a, ...a], index * 18);
        index = (index + 1) % count;
        coords.needsUpdate = true;
      }
      prev[i] = { a, b };
      if (Math.random() < dt * 17) {
        const p = smoke[particle++ % smoke.length];
        p.visible = true;
        p.position.set(x, y + 0.13, z);
        p.material.opacity = 0.39;
        p.scale.setScalar(0.54);
      }
    }
  }
  return { clear, update };
}
