import {expect,it,vi} from 'vitest'
import * as T from 'three'

it.each(['','sitznische2'])('finished wall fittings exactly mounted and clear in active layout %s',async variant=>{
  vi.resetModules();vi.stubGlobal('location',{search:variant?'?variante='+variant:''})
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  try{
    const {initialSettings:s}=await import('./context'),{makeFloor,housePlacement}=await import('./model')
    const {electricalPlan,electricalPlacementValid,electricalPlate}=await import('./electricalPlan')
    const {buildScene}=await import('./scene')
    const {visibleElectricalSwitch,toggleWallCircuit,fixtureRoom,fixtureSwitchKey}=await import('./lampSwitches')
    const make=(id:'EG'|'OG'|'DG')=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
    const plans=(['EG','OG','DG'] as const).map(make),points=plans.flatMap(electricalPlan)
    expect(plans.map(f=>electricalPlan(f).length)).toEqual([11,14,9])
    expect(points.filter(p=>p.kind==='switch')).toHaveLength(16)
    expect(points.filter(p=>p.kind==='socket')).toHaveLength(18)
    expect(points.filter(p=>p.sockets===2).length).toBeGreaterThan(9)
    expect(new Set(points.map(p=>p.id)).size).toBe(points.length)
    for(const f of plans){
      const p=electricalPlan(f)
      for(const point of p)expect(electricalPlacementValid(f,point),point.id).toBe(true)
      // All regularly occupied rooms have a switch; stairs have access from both ends.
      for(const room of f.rooms)expect(points.some(p=>p.kind==='switch'&&p.circuit===`${f.id}-${room.id}`),`${f.id}-${room.id}`).toBe(true)
    }
    for(const c of ['EG-stairs','OG-stairs'])expect(points.filter(p=>p.circuit===c)).toHaveLength(2)
    const bath=plans[1],vanity=points.find(p=>p.id==='OG-socket-vanity')!
    for(const wet of bath.furniture.filter(f=>['bath-tub','bath-shower'].includes(f.id))){
      const gap=Math.hypot(Math.max(wet.x-vanity.x,vanity.x-wet.x-wet.width,0),Math.max(wet.z-vanity.z,vanity.z-wet.z-wet.depth,0))
      expect(gap).toBeGreaterThan(.60)
    }
    // The pending coordinated mirrored DG / narrow gallery windows must not
    // affect electrical fittings; user-edited openings are checked afresh.
    const mirrored=structuredClone(s.windows!)
    mirrored['OG-o03a-gallery-east']={...mirrored['OG-o03a-gallery-east'],start:3.55,width:.464}
    mirrored['DG-d01-child1-east']={...mirrored['DG-d01-child1-east'],start:3.55,width:1.16,windowLayout:{columns:2,split:.4,frenchBalcony:1.05,fields:[{fixed:true,hinge:'start'},{fixed:false,hinge:'end'}]}}
    for(const f of plans)expect(electricalPlan(makeFloor(f.id,'east',mirrored,s.entryRecess,s.bathPlan,s.galleryPlan))).toEqual(electricalPlan(f))
    const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
    try{
      model.group.updateMatrixWorld(true)
      const house=model.group.getObjectByName('house-east')!,fittings=model.group.getObjectByName('interior-electrical-fittings')!
      expect(fittings.children).toHaveLength(3)
      const fittedBoxes:T.Box3[]=[]
      for(const p of points){
        const fixture=fittings.getObjectByName('electrical-'+p.id)!,f=plans.find(f=>f.id===p.floor)!,wall=f.walls.find(w=>w.id===p.wallId)!
        expect(fixture).toBeDefined()
        const position=fixture.getWorldPosition(new T.Vector3()),expected=house.localToWorld(new T.Vector3(p.x,f.elevation+p.height,p.z))
        expect(position.distanceTo(expected)).toBeLessThan(1e-6)
        const bb=new T.Box3().setFromObject(fixture),size=bb.getSize(new T.Vector3())
        fittedBoxes.push(bb)
        expect(size[wall.axis]).toBeCloseTo(p.width,5)
        expect(size.y).toBeCloseTo(electricalPlate.height,5)
        const normal=new T.Vector3(wall.axis==='z'?p.face:0,0,wall.axis==='x'?p.face:0)
        const across=wall.axis==='z'?'x':'z',back=p.face===1?bb.min[across]:bb.max[across]
        expect(Math.abs(back-position[across])).toBeLessThan(.001) // seated on actual wall, not floating
        expect(size[across]).toBeLessThan(.010)
        const ray=new T.Raycaster(position.clone().addScaledVector(normal,.08),normal.clone().negate(),0,.1)
        const hits=ray.intersectObject(model.group,true),hit=hits.find(item=>item.object.visible)
        expect(hit?.object.parent, p.id).toBe(fixture)
        if(p.kind==='switch')expect(visibleElectricalSwitch(hits)).toBe(p.circuit)
        else expect(visibleElectricalSwitch(hits)).toBeUndefined()
      }
      // Swept leaves must never overlap the tiny plate, even when opened.
      for(const door of model.doors.filter(d=>d.kind==='door'||d.kind==='window')){
        for(const degree of [0,.25,.5,.75,1]){
          model.setOpening(door.id,degree)
          const box=new T.Box3().setFromObject(door.pivot)
          expect(fittedBoxes.some(p=>p.intersectsBox(box)),`${door.id} at ${degree}`).toBe(false)
        }
        model.setOpening(door.id,0)
      }
      const circuits=new Set<string>()
      model.group.traverse(o=>{
        const spec=o.userData.giFixture
        if(!spec||spec.exterior)return
        const floor=plans.find(f=>f.id===spec.floor)!,where=o.getWorldPosition(new T.Vector3())
        circuits.add(`${floor.id}-${fixtureRoom(floor,spec,where.x-housePlacement.x,where.z-housePlacement.z)}`)
      })
      for(const circuit of new Set(points.flatMap(p=>p.circuit?[p.circuit]:[]))){
        expect(circuits.has(circuit),circuit).toBe(true)
        const settings={...s,lampMode:'off' as const,lights:{}}
        const lights=toggleWallCircuit(settings,circuit,model.group,plans,housePlacement.x,housePlacement.z)
        expect(lights[circuit],circuit).toBe(true)
        expect(toggleWallCircuit({...settings,lights},circuit,model.group,plans,housePlacement.x,housePlacement.z)[circuit]).toBe(false)
      }
      const room='DG-child-north',key=fixtureSwitchKey(room,'DG-north')
      const lights=toggleWallCircuit({...s,lampMode:'off',lights:{[key]:true,'EG-living':true}},room,model.group,plans,housePlacement.x,housePlacement.z)
      expect(lights[room]).toBe(false);expect(lights[key]).toBeUndefined();expect(lights['EG-living']).toBe(true)
      const switchObject=fittings.getObjectByName('electrical-DG-switch-child-north')!.children[0]
      const occluder=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial())
      expect(visibleElectricalSwitch([{object:occluder,distance:.1,point:new T.Vector3()},{object:switchObject,distance:.2,point:new T.Vector3()}])).toBeUndefined()
      occluder.geometry.dispose();occluder.material.dispose()
    }finally{model.dispose()}
  }finally{vi.unstubAllGlobals()}
},60000)
