import { TAU, random } from '../../shared/math.js';
import { path, oval, dot, grad, halo, glow, clip, glint } from './actors/paint.js';
import { pose, sides, line, star } from './landmarks-relief.js';
import { make } from './optics.js';

const dark = '#151735',
  copper = '#732c38',
  brass = '#ffc24e',
  pearl = '#fff6bc';
const ice = '#a8fff5',
  fire = '#ff5e20';
const gilt = (c, x, y, u, v) =>
  grad(c, x, y, u, v, '#ffdea1', '#fffac2', '#ffc049', '#dd6a29', '#963335', '#6e263b', '#ffb43f');
const bronze = (c, x, u) =>
  grad(c, x, 0, u, 0, '#651d31', '#b4492a', '#ffbc4c', '#fffab3', '#f69a29', '#bf4d1f', '#78283d', '#ffbf41');
const enamel = (c, x, u) =>
  grad(c, x, 0, u, 0, '#25103e', '#5c2c8a', '#c388ea', '#885ac4', '#5b227c', '#270f4b', '#935ed4');

function bead(c, x, y, r, color = brass) {
  dot(c, x, y, r + 1.6, dark);
  dot(
    c,
    x,
    y,
    r,
    halo(
      c,
      x - r * 0.27,
      y - r * 0.38,
      r * 1.42,
      pearl,
      color,
      color === brass ? '#da612a' : '#246194',
      '#29183b',
      color,
    ),
  );
  dot(c, x - r * 0.36, y - r * 0.34, r * 0.24, '#fffff8');
}

// Two tiers of fleshy lobes and curved tentacles fold around the little sun.
function anemone(c) {
  const rand = random(795);
  for (let i = 0; i < 9; i++) {
    pose(c, 0, 0, ((i + 0.57) * TAU) / 9, 1, rand(0.87, 1.02), () => {
      path(
        c,
        'M-27 -68Q-56 -119 -22 -145L-17 -131Q-11 -170 32 -178Q13 -148 29 -136Q44 -111 17 -70Z',
        grad(c, 6, -179, -29, -79, '#a8ffcb', '#27bab6', '#165675', '#241743'),
        dark,
        7,
      );
      path(c, 'M18 -161Q8 -143 14 -115L-14 -99Z', '#5ff5be');
      line(c, 'M-23 -89Q-1 -145 18 -160M-5 -114L-15 -131', ice, 3.8);
      path(c, 'M-21 -81Q-64 -185 -38 -161Q-20 -143 -7 -76Z', '#1a7695', dark, 4.7);
      dot(c, -39, -154, 5, '#ffdd73');
    });
  }
  for (let i = 0; i < 25; i++) {
    const dir = i % 2 ? 1 : -1;
    pose(c, 0, 0, (TAU * i) / 25, dir * rand(0.92, 1.14), rand(0.85, 1.03), () => {
      const arm = 'M-11 -80C-12 -129 37 -118 19 -169Q59 -131 19 -106Q9 -96 13 -81Z';
      path(c, arm, grad(c, 9, -165, 13, -82, '#ffc091', '#ff5673', '#bb2155', '#601349'), dark, 4.5);
      line(c, 'M4 -99Q36 -126 29 -153', '#ffced2', 3.3);
      dot(c, 20, -166, 9.3, dark);
      dot(c, 20, -166, 7.1, halo(c, 17, -169, 10, pearl, '#ffb059', '#ff486d'));
    });
  }
  for (let i = 0; i < 9; i++) {
    pose(c, 0, 0, (i * TAU) / 9, 1, rand(0.95, 1.03), () => {
      const petal =
        'M-16 -23C-47 -48 -59 -106 -35 -129Q-21 -141 -19 -128Q-4 -163 15 -168Q16 -145 34 -143C64 -141 52 -70 27 -40Z';
      path(
        c,
        petal,
        grad(c, 28, -161, -15, -46, '#ffcb94', '#ff7894', '#ff2656', '#a10546', '#5e143f'),
        dark,
        6,
      );
      path(
        c,
        'M-30 -128Q-9 -131 9 -156Q7 -136 36 -138Q28 -83 4 -57Q-30 -87 -30 -128',
        grad(c, -23, -116, 23, -98, '#ff8b91', '#ff5055', '#d60748', '#7e1240'),
      );
      path(c, 'M-24 -105Q-7 -94 13 -141Q-1 -100 5 -72Z', '#ff725a');
      line(c, 'M-40 -106Q-39 -144 -20 -127Q-4 -159 13 -165M27 -142Q45 -146 45 -122', '#ffd09e', 4.4);
      line(c, 'M-9 -117L0 -136M-35 -96L-26 -80M26 -108L19 -83', '#ff9297', 3.2);
      for (let j = 0; j < 7; j++) {
        const x = rand(-23, 33);
        dot(c, x, rand(-129, -91), rand(1.6, 4.1), j % 3 ? '#ffe5bf' : '#b91151');
      }
    });
  }
}

