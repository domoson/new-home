import * as T from 'three'
import {footballPlayer} from './footballPlayer'
import {classic500} from './footballGoal'

const radius=.095,period=10
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const left=v(-1.68,radius,-2.14),right=v(1.72,radius,-2.08),spot=v(0,radius,-3.4)
const corner=v(classic500.clearWidth/2-radius-.035,classic500.clearHeight-radius-.028,0)
const net=v(.79,1.072,.176),grass=v(-.34,radius,-.73),bounce=v(-.96,radius,-1.38)
const pass=v(1.16,radius,-1.62)
const ease=T.MathUtils.smoothstep
const pulse=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d)

// Pivot at the hips so the feet leave the ground on take-off. The same
// pose drives the catch point and the skeleton through landing and recovery.
const hip=.475
function keeperPose(t:number){
  const load=pulse(t,2.25,2.49,2.49,2.64)
  const fly=ease(t,2.51,3.15),rise=ease(t,3.41,4.04)
  const tilt=-1.52*(fly-rise)
  const air=T.MathUtils.clamp((t-2.57)/.60,0,1)
  // Keep the pivot above the planted shoe as the bent knees straighten.
  const support=.092*Math.sin(Math.PI*rise)*(.65+.7*rise)
  const height=hip-.039*load+(.16-hip)*air+4.905*.60**2*air*(1-air)+(hip-.16)*rise+support
  const x=.13*pulse(t,1.9,2.46,2.46,2.84)-.43*ease(t,2.48,3.19)+.19*rise+.24*ease(t,4.2,4.95)
  const z=-.12-.212*(fly-rise)
  const hold=pulse(t,2.47,2.87,4.2,4.74)
  const stretch=pulse(t,2.51,2.87,2.91,3.32)
  const tuck=pulse(t,2.94,3.31,3.59,4.01)
  const toss=pulse(t,3.98,4.2,4.28,4.77)
  const arm=-.32-.72*hold-1.10*stretch+.54*tuck-.26*toss
  const elbow=-.44-.12*hold+.32*stretch-.89*tuck
  return {x,height,z,tilt,load,hold,arm,elbow,stretch,tuck}
}

function heldBall(t:number,out:T.Vector3){
  const {x,height,z,tilt,arm,elbow}=keeperPose(t)
  // Shoulder, elbow and palm lengths follow the small child's GLB rig.
  const y=.761-hip-.162*Math.cos(arm)-.174*Math.cos(arm+elbow)
  const forward=.016-.162*Math.sin(arm)-.174*Math.sin(arm+elbow)
  return out.set(x+y*Math.sin(tilt),height+y*Math.cos(tilt),z-forward)
}
const save=heldBall(2.91,new T.Vector3()),release=heldBall(4.2,new T.Vector3())

// Seconds on one continuous clock, metres relative to the centre of the goal.
// A separate ballistic segment begins at each contact. Keep the final roll
// in the loop so neither the ball nor a player ever needs to teleport.
export function matchBall(t:number,out=new T.Vector3()){
  function arc(a:T.Vector3,b:T.Vector3,start:number,end:number){
    const u=(t-start)/(end-start)
    out.lerpVectors(a,b,u)
    out.y+=4.905*(t-start)*(end-t)
    return out
  }
  function roll(a:T.Vector3,b:T.Vector3,start:number,end:number){
    const u=(t-start)/(end-start)
    return out.lerpVectors(a,b,u*(1.55-.55*u))
  }
  if(t<.75)return out.copy(left)
  if(t<1.83)return roll(left,spot,.75,1.83)
  if(t<2.35)return out.copy(spot)
  if(t<2.91)return arc(spot,save,2.35,2.91)
  if(t<4.2)return heldBall(t,out)
  if(t<4.86)return arc(release,pass,4.2,4.86)
  if(t<5.13)return arc(pass,right,4.86,5.13)
  if(t<5.6)return out.copy(right)
  if(t<6.56)return roll(right,spot,5.6,6.56)
  if(t<7.05)return out.copy(spot)
  if(t<7.57)return arc(spot,corner,7.05,7.57)
  if(t<7.61)return out.lerpVectors(corner,net,(t-7.57)/.04)
  if(t<8)return arc(net,grass,7.61,8)
  if(t<8.28)return arc(grass,bounce,8,8.28)
  if(t<9.13)return roll(bounce,left,8.28,9.13)
  return out.copy(left)
}

