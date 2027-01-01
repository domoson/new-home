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
  paar: 'A · Fensterpaare asymmetrisch',
  'paar-alt': 'A · Fensterpaare (bisher)',
  band: 'B · Schmale Giebelfenster',
  daenisch: 'Bisheriger dänischer Entwurf',
}
export type FamilyStudy = keyof typeof familyStudies
export type BathPlan = 'ost' | 'quer'

export function familyWindows(study: Exclude<FamilyStudy, 'daenisch'>): WindowEdits {
  const revised = study === 'paar'
  const paired = study === 'paar' || study === 'paar-alt'
  const north = 4.086, south = 6.50, gable = paired ? 1.12 : .92
  const bedroom = paired ? 1.82 : 1.62, office = paired ? 1.82 : 2.12
  const child = (axis: number, hinge: WindowField) => unit(axis - gable/2, gable, .50, [hinge], gable/2, paired ? 0 : 1.05, paired ? .55 : 0)
  // The 182 cm office units use 62/120 cm from the lower wall coordinate:
  // west-to-east on the south facade and north-to-south on the east facade.
  // The larger uninterrupted fixed lights face their shared southeast corner.
  const asymmetricOffice = (start:number, hinge:WindowField): WindowEdit => unit(start, 1.82, .90, [hinge,fixed], .62)
  // Matching north-facing ribbon windows: identical 40 / 82 / 40 cm
  // mullion axes. The high hall light stays fixed for privacy; the bathroom
  // retains an opening centre field. Both heads align with the façade rhythm.
  const ribbon = (sill: number, open: boolean): WindowEdit => ({
    start:4.335-.348, width:1.62, sill, height:+(2.22-sill).toFixed(3),
    windowLayout:{columns:3,fields:[fixed,open?left:fixed,fixed],split:.5,split3:[.40/1.62,1.22/1.62],frenchBalcony:0,lowerFixed:0},
  })
  return {
    'EG-e02-wc': unit(.65-.348, .62, 1.20, [left]),
    'EG-e03-hall-fixed': revised ? ribbon(1.70,false) : unit(4.535-.348, 1.22, 1.70, [fixed]),
    // Tap behind the fixed light, the operable sash clears the Cookit.
    'EG-e04-kitchen': paired ? unit(north-.61, 2.12, 1.20, [fixed,right], 1.22) : unit(3.67, 1.82, 1.20, [fixed,right]),
    'EG-e05-living-fixed': paired ? unit(8.15, 1.82, 0, [fixed]) : unit(8.35, 1.42, 0, [fixed]),
    // A revised: 4.30 m overall rough opening, 108 / 214 / 108 cm.
    // Keep the walk-mode door ID at the new left leaf and the separate fixed
    // element ID for existing presets; the actual seam is contiguous at x=5.555.
    'EG-e06w-living-south': revised ? unit(5.555-.348, 1.08, 0, [fixed]) : unit(3.015-.348, .80, 0, [fixed]),
    'EG-e06-terrace': revised ? unit(2.335-.348, 3.22, 0, [right,fixed], 1.08) : unit(3.815-.348, 2.82, 0, [left,fixed], 1),
    'OG-o01-hwr': unit(.65-.347, .62, .90, [left]),
    'OG-o02-bath': revised ? {...ribbon(1.20,true),start:4.335-.347} : unit(4.335-.347, 1.62, 1.20, [right,fixed], .72),
    'OG-o03a-gallery-east': revised ? unit(north-.41, .82, 0, [fixed], .41, 1.05) : unit(north-(paired ? .41 : .46), paired ? .82 : .92, .50, [fixed]),
    'OG-o03-study-east': revised ? asymmetricOffice(south-.91, right) : paired ? unit(south-.71, 1.42, .90, [left,fixed]) : unit(south-.46, .92, .90, [left]),
    // The bedroom centre line aligns with the western ground-floor jamb.
    'OG-o04-sleep-south': revised ? unit(2.335-bedroom/2-.347, bedroom, 0, [left,fixed], 1.20, 1.05) : unit(2.105-bedroom/2-.347, bedroom, 0, [left,right], bedroom/2, 1.05),
    'OG-o05-study-south': revised ? asymmetricOffice(6.635-office-.347, left) : unit(6.635-office-.347, office, .90, [fixed,right], paired ? .91 : 1.22),
    'DG-d01-child1-east': revised ? unit(north-.41, .82, 0, [left], .41, 1.05) : child(north,left),
    // Same 222 cm head as the north child, with the full 24 cm shutter
    // under the 35-degree roof. Shift the narrower light 4 cm ridgeward
    // from the office axis; retain a useful operable leaf and fixed side.
    'DG-d02-child2-east': revised ? unit(5.88, 1.16, 0, [left,fixed], .696, 1.05) : child(south,right),
  }
}
