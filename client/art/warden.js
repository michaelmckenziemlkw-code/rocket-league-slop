import { random, TAU } from '../../shared/math.js';
import { grad, halo, path, oval, clip, dot, glint, glow } from './actors/paint.js';

const ink = '#060b20',
  frost = '#a4f6ff',
  gold = '#ffcb75',
  pale = '#fff8cd';

// Each plate stores its name and crop bounds in one dorsal projection.
// Flexible plates also store the joint and (optionally) a luminous point.
// Their roots are on the left of the texture, the pinned edge of r.bend.
const far = ['warden/far', -100, -108, 170, 99, 8, -20, 32.4, -54.9];
const near = ['warden/near', -194, 0, 257, 111, 12, 25, -5.5, 51];
const tail = ['warden/tail', -366, -22, 310, 44, -80, 0, -328, -4];
const veil = ['warden/veil', -327, -35, 266, 70, -80, 0];
const disk = ['warden/body', -146, -49, 291, 101];
const gaze = ['warden/gaze', 29, -44, 75, 92];
const shine = 'warden/shine';

function stroke(c, d, color, weight) {
  path(c, d, null, color, weight);
}

function gilt(c, x, y, u, v) {
  return grad(c, x, y, u, v, '#8f3442', '#ed7f46', '#ffed90', '#fffed8', '#ffa55f', '#80304f');
}

// Leave clusters of pigment in the broad washes, scutes and silt on the edge.
function skin(c, seed, x, y, w, h, count) {
  const rand = random(seed);
  for (let i = 0; i < count; i++) {
    const s = rand() ** 3;
    const dark = rand() < 0.53;
    oval(
      c,
      rand(x, x + w),
      rand(y, y + h),
      0.18 + 1.8 * s,
      0.11 + 0.52 * s,
      dark ? '#05052350' : '#adf5ff36',
      null,
      0,
      rand(-0.7, 0.3),
    );
  }
}

function spark(c, x, y, size, hot = true) {
  glow(c, x, y, size * 3, hot ? '#ff3e1e' : '#299dff', 0.6);
  dot(c, x, y, 0.64 * size, hot ? '#ff7b37' : '#7fefff');
  dot(c, x, y, 0.4 * size, hot ? pale : '#edfaff');
  if (size > 1.8) glint(c, x, y, 1.8 * size, hot ? pale : frost);
}

// This secondary web lags the central spine. The two ribbons twist together
// and separate again at the pair of gold vanes.
function paintVeil(c) {
  const upper =
    'M-67 -2 C-154 -41 -177 26 -263 10 Q-285 6 -300 -13 C-273 10 -239 9 -209 -7 C-143 -39 -109 -28 -67 -9Z';
  const lower =
    'M-67 4 C-158 55 -188 -24 -257 -16 Q-286 -12 -317 18 Q-293 -14 -264 -20 C-210 -35 -150 36 -67 2Z';
  path(
    c,
    upper,
    grad(c, -290, 0, -94, -5, '#ffb661', '#ff285793', '#5e264d9f', '#211739c9'),
    '#fa445590',
    0.78,
  );
  path(
    c,
    lower,
    grad(c, -316, 0, -106, 11, '#ffb44f', '#d4345c94', '#4926589f', '#812251cc'),
    '#ff526995',
    0.75,
  );
  stroke(c, 'M-79 -6C-192 -52 -229 54 -296 -10 M-97 13C-177 43 -238 -68 -314 15', '#ffa677b8', 0.8);
  for (const shape of [upper, lower]) {
    clip(c, shape, () => {
      skin(c, shape === upper ? 161 : 462, -300, -22, 222, 42, 247);
      for (let i = 0; i < 80; i++) {
        const x = -90 - i * 2.7;
        dot(c, x, 11 * Math.sin(0.034 * x), 0.6, '#ffe3899f');
        dot(c, x, -16 * Math.cos(0.029 * x), 0.78, '#ffc079e3');
      }
    });
  }
  const thread = 'M-92 -16 C-181 -80 -236 86 -306 5 M-87 12 C-173 75 -228 -57 -292 -22';
  stroke(c, thread, '#fe9853bc', 0.7);
  for (const [x, y, a, l] of [
    [-316, 17, -0.94, 13],
    [-300, -13, 0.82, 13],
    [-292, -22, -0.44, 6],
    [-306, 5, 0.88, 6],
  ]) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(l, l * 0.38);
    path(c, 'M-.87 0 Q.0 -.24 .2 -.82 L1 0Q.36 .92 -.87 0', grad(c, -1, 0, 1, 0, pale, gold, '#e73552'));
    c.restore();
    spark(c, x, y, 1.6);
  }
}

