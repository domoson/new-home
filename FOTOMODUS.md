# Lichtstudio für E3

Lokaler OIDN-Folgepatch für domoson/new-home. Er setzt den ersten Fotomodus-Patch auf 7f78746 voraus. Nach dem Anwenden im Projektordner mit Node.js 22.12+ oder aktueller LTS:

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Die im Terminal angezeigte Adresse im Browser mit WebGL 2 und Hardwarebeschleunigung öffnen. Für OIDN braucht der Browser zusätzlich WebGPU (z. B. aktuelles Chrome mit Hardwarebeschleunigung, localhost oder HTTPS). Modellgewichte liegen im Projekt; es wird kein Bild an einen Dienst gesendet. Keine Blender-Installation, HDRI-Downloads oder API-Schlüssel nötig.

1. **EG → Rundgang** für die Räume oder **3D → Südost** mit aktiviertem Dach für die Außenansicht. Möbel eingeschaltet lassen.
2. **Szene → Fotomodus · Pathtracing** anhaken. **Nacht · 23:00** wählen und Szene zuklappen. Im EG vom Sofa Richtung Esstisch und Küche blicken. **Tag · 13:30** zeigt denselben Blick mit Sonnenlicht. Die Uhrzeit ändert auch die normale Szene.
3. Während der Bewegung bleibt die schnelle Vorschau mit Leuchtenkörpern und höchstens vier nahen Ersatzlichtern aktiv. Im Stand baut ein Worker die räumliche Suchstruktur auf. Danach berechnet die GPU Lichtwege, Reflexionen, Glas und Schatten. Das erste Kompilieren kann dauern. Die ersten Durchgänge sind körnig. Erst „Fertig · OIDN“ zeigt das mit Open Image Denoise entrauschte Bild.
4. **Rauschen reduzieren** berechnet Open Image Denoise einmal nach 48 Samples, im Feinmodus nach 128. Der Strahlentracer bleibt WebGL; nur die HDR-Entrauschung läuft per WebGPU. Ohne WebGPU kommt der Basisfilter zum Einsatz (Standard: 128 Samples, Fein: 256). Die Auflösung ist auf ca. 0,55 bzw. 1,2 Megapixel begrenzt und hängt von der Canvasgröße ab. Der Fotomodus nutzt AgX für sanftere helle Bildbereiche. PNG exportiert den jeweils verfügbaren Stand in Canvasgröße. Für den OIDN-Export auf den entsprechenden Fertig-Status warten.
5. Klick auf den Fotozähler beendet den Modus. Bei Wechsel von Raum, Etage oder Ansicht und anderen Neuaufbauten der 3D-Ansicht ggf. erneut einschalten. Während der Bearbeitung von Fassaden und Fenstern gilt die Vorschau.

## Modell und Grenzen

- Der Leuchtenvorschlag umfasst 43 Positionen in Haus Ost. Auto dimmt sie nach Sonnenhöhe, Nebenräume bleiben teilweise aus. Für diese Räume **Alle an** wählen. Im Haus werden direkte Lichtquellen auf das aktuelle Geschoss und die Treppe konzentriert. In der Außenansicht mit Dach sind alle Stockwerke dabei. Einzelgeschosse ohne Dach sind offene Schnittmodelle: Für realistische Tageslichtwege den Rundgang verwenden.
- Eigene Sonnenrichtung und Jahreszeit wie im Editor, prozeduraler Himmel, fünf Streustufen. Keine pauschale Aufhellung im berechneten Bild. Die Modi Global/Tageslicht gelten für die schnelle Vorschau. Die Werte sind gestalterisch abgestimmt, keine Lux- oder Elektroplanung.
- Die Materialien stammen aus dem Modell. Raster-spezifische Shader werden nicht ausgeführt; Spiegel und Scheiben erhalten eigene physikalische Materialien. Vereinfachte Leuchtkörper, keine exakten Abstrahlprofile. Personen stehen während der Berechnung still. Das ist browserbasiertes Pathtracing, kein pixelgleicher Cycles-Render. OIDN nutzt hier nur das HDR-Farbbild, keine Zusatzbilder für Albedo oder Normalen. Details, die der Tracer nicht sauber berechnet hat, lassen sich dadurch nicht zuverlässig rekonstruieren. Geschwindigkeit und Rauschen hängen von Grafikkarte, Szene und Samplezahl ab.
- Die Einstellungen des Fotomodus sind temporär. Falls der Browser die notwendigen Gleitkomma-Texturen nicht unterstützt, bleibt die normale 3D-Vorschau verfügbar.

Prüfen: `npm run test -- src/photoScene.test.ts src/photoDenoise.test.ts` und `npm run build`.

## Mobil: echter Pathtracing-Sparmodus
- Empfohlen bleibt Schönrender. Pathtracing wird auf Touch-Geräten bewusst als kurze Standbildberechnung eingesetzt: 36.000 Pixel / maximal 360 Pixel Kantenlänge, Fein 72.000 / 540. Die Darstellung ist weich hochskaliert. Das Desktop-Budget bleibt unverändert.
- Mobile Texturarrays sind auf 128 × 128 je Ebene begrenzt; 3 statt 5 Licht-Bounces (Fein 4), maximal 8 bzw. 12 Samples. Nach 20 bzw. 30 Sekunden aktiver Berechnung wird das zuletzt fertig dargestellte Bild behalten. Kein WebGPU/OIDN-Download oder GPU-Readback auf dem Handy, nur ein kleiner optionaler Basisfilter.
- Bei Bewegung, Pinch oder Tastendruck nur Raster-Vorschau; erst nach 700 ms Ruhe geht die Berechnung weiter. Jeweils nur ein kleines Tile in der GPU-Warteschlange, mit nichtblockierendem Fence und Abkühlpause. Fertig bedeutet keine weiteren Tracing-Aufträge. Überlastete Grafikkontexte, zu langsame Tiles und übergroße Szenen führen zum Schönrender-Fallback.