// Truncate the icosahedron at 1/3 of each edge and project its 12 dark
// pentagons and 20 ivory hexagons onto the same sphere. One draw call.
function football(){
  const ico=new T.IcosahedronGeometry(1),p=ico.attributes.position
  const xyz:number[]=[],colors:number[]=[]
  const ink=new T.Color('#192638'),ivory=new T.Color('#fffaf0')
  function patch(a:T.Vector3,b:T.Vector3,c:T.Vector3,color:T.Color,depth=2){
    if(depth){
      const ab=a.clone().add(b).normalize(),bc=b.clone().add(c).normalize(),ca=c.clone().add(a).normalize()
      patch(a,ab,ca,color,depth-1);patch(ab,b,bc,color,depth-1)
      patch(ca,bc,c,color,depth-1);patch(ab,bc,ca,color,depth-1)
    }else for(const pt of [a,b,c]){xyz.push(pt.x,pt.y,pt.z);colors.push(color.r,color.g,color.b)}
  }
  for(let i=0;i<p.count;i+=3){
    const face=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j))
    const center=face[0].clone().add(face[1]).add(face[2]).normalize()
    for(let j=0;j<3;j++){
      const a=face[j],b=face[(j+1)%3],c=face[(j+2)%3]
      const cut=(a:T.Vector3,b:T.Vector3)=>a.clone().lerp(b,1/3).normalize()
      const ab=cut(a,b),ac=cut(a,c)
      patch(a,ab,ac,ink);patch(center,ac,ab,ivory);patch(center,ab,cut(b,a),ivory)
    }
  }
  ico.dispose()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const ball=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.65}))
  ball.scale.setScalar(radius);ball.castShadow=ball.receiveShadow=true;ball.name='match-ball'
  return ball
}

