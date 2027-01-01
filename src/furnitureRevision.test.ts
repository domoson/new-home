import { test, expect, vi } from 'vitest'
import * as THREE from 'three'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import FloorPlan from './FloorPlan'
import { livingFurniture } from './livingFurniture'
import { calmOakTexture, solidOakTexture } from './interiorSurfaces'

const overlap=(a:THREE.Box3,b:THREE.Box3)=>{const s=a.clone().intersect(b).getSize(new THREE.Vector3());return Math.min(s.x,s.y,s.z)>.002}
const bounds=(item:{x:number,z:number,width:number,depth:number,height:number,bottom?:number})=>new THREE.Box3(new THREE.Vector3(item.x,item.bottom??0,item.z),new THREE.Vector3(item.x+item.width,(item.bottom??0)+item.height,item.z+item.depth))
test('all five selectable floorplans: no unintentional furniture volume interactions',async()=>{
  const intended=new Set(['kitchen-tall-storage-3/toaster','kitchen-tall-storage-3/sodastream','kitchen/kitchen-sink','peninsula/kitchen-stool-0','peninsula/kitchen-stool-1','lowboard/fernseher','bath-shower/bath-shower-seat'])
  try { for(const variant of ['', 'sitznische','sitznische2','architekt','architekt2']) {
    vi.resetModules();vi.stubGlobal('location',{search:'?variante='+variant});
    const {makeFloor,tableLegs}=await import('./model');const {initialSettings:s}=await import('./context');
    for(const id of ['EG','OG','DG'] as const) {
      const f=makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
      for(const [i,a] of f.furniture.entries())for(const b of f.furniture.slice(i+1)){
        if(intended.has(a.id+'/'+b.id)||intended.has(b.id+'/'+a.id)) continue
        if([a.id,b.id].includes('dining-bench')&&[a.id,b.id].includes('dining')){
          const table=a.id==='dining'?a:b,bench=a.id==='dining-bench'?a:b;
          const mat=new THREE.MeshStandardMaterial(),fin={oak:mat,legs:mat,frame:mat,linen:mat,moss:mat,ochre:mat,metal:mat};
          expect(tableLegs(table)).toHaveLength(4)
          const mesh=livingFurniture(table,0,fin);mesh.updateMatrixWorld(true)
          // Only the seat overlaps the tabletop in projection. Backrest is at west edge.
          const solidSeat=bounds({...bench,height:.51}), back=bounds({...bench,width:.11})
          const chairs=f.furniture.filter(c=>c.id.startsWith('dining-chair-e-')).map(c=>livingFurniture(c,0,fin));chairs.forEach(c=>c.updateMatrixWorld(true))
          for(const part of mesh.children)if(part instanceof THREE.Mesh){const pb=new THREE.Box3().setFromObject(part);expect(overlap(pb,solidSeat),variant+' / '+part.name+' / seat').toBe(false);expect(overlap(pb,back),variant+' / '+part.name+' / back').toBe(false);for(const chair of chairs)for(const component of chair.children)if(component instanceof THREE.Mesh)expect(overlap(pb,new THREE.Box3().setFromObject(component)),variant+' / '+part.name+' / chair').toBe(false)}
          expect(mesh.children.filter(p=>p.name.startsWith('table-leg-dining-'))).toHaveLength(4)
          continue
        }
        expect(overlap(bounds(a),bounds(b)),`${variant}/${id}: ${a.id} / ${b.id}`).toBe(false)
      }
      if(id==='OG'&&!variant){
        const hwr=f.rooms.find(r=>r.id==='tech')!,area=hwr.parts.reduce((sum,p)=>sum+p.width*p.depth,0);expect(area).toBeCloseTo(7,2)
        const desk=f.furniture.find(x=>x.id==='study-desk')!,window=f.walls.find(w=>w.id==='east')!.openings.find(o=>o.id==='o03-study-east')!;
        expect(desk.z).toBeLessThan(window.start+window.width/2);expect(desk.z+desk.depth).toBeGreaterThan(window.start+window.width/2);expect(desk.height).toBeLessThan(window.sill)
        const office=f.walls.find(w=>w.id==='og_store_study')!.openings[0];expect(office.hinge).toBeUndefined();expect(office.swing).toBe('reverse')
        const radiator=f.furniture.find(x=>x.id==='bath-towel-radiator')!,screen=f.walls.find(w=>w.id==='og_bath_shower_screen')!;expect(radiator.z+radiator.depth).toBeCloseTo(screen.z);expect(radiator.height).toBe(1.6)
        const html=renderToStaticMarkup(createElement(FloorPlan,{floor:f,selected:'tech',onSelect:()=>{},dimensions:true,furnished:true,zoom:1,onZoom:()=>{}}));expect(html).toContain('data-furniture="study-desk"');expect(html).toContain('data-furniture="bath-towel-radiator"')
      }
    }
  }}finally{vi.unstubAllGlobals()}
},60000)
test('selective calm oak reduces pixel standard deviation, preserves texture',()=>{
  const maps:THREE.Texture[]=[],o=solidOakTexture(maps),q=calmOakTexture(maps)
  const sigma=(x:THREE.Texture)=>{const data=(x.image as {data:Uint8Array}).data,l=[];for(let i=0;i<data.length;i+=4)l.push(data[i]);const mean=l.reduce((a,b)=>a+b)/l.length;return Math.sqrt(l.reduce((a,b)=>a+(b-mean)**2,0)/l.length)}
  expect(sigma(q)).toBeGreaterThan(.1);expect(sigma(q)).toBeLessThan(sigma(o)*.45);expect(q.name).toContain('ruhige');maps.forEach(m=>m.dispose())
})

