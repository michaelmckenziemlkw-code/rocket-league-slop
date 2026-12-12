import * as T from 'three'

// Shared by the visible safety mesh and the sun rays that reach the asphalt.
export const fence = {
  left: -9,
  right: 9.5,
  inset: 0.05,
  first: -28,
  last: 13,
  section: 12,
  panels: 4,
  height: 2.85,
  center: 2.6,
}

export function meshUniforms(net) {
  const { left, right, inset, first, last, section, panels, height, center } = fence
  return {
    fenceMask: { value: net.map },
    fenceSides: { value: new T.Vector2(left + inset, right - inset) },
    fenceBounds: {
      value: new T.Vector4(
        (first - 0.5) * section,
        (last + 0.5) * section,
        center - height / 2,
        center + height / 2,
      ),
    },
    fenceRepeat: {
      value: net.map.repeat.clone().multiply(new T.Vector2(panels / section, 1 / height)),
    },
    fenceOpacity: { value: net.opacity },
  }
}
