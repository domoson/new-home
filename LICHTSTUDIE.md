# Lichtstudie im Erdgeschoss

Die feste Referenzstudie direkt über `licht.html` öffnen. Die Veröffentlichung leitet zum archivierten Modell aus Commit `6304138` mit dessen unveränderten Lichtkarten weiter. Dieses historische Modell dient nur dem Vergleich; die aktuelle Sitznische und E3.1 verwenden dynamisches Echtzeitlicht. Die persönliche Konfiguration des Planers bleibt unberührt. WebGL 2 und ein Browser mit DecompressionStream sind erforderlich.

- Zum Umschauen ziehen. Die Tasten 1 bis 5 wählen die Standpunkte. Mit dem Mausrad oder zwei Fingern zoomen. Mit WASD in kleinen Schritten gehen. Die Kollision ist vereinfacht, die Treppe ist gesperrt.
- Tag, Abend und Nacht mischen zwei lineare Lichtbeiträge bei festem Sonnenstand. Der Lampenregler dimmt die ganze Gruppe. Die Belichtung wird in Blendenstufen korrigiert.
- Mit G die Lichtkarten vergleichen, mit H das Menü ausblenden. Der PNG-Export enthält nur die 3D-Ansicht.
- Der Browser leistet beim Drehen keine Pfadberechnung. Nach einer Änderung rendert er nur das neue Bild. Direktes Sonnenlicht verwendet eine statische Schattenkarte. Der Editor lädt die Lichtkarten nicht.

## Lichtkarten aktualisieren

Falls die historische Referenzstudie später gezielt neu erzeugt werden soll, die folgenden Befehle im zugehörigen Quellstand ausführen. Für die laufende App sind keine gebackenen Lichtkarten notwendig. Benötigt werden Node wie für die App, Playwright Chromium, Embree 4 mit Headern und ein C++17-Compiler mit OpenMP. Alternativ kann CHROMIUM auf eine installierte Chromium-Datei zeigen.

```sh
npm ci
npx playwright install chromium
node scripts/gi/export.mjs /tmp/eg.bin
g++ -std=c++17 -O3 -fopenmp scripts/gi/bake.cpp -lembree4 -o /tmp/bake
/tmp/bake /tmp/eg.bin /tmp/eg.raw 512
node scripts/gi/pack.mjs /tmp/eg.raw public/eg-gi.bin
npm run build
npm run preview
```

Der Export ruft dieselbe Three.js-Szene wie der Viewer auf. Beide legen UV-Flächen für ebene Teile und Stützpunkte für gekrümmte Details in derselben Reihenfolge an. Der Viewer prüft Abmessungen und eine Geometriekennung gegen die Datei. Die Prüfung erkennt keine reinen Farbänderungen. Die Lichtkarten müssen zusammen mit dem passenden Modell veröffentlicht werden.

Der Baker berechnet vier diffuse Transportstufen mit kosinusgewichteten Strahlen, Sichtbarkeit zum Himmel und Flächenquellen an den tatsächlichen Diffusoren. Das Endergebnis enthält Himmelslicht mit indirekter Sonne sowie direktes und indirektes Lampenlicht. Die direkte Sonne wird vor dem Speichern wieder abgezogen. Die sechs Farbkanäle sind logarithmisch quantisiert und verlustfrei komprimiert.

## Grenzen

Die Farbwerte für den Rückwurf texturierter Oberflächen und die Abstrahlprofile sind Näherungen. Die Außenumgebung im Bake besteht aus Himmel und Boden. Das sichtbare Grundstück gehört zur Echtzeitansicht. Die Glasscheiben lassen Licht ungehindert durch. Fensterreflexe werden über vereinfachte Rechtecke angenähert. Der Sonnenwinkel ist fest, die Lichtstimmungen sind keine Simulation bestimmter Uhrzeiten. Am Treppenauge dienen die Wände und die Decke des Obergeschosses als vereinfachter Abschluss. Keine photometrische Planung.
