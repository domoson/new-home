import type { Furniture, Rect } from './model'

export function kitchenFurniture(ceiling: number, east: number, north: number, cookitZ: number, tallWall: Pick<Rect, 'x' | 'width'> = { x: east - 3, width: 3 }): Furniture[] {
  const item = (id: string, kind: Furniture['kind'], x: number, z: number, width: number, depth: number, height: number, bottom = 0): Furniture => ({ id, kind, x, z, width, depth, height, bottom, angle: 0 })
  const peninsulaX = east - 2.4, peninsulaZ = north + 2.46
  const ovenX = east - 1.8
  const breaks = [tallWall.x, (tallWall.x + ovenX) / 2, ovenX, east - 1.2, east - .6, tallWall.x + tallWall.width]
  return [
    ...['kitchen-tall-storage-1', 'kitchen-tall-storage-2', 'kitchen-tall', 'fridge', 'kitchen-tall-storage-3'].map((id, index) => ({ ...item(id, 'cabinet', breaks[index], north, breaks[index + 1] - breaks[index], .6, ceiling), ...(index === 4 ? { niche: { bottom: .92, height: .6 } } : {}) })),
    item('kitchen', 'counter', east - .6, north + .6, .6, 1.86, .92),
    item('peninsula', 'counter', peninsulaX, peninsulaZ, 2.4, 1, .92),
    { ...item('kitchen-sink', 'sink', east - .57, north + 1.2, .54, .8, .92), angle: Math.PI / 2 },
    item('induction', 'hob', peninsulaX + 1.01, peninsulaZ + .04, .76, .52, .025, .92),
    item('espresso', 'espresso', east - .53, peninsulaZ - .42, .38, .4, .4, .92),
    item('toaster', 'machine', east - .55, north + .07, .3, .22, .22, .92),
    item('sodastream', 'machine', east - .23, north + .07, .20, .26, .45, .92),
    item('cookit', 'machine', east - .55, cookitZ, .5, .5, .45, .92),
    ...[.7, 1.3].map((center, index) => ({
      ...item(`kitchen-stool-${index}`, 'chair', peninsulaX + center - .215, peninsulaZ + .90, .43, .4, .68), seatHeight: .65,
    })),
  ]
}