import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import type { SceneModel, ColliderShape } from './scene'
import { siteBoundary } from './context'
import { construction } from './model'
import type { DrempelVisibility } from './model'

let ready: Promise<void> | undefined
export const initializePhysics = () => ready ??= RAPIER.init()
export function createWalker(model: SceneModel, camera: THREE.PerspectiveCamera, spawn: THREE.Vector3) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = 1 / 60
  const createStaticCollider=(collider:ColliderShape)=>world.createCollider(RAPIER.ColliderDesc.cuboid(collider.size.x / 2, collider.size.y / 2, collider.size.z / 2).setTranslation(collider.position.x, collider.position.y, collider.position.z).setRotation(collider.rotation))
  for (const collider of model.colliders) createStaticCollider(collider)
  let shadeColliders=model.terraceShadeColliders().map(createStaticCollider)
  const setTerraceShade=()=>{
    for(const collider of shadeColliders)world.removeCollider(collider,false)
    shadeColliders=model.terraceShadeColliders().map(createStaticCollider)
    world.step()
  }
  const drempelColliders = model.triangles.flatMap(triangle => {
    const collider = world.createCollider(RAPIER.ColliderDesc.trimesh(triangle.vertices, triangle.indices))
    return triangle.drempel ? [{ side: triangle.drempel, collider }] : []
  })
  const setDrempel = (setting: DrempelVisibility) => {
    for (const { side, collider } of drempelColliders) collider.setEnabled(setting[side])
  }
  const siteBounds = new THREE.Box2().setFromPoints(siteBoundary.map(([east, south]) => new THREE.Vector2(east, south)))
  const outsideGround = world.createCollider(new RAPIER.ColliderDesc(new RAPIER.HalfSpace({ x: 0, y: 1, z: 0 })).setTranslation(0, construction.terrain, 0))
  const doorColliders = model.doors.map(door => {
    const center = door.center.clone().applyMatrix4(door.pivot.matrixWorld)
    return world.createCollider(RAPIER.ColliderDesc.cuboid(door.size.x / 2, door.size.y / 2, door.size.z / 2).setTranslation(center.x, center.y, center.z).setRotation(door.pivot.getWorldQuaternion(new THREE.Quaternion())))
  })
  const syncOpenings = () => model.doors.forEach((door, index) => {
    door.pivot.updateMatrixWorld(true)
    doorColliders[index].setTranslation(door.center.clone().applyMatrix4(door.pivot.matrixWorld))
    doorColliders[index].setRotation(door.pivot.getWorldQuaternion(new THREE.Quaternion()))
  })
  syncOpenings()
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y + .9, spawn.z))
  const capsule = world.createCollider(RAPIER.ColliderDesc.capsule(.625, .25), body)
  const controller = world.createCharacterController(.012)
  controller.enableAutostep(.225, .16, false); controller.enableSnapToGround(.3); controller.setMaxSlopeClimbAngle(Math.PI / 4); controller.setMinSlopeSlideAngle(Math.PI / 3)
  const keys = new Set<string>()
  const moveVector = { x: 0, y: 0 }
  let falling = 0, stopped = false
  const teleport = (point: THREE.Vector3) => { body.setTranslation({ x: point.x, y: point.y + .9, z: point.z }, true); body.setNextKinematicTranslation({ x: point.x, y: point.y + .9, z: point.z }); falling = 0; world.step(); camera.position.set(point.x, point.y + 1.65, point.z) }
  world.step(); teleport(spawn)
  // Reusing a position across a changed window, ceiling or plan is safe
  // only if the new physical scene still contains free air and solid support.
  // Leave the valid spawn untouched on any failure.
  const tryTeleport=(point:THREE.Vector3)=>{
    if(![point.x,point.y,point.z].every(Number.isFinite))return false
    syncOpenings();world.step()
    const position={x:point.x,y:point.y+.9,z:point.z}
    const shape=new RAPIER.Capsule(.60,.245)
    if(world.intersectionWithShape(position,{x:0,y:0,z:0,w:1},shape,undefined,undefined,capsule,body))return false
    const support=world.castRay(new RAPIER.Ray({x:point.x,y:point.y+.15,z:point.z},{x:0,y:-1,z:0}),.45,true,undefined,undefined,capsule,body)
    if(!support)return false
    teleport(point);return true
  }
  const tick = (steady = false) => {
    if (stopped) return
    // Rest on the floor between inputs: tiny Rapier corrections would otherwise
    // reset accumulation even when the viewer is standing completely still.
    if (steady && !keys.size && !moveVector.x && !moveVector.y && controller.computedGrounded()) return
    syncOpenings()
    const direction = camera.getWorldDirection(new THREE.Vector3()); direction.y = 0; direction.normalize()
    const right = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0))
    const keyForward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'))
    const keySideways = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    let forward = keyForward + moveVector.y
    let sideways = keySideways + moveVector.x
    const mag = Math.hypot(forward, sideways)
    if (mag > 1) { forward /= mag; sideways /= mag }
    const movement = direction.multiplyScalar(forward).addScaledVector(right, sideways).multiplyScalar(2.7 / 60)
    falling = controller.computedGrounded() ? -.6 : Math.max(-5, falling - 9.81 / 60)
    movement.y = falling / 60
    const current = body.translation()
    const outsideSite = current.x < siteBounds.min.x || current.x > siteBounds.max.x || current.z < siteBounds.min.y || current.z > siteBounds.max.y
    controller.computeColliderMovement(capsule, movement, undefined, undefined, collider => collider.handle !== capsule.handle && (collider.handle !== outsideGround.handle || outsideSite))
    const translation = body.translation(), corrected = controller.computedMovement()
    body.setNextKinematicTranslation({ x: translation.x + corrected.x, y: translation.y + corrected.y, z: translation.z + corrected.z }); world.step()
    const next = body.translation(); camera.position.set(next.x, next.y + .775, next.z)
    if (next.y < -6) teleport(spawn)
  }
  const setOpening = (id: string, amount: number) => {
    const door = model.doors.find(door => door.id === id)
    if (!door || !Number.isFinite(amount)) return false
    const original = door.amount, target = THREE.MathUtils.clamp(amount, 0, 1), position = body.translation()
    const count = Math.max(1, Math.ceil(Math.abs(target - original) * 40))
    for (let index = 1; index <= count; index++) {
      if (!model.setOpening(id, original + (target - original) * index / count)) {
        model.setOpening(id, original); syncOpenings(); world.step(); return false
      }
      const center = door.center.clone().applyMatrix4(door.pivot.matrixWorld)
      const localPlayer = new THREE.Vector3(position.x, position.y, position.z).sub(center).applyQuaternion(door.pivot.getWorldQuaternion(new THREE.Quaternion()).invert())
      if (Math.abs(localPlayer.x) < door.size.x / 2 + .3 && Math.abs(localPlayer.z) < .35 && Math.abs(localPlayer.y) < door.size.y / 2 + .9) { model.setOpening(id, original); return false }
    }
    syncOpenings(); world.step(); return true
  }
  const toggleDoor = (id?: string) => {
    const position = body.translation()
    const nearest = model.doors.filter(door => id ? door.id === id : door.kind === 'door' || door.id.includes('e06-terrace')).map(door => ({ door, distance: door.position.clone().applyMatrix4(door.pivot.parent!.matrixWorld).distanceTo(new THREE.Vector3(position.x, position.y - .9, position.z)) })).sort((first, second) => first.distance - second.distance)[0]
    if (!nearest || (!id && nearest.distance > 2.1)) return false
    const { door } = nearest
    return setOpening(door.id, door.amount > 0 ? 0 : 1)
  }
  return { keys, moveVector, tick, teleport, tryTeleport, setDrempel, setTerraceShade, toggleDoor, setOpening, position: () => body.translation(), dispose() { stopped = true; keys.clear(); moveVector.x = 0; moveVector.y = 0; world.free() } }
}