function paintTail(c) {
  // The thorn collars lie on the centre of the same ribbon as the inlay.
  const spine = (x) => 1 + 7 * Math.cos((x + 166) * 0.028);
  function edge(f, returnPath) {
    const p = returnPath || new Path2D();
    for (let i = 0; i <= 120; i++) {
      const u = returnPath ? 1 - i / 120 : i / 120,
        x = -63 - 250 * u;
      const y = spine(x) + f * (3.25 + 9.1 * (1 - u) ** 3);
      if (!i && !returnPath) p.moveTo(x, y);
      else p.lineTo(x, y);
    }
    return p;
  }
  const shape = edge(1, edge(-1));
  shape.closePath();
  path(c, shape, grad(c, -170, -14, -169, 16, '#285080', '#0f2445', '#080d25', '#4c1a45', '#fe4960'), ink, 1.5);
  clip(c, shape, () => {
    stroke(c, edge(-0.56), '#37517e', 3.3);
    stroke(c, edge(0.16), '#ff354a', 1.45);
    stroke(c, edge(0.08), '#ffad60', 0.55);
    skin(c, 73, -299, -14, 205, 28, 350);
  });
  stroke(c, edge(-1), grad(c, -340, 2, -69, -3, gold, '#57dbee', '#52a3db', frost), 1.22);
  for (const x of [-105, -135, -162, -187, -211, -233, -254, -274, -293]) {
    const y = spine(x);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan((spine(x + 1) - spine(x - 1)) * 0.5));
    path(
      c,
      'M4 -2Q-4 -1 -11 -7L-5 0Q-7 3 -12 4Q-4 5 4 2Q2 0 4 -2Z',
      grad(c, -4, -7, -4, 4, frost, '#3b466b', '#17223e', '#8d2e52'),
      ink,
      0.7,
    );
    stroke(c, 'M-8 -5Q0 -1 4 -2Q2 0 4 2L-5 4', gilt(c, 0, -6, 0, 4), 0.84);
    c.restore();
    spark(c, x - 2, y, 1.4);
  }
  // Pointed tip split open around one live ember.
  const spur = 'M-296 -4 Q-314 -3 -324 -16 Q-331 -11 -359 -8 Q-344 -2 -331 10 Q-325 4 -297 1 Q-308 -1 -296 -4Z';
  path(c, spur, grad(c, -336, -16, -336, 12, frost, '#3a507f', '#111736', '#bc3253'), ink, 1);
  stroke(
    c,
    'M-296 -4 Q-314 -3 -324 -16 Q-331 -11 -359 -8 Q-344 -2 -331 10 Q-325 4 -297 1',
    gilt(c, -353, -9, -314, 1),
    1.2,
  );
  path(c, 'M-354 -7L-326 -9 L-305 -2 L-328 4Z', '#e33143');
  path(c, 'M-354 -7L-328 -6L-311 -2L-327 0Z', pale);
  spark(c, -328, -4, 4.7);
}

const wingRim = 'M54 19 C45 53 5 88 -63 100 Q-111 109 -165 94';
const wingBack = 'C-129 95 -94 83 -98 66 Q-80 62 -87 50 Q-68 50 -75 35 Q-56 39 -66 19';
const wingShape = wingRim + wingBack + ' Q-41 0 -21 5 Q28 5 54 19Z';

