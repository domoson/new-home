# Echtzeitlicht im Hausplaner Buckenhof

Der vollständige Hausplaner nutzt einen gemeinsamen Echtzeit-Renderweg, dieselben
Grundrisse, dieselbe Kamera und dieselben Kollisionskörper wie der Rundgang.
Es gibt keine separate Umschaltung mehr zwischen Vorschau, Schönrender und
Pathtracing. Die frühere Lichtstudie bleibt unter [licht.html](./licht.html?variante=sitznische2)
als festes EG-Referenzmodell verfügbar.

## Sonnenstand und Übergänge

Der Startwert **Studie** entspricht dem realen Sonnenstand am 4. März um 11:15 Uhr
in Buckenhof. Die Richtung liegt weniger als zwei Grad neben der festen Lichtstudie.
Der Linkparameter `licht=studie` aktiviert diesen Sonnenstand beim Öffnen auch
für gespeicherte Entwürfe. Der eigene Belichtungswert bleibt erhalten.
**Tag** führt vom Studienlicht zurück zum 21. Juni um 13:30 Uhr. Bei den vorher
wählbaren Jahreszeiten bleibt das eingestellte Datum erhalten. Die archivierte
Studie unter `licht.html` bleibt unabhängig vom variablen Planer.

Im Lichtatlas teilen sich die offene Treppe und der jeweilige Flur eine
Raumkennung. Zwei weitere Kanäle der Raumkarte enthalten nur innerhalb der
Deckenausschnitte die verbundenen Kennungen des Geschosses darüber und darunter.
Unter dem nördlichen Treppenlauf trennt die Höhe der Verkleidung den Technikraum
vom Treppenlicht. Dafür speichert die EG-Karte oben die Treppenkennung im
freien Kanal für das Untergeschoss und die Trennhöhe in Zentimetern im Alphakanal.
Die Interpolation berücksichtigt die Helligkeit jeder Richtungsprobe. Die
Tageslichtstütze im Treppenbereich geht weich in die berechnete Beleuchtung über.
Die Raumseite weißer Fensterprofile wird wie die zugehörige Laibung behandelt.

Die Kontaktkarte speichert neben der Verschattung die bevorzugte Richtung
der nahen Hindernisse. Das ändert die Wirkung des Kontakts, wenn das Licht
aus einer anderen Richtung kommt. Der Teppich im Wohnbereich bekommt eine
eigene Karte, weil er die Kontakte auf dem Dielenboden verdeckt.
Direkte Sonne, bewegliche Objekte und Sonnenschutz bleiben dynamisch.

## Himmelslicht und Oberflächen

- Unter **Licht & Sonnenschutz** wählt **Morgensonne** oder **Abendsonne**
  die Viertelstunde mit etwa fünf Grad Sonnenhöhe am gewählten Datum.
  Die URL-Parameter `licht=morgensonne` und `licht=abendsonne` nutzen dasselbe
  Datum wie der aktuelle Entwurf. Die Himmelsrichtung steht beim Datum.
- `src/daySky.ts` teilt einen normierten Sonnenvektor mit der Hauptlichtquelle
  und dem Lichttransport. Der Himmel liegt hinter der Geometrie. Die
  Sonnenscheibe hat etwa 0,53 Grad Durchmesser. Die Wolken sind eine feste
  prozedurale Schicht, die sich mit dem Sonnenlicht verfärbt. Sie simulieren
  kein Wetter und werfen keine wandernden Schatten.
- Auf der Außenseite von Fenstern erscheint eine winkelabhängige Spiegelung
  des Himmels. Die ausgewählte Terrassenscheibe nutzt weiterhin die lokale
  Spiegelkamera. Im linearen HDR-Bild entfällt die bisherige Verstärkung
  der Reflexion im Dunkeln.
- `src/gi/windowHighlights.ts` nutzt die Aperturen des aktuellen Modells,
  die Höhe der freien Öffnung und den Lamellenwinkel. In der Raumtextur
  stehen nach dem diffusen Mittelwert je Raum bis zu sechs Fensterbereiche
  und drei weitere Plätze für lineare Leuchten. Die Glanzlichter folgen Blick,
  rauer Oberfläche und Schalterstellung. Die Spiegelung ist analytisch angenähert.
  Sie kennt die Raumgrenzen, aber keine vollständige Sichtprüfung gegen Möbel.
- Die offene Treppe erhält auch bei vorhandenem Galeriefenster Licht aus dem
  Geschoss darunter. Die Transmission jedes Fensters wird vor diesem Austausch
  gewichtet. Ausgeblendete Etagen liefern keine zusätzlichen Fenstereinträge
  für die Lichtstütze der Treppe.
- `src/gi/roomDetail.ts` ergänzt im Rundgang kurze Kontaktschatten aus der
  Tiefe des Hauptbilds. Das hilft bei beweglichen Gegenständen und kleinen
  Details. Die Auswertung hat keine Bildhistorie. Sie läuft im linearen
  HDR-Puffer vor der einmaligen AgX-Ausgabe und braucht einen zusätzlichen
  Vollbilddurchlauf mit 10 Tiefenproben mobil oder 16 am Desktop sowie
  Nachbarwerten für die Flächennormale. Wo kein kompatibler RGBA16F-Puffer
  mit Kantenglättung verfügbar ist, bleibt der direkte Renderpfad aktiv.
  In der 3D-Übersicht entfällt dieser Zusatzdurchlauf.

