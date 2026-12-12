import { arrival } from './arrival.js';
import { effects } from './effects.js';
import { garage } from './garage.js';
import { optics } from './optics.js';
import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { circuit, mountains } from './circuit-art.js';
import { model } from './vehicle-art.js';
import { dispose } from './shapes.js';
import { nearest, elevation, trackId, barrierDistance } from './course.js';
import { interpolate } from './network-state.js';
export function createView(canvas, prefs) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.065, 920);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const hemi = new T.HemisphereLight(0xfffaff, 0x897574, 1.12);
  const sun = new T.DirectionalLight(0xffe6c6, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 220 });
  sun.shadow.normalBias = 0.036;
  sun.shadow.bias = -0.0002;
  const hills = mountains();
  scene.add(hemi, sun, sun.target, hills);
  const textures = {},
    vehicles = new Map();
  const compose = optics(renderer),
    fx = effects(scene),
    intro = arrival(canvas);
  let road,
    id,
    heading,
    lighting,
    show,
    frameTime,
    prevGarage = false;
  function light() {
    lighting = prefs.sunset;
    scene.fog = new T.FogExp2(lighting ? 0xe9a080 : 0xc2def1, 0.00275);
    scene.background = new T.Color(lighting ? 0xefaa82 : 0x9cd6fd);
    hemi.color.set(lighting ? 0x9dbdfd : 0xc4e0ff);
    hemi.intensity = lighting ? 0.65 : 1.13;
    sun.color.set(lighting ? 0xff9654 : 0xffe3bd);
    sun.intensity = lighting ? 3 : 2.33;
    scene.backgroundRotation.y = scene.environmentRotation.y = lighting ? 1.32 : 1.87;
    scene.backgroundIntensity = lighting ? 0.51 : 1.6;
    scene.environmentIntensity = lighting ? 0.54 : 0.49;
    const name = lighting ? 'qwantani_sunset' : 'kloofendal_48d_partly_cloudy';
    textures[name] ??= new HDRLoader().loadAsync('/' + name + '_puresky.hdr');
    textures[name]
      .then((t) => {
        if (name !== (prefs.sunset ? 'qwantani_sunset' : 'kloofendal_48d_partly_cloudy')) return;
        t.mapping = T.EquirectangularReflectionMapping;
        scene.environment = scene.background = t;
        canvas.dataset.light = name;
      })
      .catch(() => {
        canvas.dataset.light = 'fallback';
      });
  }
  function size() {
    renderer.shadowMap.enabled = prefs.quality >= 0.7;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * (prefs.quality ?? 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  size();
  new ResizeObserver(size).observe(canvas);
  function car(key, v) {
    const ghost = key === 'ghost';
    let obj = vehicles.get(key);
    const custom = key === 'me' ? prefs.paint : v.paint;
    const paint = custom ? parseInt(custom.slice(1), 16) : v.spec.paint;
    if (!obj || obj.spec !== v.spec || obj.paint !== paint) {
      if (obj) dispose(obj.root);
      obj = model(v.spec, paint, ghost);
      vehicles.set(key, obj);
      scene.add(obj.root);
    }
    const { root, body, cockpit, flame, lamp, wheels, shadow } = obj;
    root.visible = true;
    const grade = nearest(v.x, v.z).point;
    const pitch = grade.slope * Math.cos(v.heading - grade.heading);
    root.position.set(v.x, elevation(v.x, v.z) + 0.016 + v.airHeight, v.z);
    root.rotation.set(pitch + v.airPitch, -v.heading, v.airRoll, 'YXZ');
    body.rotation.set(v.bodyPitch, 0, v.bodyRoll);
    body.position.y = -(v.heave || 0);
    cockpit.visible = key === 'me' && prefs.cockpit;
    cockpit.rotation.z = -v.steer * 2;
    if (cockpit.visible) obj.instruments(v);
    for (const part of root.children) if (part.userData.interior) part.visible = cockpit.visible;
    lamp.color.set(v.braking ? 0xff2411 : 0x85070a).multiplyScalar(v.braking ? 6 : 1);
    flame.visible = !!v.jet;
    shadow.visible = !ghost && v.airHeight < 0.08;
    wheels.forEach(({ pivot, spin }, i) => {
      pivot.rotation.y = -(v.wheels?.[i].angle ?? (i < 2 ? v.steer : 0));
      if (v.wheels) spin.rotation.x = -v.wheels[i].spin;
      else spin.rotation.x -= (v.speed / v.spec.tire) * frameTime;
      if (key === 'me')
        pivot.position.x =
          ((i % 2 ? 1 : -1) * ((v.spec.track ?? v.spec.width - 0.23) + (i < 2 ? prefs.front : prefs.rear))) /
          2;
    });
    if (key === 'me')
      body.traverse((o) => {
        if (o.userData.window) o.visible = !prefs.cockpit;
      });
    if (ghost)
      root.traverse((o) => {
        if (o.material) o.material.opacity = (1 - prefs.ghostTransparency / 100) * 0.68;
      });
    return pitch;
  }
  function draw(v, others, dt, look = { x: 0, y: 0 }, host) {
    frameTime = dt;
    if (id !== trackId) {
      if (road) dispose(road);
      road = circuit();
      scene.add(road);
      id = trackId;
      heading = v.heading;
    }
    if (lighting !== prefs.sunset) light();
    for (const [k, o] of vehicles)
      if (k !== 'me' && !others.has(k)) {
        dispose(o.root);
        vehicles.delete(k);
      }
    const slope = car('me', v);
    for (const [k, d] of others) {
      if (Math.hypot(d.x - v.x, d.z - v.z) < 390) car(k, d);
      else if (vehicles.has(k)) vehicles.get(k).root.visible = false;
    }
    if (host) {
      show ??= garage(host);
      show(vehicles.get('me'), scene.environment, dt);
      if (prevGarage) return;
    }
    prevGarage = !!host;
    const pos = vehicles.get('me').root.position;
    fx.update(v, dt);
    const speed = Math.min(1, v.speed / 80);
    heading = interpolate(heading, v.heading, 1 - Math.exp(-11 * dt), true);
    const a = (prefs.cockpit ? v.heading : heading) + look.x;
    const sin = Math.sin(a),
      cos = Math.cos(a);
    if (prefs.cockpit) {
      camera.position.set(0, v.spec.body === 'formula' ? 0.957 : 1.085, 0.016);
      vehicles.get('me').root.localToWorld(camera.position);
      camera.quaternion
        .copy(vehicles.get('me').root.quaternion)
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(look.y - 0.084, -look.x, 0, 'YXZ')));
    } else {
      const dist = prefs.distance + prefs.speedPullback * speed;
      camera.position.set(
        pos.x - sin * dist,
        pos.y + 0.81 + dist * 0.212 + Math.sin(look.y) * dist,
        pos.z + cos * dist,
      );
      const edge = nearest(camera.position.x, camera.position.z);
      const { point: p } = edge;
      const lateral = (camera.position.x - p.x) * p.nx + (camera.position.z - p.z) * p.nz;
      // Keep the chase camera inside fencing during a spin or wall contact.
      const overlap = Math.abs(lateral) - barrierDistance(p, Math.sign(lateral)) + 0.38;
      if (overlap > 0) {
        camera.position.x -= p.nx * overlap * Math.sign(lateral);
        camera.position.z -= p.nz * overlap * Math.sign(lateral);
      }
      camera.position.y = Math.max(
        elevation(camera.position.x, camera.position.z) + 0.89,
        camera.position.y - slope * dist * Math.cos(look.x),
      );
      camera.lookAt(pos.x + sin * 3.4, pos.y + 0.77 + slope * 3.4, pos.z - cos * 3.4);
      camera.rotateZ(v.bodyRoll * 0.18);
    }
    camera.fov = (prefs.cockpit ? 78 : 58) + speed * 7;
    intro(camera, v, pos);
    camera.updateProjectionMatrix();
    hills.position.copy(camera.position);
    sun.target.position.copy(pos);
    sun.position.copy(pos).add(lighting ? new T.Vector3(-23, 26, -100) : new T.Vector3(46, 91, -24));
    compose(scene, camera, sun, lighting, prefs.quality);
  }
  return {
    draw,
    camera,
    size,
    reset(a) {
      heading = a;
      fx.clear();
    },
  };
}
