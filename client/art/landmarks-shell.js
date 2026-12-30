import { path, dot, oval, glow, glint, grad, halo, clip } from './actors/paint.js';
import { pose, sides, line, star } from './landmarks-relief.js';

const dark = '#391e39',
  ink = '#1d1834',
  warm = '#fff09a',
  white = '#ffffee';

function gilt(c, x, y, u, v) {
  return grad(c, x, y, u, v, '#9b4a2e', '#fff4a8', '#ffb131', '#d2681e', '#783233', '#e98523', '#fff580');
}

function jewel(c, x, y, r) {
  dot(c, x, y, r * 1.35, gilt(c, x - r, y - r, x + r, y + r), dark, r * 0.27);
  dot(
    c,
    x,
    y,
    r,
    halo(c, x - r * 0.27, y - r * 0.31, r * 1.43, white, '#8effff', '#57d0c8', '#177192', '#083247'),
    ink,
    r * 0.19,
  );
  dot(c, x - r * 0.38, y - r * 0.38, r * 0.3, white);
}

function caseHalf(c) {
  // A pair of elaborate spurs and an engraved hinge at the rear.
  sides(c, 140, () => {
    path(c, 'M64 158Q124 120 126 186Q115 169 111 195Q103 167 88 189Z', gilt(c, 77, 155, 109, 184), dark, 4);
    path(c, 'M92 154Q109 148 116 162Q100 154 94 163Z', warm);
    jewel(c, 103, 166, 6.6);
  });
  const shell = 'M28 148Q36 225 116 246L140 254L164 246Q244 225 252 148Z';
  path(c, shell, gilt(c, 140, 159, 138, 248), ink, 5);
  clip(c, shell, () => {
    sides(c, 140, () => {
      path(c, 'M0 177C10 207 64 243 76 236Q46 229 32 189Z', dark);
      path(c, 'M31 193Q52 221 95 226Q65 219 52 185Z', '#ffde79');
      path(c, 'M8 237Q44 239 52 237Q13 226 13 211Z', '#ffdf74');
      path(c, 'M64 184Q67 211 116 214Q101 196 98 181Z', dark);
      line(c, 'M30 190Q53 235 85 228M67 184Q78 209 104 207', warm, 3);
      for (let j = 0; j < 5; j++) dot(c, 49 + j * 8, 215 - 3 * j, 2.3, '#c76922');
    });
  });
  oval(c, 140, 158, 115, 42, gilt(c, 145, 131, 141, 200), ink, 4.9);
  oval(
    c,
    140,
    156,
    104,
    34,
    grad(c, 140, 124, 140, 190, '#341328', '#9c3747', '#fa6849', '#ffb05f'),
    dark,
    3.8,
  );
}

function front(c) {
  path(
    c,
    'M27 156Q37 182 84 173Q108 191 140 181Q172 191 196 173Q243 182 253 156Q246 201 201 199Q162 218 140 212Q118 218 79 199Q34 201 27 156Z',
    gilt(c, 138, 159, 142, 213),
    dark,
    3.8,
  );
  line(c, 'M33 166Q53 181 83 178Q104 192 127 186M153 186Q176 192 197 178Q227 181 247 166', white, 3);
  for (let i = 0; i < 2; i++) {
    pose(c, 140, 0, 0, i === 0 ? 1 : -1, 1, () => {
      jewel(c, 62, 190, 7.2);
      for (let j = 0; j < 5; j++) {
        const x = 27 + j * 7.4,
          y = 198 - 1.6 * j;
        dot(c, x, y, 2.6, white);
      }
    });
  }
  path(c, 'M140 174L168 202L140 235L112 202Z', gilt(c, 117, 185, 158, 221), dark, 4);
  jewel(c, 140, 203, 12);
  star(c, 140, 203, 8.5, white);
  glint(c, 117, 190, 10);
  glint(c, 209, 176, 14);
}

function pearl(c) {
  glow(c, 140, 142, 86, '#fffa8b', 0.86);
  dot(
    c,
    140,
    151,
    47,
    halo(c, 128, 135, 62, '#fffffd', '#fffaec', '#ffe5f0', '#d3c4f6', '#b0e1ff', '#5ca2c8'),
    warm,
    3,
  );
  path(
    c,
    'M98 158Q113 181 136 181Q171 178 184 142Q185 181 143 193Q107 188 98 158',
    grad(c, 112, 146, 153, 196, '#ffc5865c', '#fffbbcb0', '#9bedff8c'),
  );
  line(c, 'M177 133Q175 126 168 120M101 149Q102 137 108 129', white, 2.3);
  oval(c, 121, 122, 12, 6, white, null, 0, -0.5);
  glint(c, 111, 125, 13);
  for (const x of [115, 164]) {
    oval(c, x, 151, 5.5, 7.4, grad(c, x, 145, x, 158, ink, '#4e204a', '#ab4e86'), dark, 1);
    dot(c, x + 1.6, 148, 2.5, white);
    glow(c, x - 1, 161, 9, '#ff8895', 0.67);
  }
  path(c, 'M132 153Q140 160 148 153Q142 169 132 153', '#b85b65', dark, 2.6);
  star(c, 140, 128, 9, '#f9b23a');
  glint(c, 140, 128, 5);
}

