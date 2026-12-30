import { createPlates } from './paint.js';
import { buildSub } from './sub.js';
import { buildAngler } from './angler.js';
import { buildJelly } from './jelly.js';
import { buildStar } from './star.js';
import { buildBeacon } from './beacon.js';

export { paints, drawSub } from './sub.js';
export { drawAngler } from './angler.js';
export { drawJelly } from './jelly.js';
export { drawStar } from './star.js';
export { drawBeacon } from './beacon.js';

export function buildActors(add) {
  const plate = createPlates(add);
  buildSub(plate);
  buildAngler(plate);
  buildJelly(plate);
  buildStar(plate);
  buildBeacon(plate);
}
