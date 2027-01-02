import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { makeFloor } from './model'
import { buildTylkoShelf, tylkoId, tylkoShelf } from './tylkoShelf'

describe('Tylko living-room configuration', () => {
  const floor = makeFloor('EG')
  const byId = (id: string) => floor.furniture.find(item => item.id === id)!
  const shelf = tylkoShelf
  it('uses the ordered 216 × 213 × 40 cm envelope and assembly front layout', () => {
    const mats: THREE.Material[] = []
    const mesh = buildTylkoShelf(shelf, .16, mats)
    const bounds = new THREE.Box3().setFromObject(mesh, true)
    const size = bounds.getSize(new THREE.Vector3())
    expect(size.x).toBeCloseTo(.40, 6)
    expect(size.y).toBeCloseTo(2.13, 6)
    expect(size.z).toBeCloseTo(2.16, 6)
    expect(bounds.min.toArray()).toEqual([expect.closeTo(shelf.x, 6), expect.closeTo(.16, 6), expect.closeTo(shelf.z, 6)])
    expect(mesh.children.filter(o => o.name === 'Drehtür')).toHaveLength(11)
    expect(mesh.children.filter(o => o.name === 'Schublade')).toHaveLength(4)
    expect(mesh.children.filter(o => o.name === 'Durchlaufende Bodenkante')).toHaveLength(7)
    expect(mesh.getObjectByName('Gefalteter Papierstern')).toBeDefined()
    expect(mesh.getObjectByName('Keramikgefäß')).toBeDefined()
    expect(makeFloor('EG', 'west').furniture.some(item => item.id === tylkoId)).toBe(false)
    mesh.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    mats.forEach(m => m.dispose())
  })
  it('keeps the open E3.1 living area free of the bookshelf without removing the hall chest', () => {
    expect(floor.furniture.some(item=>item.id===tylkoId)).toBe(false)
    expect(byId('entry-chest')).toBeDefined()
    const coffee = byId('coffee'), wing = byId('sofa-east-wing'), sofa = byId('sofa')
    expect(coffee.x + coffee.width).toBeLessThan(wing.x)
    expect(wing.z).toBeCloseTo(sofa.z)
    expect(wing.x).toBeCloseTo(sofa.x + sofa.width)
    expect(byId('dining-chair-w-0').x - wing.x - wing.width).toBeCloseTo(.98)
    expect(byId('tv-lowboard').x + byId('tv-lowboard').width).toBeLessThan(2.58)

  })
})
