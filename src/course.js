import { CatmullRomCurve3, Vector3 } from 'three';

const points = [[0, 24], [0, -70], [40, -149], [123, -175], [185, -137], [185, -78],
  [132, -42], [118, 13], [174, 80], [153, 158], [68, 195], [-27, 191], [-110, 153],
  [-168, 75], [-171, -25], [-147, -87], [-111, -84], [-88, -38], [-90, 41], [-54, 77], [-9, 67]];
const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal');
curve.arcLengthDivisions = 5000;
export const lapLength = curve.getLength();
const count = Math.ceil(lapLength / 2);
const cell = 26;
const buckets = new Map();
const key = (x, z) => x * 32768 + z;

export const samples = Array.from({ length: count }, (_, index) => {
  const point = curve.getPointAt(index / count);
  const tangent = curve.getTangentAt(index / count);
  return { x: point.x, z: point.z, nx: -tangent.z, nz: tangent.x, heading: Math.atan2(tangent.x, -tangent.z), index };
});

for (const p of samples) {
  const bx = Math.floor(p.x / cell);
  const bz = Math.floor(p.z / cell);
  for (let x = bx - 1; x <= bx + 1; x++) {
    for (let z = bz - 1; z <= bz + 1; z++) {
      const id = key(x, z);
      if (!buckets.has(id)) buckets.set(id, []);
      buckets.get(id).push(p);
    }
  }
}

const asphalt = { grip: 1, drag: .014 };
const curb = { grip: .84, drag: .028 };
const grass = { grip: .46, drag: .105 };

export function nearest(x, z, fallback = true) {
  const local = buckets.get(key(Math.floor(x / cell), Math.floor(z / cell)));
  let distance = Infinity;
  let point;
  for (const sample of local ?? (fallback ? samples : [])) {
    const squared = (x - sample.x) ** 2 + (z - sample.z) ** 2;
    if (squared < distance) {
      distance = squared;
      point = sample;
    }
  }
  return { point, distance: Math.sqrt(distance) };
}

export const roadHalfWidth = 5.8;
export const wallDistance = 12;
export const start = samples[11];
export const finishOffset = 4;
export const finish = samples[start.index + finishOffset];
export const course = {
  surface(x, z) {
    const { distance } = nearest(x, z, false);
    return distance < roadHalfWidth ? asphalt : distance < roadHalfWidth + .85 ? curb : grass;
  },
  constrain(car) {
    const { point } = nearest(car.x, car.z);
    const distance = (car.x - point.x) * point.nx + (car.z - point.z) * point.nz;
    const headingDifference = car.heading - point.heading;
    const limit = wallDistance - (car.spec.width * Math.abs(Math.cos(headingDifference)) +
      car.spec.length * Math.abs(Math.sin(headingDifference))) / 2;
    if (Math.abs(distance) <= limit) return;
    const side = Math.sign(distance);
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