export function createGardenFootball(models:T.Object3D[],heights:readonly number[]){
  const group=new T.Group(),ball=football()
  group.name='family-football'
  const players=models.map((model,i)=>footballPlayer(model,heights[i]))
  const [dad,mum,linus,jonah]=players
  group.add(...players.map(p=>p.root),ball)
  const previous=new T.Vector3(),axis=new T.Vector3()
  let last=-1
  function pose(t:number){
    matchBall(t,ball.position)
    if(last>=0){
      axis.subVectors(ball.position,previous)
      const distance=axis.length()
      if(distance>0&&distance<.95){
        axis.set(axis.z,0,-axis.x).normalize()
        ball.rotateOnWorldAxis(axis,distance/radius)
      }
    }
    previous.copy(ball.position);last=t
    function kick(player:typeof linus,dt:number,cheer:number){
      const back=pulse(dt,-.46,-.2,-.18,.005)
      const swing=pulse(dt,player===linus?-.024:-.052,.124,.14,.56)
      for(const {arm,elbow,thigh,knee,s} of player.sides){
        const foot=s===-1
        thigh.rotation.x=foot?.4*back-1.10*swing:-.07
        knee.rotation.x=foot?.72*back+.18*swing:.14
        arm.rotation.set(s*(-.48*swing+.22*back),0,s*(.09+.44*(back+swing)+2.22*cheer))
        elbow.rotation.x=-.19-.26*cheer
      }
    }
    function passer(player:typeof dad,point:T.Vector3,time:number,side:number){
      const yaw=Math.atan2(-point.x,spot.z-point.z)+.22*side*pulse(t,time+.45,time+1,time+2,time+3)
      player.root.rotation.y=yaw
      player.root.position.set(point.x-.27*Math.sin(yaw)+.12*Math.cos(yaw),0,point.z-.27*Math.cos(yaw)-.12*Math.sin(yaw))
      kick(player,t-time,.53*pulse(t,2.92,3.26,3.55,4.07)+pulse(t,7.65,8.06,8.73,9.52))
    }
    passer(dad,left,.75,1);passer(mum,right,5.6,-1)
    const dt=t-(t<4.8?2.35:7.05)
    // Four accelerating steps on a curved approach, then backpedal to
    // the same mark. Phase follows distance so the feet slow with the run.
    const advance=T.MathUtils.clamp((dt+1.23)/1.23,0,1)
    const retreat=ease(dt,.64,2.12)
    const progress=advance*advance*(1.9-.9*advance)-retreat
    const remaining=1-progress
    const run=pulse(dt,-1.23,-.93,-.33,-.055)
    const backpedal=pulse(dt,.64,.97,1.83,2.12)
    const celebrate=pulse(t,7.69,8.05,8.39,8.91)
    const phase=progress*4*Math.PI
    const stride=Math.sin(phase)
    const lean=.21*run+.105*pulse(dt,-.28,-.06,.02,.36)
    const yaw=-Math.atan2(3.12*remaining,1.375)+.18*pulse(t,6.85,7.04,7.39,7.7)
    linus.root.rotation.set(lean,yaw,-.08*run,'YXZ')
    linus.root.position.set(.085+1.56*remaining**2-.53*Math.sin(yaw)*lean,
      .012*run+.012*stride**2*(run+backpedal)+.12*Math.max(0,1-((t-8.06)/.16)**2),
      -3.625-1.375*remaining-.53*Math.cos(yaw)*lean)
    kick(linus,dt,celebrate)
    for(const {arm,elbow,thigh,knee,s} of linus.sides){
      const swing=s*stride
      const lift=Math.max(0,-s*Math.cos(phase))
      thigh.rotation.x+=(-.31+.65*swing)*run+(-.13+.42*swing)*backpedal-lean
      knee.rotation.x+=(.22+1.02*lift)*run+(.18+.41*lift)*backpedal
      arm.rotation.x+=(.29-.67*swing)*run-.33*swing*backpedal
      elbow.rotation.x-=.92*run+.36*backpedal
    }
    const {x,height,z,tilt,load,hold,arm:upper,elbow:lower,stretch,tuck}=keeperPose(t)
    const leap=pulse(t,7.31,7.77,8.24,9.43),reach=pulse(t,7.29,7.64,7.7,8.23)
    const jump=Math.max(0,1-((t-7.59)/.21)**2)
    jonah.root.position.set(x-hip*Math.sin(tilt)+.39*leap,
      height-hip*Math.cos(tilt)+.11*jump,z)
    jonah.root.rotation.set(0,Math.PI,tilt+.32*reach)
    for(const {arm,elbow,thigh,knee,s} of jonah.sides){
      arm.rotation.set(upper-.45*reach,0,
        s*(.34*(1-hold)+reach*(s<0?1.86:.61)))
      elbow.rotation.set(lower,0,-s*.10*hold)
      thigh.rotation.set(-.14-.32*jump-.48*load+s*.28*stretch-.69*tuck,0,s*.14*(1-hold))
      knee.rotation.x=.28+.64*jump+.96*load+(s<0?.85:.19)*stretch+1.17*tuck
    }
  }
  pose(0)
  // Ease into brief slow motion around the save and the goal. Remap
  // elapsed time, not velocity per frame, so all contacts stay in sync.
  let clock=0
  function advance(delta:number){
    clock=(clock+delta)%(period+1.1)
    const time=clock-.7*ease(clock,2.14,4.38)-.4*ease(clock,7.62,9.32)
    pose(time)
  }
  return {group,pose,advance,
    dispose(){group.removeFromParent();players.forEach(p=>p.dispose());ball.geometry.dispose();ball.material.dispose()}}
}
