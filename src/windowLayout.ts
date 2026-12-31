import type { Opening } from './model'

export const windowFrame = .07
export const windowJoint = .08
export const windowGap = .004
// Französischer Balkon: VSG-Scheibe in der äußeren Laibung, seitlich in schmalen U-Profilen gehalten.
// `windowLayout.frenchBalcony` ist die Glasoberkante über FFB; offset misst von Wandmitte nach außen.
export const frenchBalconyHeight = 1
export const frenchBalconyDetail = { offset: .085, glass: .017, profile: .022, profileDepth: .04, inset: .004, glassBottom: .05 }
export const frenchBalconyTop = (opening: Opening) => opening.kind === 'window' && (opening.windowLayout?.frenchBalcony ?? 0) > opening.sill + frenchBalconyDetail.glassBottom ? opening.windowLayout!.frenchBalcony! : 0
export const outwardSign = (wallId: string) => wallId === 'east' || wallId === 'south' ? 1 : -1

export const windowMullionStart = (opening: Opening) => (opening.windowLayout?.split !== undefined ? opening.width * opening.windowLayout.split : opening.windowLayout?.ventilationSide === 'start' ? opening.windowLayout.ventilationWidth ?? opening.width / 2 : opening.width - (opening.windowLayout?.ventilationWidth ?? opening.width / 2)) - windowJoint / 2

export function windowMullionStarts(opening: Opening): number[] {
  const columns = opening.windowLayout?.columns ?? 1
  if (columns === 3) {
    // Shares denote the two mullion centre lines relative to the rough opening.
    // Old saved 3-panel designs keep the original equal clear-pane widths.
    const cuts = opening.windowLayout?.split3
    if (cuts) return cuts.map(share => opening.width * share - windowJoint / 2)
    const clear = opening.width - 2*windowFrame - 2*windowJoint
    const width = clear / 3
    return [windowFrame+width, windowFrame+2*width+windowJoint]
  }
  return columns === 2 ? [windowMullionStart(opening)] : []
}

export function windowPanels(opening: Opening) {
  const columns = opening.windowLayout?.columns ?? 1
  const lowerFixed = opening.windowLayout?.lowerFixed ?? 0
  const ventilationWidth = columns === 2 ? opening.windowLayout?.ventilationWidth : undefined
  const ventilationColumn = opening.windowLayout?.ventilationSide === 'start' ? 0 : 1
  const equalWidth = (opening.width - 2 * windowFrame - (columns - 1) * windowJoint) / columns
  const upper = Array.from({ length: columns }, (_, column) => {
    const field = opening.windowLayout?.fields?.[column]
    if (columns === 3) {
      const cuts = windowMullionStarts(opening)
      const start = column === 0 ? windowFrame : cuts[column - 1] + windowJoint
      const end = column === columns - 1 ? opening.width - windowFrame : cuts[column]
      const bottom = lowerFixed ? lowerFixed + windowJoint / 2 : windowFrame
      return [{ column, start, bottom, width: end - start, height: opening.height - windowFrame - bottom, fixed: field?.fixed ?? true, hinge: field?.hinge ?? 'start' as const }]
    }
    if (field) {
      const start = column === 0 ? windowFrame : windowMullionStart(opening) + windowJoint
      const end = columns === 2 && column === 0 ? windowMullionStart(opening) : opening.width - windowFrame
      const bottom = lowerFixed ? lowerFixed + windowJoint / 2 : windowFrame
      return [{ column, start, bottom, width: end - start, height: opening.height - windowFrame - bottom, ...field }]
    }
    const width = ventilationWidth ? (column === ventilationColumn ? ventilationWidth : opening.width - ventilationWidth) - windowFrame - windowJoint / 2 : equalWidth
    const start = column === 0 ? windowFrame : windowMullionStart(opening) + windowJoint
    if (ventilationWidth && column !== ventilationColumn) return [{ column, start, bottom: windowFrame, width, height: opening.height - 2 * windowFrame, fixed: true, hinge: 'start' as const }]
    const bottom = lowerFixed ? lowerFixed + windowJoint / 2 : windowFrame
    return [{ column, start, bottom, width, height: opening.height - windowFrame - bottom, fixed: opening.windowLayout?.fixed ?? opening.id.includes('fixed'), hinge: column === 1 ? 'end' as const : 'start' as const }]
  }).flat()
  if (lowerFixed) upper.push({ column: 0, start: windowFrame, bottom: windowFrame, width: opening.width - 2 * windowFrame, height: lowerFixed - windowJoint / 2 - windowFrame, fixed: true, hinge: 'start' })
  return upper
}