## Bedienung

- In **3D** oder **Rundgang** sind Ansicht und Bedienung aktiv. Auf dem Handy
  laufen mit dem linken Stick, Blick ziehen, Fenster/Türen antippen, mit zwei
  Fingern zoomen. Auf Desktop WASD/Pfeiltasten, Mausblick und E zum Öffnen.
  Mit dem Mausrad am gewählten Flügel Zwischenstellungen einstellen.
  Leuchten direkt anklicken oder antippen, um sie einzeln an- und auszuschalten;
  Ziehen und Pinch-Zoom schalten keine Lampen.
- Im Szenemenü Studie, Tag, Abend, Nacht oder Uhrzeit auswählen. Unter Licht &
  Sonnenschutz Jahreszeit, gemeinsame Absenkung und Lamellenwinkel sowie
  automatische/manuelle Lampenschalter verwenden. Einzelne Leuchten werden
  direkt im Modell umgeschaltet. Über den Fenster-Auswahlschalter
  lassen sich einzelne Flügel und jeweils eine Haushälfte separat beschatten;
  „Alle“ setzt den gemeinsamen Wert zurück. Der betroffene Dachfensterflügel
  schließt bzw. bleibt bei abgesenktem Rollladen verriegelt, andere bleiben bedienbar.
- Die Möbel, Fassaden, Fenster, Decken, Grundstück und Personen sind wie zuvor
  Teil des Modells. Die Bildexportfunktion speichert dieselbe Ansicht, nicht
  einen zweiten Renderer oder ein KI-Bild. Der PNG-Export wartet im Hintergrund
  begrenzt auf die aktuell dargestellte Lichtrevision. Bei ausstehender oder
  ausgefallener Berechnung erhält die Datei den Zusatz `-Lichtvorschau`.
- Wenn Lichtdaten noch berechnet werden oder nicht verfügbar sind, bleibt
  ein kompatibler Echtzeit-Render sichtbar. Kamera und Eingaben bleiben
  aktiv. Der alte GPU-Pfadtracer wird nicht aus der App geladen.

## Technik

Das Verfahren ist eine Echtzeit-Näherung für die Gestaltung und keine
photometrische Tageslicht-, Blendungs-, Elektro- oder Energieberechnung.
Direkte Sonne und sichtbare Schatten werden im Renderer erzeugt. Diffuser
Lichttransport nutzt die tatsächlichen Fenster- und Leuchtenpositionen,
räumliche Lichtmesspunkte, geprüft sichtbare Verbindungen sowie aktuelle
Flügel- und Sonnenschutzstellungen. Aufwändige Lichtberechnung arbeitet
abseits der Kamera-Aktualisierung. Kompatible Lichtfelder behalten ihre letzte
sichtbare Revision während der Berechnung. Schließen von Öffnungen und Ausschalten
von Lampen unterdrücken betroffene veraltete Beiträge unmittelbar; der restliche
Raumverbund behält seine Lösung. Der jüngste Auftrag ersetzt vorgemerkte veraltete
Aufträge (maximal ein laufender Solve). Energie und Richtungsmomente werden linear
überblendet, die Lampen-Atlasdaten werden über stabile IDs gebunden. Die Diagnose
meldet akzeptierte, gewünschte und tatsächlich gezeichnete Revisionen getrennt.
Unvereinbare Geometrie verwirft die alten Daten.

Die physische, sichtbare Möblierung definiert den Lichtplan beider Haushälften.
Beim Ausblenden werden nicht nur die Meshes, sondern auch deren Belegung und
Verdeckung im Lichtmodell entfernt. Für Innenflächen wird die tatsächliche
Dreiecksnormalenebene zur Raumseiten-Zuordnung eingesetzt; eine schwach gestützte
Probe geht stetig in das passende Raum-Mittel über, statt auf helles unverschattetes
Ersatzlicht umzuschalten. Material-Normalen bleiben für die Schattierung wirksam.
Physische Leuchten empfangen Schatten und werden nicht durch die geschlossene Hülle
von der Sonne angeleuchtet. Verdeckte innere Dachkern-Kontaktflächen
werden nicht doppelt gezeichnet; die physische Hülle und Kollision bleiben erhalten.