function heart(c) {
  for (let i = 0; i < 9; i++) {
    pose(c, 0, 0, ((i + 0.52) * TAU) / 9, 1, 1, () => {
      const petal = 'M-13 -21Q-51 -61 -31 -94Q5 -81 18 -120Q58 -88 18 -25Z';
      path(
        c,
        petal,
        grad(c, -2, -113, 2, -33, '#ffedb9', '#ff8876', '#ee2756', '#bf1049', '#661140'),
        '#690d45',
        5.5,
      );
      path(c, 'M-23 -88Q8 -78 19 -102Q21 -78 0 -49Q-16 -69 -23 -88Z', '#ef1b4e');
      line(c, 'M-27 -93Q1 -75 18 -117Q32 -108 30 -93', '#fff39d', 4);
      line(c, 'M0 -63L9 -81M-9 -69L-12 -78M17 -70L21 -82', '#ffbd6d', 3);
      dot(c, -21, -81, 3.1, pearl);
    });
  }
  for (let i = 0; i < 17; i++)
    pose(c, 0, 0, (TAU * i) / 17, 1, 1, () => {
      const len = i % 2 ? 67 : 82;
      line(c, 'M3 -38Q-9 -62 0 ' + -len, '#961140', 7);
      line(c, 'M3 -38Q-9 -62 0 ' + -len, brass, 3.5);
      bead(c, 0, -len, 5.8);
    });
  dot(c, 0, 0, 55, halo(c, -8, -16, 75, '#ffc291', '#ec4329', '#bd0952', '#731047', '#fe9353'), '#581039', 4);
  dot(c, 0, 0, 50, null, '#ffbb56', 3.5);
  glow(c, 0, 0, 85, '#ff8b19', 0.77);
}

function sun(c) {
  const flower =
    'M-13 -23Q0 -72 13 -23Q14 -19 20 -19Q74 -17 31 8Q27 11 28 17Q45 61 5 35Q0 31 -5 35Q-45 61 -28 17Q-27 11 -31 8Q-74 -17 -20 -19Q-14 -19 -13 -23Z';
  glow(c, 0, 0, 73, '#ffe85e', 0.64);
  path(c, flower, null, '#992345', 9);
  path(c, flower, grad(c, 0, -46, 0, 46, '#fffa83', '#fffff6', '#ffce21', '#ffab29'), pearl, 3.3);
  star(c, 0, -3, 25, '#fffdf3');
  line(c, 'M-23 33L-7 24Q0 20 7 24L22 33', '#ff942b', 3.3);
  glint(c, -24, -14, 12);
}

