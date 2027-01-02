import {windowSills} from './windowSill'
import * as THREE from 'three'
import { area, elevations, house, makeFloor, roofInnerElevation, stair, rect, storeyRise } from './model'
import type { Floor, FloorId, Rect, WindowEdits } from './model'
import { roomDaylight, stairLanding } from './roomDaylight'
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

// Door leaves sit in the centre of a partition, outside the adjacent room
// volumes. Sample a little way out of the visible face, toward the room
// actually illuminating it. Horizontal leaves/edges keep their own sample.
// Small interior-only gap around door jambs and lining returns. The CPU
// mirror is also used to sample real partition geometry in regression tests.
export function revealLightingWeight(point:THREE.Vector3, volume:{floor:FloorId;min:THREE.Vector3;max:THREE.Vector3},recess?:Rect) {
  if(point.x<house.west-.001||point.x>house.east+.001||point.z<house.north-.001||point.z>house.south+.001||point.y<volume.min.y||point.y>volume.max.y)return 0
  if(volume.floor==='DG'&&point.y>roofInnerElevation(point.z)+.025)return 0
  if(volume.floor==='EG'&&recess&&point.x>=recess.x&&point.x<=recess.x+recess.width&&point.z>=recess.z&&point.z<=recess.z+recess.depth)return 0
  const dx=Math.max(0,volume.min.x-point.x,point.x-volume.max.x),dz=Math.max(0,volume.min.z-point.z,point.z-volume.max.z)
  return 1-THREE.MathUtils.smoothstep(Math.hypot(dx,dz),.085,.17)
}

export function doorLightingSample(position:THREE.Vector3,normal:THREE.Vector3) {
  const n=new THREE.Vector3(normal.x,0,normal.z)
  return position.clone().addScaledVector(n,.18/Math.max(n.length(),.1))
}

// The habitable floor-area polygons deliberately subtract the footprint of
// every partition, even a half-height screen. Lighting, unlike floor area,
// must include the uninterrupted air and ceiling above such a screen, as
// well as its exposed top. Assign the small gaps to the adjoining room.
// Coalesce the exact union to keep the mobile shader's uniform budget small.
function lightingFootprints(floor:Floor):Map<string,Rect[]> {
  const parts=new Map(floor.rooms.map(room=>[room.id,room.parts.map(p=>({...p}))]))
  const eps=1e-6
  const interval=(a:number,b:number,c:number,d:number)=>Math.max(0,Math.min(b,d)-Math.max(a,c))
  function contact(a:Rect,b:Rect) {
    const dx=interval(a.x,a.x+a.width,b.x,b.x+b.width),dz=interval(a.z,a.z+a.depth,b.z,b.z+b.depth)
    const touchX=Math.abs(a.x+a.width-b.x)<eps||Math.abs(b.x+b.width-a.x)<eps
    const touchZ=Math.abs(a.z+a.depth-b.z)<eps||Math.abs(b.z+b.depth-a.z)<eps
    return (touchX?dz:0)+(touchZ?dx:0)+dx*dz
  }
  for(const w of floor.walls) {
    if(w.height===undefined||w.height>=floor.height-eps||w.height<=eps)continue
    const ranked=floor.rooms.map(room=>({id:room.id,score:room.parts.reduce((sum,p)=>sum+contact(w,p),0)})).sort((a,b)=>b.score-a.score)
    // Wet-room service elements belong to their enclosing bath, not the
    // stairs or a neighbour touching the external side of the partition.
    const bathroom=w.id.startsWith('og_bath_')&&parts.has('bath')?'bath':undefined
    const owner=bathroom??(ranked[0]?.score>eps?ranked[0].id:undefined)
    if(owner)parts.get(owner)!.push(rect(w.x,w.z,w.width,w.depth))
  }
  function union(rects:Rect[]):Rect[] {
    const snap=(n:number)=>Math.round(n*1e6)/1e6
    const edges=(axis:'x'|'z',size:'width'|'depth')=>[...new Set(rects.flatMap(r=>[snap(r[axis]),snap(r[axis]+r[size])]))].sort((a,b)=>a-b)
    const xs=edges('x','width'),zs=edges('z','depth'),out:Rect[]=[]
    for(let j=1;j<zs.length;j++){
      const z=zs[j-1],Z=zs[j],row:Rect[]=[]
      for(let i=1;i<xs.length;i++){
        const x=xs[i-1],X=xs[i],cx=(x+X)/2,cz=(z+Z)/2
        if(!rects.some(r=>cx>r.x-eps&&cx<r.x+r.width+eps&&cz>r.z-eps&&cz<r.z+r.depth+eps))continue
        const last=row.at(-1)
        if(last&&Math.abs(last.x+last.width-x)<eps)last.width=X-last.x
        else row.push(rect(x,z,X-x,Z-z))
      }
      for(const r of row){
        const previous=out.find(p=>Math.abs(p.x-r.x)<eps&&Math.abs(p.width-r.width)<eps&&Math.abs(p.z+p.depth-r.z)<eps)
        if(previous)previous.depth=r.z+r.depth-previous.z
        else out.push(r)
      }
    }
    return out
  }
  // Either sweep direction can give a more compact exact cover. Retain the
  // input cover itself if it is already smaller (the shader combines via max,
  // so even overlapping rectangles do not add light twice).
  const transpose=(r:Rect)=>rect(r.z,r.x,r.depth,r.width)
  return new Map([...parts].map(([id,rects])=>{
    const candidates=[rects,union(rects),union(rects.map(transpose)).map(transpose)]
    return [id,candidates.sort((a,b)=>a.length-b.length)[0]]
  }))
}

