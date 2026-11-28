const dot = (a, b) => a.x * b.x + a.z * b.z;
const cross = (a, b) => a.x * b.z - a.z * b.x;

function footprint(car) {
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  return {
    right: { x: cos, z: sin },
    forward: { x: sin, z: -cos },
    halfWidth: Math.max(car.spec.width, car.frontTrack + .25, car.rearTrack + .25) / 2,
    halfLength: car.spec.length / 2,
  };
}

function radius(box, axis) {
  return box.halfWidth * Math.abs(dot(box.right, axis)) +
    box.halfLength * Math.abs(dot(box.forward, axis));
}

export function vehicleContact(a, b) {
  if (Math.abs(a.airHeight - b.airHeight) > Math.max(a.spec.height, b.spec.height)) return null;
  const offset = { x: b.x - a.x, z: b.z - a.z };
  if (Math.abs(offset.x) > 6 || Math.abs(offset.z) > 6) return null;
  const boxA = footprint(a);
  const boxB = footprint(b);
  let depth = Infinity;
  let normal;
  for (const axis of [boxA.right, boxA.forward, boxB.right, boxB.forward]) {
    const separation = dot(offset, axis);
    const overlap = radius(boxA, axis) + radius(boxB, axis) - Math.abs(separation);
    if (overlap <= 0) return null;
    if (overlap < depth) {
      depth = overlap;
      const sign = separation < 0 ? -1 : 1;
      normal = { x: axis.x * sign, z: axis.z * sign };
    }
  }

  const tangent = { x: -normal.z, z: normal.x };
  const sideA = dot(a, tangent);
  const sideB = dot(b, tangent);
  const spanA = radius(boxA, tangent);
  const spanB = radius(boxB, tangent);
  const along = (Math.max(sideA - spanA, sideB - spanB) + Math.min(sideA + spanA, sideB + spanB)) / 2;
  const across = (dot(a, normal) + radius(boxA, normal) + dot(b, normal) - radius(boxB, normal)) / 2;
  const point = { x: normal.x * across + tangent.x * along, z: normal.z * across + tangent.z * along };
  return { depth, normal, tangent, point };
}

function velocityAt(car, arm) {
  return { x: car.vx - car.yaw * arm.z, z: car.vz + car.yaw * arm.x };
}

export function resolveVehicleContact(a, b) {
  const contact = vehicleContact(a, b);
  if (!contact) return false;
  const { depth, normal, tangent, point } = contact;
  const massA = 1 / a.spec.mass;
  const massB = 1 / b.spec.mass;
  const armA = { x: point.x - a.x, z: point.z - a.z };
  const armB = { x: point.x - b.x, z: point.z - b.z };

  function applyAxisImpulse(axis, restitution, limit = Infinity) {
    const speed = dot(velocityAt(b, armB), axis) - dot(velocityAt(a, armA), axis);
    const liftA = cross(armA, axis);
    const liftB = cross(armB, axis);
    const effectiveMass = massA + massB + liftA ** 2 / a.yawInertia + liftB ** 2 / b.yawInertia;
    const impulse = Math.max(-limit, Math.min(limit, -(1 + restitution) * speed / effectiveMass));
    a.vx -= axis.x * impulse * massA;
    a.vz -= axis.z * impulse * massA;
    b.vx += axis.x * impulse * massB;
    b.vz += axis.z * impulse * massB;
    a.yaw -= liftA * impulse / a.yawInertia;
    b.yaw += liftB * impulse / b.yawInertia;
    return impulse;
  }

  const approach = dot(velocityAt(a, armA), normal) - dot(velocityAt(b, armB), normal);
  if (approach > 0) {
    const impulse = applyAxisImpulse(normal, approach > 1 ? .12 : 0);
    applyAxisImpulse(tangent, 0, impulse * .4);
    if (impulse * massA > .6) a.contactSerial = (a.contactSerial ?? 0) + 1;
    if (impulse * massB > .6) b.contactSerial = (b.contactSerial ?? 0) + 1;
  }

  // Separate overlap without adding velocity, even when two players are already moving apart.
  const separation = Math.max(0, depth - .003) * .8 / (massA + massB);
  a.x -= normal.x * separation * massA;
  a.z -= normal.z * separation * massA;
  b.x += normal.x * separation * massB;
  b.z += normal.z * separation * massB;
  return true;
}