// An orrery face held between matching cast fins. Only the water rotates.
function mirror(c) {
  for (let i = 0; i < 8; i++) {
    pose(c, 0, 0, ((i + 0.5) * TAU) / 8, 1, 1, () => {
      path(c, 'M-32 -132Q-17 -155 0 -168Q11 -161 34 -129Z', bronze(c, -31, 31), dark, 6);
      bead(c, 0, -151, 6.6, ice);
    });
  }
  dot(c, 0, 0, 145, gilt(c, -28, -142, 49, 135), dark, 8);
  dot(c, 0, 0, 135, null, '#74343e', 5);
  dot(c, 0, 0, 127, '#13507a', dark, 5);
  dot(c, 0, 0, 114, null, brass, 7);
  for (let i = 0; i < 48; i++) {
    pose(c, 0, 0, (TAU * i) / 48, 1, 1, () => {
      if (i % 3 === 0) bead(c, 0, -137, 5.5);
      if (i % 6 === 0) {
        path(c, 'M-10 -119L0 -134L10 -119L0 -108Z', brass, dark, 2);
        dot(c, 0, -122, 4, ice);
      } else line(c, 'M0 -125V-118', '#72ebf2', 3.6);
    });
  }
  sides(c, 0, () => {
    path(
      c,
      'M114 -72C150 -69 174 -84 180 -115Q201 -62 142 -31Q165 -26 176 -37Q180 2 139 23Q184 67 157 93Q148 66 112 57Q147 -17 114 -72Z',
      grad(c, 146, -108, 161, 96, pearl, brass, '#e6552a', '#773340', '#f7a543', copper),
      dark,
      6,
    );
    path(
      c,
      'M134 -62Q167 -70 178 -97Q169 -57 140 -41ZM146 -18L166 -24Q164 -5 144 6Z',
      grad(c, 132, -64, 176, -41, ice, '#1cced5', '#15729b', '#0e244b'),
      dark,
      3,
    );
    line(c, 'M142 -64Q172 -76 180 -112M163 -20L170 -27', pearl, 3.8);
    path(c, 'M147 38Q159 54 156 76L141 57Z', '#27cad9', copper, 3.8);
    line(c, 'M137 35Q147 38 153 53', pearl, 3.2);
    path(c, 'M113 -17Q163 -37 160 0Q161 34 117 20Q142 18 143 1Q142 -14 113 -17Z', bronze(c, 112, 155), dark, 4);
    bead(c, 138, 0, 12, ice);
    glint(c, 134, -5, 9);
  });
  for (const a of [0, Math.PI]) {
    pose(c, 0, 0, a, 1, a === 0 ? 1 : 0.99, () => {
      path(
        c,
        'M-66 -126Q-48 -152 -26 -151L0 -185L25 -152Q50 -154 65 -127L26 -124L0 -98L-26 -123Z',
        bronze(c, -64, 64),
        dark,
        6,
      );
      path(
        c,
        'M-25 -138L0 -175L25 -138L0 -107Z',
        halo(c, -7, -143, 32, '#ecffff', '#74f8ff', '#0586a9', '#123158'),
        dark,
        5,
      );
      line(c, 'M-21 -136L-1 -171L17 -143', ice, 4);
      star(c, 0, -137, 17, pearl, 4, 0.32);
      for (const x of [-36, 36]) bead(c, x, -137, 5);
    });
  }
  dot(c, 0, 0, 105, halo(c, 0, 0, 107, '#ddfffc', '#3bdaff', '#1357ba', '#0f327a', '#071440'), dark, 7);
  glow(c, 0, 0, 123, '#2e9cff', 0.54);
}

