import {doubleStudy,doubleCarport,doubleBikes} from './doubleStudy'
import { partner, partnerEnvelope, siteHouseEnvelope, siteHouseRect } from './context'
import { distance, metres } from './measure'
import { doubleHousePath, e3DrivewayPolygon, rectCorners, siteParking } from './parking'
import type { SiteRect } from './parking'
import { outdoorHeatPump, terraceArea, terraceMain, terraceOutline, terraceStep, compactTerrace } from './terrace'
import { contextAnnexes, contextBuildings, footprintPlacement, placementPoint } from './neighborhoodLayout'
import { directAnnexPoint, directNeighborPoint, directNeighbors } from './directNeighbors'
import { neighbor8, neighbor8GaragePoint, neighbor8Point, neighbor8RearWall, neighbor8RearWallPoint } from './neighbor8'

export type SiteItem = { id: string; name: string; points: [number, number][]; color: string; details: string; width?: number; depth?: number; dimensionPoints?: [number, number][]; estimatedRoof?: boolean }
const rectangle = (id: string, name: string, bounds: SiteRect, color: string, point = (x: number, z: number): [number, number] => [x, z]): SiteItem => ({ id, name, points: rectCorners(bounds).map(([x, z]) => point(x, z)), color, width: bounds.width, depth: bounds.depth, details: `${metres(bounds.width)} × ${metres(bounds.depth)}` })
export const neighborItems: SiteItem[] = [
  ...directNeighbors.flatMap(spec => [
    rectangle(`neighbor-${spec.number}`, `Nr. ${spec.number}`, { x: 0, z: 0, width: spec.width, depth: spec.depth }, '#c6cbc5', (east, south) => directNeighborPoint(spec, east, south)),
    ...(spec.annex.depth ? [rectangle(`neighbor-annex-${spec.number}`, `Anbau Nr. ${spec.number}`, spec.annex, '#d4d8d1', (east, south) => directAnnexPoint(spec, east, south))] : []),
  ]),
  rectangle('neighbor-8', 'Nr. 8', neighbor8.house, '#c6cbc5', neighbor8Point),
  rectangle('neighbor-annex-8', 'Garage Nr. 8', neighbor8.garage, '#d4d8d1', neighbor8GaragePoint),
  rectangle('neighbor-annex-8-boundary-wall','Bestandsmauer Nr. 8 (Schätzung)',{x:0,z:0,width:neighbor8RearWall.thickness,depth:neighbor8RearWall.length},'#92958d',neighbor8RearWallPoint),
  { ...rectangle('neighbor-annex-8-canopy', 'Mögliches Vordach Nr. 8', neighbor8.garageCanopy, '#d6e4e6', neighbor8GaragePoint), estimatedRoof: true },
  ...contextBuildings.map(spec => rectangle(`neighbor-${spec.id}`, `Nr. ${spec.id}`, { x: 0, z: 0, width: 1, depth: 1 }, '#c6cbc5', (east, south) => placementPoint(footprintPlacement(spec.points, 1, 1), east, south))),
  ...contextAnnexes.map((points, index) => rectangle(`neighbor-annex-context-${index}`, 'Nebengebaeude', { x: 0, z: 0, width: 1, depth: 1 }, '#d4d8d1', (east, south) => placementPoint(footprintPlacement(points, 1, 1), east, south))),
].map(item => {
  const width = distance({ x: item.points[0][0], z: item.points[0][1] }, { x: item.points[1][0], z: item.points[1][1] })
  const depth = distance({ x: item.points[1][0], z: item.points[1][1] }, { x: item.points[2][0], z: item.points[2][1] })
  return { ...item, width, depth, details:item.id==='neighbor-annex-8-boundary-wall'? `ca. ${metres(depth)} lang × ${metres(width)} dick · ca. ${metres(neighbor8RearWall.height+neighbor8RearWall.copingHeight)} hoch · Foto-Schätzung, nicht vermessen`:`ca. ${metres(width)} x ${metres(depth)} · ${item.estimatedRoof ? 'vermutete Dachkante, keine Wand' : 'schematische Umgebung, nicht vermessen'}` }
})

