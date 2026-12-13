import * as T from 'three'
import { circuitShadows } from './shadows.js'
import { rng } from './objects.js'

export const presets = {
  sunset: {
    sky: 0.73,
    sourceU: 0.5996,
    sourceV: 0.5127,
    direction: [-0.46, 0.252, -1],
    color: 0xffbd78,
    intensity: 9.1,
    fog: 0xf9d9be,
    density: 0.00155,
    ambient: 0.56,
    light: 1.3,
    wet: 0.83,
    exposure: 1.07,
  },
  day: {
    sky: 1.09,
    sourceU: 0.5947,
    sourceV: 0.7666,
    direction: [-0.92, 0.83, -0.51],
    color: 0xffe6bf,
    intensity: 6.85,
    fog: 0xabc7df,
    density: 0.00115,
    ambient: 0.72,
    light: 1.1,
    wet: 0,
    exposure: 1.01,
  },
  rain: {
    sky: 0.41,
    sourceU: 0.5815,
    sourceV: 0.6289,
    direction: [-0.45, 0.5, -1],
    color: 0xbfdbff,
    intensity: 0.67,
    fog: 0x9caec2,
    density: 0.0044,
    ambient: 0.42,
    light: 0.72,
    wet: 1,
    exposure: 1.09,
  },
}

const skyShader = `
      uniform sampler2D panorama;
      uniform vec3 lightDir,haze;
      uniform vec2 source;
      uniform float intensity,rain;
      vec3 skyRadiance(vec3 dir){
        vec2 uv=vec2(atan(dir.z,dir.x)/6.2831853,asin(clamp(dir.y,-1.,1.))/3.14159265)+source;
        uv.y=max(.501,uv.y);
        vec3 sky=textureLod(panorama,uv,0.).rgb*intensity;
        sky=mix(sky,sky*vec3(.47,.67,1.),rain*.72);
        float halo=pow(max(0.,dot(lightDir,dir)),50.);
        sky+=halo*haze*.83*(1.-rain);
        sky=mix(haze,sky,smoothstep(-.05,.085,dir.y));
        return min(sky,vec3(240.));
      }
`