function vortex(c) {
  const point = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  for (let i = 0; i < 6; i++) {
    pose(c, 0, 0, (TAU * i) / 6, 1, i % 2 ? 0.978 : 1, () => {
      const p = new Path2D();
      for (let j = 0; j < 49; j++) {
        const t = j / 48;
        p.lineTo(...point(8 + t * 92, t * 2.7 + 0.17 * Math.sin(3 * t)));
      }
      for (let j = 48; j >= 0; j--) {
        const t = j / 48;
        p.lineTo(...point(8 + t * 92, t * 2.7 + 0.17 * Math.sin(3 * t) + 0.64 * Math.sin(t * 3.1)));
      }
      p.closePath();
      path(c, p, halo(c, 0, 0, 101, pearl, '#e3fffb', i % 2 ? '#3ceafe' : '#8cffff', '#2f99ec', '#3d52c1'));
      const k = new Path2D();
      for (let j = 0; j < 65; j++) {
        const t = 0.1 + (0.84 * j) / 64;
        k.lineTo(...point(8 + t * 92, t * 2.7 + 0.17 * Math.sin(3 * t) - 0.19));
      }
      line(c, k, i % 2 ? '#93ffef' : '#3be5fe', i % 2 ? 3.5 : 2.4);
      dot(c, -29, 71, 4.1, ice);
      dot(c, -14, 61, 2.1, ice);
    });
  }
  for (let i = 0; i < 3; i++)
    pose(c, 0, 0, (i * TAU) / 3, 1, 1, () => {
      path(c, 'M0 0Q-26 7 -39 -16Q-24 0 -7 -8L16 -14Z', '#edffff');
    });
  glow(c, 0, 0, 51, '#67fbfd', 0.69);
  dot(c, 0, 0, 12, halo(c, 0, 0, 14, '#ffffff', '#ffffff', '#92fdf1', '#51d3fb'));
  glint(c, 0, 0, 36);
}

function glass(c) {
  path(
    c,
    'M-92 -18Q-79 -84 -9 -94Q21 -93 20 -77C31 -41 -71 3 -92 -18Z',
    grad(c, -72, -88, -36, -16, '#f9ffffce', '#8deeff71', '#b4edff0a'),
  );
  line(c, 'M-94 -24Q-76 -84 -19 -95M-6 -96L11 -96M62 64Q78 52 89 26', '#dffff8', 4.8);
  star(c, 52, 54, 10, ice);
  glint(c, -56, -72, 20);
  glint(c, 83, 29, 11);
}

