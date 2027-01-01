import { test,expect,vi } from 'vitest'

test.each(['','sitznische2'])('practical lighting and room circuits in %s',async variant=>{
  vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
  try {
    const THREE=await import('three')
    const {createFixtureModels}=await import('./fixtureModels')
    const {initialSettings}=await import('./context')
    const {floorIds,makeFloor,stairSolids,storeyRise}=await import('./model')
    const {fixtureRoom,fixtureLightFactor,visibleLamp}=await import('./lampSwitches')
    const settings={...initialSettings,lampMode:'auto' as const,hour:23}
    const floors=floorIds.map(id=>makeFloor(id,'east',settings.windows,settings.entryRecess,settings.bathPlan,settings.galleryPlan))
    const result=createFixtureModels(floorIds,true,0,0,{plans:floors})
    try{
      result.setCeiling(settings.interiorCeiling,settings.interiorCeilingOG)
      result.group.updateMatrixWorld(true)
      const models=result.models
      expect(new Set(models.map(m=>m.spec.id)).size).toBe(models.length)
      const find=(id:string)=>models.find(m=>m.spec.id===id)!
      const dining=find('EG-pendant-1'),table=floors.find(f=>f.id==='EG')!.furniture.find(f=>f.id==='dining')!
      expect(find('EG-pendant-2')).toBeUndefined()
      expect(dining.spec.type).toBe('linear-pendant')
      expect(dining.spec.beam).toBeGreaterThan(200)
      expect(dining.spec.position[0]).toBeCloseTo(table.x+table.width/2,6)
      expect(dining.spec.position[2]).toBeCloseTo(table.z+table.depth/2,6)
      expect(dining.spec.depth).toBeLessThan(table.depth)
      expect(dining.fixture.children.filter(o=>o.name==='EG-pendant-1-ceiling-mount')).toHaveLength(2)
      const diskIds=['EG-living-opal','OG-office','OG-office-pocket','DG-north','DG-south','DG-hall']
      diskIds.forEach(id=>{
        const m=find(id)
        expect(m.spec.type,id).toBe('flush')
        expect(m.spec.beam,id).toBeGreaterThan(200)
        expect(m.fixture.getObjectByName(id+'-ceiling-mount'),id).toBeTruthy()
      })
      for(const id of ['EG-utility-service','OG-office-pocket','OG-bath-shower','DG-hall-wall','DG-north-corner','DG-south-corner']){
        expect(find(id),id).toBeDefined()
      }
      // The service-area sconce is deliberately attached below the upper
      // run of the EG stair, rather than inventing a ceiling in the cutout.
      const service=find('EG-utility-service'),serviceBox=new THREE.Box3().setFromObject(service.fixture)
      const wallMount=service.fixture.getObjectByName('EG-utility-service-wall-mount')!
      expect(wallMount).toBeTruthy()
      expect(new THREE.Box3().setFromObject(wallMount).min.x).toBeCloseTo(service.spec.wallX!,6)
      for(const tread of stairSolids(storeyRise('EG'),'EG')){
        const box=new THREE.Box3(new THREE.Vector3(tread.x,tread.bottom,tread.z),new THREE.Vector3(tread.x+tread.width,tread.bottom+tread.height,tread.z+tread.depth))
        expect(box.intersectsBox(serviceBox),tread.id+' / service lamp').toBe(false)
      }
      // Every actual enclosed room has at least one available automatically
      // lit circuit in the evening, plus individually selectable fixtures.
      for(const floor of floors){
        for(const room of floor.rooms){
          const roomLights=models.filter(m=>m.spec.floor===floor.id&&fixtureRoom(floor,m.spec,m.spec.position[0],m.spec.position[2])===room.id)
          expect(roomLights.length,floor.id+'-'+room.id).toBeGreaterThan(0)
          expect(roomLights.some(m=>fixtureLightFactor(settings,floor.id+'-'+room.id,m.spec.id,m.spec.evening)>0),floor.id+'-'+room.id).toBe(true)
        }
      }
      for(const {spec,fixture} of models){
        const shade=fixture.getObjectByName(spec.id+'-diffuser')!
        expect(shade.userData.giFixture.id).toBe(spec.id)
        expect(visibleLamp([{object:shade,distance:1,point:new THREE.Vector3()}])?.spec.id).toBe(spec.id)
      }
      const finish=(id:string,hex:string)=>find(id).fixture.children.some(o=>o instanceof THREE.Mesh&&(o.material as InstanceType<typeof THREE.MeshStandardMaterial>).color?.getHexString()===hex)
      expect(finish('EG-sofa-lamp','67767d')).toBe(true)
      expect(finish('DG-north-desk','788674')).toBe(true)
      expect(finish('DG-south-bed','a76a58')).toBe(true)
    }finally{result.dispose()}
  }finally{vi.unstubAllGlobals()}
},60000)
