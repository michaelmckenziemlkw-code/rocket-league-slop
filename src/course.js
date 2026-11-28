import { CatmullRomCurve3, Vector3 } from 'three';
import { spaLayout } from './spa-layout.js';

const blackridge = [[0, 24], [0, -70], [40, -149], [123, -175], [185, -137], [185, -78],
  [132, -42], [118, 13], [174, 80], [153, 158], [68, 195], [-27, 191], [-110, 153],
  [-168, 75], [-171, -25], [-147, -87], [-111, -84], [-88, -38], [-90, 41], [-54, 77], [-9, 67]];

export const tracks = {
  blackridge: { title: 'Blackridge Circuit', mapName: 'BLACKRIDGE', description: 'Горная трасса', wall: 12 },
  spa: { title: 'Spa-Francorchamps', mapName: 'SPA-FRANCORCHAMPS', description: 'Бельгия · Гран-при', wall: 9.6 },
};
export const defaultTrack = 'spa';

const asphalt = { grip: 1, drag: .014 };
const curb = { grip: .84, drag: .028 };
const grass = { grip: .46, drag: .105 };
const cell = 26;
const key = (x, z) => x * 32768 + z;

export const roadHalfWidth = 5.8;
export const finishOffset = 4;

function createCourse(layout, elevated) {
  const curve = new CatmullRomCurve3(layout.map(([x, z, y = 0]) => new Vector3(x, y, z)), true, 'centripetal');
  curve.arcLengthDivisions = elevated ? 16000 : 5000;
  const length = curve.getLength();
  const count = Math.ceil(length / 2);
  const buckets = new Map();
  const points = Array.from({ length: count }, (_, index) => {
    const point = curve.getPointAt(index / count);
    const tangent = curve.getTangentAt(index / count);
    const horizontal = Math.hypot(tangent.x, tangent.z);
    return { x: point.x, y: point.y, z: point.z, nx: -tangent.z / horizontal, nz: tangent.x / horizontal,
      slope: tangent.y / horizontal, heading: Math.atan2(tangent.x, -tangent.z), index };
  });

  for (const point of points) {
    const bx = Math.floor(point.x / cell);
    const bz = Math.floor(point.z / cell);
    for (let x = bx - 1; x <= bx + 1; x++) {
      for (let z = bz - 1; z <= bz + 1; z++) {
        const id = key(x, z);
        if (!buckets.has(id)) buckets.set(id, []);
        buckets.get(id).push(point);
      }
    }
  }

  function nearest(x, z, fallback) {
    const local = buckets.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    let distance = Infinity;
    let point;
    for (const sample of local ?? (fallback ? points : [])) {
      const squared = (x - sample.x) ** 2 + (z - sample.z) ** 2;
      if (squared < distance) {
        distance = squared;
        point = sample;
      }
    }
    return { point, distance: Math.sqrt(distance) };
  }

  const x = points.map(p => p.x);
  const z = points.map(p => p.z);
  const bounds = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
  const start = points[elevated ? count - finishOffset : 11];
  return { length, points, nearest, bounds, start, finish: points[(start.index + finishOffset) % count] };
}

const layouts = new Map([['blackridge', createCourse(blackridge, false)]]);
let current = layouts.get('blackridge');
export let trackId = 'blackridge';
export let samples = current.points;
export let lapLength = current.length;
export let start = current.start;
export let finish = current.finish;
export let trackBounds = current.bounds;
export let wallDistance = tracks.blackridge.wall;

export function runoffWidth(point, side) {
  if (trackId !== 'spa' || side !== -1) return 0;
  // Outside the approach to the first apex of the Bus Stop chicane.
  const rise = Math.max(0, Math.min(1, (point.index - 3286) / 12, (3322 - point.index) / 14));
  return 22 * rise * rise * (3 - 2 * rise);
}

export function barrierDistance(point, side) {
  return wallDistance + runoffWidth(point, side);
}

export function selectTrack(id) {
  if (!Object.hasOwn(tracks, id) || id === trackId) return false;
  if (!layouts.has(id)) layouts.set(id, createCourse(spaLayout, true));
  current = layouts.get(id);
  trackId = id;
  ({ points: samples, length: lapLength, start, finish, bounds: trackBounds } = current);
  wallDistance = tracks[id].wall;
  return true;
}

export function nearest(x, z, fallback = true) {
  return current.nearest(x, z, fallback);
}

export function elevation(x, z) {
  if (trackId === 'blackridge') return 0;
  const { point } = nearest(x, z);
  const distance = (x - point.x) * point.nz - (z - point.z) * point.nx;
  return point.y + point.slope * Math.max(-2, Math.min(2, distance));
}

export const course = {
  surface(x, z) {
    const { point, distance } = nearest(x, z, false);
    if (distance < roadHalfWidth) return asphalt;
    if (distance < roadHalfWidth + .85) return curb;
    const side = point && Math.sign((x - point.x) * point.nx + (z - point.z) * point.nz);
    const runoff = runoffWidth(point, side);
    return runoff > 0 && distance < 7.05 + runoff ? asphalt : grass;
  },
  grade(x, z) {
    return trackId === 'spa' ? nearest(x, z).point : null;
  },
  constrain(car) {
    const { point } = nearest(car.x, car.z);
    const distance = (car.x - point.x) * point.nx + (car.z - point.z) * point.nz;
    const side = Math.sign(distance);
    const headingDifference = car.heading - point.heading;
    const limit = barrierDistance(point, side) - (car.spec.width * Math.abs(Math.cos(headingDifference)) +
      car.spec.length * Math.abs(Math.sin(headingDifference))) / 2;
    if (Math.abs(distance) <= limit) return;
    const push = distance - side * limit;
    car.x -= point.nx * push;
    car.z -= point.nz * push;
    const normalSpeed = (car.vx * point.nx + car.vz * point.nz) * side;
    if (normalSpeed <= 0) return;
    car.vx = car.vx * .92 - normalSpeed * side * point.nx * 1.22;
    car.vz = car.vz * .92 - normalSpeed * side * point.nz * 1.22;
    car.yaw *= .48;
  },
};
