import {doubleCarport,doubleBikes} from './doubleStudy'
import * as THREE from 'three'
import { boundaryX, boundaryZ, initialAppearance, partnerEnvelope, siteBoundary, siteHouseEnvelope, siteHouseRect, woodTones } from './context'
import { construction } from './model'
import { flatGeometry } from './geometry'
import { doubleHousePlates, doublePosts, doubleScreens, doubleStorageCabinet, carportRoof, carportScreen, eastCarportTimber, e3DrivewayPolygon, parkingEntrance, rectCorners, siteParking } from './parking'
import { grainTexture } from './timberCladding'
import { compactTerrace, terracePlantBed } from './terrace'
import { neighbor8, neighbor8GarageLocalPoint, neighbor8GaragePoint, neighbor8Point } from './neighbor8'
import { addDirectNeighbors } from './directNeighbors'
import { createSeatLeon } from './seatLeon'
import { createCarParking } from './carParking'
import { parkingVehicleNames } from './parkingPaths'
import type { ParkingId } from './parkingPaths'
import { addEastBicycles, addEastBinCabinet } from './carportAccessories'
import { createCarportFixture } from './exteriorFixtures'
import { createContextTree } from './contextTree'
import { createFamilyGarden } from './familyGardenMesh'
import { createHedge, createShrub } from './outdoorFoliage'
import { improveNeighborhoodSurfaces, createHedgeTexture, metricUV } from './outdoorSurfaces'
import { contextVegetation, frontGardenBeds } from './contextVegetation'
import { splashStripLevel, splashStripParts } from './splashStrip'
import { contextAnnexes, contextBuildings, contextRoofRise, drivewayEnd, footprintPlacement, mapPolygon, neighborhoodParcels, neighborhoodRoads, placementMatrix, polylineZ, reshapePlanMesh } from './neighborhoodLayout'

