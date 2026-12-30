import { halo, dot, oval, grad, path, glint } from './actors/paint.js';
import { random, TAU } from '../../shared/math.js';
export function make(add) {
  return (id, w, h, paint) => {
    const s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    const c = s.getContext('2d');
    c.lineJoin = c.lineCap = 'round';
    paint(c, w, h);
    add(id, s);
  };
}
export function buildOptics(add) {
  const plate = make(add);
  plate('px', 4, 4, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 4, 4);
  });
  plate('dot', 40, 40, (c) => dot(c, 20, 20, 19, '#fff'));
  plate('light', 192, 192, (c) =>
    dot(
      c,
      96,
      96,
      96,
      halo(c, 96, 96, 96, '#fff', [0.115, '#ffffffaa'], [0.31, '#ffffff50'], [0.6, '#ffffff14'], '#ffffff00'),
    ),
  );
  plate('cloud', 192, 192, (c) =>
    dot(c, 96, 96, 96, halo(c, 96, 96, 96, '#fff', [0.23, '#ffffffed'], [0.58, '#ffffff76'], '#ffffff00')),
  );
  plate('edge', 220, 220, (c) => {
    c.fillStyle = halo(c, 110, 110, 145, '#00000000', [0.55, '#00000007'], [0.8, '#0205148f'], '#010316ed');
    c.fillRect(0, 0, 220, 220);
  });
  plate('spark', 96, 96, (c) => glint(c, 48, 48, 47, '#ffffff'));
  plate('ring', 256, 256, (c) => dot(c, 128, 128, 125, null, '#fff', 3));
  plate('echo', 384, 384, (c) => {
    const g = halo(
      c,
      192,
      192,
      192,
      '#ffffff00',
      [0.73, '#ffffff04'],
      [0.94, '#ffffff42'],
      [0.974, '#ffffff92'],
      [0.981, '#fffffffc'],
      '#ffffff00',
    );
    dot(c, 192, 192, 192, g);
  });
  plate('beam', 480, 215, (c) => {
    const g = grad(c, 0, 90, 480, 100, '#ffffe9e9', [0.25, '#ffffff6c'], [0.5, '#fffedf33'], '#ffffff00');
    path(c, 'M1 101 L472 1 L472 215 L1 114Z', g);
    c.globalAlpha = 0.5;
    path(c, 'M1 103 L472 61 L472 146 L1 112Z', g);
  });
  plate('bubble', 52, 52, (c) => {
    const g = grad(c, 12, 8, 36, 47, '#fff', '#dfffff82', '#d9ffff4e', '#fffeffed');
    dot(c, 26, 26, 23, halo(c, 25, 26, 24, '#50beff00', [0.7, '#cdffff14'], '#d8ffff6a'), g, 1.66);
    oval(c, 16, 12, 7, 3.8, '#ffffffdc', null, 0, -0.7);
    path(c, 'M28 43 Q38 43 43 32 Q36 39 28 43Z', '#defffde0');
  });
  plate('ray', 248, 1024, (c, w, h) => {
    const r = random(5);
    for (let i = 0; i < 42; i++) {
      const x = r(-1, 1) * 90,
        k = r(1, 35);
      const grad = c.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(1, '#ffffff00');
      c.globalAlpha = r(0.014, 0.19) * (1 - Math.abs(x) / 146);
      path(c, `M${124 + x * 0.7} 0 l${k * 0.45} 0 L${124 + x + k} ${h} l${-k} 0Z`, grad);
    }
  });
  plate('grain', 384, 384, (c) => {
    const data = c.createImageData(384, 384),
      b = data.data,
      r = random(712);
    for (let i = 0; i < b.length; i += 4) {
      const v = r() > 0.5 ? 255 : 0;
      b[i] = b[i + 1] = b[i + 2] = v;
      b[i + 3] = r(0, 35);
    }
    c.putImageData(data, 0, 0);
  });
  plate('chain', 32, 128, (c) => {
    for (let i = -1; i <= 5; i++) {
      const k = i % 2 === 0;
      oval(c, 16, i * 32, k ? 11 : 4, 19, null, '#082039', 7);
      oval(c, 15, i * 32, k ? 11 : 4, 19, null, '#6fa4ac', 2);
    }
  });
  plate('vapor', 192, 192, (c) => {
    const r = random(218);
    for (let i = 0; i < 18; i++) {
      const x = r(57, 135),
        y = r(57, 135),
        d = r(21, 51);
      dot(c, x, y, d, halo(c, x, y, d, '#ffffff5c', '#ffffff00'));
    }
  });
}
