import * as THREE from 'three'
import { area, elevations, house, makeFloor, roofHeight, roofInnerElevation, stair, rect, storeyRise } from './model'
import type { FloorId, Rect, WindowEdits } from './model'
import { roomDaylight } from './roomDaylight'
import { interiorLightingEnabled } from './lighting'
import { timberCeilingLevels } from './interiorCeiling'

export type PhotoLamp = { floor:FloorId; room:string; x:number; y:number; z:number; lumens:number }

// Same clipped volume used by the shader below. Roof surfaces, PV modules,
// exterior finishes and the open entrance recess are never lit as a room.
export function insideIndoorBounce(point:THREE.Vector3, volume:{floor:FloorId;min:THREE.Vector3;max:THREE.Vector3},recess?:Rect) {
  if(!new THREE.Box3(volume.min,volume.max).containsPoint(point))return false
  if(volume.floor==='DG' && point.y>roofInnerElevation(point.z)+.025)return false
  if(volume.floor==='EG' && recess && point.x>=recess.x && point.x<=recess.x+recess.width && point.z>=recess.z && point.z<=recess.z+recess.depth)return false
  return true
}

export function createIndirectLighting(floors: FloorId[], materials: THREE.Material[], coordinates = new THREE.Matrix4(), houseSide: 'east' | 'west' = 'east', windows?: WindowEdits, bathPlan?: import('./familyWindows').BathPlan, entryRecess = false, galleryPlan?: import('./galleryLayout').GalleryPlan, exteriorMaterials:ReadonlySet<THREE.Material>=new Set(), insetMaterials:ReadonlySet<THREE.Material>=new Set()) {
  const recess = entryRecess && floors.includes('EG') ? makeFloor('EG',houseSide,windows,true,bathPlan,galleryPlan).entryRecess : undefined
  const volumes = floors.flatMap(floorId => {
    const floor = makeFloor(floorId, houseSide, windows, entryRecess, bathPlan, galleryPlan)
    const daylight = roomDaylight(floorId, houseSide, windows, bathPlan, entryRecess, galleryPlan)
    return [...floor.rooms.map(room => ({ id: `${floorId}-${room.id}`, parts: room.parts, strength: room.id === 'living' ? .65 : THREE.MathUtils.clamp(800 / area(room.parts) / 55, .4, .85) })), { id: `${floorId}-stairs`, parts: [rect(stair.x,stair.z,stair.width,stair.depth)], strength: .55 }].flatMap(room => room.parts.map(part => ({
      id: room.id, floor: floorId, strength: room.strength, roomArea:area(room.parts),
      daylight: daylight.find(source => source.id === room.id)!,
      min: new THREE.Vector3(part.x - .025, elevations[floorId] - .025, part.z - .025),
      max: new THREE.Vector3(part.x + part.width + .025, Math.max(elevations[floorId] + (floorId === 'DG' ? roofHeight(5) : room.id.endsWith('-stairs') ? storeyRise(floorId) : floor.height), timberCeilingLevels(floorId)?.bay ?? 0) + .025, part.z + part.depth + .025),
    })))
  })
  const uniforms = {
    bounceMin: { value: volumes.map(volume => volume.min) },
    bounceMax: { value: volumes.map(volume => volume.max) },
    bounceStrength: { value: volumes.map(() => 0) },
    // Pack the lamp location and intensity into the same one-vector-per-volume
    // budget as the old scalar array. No extra light/shadow or texture pass.
    roomLampSources: { value: volumes.map(()=>new THREE.Vector4(0,0,0,0)) },
    photoLampMode: { value: 0 },
    previewFill:{value:0},
    bounceCoordinates: { value: coordinates },
    bounceFloor: { value: volumes.map(v=>v.floor==='DG'?2:v.floor==='EG'?1:0) },
    bounceRoof: { value: new THREE.Vector4(house.north,house.south,elevations.DG+house.knee,Math.tan(house.pitch*Math.PI/180)) },
    bounceRecess: { value: recess ? new THREE.Vector4(recess.x,recess.z,recess.x+recess.width,recess.z+recess.depth) : new THREE.Vector4(1,1,-1,-1) },
    roomDaylightLevel: { value: 0 },
    roomDaylightSources: { value: volumes.map(volume => new THREE.Vector3(volume.daylight.center.x, volume.daylight.center.y, volume.daylight.strength)) },
  }
  for (const material of materials) {
    if (!(material instanceof THREE.MeshStandardMaterial) || material.transparent || exteriorMaterials.has(material)) continue
    const compile = material.onBeforeCompile, cacheKey = material.customProgramCacheKey()
    const inset=insetMaterials.has(material)
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer)
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = `uniform mat4 bounceCoordinates; varying vec3 bouncePosition;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 bounceVertex = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
          bounceVertex = batchingMatrix * bounceVertex;
        #endif
        #ifdef USE_INSTANCING
          bounceVertex = instanceMatrix * bounceVertex;
        #endif
        bouncePosition = (bounceCoordinates * modelMatrix * bounceVertex).xyz;
        ${inset ? `// The inner frame is recessed in the wall opening; sample the room side.
        bouncePosition.x = clamp(bouncePosition.x, ${house.west+.006}, ${house.east-.006});
        bouncePosition.z = clamp(bouncePosition.z, ${house.north+.006}, ${house.south-.006});` : ''}
      `)
      shader.fragmentShader = `varying vec3 bouncePosition; uniform vec3 bounceMin[${volumes.length}]; uniform vec3 bounceMax[${volumes.length}]; uniform vec4 roomLampSources[${volumes.length}]; uniform float photoLampMode; uniform float previewFill; uniform float bounceFloor[${volumes.length}]; uniform vec4 bounceRoof; uniform vec4 bounceRecess; uniform float roomDaylightLevel; uniform vec3 roomDaylightSources[${volumes.length}];\n${shader.fragmentShader}`.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float roomBounce = 0.0;
        float roomCoverage=0.0;
        float daylightBounce = 0.0;
        for (int volume = 0; volume < ${volumes.length}; volume++) {
          vec3 inside = step(bounceMin[volume], bouncePosition) * step(bouncePosition, bounceMax[volume]);
          float volumeMask = inside.x * inside.y * inside.z;
          // Attic room boxes reach the ridge, but the air volume ends at the
          // sloping underside. Without this clip, daytime bounce appears as
          // bright rectangular stripes on both the roof tiles and PV panels.
          if (bounceFloor[volume] > 1.5) {
            float ceilingY = bounceRoof.z + min(bouncePosition.z - bounceRoof.x, bounceRoof.y - bouncePosition.z) * bounceRoof.w;
            volumeMask *= step(bouncePosition.y, ceilingY + 0.025);
          }
          if (bounceFloor[volume] > 0.5 && bounceFloor[volume] < 1.5) {
            vec2 inRecess = step(bounceRecess.xy, bouncePosition.xz) * step(bouncePosition.xz, bounceRecess.zw);
            volumeMask *= 1.0 - inRecess.x * inRecess.y;
          }
          roomCoverage=max(roomCoverage,volumeMask);
          float lampFalloff = 1.0;
          if (photoLampMode > 0.5) {
            vec3 lampDelta = bouncePosition - roomLampSources[volume].xyz;
            lampFalloff = 0.64 + 0.36 / (1.0 + 0.12 * dot(lampDelta,lampDelta));
          }
          roomBounce = max(roomBounce, volumeMask * roomLampSources[volume].w * lampFalloff);
          vec2 windowDistance = bouncePosition.xz - roomDaylightSources[volume].xy;
          float daylightFalloff = 0.35 + 0.65 / (1.0 + 0.055 * dot(windowDistance, windowDistance));
          daylightBounce = max(daylightBounce, volumeMask * roomDaylightSources[volume].z * daylightFalloff);
        }
        vec3 bounceNormal = inverseTransformDirection(normal, viewMatrix);
        float floorReflection = 0.55 + 0.45 * max(0.0, -bounceNormal.y);
        reflectedLight.indirectDiffuse += material.diffuseColor * vec3(0.94,0.96,1.0) * roomCoverage * previewFill;
        reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1.0, 0.82, 0.62) * roomBounce * floorReflection;
        reflectedLight.indirectDiffuse += material.diffuseColor * vec3(0.94, 0.97, 1.0) * daylightBounce * roomDaylightLevel * (0.8 + 0.2 * max(0.0, -bounceNormal.y));
      `)
    }
    material.customProgramCacheKey = () => `${cacheKey}-room-bounce-${volumes.length}-daylight-v5${inset?'-inset':''}`
    material.needsUpdate = true
  }
  return { volumes, uniforms, contains: (volume:typeof volumes[number],point:THREE.Vector3)=>insideIndoorBounce(point,volume,recess), setDaylight(strength: number) { uniforms.roomDaylightLevel.value = strength },
    setPreviewFill(strength:number) {uniforms.previewFill.value=strength},
    // Every visible fixture contributes to its actual room, independent of the
    // viewer. Aggregate lumens and a weighted source centre once per draw.
    // Restore preview values afterwards, including nested mirror renders.
    beginPhotoLamps(lamps:readonly PhotoLamp[]) {
      const previous = uniforms.roomLampSources.value.map(v=>v.clone())
      const previousMode = uniforms.photoLampMode.value
      const byRoom = new Map<string,{position:THREE.Vector3; lumens:number}>()
      for(const lamp of lamps) {
        if(lamp.lumens<=0)continue
        const preferred = `${lamp.floor}-${lamp.room}`
        const candidates=volumes.filter(v=>v.floor===lamp.floor)
        const contains=(v:typeof volumes[number])=>lamp.x>=v.min.x&&lamp.x<=v.max.x&&lamp.z>=v.min.z&&lamp.z<=v.max.z
        const room = candidates.find(v=>v.id===preferred&&contains(v)) ?? candidates.find(contains) ?? candidates.find(v=>v.id===preferred)
        if(!room) continue
        let sum=byRoom.get(room.id)
        if(!sum){sum={position:new THREE.Vector3(),lumens:0};byRoom.set(room.id,sum)}
        sum.position.addScaledVector(new THREE.Vector3(lamp.x,lamp.y,lamp.z),lamp.lumens);sum.lumens+=lamp.lumens
      }
      uniforms.photoLampMode.value=1
      volumes.forEach((v,i)=>{
        const sum=byRoom.get(v.id)
        if(!sum){uniforms.roomLampSources.value[i].set(0,0,0,0);return}
        const p=sum.position.clone().divideScalar(sum.lumens)
        uniforms.roomLampSources.value[i].set(p.x,p.y,p.z,Math.min(2.4,.009*sum.lumens/Math.max(1,v.roomArea)))
      })
      return ()=>{uniforms.photoLampMode.value=previousMode;previous.forEach((v,i)=>uniforms.roomLampSources.value[i].copy(v))}
    }, update(states: Record<string, boolean>, activeFloor: FloorId) {
    volumes.forEach((volume, index) => {
      const strength=interiorLightingEnabled && volume.floor === activeFloor && (states[volume.id] ?? volume.floor === 'KG') ? volume.strength : 0
      uniforms.bounceStrength.value[index]=strength
      uniforms.roomLampSources.value[index].set(0,0,0,strength)
    })
  } }
}