export function createSummerLawnTexture() {
  const size = 512, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  let seed = 250925
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  const layers = [4, 16, 64].map(width => ({ width, values: Array.from({ length: width * width }, random) }))
  const noise = (east: number, south: number, layer: typeof layers[number]) => {
    const across = east / size * layer.width, along = south / size * layer.width
    const column = Math.floor(across), row = Math.floor(along)
    const smooth = (value: number) => value * value * (3 - 2 * value)
    const horizontal = smooth(across - column), vertical = smooth(along - row)
    const sample = (columnIndex: number, rowIndex: number) => layer.values[(rowIndex % layer.width) * layer.width + columnIndex % layer.width]
    const north = sample(column, row) * (1 - horizontal) + sample(column + 1, row) * horizontal
    const southValue = sample(column, row + 1) * (1 - horizontal) + sample(column + 1, row + 1) * horizontal
    return north * (1 - vertical) + southValue * vertical
  }
  const pixels = context.createImageData(size, size)
  for (let south = 0; south < size; south++) for (let east = 0; east < size; east++) {
    const dryness = Math.min(1, Math.max(0, (noise(east, south, layers[0]) * .65 + noise(east, south, layers[1]) * .25 + noise(east, south, layers[2]) * .1 - .22) * 1.8))
    const grain = (random() - .5) * 20, offset = (south * size + east) * 4
    pixels.data[offset] = 98 + dryness * 70 + grain
    pixels.data[offset + 1] = 108 + dryness * 38 + grain
    pixels.data[offset + 2] = 58 + dryness * 45 + grain
    pixels.data[offset + 3] = 255
  }
  context.putImageData(pixels, 0, 0)
  for (let blade = 0; blade < 28000; blade++) {
    const east = random() * size, south = random() * size, angle = random() * Math.PI * 2
    const length = .6 + random() * 3
    context.strokeStyle = ['#c1ab7c80', '#d0bc9260', '#68713f70', '#66573c50'][Math.floor(random() * 4)]
    context.lineWidth = .4 + random() * .5
    // Most blades are far from an atlas edge. Only duplicate those that
    // actually cross an edge, instead of nine canvas draws per blade.
    const dx=Math.cos(angle)*length, dy=Math.sin(angle)*length
    const ox=[0],oy=[0];if(east+dx<1||east<1)ox.push(size);if(east+dx>size-1||east>size-1)ox.push(-size)
    if(south+dy<1||south<1)oy.push(size);if(south+dy>size-1||south>size-1)oy.push(-size)
    for (const offsetEast of ox) for (const offsetSouth of oy) {
      context.beginPath(); context.moveTo(east + offsetEast, south + offsetSouth)
      context.lineTo(east + offsetEast + dx, south + offsetSouth + dy); context.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.name = 'summer-lawn'; texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(1 / 8, 1 / 8); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8
  return texture
}

export function createSurroundings() {
  const neighborhood = new THREE.Group(), garden = new THREE.Group()
  neighborhood.name = 'neighborhood'; garden.name = 'landscaping'
  neighborhood.position.y = construction.terrain + .14
  const materials: THREE.Material[] = [], textures: THREE.Texture[] = []
  const colliders: { position: THREE.Vector3; size: THREE.Vector3; rotation: THREE.Quaternion }[] = []
  let carParking: ReturnType<typeof createCarParking> | undefined
  const material = (color: string, map?: THREE.Texture) => {
    const result = new THREE.MeshStandardMaterial({ color, roughness: 1, map: map ?? null }); materials.push(result); return result
  }
  const lawnTexture = createSummerLawnTexture(); textures.push(lawnTexture)
  const paving = material('#c0c3bd'), walls = material('#dddeda'), roof = material('#838984'), glass = material('#a7b8ba'), fence = material('#64766c'), trunk = material('#6d604b')
  const carportWood = { east: material(woodTones[initialAppearance.woodTone].color), west: material(woodTones[initialAppearance.woodTone].color) }
  const carportGrain = grainTexture(.72, 2); textures.push(carportGrain)
  carportWood.east.map = carportGrain
  const eastWoodCrossgrain = carportGrain.clone()
  eastWoodCrossgrain.center.set(.5,.5); eastWoodCrossgrain.rotation = Math.PI/2; textures.push(eastWoodCrossgrain)
  const eastBeam = material(woodTones[initialAppearance.woodTone].color, eastWoodCrossgrain)
  const roofEdge = material('#535c58'), roofMetal = material('#69716f'), grassPaving = material('#e1dfc4', lawnTexture)
  const foliage = ['#546333', '#74833d', '#3f5737'].map(color => material(color))
  const hedgeTexture=createHedgeTexture();textures.push(hedgeTexture)
  const hedgeMaterial=material('#546333',hedgeTexture)
  const hedgeRelief=hedgeTexture.clone();hedgeRelief.colorSpace=THREE.NoColorSpace;hedgeRelief.name='context-clipped-leaves-relief';textures.push(hedgeRelief)
  hedgeMaterial.bumpMap=hedgeRelief;hedgeMaterial.bumpScale=.0045
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  let seed = 7401
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  context.fillStyle = '#9da49a'; context.fillRect(0, 0, 128, 128)
  for (let index = 0; index < 3500; index++) { context.fillStyle = `rgba(55,69,57,${random() * .12})`; context.fillRect(random() * 128, random() * 128, 1, 1) }
  const groundTexture = new THREE.CanvasTexture(canvas); groundTexture.wrapS = groundTexture.wrapT = THREE.RepeatWrapping; groundTexture.repeat.set(20, 20); groundTexture.colorSpace = THREE.SRGBColorSpace; textures.push(groundTexture)
  const groundMaterial = material('#ffffff', lawnTexture), asphalt = material('#989f9f', groundTexture)
  const box = (parent: THREE.Group, x: number, y: number, z: number, width: number, height: number, depth: number, finish: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), finish)
    mesh.position.set(x + width / 2, y + height / 2, z + depth / 2); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  const groundShape = new THREE.Shape([new THREE.Vector2(-65, -48), new THREE.Vector2(65, -48), new THREE.Vector2(65, 64), new THREE.Vector2(-65, 64)])
  groundShape.holes.push(new THREE.Path(siteBoundary.map(([x, z]) => new THREE.Vector2(x, z))))
  const groundGeometry = new THREE.ShapeGeometry(groundShape); groundGeometry.rotateX(Math.PI / 2); groundGeometry.translate(0, -.18, 0)
  groundMaterial.side = THREE.DoubleSide
  const ground = new THREE.Mesh(groundGeometry, groundMaterial); ground.name = 'context-ground'; ground.receiveShadow = true; neighborhood.add(ground)
  const band = (parent: THREE.Group, points: [number, number][], height: number, finish: THREE.Material, name: string) => {
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(([east, south]) => new THREE.Vector2(east, south))))
    geometry.rotateX(Math.PI / 2); geometry.translate(0, height, 0); finish.side = THREE.DoubleSide
    const mesh = new THREE.Mesh(geometry, finish); mesh.receiveShadow = true; mesh.name = name; parent.add(mesh); return mesh
  }
  const gravelCanvas = document.createElement('canvas'); gravelCanvas.width = gravelCanvas.height = 256
  const gravelContext = gravelCanvas.getContext('2d')!
  gravelContext.fillStyle = '#898b88'; gravelContext.fillRect(0, 0, 256, 256)
  let gravelSeed = 250926
  const gravelRandom = () => { gravelSeed = gravelSeed * 16807 % 2147483647; return gravelSeed / 2147483647 }
  for (let pebble = 0; pebble < 2600; pebble++) {
    const east = gravelRandom() * 256, south = gravelRandom() * 256, radius = 1.2 + gravelRandom() * 2.2, angle = gravelRandom() * Math.PI
    gravelContext.fillStyle = ['#b5b6b2', '#c2c3bf', '#a4a6a2', '#d1d1cc', '#989b97'][Math.floor(gravelRandom() * 5)]
    for (const offsetEast of [-256, 0, 256]) for (const offsetSouth of [-256, 0, 256]) {
      gravelContext.beginPath(); gravelContext.ellipse(east + offsetEast, south + offsetSouth, radius, radius * .7, angle, 0, Math.PI * 2); gravelContext.fill()
    }
  }
  const gravelTexture = new THREE.CanvasTexture(gravelCanvas)
  gravelTexture.name = 'splash-strip-gravel'; gravelTexture.wrapS = gravelTexture.wrapT = THREE.RepeatWrapping
  gravelTexture.colorSpace = THREE.SRGBColorSpace; gravelTexture.anisotropy = 8; textures.push(gravelTexture)
  const gravel = material('#ffffff', gravelTexture), splashStrip = new THREE.Group()
  splashStrip.name = 'splash-strip'; garden.add(splashStrip)
  for (const part of splashStripParts) band(splashStrip, rectCorners(part), splashStripLevel, gravel, 'splash-strip-surface')
  for (const road of neighborhoodRoads) {
    const inward = (edge: [number, number][], other: [number, number][]) => edge.map(([east, south], index): [number, number] => {
      const length = Math.hypot(other[index][0] - east, other[index][1] - south)
      return [east + (other[index][0] - east) * 1.1 / length, south + (other[index][1] - south) * 1.1 / length]
    })
    const north = inward(road.north, road.south), south = inward(road.south, road.north)
    band(neighborhood, [...north, ...south.toReversed()], -.135, asphalt, `street-${road.id}`)
    band(neighborhood, [...road.north, ...north.toReversed()], -.095, paving, 'sidewalk')
    band(neighborhood, [...south, ...road.south.toReversed()], -.095, paving, 'sidewalk')
  }
  const parcelColors = ['#ffffff', '#e6e7cd', '#d6ddbf'].map(color => material(color, lawnTexture))
  const boundaryMaterial = material('#748072')
  neighborhoodParcels.forEach((parcel, index) => {
    const surface = band(neighborhood, parcel.points, -.17, parcelColors[index % parcelColors.length], `neighbor-parcel-${parcel.id}`)
    surface.userData.estimated = true
    for (let edge = 0; edge < parcel.points.length; edge++) {
      const [east, south] = parcel.points[edge], [endEast, endSouth] = parcel.points[(edge + 1) % parcel.points.length]
      const length = Math.hypot(endEast - east, endSouth - south), offsetEast = -(endSouth - south) * .035 / length, offsetSouth = (endEast - east) * .035 / length
      band(neighborhood, [[east+offsetEast,south+offsetSouth],[endEast+offsetEast,endSouth+offsetSouth],[endEast-offsetEast,endSouth-offsetSouth],[east-offsetEast,south-offsetSouth]], -.155, boundaryMaterial, 'neighbor-parcel-boundary')
    }
  })
  const house = (parent: THREE.Group, width: number, depth: number, spec: typeof contextBuildings[number]) => {
    const x = 0, z = 0, facade = material(spec.facade), tiles = material(spec.roof), trim = material('#e9eae4')
    const body = box(parent, x, -.14, z, width, spec.height, depth, facade)
    body.name = 'neighbor-body'
    const height = body.position.y + spec.height / 2
    const ridge = height + contextRoofRise(depth, spec.pitch)
    const vertices = new Float32Array([x,height,z-.2, x+width,height,z-.2, x+width,height,z+depth+.2, x,height,z+depth+.2, x,ridge,z+depth/2, x+width,ridge,z+depth/2])
    const geometry = flatGeometry(vertices, new Uint32Array([0,4,5,0,5,1, 4,3,2,4,2,5, 0,3,4, 1,5,2, 0,1,2,0,2,3]))
    const cover = new THREE.Mesh(geometry, tiles); cover.castShadow = true; cover.receiveShadow = true; cover.name = 'neighbor-roof'; parent.add(cover)
    const slope = (ridge - height) / (depth / 2 + .2)
    const roofHeight = (south: number) => height + (depth / 2 + .2 - Math.abs(south - depth / 2)) * slope
    const roofDetail = (east: number, south: number, width: number, depth: number, thickness: number, lift: number, finish: THREE.Material, name: string) => {
      const mesh = box(parent, east, 0, south, width, thickness, depth, finish), positions = mesh.geometry.getAttribute('position')
      for (let index = 0; index < positions.count; index++) positions.setY(index, positions.getY(index) + roofHeight(mesh.position.z + positions.getZ(index)) + lift)
      positions.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere(); mesh.name = name
    }
    for (const south of [-.2, depth + .2]) box(parent, 0, height - .05, south - .04, width, .1, .08, roofEdge).name = 'context-gutter'
    for (let index = 0; index < spec.dormers; index++) {
      const dormerWidth = Math.min(1.15, width / (spec.dormers + 1) * .65), east = (index + 1) * width / (spec.dormers + 1) - dormerWidth / 2
      const south = depth * .16, dormerDepth = Math.min(1.35, depth * .18), bottom = roofHeight(south) - .06, top = roofHeight(south + dormerDepth) + .15
      box(parent, east, bottom, south, dormerWidth, top - bottom, dormerDepth, facade).name = 'context-dormer'
      box(parent, east - .08, top, south - .08, dormerWidth + .16, .12, dormerDepth + .12, tiles)
      box(parent, east + .12, bottom + .14, south - .025, dormerWidth - .24, Math.max(.35, top - bottom - .28), .025, glass)
    }
    for (let index = 0; index < spec.skylights; index++) {
      const east = (index + 1) * width / (spec.skylights + 1) - .34, south = depth * .33
      roofDetail(east - .07, south - .07, .82, .96, .065, .025, trim, 'context-skylight-frame')
      roofDetail(east, south, .68, .82, .025, .1, glass, 'context-skylight')
    }
    if (Number.parseInt(spec.id) % 2 === 1) box(parent, width * .72, roofHeight(depth * .47), depth * .45, .35, .65, .4, roofEdge).name = 'context-chimney'
    for (const level of [1.1, 3.6]) for (let offset = 1.1; offset < width - 1; offset += 2.6) {
      for (const south of [depth, -.07]) {
        box(parent, x + offset - .07, level - .07, south, 1.14, 1.34, .07, trim)
        box(parent, x + offset, level, south < 0 ? south - .015 : south + .07, 1, 1.2, .025, glass).name = 'context-window-glass'
      }
    }
    box(parent, width / 2 - .45, -.14, -.04, .9, 2.1, .04, fence).name = 'context-entrance'
  }
  addDirectNeighbors(neighborhood, { material, box, band })
  {
    const building = new THREE.Group(); building.name = 'neighbor-8'; building.userData.parcel = neighbor8.parcel
    building.matrix.copy(placementMatrix(neighbor8.placement)); building.matrixAutoUpdate = false; building.matrixWorldNeedsUpdate = true; neighborhood.add(building)
    const shell = material('#e4e3df'), trim = material('#f0eee7'), tiles = material('#727b83'), metal = material('#636d72'), glazing = material('#83999e'), garageDoor = material('#8b8e8a')
    const { house: body, garage, garageFront, garageCanopy, ground, roofPitch } = neighbor8
    const eaves = ground + body.eaves, slope = Math.tan(roofPitch * Math.PI / 180), ridgeZ = body.z + body.depth / 2
    const roofY = (south: number) => eaves + (body.depth / 2 - Math.abs(south - ridgeZ)) * slope
    box(building, body.x, ground, body.z, body.width, body.eaves, body.depth, shell).name = 'neighbor-8-body'
    for (const east of [body.x, body.x + body.width]) {
      const vertices = new Float32Array([east,eaves,body.z, east,eaves,body.z+body.depth, east,roofY(ridgeZ),ridgeZ])
      const finish = material('#e4e3df'); finish.side = THREE.DoubleSide
      const gable = new THREE.Mesh(flatGeometry(vertices, new Uint32Array([0,1,2])), finish); gable.name = 'neighbor-8-gable'; gable.castShadow = true; building.add(gable)
    }
    const slopeBox = (east: number, south: number, width: number, depth: number, thickness: number, lift: number, finish: THREE.Material, name: string) => {
      const mesh = box(building, east, 0, south, width, thickness, depth, finish), positions = mesh.geometry.getAttribute('position')
      for (let index = 0; index < positions.count; index++) positions.setY(index, positions.getY(index) + roofY(south + depth / 2 + positions.getZ(index)) + lift)
      positions.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere(); mesh.name = name; return mesh
    }
    for (const [start, end] of [[body.z - .3, ridgeZ], [ridgeZ, body.z + body.depth + .3]]) {
      slopeBox(body.x - .25, start, body.width + .5, end - start, .12, 0, tiles, 'neighbor-8-roof')
      for (let south = start + .3; south < end - .08; south += .32) slopeBox(body.x - .25, south, body.width + .5, .025, .018, .12, metal, 'neighbor-8-tile-course')
    }
    for (const south of [body.z - .3, body.z + body.depth + .3]) box(building, body.x - .25, roofY(south) - .06, south - .04, body.width + .5, .12, .1, metal).name = 'neighbor-8-gutter'
    for (const [east, south, width, depth] of [[body.x + 2.25, 6.9, .85, 1.05], [body.x + 5.7, 6.5, 1.05, 1.15], [body.x + 1.8, 1.8, .65, 1], [body.x + 6.25, 2.15, .85, .9]]) {
      slopeBox(east - .09, south - .09, width + .18, depth + .18, .08, .13, trim, 'neighbor-8-skylight-frame')
      slopeBox(east, south, width, depth, .035, .23, glazing, 'neighbor-8-skylight')
    }
    box(building, body.x + 6.1, roofY(3.65), 3.35, .45, .8, .5, metal).name = 'neighbor-8-chimney'
    const window = (east: number, bottom: number, south: number, width: number, height: number, gable = false) => {
      const frame = box(building, east, bottom, south, gable ? .08 : width, height, gable ? width : .08, trim); frame.name = 'neighbor-8-window-frame'
      box(building, east + (gable ? .08 : .065), bottom + .065, south + (gable ? .065 : .08), gable ? .02 : width - .13, height - .13, gable ? width - .13 : .02, glazing).name = 'neighbor-8-window'
    }
    for (const east of [body.x + .85, body.x + 3.65, body.x + 6.45]) {
      window(east, .7, body.z + body.depth, 1.4, 1.55)
      window(east, 2.85, body.z + body.depth, 1.4, 2.1)
    }
    for (const south of [1.3, 6.6]) for (const bottom of [.85, 3.4]) window(body.x + body.width, bottom, south, 1.2, 1.3, true)
    window(body.x + body.width, 6.05, 3.95, 1.45, 1.35, true)
    for (const [south, bottom, width, height] of [[3.95, 6.05, 1.05, 1.35], [1.55, 3.5, 1.05, 1.3], [3.45, 3.5, .7, .85]]) {
      box(building, body.x - .085, bottom, south, .085, height, width, trim).name = 'neighbor-8-west-window-frame'
      box(building, body.x - .105, bottom + .065, south + .065, .02, height - .13, width - .13, glazing).name = 'neighbor-8-west-window'
      box(building, body.x - .18, bottom - .045, south - .045, .2, .045, width + .09, metal).name = 'neighbor-8-west-window-sill'
    }
    box(building, body.x + .1, 2.62, body.z + body.depth, body.width - .2, .19, 1.35, trim).name = 'neighbor-8-balcony'
    box(building, body.x + .1, 2.81, body.z + body.depth + 1.24, body.width - .2, .85, .11, shell).name = 'neighbor-8-balcony-parapet'
    for (const east of [body.x + .1, body.x + body.width - .21]) box(building, east, 2.81, body.z + body.depth, .11, .85, 1.35, shell)
    box(building, body.x + .1, 3.66, body.z + body.depth + 1.23, body.width - .2, .045, .13, metal)
    box(building, garage.x, ground, garage.z, garage.width, garage.height, garage.depth, shell).name = 'neighbor-8-garage'
    box(building, garage.x, ground + garage.height, garage.z, garage.width, .14, garage.depth, metal).name = 'neighbor-8-garage-roof'
    const canopy = box(building, garageCanopy.x, ground + garage.height + .14 - garageCanopy.thickness,
      garageCanopy.z, garageCanopy.width, garageCanopy.thickness, garageCanopy.depth, metal)
    canopy.name = 'neighbor-8-garage-canopy'
    canopy.userData.estimated = true
    box(building, garage.x + .2, ground, garageFront + .01, garage.width - .4, 2.15, .06, garageDoor).name = 'neighbor-8-garage-door'
    for (let level = .2; level < 2.1; level += .24) box(building, garage.x + .22, level, garageFront + .075, garage.width - .44, .015, .008, metal).name = 'neighbor-8-garage-door-joint'
    const toStreet = (east: number) => drivewayEnd(neighbor8Point, east, false)
    const garageToStreet = (east: number) => drivewayEnd(neighbor8GaragePoint, east, false)
    band(building, [[0,garageFront],[garage.width,garageFront],[garage.width,garageToStreet(garage.width)],[0,garageToStreet(0)]], -.105, paving, 'neighbor-8-driveway')
    for (const child of building.children) {
      if (child instanceof THREE.Mesh && (child.name.startsWith('neighbor-8-garage') || child.name === 'neighbor-8-driveway')) reshapePlanMesh(child, neighbor8GarageLocalPoint)
    }
    band(building, [[body.x,body.depth],[body.x+body.width,body.depth],[body.x+body.width,toStreet(body.x+body.width)-.3],[body.x,toStreet(body.x)-.3]], -.13, parcelColors[1], 'neighbor-8-front-garden')
    band(building, [[body.x+.3,body.depth],[body.x+body.width-.3,body.depth],[body.x+body.width-.3,body.depth+1.7],[body.x+.3,body.depth+1.7]], -.1, paving, 'neighbor-8-terrace')
  }
  for (const spec of contextBuildings) {
    const points = mapPolygon(spec.points), width = Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]), depth = Math.hypot(points[3][0] - points[0][0], points[3][1] - points[0][1])
    const building = new THREE.Group(); building.name = `neighbor-${spec.id}`; building.userData.estimated = true
    building.matrix.copy(placementMatrix(footprintPlacement(spec.points, width, depth))); building.matrixAutoUpdate = false; building.matrixWorldNeedsUpdate = true; neighborhood.add(building)
    house(building, width, depth, spec)
    const northAccess = Number.parseInt(spec.id) % 2 === 1
    const streetZ = (east: number) => polylineZ(neighborhoodRoads[northAccess ? 1 : 0].south, east)
    if (northAccess || spec.id === '48') {
      const center = [(points[0][0] + points[1][0]) / 2, (points[0][1] + points[1][1]) / 2]
      band(neighborhood, [[center[0]-.55,center[1]],[center[0]+.55,center[1]],[center[0]+.55,streetZ(center[0]+.55)],[center[0]-.55,streetZ(center[0]-.55)]], -.105, paving, 'context-access')
    }
  }
  for (const points of contextAnnexes) {
    const annex = new THREE.Group(); annex.name = 'context-annex'; annex.matrix.copy(placementMatrix(footprintPlacement(points, 1, 1))); annex.matrixAutoUpdate = false; annex.matrixWorldNeedsUpdate = true; neighborhood.add(annex)
    box(annex, 0, -.14, 0, 1, 2.55, 1, walls)
    box(annex, 0, 2.41, 0, 1, .12, 1, roof)
  }
  improveNeighborhoodSurfaces(neighborhood, materials, textures)
  const vegetation = new THREE.Group(); vegetation.name = 'context-vegetation'; neighborhood.add(vegetation)
  const copperFoliage = material('#624039'), darkFoliage = material('#354b30'), silverFoliage = material('#959b70'), bedSoil = material('#756144', groundTexture)
  for (const bed of frontGardenBeds) band(vegetation, bed.points, -.12, bedSoil, `front-garden-bed-${bed.id}`)
  for (const spec of contextVegetation) {
    const finish = spec.tone === 'copper' ? copperFoliage : spec.tone === 'dark' ? darkFoliage : spec.tone === 'silver' ? silverFoliage : foliage[((spec.seed - 12754) / 7919 | 0) % foliage.length]
    const model = createContextTree(spec.height, spec.eastRadius, trunk, finish, spec.seed)
    model.position.set(spec.center[0], -.14, spec.center[1]); model.rotation.y = spec.angle; model.scale.z = spec.southRadius / spec.eastRadius
    model.name = spec.id === 'west-beech' ? 'detailed-copper-beech' : 'context-tree'
    model.userData.aerialCrown = spec.id; model.userData.estimated = true
    if (spec.frontGarden && spec.low) {
      const crown = model.getObjectByName('context-tree-foliage') as THREE.InstancedMesh
      const cluster = new THREE.Object3D()
      for (let index = 0; index < crown.count; index++) {
        const level = .18 + Math.floor(index / 14) * .2, angle = index * 2.3999632297 + spec.seed
        const spread = spec.eastRadius * (.4 + index % 3 * .1) * Math.sqrt(1 - ((level - .25) / .85) ** 2)
        cluster.position.set(Math.cos(angle) * spread, spec.height * level, Math.sin(angle) * spread)
        cluster.rotation.set(.12 * Math.sin(angle), angle, .12 * Math.cos(angle))
        cluster.scale.set(spec.eastRadius * .34, spec.height * .23, spec.eastRadius * .3)
        cluster.updateMatrix(); crown.setMatrixAt(index, cluster.matrix)
      }
      crown.instanceMatrix.needsUpdate = true; crown.computeBoundingBox(); crown.computeBoundingSphere()
      model.getObjectByName('context-tree-branches')!.scale.y = .45
    } else if (spec.low || spec.tone === 'copper') {
      const crown = model.getObjectByName('context-tree-foliage')!, stretch = spec.low ? 1.8 : 1.55
      crown.scale.y = stretch; crown.position.y = -spec.height * .98 * (stretch - 1)
    }
    vegetation.add(model)
  }
  const gardenVegetationSeed = 793149848
  seed = gardenVegetationSeed
  const removedGardenTreeRandomSamples = 10
  for (let sample = 0; sample < removedGardenTreeRandomSamples; sample++) random()
  const paverCanvas = document.createElement('canvas'); paverCanvas.width = paverCanvas.height = 256
  const paverCtx = paverCanvas.getContext('2d')!
  paverCtx.fillStyle = '#dddcd3'; paverCtx.fillRect(0, 0, 256, 256)
  paverCtx.strokeStyle = '#bcbab0'; paverCtx.lineWidth = 2
  for (let row = -2; row < 10; row++) for (let col = -2; col < 10; col++) {
    const px = col * 32, py = row * 32
    paverCtx.fillStyle = (row + col) % 2 === 0 ? '#e3e1d8' : '#d7d5cc'
    paverCtx.fillRect(px + 1, py + 1, 30, 14)
    paverCtx.strokeRect(px + 1, py + 1, 30, 14)
    paverCtx.fillStyle = (row + col) % 2 === 0 ? '#dad8cf' : '#e5e3da'
    paverCtx.fillRect(px + 17, py + 15, 14, 30)
    paverCtx.strokeRect(px + 17, py + 15, 14, 30)
  }
  const paverTexture = new THREE.CanvasTexture(paverCanvas)
  paverTexture.wrapS = paverTexture.wrapT = THREE.RepeatWrapping
  paverTexture.repeat.set(1.2, 1.2); paverTexture.colorSpace = THREE.SRGBColorSpace; paverTexture.anisotropy = 8; textures.push(paverTexture)
  const herringbonePaving = material('#ffffff', paverTexture)
  const eastCarportMetal = material('#504f46'), eastCarportMembrane = material('#74746a')

  // E3 Zufahrt & Eingangsweg im Fischgrätenverband + Pflanzband West neben Terrasse
  if(doubleCarport) for(const [i,plate] of doubleHousePlates.entries()) band(garden,plate,construction.terrain+.016,paving,'double-house-path-plate-'+i)
  band(garden, e3DrivewayPolygon, construction.terrain + .012, herringbonePaving, 'e3-driveway')
  const plantBed = siteHouseRect(terracePlantBed)
  band(garden, rectCorners(plantBed), construction.terrain + .015, bedSoil, 'terrace-west-bed').userData.gardenLayer='terrace-bed'
  for (let idx = 0; idx < 4; idx++) {
    const shrub=createShrub({x:plantBed.x+.45+(idx%2)*.8,y:construction.terrain,z:plantBed.z+.4+idx*(compactTerrace?Math.min(.62,(plantBed.depth-.4-.55)/3):.62),width:.55,height:.42+(idx%3)*.14,depth:.55},foliage[idx%foliage.length],56201+idx*350,idx===1||idx===3)
    shrub.name='terrace-bed-shrub';shrub.userData.gardenLayer='simple';garden.add(shrub)
  }

  for (const { side, carport, roof: canopy, bikeBay, bikeAccess, open, openPoint, openApron, bins, binAccess, gardenEdge, angle, origin, point, passagePoints, approach } of siteParking) {
    const parking = new THREE.Group(); parking.name = `parking-area-${side}`; parking.position.set(origin.x, 0, origin.z); parking.rotation.y = -angle; garden.add(parking)
    const structure = new THREE.Group(); structure.name = `carport-${side}`; parking.add(structure)
    const groundY = construction.terrain
    const solid = (x: number, y: number, z: number, width: number, height: number, depth: number, finish: THREE.Material, name: string) => {
      const mesh = box(structure, x, y, z, width, height, depth, finish); mesh.name = name
      const center = point(mesh.position.x, mesh.position.z)
      colliders.push({ position: new THREE.Vector3(center[0], mesh.position.y, center[1]), size: new THREE.Vector3(width, height, depth), rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -angle) })
      return mesh
    }
    if (side === 'east') {
      const design = eastCarportTimber, wood = carportWood.east, g = groundY
      const { post, headroom, roofTop, roofEdge: fascia } = design
      const x0 = .085, x1 = carport.width - x0 - post
      const postSet = [[x0,canopy.z+.105],[x1,canopy.z+.105],[x0,.105],[x1,.105],[x0,2.60],[x0,5.755],[x1,5.755]]
      for (const [x,z] of (doubleCarport ? doublePosts.map(p=>[p.x,p.z]) : postSet)) {
        solid(x,g+.065,z,doubleCarport?.16:post,headroom-.065,doubleCarport?.16:post,wood,'carport-timber-post')
        box(structure,x+.015,g+.003,z+.015,post-.03,.073,post-.03,eastCarportMetal).name = 'carport-metal-shoe'
      }
      const beamH = doubleCarport?.285:.19, north = canopy.z, south = canopy.z + canopy.depth
      for (const x of [x0,x1]) solid(x,g+headroom,north+x0,post,beamH,canopy.depth-2*x0,eastBeam,'carport-timber-side-beam')
      for (const z of [north+.095,south-.215]) solid(x0+post,g+headroom,z,x1-x0-post,beamH,doubleCarport?.16:.12,eastBeam,'carport-timber-header')
      for(let z=north+.40;z<south-.25;z+=.42) box(structure,x0+post,g+headroom+.102,z,x1-x0-post,.085,doubleCarport?.064:.043,eastBeam).name='carport-exposed-joist'
      structure.add(createCarportFixture(canopy,carport,g,headroom,materials))
      solid(.031,g+roofTop-.101,north+.031,canopy.width-.062,.062,canopy.depth-.062,eastBeam,'carport-timber-deck')
      box(structure,.012,g+roofTop-.036,north+.012,canopy.width-.024,.024,canopy.depth-.024,eastCarportMembrane).name='carport-membrane'
      for (const x of [0,canopy.width-.028]) box(structure,x,g+roofTop-fascia,north,.028,fascia,canopy.depth,eastCarportMetal).name='carport-metal-edge'
      for (const z of [north,south-.028]) box(structure,.028,g+roofTop-fascia,z,canopy.width-.056,fascia,.028,eastCarportMetal).name='carport-metal-edge'
      box(structure,.18,g+roofTop-.097,north+.037,canopy.width-.36,.048,.045,eastCarportMetal).name='carport-concealed-gutter'
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,headroom+fascia,16),eastCarportMetal)
      pipe.position.set(x1+.031,g+(headroom+fascia)/2,north+.083); pipe.name='carport-downpipe'; pipe.castShadow=true; structure.add(pipe)
      const slat = design.screen
      const matrix = new THREE.Matrix4(), rotation=new THREE.Quaternion()
      for (const line of (doubleCarport ? doubleScreens : design.screens)) {
        const alongX = line.axis === 'x', extentX = alongX ? line.span : slat.depth, extentZ = alongX ? slat.depth : line.span
        const count = Math.floor((line.span-slat.width)/slat.pitch)+1
        const offset = (line.span-((count-1)*slat.pitch+slat.width))/2+slat.width/2
        const height = slat.top-slat.bottom
        const screen = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),wood,count)
        for(let i=0;i<count;i++){
          const step=offset+i*slat.pitch
          screen.setMatrixAt(i,matrix.compose(new THREE.Vector3(line.x+(alongX ? step : slat.depth/2),g+slat.bottom+height/2,line.z+(alongX ? slat.depth/2 : step)),rotation,new THREE.Vector3(alongX ? slat.width : slat.depth,height,alongX ? slat.depth : slat.width)))
        }
        screen.name='carport-lamellen-'+line.id; screen.castShadow=true; screen.receiveShadow=true; structure.add(screen)
        for(const y of [.23,2.11]) box(structure,line.x+(alongX ? 0 : slat.depth),g+y,line.z+(alongX ? slat.depth : 0),alongX ? line.span : .028,.039,alongX ? .028 : line.span,eastBeam).name='carport-lamellen-rail'
        const centre=point(line.x+extentX/2,line.z+extentZ/2)
        colliders.push({position:new THREE.Vector3(centre[0],g+slat.top/2,centre[1]),size:new THREE.Vector3(extentX,slat.top,extentZ),rotation:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-angle)})
      }
      band(parking, rectCorners(canopy), g+.014, herringbonePaving, 'carport-floor')
      if(doubleCarport) {
        const sedum=material('#788957'); const gravelEdge=material('#b5b4a2')
        box(structure,.032,g+roofTop-.026,.032,canopy.width-.064,.027,canopy.depth-.064,gravelEdge).name='double-roof-drainage-edge'
        for(let i=0;i<8;i++){
          const tint=material(['#899b60','#808c51','#7b8b52','#90a16c','#7d925b','#84975b','#859960','#8b9b66'][i])
          box(structure,.15+i*(canopy.width-.30)/8,g+roofTop-.002,.15,(canopy.width-.30)/8+.004,.023,canopy.depth-.30,i%3===0?sedum:tint).name='double-sedum-roof'
        }
        // Continuous shared parking surface; no extra aisle or contrasting strip.
        if(doubleBikes) {
          addEastBicycles(structure,g+.014,material)
          const c=doubleStorageCabinet
          // Compact freestanding equipment cabinet, removable for Pkw 2.
          solid(c.x,g+.075,c.z,c.width,1.64,c.depth,wood,'carport-removable-storage')
          for(let i=0;i<2;i++){
            const x=c.x+.025+i*(c.width-.04)/2
            box(structure,x,g+.115,c.z+c.depth-.012,(c.width-.04)/2-.012,1.55,.026,eastBeam).name='equipment-cabinet-door'
            box(structure,x+(c.width-.04)/4-.018,g+1.04,c.z+c.depth+.016,.036,.16,.026,eastCarportMetal).name='equipment-cabinet-handle'
          }
          for(const x of [c.x+.075,c.x+c.width-.15]) for(const z of [c.z+.065,c.z+c.depth-.13])
            box(structure,x,g+.015,z,.075,.06,.065,eastCarportMetal).name='equipment-cabinet-caster'
        }
      }
      if (bikeBay) {
        const accentTile = material('#c4bcb0', paverTexture)
        band(parking, rectCorners({ ...bikeBay, depth: .23 }), g+.015, accentTile, 'bike-bay-threshold')
        addEastBicycles(structure,g+.014,material)
      }
      if (bikeAccess) band(parking, rectCorners(bikeAccess), g+.015, herringbonePaving, 'bike-apron-east')
      band(parking, rectCorners(binAccess), g+.016, herringbonePaving, 'bin-access-east')
      band(parking, rectCorners(bins), g+.014, herringbonePaving, 'bin-pad-east')
      const binCenter = point(bins.x+bins.width/2,bins.z+bins.depth/2)
      colliders.push({ position: new THREE.Vector3(binCenter[0],g+.95,binCenter[1]), size: new THREE.Vector3(bins.width,1.9,bins.depth), rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-angle) })
      addEastBinCabinet(structure,g+.014,bins,wood,eastBeam,eastCarportMetal,material)
      // The frontage strip is tangent to the street, not to the carport.
      const openStall = new THREE.Group(); openStall.name = 'parking-east-open'; garden.add(openStall)
      const worldPoly = (r: typeof open) => rectCorners(r).map(([x,z])=>openPoint(x,z))
      if(!doubleCarport) band(openStall, worldPoly(open), groundY + .013, grassPaving, 'grass-parking')
      if (openApron) band(openStall, worldPoly(openApron), groundY + .014, herringbonePaving, 'parallel-shared-apron')
      for (let t=.12; !doubleCarport && t<open.width-.12; t+=.26) {
        band(openStall, worldPoly({x:open.x+t,z:open.z+.09,width:.055,depth:open.depth-.18}),groundY+.015,paving,'grass-parking-strip')
      }
      const blue = createSeatLeon(materials, '#52778a'), red = createSeatLeon(materials, '#a35f48')
      blue.name=parkingVehicleNames.carport;red.name=parkingVehicleNames.parallel
      blue.position.y=groundY+.015;red.position.y=groundY+.015
      garden.add(blue); if(!doubleBikes)garden.add(red)
      carParking = createCarParking({carport:blue,parallel:red})
      continue
    }
    const wood = carportWood[side]
    const slope = Math.tan(carportRoof.pitch * Math.PI / 180)
    const sloped = (x: number, y: number, z: number, width: number, height: number, depth: number, finish: THREE.Material, name: string) => {
      const mesh = solid(x, y + (z - carport.z) * slope, z, width, height, depth, finish, name)
      const positions = mesh.geometry.getAttribute('position')
      for (let index = 0; index < positions.count; index++) positions.setY(index, positions.getY(index) + (positions.getZ(index) + depth / 2) * slope)
      positions.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere()
      const collider = colliders[colliders.length - 1]; collider.position.y += depth * slope / 2; collider.size.y += depth * slope
      return mesh
    }
    sloped(carport.x + .16, groundY, carport.z, carport.width - .32, carportRoof.lowEdge - groundY, .08, wood, 'carport-back-wall')
    band(parking, rectCorners(binAccess), groundY + .015, paving, 'bin-access')
    band(parking, rectCorners(bins), groundY + .015, paving, 'bin-pad')
    for (const [index, color] of ['#71805d', '#565c59', '#4f7586'].entries()) {
      const east = bins.x + .075 + index * .75, south = bins.z + .04
      solid(east, groundY + .02, south, .6, 1.03, .75, material('#737b74'), `bin-${side}-${index}`)
      box(structure, east - .015, groundY + 1.05, south - .01, .63, .06, .77, material(color)).name = 'bin-lid'
    }
    for (const east of [carport.x, carport.x + carport.width - .16]) for (const south of [carport.z, carport.z + carport.depth - .16]) {
      solid(east, groundY, south, .16, 2.38 - groundY + (south - carport.z) * slope, .16, wood, 'carport-post')
      box(structure, east - .01, groundY, south - .01, .18, .1, .18, roofEdge)
    }
    for (const east of [carport.x, carport.x + carport.width - .16]) sloped(east, 2.24, carport.z, .16, .26, carport.depth, wood, 'carport-beam')
    for (let offset = .16; offset < carport.depth - .08; offset += .6) sloped(carport.x + .16, 2.34, carport.z + offset, carport.width - .32, .16, .08, wood, 'carport-rafter')
    sloped(carport.x, carportRoof.lowEdge, carport.z, carport.width, carportRoof.thickness, carport.depth, roofMetal, 'carport-roof')
    for (const east of [carport.x - .02, carport.x + carport.width]) sloped(east, 2.43, carport.z, .02, .16, carport.depth, roofEdge, 'carport-roof-flashing')
    solid(carport.x + .16, 2.38, carport.z + .08, carport.width - .32, .1, .1, roofEdge, 'carport-gutter')
    const pipeX = carport.x + .18
    solid(pipeX, groundY + .02, carport.z + .09, .08, 2.36 - groundY, .08, roofEdge, 'carport-downpipe')
    const screenX = gardenEdge - carportScreen.depth
    const beamBottom = (south: number) => 2.24 + (south - carport.z) * slope
    const span = carport.depth - .32, slatCount = Math.floor((span - .08 - carportScreen.width) / carportScreen.pitch) + 1
    const firstSlat = carport.z + .16 + (span - ((slatCount - 1) * carportScreen.pitch + carportScreen.width)) / 2
    const screen = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood, slatCount)
    for (let index = 0; index < slatCount; index++) {
      const south = firstSlat + index * carportScreen.pitch + carportScreen.width / 2, height = beamBottom(south) - groundY
      screen.setMatrixAt(index, new THREE.Matrix4().compose(new THREE.Vector3(screenX + carportScreen.depth / 2, groundY + height / 2, south), new THREE.Quaternion(), new THREE.Vector3(carportScreen.depth, height, carportScreen.width)))
    }
    screen.castShadow = true; screen.receiveShadow = true; screen.name = 'carport-slat-screen'; structure.add(screen)
    const screenCenter = point(screenX + carportScreen.depth / 2, carport.z + .16 + span / 2), screenHeight = beamBottom(carport.z + carport.depth) - groundY
    colliders.push({ position: new THREE.Vector3(screenCenter[0], groundY + screenHeight / 2, screenCenter[1]), size: new THREE.Vector3(carportScreen.depth, screenHeight, span), rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -angle) })
    for (const [kind, rectangle] of [['covered', carport], ['open', open]] as const) {
      const stall = new THREE.Group(); stall.name = `parking-${side}-${kind}`; parking.add(stall)
      band(stall, [[rectangle.x, rectangle.z], [rectangle.x + rectangle.width, rectangle.z], [rectangle.x + rectangle.width, rectangle.z + rectangle.depth], [rectangle.x, rectangle.z + rectangle.depth]], groundY + .01, grassPaving, 'grass-parking')
    }
    band(parking, passagePoints, groundY + .015, paving, 'garden-path')
    band(garden, approach, groundY + .015, paving, 'entrance-path')
  }
  const eastBounds = siteHouseEnvelope(), westBounds = partnerEnvelope()
  for (const [start, end] of [[Math.max(boundaryZ(-.225, 0), boundaryZ(.225, 0)), Math.min(eastBounds.z, westBounds.z)], [Math.max(eastBounds.z + eastBounds.depth, westBounds.z + westBounds.depth), Math.min(boundaryZ(-.225, 2), boundaryZ(.225, 2))]]) {
    if(end>start) {
      const hedge=createHedge({x:-.225,y:construction.terrain,z:start,width:.45,height:1.45,depth:end-start},hedgeMaterial,Math.round(start*10000)+6723)
      metricUV(hedge,.68,.68);hedge.userData.gardenLayer='boundary';garden.add(hedge)
    }
  }
  for (const side of [1, 3] as const) for (let south = 13.8; south < 20; south += 1.1) {
    const east = boundaryX(south, side) + (side === 3 ? .65 : -1.25)
    if (side === 1) continue
    const shrub=createShrub({x:east,y:construction.terrain,z:south,width:.6,height:.45+random()*.35,depth:.8},foliage[Math.floor(random()*foliage.length)],Math.round(south*1000)+87201);shrub.name='boundary-shrub';shrub.userData.gardenLayer='boundary';garden.add(shrub)
  }
  const fenceMatrices: THREE.Matrix4[] = []
  for (let side = 0; side < siteBoundary.length; side++) {
    const [x, z] = siteBoundary[side], [endX, endZ] = siteBoundary[(side + 1) % siteBoundary.length]
    const length = Math.hypot(endX - x, endZ - z), count = Math.ceil(length / .14)
    for (let index = 0; index <= count; index++) {
      const east = x + (endX - x) * index / count, south = z + (endZ - z) * index / count
      if (side === 2 && parkingEntrance(east)) continue
      const height = index % 12 === 0 ? 1.12 : 1
      fenceMatrices.push(new THREE.Matrix4().compose(new THREE.Vector3(east, construction.terrain + height / 2, south), new THREE.Quaternion(), new THREE.Vector3(.036, height, .036)))
    }
  }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fence, fenceMatrices.length)
  fenceMatrices.forEach((matrix, index) => posts.setMatrixAt(index, matrix)); posts.castShadow = true; posts.receiveShadow = true; posts.name = 'boundary-fence'; posts.userData.gardenLayer='boundary'; garden.add(posts)
  garden.add(createFamilyGarden(material,textures,carportGrain))
  return { neighborhood, garden, colliders, activateVehicle(object: THREE.Object3D) { return carParking?.activate(object) ?? false }, activateVehicleId(id:ParkingId) { return carParking?.activateId(id) ?? false }, updateVehicle(delta: number, reducedMotion: boolean) { return carParking?.update(delta, reducedMotion) ?? false }, setWoodTone(side: 'east' | 'west', tone: number) { const color = (woodTones[tone] ?? woodTones[0]).color; carportWood[side].color.set(color); if (side === 'east') eastBeam.color.set(color) }, dispose() { for (const group of [neighborhood, garden]) group.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (object instanceof THREE.InstancedMesh) object.dispose() } else if(object instanceof THREE.SpotLight)object.dispose() }); materials.forEach(material => material.dispose()); textures.forEach(texture => texture.dispose()) } }
}