import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'

const server = await createServer({server:{host:'127.0.0.1',port:5333,hmr:false}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
try {
  const page=await browser.newPage()
  const root=server.resolvedUrls.local[0]
  await page.route(root+'?variante=sitznische2',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(root+'?variante=sitznische2')
  const size=await page.evaluate(async()=>{
    const {study,width,sunDir,sunRGB}=await import('/src/gi/house.ts')
    const {faces,patches,samples,lamps,rows,height,fingerprint}=await study(true)
    const header=[width,rows,height,fingerprint>>>16,fingerprint&65535,faces.length/18,
      patches.length/16,samples.length/6,lamps.length/11,...sunDir.toArray(),...sunRGB.toArray()]
    const arrays=[header,lamps,patches,samples,faces]
    const all=new Float32Array(arrays.reduce((n,a)=>n+a.length,0))
    let i=0
    for(const a of arrays){all.set(a,i);i+=a.length}
    window.bytes=new Uint8Array(all.buffer)
    return {header,length:window.bytes.length}
  })
  console.log(size)
  const data=Buffer.alloc(size.length)
  for(let i=0;i<data.length;i+=512*1024){
    const chunk=await page.evaluate(offset=>{
      let result=''
      for(let j=offset;j<offset+512*1024;j+=16384)result+=String.fromCharCode(...window.bytes.subarray(j,j+16384))
      return btoa(result)
    },i)
    data.write(chunk,i,'base64')
  }
  writeFileSync(process.argv[2]??'/tmp/eg.bin',data)
} finally { await browser.close(); await server.close() }