// A small bronze carillon with a star in each field of violet enamel.
function bell(c) {
  sides(c, 0, () => {
    const streamer =
      'M16 -108C67 -156 128 -112 146 -153Q159 -75 88 -66Q137 -68 150 -21Q118 -48 104 -18Q104 -40 75 -37L57 23L29 -8Z';
    path(
      c,
      streamer,
      grad(c, 84, -142, 94, -37, '#e7cef9', '#9551cf', '#48135d', '#c064b3', '#591660'),
      dark,
      7,
    );
    path(c, 'M40 -97Q84 -111 99 -89Q74 -101 65 -81ZM95 -69Q120 -67 120 -86Q105 -78 85 -85Z', '#541454');
    line(c, 'M81 -54L102 -46M121 -124Q135 -131 139 -147', '#d9a8ff', 3.4);
    line(c, 'M23 -96Q63 -128 102 -118Q129 -116 141 -139M90 -60Q123 -67 141 -32', brass, 4);
    path(c, 'M86 -87Q116 -83 127 -114L95 -105Z', '#cb6bcb');
    star(c, 119, -100, 9, pearl, 4);
  });
  dot(c, 0, -144, 28, null, dark, 28);
  dot(c, 0, -144, 28, null, gilt(c, -29, -174, 16, -113), 17);
  line(c, 'M-27 -150Q-21 -178 7 -172', pearl, 4);
  path(c, 'M-45 -84L-39 -123L-20 -129L0 -115L23 -132L45 -118L47 -84Z', bronze(c, -45, 47), dark, 6);
  oval(c, 0, -106, 55, 17, bronze(c, -55, 55), dark, 5);
  const skirt =
    'M-153 90C-149 53 -103 53 -101 -24Q-99 -89 -39 -98L-10 -102L40 -98Q97 -83 102 -23Q106 46 153 89Q65 139 -3 119Q-124 118 -153 90Z';
  path(c, skirt, bronze(c, -130, 137), dark, 8);
  clip(c, skirt, () => {
    path(
      c,
      'M-118 31Q-94 -97 -20 -86Q-66 -49 -55 67L-122 69Z',
      grad(c, -112, -56, -58, -31, '#894431', '#fb9b31', '#ffe177', '#fff4ba', '#ffc757'),
    );
    path(c, 'M47 -86Q89 -61 91 -26Q86 26 132 72L89 64Q61 31 68 3Q67 -62 47 -86', '#59122e69');
    path(
      c,
      'M-125 -20Q-94 -97 6 -91Q98 -90 123 -19Q25 -69 -125 -20Z',
      grad(c, -86, -86, 64, -50, '#e77836', '#ffef99', '#fec84b', '#bb5022', '#923440'),
    );
    line(c, 'M-83 -56Q-41 -96 3 -91Q44 -93 84 -55', '#84303675', 4.5);
    line(c, 'M-89 -49Q-51 -86 9 -87Q45 -88 74 -60', '#fff39b9f', 2.2);
    line(c, 'M-135 -3Q0 -77 135 -4', copper, 26);
    line(c, 'M-135 -4Q0 -78 135 -6', brass, 18);
    line(c, 'M-135 -10Q0 -84 135 -11', '#fff1a4', 5);
    const robe = 'M-117 -29Q0 -64 117 -29L135 47Q0 3 -134 47Z';
    path(c, robe, enamel(c, -102, 108), copper, 5);
    line(c, 'M-124 -23Q0 -59 124 -22M-129 40Q0 -3 129 40', '#ffc665', 4);
    for (let i = -2; i <= 2; i++) {
      pose(c, i * 43, -11 + i * i * 3, i * 0.11, 1 - Math.abs(i) * 0.12, 1, () => {
        if (i !== 0) {
          path(c, 'M-18 -16L0 6L17 -16L0 21Z', '#d58e72');
          star(c, 0, -7, 15, '#ffecaf', 4, 0.3);
          dot(c, -19, 7, 3.8, pearl);
        }
      });
    }
    const rng = random(33);
    for (let i = 0; i < 452; i++) {
      const x = rng(-131, 131),
        y = rng(-98, 95),
        w = rng(1, 7);
      oval(c, x, y, w, 0.89, i % 3 ? '#931e2020' : '#fff4b729', null, 0, -0.7);
    }
    sides(c, 0, () => {
      line(c, 'M101 57Q42 46 5 48M120 43Q47 27 3 28', '#81313a', 3.3);
      for (let j = 1; j <= 6; j++) bead(c, j * 17, 37 + j * j * 0.35, 4.6);
      path(c, 'M75 -70Q72 -67 87 -42L59 -56Z', '#ffde75');
      line(c, 'M34 -82Q68 -80 81 -59', '#ffe1a3', 6);
    });
  });
  for (let i = -2; i <= 2; i++) bead(c, i * 21, -77 + i * i * 2, 4.9);
  path(c, 'M0 -63L36 -11L0 41L-35 -11Z', bronze(c, -32, 37), dark, 5.6);
  path(
    c,
    'M0 -51L25 -11L0 26L-25 -11Z',
    halo(c, -9, -18, 36, '#dd87fb', '#9651ce', '#42147c', '#281239'),
    dark,
    3,
  );
  star(c, 0, -12, 28, '#fff6b8');
  dot(c, 0, -12, 6, '#ffffed');
  glow(c, -9, -14, 41, '#ffe766', 0.26);
  const rim = 'M-155 81Q-144 58 -122 51Q-55 27 0 32Q97 29 131 55Q162 75 157 93Q136 144 6 136Q-131 140 -155 81Z';
  path(c, rim, bronze(c, -153, 152), dark, 7);
  line(c, 'M-144 75Q-92 32 4 38Q104 33 141 72', pearl, 5.6);
  oval(c, 0, 94, 153, 43, halo(c, 4, 126, 133, '#ffbc47', '#b24927', '#672539', '#2b122f', dark), dark, 7);
  oval(c, 0, 94, 139, 32, null, '#cb6130', 5);
  path(c, 'M-28 64Q0 56 26 65L21 82Q0 87 -20 82Z', bronze(c, -23, 27), dark, 5);
  oval(c, 0, 78, 22, 10, '#200e2a', copper, 3.9);
  glint(c, -76, -66, 18);
  glint(c, -118, 62, 11);
}

