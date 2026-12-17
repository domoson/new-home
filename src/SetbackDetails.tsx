import { metres } from './measure'
import { boundaryZ, partner, siteHouseEnvelope } from './context'
import { currentSetbackParameters, egSetback, sitePlanSetbacks } from './setbacks'

export default function SetbackDetails({ side }: { side: 'east' | 'west' }) {
  const result = sitePlanSetbacks(side)
  const east = side === 'east', footprint = siteHouseEnvelope()
  return <section className="room-detail setback-details" aria-label="Abstandsflächenberechnung">
    <div className="eyebrow">{east ? 'EG-HOLZBAU · ENTWURFSPLAN' : 'ART. 6 BAYBO · MODELLANNAHME'}</div>
    <h3>Abstandsflächen {side === 'east' ? 'Ost' : 'West'}</h3>
    {east ? <p>Nordwestecke bis Nordgrenze entlang der Trennwand: {metres(footprint.z - boundaryZ(footprint.x, 0))} (EG: {metres(egSetback.northCornerGap)}).</p> : <p>0,4 H, mindestens 3,00 m. Senkrecht zur jeweiligen Außenwand.</p>}
    <dl>{result.faces.map(face => <div key={face.id}><dt>{face.name}</dt><dd>{metres(face.minimum)}{face.maximum - face.minimum > .001 ? ` bis ${metres(face.maximum)}` : ''}</dd></div>)}</dl>
    {side === 'west' && <p>Westhaus {metres(partner.width)} × {metres(partner.depth)} mit Geschossen, Dachneigung und Dachaufbau wie Haus Ost. Der Versatz von {metres(partner.z)} nach Süden folgt aus der Nordtraufe ({metres(result.traufDepth)}) bis zur schrägen Nordgrenze an der Nordwestecke, auf cm aufgerundet.</p>}
    <p><span className="setback-key" />{east ? 'Fläche laut EG-Entwurf' : 'Berechnete Fläche'}<br /><span className="setback-key outside" />Außerhalb der geplanten Grundstückshälfte</p>
    {east ? <p>Das EG-Blatt zeigt keine Abstandsfläche am Versatz zur Westhälfte. Ob sie dort anzusetzen ist, bleibt offen. Der Westbau ist in der App nur ein Platzhalter.</p> : <><p>Traufe: Wandhöhe plus anteilige Dachhöhe (bis 70° ein Drittel, darüber voll). Giebel: volle örtliche Wandhöhe bis zur Dachhaut; keine pauschale Drittelung des Giebels. Zusätzlich {metres(currentSetbackParameters().ridgeAllowance)} Firstreserve entlang des Giebelprofils.</p>
    <p>Gelände eben bei {metres(result.terrain)} ab FFB EG angenommen. Gestrichelte gemeinsame Wand: ohne eigene Fläche unter Annahme zulässiger Grenzbebauung. Freie Versatzstücke vorsorglich mitgerechnet; deren rechtliche Ausnahme ist offen.</p></>}
    <p><strong>Kein Genehmigungsnachweis.</strong> Buckenhofer Satzungen, Bebauungsplan, maßgebliches Gelände, Grundstücksteilung und Doppelhausanschluss ungeprüft. Rot bezeichnet eine geometrische Überschreitung, keine abschließende Rechtsbewertung. Überdeckungen, Nachbargebäude, Vorbauten, Dachaufbauten und Rechte auf fremden Flächen sind nicht geprüft.</p>
    <a href="https://www.gesetze-bayern.de/Content/Document/BayBO-6" target="_blank" rel="noreferrer">Art. 6 BayBO, Abs. 1–6</a>
  </section>
}