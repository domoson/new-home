import { elevations, rect } from './model'
import type { Solid } from './model'

// E3.1 p.2: separation at the underside of the stair, not a wall through
// the winder. These are visualization surfaces, not construction dimensions.
// The northern apron joins the OG slab edge to the under-stair lining;
// the lining meets the existing EG partitions along the middle of the U.
export function techStairEnclosure(): Solid[] {
  const west = .347, split = 1.347, east = 2.199
  const north = 3.861, center = 4.861, skin = .018
  const low = 1.44, high = 1.91
  const part = (id: string, x: number, z: number, width: number, depth: number, bottom: number, top: number): Solid =>
    ({ ...rect(x, z, width, depth), id: `eg-tech-stair-${id}`, bottom, height: top - bottom, kind: 'wall' })
  return [
    part('soffit-west', west, north, split - west, center - north + .012, low - skin, low),
    part('soffit-east', split, north, east - split, center - north + .012, high - skin, high),
    part('soffit-return', split, north, skin, center - north, low - skin, high - skin),
    part('north-apron-west', west, north, split - west, skin, low, elevations.OG),
    part('north-apron-east', split, north, east - split, skin, high, elevations.OG),
  ]
}