function paintWing(c, distant) {
  if (distant) c.transform(0.85, 0, 0.39, -0.88, 10, -10);
  else c.transform(1.042, 0, -0.15, 1, -1, 0);
  const border = distant ? frost : '#ff8b67';
  path(
    c,
    wingShape,
    halo(c, 23, 10, 152, '#254a6a', '#202851', '#191236', '#24173b', '#582049', '#ce3658'),
    ink,
    1.9,
  );
  clip(c, wingShape, () => {
    const lip = grad(c, -154, 96, 23, 48, '#ec4564', '#cf2854', '#772343', '#542348', '#0b152d');
    path(c, 'M-178 100 Q-50 73 -35 10L-121 2Z', lip);
    // Folds of the membrane converge on the scapula.
    for (const [x, y, u, v] of [
      [-171, 94, -40, 103],
      [-98, 66, -47, 75],
      [-87, 50, -49, 55],
      [-75, 35, -52, 36],
      [-66, 19, -54, 23],
    ]) {
      const d = `M${x} ${y}Q${u} ${v} 17 9 Q${u + 13} ${v + 18} ${x} ${y}`;
      path(c, d, grad(c, x, y, 0, 9, '#fe77746b', '#96305061', '#421a4150', '#140b28a8'));
      const rib = `M${x} ${y}Q${u} ${v} 6 9`;
      stroke(c, rib, '#080d279c', 2.92);
      stroke(c, rib, grad(c, x, y, -29, 21, gold, '#fd4662', '#6f365a', '#597bb4a8'), 0.93);
    }
    const leading = 'M55 0C11 73 -68 99 -169 96 L-175 147 L61 103Z';
    path(c, leading, grad(c, -49, 50, -40, 95, '#0c142e', '#26355e', '#28527b', '#2d6390', '#692e57'));
    path(c, 'M56 14Q-14 102 -161 96 C-75 108 32 74 66 38Z', '#56b2c334');
    path(c, 'M51 9 Q28 42 -37 76 Q40 54 58 17Z', '#b7ffff24');
    glow(c, -10, 52, 65, distant ? '#32bbfd' : '#7059bf', 0.22);
    skin(c, distant ? 495 : 824, -170, 1, 224, 112, 1470);
    // Two graceful bands carry the smaller versions of the mark on the back.
    const glyphs = 'M43 14 C9 64 -58 92 -154 95';
    stroke(c, glyphs, '#0b0c25', 7.9);
    stroke(c, glyphs, gilt(c, -144, 92, 25, 48), 4.4);
    stroke(c, glyphs, '#2c1633', 2);
    stroke(c, 'M23 15 C-5 55 -69 91 -146 94', '#ed924d', 0.87);
    for (const [x, y, r, a] of [
      [3, 51, 7.6, -0.58],
      [-23, 66, 5.3, -0.47],
      [-47, 76, 4.1, -0.35],
      [-68, 83, 3.2, -0.29],
      [-91, 88, 2.4, -0.23],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.scale(r, r);
      path(c, 'M-1.6 0 Q-.4 -.22 0 -1.32 Q.39 -.2 1.65 0 Q.35 .31 0 1.52 Q-.34 .27 -1.6 0Z', ink, gold, 0.17);
      path(c, 'M-1.06 0 L0 -.82 L1.12 0 L0 .95Z', '#ac2445');
      c.restore();
      spark(c, x, y, 0.5 * r);
    }
    // Speckled blue lateral line and starlets reveal the wing camber.
    const rand = random(distant ? 164 : 770);
    for (let i = 0; i < 40; i++) {
      const u = i / 39;
      const a = i / 25,
        b = 1 - a,
        h = (i - 25) / 20,
        k = 1 - h;
      const x =
        i < 25
          ? 54 * b ** 3 + 3 * 45 * b * b * a + 3 * 5 * b * a * a - 63 * a ** 3
          : -63 * k ** 2 - 222 * k * h - 165 * h ** 2;
      const y =
        i < 25
          ? 19 * b ** 3 + 3 * 53 * b * b * a + 3 * 88 * b * a * a + 100 * a ** 3
          : 100 * k ** 2 + 218 * k * h + 94 * h ** 2;
      const inset = 9 - 3 * u;
      const s = (1 - u * 0.68) * (i % 4 === 0 ? 1.55 : 0.88);
      dot(c, x - 4 * (1 - u), y - inset, s * 1.7, '#0d163595');
      dot(c, x - 4 * (1 - u), y - inset, s, i % 4 === 0 ? frost : '#6ec6ef');
    }
    for (let i = 0; i < 57; i++) {
      const x = rand(-97, 24),
        y = rand(17, 89);
      const s = rand(0.24, 1.33);
      if (y < 53 - x * 0.35) dot(c, x, y, s, i % 5 ? '#fa8d8078' : '#ffc695cc');
    }
    for (const [x, y, z] of [
      [-89, 73, 2],
      [-68, 60, 1.5],
      [-42, 53, 2.1],
      [-34, 41, 1.2],
      [-18, 34, 2],
    ]) {
      spark(c, x, y, z, false);
    }
    const wash = grad(c, 3, 14, -3, 50, '#091129d9', '#100c267f', '#150c2900');
    path(c, 'M-93 50 L60 50 L60 0 L-93 0Z', wash);
    stroke(
      c,
      wingRim,
      grad(c, -157, 88, 45, 43, gold, '#f66b62', '#66406b', distant ? '#81eaff' : '#586ca9', border),
      8,
    );
    stroke(
      c,
      wingRim,
      grad(c, -154, 88, 49, 39, gold, border, '#5989dc', distant ? '#e7feff' : '#fe6770'),
      2.6,
    );
  });
  stroke(c, 'M-165 94' + wingBack, grad(c, -154, 92, -52, 25, '#ffc797', '#f54f73', '#862b56'), 1.03);
  if (distant) {
    stroke(c, wingRim, grad(c, -155, 94, 34, 70, '#71bcf600', '#64cbef', '#eeffff', '#8feaff'), 1.67);
    stroke(c, 'M43 27 Q20 67 -42 84 Q6 72 43 27', '#8cffff65', 1.22);
  }
}

// The two segmented pelvic fins close around the base of the sting.
function pelvis(c) {
  for (const sign of [-1, 1]) {
    c.save();
    c.transform(1, 0, -0.45 * sign, 0.88 * sign, 0, 0);
    const fin = 'M-38 4 Q-73 1 -89 15 Q-102 28 -129 27 Q-100 39 -71 28 Q-54 21 -38 4Z';
    path(c, fin, grad(c, -91, 9, -87, 33, '#1c3465', '#0b1835', '#732047', '#ff6165'), ink, 1.56);
    stroke(c, 'M-60 6Q-75 7 -90 16 Q-108 30 -129 27', sign < 0 ? frost : '#ff7172', 1);
    stroke(c, 'M-62 13Q-95 34 -124 28', gilt(c, -120, 27, -68, 12), 1.24);
    for (let i = 0; i < 5; i++) dot(c, -81 - i * 5.2, 21 + 1.4 * i, 1.1 - 0.12 * i, pale);
    c.restore();
  }
}

function rose(c) {
  c.save();
  c.translate(-9, -8);
  c.transform(1.15, -0.02, -0.26, 0.66, 0, 0);
  glow(c, 0, 0, 38, '#fc2c40', 0.42);
  const foil = gilt(c, -22, -9, 21, 16);
  dot(c, 0, 0, 21.5, '#1415349e', '#0f122a', 5.7);
  dot(c, 0, 0, 22.7, null, foil, 1.05);
  dot(c, 0, 0, 18.8, null, '#ffb362', 0.72);
  for (let i = 0; i < 40; i++) {
    c.rotate(TAU / 40);
    if (i % 5 !== 0) dot(c, 0, 20.78, 0.76, i % 2 ? gold : '#ffa05c');
  }
  for (let i = 0; i < 4; i++) {
    c.rotate(TAU / 4);
    path(c, 'M2 -6Q9 -9 14 -14Q8 -6 6 -2Z', gold);
    path(c, 'M-6 -5 Q-1 -11 0 -29Q2 -9 6 -5 L0 0Z', grad(c, 0, -29, 0, -3, pale, '#ffb65c', '#c23a41'), ink, 1);
    path(c, 'M-5 -5L0 -28 L0 -3Z', pale);
    path(c, 'M-3 -6L0 -20 L1 -7Z', '#ff423f');
  }
  dot(c, 0, 0, 10.4, '#290f2d', foil, 1.46);
  dot(c, 0, 0, 7.8, halo(c, 1, -1, 8, pale, '#ffac48', '#ed1639', '#5c0e35'));
  spark(c, 0, 0, 5.6);
  glint(c, 0, 0, 10, pale);
  c.restore();
}

// The rolled lobes on either side of the mouth pick up different surface light.
function horn(c, distant) {
  c.save();
  if (distant) c.transform(0.89, -0.035, 0.04, -0.74, 22, -7);
  const outline = 'M38 13C84 7 89 43 132 14 C124 29 111 42 98 43 Q58 47 38 13Z';
  path(c, outline, grad(c, 93, 15, 99, 44, '#4ab6db', '#263c60', '#13172f', '#35234b', '#df3551'), ink, 1.73);
  const roll = 'M57 18C78 10 92 43 132 14 Q114 41 98 35 Q84 34 77 25Z';
  path(c, roll, grad(c, 74, 25, 127, 33, '#531b38', '#ff4953', '#ffad62', '#a73249'));
  stroke(c, 'M61 17C78 10 92 43 132 14', distant ? frost : gold, 1.22);
  path(
    c,
    'M67 27 Q76 16 87 28 Q99 40 122 24 Q105 41 82 31Z',
    grad(c, 83, 22, 86, 36, '#fea36a', '#a82549', '#320f29'),
    ink,
    0.91,
  );
  path(c, 'M77 26Q91 32 89 35 Q78 33 77 26', ink);
  stroke(c, 'M70 25 Q77 16 90 31 Q106 41 121 28', distant ? '#9aeff5' : gold, 1.26);
  stroke(c, 'M52 27 Q88 57 118 32', gilt(c, 72, 29, 116, 29), 1.42);
  stroke(c, 'M120 29Q129 20 132 14Q126 19 120 21', pale, 0.79);
  for (let i = 0; i < 5; i++) {
    const u = i / 5,
      v = 1 - u;
    dot(c, 75 + 28 * u, 35 * v * v + 80 * u * v + 39 * u * u, 1.26 - 0.16 * i, i % 2 ? gold : '#f66059');
  }
  c.restore();
}

function collar(c) {
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(11 + i * 7.9, 10 + i * 0.52);
    c.rotate(-0.16 - 0.12 * i);
    c.scale(1.25, 0.78 + i * 0.165);
    const slit = 'M4 -2 Q.5 8 -6 15 Q-2 9 -2.5 4Z';
    path(c, slit, grad(c, 0, -2, 0, 14, '#74213f', '#f42b4a', '#ff9255', '#9d2342'), ink, 1.68);
    stroke(c, 'M4 -3 Q-4 3 -6 15', '#6e9bc4', 0.84);
    stroke(c, 'M2 3Q1 8 -3 11', gold, 1.17);
    glow(c, 0, 6, 9, '#ff2a3c', 0.59);
    c.restore();
  }
}

