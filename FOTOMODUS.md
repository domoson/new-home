# Echtzeitlicht im Hausplaner Buckenhof

Der vollständige Hausplaner nutzt einen gemeinsamen Echtzeit-Renderweg, dieselben
Grundrisse, dieselbe Kamera und dieselben Kollisionskörper wie der Rundgang.
Es gibt keine separate Umschaltung mehr zwischen Vorschau, Schönrender und
Pathtracing. Die frühere Lichtstudie bleibt unter [licht.html](./licht.html?variante=sitznische2)
als festes EG-Referenzmodell verfügbar.

## Bedienung

- In **3D** oder **Rundgang** sind Ansicht und Bedienung aktiv. Auf dem Handy
  laufen mit dem linken Stick, Blick ziehen, Fenster/Türen antippen, mit zwei
  Fingern zoomen. Auf Desktop WASD/Pfeiltasten, Mausblick und E zum Öffnen.
  Mit dem Mausrad am gewählten Flügel Zwischenstellungen einstellen.
  Leuchten direkt anklicken oder antippen, um sie einzeln an- und auszuschalten;
  Ziehen und Pinch-Zoom schalten keine Lampen. Die Raum- und Geschossschalter
  setzen die jeweilige Einzelwahl zurück.
- Im Szenemenü Tag, Abend, Nacht oder Uhrzeit auswählen. Unter Licht &
  Sonnenschutz Jahreszeit, gemeinsame Absenkung und Lamellenwinkel sowie
  automatische/manuelle Lampenschalter verwenden. Über den Fenster-Auswahlschalter
  lassen sich einzelne Flügel und jeweils eine Haushälfte separat beschatten;
  „Alle“ setzt den gemeinsamen Wert zurück. Der betroffene Dachfensterflügel
  schließt bzw. bleibt bei abgesenktem Rollladen verriegelt, andere bleiben bedienbar.
- Die Möbel, Fassaden, Fenster, Decken, Grundstück und Personen sind wie zuvor
  Teil des Modells. Die Bildexportfunktion speichert dieselbe Ansicht, nicht
  einen zweiten Renderer oder ein KI-Bild.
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
abseits der Kamera-Aktualisierung; alte Daten werden bei unpassenden
Geometrie- und Beleuchtungsständen verworfen.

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