function open(c) {
  const outer =
    'M72 173Q41 155 43 138Q0 118 36 96Q12 61 66 64Q64 18 105 36Q140 -7 175 36Q216 18 214 64Q268 61 244 96Q280 118 237 138Q239 155 208 173Z';
  path(c, outer, gilt(c, 127, 7, 143, 161), ink, 5);
  clip(c, outer, () => {
    const inner =
      'M80 169Q51 151 52 133Q17 120 49 97Q33 74 75 74Q71 36 109 48Q140 9 171 48Q209 36 205 74Q247 74 231 97Q263 120 228 133Q229 151 200 169Z';
    path(c, inner, halo(c, 140, 155, 131, '#8a255c', '#e14675', '#ffa178', '#fffcc2', '#ffc14d'), dark, 2.8);
    clip(c, inner, () => {
      const curves = [
        'M97 30Q117 87 132 165',
        'M62 50Q113 112 126 173',
        'M27 82Q69 93 118 173',
        'M37 129Q84 127 104 164',
      ];
      sides(c, 140, () => {
        pose(c, -140, 0, 0, 1, 1, () => {
          for (const d of curves) {
            line(c, d, '#9e30597d', 12);
            line(c, d, '#ffaf3d', 6);
            line(c, d, warm, 2.2);
          }
          path(c, 'M117 53Q138 40 158 50L140 105Z', '#ffffcdc4');
          for (const [x, y, s] of [
            [119, 57, 3],
            [92, 73, 4],
            [100, 89, 2],
            [68, 96, 5],
            [79, 110, 3],
            [61, 117, 2],
          ]) {
            dot(c, x, y, s, '#fff5b1');
            dot(c, x - 1, y - 1, s * 0.6, white);
          }
        });
      });
    });
    path(c, 'M108 45Q138 5 171 44Q139 24 108 45', white);
  });
  sides(c, 140, () => {
    line(c, 'M34 38Q69 21 68 64Q110 61 107 88', warm, 4.1);
    jewel(c, 72, 65, 6);
    jewel(c, 103, 99, 4);
  });
  jewel(c, 140, 30, 9);
  glint(c, 153, 28, 12);
}

function closed(c) {
  const hood =
    'M26 160C24 125 46 95 78 94Q89 69 113 76Q142 53 167 76Q192 69 202 94C234 95 256 125 254 160Q225 181 199 174Q173 192 142 184Q109 192 81 174Q53 181 26 160';
  path(c, hood, grad(c, 132, 73, 148, 183, '#ffda56', '#fff9b3', '#ffc741', '#e48b22', '#af5020'), ink, 5);
  clip(c, hood, () => {
    sides(c, 140, () => {
      path(c, 'M27 69Q35 99 32 184Q22 185 0 174Q27 154 27 69', '#e27a26');
      path(c, 'M55 84Q66 132 59 176Q49 164 46 121Q39 81 28 79Z', '#ffed7d');
      path(c, 'M64 96Q95 124 79 176Q98 164 96 138Q98 107 64 96Z', '#fff6a2');
      line(c, 'M30 77Q60 108 56 177M74 91Q110 132 99 171', '#9a4c29', 5.5);
      line(c, 'M33 75Q64 108 60 177M76 90Q115 132 103 172', warm, 3);
      path(c, 'M40 143Q59 152 67 135Q51 144 40 143', dark, dark, 3.2);
      line(c, 'M63 140L73 140M62 137L68 132', dark, 2.6);
      glow(c, 65, 153, 15, '#ed5731', 0.83);
      path(c, 'M59 155l3 -4M66 155l3 -4', null, '#f3914f', 2);
      line(c, 'M19 97Q29 98 31 104M70 110Q91 123 88 148', white, 4.2);
      for (let j = 0; j < 3; j++) dot(c, 24 - j * 2, 114 + j * 15, 2.5, warm);
    });
    path(c, 'M126 152Q134 158 140 152Q146 158 154 152', null, dark, 3.6);
    line(c, 'M45 115Q70 90 81 101M114 85Q151 63 170 87', white, 4.8);
  });
  jewel(c, 140, 102, 12.4);
  glint(c, 135, 95, 10);
  glint(c, 80, 97, 11);
}

export function shell(c, awake) {
  caseHalf(c);
  if (awake) {
    open(c);
    pearl(c);
  } else closed(c);
  front(c);
}
