import type { Floor, Furniture, Rect, Wall } from './model'

// E3.1, east house only. Open to the north, with a continuous floor above.
// The original door axis and south-side inward hinge are deliberately kept.
export const entryRecessStudy = { depth: .65, north: 0, south: 2.20, cheek: .35 } as const
const rect = (x: number, z: number, width: number, depth: number): Rect => ({ x, z, width, depth })
export const entryStorageBench: Furniture = {
  ...rect(6.57, 1.79, .60, .38), id: 'entry-recess-bench', kind: 'bench', height: .45, front: 'north',
}
export const entryShoeScraper = rect(6.58, .55, .28, 1.02)

export function withEntryRecess(floor: Floor): Floor {
  if (floor.id !== 'EG') return floor
  const wall = floor.walls.find(w => w.id === 'east'), entry = floor.rooms.find(room => room.id === 'entry')
  const door = wall?.openings.find(o => o.id === 'entrance' && o.kind === 'door')
  const northWall = floor.walls.find(w => w.id === 'north')
  if (!wall || !entry || !door || !northWall || wall.z !== 0 || Math.abs(wall.x - 6.85) > .001 || Math.abs(door.start - .5) > .001) return floor
  const { depth, north, south, cheek } = entryRecessStudy
  const outer = wall.x + wall.width, back = wall.x - depth, face = outer - depth
  if (door.start < northWall.depth || door.start + door.width > south || wall.openings.some(o => o.id !== door.id && o.start < south + cheek)) return floor
  // Keep the existing north window and real jamb, not a facade strip hanging in air.
  if (northWall.openings.some(o => northWall.x + o.start + o.width > back - .10 + 1e-6)) return floor

  const clear = rect(face, north, depth, south - north)
  const lost = rect(back, northWall.depth, depth, south + cheek - northWall.depth)
  const subtract = (part: Rect): Rect[] => {
    const x0 = Math.max(part.x, lost.x), x1 = Math.min(part.x + part.width, lost.x + lost.width)
    const z0 = Math.max(part.z, lost.z), z1 = Math.min(part.z + part.depth, lost.z + lost.depth)
    if (x1 <= x0 || z1 <= z0) return [part]
    return [
      rect(part.x, part.z, x0 - part.x, part.depth),
      rect(x1, part.z, part.x + part.width - x1, part.depth),
      rect(x0, part.z, x1 - x0, z0 - part.z),
      rect(x0, z1, x1 - x0, part.z + part.depth - z1),
    ].filter(r => r.width > 1e-6 && r.depth > 1e-6)
  }
  const main: Wall = { ...wall, z: south, depth: wall.depth - south, openings: wall.openings.filter(o => o.id !== door.id).map(o => ({ ...o, start: o.start - south })) }
  const northShort: Wall = { ...northWall, width: back - northWall.x }
  const inset: Wall = { ...wall, id: 'entry-recess-back', x: back, z: north, depth: south - north, openings: [{ ...door, start: door.start - north, hinge: 'end', swing: 'reverse' }], recesses: [] }
  const returnWall: Wall = { ...rect(back, south, depth, cheek), id: 'entry-recess-south', axis: 'x', openings: [] }
  // The return sits inside the original hall/kitchen partition depth. Trim that
  // partition to the new back wall so neither 2D nor 3D contains overlapping solids.
  return {
    ...floor, entryRecess: clear,
    walls: floor.walls.flatMap(w => w === wall ? [main, inset, returnWall]
      : w === northWall ? [northShort]
      : w.id === 'eg_hall_kitchen' ? [{ ...w, width: back - w.x }] : [w]),
    rooms: floor.rooms.map(room => room !== entry ? room : {
      ...room, parts: room.parts.flatMap(subtract), tileParts: room.tileParts?.flatMap(subtract),
      note: room.note + ' Fassadenstudie: 65 cm Tiefe, nach Norden offene 2,20 m breite Nische unter dem OG (kein Vordach); ca. 7,9 m² Diele. Haustür am ursprünglichen Achsmaß, Südanschlag nach innen. Wetterfeste Lärchen-Truhenbank (60 × 38 × 45 cm) an der Südlaibung, Schmutzfangrost, Ganzkörperspiegel bleibt. Tragwerk, Wärmeschutz, Abdichtung und Entwässerung mit EG prüfen.',
    }),
    furniture: [...floor.furniture.map(item => item.id === 'entry-mirror' ? { ...item, x: item.x - depth } : item), entryStorageBench],
  }
}
