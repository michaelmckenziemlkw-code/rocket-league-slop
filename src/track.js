import * as T from 'three'
import { createRibbon } from './drive/ribbon.js'
import { SPA_JOIN, SPA_START, SPA_FINISH, spaProject } from './drive/spa.js'
import sectorShader from './drive/sector.glsl?raw'
import { paint, surface } from './objects.js'
import { meshUniforms } from './fence.js'
import fenceShader from './fence.glsl?raw'
import rings from './drive/rings.glsl?raw'
import pavement from './pavement.glsl?raw'
import finish from './water.glsl?raw'

function startingBoxes() {
  // Two staggered positions per texture cycle. The first is underneath the car.
  return paint(2048, 2048, (g, w, h) => {
    g.scale(w / 16, h / 16)
    g.lineWidth = 0.11
    for (const [x, y] of [
      [8, 5.55],
      [13, 13.55],
    ]) {
      g.strokeStyle = '#eee'
      g.beginPath()
      g.moveTo(x - 1.6, y - 1.8)
      g.lineTo(x - 1.6, y)
      g.lineTo(x + 1.6, y)
      g.lineTo(x + 1.6, y - 1.8)
      g.stroke()
      g.fillStyle = '#ffbb30'
      g.fillRect(x - 1.85, y - 0.07, 0.42, 0.14)
      g.fillRect(x + 1.43, y - 0.07, 0.42, 0.14)
    }
  })
}