function armor(c) {
  const shape =
    'M-100 -4 C-70 -9 -43 -35 -10 -35 Q18 -39 49 -29 Q67 -33 84 -18 Q93 -11 97 1 Q86 18 68 23 Q54 39 36 37 C12 38 -42 22 -70 12 Q-92 10 -100 -4Z';
  path(
    c,
    shape,
    halo(c, 19, -49, 92, '#a4faff', '#4288b0', '#25325b', '#141935', '#0a1028', '#3d1839', '#ff6476'),
    ink,
    2.1,
  );
  clip(c, shape, () => {
    path(c, 'M-75 0C-42 -24 -16 -22 5 -34 Q-41 -33 -75 0 M-55 -4Q-4 -26 58 -18Q12 -43 -55 -4', '#61cafa29');
    path(c, 'M-98 -6 C-43 9 -22 -21 38 -34 Q10 -.5 -31 2 Q-6 7 37 -17 L26 10 Q-39 27 -98 -6', '#06143164');
    path(
      c,
      'M-57 5 Q6 27 50 17Q76 17 104 -6 L98 39 L16 46Q-5 19 -57 5',
      grad(c, 25, 12, 23, 35, '#201839', '#51234b', '#822c4c', '#ed5b61'),
    );
    path(c, 'M72 20 Q55 25 9 22 Q30 34 66 29', '#fa75884d');
    skin(c, 7474, -95, -36, 189, 76, 1510);
    // Flowing ridges split at the star into two arcs and wind up into the brow.
    const rib =
      'M-99 -4 C-44 10 -42 -27 -1 -26 C23 -26 28 -18 50 -26 M-97 -4 C-40 1 -41 18 -14 14 Q13 14 29 -.5 L36 -7';
    stroke(c, rib, '#0c1027', 4.4);
    stroke(c, rib, gilt(c, -90, 0, 44, -14), 1.59);
    stroke(c, 'M-59 -1 C-29 -2 -32 -39 24 -30 M-62 3 Q-30 30 -8 17', '#ff8a4c', 0.72);
    for (const [x, y, z] of [
      [-81, -1, 1.4],
      [-70, -1, 1.7],
      [-59, -2, 2.1],
      [-50, -6, 2.6],
      [-42, -11, 2],
      [-34, -18, 1.4],
      [14, -22, 2],
      [23, -21, 1.43],
      [30, -22, 1],
      [35, -24, 0.72],
    ])
      spark(c, x, y, z);
    for (let i = 0; i < 13; i++) {
      const v = i / 13;
      dot(c, -78 + 38 * v, -8 - 16 * v * v, 0.94 + 0.78 * v, '#a1f4ff');
      dot(c, -79 + 54 * v, 6 + 10 * v * v, 0.95 + 0.5 * v, '#f16964');
    }
    stroke(
      c,
      'M-100 -4 C-70 -9 -43 -35 -10 -35 Q18 -39 49 -29',
      grad(c, -81, -11, 44, -30, '#4890b6', '#affffd', '#5d97c4', '#d6ffff'),
      3.7,
    );
    stroke(c, 'M-69 -12 C-25 -37 5 -40 47 -30', '#aaedff42', 9);
    stroke(c, 'M-41 21 Q48 48 69 22 M68 22 Q91 14 95 3', '#ff8080', 2.7);
    collar(c);
    rose(c);
  });
  const keel = 'M-42 -19Q-54 -23 -81 -37 Q-70 -26 -91 -29 Q-71 -18 -93 -16Q-85 -4 -42 -19Z';
  path(c, keel, grad(c, -65, -37, -64, -11, '#fea871', '#d34960', '#492148', '#1a3055'), ink, 1.18);
  stroke(c, 'M-42 -19 Q-56 -26 -81 -37 Q-69 -24 -91 -29', gilt(c, -90, -30, -44, -17), 1.2);
  stroke(c, 'M-81 -37 Q-68 -23 -48 -20M-89 -28Q-73 -18 -60 -19', '#ff907f', 0.68);
  stroke(c, 'M-95 -5 Q-73 -11 -53 -21', frost, 1.05);
}

