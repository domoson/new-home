import { expect, it } from 'vitest'
import { boundaryX, boundaryDistance, siteHouseEnvelope } from './context'
import { deedParcelArea, polygonArea, siteArea, siteBoundary, siteDivision, siteSurveyBoundary, siteParcels, surveyToSite } from './siteSurvey'
import { sitePlanSetbacks } from './setbacks'
import { e3DrivewayPolygon } from './parking'

it('uses a metric UTM registration, preserves the kink and does not scale to the deed area', () => {
  expect(deedParcelArea).toBe(611)
  expect(siteBoundary).toHaveLength(5)
  expect(siteArea).toBeCloseTo(polygonArea(siteSurveyBoundary), 7)
  const [a,b] = [[648365.5,5495115.2],[648389.8,5495093.5]].map(([e,n]) => surveyToSite(e,n))
  expect(Math.hypot(a[0]-b[0],a[1]-b[1])).toBeCloseTo(Math.hypot(24.3,21.7), 8)
  expect(boundaryX(siteBoundary[4][1],3)).toBeCloseTo(siteBoundary[4][0], 8)
  expect(boundaryDistance(siteBoundary[0],3)).toBeCloseTo(0, 8)
  expect(boundaryDistance(siteBoundary[3],3)).toBeCloseTo(0, 8)
  expect(boundaryDistance(siteBoundary[4],3)).toBeCloseTo(0, 8)
})

it('slides the centre-to-centre direction until the disjoint halves exactly add up', () => {
  const east = polygonArea(siteParcels.east), west = polygonArea(siteParcels.west)
  expect(east - west).toBeCloseTo(0, 10)
  expect(east + west).toBeCloseTo(siteArea, 10)
  expect(siteParcels.east.every(([x]) => x >= 0)).toBe(true)
  expect(siteParcels.west.every(([x]) => x <= 0)).toBe(true)
  const [nw,ne,se,sw] = siteBoundary, [n,s] = siteDivision
  expect((nw[0]+ne[0])/2).toBeCloseTo((sw[0]+se[0])/2, 10)
  expect(Math.hypot(n[0]-ne[0],n[1]-ne[1])).toBeCloseTo(10.255, 3)
  expect(Math.hypot(s[0]-se[0],s[1]-se[1])).toBeCloseTo(13.894, 3)
})

it('anchors the east house to the split and recomputes plotted setback and driveway margins', () => {
  const house = siteHouseEnvelope()
  expect(house.z-siteDivision[0][1]).toBeCloseTo(3.35, 10)
  const [north,south,gable] = sitePlanSetbacks('east').faces
  expect(Math.min(...north.outer.map(point => boundaryDistance(point,0)))).toBeCloseTo(.079, 3)
  expect(Math.min(...south.outer.map(point => boundaryDistance(point,2)))).toBeCloseTo(7.137, 3)
  expect(Math.min(...gable.outer.map(point => boundaryDistance(point,1)))).toBeCloseTo(.143, 3)
  expect(e3DrivewayPolygon.every(p => [0,1,2].every(side => boundaryDistance(p,side) >= -1e-8))).toBe(true)
})
