import type { Furniture } from './model'

// Furniture dimensions from the selected study D, in E3.1 house-local metres.
export const familySofaD: readonly Furniture[] = [
  { id: 'sofa', kind: 'sofa', x: .46, z: 6.38, width: 2.26, depth: .96, height: .79,
    openArm: 'right', sofaLayout: { seats: 3, armWidth: .10 }, color: '#b0a698' },
  { id: 'sofa-east-wing', kind: 'sofa', x: 2.72, z: 6.38, width: .78, depth: 1.65, height: .79,
    openArm: 'both', sofaLayout: { seats: 1, armWidth: .10 }, color: '#b0a698' },
  { id: 'coffee', kind: 'table', x: 1.54, z: 7.82, width: .73, depth: .60, height: .32,
    shape: 'oval', color: '#806045' },
]

export function sofaSeating(item: Furniture, width: number) {
  const arm = item.sofaLayout?.armWidth ?? .13
  const left = item.openArm === 'left' || item.openArm === 'both' ? 0 : arm
  const right = item.openArm === 'right' || item.openArm === 'both' ? 0 : arm
  const seats = item.sofaLayout?.seats ?? Math.max(1, Math.round((width - left - right) / .77))
  return { arm, left, right, seats, pitch: (width - left - right) / seats }
}
