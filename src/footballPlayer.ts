import * as T from 'three'

const smooth=T.MathUtils.smoothstep

// The standing GLB is static. Separate sleeves from the shirt by following
// connected triangles below each armpit (a plain x cutoff tears the cuffs).
function sleeves(g:T.BufferGeometry,h:number,cut:number){
  const pos=g.attributes.position, ix=g.index!, parents=Int32Array.from({length:pos.count},(_,i)=>i)
  function find(i:number):number{
    while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}
    return i
  }
  for(let i=0;i<ix.count;i+=3)for(let k=0;k<3;k++){
    const a=ix.getX(i+k),b=ix.getX(i+(k+1)%3)
    if(Math.max(pos.getY(a),pos.getY(b))<cut*h)parents[find(a)]=find(b)
  }
  const arms=new Set<number>()
  for(let i=0;i<pos.count;i++)if(pos.getY(i)>.48*h&&Math.abs(pos.getX(i))>.131*h)arms.add(find(i))
  return (i:number)=>arms.has(find(i))
}

export function footballPlayer(source:T.Object3D,h:number){
  const root=new T.Group()
  root.name=source.name+'-football'
  const bones:T.Bone[]=[]
  function joint(parent:T.Object3D,x:number,y:number,z:number){
    const bone=new T.Bone()
    bone.position.set(x*h,y*h,z*h)
    parent.add(bone);bones.push(bone)
    return bone
  }
  const base=joint(root,0,0,0)
  const child=h<1.3,shoulder=child?(h<1.1?.732:.751):.803,hip=child?.457:.506
  const sides=[-1,1].map(s=>{
    const arm=joint(base,s*.109,shoulder,.011)
    const elbow=joint(arm,s*.009,-.156,0)
    const thigh=joint(base,s*.052,hip,.004)
    const knee=joint(thigh,s*.019,.25-hip,0)
    return {arm,elbow,thigh,knee,s}
  })
  const skeleton=new T.Skeleton(bones)
  const geometries:T.BufferGeometry[]=[]
  source.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    const g=mesh.geometry.clone() as T.BufferGeometry
    geometries.push(g)
    const p=g.attributes.position,indices=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4)
    const suit=mesh.name.includes('casualsuit'),shoe=mesh.name.includes('shoes')
    const sleeve=suit?sleeves(g,h,shoulder-.051):undefined
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)/h,y=p.getY(i)/h,offset=4*i
      const side=x<0?1:5
      // The two suits have distinct, disconnected trouser and shirt primitives
      // in the same index buffer. Preserve the hanging shirt hem over the hips.
      const leg=shoe||(suit&&(p.count===2314?i<950:i>=2985))
      let strength=0,distal=0
      if(leg){
        strength=(1-smooth(y,hip-.105,hip+.045))*smooth(Math.abs(x),0,.035)
        distal=1-smooth(y,.205,.29)
      }else if((suit||mesh.name.endsWith("_skin"))&&y<shoulder+.056){
        const outward=smooth(Math.abs(x),.079,.122)
        strength=(suit && y<shoulder-.051?(sleeve!(i)?1:0):suit?outward:1)*(1-smooth(y,shoulder-.043,shoulder+.052))
        distal=1-smooth(y,shoulder-.195,shoulder-.119)
      }
      indices[offset+1]=side+(leg?2:0);indices[offset+2]=indices[offset+1]+1
      weights[offset]=1-strength;weights[offset+1]=strength*(1-distal);weights[offset+2]=strength*distal
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
    const part=new T.SkinnedMesh(g,mesh.material)
    part.bind(skeleton)
    part.castShadow=part.receiveShadow=true
    part.boundingSphere=new T.Sphere(new T.Vector3(0,h*.58,0),h*.82)
    root.add(part)
  })
  // Bind in player space only after the entire bone hierarchy is current.
  root.updateMatrixWorld(true)
  skeleton.calculateInverses()
  return {root,sides,dispose(){skeleton.dispose();geometries.forEach(g=>g.dispose())}}
}