// Share the actual HDR sky with the landscape. Mist sits lower in the
// valleys, while visibility in rain drops even at the highest treetops.
function atmosphere(material, params) {
  const limit = { value: 1800 }
  material.onBeforeRender = (_renderer, _scene, camera) => {
    limit.value = camera.far
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, params, { vistaFar: limit })
    shader.fragmentShader =
      skyShader +
      '\nuniform float vistaFar;\n' +
      shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
    #ifdef FOG_EXP2
      vec3 ray=-vViewPosition*mat3(viewMatrix);
      float distanceToEye=length(ray);
      vec3 dir=ray/max(.001,distanceToEye);
      float altitude=cameraPosition.y+ray.y;
      float air=mix(1.,.51,smoothstep(8.,190.,altitude)*(1.-rain*.75));
      float extinction=distanceToEye*fogDensity;
      float mist=1.-exp(-extinction*extinction*air*mix(.68,1.,rain));
      float forwardGlow=pow(max(0.,dot(dir,lightDir)),6.);
      vec3 scatter=mix(haze*vec3(.48,.63,.79),haze,forwardGlow);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(scatter,haze,rain),mist);
      float fade=max(smoothstep(.78,1.,vFogDepth/vistaFar),rain*smoothstep(.63,1.,mist));
      if(fade>0.) gl_FragColor.rgb=mix(gl_FragColor.rgb,skyRadiance(dir),fade);
    #endif
    `,
      )
  }
}

export function lighting(scene, art, renderer, car, road, forest) {
  const params = {
    panorama: { value: null },
    source: { value: new T.Vector2() },
    lightDir: { value: new T.Vector3() },
    haze: { value: new T.Color() },
    intensity: { value: 1 },
    rain: { value: 0 },
  }
  for (const material of forest.materials) atmosphere(material, params)
  const sky = new T.Mesh(
    new T.SphereGeometry(1024, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: params,
      vertexShader: `
      varying vec3 vDirection;
      void main(){
        vDirection=position;
        gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;
      }`,
      fragmentShader: `
      varying vec3 vDirection;
      ${skyShader}
      void main(){
        gl_FragColor=vec4(skyRadiance(normalize(vDirection)),1.);
      }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 10
  scene.add(sky)
  const shadows = circuitShadows(scene, renderer)
  const { sun } = shadows
  const bounce = new T.HemisphereLight(0xc5deff, 0xdca67f, 0.54)
  scene.add(bounce)
  const skyPMREM = new T.PMREMGenerator(renderer)
  const probeSize = (level) => (level >= 2 ? 512 : 256)
  let env, local, resolution

  // Keep only the prefiltered reflection between captures. The camera, six raw
  // HDR faces and their depth buffers are unnecessary during orbit and flight.
  function capture(level) {
    resolution = probeSize(level)
    const cube = new T.WebGLCubeRenderTarget(resolution, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipMapLinearFilter,
    })
    const probe = new T.CubeCamera(0.1, 1400, cube)
    probe.position.set(road.uniforms.uPad.value ? -50 : 0, 1.02, 0)
    car.visible = false
    road.uniforms.uProbe.value = true
    try {
      probe.update(renderer, scene)
      local?.dispose()
      local = skyPMREM.fromCubemap(cube.texture)
      car.traverse((o) => {
        if (!o.isMesh) return
        o.material.envMap = local.texture
        o.material.needsUpdate = true
      })
    } finally {
      car.visible = true
      road.uniforms.uProbe.value = false
      cube.dispose()
      shadows.invalidate()
    }
  }
  function select(key, fogScale, level) {
    const w = presets[key]
    params.panorama.value = art[key]
    const dir = params.lightDir.value.set(...w.direction).normalize()
    params.intensity.value = w.sky
    const angle = w.sourceU - Math.atan2(dir.z, dir.x) / (Math.PI * 2)
    params.source.value.set(angle, w.sourceV - Math.asin(dir.y) / Math.PI)
    params.haze.value.set(w.fog)
    params.rain.value = road.uniforms.uRain.value = +(key === 'rain')
    road.uniforms.uDamp.value = w.wet
    shadows.select(dir, road.uniforms.uPad.value, road.uniforms.uSpa.value)
    sun.color.set(w.color)
    sun.intensity = w.intensity
    bounce.color.set(key === 'day' ? 0x92beff : 0xc5deff)
    bounce.groundColor.set(key === 'day' ? 0xd59860 : 0xdca67f)
    bounce.intensity = w.light * 0.43
    scene.fog = new T.FogExp2(w.fog, w.density * fogScale)
    env?.dispose()
    env = skyPMREM.fromEquirectangular(art[key])
    scene.environment = env.texture
    scene.environmentIntensity = w.ambient
    scene.environmentRotation.y = angle * Math.PI * 2
    if (road.uniforms.uSpa.value) {
      // The stationary garage probe contains the pit walls. On the open
      // course use the world-oriented, prefiltered HDR environment instead.
      resolution = probeSize(level)
      car.traverse((o) => {
        if (!o.isMesh) return
        o.material.envMap = null
        o.material.needsUpdate = true
      })
    } else capture(level)
    return dir
  }
  let treeDensity
  function configure(size, density, trees) {
    if (treeDensity !== trees) {
      treeDensity = trees
      shadows.invalidate()
    }
    if (scene.fog) scene.fog.density = density
    shadows.configure(size)
  }
  const needsProbe = (level) => resolution !== undefined && resolution !== probeSize(level)
  return {
    select,
    needsProbe,
    follow: shadows.follow,
    configure,
    invalidate: shadows.invalidate,
    moved: shadows.moved,
  }
}

export function drizzle(scene) {
  const rand = rng(824)
  const positions = [],
    speeds = []
  for (let i = 0; i < 5800; i++) {
    const x = rand() * 32,
      y = rand() * 18,
      z = rand() * 32
    positions.push(x, y, z, x, y, z)
    const n = rand()
    speeds.push(n, n)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('drift', new T.Float32BufferAttribute(speeds, 1))
  const time = { value: 0 }
  const rain = new T.LineSegments(
    geo,
    new T.ShaderMaterial({
      uniforms: { time },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute float drift;
      uniform float time;
      varying float strength;
      void main(){
        float t=time*(9.+drift*4.);
        vec3 radius=vec3(16.,9.,16.);
        vec3 local=mod(position-cameraPosition+vec3(t*.19,-t,t*.04),2.*radius)-radius;
        float end=mod(float(gl_VertexID),2.);
        vec3 p=cameraPosition+local+end*vec3(.042,-.21,.008)*(drift+.4);
        strength=end*(1.-smoothstep(4.,15.,length(local)))*smoothstep(-2.,-.8,p.y-cameraPosition.y)*.29;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `varying float strength;void main(){gl_FragColor=vec4(.54,.65,.76,strength);}`,
    }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  return { rain, time }
}