const eye = 'M-17 -9 Q-4 -5 15 3 C7 10 -6 10.5 -12 3 Q-15 0 -17 -9Z';

function socket(c, distant, lit) {
  c.save();
  if (distant) c.transform(0.73, 0.03, 0.03, -0.74, 78, -18.7);
  else c.transform(1.12, 0.025, -0.04, 1.14, 59, 10);
  if (lit) {
    glow(c, 2, 1, 28, '#ff1936', 0.81);
    path(c, eye, halo(c, 4, 0, 17, '#ffe868', '#ffad36', '#ff4125', '#dc0035', '#690026'), '#ff422d', 1.14);
    clip(c, eye, () => {
      glow(c, 4, 1, 10, '#ffc251', 0.74);
      path(c, 'M-17 -9 Q-5 -6 15 3 Q-6 -3 -17 -5', '#a70028');
      path(c, 'M5 -7 Q10 1 5 9 Q.25 4 5 -7Z', '#130217');
      path(c, 'M-12 1 Q-7 9 3 8 Q-9 5 -12 1', gold);
      dot(c, 2.4, 0.95, 1.4, '#fffada');
      dot(c, 0, 2.8, 0.65, '#fffcee');
    });
    glow(c, 1, 2, 21, '#fd371a', 0.13);
  } else {
    path(
      c,
      'M-24 -13Q-8 -14 19 3 Q13 18 -9 10Q-18 6 -24 -13Z',
      grad(c, 0, -8, 0, 12, '#174164', '#0c0b22', '#481433', '#fc4b4c'),
      ink,
      1.4,
    );
    path(c, eye, '#060c22', ink, 4.4);
    path(c, 'M-13 -4 Q-2 5 10 4Q-4 9 -13 -4', '#57cfea');
    stroke(c, 'M-16 2Q-8 16 13 6', gilt(c, 0, -1, 2, 12), 1.4);
    path(
      c,
      'M-25 -17 Q-2 -15 20 5 Q4 -.5 -18 -8Z',
      grad(c, -5, -16, -7, 4, frost, '#417395', '#152446', '#33112d'),
      ink,
      1.18,
    );
    stroke(c, 'M-24 -14Q-11 -14 8 -3', frost, 1.18);
  }
  c.restore();
}

