import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { supportsPhotoPathtracing, rasterPhotoPixelRatio, createRasterStudio, photoGpuBlocker, photoGpuDescription, assertPhotoFloatTarget } from './rasterPhoto'
import { fixtureModelGroupName } from './fixtureModels'

function mockRenderer(ext: string[] = []) {
  let ratio = 2, lost = false
  const renderer = {
    extensions: { has: (name:string) => ext.includes(name) },
    getContext: () => ({isContextLost: () => lost}),
    getSize: (target:THREE.Vector2) => target.set(400,800),
    domElement: { width:800,height:1600 },
    getPixelRatio: () => ratio,
    setPixelRatio: (value: number) => {ratio = value},
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.25,
    render: vi.fn(),
  } as unknown as THREE.WebGLRenderer
  return {renderer, lose: (value:boolean) => {lost=value}}
}

describe('compatible WebGL photo mode', () => {
  it('attempts genuine tracing with 32-bit render targets even if float32 linear filtering is absent', () => {
    expect(supportsPhotoPathtracing(mockRenderer().renderer)).toBe(false)
    const halfFiltered = mockRenderer(['EXT_color_buffer_float']).renderer
    expect(supportsPhotoPathtracing(halfFiltered)).toBe(true)
    expect(photoGpuBlocker(halfFiltered)).toBe('')
    expect(photoGpuDescription(halfFiltered)).toContain('OES_texture_float_linear: nein')
    expect(photoGpuDescription(halfFiltered)).toContain('EXT_color_buffer_float: ja')
    expect(photoGpuBlocker(mockRenderer(['EXT_color_buffer_half_float']).renderer)).toContain('EXT_color_buffer_float fehlt')
    expect(supportsPhotoPathtracing(mockRenderer(['OES_texture_float_linear']).renderer)).toBe(false)
    const capable = mockRenderer(['EXT_color_buffer_float','OES_texture_float_linear'])
    expect(supportsPhotoPathtracing(capable.renderer)).toBe(true)
    capable.lose(true)
    expect(supportsPhotoPathtracing(capable.renderer)).toBe(false)
    expect(photoGpuBlocker(capable.renderer)).toContain('Kontext verloren')
  })
  it('probes real float framebuffer completeness and restores the previous target even on driver failure', () => {
    let target: THREE.WebGLRenderTarget | null = null, complete=true
    const gl={ FRAMEBUFFER:0x8d40, FRAMEBUFFER_COMPLETE:0x8cd5, checkFramebufferStatus:()=>complete?0x8cd5:0x8cdd }
    const previous=new THREE.WebGLRenderTarget(1,1)
    target=previous
    const renderer={getContext:()=>gl,getRenderTarget:()=>target,setRenderTarget:(next:THREE.WebGLRenderTarget|null)=>{target=next}} as unknown as THREE.WebGLRenderer
    assertPhotoFloatTarget(renderer); expect(target).toBe(previous)
    complete=false
    expect(()=>assertPhotoFloatTarget(renderer)).toThrow('RGBA32F-Framebuffer nicht vollständig (0x8cdd)')
    expect(target).toBe(previous)
    previous.dispose()
  })
  it('caps Android high-res canvas allocation and preserves aspect', () => {
    const base=2, width=412, height=915
    expect(rasterPhotoPixelRatio(width,height,base,false,true)).toBe(2)
    const fine=rasterPhotoPixelRatio(width,height,base,true,true)
    expect(fine).toBeGreaterThan(base)
    expect(width*height*fine*fine).toBeLessThanOrEqual(3_000_001)
    expect(rasterPhotoPixelRatio(1600,1300,2,true,true)**2*1600*1300).toBeLessThanOrEqual(3_000_001)
  })
  it('renders the live 3D scene, respects camera/exposure/lamp settings, PNG redraw and restores preview on exit', () => {
    const {renderer,lose}=mockRenderer(), scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(), root=new THREE.Group(), sun=new THREE.DirectionalLight()
    const original=new THREE.Group(); original.name=fixtureModelGroupName; root.add(original); scene.add(root,sun)
    camera.position.set(4,1.7,4); sun.position.set(1,-8,3)
    const statuses:string[]=[]
    const render=renderer.render as ReturnType<typeof vi.fn>
    let renderedEV=0
    render.mockImplementation((actualScene,actualCamera)=>{
      expect(actualScene).toBe(scene); expect(actualCamera).toBe(camera)
      expect(renderer.toneMapping).toBe(THREE.AgXToneMapping)
      renderedEV=renderer.toneMappingExposure
    })
    const studio=createRasterStudio(renderer,scene,camera,[root],sun,'EG',true,true,message=>statuses.push(message))
    expect(studio.kind).toBe('raster'); expect(original.visible).toBe(false)
    const photo={enabled:true,lamps:'on' as const,high:true,denoise:false,ev:1}
    expect(studio.frame(0,photo,false,'EG')).toBe(true)
    expect(renderedEV).toBe(2.5)
    expect(renderer.toneMappingExposure).toBe(1.25)
    expect(renderer.toneMapping).toBe(THREE.ACESFilmicToneMapping)
    const rig=scene.getObjectByName('compatible-photo-lighting')!
    const sources=rig.children.filter(o=>o instanceof THREE.PointLight) as THREE.PointLight[]
    expect(sources.some(light=>light.intensity>0)).toBe(true)
    studio.frame(200,photo,false,'EG')
    expect(statuses.at(-1)).toContain('Fertig (WebGL)')
    expect(renderer.getPixelRatio()).toBeGreaterThan(2)
    const before=render.mock.calls.length
    studio.frame(220,photo,false,'EG')
    expect(render.mock.calls.length).toBe(before)
    expect(studio.display()).toBe(true)
    expect(render.mock.calls.length).toBe(before+1)
    camera.position.z+=.1
    studio.frame(230,{...photo,lamps:'off'},false,'EG')
    expect(sources.every(light=>light.intensity===0)).toBe(true)
    expect(renderer.getPixelRatio()).toBe(2)
    lose(true); expect(studio.frame(250,photo,false,'EG')).toBe(false)
    lose(false); expect(studio.frame(260,photo,false,'EG')).toBe(true)
    expect(studio.frame(300,photo,true,'EG')).toBe(false)
    expect(original.visible).toBe(true)
    studio.dispose()
    expect(renderer.getPixelRatio()).toBe(2)
    expect(original.visible).toBe(true)
    expect(scene.getObjectByName('compatible-photo-lighting')).toBeUndefined()
  })
})
