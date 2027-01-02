import * as T from 'three'
import {footballPlayer} from './footballPlayer'
import {classic500} from './footballGoal'

const radius=.095,period=10
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const left=v(-1.68,radius,-2.14),right=v(1.72,radius,-2.08),spot=v(0,radius,-3.4)
const save=v(-.24,.676,-.442),release=v(-.24,.758,-.454)
const corner=v(classic500.clearWidth/2-radius-.035,classic500.clearHeight-radius-.028,0)
const net=v(.79,1.072,.176),grass=v(-.34,radius,-.73),bounce=v(-.96,radius,-1.38)
const pass=v(1.16,radius,-1.62)
const ease=T.MathUtils.smoothstep
const pulse=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d)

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
  if(t<4.2)return out.lerpVectors(save,release,ease(t,3.91,4.2))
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
    function kick(player:typeof linus,dt:number,cheer:number,run=0){
      const back=pulse(dt,-.46,-.2,-.18,.005)
      const swing=pulse(dt,-.052,.124,.14,.56)
      const stride=Math.sin(dt*12)*run
      for(const {arm,elbow,thigh,knee,s} of player.sides){
        const foot=s===-1
        thigh.rotation.x=foot?.4*back-1.10*swing+.26*stride:-.07-.26*stride
        knee.rotation.x=foot?.72*back+.18*swing+.28*Math.abs(stride):.14+.26*Math.abs(stride)
        arm.rotation.set(s*(.29*stride-.48*swing+.22*back),0,s*(.09+.44*(back+swing)+2.22*cheer))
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
    const run=pulse(dt,-.88,-.71,-.19,0),celebrate=pulse(t,7.69,8.08,8.91,9.58)
    const step=pulse(dt,-.88,0,.62,1.54)
    linus.root.position.set(.085,.021*Math.abs(Math.sin(dt*12))*run+.09*pulse(t,7.87,8.05,8.06,8.27),-3.99+.4*step)
    linus.root.rotation.y=.18*pulse(t,6.4,6.97,7.64,8.1)
    kick(linus,dt,celebrate,run)
    const catchBall=pulse(t,2.41,2.91,4.2,4.74),toss=pulse(t,3.91,4.2,4.28,4.77)
    const leap=pulse(t,7.31,7.77,8.24,9.43),reach=pulse(t,7.29,7.64,7.7,8.23)
    const jump=Math.max(0,1-((t-7.59)/.21)**2)
    jonah.root.position.set(-.24*catchBall+.39*leap,.11*jump,-.12)
    jonah.root.rotation.set(0,Math.PI,.32*reach)
    for(const {arm,elbow,thigh,knee,s} of jonah.sides){
      arm.rotation.set(-.32-.72*catchBall-.26*toss-.45*reach,0,
        s*(.34*(1-catchBall)+reach*(s<0?1.86:.61)))
      elbow.rotation.set(-.44-.12*catchBall,0,-s*.10*catchBall)
      thigh.rotation.set(-.14-.32*jump,0,s*.14)
      knee.rotation.x=.28+.64*jump
    }
  }
  pose(0)
  let clock=0
  return {group,pose,advance(delta:number){clock=(clock+delta)%period;pose(clock)},
    dispose(){group.removeFromParent();players.forEach(p=>p.dispose());ball.geometry.dispose();ball.material.dispose()}}
}