test('actual 3D east window sweep clears desk top, monitor, lamp and chair; radiator and shifted door are built',async()=>{
  const gradient={addColorStop(){}};const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  vi.stubGlobal('location',{search:'?variante=sitznische2'});vi.resetModules()
  try {const {buildScene}=await import('./scene');const {initialSettings:s}=await import('./context');const model=buildScene('OG',true,false,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan});
    try{model.group.updateMatrixWorld(true)
      const meshes:THREE.Mesh[]=[];model.group.traverse(o=>{if(o instanceof THREE.Mesh&&(o.userData.furniture==='study-desk'||o.userData.furniture==='study-chair'||o.name.startsWith('OG-study-')))meshes.push(o)})
      const monitor=meshes.find(m=>m.name==='desk-monitor-study-desk');expect(monitor).toBeTruthy();expect(meshes.length).toBeGreaterThan(20)
      const boxes=meshes.map(m=>({name:m.name,b:new THREE.Box3().setFromObject(m)}))
      const leaves=model.doors.filter(d=>d.id.startsWith('OG-o03-study-east'));expect(leaves.length).toBeGreaterThan(0)
      const hits=new Set<string>()
      for(const leaf of leaves)for(let step=0;step<=45;step++) {
        model.setOpening(leaf.id,step/45);leaf.pivot.updateWorldMatrix(true,false)
        for(let u=0;u<=60;u++)for(let v=0;v<=40;v++)for(const dz of [-.5,.5]){
          const p=new THREE.Vector3(u*leaf.size.x/60,v*leaf.size.y/40,dz*leaf.size.z).applyMatrix4(leaf.pivot.matrixWorld)
          for(const {name,b} of boxes)if(p.x>b.min.x+.002&&p.x<b.max.x-.002&&p.y>b.min.y+.002&&p.y<b.max.y-.002&&p.z>b.min.z+.002&&p.z<b.max.z-.002)hits.add(leaf.id+' / '+name)
        }
      }
      expect([...hits]).toEqual([])
      const supports:THREE.Mesh[]=[];model.group.traverse(o=>{if(o instanceof THREE.Mesh&&o.name==='bath-towel-radiator-radiator-column')supports.push(o)});expect(supports).toHaveLength(2);for(const support of supports)expect(new THREE.Box3().setFromObject(support).getSize(new THREE.Vector3()).y).toBeCloseTo(1.568,3)
    }finally{model.dispose()}
  }finally{vi.unstubAllGlobals()}
},90000)
