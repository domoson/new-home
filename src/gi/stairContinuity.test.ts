import {expect, test} from 'vitest'
import * as T from 'three'
import {initialSettings as s, sunPosition} from '../context'
import {housePlacement,makeFloor,stairOpeningPartsFor} from '../model'
import {stairLanding} from '../roomDaylight'
import type {SceneModel} from '../scene'
import {buildGiLayout} from './realtime'

test('study preset uses the low south-east direction of the archived study',()=>{
  const {altitude:a,azimuth:b}=sunPosition(s.hour,s.season)
  const dir=new T.Vector3(-Math.sin(b)*Math.cos(a),Math.sin(a),Math.cos(b)*Math.cos(a))
  expect(T.MathUtils.radToDeg(dir.angleTo(new T.Vector3(.36,.67,1)))).toBeLessThan(2)
})

test.each([true,false])('only open stair cells connect to the next floor, mobile=%s',mobile=>{
  const group=new T.Group(),east=new T.Group()
  east.name='house-east';east.position.set(housePlacement.x,0,housePlacement.z);group.add(east)
  const model={group} as SceneModel
  const floors=(['EG','OG','DG'] as const).map(f=>makeFloor(f,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
  const layout=buildGiLayout(model,s,floors,mobile,true),regions=layout.domains[0].regions
  for(const f of floors){
    expect(regions.get(f.id+'-stairs')).toBe(regions.get(f.id+'-'+stairLanding(f)?.id))
  }
  const {origin,dims,step,bytes}=layout.labels
  const stride=dims.x*dims.y*4
  for(let level=1;level<3;level++){
    const parts=stairOpeningPartsFor(floors[level].id)
    let active=0,invalid=0
    for(let i=0;i<dims.x*dims.y;i++){
      const x=origin.x+(i%dims.x+.5)*step-east.position.x
      const z=origin.y+(Math.floor(i/dims.x)+.5)*step-east.position.z
      const lo=level*stride+i*4,hi=lo+stride
      const open=parts.some(p=>x>=p.x&&x<=p.x+p.width&&z>=p.z&&z<=p.z+p.depth)
      if(open&&bytes[lo]&&bytes[hi]){
        active++
        const lowerAir=bytes[lo+3]===255?bytes[lo]:bytes[lo+1]
        if(bytes[lo+2]!==bytes[hi]||bytes[hi+1]!==lowerAir)invalid++
      }else if(bytes[lo+2]||bytes[hi+1])invalid++
    }
    expect(active).toBeGreaterThan(300)
    expect(invalid).toBe(0)
  }
  // Same x/z, different physical volumes. A tread must never use
  // the dark utility room underneath, including at the upper landing.
  for(const [x,height] of [[.8,144],[1.75,191]]){
    const i=Math.floor((x+east.position.x-origin.x)/step)
    const j=Math.floor((4.38+east.position.z-origin.y)/step)
    const cell=stride+4*(j*dims.x+i)
    expect(bytes[cell]).toBe(regions.get('EG-tech'))
    expect(bytes[cell+3]).toBe(height)
    expect(bytes[cell+1]).toBe(regions.get('EG-stairs'))
    expect(bytes[cell+stride+1]).toBe(regions.get('EG-stairs'))
  }
  const cut=buildGiLayout(model,s,[floors[1]],mobile,true)
  expect(cut.labels.bytes.some((b,i)=>i%4===1&&b!==0||i%4===2&&b!==0)).toBe(false)
})
