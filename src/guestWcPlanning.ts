import type { Floor, Rect } from './model'

// Geberit, Kompetenzbroschüre Sanitärraumplanung, Wohnungsbau, Tabelle 6 (Geberit, 06/2022),
// orientiert an der damaligen VDI 6000 Blatt 1. Wohnungen stehen seit 2024 in Blatt 2.
// Planungsrichtwerte, keine Prüfung der Barrierefreiheit nach DIN 18040-2.
export const guestWcGuidance = {
  wc: { width: .80, depth: .60 },
  basin: { width: .70, depth: .45 },
  lateral: .20,
} as const

export function guestWcClearances(floor: Floor) {
  if (floor.id !== 'EG') return
  const room = floor.rooms.find(room => room.id === 'wc')
  const wc = floor.furniture.find(item => item.id === 'guest-wc')
  const basin = floor.furniture.find(item => item.id === 'guest-sink')
  if (room?.parts.length !== 1 || !wc || !basin || wc.angle || basin.angle) return
  const bounds = room.parts[0]
  const east = bounds.x + bounds.width, south = bounds.z + bounds.depth
  const frontZone = (item: Rect, goal: typeof guestWcGuidance.wc | typeof guestWcGuidance.basin) => ({
    x: item.x + (item.width - goal.width) / 2, z: item.z + item.depth, ...goal,
    availableDepth: south - item.z - item.depth,
  })
  const basinZone = frontZone(basin, guestWcGuidance.basin)
  const doorWall = floor.walls.find(wall => wall.id === 'eg_wc_e' && wall.axis === 'z')
  const door = doorWall?.openings.find(opening => opening.id === 'wc' && opening.kind === 'door')
  // B+ door swings inward around its southern hinge. The closed leaf's
  // northern tip is also the sweep's northernmost centerline at 0–90°.
  const jamb = door?.frame ?? 0
  const doorSweepNorth = doorWall && door?.hinge === 'end' && door.swing === 'reverse'
    ? doorWall.z + door.start + door.width - jamb - (door.width - 2 * jamb)
    : undefined
  return {
    bounds,
    doorSweepNorth,
    basinDoorDepthGap: doorSweepNorth === undefined ? undefined : doorSweepNorth - (basinZone.z + basinZone.depth),
    wc: frontZone(wc, guestWcGuidance.wc),
    basin: basinZone,
    lateralEdges: [
      { start: bounds.x, end: wc.x, z: wc.z + .16 },
      { start: wc.x + wc.width, end: basin.x, z: basin.z + .16 },
      { start: basin.x + basin.width, end: east, z: basin.z + .16 },
    ],
    besides: { west: wc.x - bounds.x, between: basin.x - wc.x - wc.width, east: east - basin.x - basin.width },
  }
}
