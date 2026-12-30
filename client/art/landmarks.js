import { make } from './optics.js';
import { shell } from './landmarks-shell.js';
import { tide } from './landmarks-tide.js';
import { finish } from './landmarks-relief.js';
import { gardens } from './landmarks-garden.js';
import { scope } from './landmarks-scope.js';
import { choir } from './landmarks-choir.js';
import { forge } from './landmarks-forge.js';

// The index matches the order of the dive sites in shared/design.js.
const scenery = [tide, gardens, scope, choir, forge];
export const landmarks = [
  ...scenery.map((paint, i) => [
    'landmark' + i,
    640,
    640,
    (c) => {
      paint(c);
      finish(c, 7432 + i);
    },
  ]),
  ['shell0', 280, 280, (c) => shell(c, false)],
  ['shell1', 280, 280, (c) => shell(c, true)],
];

export function buildLandmarks(add) {
  const plate = make(add);
  for (const [id, w, h, paint] of landmarks) plate(id, w, h, paint);
}
