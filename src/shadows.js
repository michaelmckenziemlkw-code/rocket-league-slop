import * as T from 'three'

// Light 0 covers the whole pit straight. Light 1 only supplies the detail
// map. Both see the same sun, so shade the surface once, even in the overlap.
const directSun = /* glsl */ `
#if defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[0], directLight );
  if ( directLight.visible && receiveShadow ) {
    float detail = 1. - smoothstep(13., 21., length(vViewPosition));
    float visibility = 0.;
    if (detail < 1.) {
      DirectionalLightShadow s = directionalLightShadows[0];
      visibility += (1. - detail) * getShadow(directionalShadowMap[0], s.shadowMapSize,
        s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[0]);
    }
    if (detail > 0.) {
      DirectionalLightShadow s = directionalLightShadows[1];
      visibility += detail * getShadow(directionalShadowMap[1], s.shadowMapSize,
        s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[1]);
    }
    #ifdef TRACK_FENCE
      visibility *= meshTransmission(vRoad, directLight.direction * mat3(viewMatrix));
    #endif
    directLight.color *= visibility;
  }
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
`

// Scope the replacement to receivers in this scene. Preserve Three's point,
// spot and indirect lighting and any existing paint, asphalt or fog shaders.
const chunk = T.ShaderChunk.lights_fragment_begin
const start = chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 )')
const end = chunk.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )', start)
if (start < 0 || end < 0) throw Error('Unsupported Three.js lighting chunk')
const blended =
  chunk.slice(0, start) +
  `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2 && NUM_DIR_LIGHTS == 2
${directSun}
#else
${chunk.slice(start, end)}
#endif
` +
  chunk.slice(end)

const patched = new WeakSet()
function blend(material) {
  if (
    patched.has(material) ||
    (!material.isMeshStandardMaterial && !material.isMeshLambertMaterial)
  )
    return
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      blended,
    )
  }
  material.customProgramCacheKey = () => key + '-straight-shadows'
  patched.add(material)
}

function fit(shadow, width, height, depth) {
  const camera = shadow.camera
  Object.assign(camera, {
    left: -width / 2,
    right: width / 2,
    top: height / 2,
    bottom: -height / 2,
    near: 0.25,
    far: depth,
  })
  camera.updateProjectionMatrix()
}

function resize(shadow, w, h) {
  if (shadow.mapSize.x === w && shadow.mapSize.y === h) return false
  shadow.map?.dispose()
  shadow.map = null
  shadow.mapSize.set(w, h)
  return true
}

export function circuitShadows(scene, renderer) {
  const sun = new T.DirectionalLight()
  const detail = new T.DirectionalLight(0xffffff, 0)
  const wide = sun.shadow,
    close = detail.shadow
  scene.traverse((o) => {
    if (o.isMesh && o.receiveShadow) {
      if (Array.isArray(o.material)) o.material.forEach(blend)
      else blend(o.material)
    }
  })
  for (const light of [sun, detail]) {
    light.castShadow = true
    light.shadow.autoUpdate = false
    scene.add(light, light.target)
  }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  sun.target.position.set(-5, 7, -80)
  // Project world Z along the long axis of the rectangular depth texture.
  wide.camera.up.set(0, 0, 1)
  wide.bias = -0.000035
  fit(close, 60, 60, 200)
  close.bias = -0.00012
  close.radius = 2
  const direction = new T.Vector3()
  const cell = new T.Vector3(Infinity, Infinity, Infinity)
  const center = new T.Vector3()
  const right = new T.Vector3(),
    up = new T.Vector3()
  function invalidate() {
    renderer.shadowMap.needsUpdate = wide.needsUpdate = close.needsUpdate = true
  }
  let onSector = false,
    requested = 2048
  const farCell = new T.Vector3()
  function configure(size) {
    requested = size
    const limit = renderer.capabilities.maxTextureSize
    const px = Math.min(size, limit)
    const changed = resize(close, px, px)
    const farChanged = resize(
      wide,
      Math.min(limit, onSector ? size : Math.max(512, size / 4)),
      Math.min(limit, onSector ? size : size * 2),
    )
    if (changed || farChanged) {
      close.normalBias = 0.018 * Math.sqrt(2048 / px)
      // Three scales its PCF kernel by width on both axes. Keep it under
      // one texel along the straight so 8 cm fence posts remain distinct.
      wide.radius = (0.7 * wide.mapSize.x) / wide.mapSize.y
      wide.normalBias = 0.055 * Math.sqrt(4096 / wide.mapSize.y)
      cell.setScalar(Infinity)
      invalidate()
    }
  }
  function follow(position) {
    if (onSector && farCell.distanceToSquared(position) > 48 * 48) {
      // Move the wide cascade only in full shadow texels to keep the
      // roadside stationary as the car descends into the valley.
      farCell.copy(position)
      const pixel = 504 / wide.mapSize.x
      const x = position.dot(right),
        y = position.dot(up)
      sun.target.position
        .copy(position)
        .addScaledVector(right, Math.round(x / pixel) * pixel - x)
        .addScaledVector(up, Math.round(y / pixel) * pixel - y)
      sun.position.copy(direction).multiplyScalar(430).add(sun.target.position)
      renderer.shadowMap.needsUpdate = wide.needsUpdate = true
    }
    // A little hysteresis avoids rebuilding a 4K map during an orbit or
    // when hovering at a cell boundary. The 21 m blend fits with 1 m spare.
    if (cell.distanceToSquared(position) <= 64) return
    center
      .copy(position)
      .multiplyScalar(1 / 8)
      .round()
      .multiplyScalar(8)
    cell.copy(center)
    const texel = 60 / close.mapSize.x
    for (const axis of [right, up]) {
      const d = center.dot(axis)
      center.addScaledVector(axis, Math.round(d / texel) * texel - d)
    }
    detail.target.position.copy(center)
    detail.position.copy(direction).multiplyScalar(100).add(center)
    renderer.shadowMap.needsUpdate = close.needsUpdate = true
  }
  function select(dir, pad = false, sector = false) {
    if (onSector !== sector) {
      onSector = sector
      configure(requested)
    }
    farCell.setScalar(Infinity)
    wide.camera.up.set(0, sector ? 1 : 0, sector ? 0 : 1)
    direction.copy(dir)
    right.crossVectors(detail.shadow.camera.up, dir).normalize()
    up.crossVectors(dir, right)
    const length = 650 * Math.hypot(dir.x, dir.y) + 82 * Math.abs(dir.z) + 12
    if (pad) sun.target.position.set(0, 6, 0)
    else sun.target.position.set(-5, 7, -80)
    fit(wide, sector ? 504 : pad ? 264 : 96, sector ? 504 : pad ? 264 : length, 860)
    sun.position.copy(dir).multiplyScalar(430).add(sun.target.position)
    cell.setScalar(Infinity)
    follow(center.setScalar(0))
    invalidate()
  }
  return {
    sun,
    detail,
    select,
    configure,
    follow,
    invalidate,
    moved() {
      renderer.shadowMap.needsUpdate = close.needsUpdate = true
    },
  }
}