function paintDisk(c) {
  pelvis(c);
  horn(c, true);
  armor(c);
  // A low, broad snout between the two curled cephalic lobes.
  path(
    c,
    'M34 -19 Q64 -25 93 -10 Q106 -4 102 11 Q89 24 66 28 L38 -7Z',
    grad(c, 73, -25, 67, 20, '#3485ae', '#1a2647', '#090c22', '#341737', '#bb3954'),
    ink,
    1.4,
  );
  path(
    c,
    'M69 7 Q99 13 102 -2Q107 9 101 16Q89 27 64 25',
    grad(c, 87, 9, 92, 27, '#020514', '#3c1834', '#a32f48'),
    ink,
    1.44,
  );
  path(c, 'M75 11 Q97 11 102 2Q98 16 78 17', grad(c, 82, 10, 87, 18, '#210825', '#ec3042', '#fab15e'));
  stroke(c, 'M71 22 Q102 21 103 3', gold, 1.14);
  path(c, 'M73 8 Q99 8 103 -4 Q101 11 74 13', ink);
  horn(c, false);
  socket(c, true, false);
  socket(c, false, false);
  const brow = 'M13 -29 C46 -30 59 -16 74 -14 Q91 -12 101 -3 Q77 -6 72 3 Q47 -18 29 -15 Q37 -21 13 -29Z';
  path(c, brow, grad(c, 46, -28, 40, -9, '#84e9ee', '#2e4371', '#252147', '#560e31'), ink, 1.03);
  path(c, 'M22 -27 Q61 -24 75 -5 Q55 -20 40 -17Z', gilt(c, 24, -26, 76, -8));
  stroke(c, 'M53 -21 Q62 -14 78 -12 L99 -3 Q81 -7 72 1', gold, 1.14);
  path(c, 'M22 -20Q40 -19 70 0 Q33 -17 22 -20', frost);
  spark(c, 47, -20, 2.6, false);
  spark(c, 56, -17, 1.57, false);
  spark(c, 81, -9, 2.12);
}

