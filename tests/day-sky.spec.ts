import { expect,test } from '@playwright/test'

test('sky, glazing and contact resolve share one sun and retain occlusion after resize',async({page,isMobile})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto('/src/daySky.ts')
  const result=await page.evaluate(async mobile=>{
    const T=await import('/node_modules/.vite/deps/three.js')
    const {createDaySky,solarVector}=await import('/src/daySky.ts')
    const {createRoomDetail}=await import('/src/gi/roomDetail.ts')
    const {clearRasterGlazing}=await import('/src/windowGlazing.ts')
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.toneMapping=T.AgXToneMapping
    renderer.setSize(300,200)
    const gl=renderer.getContext(),scene=new T.Scene(),sky=createDaySky()
    const detail=createRoomDetail(renderer,mobile)
    const camera=new T.PerspectiveCamera(54,1.5,.04,150)
    const dir=solarVector({altitude:.44,azimuth:-.25})
    camera.position.set(1,1,1);camera.lookAt(camera.position.clone().add(dir))
    scene.add(sky.mesh);sky.update(dir)
    const pixel=new Uint8Array(4)
    function sample(){
      if(detail)detail.render(scene,camera)
      else renderer.render(scene,camera)
      gl.readPixels(gl.drawingBufferWidth/2,gl.drawingBufferHeight/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      return pixel[0]+pixel[1]+pixel[2]
    }
    const sun=sample()
    const box=new T.Mesh(new T.BoxGeometry(.8,.8,.8),new T.MeshBasicMaterial({color:0x171717}))
    box.position.copy(camera.position).addScaledVector(dir,2)
    scene.add(box)
    const blocked=sample()
    const group=new T.Group();group.name='house-east';scene.add(group)
    const pane=new T.Mesh(new T.BoxGeometry(1,1,.02),clearRasterGlazing())
    pane.userData.glazing=true
    pane.position.copy(camera.position).addScaledVector(dir,1)
    group.add(pane);sky.glaze(scene,{width:7,depth:10})
    const behindPane=sample()
    group.visible=false;box.visible=false
    renderer.setSize(180,120)
    const resized=sample()
    sky.update(solarVector({altitude:-.5,azimuth:2}))
    const night=sample()
    const status=gl.getError()
    for(const o of [box,pane]){o.geometry.dispose();o.material.dispose()}
    detail?.dispose();sky.dispose();renderer.dispose()
    return {sun,blocked,behindPane,resized,night,status}
  },isMobile)
  expect(errors).toEqual([])
  expect(result.status).toBe(0)
  expect(result.sun).toBeGreaterThan(675)
  expect(result.resized).toBeGreaterThan(655)
  expect(result.blocked).toBeLessThan(260)
  expect(result.behindPane).toBeLessThan(410)
  expect(result.night).toBeLessThan(230)
})

test('daylight reduces the contrast seen from the garden only, night and open sashes stay clear',async({page})=>{
  await page.goto('/src/daySky.ts')
  const result=await page.evaluate(async()=>{
    const T=await import('/node_modules/.vite/deps/three.js')
    const {createDaySky}=await import('/src/daySky.ts')
    const {clearRasterGlazing}=await import('/src/windowGlazing.ts')
    const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
    renderer.setSize(96,96)
    const gl=renderer.getContext(),scene=new T.Scene(),sky=createDaySky()
    const camera=new T.PerspectiveCamera(54,1,.04,150)
    const home=new T.Group();home.name='house-east';scene.add(home)
    const pane=new T.Mesh(new T.BoxGeometry(2,2,.02),clearRasterGlazing())
    pane.userData.glazing=true;pane.position.set(3.5,1,10);home.add(pane)
    sky.glaze(scene,{width:7,depth:10})
    const px=new Uint8Array(4)
    function sample(color:number){
      scene.background=new T.Color(color)
      renderer.render(scene,camera)
      gl.readPixels(48,48,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
      return px[1]
    }
    function contrast(x:number,z:number,sun:number){
      camera.position.set(x,1,z);camera.lookAt(pane.position)
      sky.update(new T.Vector3(0,sun,1).normalize())
      return sample(0xffffff)-sample(0)
    }
    const day=contrast(3.5,13,1),oblique=contrast(9,11,1),night=contrast(3.5,13,-1),inside=contrast(3.5,7,1)
    pane.visible=false
    const open=contrast(3.5,13,1)
    pane.geometry.dispose();pane.material.dispose();sky.dispose();renderer.dispose()
    return {day,night,inside,oblique,open}
  })
  expect(result.day).toBeGreaterThan(5)
  expect(result.day).toBeLessThan(24)
  expect(result.oblique).toBeLessThan(result.day)
  expect(result.night).toBeGreaterThan(225)
  expect(result.inside).toBeGreaterThan(225)
  expect(result.open).toBe(255)
})
