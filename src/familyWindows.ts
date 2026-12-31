import type { WindowEdit, WindowEdits, WindowField } from './model'

// Wall-relative starts, all heads at +2.22 m. On the east wall the model
// applies the 2.20 m entrance cut-back *after* window edits.
const fixed = { fixed: true, hinge: 'start' } as const
const left = { fixed: false, hinge: 'start' } as const
const right = { fixed: false, hinge: 'end' } as const
function unit(start: number, width: number, sill: number, fields: [WindowField] | [WindowField, WindowField], joint = width / 2, guard = 0, lower = 0): WindowEdit {
  return { start, width, sill, height: +(2.22 - sill).toFixed(3), windowLayout: {
    columns: fields.length, fields, split: joint / width, frenchBalcony: guard, lowerFixed: lower,
  } }
}

export const familyStudies = {
  paar: 'A · Fensterpaare',
  band: 'B · Schmale Giebelfenster',
  daenisch: 'Bisheriger dänischer Entwurf',
}
export type FamilyStudy = keyof typeof familyStudies
export type BathPlan = 'ost' | 'quer'

export function familyWindows(study: Exclude<FamilyStudy, 'daenisch'>): WindowEdits {
  const paired = study === 'paar'
  const north = 4.086, south = 6.50, gable = paired ? 1.12 : .92
  const bedroom = paired ? 1.82 : 1.62, office = paired ? 1.82 : 2.12
  const child = (axis: number, hinge: WindowField) => unit(axis - gable/2, gable, .50, [hinge], gable/2, paired ? 0 : 1.05, paired ? .55 : 0)
  return {
    'EG-e02-wc': unit(.65-.348, .62, 1.20, [left]),
    'EG-e03-hall-fixed': unit(4.535-.348, 1.22, 1.70, [fixed]),
    // Tap behind the fixed light, the operable sash clears the Cookit.
    'EG-e04-kitchen': paired ? unit(north-.61, 2.12, 1.20, [fixed,right], 1.22) : unit(3.67, 1.82, 1.20, [fixed,right]),
    'EG-e05-living-fixed': paired ? unit(8.15, 1.82, 0, [fixed]) : unit(8.35, 1.42, 0, [fixed]),
    // A: right light and office share both jambs. Keep the 3.62 m opening.
    'EG-e06w-living-south': unit(3.015-.348, .80, 0, [fixed]),
    'EG-e06-terrace': unit(3.815-.348, 2.82, 0, [left,fixed], 1),
    'OG-o01-hwr': unit(.65-.347, .62, .90, [left]),
    'OG-o02-bath': unit(4.335-.347, 1.62, 1.20, [right,fixed], .72),
    'OG-o03a-gallery-east': unit(north-(paired ? .41 : .46), paired ? .82 : .92, .50, [fixed]),
    'OG-o03-study-east': paired ? unit(south-.71, 1.42, .90, [left,fixed]) : unit(south-.46, .92, .90, [left]),
    'OG-o04-sleep-south': unit(2.105-bedroom/2-.347, bedroom, 0, [left,right], bedroom/2, 1.05),
    'OG-o05-study-south': unit(6.635-office-.347, office, .90, [fixed,right], paired ? .91 : 1.22),
    'DG-d01-child1-east': child(north,left),
    'DG-d02-child2-east': child(south,right),
  }
}
