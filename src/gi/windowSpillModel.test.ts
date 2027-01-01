import {test,expect,vi} from 'vitest'

test.each(['','sitznische2'])('full mobile house %s has bounded physical window-spill field',async variant=>{
  vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
  const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  try{
    const {initialSettings}=await import('../context')
    const {buildScene}=await import('../scene')
    const {makeFloor,floorIds}=await import('../model')
    const {buildGiLayout,collectOccluders,movingGeometry,fixtureState,activeGiApertures}=await import('./realtime')
    const {createProbeSolver,GI_EXTERIOR,sampleProbeField}=await import('./probes')
    const settings={...initialSettings,lampMode:'on' as const,hour:23}
    const model=buildScene('EG',true,true,true,false,true,{}, {east:settings.windows,bathPlan:settings.bathPlan,galleryPlan:settings.galleryPlan},'shell',settings.entryRecess)
    try{
      model.setInteriorCeiling(settings.interiorCeiling,settings.interiorCeilingOG)
      model.group.updateMatrixWorld(true)
      const floors=floorIds.map(id=>makeFloor(id,'east',settings.windows,settings.entryRecess,settings.bathPlan,settings.galleryPlan))
      const layout=buildGiLayout(model,settings,floors,true,true)
      const geometry=collectOccluders(model,layout)
      const solver=createProbeSolver(layout.grid,geometry)
      try{
        const lamps=fixtureState(model,settings,-.3,layout.domains).lamps
        const apertures=activeGiApertures(model,layout)
        const state={daylight:0,sunDir:[0,-1,0] as [number,number,number],sunStrength:0,apertures,lamps,shades:{},dynamic:movingGeometry(model)}
        const on=solver.solve(state)
        expect(on.valid).toBeGreaterThan(1000)
        expect(on.exteriorProbes).toBeGreaterThan(100)
        expect(on.exteriorProbes).toBeLessThan(8000)
        expect(on.spillWindows).toBeGreaterThan(3)
        expect(on.spillEnergy).toBeGreaterThan(1)
        const south=layout.apertures.filter(a=>a.id.startsWith('EG-')&&a.normal[2]>.9)
        const points=south.map(a=>[a.outside[0],Math.max(.15,a.outside[1]-.5),a.outside[2]+.75] as [number,number,number])
        expect(points.some(p=>sampleProbeField(layout.grid,on,p,GI_EXTERIOR).some(e=>e>.005))).toBe(true)
        const off=solver.solve({...state,lamps:lamps.map(l=>({...l,factor:0}))})
        expect(off.spillEnergy).toBe(0)
        expect(off.energy.filter((_,i)=>i%4!==3).every(x=>x===0)).toBe(true)
        console.info(JSON.stringify({variant:variant||'E3.1',interior:on.valid,exterior:on.exteriorProbes,spillWindows:on.spillWindows,spillEnergy:on.spillEnergy,solveMs:on.milliseconds,rays:on.rays,lamps:lamps.length}))
      }finally{solver.dispose()}
    }finally{model.dispose()}
  }finally{vi.unstubAllGlobals()}
},180000)
