# An der Röth 10: Bestand und Planung

Im Projektordner mit `npm run dev` starten. **3D → Bestand vergleichen**
(bei eingeblendetem Dach, außerhalb von Fotomodus und Fenstereditor). Der
Vergleich beginnt in der Gartenansicht. Die drei Zustände lassen sich dann
ohne Kamerawechsel umschalten; per Ziehen und Zoom ist die Ansicht frei.
„Von oben“ richtet die Kamera mit dem Norden der App nach oben aus.

- **Altbestand** zeigt den Bestand als vollständiges Außenmodell, auch wenn
  im Szenario schon Gehölze ausgeblendet wurden. Kein Innenausbau simuliert.
- **Neubau** zeigt den vorhandenen Entwurf mit seinen Einstellungen. Über
  „Bestandsgrün im Neubau zeigen“ die nicht ausgeblendeten Gruppen zusätzlich
  einblenden. So lassen sich Sicht und Schatten näherungsweise vergleichen.
- **Baufeld** zeigt die alten Gebäude gestrichelt und die geplanten Grundflächen
  in Blau. Die niedrigen, farbigen Kronen sind bewusst abgeflacht, damit
  hohe Baumspitzen perspektivisch nicht auf andere Grundstücksteile rutschen.
  Die Beschriftungen beziehen sich auf die geschätzte reale Höhe. Gelber
  Rand = frei einstellbarer Prüfpuffer von 0 bis 4 m um die Planflächen.
  Rot = die projizierte Krone berührt eine Planfläche. Orange = nur im
  Puffer. Grün = außerhalb beider Flächen. Auch die Grün-Kategorie ist
  **keine Freigabe zum Erhalt**. Der Zähler umfasst die gesamte Inventarliste.
- Auf ein Gehölz tippen oder „Liste“ öffnen. Höhe, Schätzspanne, Lagehinweise
  und betroffene bzw. nächste Planfläche prüfen. Ausblenden dient nur der
  Simulation. Mit ×, Ansichtswechsel aus 3D oder Reset endet das Szenario.
  Gespeicherte Hausentwürfe, Grundrisse und der Rundgang bleiben unverändert.

## Amtliches Luftbild im Baufeld

Unter **Baufeld → Luftbild einblenden** springt die Kamera einmalig in
die Draufsicht. Das DOP20 vom **13.06.2025** erscheint maßstäblich in
derselben Grundstücksfigur, unter den Plan- und Kronenlinien. Die
Luftbildstärke ist regelbar. „Plan und Kronen zeigen“ ausblenden, um das
Luftbild für sich anzusehen; die Vergleichseinstellungen bleiben beim
Wechsel zwischen Altbestand, Neubau und Baufeld erhalten. Die für die
Analyse abgeflachten 3D-Kronen verdecken das Foto nicht.

Bildquelle: [DOP20 RGB der Bayerischen Vermessungsverwaltung](https://geodaten.bayern.de/opengeodata/OpenDataDetail.html?pn=dop20rgb),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bearbeitung:
Ausschnitt (UTM32 648352 / 5495084 bis 648403 / 5495135), JPEG-Kompression,
maßstabstreue UTM-Registrierung in den Katasterrahmen der App. Lokal
mitgeliefert und erst beim Einschalten geladen; keine Maps-API und kein
Netzabruf bei einem bereits lokal bereitgestellten App-Build. Im Luftbild
sichtbare Dachkanten oder Kronenspitzen sind keine Wand- oder
Stammpositionen. Die Darstellung ersetzt keinen Vermessungsplan.

## Was wird geprüft?

Die lokalen x/z-Koordinaten folgen der App, nicht einem amtlichen Lageplan.
Ein Bereich repräsentiert eine angenäherte Kronenellipse, einen Gehölzsaum
oder eine Gruppe, **nicht** genau einen Baum, einen Stamm oder einen
Eigentumsnachweis. Die Schnittprüfung transformiert Planpolygone in den
Einheitskreis der Krone. Nur beim positiven Abstand wird der Rand durch
64 Segmente angenähert. Die Unsicherheit der Ausgangsdaten ist wesentlich
größer als der Rechenfehler. Höhen und Mindest-/Höchstwerte sind plausible
Schätzungen, keine statistischen Konfidenzintervalle.

Geprüft werden die Grundflächen beider eingeblendeten Häuser sowie die im
Modell vorgesehenen Terrassen, Wärmepumpen, Wege, Stellplätze, Carports und
Tonnenbereiche. Beim Westhaus als Hülle ist die Westzufahrt ein optionales
Szenario, kein bestätigter Nachbarplan. Die Prüfung umfasst keine Dachüberstände,
Fundamentabtreppungen, reale Baugruben, Verbau, Böschungen, Leitungen, Schwenk-
oder Fahrwege, Lager-/Kranstellflächen, Höhenfreiräume oder Wurzelbereiche.
Der Prüfpuffer von zunächst 1,50 m ist **keine Norm oder Schutzabstandsvorgabe**.
Vor Rodung: Stammstandorte, Eigentum und Artenschutz vor Ort klären sowie
Baustelleneinrichtung und Schutzbereiche mit Fachleuten abgleichen.

## Quellen und Bearbeitung

Bayerische Vermessungsverwaltung – www.geodaten.bayern.de (Daten verändert),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
[OpenData](https://geodaten.bayern.de/opengeodata/):
[LoD2](https://geodaten.bayern.de/opengeodata/OpenDataDetail.html?pn=lod2)
mit den Objekten DEBY_LOD2_3282392 und DEBY_LOD2_3283097 (18.08.2026);
Orthofoto DOP20 und Oberflächenmodell DOM20 vom 13.06.2025, Geländemodell
DGM1 vom 20.12.2021 und ergänzende Laserpunkte vom 22.12.2021. Die
ursprünglich über vier Eckpunkte eingepassten Bestandsdaten werden in den
metrischen Katasterrahmen rückprojiziert; kein unabhängiges Aufmaß des Bestands. Höhen des Altbaus relativ zu 288,90 m NHN auf das flache
App-Gelände gesetzt. Gebäudehüllen vereinfacht trianguliert; Farben,
Fassadendetails, Fenster, Dachaufsätze, Tordetails, Zaun und Beläge sind
Annäherungen nach Fotos. Keine privaten Referenzfotos, Google-Kartenbilder
oder Zugangsdaten enthalten. Kein Live-Abgleich zur Laufzeit.

Kronenbereiche aus Luftbild, Oberflächenhöhe minus Gelände, Kontrollpunkten
und Fotos interpretiert; keine Baumartenbestimmung. Bei schmalen Spitzen,
Überhang und neben Dächern ist die Unsicherheit besonders groß. Das Luftbild
zeigt den Befliegungstag, nicht zwingend den heutigen Zustand. Die
Modellkoordinaten, Schätzspannen und Einzelhinweise stehen zentral in
`src/existingSiteData.ts`.
