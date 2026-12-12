import type { Floor, Rect } from './model'

export const raffstoreDetail = { boxHeight: .24, boxDepth: .16, setback: .06, slatDepth: .08, slatPitch: .07, stackPitch: .003, guideWidth: .025 }
export type Raffstore = { id: string; kind: 'raffstore' | 'roller'; wallId: string; axis: 'x' | 'z'; x: number; z: number; width: number; sill: number; height: number; corner: boolean; sharedEndGuide: boolean; box: Rect & { bottom: number; height: number } }

export function raffstores(_floor: Floor): Raffstore[] {
  // E3 zeigt keine sichtbaren Rollladen- oder Raffstorekästen.
  return []
}