function tongue(c) {
  path(c, 'M-9 -48L9 -48L14 12H-14Z', bronze(c, -13, 15), dark, 4.6);
  oval(c, 0, -41, 14, 6, bronze(c, -14, 14), dark, 3.6);
  line(c, 'M-5 -32L-5 -16', pearl, 2.4);
  dot(c, 0, 12, 31, halo(c, -8, -2, 42, '#fffcd3', '#ffe478', '#ffa124', '#a23225', '#ffb146'), dark, 5);
  line(c, 'M-24 10Q-21 -5 -8 -9M13 30L22 19', pearl, 4.2);
  star(c, 0, 12, 13, '#fff9a7', 4);
}

function lip(c) {
  path(
    c,
    'M-156 -20Q-115 8 0 7Q117 8 156 -18C168 3 146 16 117 21Q4 44 -106 24Q-160 15 -156 -20Z',
    bronze(c, -156, 153),
    dark,
    6,
  );
  line(c, 'M-151 -14Q-75 22 102 2Q129 -1 153 -11', pearl, 4.2);
  line(c, 'M-140 6Q-75 36 96 20M118 15L137 10', copper, 3.3);
  for (let j = -5; j <= 5; j++) bead(c, j * 25, 19 - j * j * 0.45, 3.1);
  glint(c, -95, 7, 13);
}

function shard(c, x, y, angle, w, h, near = false) {
  pose(c, x, y, angle, w / 50, h / 150, () => {
    const stone = 'M-17 1L-30 -43L-19 -105L-1 -150L21 -113L29 -67L16 -43L20 -6L-1 16Z';
    path(c, stone, grad(c, -24, -129, 26, -67, '#d33a43', '#8a2338', '#2a1540', '#141737', '#362043'), dark, 6);
    path(c, 'M-1 -144L-15 -104L-9 -72L3 -106Z', near ? '#fff095' : '#ffc35c');
    path(c, 'M3 -106L15 -115L21 -81L5 -47L-5 -54Z', '#652047');
    path(c, 'M-20 -73L-11 -64L-18 -13L-23 -43Z', '#242450');
    path(c, 'M-3 -132L2 -107L-10 -65L-4 -87L-12 -103Z', '#fd7141');
    line(c, 'M-23 -82L-19 -105L-1 -147L3 -135', '#ff8536', 4);
    line(c, 'M-10 -70L-7 -91L3 -101L1 -118M-8 -90L-16 -96', '#ff6842', 3.3);
    line(c, 'M-10 -52L-5 -65L-7 -50L8 -59L16 -49', '#dd3938', 3.2);
    line(c, 'M-12 -54L-6 -65L-8 -55L-1 -56', '#ffc95a', 2);
    line(c, 'M4 -57L21 -77L6 -46L10 -15', near ? '#88446a' : '#5f386c', 3.5);
    line(c, 'M-2 -10L7 -15L-4 -21', '#92617a', 2.2);
  });
}