export const siteItems: SiteItem[] = [
  { ...rectangle('house-east', 'Haus Ost (E3.1)', siteHouseEnvelope(), '#e9e7df'), details: `${metres(siteHouseEnvelope().width)} × ${metres(siteHouseEnvelope().depth)} · EG + OG + DG auf Bodenplatte ohne Keller (EG-Entwurf E3.1: ca. 305 m² Ostgrundstück (nicht vermessen))` },
  { ...rectangle('house-west', 'Nachbar-DHH West', partnerEnvelope(), '#f3f4f1'), details: `${metres(partnerEnvelope().width)} × ${metres(partnerEnvelope().depth)} · schematische Hülle an der Kommunwand, ${metres(partner.z)} nach Süden versetzt (Abstandsfläche der Nordtraufe zur Nordgrenze)` },
  ...(['east'] as const).filter(() => terraceArea > 0).map(side => {
    const point = (east: number, south: number): [number, number] => { const { x, z } = siteHouseRect({ x: east, z: south, width: 0, depth: 0 }, side); return [x, z] }
    return { ...rectangle(`terrace-${side}`, 'Terrasse Ost', terraceMain, '#d7c5a6', point), points: terraceOutline.map(([east, south]) => point(east, south)), dimensionPoints: rectCorners(terraceMain).map(([east, south]) => point(east, south)), details: doubleStudy ? '5,00 × 2,26 m · Holzdeck · 11,30 m²' : `${metres(terraceMain.width)} × ${metres(terraceMain.depth)} Holzdeck (Bretter West–Ost) · ${terraceArea.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²${compactTerrace?' · 160 × 80 cm Tisch + 4 Stühle + Kipp-Liegestuhl':''} + Osttritt ${metres(terraceStep.width)} × ${metres(terraceStep.depth)}` }
  }),
  { ...rectangle('heatpump-east', 'Außengerät WP', siteHouseRect(outdoorHeatPump.pad), '#cfd6d4'), details: `${metres(outdoorHeatPump.unit.width)} × ${metres(outdoorHeatPump.unit.depth)} m Gerät auf ${metres(outdoorHeatPump.pad.width)} × ${metres(outdoorHeatPump.pad.depth)} m Aufstellpodest nördlich des Hauses` },
  ...(doubleCarport ? [{id:'path-double-east',name:'Hausweg vom Carport',points:doubleHousePath,color:'#b9d1c5',details:doubleStudy?'0,80 m Hausweg ab hinterer Dachkante · Südosttür':'0,80 m breite einzelne Trittplatten (35 cm tief) im Rasen · Nordosttür · GRZ-Anrechnung offen'}] : []),
  { id: 'approach-east', name: doubleCarport ? 'Vorfeld Doppelcarport' : 'Zufahrt & Fußweg Ost', points: e3DrivewayPolygon, color: '#dfe1d8', details: doubleCarport ? '0,50 m Abstand zur Verkehrsgrenze, 2,60 m² Vorfeld' : 'Helles Rechteckpflaster im Fischgrätenverband von Haustür/Vordach bis zur Straße An der Röth' },
  ...siteParking.flatMap(({ side, roof, open, openPoint, openApron, bins, binAccess, binAccessOutline, binPoint, bikeBay, bikeAccess, point, passagePoints, approach }) => {
    const house = side === 'east' ? 'Ost' : 'West'
    return [
      ...(side === 'west' ? [
        { id: `approach-${side}`, name: `Hausweg ${house}`, points: approach, color: '#dfe1d8', details: `0,90 m Anschlussbreite · ${metres(distance({ x: approach[0][0], z: approach[0][1] }, { x: approach[3][0], z: approach[3][1] }))} Länge` },
        { id: `path-${side}`, name: `Seitenweg ${house}`, points: passagePoints.map(([x, z]) => point(x, z)), color: '#dfe1d8', details: `0,90 m breit · ${metres(passagePoints[3][1] - passagePoints[0][1])} äußere Kante` },
      ] : []),
      ...(bikeAccess ? [rectangle('access-bikes-east', 'Radzugang Ost', bikeAccess, '#dfe1d8', point)] : []),
      {...rectangle(`access-${side}`, `Tonnenzugang ${house}`, binAccess, '#dfe1d8', binPoint),points:binAccessOutline.map(([x,z])=>binPoint(x,z))},
      { ...rectangle(`bins-${side}`, side === 'east' ? 'Tonnenbox' : `Mülltonnen ${house}`, bins, '#b5c4bd', binPoint), details: side === 'east' ? (doubleCarport&&!doubleStudy?'Direkt an Ostgrenze · 1,90 × 0,90 m · 1,25 m hoch · gemeinsamer Hausweg als Bedienfläche · ':'2,00 × 0,90 m · separates Stauraumfach · ')+'80 l Rest, 120 l Bio, 240 l Papier' : '3 Tonnen nördlich vor dem Carport' },
      ...(openApron ? [rectangle('access-open-east','Anschluss an gemeinsame Einfahrt',openApron,'#dfe1d8',openPoint)] : []),
      ...((side==='east' && doubleCarport) ? [] : [{ ...rectangle(`open-${side}`, side === 'east' ? 'Querstellplatz Ost' : `Stellplatz ${house}`, open, '#cbd6b5', openPoint), details: side === 'east' ? '5,30 m × 2,50 m parallel zur Straße · Rangieren über die gemeinsame Einfahrt; Vorentwurf ohne Nachweis der Gehwegüberfahrt' : '2,50 m × 5,00 m · Rasengitterstein neben der Zufahrt' }]),
      { ...rectangle(`carport-${side}`, side==='east' && doubleCarport ? 'Doppelcarport' : `Carport ${house}`, roof, side === 'east' ? (doubleCarport?'#dce4ca':'#e5d6bd') : '#e2e5e2', point), details: side === 'east' ? (doubleCarport ? '5,20 × 5,50 m · Gründach 28,60 m² · zwei Stellflächen 2,40 × 5,00 m · kein zusätzlicher Mittelgang · rückseitige Öffnung '+(doubleStudy?'1,30':'1,80')+' m · vordere 2,50 m offen · '+(doubleBikes?'rechte Bucht für Durchgang, Räder und mobiles Gerät (vor Pkw-Nutzung räumen)':'bei zwei Pkw kein separat freier Fußweg')+' · Ausnahme und Stellplatznachweis offen' : '3,00 m × 7,95 m · zusammenhängendes Holzdach für Pkw und vier Räder · Holzton wie Fassade') : '3,00 m × 6,00 m · Carport Nachbar West' },
      ...(bikeBay ? [{ ...rectangle('bikes-east', 'Radbereich', bikeBay, '#ebdfcc', point), details: '3,00 m × 1,95 m unter dem Carportdach · vier Räder mit versetztem Lenker · Zugang von Norden' }] : []),
    ]
  }),
]