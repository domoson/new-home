import type { Floor, Furniture, Rect } from './model'

// E3.1 (14.12.2026), sheet 2: continuous north-wall installation ledge.
// Its depth is read approximately from the drawing; height is a design assumption.
export const guestWcLedge = { id: 'eg_wc_ledge', north: .347, face: .527, height: 1.12 } as const
export const guestWcFit = {
  wc: { id: 'guest-wc', kind: 'wc', x: .635, z: guestWcLedge.face, width: .37, depth: .50, height: .43, concealedFittings: true },
  basin: { id: 'guest-sink', kind: 'sink', x: 1.207, z: guestWcLedge.face, width: .39, depth: .29, height: .86 },
  mirror: { id: 'guest-mirror-cabinet', kind: 'mirror', x: 1.296, z: .350, width: .36, depth: .135, bottom: 1.29, height: .63 },
  radiator: { id: 'guest-towel-radiator', kind: 'machine', x: 1.17, z: 1.797, width: .40, depth: .10, bottom: .28, height: .90 },
  linen: { id: 'guest-linen-cabinet', kind: 'cabinet', x: .42, z: 1.717, width: .56, depth: .18, bottom: 1.15, height: .64 },
} satisfies Record<string, Furniture>

export function guestWcDoorFront(floor: Floor) {
  const wall = floor.walls.find(wall => wall.id === 'eg_wc_e' && wall.axis === 'z')
  const door = wall?.openings.find(opening => opening.id === 'wc' && opening.kind === 'door')
  if (!wall || !door || door.hinge !== 'end') return
  const jamb = door.frame ?? 0
  return {
    opensIn: door.swing === 'reverse',
    north: wall.z + door.start + jamb,
    south: wall.z + door.start + door.width - jamb,
    east: wall.x + wall.width + door.width - 2 * jamb,
  }
}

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
  const swing = guestWcDoorFront(floor)
  const doorSweepNorth = swing?.opensIn ? swing.north : undefined
  return {
    bounds,
    doorSweepNorth,
    doorOpensOut: swing?.opensIn === false,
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