// Broken basalt forms a crucible. Narrow facets nearest the fire pick up its heat.
function caldera(c) {
  sides(c, 0, (side) => {
    shard(c, 83, 98, side < 0 ? 0.55 : 0.66, 52, 157);
    shard(c, 76, 105, 0.24, 72, side > 0 ? 197 : 229);
    shard(c, 113, 97, 0.92, 52, 76);
  });
  const rock =
    'M-135 35L-171 43L-161 81L-143 92L-139 123L-99 133L-70 158L-37 156L0 184L40 153L77 154L98 135L146 115L145 88L168 60L152 36Q-25 -6 -135 35Z';
  path(c, rock, grad(c, 13, 35, -14, 180, '#e54525', '#791a40', '#251536', '#121534', '#482646'), dark, 7);
  clip(c, rock, () => {
    sides(c, 0, () => {
      path(c, 'M6 169L42 116L32 76L79 59L62 119L30 147Z', '#662143');
      path(c, 'M63 140L83 101L73 68L118 63L107 103L129 93L123 120Z', '#3c234c');
      path(c, 'M140 107L149 72L111 86L149 47L180 63Z', '#883341');
      line(
        c,
        'M8 144L22 117L17 106L28 82L78 62M21 117L44 107L38 87M71 145L87 113L103 109L112 91M135 107L146 69',
        fire,
        7,
      );
      line(c, 'M18 127L24 118L19 104L34 82L79 63M83 125L88 113L103 109L112 92M136 106L141 88', brass, 3.2);
      line(c, 'M33 140L51 133M106 119L113 110M139 82L143 68', '#2a273c', 5);
    });
  });
  oval(c, 0, 51, 141, 41, '#fa532b', dark, 6);
  oval(c, 0, 49, 126, 34, halo(c, 0, 53, 112, pearl, '#ffce44', '#ff821b', '#ed3f0b', '#b6262c'), brass, 4);
  oval(c, 0, 50, 80, 17, null, '#ffee64', 4.2);
  glow(c, 0, 29, 116, '#ff5b0d', 0.87);
  glow(c, 0, -54, 124, '#ff9859', 0.44);
  for (let i = 0; i < 21; i++) {
    const a = (TAU * i) / 21;
    dot(c, Math.cos(a) * 109, 50 + Math.sin(a) * 26, 2.7, '#fff4c2');
  }
  sides(c, 0, (side) => {
    shard(c, 110, 110, side === 1 ? 0.59 : 0.32, 49, 101, true);
    shard(c, 73, 125, 0.09, 48, side === 1 ? 52 : 63, true);
    path(
      c,
      'M2 91L41 78L79 86L58 109L50 135L28 149Z',
      grad(c, 23, 85, 48, 141, '#fa5423', '#98233f', '#341738', '#141633'),
      dark,
      4,
    );
    line(c, 'M26 92L41 81L60 85', brass, 3.8);
    line(c, 'M63 88L50 104L47 121M50 104L38 98', fire, 5);
    line(c, 'M64 87L51 104L50 112', pearl, 2);
  });
  path(c, 'M0 67L40 102L0 163L-41 102Z', bronze(c, -34, 36), dark, 6);
  path(
    c,
    'M0 79L27 103L0 143L-26 104Z',
    halo(c, -8, 94, 32, '#ffad38', '#f64a23', '#9e1028', '#401338'),
    dark,
    4,
  );
  sides(c, 0, () => {
    line(c, 'M61 84Q102 51 115 79L123 61', brass, 3.5);
    bead(c, 83, 74, 6);
    glint(c, 124, 39, 9);
  });
  star(c, 0, 106, 20, pearl, 4);
  glint(c, 0, 105, 14);
}