function paintGaze(c) {
  socket(c, true, true);
  socket(c, false, true);
}

export function buildWarden(add) {
  function plate([name, x, y, w, h], density, flip, paint) {
    const sheet = document.createElement('canvas');
    sheet.width = Math.ceil(w * density);
    sheet.height = Math.ceil(h * density);
    const c = sheet.getContext('2d');
    c.scale(sheet.width / w, sheet.height / h);
    c.translate(flip ? x + w : -x, -y);
    if (flip) c.scale(-1, 1);
    c.lineJoin = c.lineCap = 'round';
    paint(c);
    add(name, sheet);
  }
  plate(far, 3.35, true, (c) => paintWing(c, true));
  plate(near, 3.35, true, (c) => paintWing(c, false));
  plate(tail, 3, true, paintTail);
  plate(veil, 2.25, true, paintVeil);
  plate(disk, 3.5, false, paintDisk);
  plate(gaze, 3.5, false, paintGaze);
  plate([shine, -1.05, -1.05, 2.1, 2.1], 64, false, (c) => glow(c, 0, 0, 1, '#ffffff'));
}

// x,y is the centre of the mantle. Time is in seconds, dir = 1 faces right.
export function drawWarden(r, x, y, width, t, dir, charge = 0, stun = 0) {
  const scale = width / 480;
  const awake = 1 - stun,
    rush = charge * awake;
  const beat = t * 2.32;
  const lift = (Math.sin(beat) * (0.95 - 0.5 * rush) + 0.12 * rush * Math.sin(t * 5.7)) * awake;
  const pitch = (0.027 - 0.014 * rush) * Math.cos(beat + 0.75) + 0.085 * stun - 0.008 * rush;
  const cs = Math.cos(pitch) * scale,
    sn = Math.sin(pitch) * scale;
  const cy = y + scale * (2.2 * lift + 1.6 * stun * Math.sin(t * 21));

  function place(id, dx, dy, w, h, alpha = 1, tint = 0xffffff, add = false) {
    r.draw(
      id,
      x + dir * (dx * cs - dy * sn),
      cy + dy * cs + dx * sn,
      w * dir * scale,
      h * scale,
      dir * pitch,
      alpha,
      tint,
      add,
    );
  }
  function layer([name, l, top, w, h], alpha = 1) {
    place(name, l + w / 2, top + h / 2, w, h, alpha);
  }

  // The root stays attached to the shoulder. A transverse wave reaches the
  // thin tip a moment after each downbeat, as it folds away from the viewer.
  function fin([name, l, top, w, h, px, py, starX, starY], angle, span, amp, waves, phase) {
    const a = angle + pitch;
    const u = l + w / 2 - px,
      v = (top + h / 2 - py) * span;
    const dc = Math.cos(a) * scale,
      ds = Math.sin(a) * scale;
    r.bend(
      name,
      x + dir * (px * cs - py * sn + u * dc - v * ds),
      cy + py * cs + px * sn + v * dc + u * ds,
      -dir * w * scale,
      h * span * scale,
      dir * a,
      1,
      amp * scale,
      waves,
      phase,
    );
    if (starX === undefined) return;
    // Sample the same transverse wave at the luminous point.
    const k = (l + w - starX) / w;
    const offset = amp * k * k * Math.sin(waves * k + phase);
    const sx = starX - px,
      sy = (starY - py) * span + offset;
    const size = (39 + 36 * rush) * scale;
    const flicker = 0.8 + 0.2 * Math.cos(t * 7 - starX * 0.027);
    r.draw(
      shine,
      x + dir * (px * cs - py * sn + sx * dc - sy * ds),
      cy + py * cs + px * sn + sy * dc + sx * ds,
      size,
      size * 0.84,
      0,
      (0.19 + 0.78 * rush) * flicker * Math.abs(awake - stun),
      stun > 0.5 ? 0x68eaff : 0xff4815,
      true,
    );
  }
  const drift = 0.049 * Math.sin(beat + 0.2) - 0.075 * stun + 0.012 * rush * Math.sin(beat * 2.7);
  fin(veil, drift, 1 - rush * 0.31, 36 - 11 * rush - 16 * stun, -7.2, beat * 1.6 + 0.44);
  fin(tail, drift * 0.7, 1, 32 - 20 * rush - 21 * stun, -7.6, beat * 1.28 + 1.95);
  // On the dash the fins tuck in along the lit lane.
  const tilt = 0.046 * lift - 0.074 * stun;
  fin(far, tilt, 1 + 0.21 * lift - 0.29 * rush - 0.19 * stun, 14 * awake + 4 - 7 * rush, -3.95, beat + 2.18);
  fin(near, tilt, 1 - 0.23 * lift - 0.295 * rush + 0.08 * stun, 16 * awake + 5 - 10 * rush, -4.08, beat + 2.04);
  layer(disk);
  layer(gaze, awake);
  const flare = 0.8 + 0.2 * Math.cos(t * 11);
  place(shine, -9, -8, 64, 43, awake * (0.14 + 0.09 * Math.sin(t * 3.1)) + 0.72 * rush, 0xff6824, true);
  place(shine, 63, 12, 95, 80, (0.18 + 0.69 * rush) * awake, 0xff2a08, true);
  place(shine, 81, -20, 54, 46, (0.14 + 0.65 * rush) * awake, 0xff2a08, true);
  if (rush > 0) {
    place(shine, 63, 12, 178, 4.6, rush * flare, 0xff6b23, true);
    place(shine, 81, -20, 102, 3.1, rush * flare, 0xff6b23, true);
  }
  if (stun > 0) {
    place(shine, -8, -9, 162, 94, stun * flare, 0x68eaff, true);
    place(shine, 61, 9, 65, 41, 0.63 * stun, 0x57c6ff, true);
  }
}