export function createIndirectLighting(floors: FloorId[], materials: THREE.Material[], coordinates = new THREE.Matrix4(), houseSide: 'east' | 'west' = 'east', windows?: WindowEdits, bathPlan?: import('./familyWindows').BathPlan, entryRecess = false, galleryPlan?: import('./galleryLayout').GalleryPlan, exteriorMaterials:ReadonlySet<THREE.Material>=new Set(), insetMaterials:ReadonlySet<THREE.Material>=new Set(), doorMaterials:ReadonlySet<THREE.Material>=new Set(), roofInsetMaterials:ReadonlySet<THREE.Material>=new Set(), revealMaterials:ReadonlySet<THREE.Material>=new Set(), sillMaterials:ReadonlySet<THREE.Material>=new Set()) {
  const recess = entryRecess && floors.includes('EG') ? makeFloor('EG',houseSide,windows,true,bathPlan,galleryPlan).entryRecess : undefined
  // The actual ridge is about 5.293 m into the house, not 5 m. Finish the
  // room box at the true peak, then use the existing sloped-ceiling mask to
  // discard every point outside the roof. An arbitrary 5 m sample used to
  // remove indoor lighting across a roughly half-metre band at the ridge.
  const atticPeak=roofInnerElevation((house.north+house.south)/2)
  const openDoors=new Map<string,number>()
  const landingIds=new Map<FloorId,string>()
  const sills=floors.flatMap(id=>windowSills(makeFloor(id,houseSide,windows,entryRecess,bathPlan,galleryPlan)))
  const sillGLSL=sills.map(s=>{const num=(n:number)=>n.toFixed(5);const component=s.inwardX!==0?'x':'z';const inner=s.inwardX>0?s.maxX+.065:s.inwardX<0?s.minX-.065:s.inwardZ>0?s.maxZ+.065:s.minZ-.065;return `if(abs(bouncePosition.y-(${num(s.height)}))<=.035 && all(greaterThanEqual(bouncePosition.xz,vec2(${num(s.minX)},${num(s.minZ)}))) && all(lessThanEqual(bouncePosition.xz,vec2(${num(s.maxX)},${num(s.maxZ)})))) bounceSample.${component}=${num(inner)};`}).join('\n')
  const sillKey=[...sillGLSL].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261).toString(16)
  const volumes = floors.flatMap(floorId => {
    const floor = makeFloor(floorId, houseSide, windows, entryRecess, bathPlan, galleryPlan)
    const landing=stairLanding(floor);if(landing)landingIds.set(floorId,floorId+'-'+landing.id)
    const lightingParts=lightingFootprints(floor)
    const daylight = roomDaylight(floorId, houseSide, windows, bathPlan, entryRecess, galleryPlan)
    return [...floor.rooms.map(room => ({ id: `${floorId}-${room.id}`, parts: lightingParts.get(room.id)!, actualArea:area(room.parts), strength: room.id === 'living' ? .65 : THREE.MathUtils.clamp(800 / area(room.parts) / 55, .4, .85) })), { id: `${floorId}-stairs`, parts: [rect(stair.x,stair.z,stair.width,stair.depth)],actualArea:stair.width*stair.depth, strength: .55 }].flatMap(room => room.parts.map(part => ({
      id: room.id, floor: floorId, strength: room.strength, roomArea:room.actualArea,
      daylight: daylight.find(source => source.id === room.id)!,
      min: new THREE.Vector3(part.x - .025, elevations[floorId] - .025, part.z - .025),
      max: new THREE.Vector3(part.x + part.width + .025, Math.max(floorId === 'DG' ? atticPeak : elevations[floorId] + (room.id.endsWith('-stairs') ? storeyRise(floorId) : floor.height), timberCeilingLevels(floorId)?.bay ?? 0) + .025, part.z + part.depth + .025),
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
    const inset=insetMaterials.has(material), door=doorMaterials.has(material),roofInset=roofInsetMaterials.has(material),reveal=revealMaterials.has(material),sill=sillMaterials.has(material)&&sills.length>0
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer)
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = `uniform mat4 bounceCoordinates; ${roofInset?'uniform vec4 bounceRoof;':''} varying vec3 bouncePosition;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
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
        ${roofInset?`// Only the white room-facing skylight frame/reveal samples the adjacent attic air.
        bouncePosition.y=min(bouncePosition.y,bounceRoof.z+min(bouncePosition.z-bounceRoof.x,bounceRoof.y-bouncePosition.z)*bounceRoof.w-.015);` : ''}
      `)
      shader.fragmentShader = `varying vec3 bouncePosition; ${door?'uniform mat4 bounceCoordinates;':''} uniform vec3 bounceMin[${volumes.length}]; uniform vec3 bounceMax[${volumes.length}]; uniform vec4 roomLampSources[${volumes.length}]; uniform float photoLampMode; uniform float previewFill; uniform float bounceFloor[${volumes.length}]; uniform vec4 bounceRoof; uniform vec4 bounceRecess; uniform float roomDaylightLevel; uniform vec3 roomDaylightSources[${volumes.length}];\n${shader.fragmentShader}`.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float roomBounce = 0.0;
        float roomCoverage=0.0;
        float daylightBounce = 0.0;
        vec3 bounceSample=bouncePosition;
        ${sill?`// Only the exposed floor within the roomward half of actual
        // full-height facade openings samples its adjacent room in fallback.
        if(inverseTransformDirection(normal,viewMatrix).y>.8 && (bouncePosition.x>=${house.east-.001}||bouncePosition.x<=${house.west+.001}||bouncePosition.z>=${house.south-.001}||bouncePosition.z<=${house.north+.001}${recess?`|| (abs(bouncePosition.y)<.06&&all(greaterThanEqual(bouncePosition.xz,bounceRecess.xy-vec2(.35)))&&all(lessThanEqual(bouncePosition.xz,bounceRecess.zw+vec2(.35))))`:''})) {
        ${sillGLSL}
        }`:''}
        ${reveal?`float revealCoverage=0.0; float revealLamp=0.0; float revealDaylight=0.0;`:''}
        ${door?`// Sample into the room on this face; works for closed and swinging leaves.
        vec3 doorNormal=mat3(bounceCoordinates)*inverseTransformDirection(normal,viewMatrix);
        vec2 doorHorizontal=doorNormal.xz;
        vec3 doorSample=bouncePosition+vec3(doorHorizontal.x,0.0,doorHorizontal.y)*(.18/max(length(doorHorizontal),.1));`:''}
        for (int volume = 0; volume < ${volumes.length}; volume++) {
          vec3 inside = step(bounceMin[volume], bounceSample) * step(bounceSample, bounceMax[volume]);
          float volumeMask = inside.x * inside.y * inside.z;
          ${door?`// The direct sample is retained when the door swings into a room.
          vec3 doorInside=step(bounceMin[volume],doorSample)*step(doorSample,bounceMax[volume]);
          volumeMask=max(volumeMask,doorInside.x*doorInside.y*doorInside.z);`:''}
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
          ${reveal?`// Only a room-facing plaster finish can sample a narrow gap.
          // Door jambs/lintels and plaster returns lie inside partition thickness.
          // The fallback is never used where any real room already owns the face.
          vec2 revealDistance=max(max(bounceMin[volume].xz-bouncePosition.xz,bouncePosition.xz-bounceMax[volume].xz),vec2(0.0));
          float revealMask=(1.0-smoothstep(.085,.17,length(revealDistance)))*inside.y;
          if(bouncePosition.x<${house.west-.001} || bouncePosition.x>${house.east+.001} || bouncePosition.z<${house.north-.001} || bouncePosition.z>${house.south+.001}) revealMask=0.0;
          if(bounceFloor[volume]>1.5) revealMask*=step(bouncePosition.y,bounceRoof.z+min(bouncePosition.z-bounceRoof.x,bounceRoof.y-bouncePosition.z)*bounceRoof.w+.025);
          if(bounceFloor[volume]>.5&&bounceFloor[volume]<1.5){
            vec2 revealRecess=step(bounceRecess.xy,bouncePosition.xz)*step(bouncePosition.xz,bounceRecess.zw);
            revealMask*=1.0-revealRecess.x*revealRecess.y;
          }`:''}
          roomCoverage=max(roomCoverage,volumeMask);
          float lampFalloff = 1.0;
          if (photoLampMode > 0.5) {
            vec3 lampDelta = bounceSample - roomLampSources[volume].xyz;
            lampFalloff = 0.64 + 0.36 / (1.0 + 0.12 * dot(lampDelta,lampDelta));
          }
          roomBounce = max(roomBounce, volumeMask * roomLampSources[volume].w * lampFalloff);
          vec2 windowDistance = bounceSample.xz - roomDaylightSources[volume].xy;
          float daylightFalloff = 0.35 + 0.65 / (1.0 + 0.055 * dot(windowDistance, windowDistance));
          daylightBounce = max(daylightBounce, volumeMask * roomDaylightSources[volume].z * daylightFalloff);
          ${reveal?`revealCoverage=max(revealCoverage,revealMask);
          revealLamp=max(revealLamp,revealMask*roomLampSources[volume].w*lampFalloff);
          revealDaylight=max(revealDaylight,revealMask*roomDaylightSources[volume].z*daylightFalloff);`:''}
        }
        ${reveal?`if(roomCoverage<.5){roomCoverage=revealCoverage; roomBounce=revealLamp; daylightBounce=revealDaylight;}`:''}
        vec3 bounceNormal = inverseTransformDirection(normal, viewMatrix);
        float floorReflection = 0.55 + 0.45 * max(0.0, -bounceNormal.y);
        reflectedLight.indirectDiffuse += material.diffuseColor * vec3(0.94,0.96,1.0) * roomCoverage * previewFill;
        reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1.0, 0.82, 0.62) * roomBounce * floorReflection;
        reflectedLight.indirectDiffuse += material.diffuseColor * vec3(0.94, 0.97, 1.0) * daylightBounce * roomDaylightLevel * (0.8 + 0.2 * max(0.0, -bounceNormal.y));
      `)
    }
    material.customProgramCacheKey = () => `${cacheKey}-room-bounce-${volumes.length}-daylight-v9${inset?'-inset':''}${door?'-door-face':''}${roofInset?'-roof-inset':''}${reveal?'-reveal':''}${sill?'-window-sill-'+sillKey:''}`
    material.needsUpdate = true
  }
  return { volumes, uniforms,
    setOpening(id:string,amount:number) {
      // Only actual interior door entries are inspected by roomDaylight.
      if((openDoors.get(id)??0)===amount)return
      if(amount>0)openDoors.set(id,amount);else openDoors.delete(id)
      const floor=id.slice(0,2) as FloorId
      if(!floors.includes(floor))return
      for(const affected of floors.filter(id=>elevations[id]>=elevations[floor])){
        const daylight=roomDaylight(affected,houseSide,windows,bathPlan,entryRecess,galleryPlan,openDoors)
        volumes.forEach((v,i)=>{if(v.floor!==affected)return;const d=daylight.find(s=>s.id===v.id)!;v.daylight=d;uniforms.roomDaylightSources.value[i].set(d.center.x,d.center.y,d.strength)})
      }
    }, contains: (volume:typeof volumes[number],point:THREE.Vector3)=>insideIndoorBounce(point,volume,recess), setDaylight(strength: number) { uniforms.roomDaylightLevel.value = strength },
    setPreviewFill(strength:number) {uniforms.previewFill.value=strength},
    // Every visible fixture contributes to its actual room, independent of the
    // viewer. Aggregate lumens and a weighted source centre once per draw.
    // Restore preview values afterwards, including nested mirror renders.
    beginPhotoLamps(lamps:readonly PhotoLamp[]) {
      const previous = uniforms.roomLampSources.value.map(v=>v.clone())
      const previousMode = uniforms.photoLampMode.value
      const sharedAreas=new Map<string,number>()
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
      // Top landing and stairwell are one open air volume. The DG pendant
      // illuminates both, not just the little habitable-floor polygon with
      // its footprint. Normalize by their combined area, no new light.
      const hall=landingIds.get('DG')
      if(hall){
        const ids=[hall,'DG-stairs'],entries=ids.flatMap(id=>byRoom.get(id)?[byRoom.get(id)!]:[])
        if(entries.length){
          const position=new THREE.Vector3(),lumens=entries.reduce((sum,e)=>sum+e.lumens,0)
          entries.forEach(e=>position.add(e.position))
          const totalArea=ids.reduce((sum,id)=>sum+(volumes.find(v=>v.id===id)?.roomArea??0),0)
          const joint={position,lumens}
          ids.forEach(id=>byRoom.set(id,joint))
          // Combined room area is applied below, not duplicated lumens.
          volumes.forEach(v=>{if(ids.includes(v.id)) sharedAreas.set(v.id,totalArea)})
        }
      }
      uniforms.photoLampMode.value=1
      volumes.forEach((v,i)=>{
        const sum=byRoom.get(v.id)
        if(!sum){uniforms.roomLampSources.value[i].set(0,0,0,0);return}
        const p=sum.position.clone().divideScalar(sum.lumens)
        uniforms.roomLampSources.value[i].set(p.x,p.y,p.z,Math.min(2.4,.009*sum.lumens/Math.max(1,sharedAreas.get(v.id)??v.roomArea)))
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