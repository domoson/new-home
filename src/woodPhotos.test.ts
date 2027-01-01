import {describe,expect,it} from 'vitest'
import {encodedWoodPhoto,woodPhotoNames} from './woodPhotoData'
import {preloadPhotographicWood,woodPhotoTexture} from './woodPhotos'

describe('bundled photographic wood maps',()=>{
 it('includes all six real JPEG maps and remains a small offline payload',()=>{
   let total=0
   for(const name of woodPhotoNames){const bytes=Buffer.from(encodedWoodPhoto(name),'base64');total+=bytes.length;expect(bytes.length).toBeGreaterThan(10_000);expect(bytes[0]).toBe(255);expect(bytes[1]).toBe(216);expect(bytes.at(-2)).toBe(255);expect(bytes.at(-1)).toBe(217)}
   expect(total).toBeLessThan(560_000)
 })
 it('falls back to existing procedural material paths in non-browser model tests',async()=>{await preloadPhotographicWood();expect(woodPhotoTexture('oak-floor-color',[])).toBeUndefined()})
})
