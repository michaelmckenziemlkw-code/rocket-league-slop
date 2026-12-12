import { Vector3 } from 'three';
import { elevation } from './course.js';

export function arrival(canvas) {
  const splash = document.createElement('div');
  splash.id = 'arrival';
  splash.innerHTML =
    '<div><small>APEX　 /　 MOTORSPORT</small><strong>APEX <em>NEXT</em></strong><i></i></div>';
  document.getElementById('app').append(splash);
  let active = true,
    started = 0;
  function end() {
    active = false;
    splash.remove();
    document.body.classList.remove('arriving');
  }
  document.body.classList.add('arriving');
  for (const e of ['pointerdown', 'keydown', 'gamepadconnected'])
    window.addEventListener(e, end, { once: true });
  const timeout = setTimeout(end, 9500);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) end();
  return (camera, v, pos) => {
    if (!active) return;
    if (v.speed > 1) {
      end();
      return;
    }
    if (!canvas.dataset.light) return;
    const now = performance.now();
    if (!started) {
      started = now;
      splash.classList.add('ready');
    }
    const t = Math.min(1, (now - started) / 3400);
    if (t === 1) {
      clearTimeout(timeout);
      end();
      return;
    }
    const blend = t * t * (3 - 2 * t);
    const yaw = v.heading + 2.32 * (1 - blend);
    const d = 4.47 + blend * 1.5;
    const cam = new Vector3(
      pos.x - Math.sin(yaw) * d,
      pos.y + 0.72 + 0.89 * blend,
      pos.z + Math.cos(yaw) * d,
    );
    cam.y = Math.max(cam.y, elevation(cam.x, cam.z) + 0.48);
    const destination = camera.position.clone();
    const rotation = camera.quaternion.clone();
    const late = Math.max(0, (t - 0.54) / 0.46),
      alpha = late * late * (3 - 2 * late);
    camera.position.copy(cam);
    camera.lookAt(pos.x, pos.y + 0.5, pos.z);
    camera.position.lerp(destination, alpha);
    camera.quaternion.slerp(rotation, alpha);
    camera.fov = 47 + (camera.fov - 47) * alpha;
  };
}
