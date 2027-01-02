import { Box3, Vector3 } from 'three'
import type { DirectionalLight } from 'three'
import { partnerEnvelope, siteHouseEnvelope } from './context'
import { construction, house, roofOuterElevationFor } from './model'
import { siteBoundary } from './siteSurvey'

// A light-space fit must cover the real lot, not merely the building/indirect
// light volume. Include the raised landscape (carport, shrubs, fences) and
// the house silhouette, including PV, without a roof-height box over the lawn.
export function siteShadowReceivers() {
  const ground = construction.terrain
  const points = siteBoundary.flatMap(([x,z]) => [new Vector3(x,ground,z),new Vector3(x,ground+3.2,z)])
  const eastern = siteHouseEnvelope(), western = partnerEnvelope()
  // The detailed western model mirrors the eastern plan, while the shell
  // has its own surveyed envelope. Cover either with one stable shadow fit.
  const westWidth = Math.max(house.width,western.width)
  const westDepth = Math.max(house.depth,western.depth)
  const buildings = [eastern,{...western,x:western.x+western.width-westWidth,width:westWidth,depth:westDepth}]
  for(const building of buildings) {
    for(const x of [building.x-.15,building.x+building.width+.15]) {
      for(const z of [-.2,building.depth*.5,building.depth+.2]) {
        points.push(new Vector3(x,ground,building.z+z))
        points.push(new Vector3(x,roofOuterElevationFor(building.depth,z)+.2,building.z+z))
      }
    }
  }
  return points
}

const receivers=siteShadowReceivers()
const centre=new Box3().setFromPoints(receivers).getCenter(new Vector3())
// Measured castShadow geometry (including actual tree crowns and roofs)
// extends x −62.01..71.42, z −32.82..62.89, y −.48..12.27 m. Add a few
// metres of slack; importantly, these bounds affect only depth, never XY
// footprint/resolution. The distant ground and roads only receive shadows.
export const siteShadowCasterBounds=new Box3(new Vector3(-66,-1,-36),new Vector3(75,16,67))
const casterCorners:Vector3[]=[]
for(const x of [siteShadowCasterBounds.min.x,siteShadowCasterBounds.max.x])
  for(const y of [siteShadowCasterBounds.min.y,siteShadowCasterBounds.max.y])
    for(const z of [siteShadowCasterBounds.min.z,siteShadowCasterBounds.max.z])casterCorners.push(new Vector3(x,y,z))
const relative=new Vector3()
const projected=new Vector3()

// No camera-dependent cascades or extra shadow passes. Re-fit only when the
// existing sunlight state is updated. The pad is in projected metres so
// PCF samples remain valid even at the surveyed parcel edge.
export function fitSiteSunShadow(sun: DirectionalLight,direction: Vector3) {
  const unit=direction.clone().normalize()
  let closestCaster=-Infinity,farthestReceiver=Infinity
  for(const p of casterCorners)closestCaster=Math.max(closestCaster,relative.copy(p).sub(centre).dot(unit))
  for(const p of receivers)farthestReceiver=Math.min(farthestReceiver,relative.copy(p).sub(centre).dot(unit))
  const distance=closestCaster+2
  sun.target.position.copy(centre);sun.position.copy(centre).addScaledVector(unit,distance)
  sun.target.updateMatrixWorld(true);sun.updateMatrixWorld(true)
  const camera=sun.shadow.camera
  // Use Three's own light-camera orientation, so the receiver fit cannot
  // diverge from the coordinate system of its actual shadow sampling.
  sun.shadow.updateMatrices(sun)
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
  for(const p of receivers){
    projected.copy(p).applyMatrix4(camera.matrixWorldInverse)
    minX=Math.min(minX,projected.x);maxX=Math.max(maxX,projected.x)
    minY=Math.min(minY,projected.y);maxY=Math.max(maxY,projected.y)
  }
  const pad=2
  // A small margin into the surrounding verge avoids a cutoff exactly at
  // the fence. Quantize outwards only; never shrink into a receiver.
  camera.left=Math.floor((minX-pad)*4)/4
  camera.right=Math.ceil((maxX+pad)*4)/4
  camera.bottom=Math.floor((minY-pad)*4)/4
  camera.top=Math.ceil((maxY+pad)*4)/4
  camera.near=1;camera.far=Math.ceil(distance-farthestReceiver+2)
  camera.updateProjectionMatrix()
  sun.shadow.updateMatrices(sun)
  return camera.far-camera.near
}
