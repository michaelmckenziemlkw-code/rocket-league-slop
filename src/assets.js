import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cars } from './garage.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

// A packed edition contains exactly the same bytes as the HTTP edition.
function url(file) {
  const blob = window.embeddedArt?.[file]
  if (!blob) return './art/' + file
  const bytes = Uint8Array.from(atob(blob), (c) => c.charCodeAt(0))
  const type = file.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream'
  delete window.embeddedArt[file]
  return URL.createObjectURL(new Blob([bytes], { type }))
}

async function load(file, loader) {
  const path = url(file)
  try {
    return await loader.loadAsync(path)
  } finally {
    if (path.startsWith('blob:')) URL.revokeObjectURL(path)
  }
}

export async function fetchArt(report) {
  const maps = ['asphalt', 'granules', 'grip', 'patches', 'cement', 'cementN', 'verge']
  const result = { vehicles: {} }
  let completed = 0
  const tasks = maps.map(async (key) => {
    const tex = await load(key + '.jpg', new T.TextureLoader())
    if (!['granules', 'grip', 'cementN'].includes(key)) tex.colorSpace = T.SRGBColorSpace
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 8
    result[key] = tex
  })
  tasks.push(
    ...cars.map(async ({ id }) => {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      result.vehicles[id] = (await load(id + '.glb', loader)).scene
    }),
  )
  tasks.push(
    ...['sunset', 'day', 'rain'].map(async (key) => {
      const tex = await load(key + '.hdr', new HDRLoader())
      tex.wrapS = T.RepeatWrapping
      tex.mapping = T.EquirectangularReflectionMapping
      result[key] = tex
    }),
  )
  await Promise.all(tasks.map((t) => t.then(() => report(++completed / tasks.length))))
  return result
}
