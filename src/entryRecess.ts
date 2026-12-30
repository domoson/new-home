import type { Floor, Rect, Wall } from './model'

// E3.1, east house only. The existing NE door retains its along-wall position.
// The 70 cm clear niche is protected by the unchanged floor above. The
// extra 35 cm full-thickness south return is accounted for in the hall area.
export const entryRecessStudy = { depth: .70, north: .347, south: 1.78, cheek: .35 } as const
const rect = (x: number, z: number, width: number, depth: number): Rect => ({ x, z, width, depth })
export function withEntryRecess(floor: Floor): Floor {
  if (floor.id !== 'EG') return floor
  const wall = floor.walls.find(w => w.id === 'east'), entry = floor.rooms.find(room => room.id === 'entry')
  const door = wall?.openings.find(o => o.id === 'entrance' && o.kind === 'door')
  if (!wall || !entry || !door || wall.z !== 0 || Math.abs(wall.x - 6.85) > .001 || Math.abs(door.start - .5) > .001) return floor
  const { depth, north, south, cheek } = entryRecessStudy
  const outer = wall.x + wall.width, back = wall.x - depth, face = outer - depth
  if (door.start < north || door.start + door.width > south || wall.openings.some(o => o.id !== door.id && o.start < south + cheek)) return floor
  // Don't cover an edited north hallway window with the new return/back jamb.
  const northWall = floor.walls.find(w => w.id === 'north')
  if (northWall?.openings.some(o => northWall.x + o.start + o.width > back + 1e-6)) return floor

  const clear = rect(face, north, depth, south - north)
  const lost = rect(back, north, depth, south + cheek - north)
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
  const stub: Wall = { ...wall, id: 'entry-recess-north', depth: north, openings: [], recesses: [] }
  const inset: Wall = { ...wall, id: 'entry-recess-back', x: back, z: north, depth: south - north, openings: [{ ...door, start: door.start - north }], recesses: [] }
  const returnWall: Wall = { ...rect(back, south, depth, cheek), id: 'entry-recess-south', axis: 'x', openings: [] }
  return {
    ...floor, entryRecess: clear,
    walls: floor.walls.flatMap(w => w === wall ? [main, stub, inset, returnWall] : [w]),
    rooms: floor.rooms.map(room => room !== entry ? room : {
      ...room, parts: room.parts.flatMap(subtract), tileParts: room.tileParts?.flatMap(subtract),
      note: room.note + ' Fassadenstudie: Die Haustür rückt 70 cm ein, die Diele verliert ca. 1,25 m². Die Decke bleibt oben durchgehend. Spiegel entfällt in dieser Studie. Tragwerk, Dämmung, Entwässerung und Wohnfläche mit EG prüfen.',
    }),
    furniture: floor.furniture.filter(item => item.id !== 'entry-mirror'),
  }
}