Der optionale Kontaktatlas verwendet sichtbare, statische Dreiecke mit korrekten
Materialgruppen und Draw-Ranges. Am Essplatz umfasst ein begrenztes, höher
aufgelöstes Bodenfeld (rund 3 cm pro Texel) echte Tisch- und Stuhlfüße sowie die Bank. Es ersetzt dort
den groben Kontaktfaktor mit weichem Übergang. Tatsächlich getroffene Stützflächen
in unmittelbarer Nähe erhalten stärkeren Kontakt; entfernter Boden bleibt neutral.
Gemalte Bodenkontakte werden nicht
zusätzlich auf die physische Karte gelegt. Mobile Karte: Obergrenze 23.400
bearbeitete Texel und 55.000 Verdecker-Dreiecke. Fernere Flächen bleiben gröber.
Das korrigierte Raster liefert weiterhin die dynamische, indirekte Beleuchtung.
Am Essplatz wird der unmittelbare diffuse Quellbeitrag am tatsächlichen Boden
mit feineren, sichtbarkeitsgeprüften Strahlen neu ausgewertet. Das begrenzte
Oberflächenfeld ersetzt ausschließlich den entsprechenden groben Direktanteil
und bewahrt den transportierten Rest. Seine Kontaktkarte verschattet den bereits
geprüften Anteil nicht ein zweites Mal. Mobile/desktop Obergrenze: 512/1024
Flächensamples; eine kleine zusätzliche Textur, keine zweite Renderansicht.
Der feste Techdemo-Atlas ist wesentlich dichter und enthält offline
vorausberechneten mehrstufigen indirekten Transport; dieses erste lokale
Feinlicht ist kein vollflächig identischer Ersatz. Details und Messwerte:
[GI_SURFACE_DIRECT_REFINEMENT.md](./GI_SURFACE_DIRECT_REFINEMENT.md).

Längliche Leuchten werden an ihrer tatsächlichen Lichtaustrittsfläche verteilt
abgetastet (drei bzw. fünf Stichproben), mit unverändertem Gesamtlichtstrom und
stabiler ID je Leuchte. Die Beiträge werden linear zusammengefasst, bevor die
Direktenergie kodiert wird. Die verteilten Leuchten werden nicht noch durch einen
doppelten zentralen GPU-Spot nachgebildet. Die Echtzeit-Belichtung ist für beide
Ansichtsarten einheitlich. Eine anhand derselben Tageslichtansicht abgestimmte
Abschwächung des indirekten Himmelbeitrags gilt auch bei kompatiblem Ersatzlicht,
nicht für direkte Sonne, Außenlicht oder die Leuchten.

Die Mauerlaibungen normaler Fenster sind am tatsächlichen Wanddurchbruch in eine
raumseitige weiße Putzfläche und die äußere Fassadenfläche getrennt. Damit nutzt
die Innenfläche auch bei Nacht die richtige benachbarte Innenbeleuchtung; die
Außenseite bleibt unverändert. Die Fenster- und Wandabmessungen bleiben gleich.

Im Rundgang erhalten nahe, große Terrassenscheiben eine echte planare
Spiegelaufnahme mit blickwinkelabhängiger Fresnel-Gewichtung. Genau eine sichtbare
koplanare Gruppe erhält die Zusatzaufnahme (mobil höchstens 320 × 240, Desktop
512 × 384); andere Scheiben verwenden die transparente Grunddarstellung mit Himmelsreflexion.
Kamerabewegung kann mobil für bis zu 90 ms dieselbe projektive Aufnahme nutzen,
Änderungen an Licht, Scheibenebene und Schatten aktualisieren sofort. Auf einem
dunklen Hintergrund wird die Alpha-Komposition im LDR-Ziel angenähert an lineares
Licht. Das ist keine optische Simulation von Dreifachglas. Die echten Spiegel haben
weiterhin ihre bisherige native Zielauflösung. Bei fehlender Unterstützung bleibt
das einfache Glas sichtbar; keine zusätzliche Renderansicht wird benötigt.

Die alte kombinierte Lichtkarte `eg-gi.bin` wird nicht auf frei geänderte
Grundrisse übertragen. Sie ist nur für die damalige statische Vergleichsstudie
mit geschlossenem Modell, einer Sonnenrichtung und gemeinsamem Lampenbeitrag
gültig. Vollständiges physikalisches Pathtracing und exakte Mehrfachreflexion
werden nicht versprochen.

```sh
npm ci
npm run dev -- --host 127.0.0.1
npm run build
npm run test
npm run test:e2e
```

Die WebGL-Software-Tests sind Funktions- und Sicherheitsprüfungen, keine
aussagekräftige Messung der Bilder/s auf einem realen Smartphone. Für echte
Leistungswerte auf Android/Desktop den Renderer mit Hardwarebeschleunigung
prüfen. Die App begrenzt die interne Pixelzahl und rendert statische Ansichten
nur dann erneut, wenn relevante Änderungen eintreten.

## Reproduzierbare Bildprüfung

Die opt-in-Referenztests in [tests/rendering-reference.md](./tests/rendering-reference.md)
verwenden echte Kameras der laufenden App und warten bei Referenzbildern auf die
aktuell dargestellte Lichtrevision und den Kontaktatlas. Gleiche Planvariante,
Kamera, Zeit, Sonnenschutz und Pixelgröße sind für den Vergleich Voraussetzung.
Die Tests protokollieren Pixelunterschiede sowie Worker- und Atlasdiagnosen.
Die Software-WebGL-Umgebung erlaubt keine belastbare FPS-Aussage für Android.
