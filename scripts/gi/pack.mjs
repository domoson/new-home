import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

// Filter within each chart. Never soften a contact shadow across a UV seam.
const raw=new Float32Array(readFileSync(process.argv[2]).buffer)
const [w,rows,height,hi,lo,,patchCount]=raw
const data=raw.subarray(15+16*patchCount)
const pixels=w*height
if(data.length!==pixels*6) throw Error('Invalid map size')
const filtered=data.slice()
for(let i=15;i<15+patchCount*16;i+=16){
  const x=raw[i],y=raw[i+1],dx=raw[i+2],dy=raw[i+3]
  for(let v=0;v<dy;v++)for(let u=0;u<dx;u++){
    const j=((y+v)*w+x+u)*6
    for(const c of [j,j+3]){
      const mid=data[c+1]
      let sum=0,r=0,g=0,b=0
      for(let dv=Math.max(-2,-v);dv<=Math.min(2,dy-v-1);dv++)
        for(let du=Math.max(-2,-u);du<=Math.min(2,dx-u-1);du++){
          const k=c+6*(dv*w+du)
          const a=(data[k+1]-mid)/(.012+.42*mid)
          const weight=1/((1+a*a)*(1+du*du+dv*dv))
          r+=weight*data[k];g+=weight*data[k+1];b+=weight*data[k+2];sum+=weight
        }
      filtered[c]=r/sum;filtered[c+1]=g/sum;filtered[c+2]=b/sum
    }
  }
}
// 2 RGB log-light layers. Delta filtering preserves small gradients in gzip.
const out=Buffer.alloc(16+6*pixels)
;[hi*65536+lo,w,rows,height].forEach((n,i)=>out.writeUInt32LE(n,i*4))
for(let k=0;k<6;k++){
  let previous=0
  for(let j=0;j<pixels;j++){
    const value=Math.min(255,Math.round(36*Math.log2(1+12*Math.max(0,filtered[6*j+k]))))
    out[16+k*pixels+j]=value-previous
    previous=value
  }
}
writeFileSync(process.argv[3],gzipSync(out,{level:9}))