function flame(c) {
  const outer =
    'M1 103C-48 109 -97 61 -70 4Q-77 38 -53 36C-81 -45 -12 -42 -20 -93Q23 -67 3 -23C50 -60 22 -95 17 -120Q82 -85 66 -32Q54 0 69 12Q87 -1 83 -27C124 31 79 105 1 103Z';
  path(
    c,
    outer,
    grad(c, 13, -121, -27, 96, '#ffb239', '#ff6529', '#e62220', '#fb3213', '#ffbd1f'),
    '#761635',
    5.5,
  );
  path(
    c,
    'M-62 51Q-35 47 -33 15C-29 -2 5 -11 0 -49Q21 -29 25 -17Q57 -48 42 -82C79 -43 30 5 59 22Q77 38 85 11Q88 95 11 102Q-44 97 -62 51Z',
    grad(c, -16, -52, 10, 109, '#ff8832', '#ffc51a', '#fffd70', '#ff8d0d'),
  );
  line(c, 'M22 -115Q63 -87 60 -49M-51 -19Q-20 -47 -20 -83M67 71Q82 51 84 27', '#ffde65', 4.8);
  const gem = 'M0 94Q-52 90 -40 46Q-30 20 -4 -8L14 -47Q13 -16 38 26Q74 91 0 94Z';
  path(c, gem, halo(c, -11, 53, 64, '#fffef9', '#fffed4', '#ffef6d', '#ffa412', '#ffda19'), '#fff9ba', 5);
  path(c, 'M-12 77L-26 52L-1 7L25 53L8 78Z', '#fffeca');
  star(c, 0, 48, 36, '#ffffff', 4, 0.25);
  glint(c, 0, 41, 20);
  glow(c, 4, 28, 92, '#ffda48', 0.49);
  for (const [x, y, r] of [
    [-71, -52, 8],
    [66, -95, 7],
    [-87, 19, 4],
    [-44, -74, 4],
    [1, -100, 7],
  ]) {
    oval(c, x, y, r * 0.58, r * 1.35, brass, '#95222d', 2, 0.51);
    dot(c, x, y, r * 0.43, pearl);
  }
}

export function buildRelics(add) {
  const plate = make(add);
  const stamp = (id, w, h, paint) => plate(id, w, h, (c) => pose(c, w / 2, h / 2, 0, 1, 1, () => paint(c)));
  stamp('relic1', 384, 384, anemone);
  stamp('petals', 264, 264, heart);
  stamp('pollen', 156, 156, sun);
  stamp('relic2', 384, 384, mirror);
  stamp('vortex', 210, 210, vortex);
  stamp('silvering', 212, 212, glass);
  stamp('relic3', 384, 384, bell);
  stamp('clapper', 80, 106, tongue);
  stamp('bellLip', 330, 76, lip);
  stamp('relic4', 384, 384, caldera);
  stamp('cinder', 220, 260, flame);
}

export function drawRelic(r, zone, x, y, width, t, alpha = 1) {
  const k = width / 384;
  if (zone === 1) {
    const breathe = Math.sin(t * 2.7),
      d = 264 * k * (0.96 + 0.06 * breathe);
    r.draw('relic1', x, y, width, width, -0.042 * Math.sin(t * 1.53), alpha);
    r.draw('petals', x, y, d, d, 0.13 * Math.sin(t * 1.53 + 0.8), alpha);
    const star = 156 * k * (1 + 0.08 * Math.sin(t * 3.1));
    r.draw('pollen', x, y, star, star, 0.083 * breathe, alpha);
  } else if (zone === 2) {
    r.draw('relic2', x, y, width, width, 0, alpha);
    r.draw('vortex', x, y, 210 * k, 210 * k, t * 0.79, alpha);
    r.draw('silvering', x, y, 212 * k, 212 * k, 0, alpha * (0.8 + 0.2 * Math.cos(t * 2.4)));
  } else if (zone === 3) {
    const angle = Math.sin(t * 2.35) * 0.1,
      swing = 0.56 * Math.sin(t * 2.35 - 1.42);
    r.draw('relic3', x, y, width, width, angle, alpha);
    r.draw(
      'clapper',
      x - k * (76 * Math.sin(angle) + 49 * Math.sin(swing)),
      y + k * (76 * Math.cos(angle) + 49 * Math.cos(swing)),
      80 * k,
      106 * k,
      swing,
      alpha,
    );
    r.draw(
      'bellLip',
      x - 117 * k * Math.sin(angle),
      y + 117 * k * Math.cos(angle),
      330 * k,
      76 * k,
      angle,
      alpha,
    );
  } else if (zone === 4) {
    r.draw('relic4', x, y, width, width, 0, alpha);
    const h = (248 + 14 * Math.sin(t * 4.31) + 8 * Math.cos(t * 6.8)) * k;
    r.bend('cinder', x, y + 54 * k - 0.4 * h, 220 * k, h, 0, alpha, 16 * k, 6.4, t * 4.8, true);
  }
}
