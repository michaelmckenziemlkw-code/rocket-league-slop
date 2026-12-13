import * as T from 'three'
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
    uPad: { value: false },
    uProbe: { value: false },
    uDamp: { value: 0.7 },
    uRain: { value: 0 },
    uVehicleFrame: { value: new T.Matrix4() },
    uAxles: { value: new T.Vector4() },
    uFloor: { value: new T.Vector2() },
    uLights: { value: false },
  }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'varying vec3 vRoad;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRoad=(modelMatrix*vec4(position,1.)).xyz;',
      )
    shader.fragmentShader = `
      ${fenceShader}
      varying vec3 vRoad;
      uniform sampler2D uWear,uGrid,uMirror;
      uniform mat4 uProject,uVehicleFrame;
      uniform float uDamp,uRain,uTime;
      uniform bool uProbe, uLights;
      uniform vec4 uAxles;
      uniform vec2 uFloor;
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', pavement.replace('// RING_MARKS', rings))
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,water*.93));',
      )
      .replace('#include <opaque_fragment>', finish + '\n#include <opaque_fragment>')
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

  const forward = new T.Vector3()
  function reflect(renderer, camera) {
    mirror.copy(camera)
    mirror.position.y *= -1
    camera.getWorldDirection(forward)
    forward.y *= -1
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    mirror.up.y *= -1
    mirror.lookAt(forward.add(mirror.position))
    mirror.updateMatrixWorld()
    uniforms.uProject.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const previous = renderer.getRenderTarget()
    track.visible = false
    renderer.setRenderTarget(rt)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(previous)
    track.visible = true
  }
  return {
    uniforms,
    rt,
    reflect,
    pad(enabled) {
      uniforms.uPad.value = enabled
      track.geometry = enabled ? circle : geo
      track.position.set(enabled ? 0 : -6, 0, enabled ? 0 : -80)
    },
  }
}
