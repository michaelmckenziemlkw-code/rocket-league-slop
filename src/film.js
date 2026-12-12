import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import grade from './grade.glsl?raw'

const vertexShader = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
function pass(uniforms, fragmentShader) {
  return new FullScreenQuad(
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    }),
  )
}

export function film(renderer) {
  const high = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  })
  const glow = [0, 1].map(
    () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false }),
  )
  const blurParams = {
    photo: { value: null },
    stepSize: { value: new T.Vector2() },
    cut: { value: true },
  }
  const glowPass = pass(
    blurParams,
    `
    uniform sampler2D photo;
    uniform vec2 stepSize;
    uniform bool cut;
    varying vec2 vUv;
    void main(){
      vec3 sum=vec3(0.);
      for(int i=-6;i<=6;i++){
        vec3 c=texture2D(photo,vUv+stepSize*float(i)).rgb;
        if(cut)c=clamp(c-1.09,.0,8.);
        sum+=c*exp(-.10*float(i*i))*.179;
      }
      gl_FragColor=vec4(sum,1.);
    }`,
  )
  const u = {
    depth: { value: high.depthTexture },
    lens: { value: new T.Vector4() },
    photo: { value: high.texture },
    glow: { value: glow[1].texture },
    sun: { value: new T.Vector2() },
    exposure: { value: 1 },
    warm: { value: 1 },
    cold: { value: 0 },
    pixel: { value: new T.Vector2() },
  }
  const composite = pass(u, grade)
  const point = new T.Vector3()
  function render(scene, camera, dir) {
    renderer.setRenderTarget(high)
    renderer.render(scene, camera)
    point.copy(dir).multiplyScalar(750).add(camera.position).project(camera)
    if (point.z > 1) u.sun.value.set(-4, -4)
    else u.sun.value.set(point.x * 0.5 + 0.5, point.y * 0.5 + 0.5)
    for (let i = 0; i < 2; i++) {
      renderer.setRenderTarget(glow[i])
      blurParams.photo.value = i ? glow[0].texture : high.texture
      blurParams.cut.value = !i
      blurParams.stepSize.value.set(i ? 0 : 1 / glow[i].width, i ? 1 / glow[i].height : 0)
      glowPass.render(renderer)
    }
    renderer.setRenderTarget(null)
    composite.render(renderer)
  }
  function resize(w, h) {
    high.setSize(w, h)
    u.pixel.value.set(1 / w, 1 / h)
    for (const g of glow) g.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
  }
  return { render, resize, u }
}
