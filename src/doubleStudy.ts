export const doubleStudy = typeof location !== 'undefined' && new URLSearchParams(location.search).get('variante') === 'doppelcarport'
export const doubleBikes = doubleStudy && new URLSearchParams(location.search).get('belegung') !== 'pkw'
export const doubleEntry = { x:7.20, z:8.72, width:1.50, depth:1.50 }
