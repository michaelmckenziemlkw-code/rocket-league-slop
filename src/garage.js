import * as T from 'three';
import { model } from './vehicle-art.js';
import { box, dispose, PI } from './shapes.js';
export function garage(host) {
  const canvas = document.createElement('canvas');
  host.append(canvas);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 0.05, 60);
  scene.background = new T.Color(0x151d27);
  const floor = new T.MeshStandardMaterial({
    color: 0x263344,
    metalness: 0.64,
    roughness: 0.36,
    transparent: true,
    opacity: 0.81,
  });
  box(scene, floor, 0, -0.015, 0, 38, 0.024, 38);
  for (const s of [-1, 1]) {
    const lamp = new T.DirectionalLight(s < 0 ? 0xc1dbff : 0xffe6d3, 3);
    lamp.position.set(s * 4, 4, s * 6);
    scene.add(lamp);
  }
  scene.add(new T.HemisphereLight(0xfffaff, 0x697698, 1));
  const line = new T.MeshBasicMaterial({ color: 0xc2fa5c });
  const ring = new T.Mesh(new T.RingGeometry(3.21, 3.226, 160), line);
  ring.rotation.x = -PI / 2;
  scene.add(ring);
  for (let i = 0; i < 48; i++) {
    const a = (i / 24) * PI;
    const p = new T.Group();
    p.rotation.y = a;
    box(p, i % 12 === 0 ? line : 0x768076, 0, 0.001, 3.33, 0.021, 0.01, i % 12 === 0 ? 0.34 : 0.12);
    scene.add(p);
  }
  for (let i = 0; i < 16; i++) {
    const turn = new T.Group();
    turn.rotation.y = (i * PI) / 8;
    box(turn, 0x27323c, 0, 1, -7, 2.77, 3, 0.1);
    box(turn, new T.MeshBasicMaterial({ color: 0x849ea9 }), 0, 1.52, -6.9, 2.68, 0.041, 0.09);
    scene.add(turn);
  }
  let yaw = 0.77,
    car,
    drag = false;
  canvas.onpointerdown = (e) => {
    drag = true;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag) yaw += e.movementX * 0.015;
  };
  canvas.onlostpointercapture = () => (drag = false);
  return function render(source, env, dt) {
    if (car?.spec !== source.spec || car?.paint !== source.paint) {
      if (car) {
        car.mirror.removeFromParent();
        dispose(car.root);
      }
      car = model(source.spec, source.paint);
      car.flame.visible = false;
      car.cockpit.visible = false;
      car.mirror = car.root.clone(true);
      car.mirror.scale.y = -1;
      scene.add(car.root, car.mirror);
    }
    scene.environment = env;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w * 2 || canvas.height !== h * 2) renderer.setSize(w * 2, h * 2, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!drag) yaw += dt * 0.24;
    const radius = Math.max(6.3, 11.4 / camera.aspect);
    camera.position.set(Math.sin(yaw) * radius, 2.06, -Math.cos(yaw) * radius);
    camera.lookAt(0, 0.54, 0);
    renderer.render(scene, camera);
  };
}
