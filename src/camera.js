import * as T from 'three'

export const views = [
  ['Стартовая решётка', [3.63, 1.36, 6.42], [0, 0.61, 0], 34],
  ['Оптика', [2.76, 0.86, 3.8], [0.48, 0.61, 1.17], 29],
  ['Профиль', [7.28, 1.18, 0.19], [0, 0.85, 0.05], 29],
  ['Вид сзади', [4.44, 1.19, -5.27], [0, 0.93, 0], 32],
  ['Трибуны', [-4.34, 1.51, 6.48], [0, 1.21, 0], 36],
  ['Панорама', [1.7, 6.4, 14], [0, 1.86, -6], 48],
]
const { clamp, lerp, degToRad } = T.MathUtils
const forward = new T.Vector3(),
  right = new T.Vector3(),
  up = new T.Vector3(0, 1, 0)
const movement = new T.Vector3()

export function cameraRig(camera, canvas, onChange) {
  const center = new T.Vector3(),
    sphere = new T.Spherical(),
    pointers = new Map(),
    keys = new Set()
  let selected = 0,
    flight = false,
    orbit = false,
    travel = null,
    focal = 32,
    dirty = true
  function pose(index) {
    const [, eye, aim, fov] = views[index]
    const focus = new T.Vector3(...aim)
    const polar = new T.Spherical().setFromVector3(new T.Vector3(...eye).sub(focus))
    return { focus, polar, fov }
  }
  function place() {
    camera.position.setFromSpherical(sphere).add(center)
    if (!flight) camera.position.y = Math.max(0.16, camera.position.y)
    camera.lookAt(center)
    camera.fov = Math.min(
      89,
      (2 * Math.atan(Math.tan(degToRad(focal) / 2) * Math.max(1, 1.52 / camera.aspect)) * 180) /
        Math.PI,
    )
    camera.updateProjectionMatrix()
    dirty = true
  }
  function notify() {
    onChange({ selected, flight, orbit, focal })
  }
  function preset(index, animate = true) {
    selected = (index + views.length) % views.length
    const to = pose(selected)
    flight = orbit = false
    keys.clear()
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Interpolate around the car. A straight line between opposite cameras
      // would pass through the bodywork.
      const offset = to.polar.theta - sphere.theta
      to.polar.theta = sphere.theta + Math.atan2(Math.sin(offset), Math.cos(offset))
      travel = { from: { focus: center.clone(), polar: sphere.clone(), fov: focal }, to, t: 0 }
    } else {
      travel = null
      sphere.copy(to.polar)
      center.copy(to.focus)
      focal = to.fov
      place()
    }
    notify()
  }
  function toggleFlight() {
    if (flight) {
      preset(selected, false)
      return
    }
    flight = true
    orbit = false
    travel = null
    sphere.setFromVector3(camera.position.clone().sub(center))
    notify()
  }
  function toggleOrbit() {
    if (orbit) {
      orbit = false
      notify()
      return
    }
    if (flight || selected !== 0) preset(0, false)
    travel = null
    orbit = true
    notify()
  }
  function cancel() {
    if (travel || orbit) {
      travel = null
      orbit = false
      notify()
    }
  }
  function zoom(factor) {
    cancel()
    if (flight) {
      camera.getWorldDirection(forward)
      center.addScaledVector(forward, clamp((1 - factor) * 5, -4, 4))
      place()
      limitFlight()
    } else {
      sphere.radius = clamp(sphere.radius * factor, 2.52, center.z < -1 ? 29 : 15)
      place()
    }
  }
  function limitFlight() {
    const p = camera.position
    const x = clamp(p.x, -21, 23),
      y = clamp(p.y, 0.16, 39),
      z = clamp(p.z, -335, 155)
    center.add(movement.set(x - p.x, y - p.y, z - p.z))
    camera.position.set(x, y, z)
  }
  function drag(dx, dy) {
    cancel()
    const delta = Math.PI / Math.max(300, canvas.clientHeight)
    const anchor = camera.position.clone()
    sphere.theta -= dx * delta
    sphere.phi = clamp(sphere.phi - dy * delta, 0.022, flight ? 3.12 : Math.PI * 0.56)
    if (flight) center.copy(anchor).sub(forward.setFromSpherical(sphere))
    place()
  }
  function span() {
    const [a, b] = pointers.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  })
  canvas.addEventListener('pointermove', (e) => {
    const point = pointers.get(e.pointerId)
    if (!point) return
    const prev = pointers.size === 2 ? span() : 0,
      dx = e.clientX - point.x,
      dy = e.clientY - point.y
    point.x = e.clientX
    point.y = e.clientY
    if (prev) zoom(prev / span())
    else drag(dx, dy)
  })
  canvas.addEventListener('lostpointercapture', (e) => pointers.delete(e.pointerId))
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(clamp(e.deltaY * 0.0011, -0.38, 0.38)))
    },
    { passive: false },
  )
  function clear() {
    keys.clear()
    pointers.clear()
  }
  window.addEventListener('blur', clear)
  const moveCodes = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyE', 'KeyQ', 'ShiftLeft', 'ShiftRight']
  function button(key, value) {
    if (!moveCodes.includes(key)) return
    if (value) {
      if (!flight && !key.startsWith('Shift')) toggleFlight()
      keys.add(key)
    } else keys.delete(key)
  }
  function update(dt) {
    if (travel) {
      const { from, to } = travel
      travel.t = Math.min(1, travel.t + dt * 1.1)
      const t = travel.t ** 2 * (3 - 2 * travel.t)
      center.lerpVectors(from.focus, to.focus, t)
      for (const k of ['radius', 'theta', 'phi']) sphere[k] = lerp(from.polar[k], to.polar[k], t)
      focal = lerp(from.fov, to.fov, t)
      place()
      if (t === 1) {
        travel = null
        notify()
      }
    }
    if (flight && keys.size) {
      const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
      camera.getWorldDirection(forward)
      right.crossVectors(forward, up).normalize()
      movement
        .copy(forward)
        .multiplyScalar(axis('KeyW', 'KeyS'))
        .addScaledVector(right, axis('KeyD', 'KeyA'))
      movement.y += axis('KeyE', 'KeyQ')
      center.addScaledVector(
        movement.normalize(),
        dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 43 : 6),
      )
      place()
      limitFlight()
    }
    if (orbit) {
      sphere.theta += 0.165 * dt
      place()
    }
    const needsRender = dirty
    dirty = false
    return needsRender
  }
  return {
    preset,
    toggleFlight,
    toggleOrbit,
    button,
    clear,
    update,
    resize: place,
    stop: cancel,
    next: (i) => preset(selected + i),
    get free() {
      return flight
    },
    get focus() {
      return flight ? 0 : camera.position.distanceTo(center)
    },
    fov: (v) => {
      cancel()
      focal = v
      place()
    },
  }
}
