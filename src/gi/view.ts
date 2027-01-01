import * as T from 'three'
import { createView } from './render'
import './view.css'

const get=<E extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<E>(selector)!
const status=get('#status'), canvas=get<HTMLCanvasElement>('canvas')
const lamps=get<HTMLInputElement>('#lamps'), ev=get<HTMLInputElement>('#exposure'), gi=get<HTMLInputElement>('#gi')
const views:[string, number[],number[]][]=[
  ['Küche',[3.00,1.42,6.95],[5.28,1.26,3.92]],
  ['Essplatz',[6.48,1.39,6.37],[4.35,1.18,8.55]],
  ['Wohnen',[3.27,1.36,6.51],[1.72,1.09,8.66]],
  ['Kaffeebar',[5.12,1.43,4.52],[2.5,1.28,4.28]],
  ['Diele',[6.07,1.45,1.21],[3.02,1.36,1.44]],
]
async function start(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const {scene,setLight,accessible}=await createView(renderer)
  status.textContent='Lichtkarten geladen · Erstes Bild wird berechnet …'
  const camera=new T.PerspectiveCamera(60,1,.025,110)
  camera.rotation.order='YXZ'
  let active=0,mode=0,request=0,zoom=1
  const settings=[[1,.065,1.73],[.095,.69,2.1],[.002,1,2.55]]
  function draw(){
    request=0
    const [day,,exposure]=settings[mode]
    setLight(day,Number(lamps.value),exposure*Math.pow(2,Number(ev.value)),gi.checked)
    renderer.render(scene,camera)
  }
  function update(){ if(!request)request=requestAnimationFrame(draw) }
  function resize(){
    const w=innerWidth,h=innerHeight
    camera.aspect=w/h
    camera.fov=Math.min(84,Math.max(52,2*Math.atan(.89/camera.aspect)*180/Math.PI))
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2350000/(w*h))))
    renderer.setSize(w,h,false)
    update()
  }
  function mark(selector:string,index:number){
    document.querySelectorAll(selector+' button').forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)))
  }
  function go(i:number){
    active=i
    const [,eye,aim]=views[i]
    camera.position.fromArray(eye)
    camera.lookAt(new T.Vector3().fromArray(aim))
    zoom=1
    mark('nav',i)
    resize()
  }
  views.forEach(([label],i)=>{
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>go(i)
    get('nav').append(button)
  })
  function time(i:number){
    mode=i
    lamps.value=String(settings[i][1])
    mark('#presets',i)
    update()
  }
  document.querySelectorAll('#presets button').forEach((btn,i)=>btn.addEventListener('click',()=>time(i)))
  for(const input of [ev,lamps,gi])input.oninput=update
  function toggle(){
    get('#tools').hidden=get('#back').hidden=!get('#tools').hidden
    get('#show').hidden=!get('#tools').hidden
  }
  get('#hide').onclick=get('#show').onclick=toggle
  get('#save').onclick=()=>{
    if(request)cancelAnimationFrame(request)
    draw()
    canvas.toBlob(blob=>{
      if(!blob)return
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download='Buckenhof-'+views[active][0]+'-'+['Tag','Abend','Nacht'][mode]+'.png'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    })
  }
  function step(side:number,forward:number){
    const p=camera.position, a=camera.rotation.y
    const dx=Math.cos(a)*side-Math.sin(a)*forward,dz=-Math.sin(a)*side-Math.cos(a)*forward
    if(accessible(p.x+dx,p.z))p.x+=dx
    if(accessible(p.x,p.z+dz))p.z+=dz
    update()
  }
  const motion:Record<string,[number,number]>={
    KeyW:[0,.095],KeyS:[0,-.095],KeyA:[-.095,0],KeyD:[.095,0]
  }
  let x=0,y=0
  const touch=new Map<number,T.Vector2>()
  function pinch(){
    const [a,b]=touch.values()
    return a.distanceTo(b)
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    x=e.clientX;y=e.clientY
    touch.set(e.pointerId,new T.Vector2(x,y))
  }
  canvas.onlostpointercapture=e=>{
    touch.delete(e.pointerId)
    for(const p of touch.values()){x=p.x;y=p.y}
  }
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    const old=touch.size===2?pinch():0
    touch.get(e.pointerId)?.set(e.clientX,e.clientY)
    if(touch.size>1){
      if(old>3){zoom=T.MathUtils.clamp(zoom*pinch()/old,.86,2.8);resize()}
      return
    }
    const speed=.0026/zoom
    camera.rotation.y+=(e.clientX-x)*speed
    camera.rotation.x=T.MathUtils.clamp(camera.rotation.x+(e.clientY-y)*speed,-1.47,1.47)
    x=e.clientX;y=e.clientY
    update()
  }
  canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.86,2.8);resize()}
  window.onkeydown=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(motion[e.code])step(...motion[e.code])
    if(e.code==='KeyH')toggle()
    if(e.code==='KeyG'){gi.checked=!gi.checked;update()}
    if(e.code==='Escape'&&get('#tools').hidden)toggle()
    if(+e.key>=1&&+e.key<=views.length)go(+e.key-1)
  }
  window.onresize=resize
  go(0);time(0)
  // Keep the loading indicator visible until the first frame can be shown.
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
  status.hidden=true
  get('#tools').hidden=false
}
start().catch(e=>{status.setAttribute('role','alert');status.textContent='Lichtstudie konnte nicht starten. '+e.message;console.error(e)})
