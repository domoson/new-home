import * as T from 'three'

// Tapered locks in head-local millimetres. Bake the coordinates into one
// mesh per figure, as the football rig binds vertices in player space.
type Knot=[number,number,number,number]
export function hairDetail(role:string,origin:T.Vector3,yaw:number){
  const pos:number[]=[],colors:number[]=[],index:number[]=[]
  const base=new T.Color(({adult1:'#37281e',adult2:'#493022',child6:'#462e26',child4:'#c2995e'})[role])
  function lock(knots:Knot[],light=1){
    const path=new T.CatmullRomCurve3(knots.map(([x,y,z])=>new T.Vector3(x,y,z)))
    const rows=14,cols=6,start=pos.length/3
    for(let i=0;i<=rows;i++){
      const u=i/rows,center=path.getPoint(u),axis=path.getTangent(u)
      const width=new T.Vector3(-axis.y,axis.x,0).normalize()
      const depth=new T.Vector3().crossVectors(width,axis).normalize()
      const j=Math.min(knots.length-2,Math.floor(u*(knots.length-1)))
      const r=T.MathUtils.lerp(knots[j][3],knots[j+1][3],u*(knots.length-1)-j)
      for(let k=0;k<cols;k++){
        const a=2*Math.PI*k/cols,pt=center.clone().addScaledVector(width,r*Math.cos(a)).addScaledVector(depth,r*.69*Math.sin(a))
        pt.multiplyScalar(.001).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).add(origin)
        pos.push(pt.x,pt.y,pt.z)
        const shade=light*(.90+.17*Math.sin(k*4.3)+.12*Math.sin(a+u*5))
        colors.push(base.r*shade,base.g*shade,base.b*shade)
        if(i<rows){
          const a=start+i*cols+k,b=start+i*cols+(k+1)%cols
          index.push(a,b+cols,b,a,a+cols,b+cols)
        }
      }
    }
  }
  function fringe(knots:Knot[],light=1){
    const count=Math.ceil(knots[1][3]*1.6)
    for(let i=0;i<count;i++){
      const u=2*(i+.5)/count-1
      const strand=knots.map(([x,y,z,r],j):Knot=>{
        const tip=j===knots.length-1
        return [x+u*(tip?knots[j-1][3]*.63:r)+Math.sin(i+j)*.78,
          y+(tip?Math.sin(i*7.61)*4+u*u*5:0),z+Math.cos(i*3.1)*.86-2*u*u,
          tip ? .08 : Math.min(1.95,r*.6)]
      })
      lock(strand,light*(1+.21*Math.sin(i*2.7)))
    }
  }
  if(role==='adult2'){
    for(const s of [-1,1]){
      // A continuous curtain with a curved cheek line and feathered ends.
      for(let i=0;i<36;i++){
        const u=i/35,a=u*2.16-.62
        const x=90*Math.cos(a),z=-92-110*Math.sin(a)
        const drift=Math.sin(i*2.46+s)*2.1
        const end=-226+11*Math.sin(i*.65)+14*Math.cos(i*3.75)
        lock([[s*13,99,-76,4],[s*x*.68,79,z*.71-23,6],
          [s*x*.92,38,z*.93-7,6],[s*(x+drift),-23,z,6],
          [s*(x+6+drift),-81,z+6,5],[s*(x+drift),-150,z+22,5],
          [s*(x-9+drift),end+34,z+44,4],[s*(x-7+drift),end,z+54,.12]],1+.2*Math.cos(i*4))
      }
      fringe([[s*27,85,-50,3],[s*54,64,-25,7],[s*68,18,-21,6],[s*79,-71,-19,.2]],1.18)
    }
  }else if(role==='adult1'){
    fringe([[-5,98,-46,8],[-32,74,-11,15],[-52,42,-8,13],[-61,5,-18,.3]])
    fringe([[2,96,-46,5],[-8,67,-5,9],[-33,39,4,8],[-46,17,-4,.2]],1.1)
    fringe([[6,103,-54,9],[38,77,-19,16],[62,47,-21,17],[73,6,-45,.5]])
    fringe([[6,86,-21,5],[18,62,1,7],[13,46,6,5],[5,30,5,.3]],1.1)
  }else if(role==='child4'){
    fringe([[-35,73,-25,9],[-13,56,-2,7],[-6,35,7,6],[-2,16,6,.2]],1.08)
    fringe([[-21,75,-19,12],[7,60,-2,12],[31,39,4,11],[46,12,-5,.2]])
    fringe([[-21,66,-9,6],[-32,49,1,6],[-36,28,2,4],[-39,12,-3,.2]],1.17)
  }else{
    fringe([[30,80,-24,8],[15,53,4,10],[4,32,12,7],[-8,17,11,.2]])
    fringe([[28,79,-22,9],[31,55,1,8],[36,40,-1,6],[39,27,-4,.2]],.91)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(index);geo.computeVertexNormals()
  const hair=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}))
  hair.name=role+'-locks'
  return hair
}
