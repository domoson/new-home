// The house layout study (historic southwest-entry variant) is independent
// of the carport. Keep E3.1/architect entrances when changing the site.
const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
export const doubleStudy = params.get('variante') === 'doppelcarport'
export const doubleCarport = params.get('carport') !== 'einzeln' || doubleStudy
export const doubleBikes = doubleCarport && params.get('belegung') !== 'pkw'
export const doubleEntry = { x:7.20, z:8.72, width:1.50, depth:1.50 }
