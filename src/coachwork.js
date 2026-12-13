import * as T from 'three'
import { rng } from './objects.js'
import finish from './finish.glsl?raw'
import drops from './drops.glsl?raw'
import projection from './probe.glsl?raw'

// Sample a physical volume in metres. The new meshes have no texture coordinates.
// Filtering the same grain volume across panel seams also removes subpixel glitter.
function noiseVolume() {
  const size = 64
  const data = new Uint8Array(size ** 3 * 4)
  const random = rng(731461)
  for (let i = 0; i < data.length; i++) data[i] = random() * 256
  const texture = new T.Data3DTexture(data, size, size, size)
  texture.wrapS = texture.wrapT = texture.wrapR = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const projectedIBL = T.ShaderChunk.envmap_physical_pars_fragment.replace(
  'envMapRotation * reflectVec, roughness',
  'envMapRotation * localReflection(reflectVec, roughness), roughness',
)

export function materialRole(name) {
  if (name.startsWith('Paint')) return 'ENAMEL'
  if (['Tint', 'RearGlass', 'Glass'].includes(name)) return 'GLAZING'
  if (['Rubber', 'Tireside', 'Tiretread', 'Slick'].includes(name)) return 'TYRE'
  if (name === 'Carbon') return 'WEAVE'
  if (['Rotor', 'Disc'].includes(name)) return 'BRAKE_DISC'
  if (['Metal', 'Magnesium', 'Silver', 'Rim1', 'Rim2', 'Chrome'].includes(name)) return 'ALLOY'
  return 'TRIM'
}

const indirect = /* glsl */ `
  // Ground occlusion and cosine-weighted visibility affect bounced light only.
  float access = mix(.56,1.,smoothstep(.0,.42,vBody.y));
  #ifdef BAKED_ACCESS
    access *= mix(.21,1.,smoothstep(.0,.95,vAccess));
  #endif
  reflectedLight.indirectDiffuse *= access;
  reflectedLight.indirectSpecular *= mix(access,1.,.18);
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= mix(access,1.,.24);
  #endif
`

export function detailGarage(root, uniforms) {
  const grain = { value: noiseVolume() }
  const patched = new Set()
  root.traverse((o) => {
    const m = o.material
    if (!m?.isMeshStandardMaterial || patched.has(m)) return
    patched.add(m)
    const role = materialRole(m.name)
    const baked = !!o.geometry.attributes._visibility
    const rain = role === 'ENAMEL' || role === 'GLAZING'
    const original = m.onBeforeCompile
    const key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => [key, role, baked].join(':')
    m.onBeforeCompile = function (shader, renderer) {
      original.call(this, shader, renderer)
      Object.assign(shader.uniforms, {
        uGrain: grain,
        uWetBody: uniforms.uRain,
        uSpa: uniforms.uSpa,
        uWheelAxes: uniforms.uAxles,
        uVehicleFrame: uniforms.uVehicleFrame,
      })
      const varyings = 'varying vec3 vBody;\n' + (baked ? 'varying float vAccess;\n' : '')
      shader.vertexShader =
        'uniform mat4 uVehicleFrame;\n' +
        varyings +
        (baked ? 'attribute float _visibility;\n' : '') +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vBody=(uVehicleFrame*modelMatrix*vec4(transformed,1.)).xyz;
          ${baked ? 'vAccess=_visibility;' : ''}
        `,
        )
      shader.fragmentShader =
        varyings +
        `
        #define ${role}
        ${baked ? '#define BAKED_ACCESS' : ''}
        uniform highp sampler3D uGrain;
        uniform float uWetBody;
        uniform vec4 uWheelAxes;
        ${projection}
      ` +
        shader.fragmentShader
          .replace('#include <envmap_physical_pars_fragment>', projectedIBL)
          .replace(
            '#include <clearcoat_normal_fragment_maps>',
            '#include <clearcoat_normal_fragment_maps>\n' + finish + (rain ? drops : ''),
          )
          .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + indirect)
    }
  })
}