export function buildTrack(scene, art, net) {
  const mat = surface(0xa6a6a6, 0.81, 0, {
    map: art.asphalt,
    normalMap: art.granules,
    normalScale: new T.Vector2(0.55, 0.55),
    roughnessMap: art.grip,
  })
  const uniforms = {
    ...meshUniforms(net),
    uWear: { value: art.patches },
    uGrid: { value: startingBoxes() },
    uMirror: { value: null },
    uProject: { value: new T.Matrix4() },
    uTime: { value: 0 },
    uSpa: { value: false },
    uVerge: { value: art.verge },
    uFinish: { value: SPA_FINISH },
    uPlane: { value: new T.Vector4(0, 1, 0, 0) },
    uPad: { value: false },
    uProbe: { value: false },
    uDamp: { value: 0.7 },
    uRain: { value: 0 },
    uVehicleFrame: { value: new T.Matrix4() },
    uAxles: { value: new T.Vector4() },
    uFloor: { value: new T.Vector2() },
    uLights: { value: false },
  }
  const roadMat = mat.clone()
  for (const material of [mat, roadMat]) {
    const sector = material === roadMat
    material.customProgramCacheKey = () => (sector ? 'spa-ribbon' : 'grid')
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        (sector ? 'attribute vec4 lane,margin; varying vec4 vLane,vMargin;\n' : '') +
        'varying vec3 vRoad;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvRoad=(modelMatrix*vec4(position,1.)).xyz;' +
            (sector ? 'vLane=lane;vMargin=margin;' : ''),
        )
      shader.fragmentShader = `
      ${sector ? '#define SECTOR\nvarying vec4 vLane,vMargin; uniform sampler2D uVerge; uniform float uFinish;' : ''}
      uniform vec4 uPlane;
      ${fenceShader}
      varying vec3 vRoad;
      uniform sampler2D uWear,uGrid,uMirror;
      uniform mat4 uProject,uVehicleFrame;
      uniform float uDamp,uRain,uTime;
      uniform bool uProbe, uLights;
      uniform vec4 uAxles;
      uniform vec2 uFloor;
      ${shader.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          sector ? sectorShader : pavement.replace('// RING_MARKS', rings),
        )
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,water*.93));',
        )
        .replace('#include <opaque_fragment>', finish + '\n#include <opaque_fragment>')
    }
  }
  const route = createRibbon(roadMat)
  scene.add(route)
  route.visible = false
  const grid = new T.PlaneGeometry(44, SPA_JOIN - SPA_START).rotateX(-Math.PI / 2)
  const gridUV = grid.attributes.uv
  for (let i = 0; i < gridUV.count; i++) {
    const v = grid.attributes.position
    gridUV.setXY(i, (v.getX(i) - 6) / 3.6, (-v.getZ(i) - (SPA_JOIN + SPA_START) / 2 + 6) / 3.6)
  }
  const geo = new T.PlaneGeometry(44, 650)
  geo.rotateX(-Math.PI / 2)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * 44) / 3.6, (uv.getY(i) * 650) / 3.6)
  }
  const circle = new T.CircleGeometry(101, 192).rotateX(-Math.PI / 2)
  const circleUV = circle.attributes.uv
  for (let i = 0; i < circleUV.count; i++)
    circleUV.setXY(i, (circleUV.getX(i) * 202) / 3.6, (circleUV.getY(i) * 202) / 3.6)
  const track = new T.Mesh(geo, mat)
  track.position.set(-6, 0, -80)
  track.receiveShadow = true
  scene.add(track)
  const mirror = new T.PerspectiveCamera()
  const rt = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
  })
  uniforms.uMirror.value = rt.texture

  const forward = new T.Vector3(),
    normal = new T.Vector3(),
    anchor = new T.Vector3()
  const plane = new T.Plane(),
    clipPlane = new T.Plane(),
    coeff = new T.Vector4(),
    far = new T.Vector4()
  // Fit the mirror to the local banking and grade. Avoid copying terrain
  // below the plane by replacing the near plane of the reflected camera.
  function tangent(camera) {
    normal.set(0, 1, 0)
    anchor.setScalar(0)
    if (route.visible) {
      const p = spaProject(camera.position.x, camera.position.z)
      normal.set(-p.grade * p.dx - p.bank * p.dz, 1, -p.grade * p.dz + p.bank * p.dx).normalize()
      anchor.set(p.x, p.y - p.rise, p.z)
    }
    plane.setFromNormalAndCoplanarPoint(normal, anchor)
    uniforms.uPlane.value.set(...normal, plane.constant)
  }
  function clipReflection() {
    clipPlane.copy(plane).applyMatrix4(mirror.matrixWorldInverse)
    coeff.set(...clipPlane.normal, clipPlane.constant)
    far
      .set(Math.sign(coeff.x), Math.sign(coeff.y), 1, 1)
      .applyMatrix4(mirror.projectionMatrixInverse)
    const length = coeff.dot(far)
    if (length <= 0.00001) return
    coeff.multiplyScalar(2 / length)
    const e = mirror.projectionMatrix.elements
    e[2] = coeff.x
    e[6] = coeff.y
    e[10] = coeff.z + 1
    e[14] = coeff.w
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
  }
  function reflect(renderer, camera) {
    mirror.copy(camera)
    tangent(camera)
    mirror.position.addScaledVector(normal, -2 * plane.distanceToPoint(camera.position))
    camera.getWorldDirection(forward)
    forward.reflect(normal)
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    mirror.up.reflect(normal)
    mirror.lookAt(forward.add(mirror.position))
    mirror.updateMatrixWorld()
    if (route.visible) clipReflection()
    uniforms.uProject.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const previous = renderer.getRenderTarget()
    const show = route.visible
    track.visible = route.visible = false
    renderer.setRenderTarget(rt)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(previous)
    route.visible = show
    track.visible = true
  }
  return {
    uniforms,
    rt,
    reflect,
    pad(enabled, spa = false) {
      uniforms.uSpa.value = route.visible = spa
      uniforms.uPad.value = enabled
      track.geometry = enabled ? circle : spa ? grid : geo
      track.position.set(
        enabled ? 0 : -6,
        0,
        enabled ? 0 : spa ? (SPA_JOIN + SPA_START) / 2 - 6 : -80,
      )
    },
  }
}
