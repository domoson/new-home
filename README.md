# Doppelhausentwurf

Lokaler, interaktiver Vorentwurf einer oestlichen Doppelhaushaelfte.
Vier masshaltige 2D-Plaene, moebliertes 3D-Modell und kollisionsgestuetzter Rundgang.
Keine Cloud, keine Konten, keine externen Bild- oder Schriftanfragen zur Laufzeit.

## Start

Node.js 22.12+ oder eine aktuelle LTS-Version und npm sind erforderlich.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Die im Terminal angezeigte URL oeffnen. Vite nimmt bei belegtem Port den naechsten
freien Port. `npm run build` erstellt `dist/`, das auf einem statischen HTTP-Host
betrieben werden kann. `npm run preview` dient der lokalen Build-Vorschau.
Nicht ueber `file://` oeffnen. WebGL2 ist fuer 3D erforderlich, 2D funktioniert ohne.

Die westliche Doppelhaushaelfte ist im Grundriss und Lageplan als heller Umriss
und in 3D als weisse Huelle mit Satteldach dargestellt. Sie misst 6,70 m
(West-Ost) x 11,50 m (Nord-Sued) und schliesst an die Kommunwand an. Ihr Versatz
nach Sueden, aktuell 1,18 m, ergibt sich aus der Nord-Abstandsflaeche zur
schraegen Nordgrenze (siehe Abstandsflaechen unten). Geschosse, 35-Grad-Dach und
Dachaufbau sind wie bei der Osthaelfte angenommen; das tiefere Haus hat dadurch
einen rund 32 cm hoeheren First. Ohne Dach zeigt die 3D-Geschossansicht
nur ihre Grundflaeche, damit der Blick in die Osthaelfte frei bleibt. Unter
**Szene > Nachbar-DHH West** kann man die Huelle ausblenden oder zum Vergleich
**E3 gespiegelt** wechseln: der gespiegelte Ostentwurf mit seinen eigenen Massen
(7,20 x 10,59 m), um denselben Versatz nach Sueden verschoben.

## EG-Suedfront in E3.1

Die Terrassenfront misst im Rohbau 4,12 x 2,22 m, von x=2,58 bis x=6,70 m
ab der westlichen Aussenkante. Die Feldteilung ist aus dem Plan abgenommen:
ca. 1,09 / 1,10 / 1,93 m. West und Ost sind Festfelder, der mittlere Fluegel
oeffnet nach innen, Band West. Die Elemente stossen ohne Mauerpfeiler
aneinander; Grundriss, 3D und Rundgang verwenden dieselben Oeffnungen.
Gespeicherte Einzel-Edits bleiben erhalten. Bei einer Kollision mit dem
neuen Nachbarfeld bleibt in diesem gespeicherten Entwurf das alte Nachbarfeld.

## Wohnbereich im Entwurf E3

Die E3-Kueche greift die Aufteilung von `wolfhaus-angebot-v2` auf. An der
Dielenwand reicht die 2,60 m hohe Zeile ueber die ganze Wandbreite (3,197 m).
Die beiden Vorratsschraenke nehmen die Mehrbreite auf, Backofen und
Einbaukuehlschrank behalten ihre 60-cm-Module. Rechts schliesst die offene
Geraetenische an. Die Spuele liegt am Drehfluegel
des Ostfensters. Die Kochhalbinsel misst 2,40 m von West nach Ost und 1,00 m
von Nord nach Sued. Auf der Wohnseite teilen sich zwei Hocker eine 1,20 m
breite Sitznische; westlich der Platte bleibt gut ein Meter zur Treppe frei.
Grundriss, 3D und Rundgang verwenden dieselben Moebelmasse.

Das L-Sofa hat einzelne Stoffpolster und einen offenen Anschluss am Westschenkel.
Ess- und Couchtisch haben gerundete Plattenkanten und ausgestellte Holzbeine;
die Essstuehle gebogene Holzlehnen und Sitzpolster. Die 3D-Modelle entstehen
lokal, ohne zusaetzliche Downloads.

Der Esstisch misst 180 x 90 cm und steht laengs Nord/Sued mit je drei Stuehlen an
den Laengsseiten. Der Terrassentisch misst 160 x 80 cm und hat vier Stuehle.

## Garderobe im Entwurf E3

Direkt neben der Haustuer haengt auf der Garderobenseite ein 62 x 184 cm
grosser, oval abgerundeter Spiegel. Die ersten 90 cm der Dielenwand bleiben
unmoebliert. Danach folgt eine 84 cm breite, 46 cm tiefe Sitzbank mit zwei
Schuhauszuegen und 12 cm Bodenfreiheit. An der Rueckwand sitzen fuenf Haken
an Eichenlamellen. Der flache Haengeschrank ueber der Bank und beide 60 cm
tiefen Jackenschraenke (95 + 50 cm) reichen bis zur Decke bei 2,60 m.
Neben dem Gaeste-WC steht die 80 cm breite und 28 cm tiefe Kommode.

Die neun Innentueren in EG, OG und DG haben wie bei `wolfhaus-angebot-v2`
eine Rohbauhoehe von 211 cm. Mit 3 cm oberer Zarge ist das modellierte
Tuerblatt 208 cm hoch. Die unterschiedlichen E3-Breiten bleiben erhalten.

## Bad und Kinderzimmer im Entwurf E3

Waschtische und Badewanne sind in 3D als offene Keramikschalen mit Ablauf
modelliert; die wandhaengenden WCs haben einen separaten Sitzring und zwei
Spueltasten. Die begehbare Dusche hat eine wandnahe Ablaufrinne, eine
Regenbrause und eine Handbrause. Ihr Einstieg bleibt frei.

Dielenspiegel sowie die Spiegel ueber den Waschtischen von Gaeste-WC und Bad
spiegeln im 3D-Modell tatsaechlich. Jeder Spiegel wird in Bildschirmaufloesung
mit 4-fachem Multisampling berechnet, maximal 2048 px. Spiegel in Spiegeln
werden nicht berechnet. Ein Spiegel ist nur aktiv, wenn er hoechstens 12 m
entfernt ist und keine Wand, Decke oder geschlossene Tuer die Sicht verdeckt.

Die vier bodentiefen Fenster in OG und DG (O03 Buero Ost, O04 Schlafen Sued,
D01/D02 Kinder Ost) haben kein festes Unterlicht mehr, sondern je einen
durchgehenden Drehfluegel ueber die volle Hoehe. Absturzsicherung ist ein
Franzoesischer Balkon aus Glas ohne Handlauf (VSG, im Modell 17 mm) aussen in der
Laibung, 8,5 cm vor der Fensterachse, zwischen zwei schmalen U-Profilen an den
Laibungsseiten; Glasoberkante 1,00 m ueber FFB, Unterkante 5 cm ueber FFB. Im
Rundgang ist das Glas auch bei offenem Fluegel ein Hindernis. Moebel stehen
ausserhalb des 90-Grad-Schwenkbereichs: Schreibtisch im Buero suedlich neben O03,
D01 jetzt mit Band Nord, Schreibtisch Kind 1 60 cm tief an der Suedwand.
Statik, Glasaufbau und Befestigung muss der Hersteller nachweisen.

Sonnenschutz im Entwurf E3: Alle Fenster der Nord-, Ost- und Suedwand haben
einen Rollladen, ausgenommen das Festfeld neben der Haustuer. Davon abweichend
haben das Suedfenster Wohnen (E06w) und das Terrassenelement (E06) Raffstores
mit kippbaren Lamellen. Die beiden Dachfenster haben je einen Aussenrollladen.
Die Kaesten sitzen als einfache, verputzte 24-cm-Aussparung ueber dem
Fenstersturz in der Aussenwand. Gesteuert wird alles ueber **Szene >
Sonnenschutz**: Der erste Regler senkt den Behang ab, der zweite stellt den
Lamellenwinkel der Raffstores ein. Sobald der Behang abgesenkt ist, schliessen
die Dachfenster und lassen sich erst wieder oeffnen, wenn er ganz oben ist.

Die Osthaelfte ist im DG bis zur Dachunterseite offen, ohne horizontale
Spitzbodendecke. Die Trennwaende der Kinderzimmer folgen den Dachschraegen;
die Treppenbruestungen behalten ihre Hoehe. Die Schnitte und das Hoehenmass
zeigen die lichte Hoehe unter dem Dach (am First im Modell ca. 3,75 m).

Im DG steht je ein zweitueriger Kleiderschrank auf Holzfuessen an der
Westwand: 80 x 55 x 152 cm in Kind 1, 100 x 55 x 160 cm in Kind 2
(Breite x Tiefe x Hoehe). Beide oeffnen zur Zimmermitte. Ueber einem
90 cm tiefen Streifen vor beiden Fronten bleiben mindestens 2 m lichte
Hoehe unter der Dachschraege. Die frueheren Schrankreihen entfallen.

## Innenraum: Eiche, Textilien und sichtbare Balken
In der Osthaelfte sind die matt geoelten Eichen-Landhausdielen 19,5 cm breit.
Ihre Maserung, die versetzten Fugen und die Oberflaechenrauheit laufen in
echten Metern ueber alle Teilstuecke des Bodens. Diele, WC, Bad und die
Technikraeume bekommen mattes Feinsteinzeug in Kalksteinoptik mit unauffaelligen,
buendigen Uebergaengen. Im Rundgang und im Fotomodus sind Moebel, Textilien
und Pflanzen im neuen Innenraumstil dargestellt.

Unter **Rundgang > Szene > Innendecken · Haus Ost** kann man zwischen
**Glatt verputzt** und **Sichtholzbalken** fuer EG und OG umschalten. Die
Auswahl wird in gespeicherten Entwuerfen mitgespeichert und gilt auch im
Gebaeudeschnitt. In der Holzvariante entfaellt die ca. 4 cm starke Verkleidung.
Die bestehenden Balken (ca. 25 cm hoch) liegen damit **oberhalb** der bisherigen
Putzdecke. Die Fertigfussboeden darueber, Treppenoeffnung und das offene DG
bleiben unveraendert. Der Aufbau ist eine Visualisierung, keine Werkplanung.

## Massstabsfiguren

Im 3D-Szenenmenue lassen sich unter Massstabsfiguren Personen und Bewegung
separat schalten. Vier bekleidete, schematische Figuren pro Geschoss zeigen
175, 165, 120 und 95 cm Koerperhoehe. Es sind wiederholte Groessenreferenzen,
keine Simulation von 16 Bewohnern. Im EG sitzt eine Figur auf dem Sofa;
OG und DG enthalten Figuren im Bett beziehungsweise am Schreibtisch.
Im EG und KG gibt es eine kurze Gehbewegung mit Arm- und Beinschwingen.
Ohne Moebel werden sitzende und liegende Figuren durch stehende ersetzt.

Personen sind anfangs ausgeblendet; beide Einstellungen bleiben beim Ansichts-
und Geschosswechsel erhalten und werden mit einem Szenenentwurf gespeichert. Reduzierte Bewegung des
Systems unterbindet die Animation. Figuren nur in 3D, nur in der Osthaelfte,
ohne Rundgang-Kollisionskoerper oder automatische Wegfindung. Die Hoehen
sind masshaltig, Koerperproportionen und Posen nur angenaehert; kein
Ergonomie-, Bewegungsflaechen- oder Barrierefreiheitsnachweis.

## Traufstreifen

Die Aussenanlagen enthalten einen schlichten, 35 cm breiten, warmgrauen Kiesstreifen
entlang der freien Fassaden beider Haushaelften, einschliesslich der Hausversaetze.
Soweit vorhanden, ragen die unveraenderten Lichtschacht-Aussenkanten 15 cm ueber den Kies hinaus.
Lichtschacht-Oeffnungen,
Eingangspodeste und die gemeinsame Hauswand bleiben frei. Plan und 3D verwenden
dieselbe Geometrie; in 3D gehoert der Streifen zur Garten-Sichtbarkeit.
Die 3D-Oberflaeche (-0,29 m gegenueber EG-FFB) zeigt naturgrauen 16–32 mm Splitt mit Normal- und Rauheitsstruktur.
Material und Hoehe sind Entwurfsannahmen. Kiesaufbau, Entwaesserung, Einfassung
und Sockelabdichtung sind nicht als Ausfuehrungsdetail geplant.

## Gespeicherte Szenenentwuerfe

Ganz oben in 3D > Szene ersetzt "Meine Entwuerfe" die bisherige Aussenstil-Auswahl.
Namen eingeben und "Als neuen Entwurf speichern" waehlen: Jeder Speichervorgang
legt einen unabhaengigen Stand an, ohne fruehere Staende zu ueberschreiben.
Die Auswahl laedt fruehere Entwuerfe. Der Stift benennt den gewaehlten Stand mit
dem eingegebenen Namen um; der Papierkorb loescht ihn nach Bestaetigung.

Gespeichert werden saemtliche Szeneneinstellungen: Putz, Dach, Dachunterbau,
Haustuer, Fenster innen/aussen, Holzprofil/-ton/-oberflaeche, Fensteranschluss,
freie Holzflaechen und Putzausschnitte sowie Vordach und Fenstergeometrie fuer beide Haushaelften;
ausserdem Innentueren, Lichtkreise/-modus, Uhrzeit/Jahreszeit, Sonnenschutz,
Personen/Bewegung, Nachbarschaft, Garten und Gelaendetransparenz.
Kamera, Geschoss, 2D/3D-Modus, Dach-/Moebelanzeige und offene Menues gehoeren
nicht zum Szenenentwurf. Gebaeudekubatur und Raumaufteilung bleiben unveraendert.

Beim Start wird der zuletzt ausdruecklich gespeicherte Stand geladen, in der
Auswahl mit "Start" markiert. Blosses Durchsehen oder Aendern speichert nichts.
Beim Wechsel zu einem anderen Stand werden ungespeicherte Aenderungen erst nach
Bestaetigung verworfen. Umbenennen aendert nur den Namen, nicht die Szene oder
den Startstand. Wird der Startstand geloescht, folgt der letzte verbleibende
Listeneintrag; ohne gespeicherte Entwuerfe gelten die Grundeinstellungen.

Die Browserdaten liegen in localStorage unter `grundriss.scene-designs.v1` und
sind an Browserprofil und Webadresse gebunden. Browserdaten-Loeschen entfernt
auch diese Entwuerfe. Der Download exportiert die gesamte Sammlung samt
aktuellem, gegebenenfalls ungespeichertem Stand als versionierte JSON-Datei;
er aendert den Startstand im Browser nicht. Der Upload validiert die Datei und
fuegt ihre Staende hinzu, ohne vorhandene Eintraege zu ersetzen. Bei leerer
Sammlung wird der Startstand der importierten Sicherung uebernommen. Die
aktuelle Ansicht bleibt beim Import unveraendert. Maximal 200 Staende,
300 Flaechen je Haus und 5 MB je Datei. Fehlerhafte Dateien werden abgelehnt;
bei gesperrtem oder vollem Browserspeicher bleibt JSON-Export verfuegbar.

Farben sind visuelle Naeherungen, keine verbindlichen RAL- oder Materialangaben.
Dachgeometrie, Ziegelraster und silberne Entwaesserung bleiben unveraendert.

## Fenster im 3D bearbeiten

In 3D den Schalter **Fenster** einschalten und ein Fenster anklicken oder im
Panel auswaehlen. Breite, Hoehe, Bruestung und Abstand ab dem lokalen Wandbeginn
werden in Zentimetern eingegeben; Enter oder Verlassen des Feldes uebernimmt sie.
Die vier Randgriffe aendern die Groesse, der Mittelpunkt verschiebt das Fenster
auf seiner Wand. Eine Vorschau folgt dem Ziehen; erst beim Loslassen wird die
Geometrie uebernommen. Abbrechen einer Zeigergeste verwirft die Vorschau.

Ein oder zwei Felder, Teilungsverhaeltnis, Festverglasung oder Drehfluegel mit
linkem/rechtem Band, ein festes Unterlicht sowie ein Franzoesischer Balkon aus
Glas mit Oberkante ueber FFB (mindestens 30 cm ueber Bruestung, hoechstens
Fensteroberkante) sind variierbar. Vorschau und
Links-/Rechtsangaben beziehen sich auf die Innenansicht. Fluegel koennen im Panel
probeweise geoeffnet werden; eine Kippstellung wird nicht simuliert.
Zuruecksetzen stellt dieses Fenster auf den aktuellen Grundentwurf zurueck.

Bearbeitbar sind die normalen Fassadenfenster in EG, OG und DG, getrennt fuer
Ost und West. Dachfenster, KG-Lichtschachtfenster, Haustuer-Seitenteil und die
gekoppelte Hebeschiebetuer bleiben unveraendert. Ein Wechsel auf eine andere
Wand oder das Hinzufuegen/Loeschen von Oeffnungen ist nicht enthalten.
Wandoeffnungen, Holzlaibungen, Sonnenschutz, Kollisionen und Tageslicht sowie
Grundriss und Schnitt des Osthauses folgen den Varianten. Kamera und unveraenderte
Fluegelstellungen bleiben bei Geometrieaenderungen erhalten. Varianten werden
erst ueber **Szene > Meine Entwuerfe** dauerhaft gespeichert und mit JSON exportiert.
Alte gespeicherte Entwuerfe ohne Fensterdaten bleiben kompatibel.

Abgewiesen werden nicht-endliche/zu kleine Masse, Oeffnungsueberschneidungen,
Fenster ausserhalb der Wand, Innenwandanschluesse und fehlender Platz unter
Decke/Dach einschliesslich 24 cm Sonnenschutzkasten. Das ist eine geometrische
Plausibilitaetspruefung, keine Freigabe fuer Statik, Mindestpfeiler, Beschlaege,
Absturzsicherung, Rettungswege, Fensterfertigung oder Kollisionen mit Moebeln.

## Innentueren

Im Szenenmenue unter Innentueren lassen sich alle Innentuerblaetter und Zargen
geschossuebergreifend gemeinsam auf Eiche natur (bisheriger Zustand), Reinweiss,
gebrochenes Weiss oder Hellgrau stellen. Lackfarben haben keine Holzmaserung.
Haustueren, Fenster, Glastueren und Beschlaege bleiben unveraendert;
Aussenfarben ueberschreiben die Innentuerfarbe nicht. Die Auswahl bleibt bei
Geschoss- und Ansichtswechseln erhalten und ist Teil gespeicherter Szenenentwuerfe.

## Sommerliche Gartenfarben

Rasen auf dem eigenen Grundstueck, Nachbarparzellen und begruenten Stellplaetzen
hat eine lokal erzeugte, fleckige Sommertextur mit strohbraunen Halmen und
olivgruenen Restflaechen nach den Standortfotos. Laub und Hecken sind kraeftiger
gelbgruen bis dunkelgruen, Beeterde erdbraun. Standorte, Kronenformen, Wege
und Kollisionen bleiben unveraendert. Die Farbgebung ist eine Annaeherung an
trockenen Sommerbestand, keine exakte Fototextur; der Datumsregler aendert
weiterhin nur den Sonnenstand, nicht den Vegetationszustand.

## Wolf-Gesamtplansatz, 13.11.2026 (aktueller Modellstand)

Das Gebaeudemodell folgt dem vollstaendigen Wolf-Plansatz vom 13.11.2026 (M 1:100,
Grundrisse KG/EG/OG/DG/Spitzboden, Ansichten Sued/Ost/Nord/West, Schnitt A-A)
und loest damit die nachfolgenden historischen Zwischenstaende fuer das Haus ab
(Carport, Stellplaetze und Aussenanlagen bleiben vorerst auf dem bisherigen Stand):

- **Baukoeper & Vollkeller:** EG/OG/DG je 7,10 x 10,70 m (Aussenwaende 34,75 cm
  bzw. EG-Suedwand 39 cm fuer integrierte Raffstorekaesten; Innenwaende 17,5 cm,
  Sanitaerwaende teils 21,5 cm). Vollkeller 7,04 x 10,64 m mit 3 cm umlaufendem
  Sockelruecksprung, 30 cm Stahlbeton-Aussenwaenden und 20 cm Innenwaenden.
- **Raumhoehen & Decken (Schnitt A-A):** KG 2,53 m (FFB -2,89 m ab FFB EG /
  -2,69 m ab Gelaende +-0,00; Kellerdecke inkl. EG-Aufbau 36 cm), EG 2,55 m
  (FFB +-0,00 m / +0,20 m ab Gelaende; Deckenpaket 43 cm), OG 2,54 m (FFB +2,98 m /
  +3,18 m; Deckenpaket 44 cm), DG 2,535 m bis Kehlbalkendecke (FFB +5,96 m /
  +6,165 m; KBD 36 cm; Spitzboden ca. 77 cm licht).
- **Dach & Treppe:** Satteldach 35 Grad, Kniestock 20 cm ueber FFB DG,
  Dachvorsprung (DV) 10 cm an Traufen und Ost-Ortgang (Haustrennwand West 0 cm),
  Firsthoehe ca. +10,63 m ueber Gelaende. Halbgewendelte 16-stufige Treppe
  (2,12 x 2,21 m, Laufbreite ca. 1,05 m, 12 cm Mittelwand; Steigungen 18,1 bzw.
  18,6 cm / 26 cm).
- **Raeume & Flaechen (Wolf-Angaben):**
  - KG (56,91 m2 Nutzflaeche): HWR/Technik/Lager 22,13 m2, Flur 3,54 m2,
    Keller 2 5,53 m2, Keller/Hobby 25,71 m2.
  - EG (56,23 m2): DU Bad 5,07 m2, Einbauschrank 1,63 m2, Diele 10,35 m2,
    Wohnen/Essen/Kueche 39,18 m2.
  - OG (54,73 m2): Bad 12,60 m2, Flur 5,14 m2, Kind 1 18,16 m2, Abst.R. 2,82 m2,
    Kind 2 16,01 m2.
  - DG (43,82 m2 Grundflaeche / 35,08 m2 Wohnflaeche, zzgl. 2 x 5,89 m2
    abgetrennte Luftraeume): Schlafen/Ankleide 20,43 / 16,06 m2, Flur 3,07 m2,
    Gast/Arbeiten 20,32 / 15,95 m2.
- **Fenster, Tueren & Sonnenschutz:**
  - KG: 3 Lichtschachtfenster 100 x 75 cm, BRH 168 cm (Nord, Ost, Sued).
  - EG: DU Bad Nord 60,5 x 123 cm (BRH 93), Diele Nord 173 x 73 cm zweiflueglig
    (BRH 143), Haustuer mit Glasseitenteil Ost 173,5 x 216 cm (63,5 + 110 cm,
    ohne Vordach im Planstand), Kueche Ost 198 x 123 cm (BRH 93, 2 Fluegel ueber
    festem Unterlicht), Wohnen Ost-Eck 110,5 x 216 cm (Festelement, Rollladen),
    Wohnen Suedwest 110,5 x 216 cm (Festelement, Raffstore), HST Sued 298 x 216 cm
    (Raffstore).
  - OG: Bad Nord, Kind 1 Nord und Kind 2 Suedost je 173 x 123 cm (BRH 93, je
    1 Dreh-Kipp-Fluegel + 1 Festfeld, Rollladen); Kind 1 Ost und Kind 2 Suedwest
    je 110,5 x 216 cm (BRH 0, 90 cm festes Unterlicht + 1 DK-Fluegel, Rollladen).
  - DG: 2 Giebelfenstertueren Ost je 110,5 x 216 cm (BRH 0, 90 cm Unterlicht,
    Rollladen) sowie 2 Dachflaechenfenster 94 x 118 cm (Nord und Sued).
  - Innentueren: Rohbaumass 88,5 x 211 cm (Kellertuer im EG 76,5 x 211 cm).

## Teilunterkellerung West (historischer Zwischenstand)

Das Kellergeschoss ist als rechteckiger Laengs-Teilkeller an der Haustrennwand
mit 1,80 m Ostruecksprung ausgefuehrt (Aussenmass 5,25 x 10,60 m, lichte Breite
4,50 m, 42,75 m2 netto statt zuvor 59,60 m2 Vollkeller):

- **Technik / Waschen (Nord, 13,50 m2):** direkt unter Gaestebad und OG-Bad
  fuer kurze Steigstraenge; Waermepumpe, Speicher, Waschmaschine, Trockner,
  Vorratsregal und Nordlichtschacht.
- **Kellerflur (Mitte, 9,00 m2 inkl. Treppe):** 2,60 m tiefer Vorplatz oestlich
  des Treppenlaufs mit durchgehendem Vorratsregal an der Ostwand.
- **Keller / Hobby (Sued, 20,25 m2):** quadratischer 4,50 x 4,50 m Hobby-,
  Werk- und Lagerraum mit Regalen, Tisch, Sofa und Suedlichtschacht fuer
  Nord-Sued-Querlueftung. Der fruehere Ost-Lichtschacht entfaellt.

Durch den Ruecksprung von 1,80 m gegenueber der Ostfassade waechst der
senkrechte Abstand der Keller-Ostwand zur oestlichen Nachbargarage Nr. 8 auf der
Grenze von zuvor 3,79 bis 5,20 m auf rund 5,58 m (Nord) bis 6,99 m (Sued).
Selbst mit Arbeitsraum und 45-Grad-Baugrubenboeschung bleiben rund 2,5 bis 3,9 m
unberuehrtes Urgelaende vor dem Garagenfundament. Die Haustrennwand bleibt
durchgehend ohne Abtreppung auf einer Ebene gegruendet; der 1,80 m breite nicht
unterkellerte Oststreifen (unter Eingang, Kuechenzeile und Essbank) besitzt eine
EG-Bodenplatte mit schematischer Frostschuerze bis -1,00 m. Baugrundgutachten,
Nachweise nach DIN 4123 / DIN 4124, Lastabtrag/Plattenueberbrueckung am
Kellerversprung sowie Hausanschlussfuehrung sind fachlich zu planen.

## Suedfassade nach Skizze, 14.11.2026

Nur Osthaelfte: Das EG-Festfeld 110,5 x 215,5 cm bleibt bei lokal x=1,20 m.
Direkt anschliessend folgt die HST 346 x 215,5 cm (173 cm Schiebefluegel
nach rechts vor 173 cm Festfeld), ohne Mauerpfeiler zwischen den drei Feldern.
Gesamtgruppe x=1,20 bis 5,765 m, Breite 456,5 cm. OG links unveraendert
110,5 x 215,5 cm mit 90 cm festem Unterlicht; rechts jetzt einfluegelig
130 x 130 cm, BRH 85,5 cm. Linke bzw. rechte Aussenkante fluchten mit der
EG-Gruppe; beide OG-Oberkanten liegen bei 215,5 cm.

Masse aus der groben Skizze als Entwurfsannahme, keine Bestellfreigabe.
Westhaelfte, Dachfenster, uebrige Fassaden und Moebel bleiben unveraendert.
HST-Durchgang mit vorhandenem Sofa im Modell geprueft; OG-Drehfluegel vor
dem Schreibtisch weiterhin ohne Kollisionsfreigabe. Gekoppelte Rahmen,
Sonnenschutzfuehrungen, Sturz/Lastabtrag und Sicherheitsglas fachlich planen.
Diese Suedseiten-Variante ersetzt dort die folgenden Wolf-Ausgangsmasse.

## Wolf-Angebot: Fenster und Fassade, 01.11.2026

Grundlage ist der wiederhergestellte Tag `wolfhaus-angebot-v0`, ergaenzt um
die vom Nutzer nachgereichte detaillierte Leistungsliste vom 01.11.2026.
Diese hat bei Funktion und Stueckzahl Vorrang vor den roten Screenshots und
der frueheren Chat-Zusammenfassung. Insbesondere sind vier bodentiefe Elemente
mit Unterlicht oeffenbar, und das Dielenfenster ist zweifluegelig.
Alle folgenden Masse sind Breite x Hoehe in cm, als Rahmenaussenmasse;
BRH ab Fertigfussboden aus dem bisherigen Stand. Original-PDFs nicht geprueft;
Visualisierungsvariante, keine Bestellfreigabe. Tag und Git-Historie bleiben erhalten.

| Position | Urspruengliche Anfrage laut Screenshot | Jetzt | BRH jetzt | Ausfuehrung / Aenderung |
| --- | --- | --- | --- | --- |
| EG Gaestebad Nord | 60 x 100 | 60,5 x 123 | 123 | 1 Oeffnungsfluegel |
| EG Diele Nord | 180 x 50, BRH 173 | 173 x 73 | 173 | 2 Dreh-Kipp-Fluegel statt Festglas; im Modell vor Wolf BRH 200 |
| EG Kueche Ost | 210 x 100, BRH 93 | 198 x 123 | 93 | 2 gleich breite Oeffnungsfluegel statt Fluegel + Festfeld; bisheriges Modell BRH 150 |
| EG Wohnen Suedwest | 120 x 250 | 110,5 x 215,5 | 0 | Durchgehendes Festglas |
| EG Wohnen Ost, Ecke | 120 x 250 | 110,5 x 215,5 | 0 | Festglas; massiver 40-cm-Wandbacken statt offener Glasecke |
| EG HST Sued | 280 x 250 | 298 x 215,5 | 0 | 1 Schiebefluegel + 1 Festfeld; 149 + 149 cm als unbestaetigte Teilung |
| OG Bad Nord | 180 x 100 | 173 x 123 | 93 | 2 Fluegel; rote Sammelnotiz auf beide Nordfenster bezogen |
| OG Kind Nord / Sued, normale Fenster | je 180 x 135 | je 173 x 123 | 93 | 2 Fluegel, mittig ueber unveraenderten Schreibtischen |
| OG Kind Nord Ost / Kind Sued Suedwest | je 120 x 250 mit Unterlicht | je 110,5 x 215,5 | 0 | Je 1 Dreh-Kipp-Fluegel ueber festem Unterlicht; Teilung vorlaeufig 90 cm |
| DG Schlafen / Buero, Ostgiebel | je 120 x 250 mit Unterlicht | je 110,5 x 215,5 | 0 | Je 1 Dreh-Kipp-Fluegel ueber festem Unterlicht; Teilung vorlaeufig 90 cm |
| DG Dachfenster Nord / Sued | je 94 x 140 | unveraendert | Dachschraege | Klapp-/Schwing; 2 externe Rolllaeden ergaenzt |
| EG Haustuer-Seitenteil Ost | 30 x 225 Festglas | 30 x 215,5 | 0 | Gleiche Alu-Oberflaeche wie Tuer; geschlossene Fuellung, Position und Masse als Annahme |
| Haustuer | im Modell 110 x 225 | 110 x 215,5 | 0 | Alu, 40-cm-Edelstahlgriff; neue Hoehe nur Chat-Annahme |
| KG | im Modell zuvor 3 x 90 x 75 | 2 x 90 x 75 (Nord/Sued) | 135 | Teilkeller West ohne Ostfenster; viertes Fenster aus Chat nicht lokalisiert |

Oeffnungsmasse und BRH stehen auch direkt am Grundriss; die 3D-Rahmen und
beweglichen Fluegel verwenden dieselben Daten. Die Leistungsliste benennt
Dreh-Kipp-Fenster/-Tueren; animiert ist weiterhin nur die Drehfunktion.
Zwei Festfelder im EG, vier einfluegelige Elemente mit Unterlicht in OG/DG;
keine zusaetzlichen Fenster erfunden. Unterlichtteilung 90 cm aus den alten
Plaenen, in der neuen Liste nicht bemasst, daher vorlaeufig. Stulp/Mittelpfosten,
Sicherheitsglas und Rettungswege sind nicht nachgewiesen; 6-cm-Pfosten und
Querholme schematisch. Unterlicht ist kein Absturzsicherungsnachweis.
Kunststofffenster mit mindestens 80 mm Bautiefe und aeusserer Aluminiumschale;
3D mit 80-mm-Rahmen, weissen Kunststoff-Innenflaechen und metallischer
Aussenfarbe. Keine konstruktiv aufgeloeste Profil-/Dichtungssimulation.

### Fassadenstand und offene Punkte

- Clima NOVA mit 34,8 cm Gesamtwandstaerke, darin laut Chat 60 mm
  Holzweichfaser-Putztraeger, 3 mm Oberputz und Siliconharzanstrich. Geometrisch
  ein Gesamtkoerper mit vorhandener Putzoberflaeche, keine einzelnen Schichten.
  Innenkanten bleiben fest, Aussenkanten ruecken gegenueber 40 cm um 5,2 cm ein.
  Daraus folgen 7,048 x 10,596 m statt 7,10 x 10,70 m. Die 40-cm-Trennwand je
  Haelfte bleibt eine Bestandsannahme. Gemeinsames vereinfachtes Huellmodell
  auch im KG; ein separater Beton-Kellerwandaufbau und der Sockelversprung
  muessen noch aus der Kellerplanung uebernommen werden. Raeume, Moebel,
  Dach und Hausplatzierung bleiben unveraendert. Falls das Aussenmass 7,10 x
  10,70 m verbindlich bleiben soll, ist eine gesonderte Innenraumanpassung noetig.
- Suedostecke mit 40 cm Wandbacken je Fassadenrichtung ab Aussenkante,
  davon 34,8 cm Wandstaerke und 5,2 cm innenseitiger Ruecksprung. HST und
  Ostfestglas enden davor. Bezugskanten und Tragwerk bitte bestaetigen.
- Exakt 5 Raffstores: HST 298 x 215,5; OG Suedost 173 x 123;
  EG Suedwest, EG Ost-Eckfenster und OG Suedwest je 110,5 x 215,5.
  Das Ost-Eckfenster ist die Ausnahme zur bisherigen reinen Sued-Zuordnung.
  Exakt 8 Rolllaeden: EG Gaestebad 60,5 x 123, EG Diele 173 x 73,
  EG Kueche 198 x 123, OG Bad/Nordkind je 173 x 123, OG Ost und beide
  DG-Giebelfenster je 110,5 x 215,5. Diese lokale Zuordnung ist aus Lage und
  Angebotsmengen abgeleitet und noch von Wolf zu bestaetigen. West spiegelbildlich.
  Eingang und KG unbeschattet. Zwei Dachrolllaeden bleiben als frueherer Wunsch
  auf der Osthaelfte, sind aber in der neuen Liste nicht separat bestaetigt.
  Voll integrierte Kaesten in Wandelement-Aussparungen mit putzgleicher Abdeckung,
  24 x 16 cm als Geometrieannahme; Daemmblock, Revision und Restdaemmung ungeprueft.
  Rolllaeden aus doppelwandigem Aluprofil, Raffstores mit 80-mm-Alulamellen;
  Profilgeometrie, Boerdelungen, schwarze Fuehrungsoesen und Polyesterbaender
  nicht produktgetreu aufgeloest. Farbauswahl ueber bestehende Aussenrahmenfarbe.
  Absenkung gemeinsam, Winkel nur fuer Raffstores. Dachfluegel schliessen vor
  dem Absenken und bleiben bei abgesenktem Dachbehang gesperrt (Vorschaulogik).
- Elektrische Motoren enthalten, bei Raffstores iO-faehig; Fabrikat in dieser
  Liste nicht festgelegt. Rollladen-Anschluss und Schalter nicht enthalten;
  bei Raffstores elektrischer Anschluss, Funkschalter und Windwaechter nicht
  enthalten. Je 1 Nothandkurbel fuer Rolllaeden und Raffstores enthalten;
  Zuordnung zu konkreten Fenstern fehlt, deshalb keine Kurbelposition erfunden.
  Keine echte Motor-/Wind-/Smart-Home-Integration in der App. Home Assistant
  ist kein bestaetigter Bestandteil dieser Leistungsliste.
- Eingang: optionale Holz-L-Form, Grundkoerper ca. 224 cm entlang der Fassade x
  90 cm Ausladung, geschlossene Seite hinten/noerdlich, vorne/suedlich offen.
  Der Seitenkern beginnt 6 cm innerhalb der noerdlichen Hauskante.
  Holzprofile bleiben innerhalb der Hauslaenge und lassen die gesamte
  Eingangseinheit inklusive Seitenelement frei; das vordere Ende ist unveraendert.
  Unterkante 235 cm, Dachkern 12 cm und Seitenkern 8 cm bleiben Modellannahmen.
  Echte Profilkoerper auf Seiten, Stirnflaechen, Dachober- und -unterseite folgen
  Holzart, Profil und Oberflaechenzustand der Fassade derselben Haushaelfte,
  auch bei reiner Putzfassade. Briefkasten, Schlitz, Audiofeld und LED entfernt.
  "Eingangsueberdachung" unter Szene / Holzfassade schaltet jede Haelfte
  unabhaengig ein/aus, einschliesslich der Kollisionskoerper; die Eingangsstufe
  bleibt erhalten. Die Auswahl ist Teil gespeicherter Szenenentwuerfe. Abdichtung, Gefaelle,
  Entwaesserung und Befestigung sind nicht konstruktiv ausgearbeitet.
  Ein einziges Haustuer-Seitenteil in gleicher Oberflaeche wie die Alu-Tuer:
  ersetzt das bisherige schmale Glas, keine zusaetzliche suedliche Verkleidung.
  Geschlossene Fuellung, 30 cm Breite, 215,5 cm Hoehe und noerdliche Position
  neben der Tuer sind Modellannahmen; Fuellungsart und Masse bestaetigen.
  Haustuer aussen einseitig fluegelueberdeckend, Breite ca. 110 cm, 40-cm-
  Edelstahlstange, runde Ziehschutzrosette, Innendruecker, verdeckte Baender,
  Mehrfachverriegelung, Zylinderschloss und elektrischer Oeffner ohne Anschluss.
  Schloss-/Beschlagtechnik nur spezifiziert, nicht funktional simuliert.
- Dachrand nach Bildreferenz schlanker: 12 cm Ortgang- und 14 cm Traufueberstand
  ab Aussenwand, mit Holzverschalung entsprechend weniger sichtbar. Sichtbarer
  Rand 5,5 cm statt voller Daemmstaerke; Dachkern innerhalb der Gebaeudehuelle.
  Dachneigung, Firsthoehe, Daemmstaerke, Dachfenster und gewaehlte Deckung bleiben
  unveraendert. Holzgiebel bis 15 mm unter den Dachrand gefuehrt, Traufanschluss
  mit Abstand zur geneigten Dachunterseite. Schmale Ortgangbleche, Tropfkanten,
  Rinnenendstuecke, gerollte Rinnenraender und Fallrohrschellen als 3D-Geometrie.
  Rinnen/Fallrohre weiterhin in zinkgrauer Metalloptik; Titanzink nur
  Materialannahme. Randmasse sind Entwurfsannahmen, keine Ausfuehrungsplanung;
  Abdichtung, Hinterlueftung, Befestigung und Entwaesserung fachlich pruefen.
  Die Angaben zur Fassadenvorbereitung bleiben offen:
  17 lfm druckfeste Fassadenvorbereitung sind nicht sichtbar darstellbar, solange
  Lage, Hoehe und Befestigungsraster fuer Markise/Ueberdachung fehlen.
- Nachgewiesener Nutzungskonflikt: Die beiden Fluegel jedes normalen
  Kinderzimmerfensters kollidieren beim Oeffnen mit dem Monitor auf dem
  unveraenderten Schreibtisch (BRH 93 statt 115 cm; Monitoroberkante 117 cm).
  Monitore versetzen oder Oeffnungsart mit Wolf abstimmen. Auch die Kuechen-
  und Badarmaturen benoetigen eine vollstaendige Beschlags-/Schwenkpruefung.

### Pruefung dieser Variante

Gezielter Modelltest `npm test -- src/providerFacade.test.ts -t 'uses Wolf|matches Wolf|opaque aluminium'`;
Desktop/Mobil `npx playwright test tests/provider-plan.spec.ts -g 'Wolf Angebot'`.
Letzterer prueft echte Rahmenmasse, Fluegelzahl, BRH-Labels, Bildinhalt,
Ansichtswechsel, Behangaenderung, Vordach und Dachfenstersperre. Alle vier
Unterlichter bleiben bei 21 Oeffnungsstellungen geometrisch fest; deren
obere Fluegel schwenken frei von den geprueften Modell-Moebelkoerpern.
Die weiteren historischen Varianten-Tests enthalten noch alte Massannahmen;
ein vollstaendig gruener Gesamttestlauf wird nicht behauptet.

## Bestandsstand vor Wolf-Angebot (historisch)

Die folgenden Detailnotizen beschreiben den vorherigen Planungsstand.
Bei Fenstern, Fassade und Eingang gilt ausschliesslich die Wolf-Tabelle oben.

Die neue EG-/OG-Skizze ersetzt die bisherige Raumaufteilung. Die Osthaelfte ist
auf KG, EG, OG und DG angepasst und eingerichtet; die Westhaelfte bleibt
ein Baukoerper ohne Innenausbau. Alte Terrasse und Vordach sind entfernt.
Nachbarschaft, Grundstueck, Garten, Carports und Fahrzeuge bleiben erhalten.

- Je Haelfte 7,10 x 10,70 m; 75,97 m2 Bruttogrundflaeche je Ebene,
  Gesamtbreite 14,20 m, Versatz 0,90 m nach Sueden
  fuer West. Gemeinsame Hauswand auf der unveraenderten, flaechengleichen Teilung.
- Aussenwaende und Trennwandanteil je Haelfte auf 40 cm verstaerkt.
  Die unveraenderten Innenraeume ruecken an der gemeinsamen Trennlinie
  jeweils 10 cm auseinander. Innenraeume, Moebel,
  Fensterpositionen/-groessen, Dach und 30-cm-Raster bleiben unveraendert.
  Deckenraender, Lichtschachtanschluesse und Eingangspodeste folgen der Aussenkante.
  Der Dachueberstand wird entsprechend kleiner; keine Dachvergroesserung.
- Das gesamte Doppelhaus ist um 20 cm nach Sueden verschoben; Grundstueck,
  Nachbargebaeude und Stellplaetze bleiben ortsfest. Hausnahe Anschluesse,
  3D-Kollisionen und Rundgang-Startpunkte folgen der Platzierung.
  Kleinster Nordabstand ca. 3,05 m, aber ueberschlaegige Nord-Abstandsflache
  ca. 3,17 m: noch ca. 12 cm Ueberstand an der kritischsten Ecke.
  Insgesamt ca. 33 cm Suedverschiebung waeren dafuer erforderlich,
  sind jedoch noch nicht freigegeben. Keine baurechtliche Freigabe.
- FFB KG / EG / OG / DG: -2,45 / 0,00 / 2,97 / 5,94 m.
- Lichte Hoehen KG 2,25 m, EG/OG 2,77 m; Geschossdecken 20 cm.
- Dach 35 Grad, Innenknie 50 cm; DG-Decke bei 2,77 m, 24 cm stark.
  Die Firstoberkante liegt modelliert bei 10,27 m ueber FFB EG beziehungsweise
  10,47 m ueber dem angenommenen Gelaende und damit 3,50 cm tiefer als zuvor.
  Aussenwaende und Trennwand je Haelfte 40 cm, Innenwaende 12,5 cm und Dachpaket 24 cm sind Annahmen.
  Das 30-cm-Fensterraster bleibt erhalten, die grauen Mauerwerksrasterlinien
  im Grundriss sind entfernt. Gesamtmasslinien liegen auf den Aussenkanten.
  Lichte Breite 6,300 m unten und lichte Laenge 9,900 m links neben der
  Trennwand beziehen sich auf die Innenkanten der Aussenwaende.
  Bei aktiver Bemassung stehen Fenstertyp und Breite x Hoehe in cm mit Hinweislinien
  ausserhalb des Plans. Dazu die Ausfuehrung: Anzahl der Oeffnungsfluegel,
  ggf. Festfeld und festes Unterlicht mit Teilungshoehe. Festfelder zaehlen nicht
  als Oeffnungsfluegel; Dreh-Kipp-Beschlaege werden nicht pauschal zugesichert.
  Dachfenster erhalten ihr Nennmass entlang der Dachflaeche und den Hinweis Klapp-/Schwingfenster.
  Die Hebeschiebetuer ist als Gesamtanlage 280 x 250 cm beschriftet,
  mit 125 cm beweglichem Fluegel und 155 cm Festfeld. Modell-, keine Bestellmasse;
  die Eckkopplung wird geometrisch an die dickere Wand angepasst.
  Zentrale Querwaende an Treppe/Flur 20 cm; kein statischer Nachweis.
  DG-Innenwaende enden an der Unterkante der Spitzbodendecke.
- Osthaelfte: je ein Dachfenster Nord und Sued, Nennmass 94 x 140 cm entlang
  der Dachflaeche; Grundrissprojektion ca. 94 x 115 cm. Beide auf der Raummitte
  x=3,45 m, Nord z=1,75..2,90 m, Sued z=7,60..8,75 m. Dachunterseite an den
  Fensterkanten ca. 1,52..2,32 m ueber DG-Fussboden; der aussenliegende Rahmen
  bleibt unter der 2,77-m-Decke, ohne Oeffnung zum Spitzboden.
  Ausfuehrung als Klapp-/Schwingfenster: Die 3D-Ansicht zeigt die Schwingoeffnung
  um die mittlere Achse bis modellhaft 36 Grad, untere Fluegelhaelfte nach innen.
  Die zusaetzliche Klappfunktion ist vorgesehen, aber nicht separat animiert.
  Westhaelfte unveraendert. Laibungen und bewegliche Fluegel sind schematisch;
  Sparren/Wechsel, Eindeckrahmen, Abdichtung und Hersteller-Einbaumasse ungeprueft.
- Treppe auf allen Geschossen 58,5 cm nach Norden verschoben, Kern z=3,50..5,50 m.
  Eine massive, gerade Treppenmittelwand statt zweier gerundeter Innenwangen:
  x=1,20..2,20 m, z=4,40..4,60 m, 100 cm lang und 20 cm stark.
  Beide geraden Laeufe mit 90 cm Stufenbreite im unveraenderten 2-m-Kern;
  Handlaeufe reduzieren die nutzbare lichte Breite.
  Handlauf in allen drei Treppenverbindungen aussen entlang Nord-, West-
  und Suedseite, nicht an der Mittelwand. Durchgehende Eckanschluesse,
  Achse 6 cm von der aeusseren Stufenkante, Durchmesser 5 cm;
  Hoehenfuehrung unveraendert. Befestigung und normgerechte Wandabstaende
  sind fachlich zu planen; die Mittelwand bleibt unveraendert.
  Von KG bis DG geschossweise buendig durchgehend, im DG mit 1 m hoher
  Abschlussbruestung. Wendelstufen schliessen an den rechteckigen Wandkopf
  an; radiale Stufentrennungen, aeussere Stufenkanten, Lauflinie und Steigungen unveraendert.
  Tragende Ausfuehrung als Entwurfsannahme, kein Nachweis fuer Material,
  Bewehrung, Treppen-/Deckenauflager oder Gruendung.
  Physik-Tritttoleranz 22,5 cm fuer die 19,8-cm-
  Steigungen plus Kollisionsabstand, keine Aenderung der modellierten Stufen.
- EG: Gaestebad nordwestlich, Eingang nordoestlich, deckenhoher Putzschrank neben Dusche.
  Geflieste Diele direkt an der Haustuer; Flur ab vorhandenem
  Bodenwechsel mit Holzboden nun 5,57 m2. Keine schraege Trennung zum Wohnen;
  kurzer gerader Wandstummel suedlich der Treppe bis x=2,65 m.
  Kueche oestlich der Treppe, offener rechtwinkliger Uebergang zum Wohnen, Halbinsel
  nach Sueden. Essplatz im Suedosten, Wohnecke im Suedwesten.
- Kueche nach aktualisierter Skizze: linke Flurwand und linker Unterschrank
  entfernt. Hochschrankzeile 3,21 m breit, fuenf schematisch gleiche Module,
  60 cm tief und 277 cm hoch; keine Hersteller-Modulplanung.
  Backofen im dritten, Kuehlgeraet im vierten Modul. Arbeitszeile 92 cm hoch,
  rechts offene Nische von 92 bis 152 cm mit Toaster und Wassersprudler.
  Espresso und Cookit jetzt auf der Ostzeile; Spuelengroesse erhalten.
  Keine Kuechengeraete in der Diele, keine zusaetzlichen Haengeschraenke.
  Hochschrankfront bis Halbinsel 1,86 m; Halbinsel 2,65 x 1,00 m bei z=4,96 m,
  Westkante x=3,95 m: Platte um 5 cm nach Westen erweitert. Tisch, Bank und
  Essstuehle gemeinsam 35 cm nach Norden verschoben; Tisch/Bank ab z=7,40 m.
  Zum Essplatz 1,44 m zwischen den Moebelkanten, vor Beruecksichtigung
  der Hocker. Wohn-/Koch-/Essbereich 40,18 m2 plus direkt angebundener Flur.
  Unter der 3 cm starken Platte sechs Schrankmodule statt freier Randbereiche:
  westlich zwei 40 cm tiefe, je 50 cm breite Schraenke; nordseitig 60 cm
  Vorbereitungsauszug und 105 cm Kochfeldauszug. Suedlich ein 45 cm breiter,
  40 cm tiefer Schrank plus 60 cm breiter tiefer Eckschrank, von Sueden
  zugaenglich, da die Ostzeile den Nordzugang blockiert. Insgesamt neun
  Unterschrankmodule einschliesslich Ostzeile. Nur die Hockernische
  x=4,35 bis 5,55 m bleibt frei: 120 cm breit und 40 cm tief.
  Zwei Barhocker mit 65 cm Sitzhoehe mittig auf 60-cm-Sitzplaetze verteilt.
  Westlicher Abstand zur bisherigen Flurlauflinie 1,15 m; zum Essplatz unveraendert.
  Einzelne Frontoeffnungen geometrisch geprueft; gleichzeitige Oeffnungen,
  Toaster-Waermeabstaende/Lueftung und Herstellerfreigaben bleiben offen.
- Nordseitig im Eingang nur sieben Wandhaken auf flacher Leiste, ohne Schrank.
  Gegenueber deckenhohe Garderobe 210 x 60 cm, westlich angeschlossen;
  105 cm Freiraum zur oestlichen Eingangswand. Grosses Nordfenster dort
  entfernt. Fliesen nur oestlich x=3,30 m bis zum kurzen Wandstueck, mindestens
  1,25 m vor der Badtuerwand; anschliessender Flur mit Holzboden.
- Zweiteilige 2,80-m-Hebeschiebeanlage bis zur inneren Ostwandkante bei x=6,60 m:
  1,25 m beweglicher Fluegel und 1,55 m Festfeld, rechts 30 cm erweitert.
  Festverglasung ueber Eck mit schlankem Kopplungsprofil statt Mauerecke;
  Tragwerk und Eckanschluss ungeprueft. L-Sofa im EG auf 280 x 280 cm Gesamtmass
  mit 95 cm Sitztiefe vergroessert, Ruecken an Sued- und Westseite. Weiterhin
  20 cm Abstand zur inneren Suedwandkante. Linkes Regal und Sessel entfernt.
  Couchtisch rund, Durchmesser 90 cm, Hoehe 35 cm, weisse Platte und vier
  Holzbeine; Mittelpunkt x=1,95/z=8,50 m. Fernseher direkt an der Treppenwand,
  Sideboard unveraendert.
- Haustuer 110 x 225 cm inklusive 3-cm-Rahmen, nach innen oeffnend und
  nordseitig angeschlagen. Daneben 30 cm breites, tuerhohes Festglas-Seitenteil;
  Eingangsanlage insgesamt 140 cm breit. Normale Innentueren einschliesslich
  Kellerabschluss: 86 x 211 cm inklusive Zarge, Blatt 80 x 208 cm als Annahme.
  Hebeschiebeanlage als weiteres Sondermass.
- OG: Bad ca. 10,71 m2, Kind Nord und Kind Sued jeweils 18,60 m2,
  Flur 4,35 m2, Abstellraum 2,70 m2 (mindestens 2,50 m2). Spielzimmer entfaellt; Kinderzimmer
  weiterhin mit Bett, Schreibtisch und Schrank. Neue Proportionen grob aus
  der Skizze, nicht auf deren Flaechenangaben optimiert. KG unveraendert.
  Beide 140 x 60 cm grossen Schreibtische mittig unter den normalen Fenstern
  bei x=4,70 bis 6,10 m: Kind Nord an der Nordwand, um 90 Grad gedreht;
  Kind Sued an der Suedwand. Stuehle zur jeweiligen Tischkante ausgerichtet.
  Bett Kind Nord in der Suedostecke, x=5,55 bis 6,55 m, rund z=5,072 bis
  7,072 m, Kopfende im Sueden; damit rechts neben dem bodentiefen Ostfenster.
  Monitore mit Standfuss und Tastatur folgen der Tischrichtung; Bildschirm
  56 x 32 cm, Oberkante 117 cm, ohne Kollision mit den Fensterfluegeln.
- DG: Norden Schlafen / Ankleide (15,44 m2), Sueden Buero / Gaeste (22,24 m2).
  Beide Doppelbetten 180 x 200 cm bleiben an ihren Plaetzen. L-Arbeitsplatz
  auf der Westseite im Sueden: Tisch z=7,10 m, Stuhl z=6,35 m, Blick nach Sueden.
  Hinter dem Tisch 75 cm bis zur Kommode. Schrank 265 x 43 x 220 cm nach Norden
  an die Treppenwand versetzt (x=0,35/z=2,80 m, Front Nord); kleiner 60-cm-Schrank
  an die nordwestliche Abseite. Verbleibender hoher Suedschrank neben dem Eingang.
  Nordbettzugang Ost 60 cm, West an der Flurwand 65 cm, Fussraum zum Schrank 87 cm.
  Tuerschwenk und Fenster frei vom Bett; offener Fensterfluegel engt den
  oestlichen Bettzugang ein. Kopfende mit eingeschraenkter Stehhoehe.
  Waende und Bettpositionen unveraendert. Schematische Moeblierung,
  keine Ergonomie- oder Herstellerfreigabe.
- Geschoss-/Raumhoehen, Dachneigung und Kniehoehe unveraendert. Der First wird
  durch die geringere Haustiefe geometrisch niedriger, nicht durch geaenderte Hoehenparameter.
- Sofa 250 x 170 cm: lange Seite Sued, Chaiselongue West; Stuehle zum Tisch gedreht.
  Sideboard 180 x 45 x 60 cm erhalten; Regal auf 110 cm gekuerzt.
- Fensterhoehen beider Haushaelften ueberwiegend im 12,5-cm-Raster;
  Kinderzimmerfenster im OG abweichend 135 cm hoch bei unveraenderter Bruestung.
  Kellerfenster 75 cm; Haustuer samt Seitenteil 225 cm.
  Bodentiefe Fenster in EG/OG/DG einheitlich 250 cm hoch.
  Im EG-Wohnbereich bodentiefe
  Fenster, Hebeschiebetuer und Festverglasung oben um insgesamt 37,5 cm auf 250 cm erweitert.
  Standard-Dachfenster bleiben 94 x 140 cm, Innentueren unveraendert.
  Modell-Oeffnungshoehen, keine freigegebenen Rohbau- oder Bestellmasse;
  Fugen, Rahmenanschluesse, Stuerze und Raffstoreeinbau fachlich abzustimmen.
- Neue Fensterordnung: Bodentiefe Fenster einheitlich 120 x 250 cm,
  im EG-Suedwesten durchgehend festverglast ohne Teilung oder Oeffnungsfluegel.
  Die uebrigen bodentiefen Fenster unten ueber die volle Breite fest bis zur Teilung bei 90 cm,
  darueber ein nach innen oeffnender Fluegel. Keine senkrechte Teilung.
  Suedwest in EG und OG um 30 cm nach Westen verschoben, mit identischer Position
  bei x=1,20 bis 2,40 m ab westlicher Aussenkante/Haustrennlinie;
  90 cm ab innerer Wandkante. Im OG Unterlicht und Oeffnungsfluegel unveraendert.
  DG-Ostfenster z=3,60 bis 4,80 m und z=5,70 bis 6,90 m:
  jeweils 360 cm ab noerdlicher bzw. suedlicher Aussenkante,
  fuer die Hoehe von 250 cm jeweils 30 cm zur Mitte verschoben.
  Oberhalb des 24-cm-Raffstorekastens bleiben an der engsten Stelle rund 7 cm
  bis zur Dachunterseite und 3 cm bis zur waagerechten Decke.
  Einbau, Sturz und Anschluesse fachlich pruefen; keine Herstellerfreigabe.
  Kind Nord im OG hat nur ein Ostfenster, um 30 cm nach Sueden auf z=3,60 bis 4,80 m verschoben,
  jetzt buendig mit dem DG-Schlafzimmerfenster, ebenfalls 120 x 250 cm mit
  90-cm-Festteil. Beide bisherigen OG-Ostfenster entfallen.
  Breite Fenster mit 150 cm Breite: 60 cm
  Lueftungsbereich und 90 cm Festfeld; bei 180 cm Breite: 60 cm
  Lueftungsbereich und 120 cm Festfeld (bewegliches Blatt nach
  Rahmen/Fugen etwa 51 cm breit). Das grosse Festfeld bleibt ohne Querholm.
  EG-Kuechenfenster 210 x 100 cm von z=3,60 bis 5,70 m, nach der Verschiebung
  um 30 cm nach Sueden nochmals an der Suedseite um 30 cm verbreitert.
  Nordkante weiterhin buendig mit OG-/DG-Fenstern.
  Bruestung 150 cm, Oberkante 250 cm unveraendert.
  Oeffnungsbereich jetzt im Norden: 60 cm, mit 150 cm Festfeld im Sueden.
  Arbeitszeile, Spuele und Geraete unveraendert.
  Keine seitliche Terrassentuer: Die Ostwand zwischen Halbinsel und Sitzbank
  ist bei z=6,10 bis 7,30 m wieder geschlossen, ohne Raffstore.
  Teilungshoehe 90 cm ist eine Entwurfsannahme, keine bestaetigte
  Absturzsicherung: Sicherheitsglas, Befestigung und erforderliche Hoehen
  muessen fachlich nachgewiesen werden. Keine Herstellerfreigabe.
  Suedlicher Gartenzugang weiterhin als
  zweiteilige 2,80-m-Hebeschiebeanlage mit Eckkopplung ohne Mauerstueck:
  innerer westlicher Fluegel 1,25 m beweglich, aeusseres oestliches Feld 1,55 m fest.
  DG-Trennwand unveraendert bei z=5,10 m; niedriger Schrank 120 cm breit.
  Verglasung, Beschlaege, Tageslicht und Rettungswege fachlich zu planen;
  die schmalen Lueftungsfluegel sind kein Rettungsfensternachweis.
  EG-Suedostecke fest verglast ab z=9,30 m, 30 cm nach Norden verlaengert:
  90 cm bis zur inneren Suedwandkante plus 30 cm geoeffnete Wandtiefe.
  Beide Glasflaechen treffen sich in der Wandmitte am 8-cm-Eckprofil bei
  x=6,75/z=10,35 m, Oberkante 250 cm wie die Hebeschiebeanlage.
  Mauerecke unter dem Sturz entfernt; kein nachgewiesenes Tragwerk,
  keine Herstellerfreigabe. Die unveraenderte Sitzbank steht teilweise vor dem Festglas.
  Nordbadfenster im EG rechts um 15 cm auf 60 x 100 cm verkleinert,
  ein Oeffnungsfluegel ohne Festfeld, x=0,60 bis 1,20 m:
  Beginn unveraendert 30 cm ab westlicher Wandinnenkante.
  Oberkante weiterhin 250 cm, Bruestung durch 37,5 cm Erweiterung nach unten jetzt 150 cm.
  OG-Badfenster auf 180 x 100 cm nach unten erweitert und weitere 30 cm nach Osten
  verschoben: Bruestung 150 cm, Oberkante unveraendert 250 cm. Westkante jetzt bei x=1,20 m;
  das kleinere Gaestebadfenster darunter beginnt jetzt bei x=0,60 m. Lueftungsfluegel im Osten
  wie bei den anderen Nordfenstern; Bedienbarkeit und Zugang mit geoeffnetem
  Fluegel fachlich pruefen.
  Nicht bodentiefe Kinderzimmerfenster im OG: Nord und Suedost nach oben auf 180 x 135 cm erweitert.
  Jeweils weiterhin 115 cm Bruestung; Oberkante jetzt 250 cm.
  Es bleiben 40 cm Abstand ueber einer 75-cm-Tischplatte.
  Das Suedostfenster endet 30 cm vor der Ostkante der
  Terrassenverglasung. Das EG-Dielenfenster ist ein 180 x 50 cm grosses Band
  bei x=3,90 bis 5,70 m, um 60 cm nach Westen verschoben.
  Beide Seitenkanten jetzt 60 cm westlich des unveraenderten OG-Fensters darueber.
  Unten um 12,5 cm gekuerzt: Bruestung 200 cm und Oberkante unveraendert 250 cm.
  Durchgehende Festverglasung ohne Oeffnungsfluegel oder Mittelpfosten;
  Hakenleiste unveraendert. Der bisherige Fensterplatz im schmalen
  Flur ist geschlossen; Tageslichtversorgung bleibt fachlich ungeprueft.
  Der Schrank in Kind
  Sued steht an der Nordwand.
  Beide Haushaelften starten mit warmgrauen Aussenrahmen und weissen Innenrahmen.
  Innen- und Aussenfarbe sind im Szenenmenue pro Haus separat einstellbar,
  auch fuer bewegliche Fluegel; Raffstores folgen nur der Aussenfarbe.
  Beide Haeuser behalten eine zusammenhaengende
  Holzfassung um Haustuer und Seitenteil (20 cm seitlich, 18 cm ueber dem Sturz).
  Verglasung bleibt in der Wandmitte zurueckgesetzt. Kein Treppenlichtband in
  der Haustrennwand. Schmale Lueftungsfluegel
  sind kein Nachweis eines Rettungsfensters. Rettungswege, Tageslicht,
  Absturzsicherung, Beschattung und Waermebruecken benoetigen Fachplanung.
- Raffstores als geometrischer Vorentwurf: verdeckte Kaesten 24 cm hoch und
  16 cm tief in echten Aussparungen des aeusseren Sturzbereichs; putzgleiche
  Fronten mit unterer Revisions-/Austrittsfuge, 25-mm-Fuehrungen und profilierte
  80-mm-Lamellen in Rahmenfarbe. EG/OG/DG, ausgenommen Eingang und Keller.
  Ein Suedbehang ueber Schiebefluegel und Festfeld, separater Ostbehang an der
  Glasecke mit gemeinsamer Eckfuehrung. Grundriss: Kaesten gestrichelt oberhalb.
  Im Szenenmenue Absenkung 0-100 % und Lamellenwinkel 0-75 Grad fuer beide
  Haeuser; standardmaessig hochgefahren. Mechanische Visualisierung, keine
  beweglichen Behang-Kollisionskoerper im Rundgang und keine Motor-/Windautomatik.
  Verbleibender Wandquerschnitt, Sturztragwerk, Daemmung, Befestigung, Paketmass,
  Revisionszugang und Rettungswege sind herstellerseitig/fachlich nachzuweisen.
- OG: Bad-Ostwand jetzt x=4,00 m; Kind Nord im Norden schmaler und im
  Hauptbereich 2,95 m breit. Bisheriges Spielzimmer samt Zugang und Moebeln
  entfernt. Kind Sued rechteckig ueber die gesamte lichte Hausbreite,
  6,30 x 2,95 m. 12,5-cm-Trennwand jetzt bei z=7,122 m, rund 10,3 cm
  weiter noerdlich: beide Kinderzimmer exakt flaechengleich. Suedliches
  OG-Ostfenster folgt der Verschiebung. Flur 120 cm breit, Abstellraum bis
  zur gleichen Suedgrenze (1,90 x 1,422 m). Betten und Schraenke folgen den neuen Waenden;
  Tragwerk, Leitungen und Tuerausfuehrung bleiben fachlich ungeprueft.
- Drei Kellerfenster 90 x 75 cm: Ostfenster im Hobbyraum um 240 cm nach Norden
  auf z=6,00 bis 6,90 m verschoben. Neues Suedfenster bei x=1,20 bis 2,10 m,
  gleicher Abstand zur Trennwand wie das Nordfenster. Bruestung jeweils 135 cm.
  Drei mittige Lichtschaechte, 130 x 50 cm im Grundriss, je 20 cm seitlicher
  Ueberstand. Gitterstreben in Grundriss und 3D einheitlich entlang der Laengsachse.
  Schachtmasse angenaehert, kein Herstellermass; Entwaesserung ungeprueft.
- EG-Dusche im Suedwesten des Bades, WC/Waschtisch im Norden; Nord-Vorwand 8 cm tief/120 cm hoch
  ist Annahme, von der Raumflaeche abgezogen.
- EG-Dusche: bisherige feste seitliche Glasscheibe entfernt. Zugang von Norden
  mit 210 cm hoher Glastuer, westlich angeschlagen und nach innen in die
  Dusche oeffnend. Armaturen an der suedlichen Rueckwand zur Treppe;
  Kopfbrause auf 223 cm, Wandarm auf 225 cm, frei ueber dem Tuerschwenkbereich.
  Duschwanne unveraendert. Beschlaege, Sicherheitsglas, Abdichtung und
  Rettungsmoeglichkeit bei ausschliesslicher Innenoeffnung fachlich pruefen.
- OG-Bad nach um 90 Grad gedrehter Skizze: T-Waende 15 cm stark und 242 cm
  hoch, beide 35 cm unter der Decke endend. Querwand x=1,54-1,69 m,
  z=1,05-2,40 m; Einzelwaschtisch 135 x 50 cm nach Osten mit einem
  60 x 40 cm Becken. Je 37,5 cm Seitenablage und 10 cm hinter dem Becken;
  Spiegelschrank 120 cm breit, 70 cm hoch, 16 cm tief ab 115 cm Bodenhoehe.
  Spiegelfronten als Material, keine berechnete Raumspiegelung.
  Dahinter WC im Nordwesten, bodengleiche
  Dusche jetzt 120 x 141 cm im Suedwesten; T-Steg bei z=1,70 m mit WC-Spuelkasten.
  T-Schirm, Glastuer, Waschtisch und Spiegelschrank 24 cm nach Osten gerueckt,
  WC im verbreiterten Bereich zentriert.
  Duschkopf und Armatur an der noerdlichen T-Installationswand, gegenueber
  der suedlichen Raumwand. Suedlicher Zugang 90 cm breit mit
  beweglicher 8-mm-Glastuer, 210 cm Oberkante, 67 cm zur Decke offen.
  Seitliche Anschlussprofile ohne oberen Abschluss; suedlicher Anschlag,
  nach innen in die Dusche oeffnend. Im Modell geoeffnet inklusive Griffen mehr als
  80 cm freier Zugang; geschlossen im Rundgang gesperrt. Beschlaege,
  Sicherheitsglas, Dichtungen, Spritzschutz und Wandbefestigung ungeprueft.
  WC-Zugang weiterhin 75 cm, vor dem Waschtisch jetzt 101 cm zur Wanne.
  Wanne 180 x 80 cm im Nordosten um 55 cm nach Osten an die neue Wand
  gerueckt. T-Konzept, Eingang und Nordlichtband bleiben erhalten.
  Netto-Badflaeche 10,7115 m2. Leitungen, Abdichtung und
  Bewegungsflaechen sind nicht fachlich geplant oder als barrierefrei nachgewiesen.
- DG-Abstellraum samt Tuer und Regal entfernt. Suedliche Abseitenwand gerade
  ueber die gesamte Innenbreite bei z=9,00 m, auf gleicher Linie wie hinter
  dem Bett; seitlicher Versatz entfaellt. Suedliches Buero / Gaeste jetzt 22,24 m2
  Grundflaeche, rund 3,45 m2 mehr. Kommode nach hinten gerueckt, 120 cm hoch
  passend unter die Dachschraege. Hohlraum hinter der Wand ohne Nutzflaeche;
  Stehhoehe im hinzugewonnenen Bereich durch die Dachschraege eingeschraenkt.
- Die Planungsannahmen zeigen Modellflaechen und die Beschriftungen der neuen
  EG-/OG-Vorlage. Keine erfundenen KG-/DG-Referenzflaechen. Skizzenflaechen
  nur als grobe Orientierung; Wandstaerken, Nischen und Raumzuordnung weichen ab.
  Wohnflaechen: 3 % Abzug; im DG zusaetzlich Hoehengewichtung unter 1 / 2 m.
  Tuerlaibungen nicht eingerechnet. Kein WoFlV-Nachweis.
- Treppenannahme: 1,90 x 2,00 m, 15 Steigungen, 30 cm gerade Auftritte,
  DG-Grundrisspfeil korrigiert auf die Aufwaertsrichtung, 3D-Stufen unveraendert.
  nominell 85 cm Laufbreite und 20 cm modellierte Staerke. Begehbare Physik
  ersetzt keine Pruefung von Treppennorm, Kopffreiheit oder Tragwerk.
- Lage und Fenstermasse sind aus Screenshots angenaehert, nicht vermessen.
  Abstandsrecht, Tragwerk, Brand-/Schallschutz und Genehmigung bleiben offen.

Aktuelle Modellquelle: `src/providerPlan.ts`; gemeinsame Hoehen: `src/model.ts`.
Fokussierte Pruefung des neuen Entwurfs:

```sh
npx vitest run src/providerPlan.test.ts src/compactVariant.test.ts src/kitchenLayout.test.ts src/kitchenStorage.test.ts
npx playwright test tests/provider-plan.spec.ts
npm run build
npm run lint
```

Die neuen Browsertests pruefen Grundrisse, Schnitt, Flaechentabelle, bewegtes
3D-Bild sowie alle sechs Treppenrichtungen und Raumzugaenge mit Kollisionen
auf Desktop und Mobil. Aeltere layoutbezogene Tests enthalten noch die Masse
des vorherigen Entwurfs und sind nicht als Nachweis dieses Entwurfs geeignet.

## Historische Dokumentation

**Die folgenden Abschnitte dokumentieren den vorherigen Entwurf.** Insbesondere
Hausmasse, Innenaufteilung, Terrassen, Fenster, Treppen und Flaechen darin gelten
nicht mehr. Fuer den aktuellen Stand gelten der Abschnitt oben und die
Planungsannahmen in der Anwendung. Umgebungsmodelle bleiben weiterverwendet.

### Bisherige Bedienung

- KG, EG, OG und DG waehlen; Raeume im Plan oder in der Raumliste anklicken.
- 2D: Plus/Minus zoomt; auf freier Zeichenflaeche ziehen verschiebt den vergroesserten
  Plan. Der Rahmenknopf setzt die Ansicht zurueck. Download exportiert das aktuelle SVG.
  Der zusaetzliche Bild-Download exportiert die aktuelle Ansicht als PNG:
  Grundriss, Schnitt und Lageplan mit 3200 Pixeln an der langen Kante,
  weissem Hintergrund und eingebetteter Planschrift; 3D und Rundgang in
  aktueller Perspektive und Canvas-Aufloesung. Bedienelemente werden nicht exportiert.
- Mausrad ueber dem 2D-Plan oder Schnitt zoomt stufenlos wie in 3D, ohne Seitenscrollen.
- Hover bzw. Antippen zeigt Objektmasse: Moebel samt Hoehe/Aufstand, Wandteilstuecke
  mit Gesamtlaenge und Staerke, Tueren/Fenster mit Brüstung, Stufen/Podeste, Raeume,
  Terrasse, Lichtschaechte und Dachfenster. Bei zusammengesetzten Raeumen werden
  die beruehrte Teilflaeche und die gesamte Raumflaeche getrennt benannt.
- Massband: zwei Punkte setzen, weitere Messungen bleiben stehen. Ecken fangen
  innerhalb von 8 Bildschirmpixeln; Shift sperrt die Achse. Escape bricht den
  begonnenen Strich ab, Papierkorb/Delete loescht. SVG-Export enthaelt Messlinien.
  Messungen gelten fuer den aktuellen Plan und werden bei Geschosswechsel
  oder Zuruecksetzen geloescht. Anzeige bis auf Modellmillimeter, keine Vermessung.
- Scherensymbol: Gebaeudeschnitt Nord-Sued oder West-Ost. Schieberegler versetzt die
  Schnittlage. Angezeigt werden nur geschnittene Bauteile, Geschosskoten, lichte
  Hoehen, Dachpaket und Dachfenster. Hover zeigt die lokale Dachhoehe, Bauteiltitel
  enthalten Hoehen und Laengen. Auch hier gibt es ein freies Zweipunkt-Massband.
  Achs-/Schnittlagenwechsel loescht Schnittmessungen. Kein baurechtlicher Nachweis.
- 3D: Ziehen dreht, Mausrad zoomt, rechte Maustaste verschiebt. Ohne Dach wird das
  ausgewaehlte Geschoss mit voller Wandhoehe gezeigt. Das Mauer-Symbol schaltet
  optional auf 1,05 m hohe Schnittwaende um. Dach einschalten
  zeigt das gesamte Gebaeude mit voller Wandhoehe und Satteldach.
- Rundgang: WASD oder Pfeiltasten bewegen; Mausziehen aendert die Blickrichtung.
  Am Handy: Joystick zum Gehen, ein Finger zum Umsehen. Zwei Finger zoomen
  stufenlos um ihren gemeinsamen Mittelpunkt und verschieben den Blick. Der
  Bildwinkel (30–85 Grad) aendert sich, nicht die Spielerposition. 1× setzt
  den Bildwinkel zurueck; die aktuelle Kamera gilt auch fuer den Fotomodus.
  Ausserhalb des Grundstuecks traegt eine unendliche Physikebene auf Gelaendehoehe.
  Lokales Bodennetz mit Aussparungen fuer beide Haeuser und Lichtschachte;
  Keller und Treppen bleiben frei. Die sichtbare Umgebung wird nicht vergroessert.
  Der Mauszeigerknopf aktiviert optional Pointer Lock; Escape gibt die Maus frei.
  E bzw. der Tuerknopf schaltet die naechste Tuer innerhalb von 2,1 m um.
  Mausrad am Fadenkreuz: hoch oeffnet, herunter schliesst die avisierte Tuer bzw.
  das Fenster prozentual, bis 3 m Entfernung. Auch die freie Oeffnung bleibt bei
  geoeffnetem Fluegel anvisierbar. Waende verdecken Ziele. Trackpad-Pinch bzw.
  Strg+Mausrad zoomt dagegen den Bildwinkel.
  Tueren starten offen und sind physisch kollidierend; die Hebeschiebetuer ist verglast.
  Geschlossene Tueren blockieren, geoeffnete geben nur die reale Oeffnung frei.
  Oeffnen oder Schliessen durch den eigenen Koerper wird verhindert.
- Szene: Tueren und oeffenbare Fenster direkt anklicken zum Oeffnen/Schliessen.
  Im Rundgang stellt das Mausrad die avisierte Oeffnung stufenweise ein.
  Fassadenfenster schwenken nach innen, Dachfenster schwingen um die mittlere
  Achse modellhaft bis 36 Grad, mit der unteren Fluegelhaelfte nach innen.
  Die EG-Hebeschiebetuer hebt geringfuegig an und verschiebt sich im Osthaus bis
  1,20 m, im Westhaus bis 1,50 m vor das
  Festfeld. Festverglasungen bleiben fest. 2D zeigt das statische Oeffnungsschema,
  keine Live-Fluegelstellungen. Der Schwenkweg wird immer gegen
  den Spieler geprueft; das ist kein vollstaendiger Beschlag-/Moebelkollisionsnachweis.
- Szene: Uhrzeit und drei Vergleichstage veraendern den Sonnenstand ohne Kamerasprung.
  Neun Putz-, sechs Dach-, sieben Rahmenfarben und acht Fassadenkompositionen sind frei kombinierbar.
  Bei eingeschaltetem Dach zoomt das Haussymbol zur Fassade; Ansicht zuruecksetzen
  zeigt wieder das ganze Grundstueck. Elf Holztoene und sechs echte 3D-Profile sind waehlbar;
  das L-Vordach folgt dem Holzton auch bei reiner Putzfassade.
  Standard fuer beide Haelften: Rahmen Eiche (3. Farbe), Putz Muschelweiss
  (4. Farbe), Holz Eiche hell (4. Ton). Terrassentuer, Fenster und feste
  Verglasungen bleiben transparent; Innentueren sind deckend.
- Szene / Haushaelfte: Putz, Dach, Rahmen, Holzton, Profil und Bekleidungsfelder
  fuer Ost und West unabhaengig einstellen. Beide Haelften sind voll eingerichtet.
- Szene / Raumbeleuchtung: Haushaelfte und Geschoss waehlen; Deckenleuchten
  raumweise oder fuer das ganze Geschoss schalten. Treppe und Partylicht sind eigene
  Schaltkreise. Schalter bleiben bei Ansichtswechseln erhalten und werden im Szenenentwurf gespeichert.
  Anfangs ist nur das KG beleuchtet. Die Uhrzeit umfasst auch die ganze Nacht.
- Szene / Beleuchtungsmodus: Raumlicht verwendet Leuchten, Schatten und
  angenaehertes Reflexionslicht. Global stellt die fruehere helle Aufhellung
  mit Geschoss-Fuelllichtern im Rundgang wieder her und ist beim Start
  standardmaessig aktiv. Raumleuchten und ihre
  Reflexionswirkung pausieren dabei. Ihre Schalterstaende bleiben erhalten,
  auch beim Geschosswechsel; der Moduswechsel versetzt die Kamera nicht.
  Ein Raum- oder Geschosslichtschalter aktiviert automatisch wieder Raumlicht,
  damit die Schaltaktion nicht durch den globalen Modus wirkungslos bleibt.
- Nachbarschaft und Garten/Hecke/Zaun sind getrennt abschaltbar. Sie erscheinen in
  Gesamtmodell, Rundgang und Kelleransicht. Die 2D-Zeichnung zeigt weiter Haus Ost.
- Im KG startet das Gelaende transparent. Das Szenenmenue schaltet die Transparenz um.
- Touch: Pfeiltasten gedrueckt halten, auf der Szene ziehen zum Umsehen.
- Raeume & Flaechen oeffnet die Seitenleiste auf schmalen Bildschirmen.
- Raum betreten und die Geschosstasten setzen einen neuen Einstiegspunkt.
  Das kleine Geschossfeld im Rundgang zeigt das tatsaechlich erreichte Geschoss;
  Seitenleiste und Geschossauswahl bleiben beim ausgewaehlten Einstieg.
- DG-Traufstreifen unter 1,20 m sind durch geschlossene Waende abgetrennt und
  nicht als Raumflaeche gerechnet. Kein separater Dachstauraum.
- Nur ein geometrischer Hauptentwurf mit kompakter U-Wendeltreppe, keine
  Vergleichsgrundrisse. Benannte Szenenentwuerfe speichern die Gestaltung und
  Szenenoptionen; beim Neuladen gilt der zuletzt gespeicherte Stand. Kein CAD-Editor.

## Entwurf

### Verbindlichkeit der Hoehen

Die Hoehen sind zentral in `src/model.ts` hinterlegt und werden von Schnitt,
3D, Treppen, Massanzeigen und Beleuchtung gemeinsam verwendet. Planungsannahmen
fuer Holzfertigbau, keine garantierten Hersteller-Standardmasse oder KfW-40-Nachweise:

| Bezug ab FFB EG | Modellmass |
| --- | --- |
| FFB KG / EG / OG / DG | -2,74 / 0,00 / +3,00 / +6,00 m |
| Lichte Hoehe KG / EG und OG | 2,40 / 2,65 m |
| Kellerdecke / beide Holzdecken gesamt | 34 / 35 cm |
| Freie Aussenwaende / Haustrennwand-Platzbedarf | 38 / 40 cm |
| Dach normal / vertikal bei 35 Grad | 35 / 42,727 cm |
| Innenknie ueber FFB DG / absolute UK innen | 0,50 / +6,50 m |
| Aussenkante Wand / UK Dachpaket | +6,234 m |
| Aussenkante Wand / OK Dachflaeche | +6,661 m |
| First innen (UK Verkleidung) | +9,735 m |
| First Dachflaeche / OK Firstabschluss | +10,162 / +10,232 m |
| OK Gelaende / Urgelaende, eben angenommen | -0,20 m |
| OK Firstabschluss ueber angenommenem Gelaende | 10,432 m |

Die rund +6,66 m an der Aussenwand beziehen sich auf die OBERSEITE der
Dachflaeche, nicht auf die Unterseite des gesamten Dachpakets. Von innen nach
aussen faellt die Dachunterseite ueber 38 cm Wandstaerke um rund 26,6 cm ab.
Firstabschluss: 7 cm zusaetzlicher, schematisch modellierter Zuschlag, kein
Produktmass. Die 35-cm-Pakete muessen alle genannten Schichten einschliesslich
Schallschutz, Installation, Bodenbelag bzw. Dachdeckung aufnehmen. Hersteller
kann groessere Dicken benoetigen; vor Festlegung bestaetigen lassen. Wandaufbau
mit Putz/Traegerdaemmung, gedaemmtem Holzstaender, Installation und Beplankung
ist nur ein Konzept. Energiebilanz, Feuchte-, Brand- und Schallschutz sind offen.
Keller-Aussenhuelle schematisch 38 cm gesamt, nicht als Holzbau festgelegt;
Beton, Perimeterdaemmung, Abdichtung und 30 cm Boden-/Fundamentpaket unbemessen.
Aussenmasse und Hauspositionen bleiben unveraendert; lichte Flaechen werden kleiner.

**3 m Grenzabstand sind keine baurechtliche Freigabe.**
[Art. 6 BayBO](https://www.gesetze-bayern.de/Content/Document/BayBO-6), abgerufen
am 15.09.2026 (Fassung gueltig ab 01.05.2026), bemisst H ab massgeblicher
Gelaendeoberflaeche; bei 35 Grad kommt an der Traufe ein Drittel der Dachhoehe
hinzu. Grundregel 0,4 H, mindestens 3 m; oertliche Satzungen koennen abweichen.
Reines Rechenbeispiel mit obigen Annahmen und Firstzuschlag:
H = 6,661 + 0,20 + (10,232 - 6,661) / 3 = 8,052 m,
0,4 H = rund 3,22 m. Schon dies liegt ueber 3 m. Kein grundstuecksbezogener
Abstandsflaechennachweis; insbesondere Giebelseiten separat berechnen.
Vor Hausbestellung: Hersteller-Schnitt mit maximalen Gesamtaufbauten und
OK First, vermessenes massgebliches Gelaende, oertliche Satzungen/Bebauungsplan,
Baugrenzen, Giebelflaechen und Doppelhausanschluss fachlich zusammen pruefen.
Die Grundstuecksabstaende werden nicht automatisch mit zunehmender Hoehe vergroessert.

### EG-Suedfenster Osthaus

Die Schiebeanlage sitzt am Ostrand: 2,40 x 2,35 m, davon je 1,20 m Schiebefluegel
und Festfeld. Sie reicht von x = 4,220 bis 6,620 m. In der Ostwand schliesst sich
eine 0,70 x 2,35 m grosse Festverglasung bei z = 8,920 bis 9,620 m an.
Der 38-cm-Eckpfosten bleibt bestehen; keine stuetzenlose Glasecke.
Das westliche Sued-Festfeld ist auf 1,05 x 2,35 m verkleinert und beginnt bei
x = 2,60 m. Alle drei Glasbereiche sind bodentief mit gleicher Oberkante.
Die Terrassensitzgruppe im Osten ist um 65 cm nach Sueden versetzt, damit vor
dem neuen Ausgang ein 1 m tiefer Vorbereich frei bleibt. Terrassengroesse unveraendert.
Das Westhaus behaelt die bisherige Fensteraufteilung. Masse sind Modellmasse;
Eckstatik, Stuerze, Anschlussdetails und tatsaechliche lichte Durchgangsbreite
sind durch Fachplanung und den gewaehlten Hebeschiebetuer-Hersteller zu pruefen.

### Beleuchtung

Alle Raeume beider Haushaelften haben sichtbare Deckenleuchten, auch ohne
Moeblierung. Im DG folgen die Gehaeuse der Dachschraege. Das Wohnzimmer hat
drei Lichtpunkte; Wohnraeume warmweisses, Baeder und Nebenraeume neutraleres Licht.
Die Quellen haben quadratischen Entfernungsabfall und werfen Schatten an
Waenden, Decken und Moebeln. An der westlichen Treppenwand jedes Geschosses
sitzt eine kompakte 600-lm-Wandleuchte mit eigenem Treppen-Schaltkreis.
Partyspots sind getrennt vom normalen Raumlicht. Im Modus Raumlicht
entfallen die bisherigen unsichtbaren Geschoss-Fuelllichter. Sonne und
gerichtetes Himmelslicht sind abgeschattet; ein schwaches Restlicht verhindert
vollkommen schwarze Flaechen. Zusaetzliches diffuses Himmelslicht hellt die
Aussenflaechen einschliesslich Nachbarhaeusern auch auf der Schattenseite auf.
Es folgt dem Sonnenstand und der Flaechenausrichtung, ohne geschlossene
Innenraeume oder den Keller global aufzuhellen. Die Himmelsabschattung durch
Nachbarn, Vegetation und Vordaecher wird fuer diesen diffusen Anteil nur
vereinfacht angenaehert, nicht physikalisch integriert.
Sonnen- und Himmelslicht entfallen nachts.

Im Modus Raumlicht werden nur die kuenstlichen Lichtquellen des betrachteten
Geschosses beider Haelften ausgewertet. Im Rundgang folgt dies automatisch
dem erreichten Geschoss. Schalterstaende und leuchtende Diffusoren bleiben
in anderen Geschossen erhalten, beleuchten dort aber nicht die Umgebung.
Viele gleichzeitig eingeschaltete Quellen koennen den ersten Bildaufbau
insbesondere bei Software-Rendering verlangsamen.

Zusaetzliches diffuses Reflexionslicht ist an den jeweiligen Raum-Schalter
gekoppelt und auf dessen Raumvolumen begrenzt, fuer Ost und West unabhaengig.
Decken erhalten mehr warmes Boden-Reflexionslicht, Waende etwas weniger;
Materialfarbe und Oberflaechenausrichtung bleiben beruecksichtigt. Keine
zusaetzlichen Schattenkarten fuer diese Naeherung. Nicht als echter
Lichttransport, Spiegelreflexion oder moebelgenaue indirekte Verschattung
berechnet. Zusaetzliches neutrales, indirektes Tageslicht bleibt auch bei
ausgeschalteten Leuchten aktiv: Fassadenfenster, Terrassenverglasung und
Dachfenster werden ihren Raeumen zugeordnet. Die Aufhellung richtet sich
nach Glasflaeche relativ zur Raumflaeche und nimmt mit der Entfernung zum
flaechengewichteten Fenstermittelpunkt ab. Beide Haushaelften und alle
Geschosse erhalten diesen Anteil unabhaengig vom aktiven Lampengeschoss.
Lichtschaechte im KG lassen nur einen stark reduzierten Anteil zu;
fensterlose Raeume erhalten keinen eigenen Tageslichtanteil. Nachts und
im globalen Vergleichsmodus entfaellt diese Aufhellung.
Dies ist eine Raum-Naeherung ohne berechnete Mehrfachreflexionen,
indirekte Moebelschatten oder Lichtweitergabe durch Innentueren. Fenster-
und Nachbarverschattung beeinflussen weiterhin das direkte Sonnenlicht,
nicht den hier geschaetzten diffusen Innenraumanteil. Keine
photometrisch kalibrierten Leuchtendaten. Das schwache Restlicht ist eine
Darstellungshilfe. Global ist eine bewusst gleichmaessig helle Entwurfsansicht.
Fuer Tageslicht im Innenraum
den Rundgang mit geschlossener Gebaeudehuelle verwenden: die offene
Geschossansicht laesst zusaetzlich Licht von oben einfallen. Kein Lux-,
Belichtungs- oder Elektroplanungsnachweis.

### Nachbarhaus Nr. 8

Das oestliche Nachbarhaus Nr. 8 ist anhand der bereitgestellten
Ansichten als eigenes schematisches Umgebungsmodell angelegt.
Heller zweigeschossiger Baukoerper, graues Satteldach mit Ost-West-First,
geschlossene Giebel, Dachfenster, langer Suedbalkon und westlich unmittelbar
angebaute niedrige Flachdachgarage mit suedlicher Zufahrt und Vorgarten. Der geschlossene
Garagenkoerper endet zur Strasse frueher: ca. 7,5 m Tiefe nach Abgleich der
[ALKIS-Parzellarkarte 2026](https://geoportal.bayern.de/geoportalbayern/details-suche?0=&resId=07717fda-b304-4a41-8a5a-444217e378f2)
mit dem [amtlichen Luftbild](https://geodatenonline.bayern.de/geodatenonline/seiten/wms_dop20cm) vom 13.06.2025.
Eine davon getrennte, ca. 2,7 m tiefe duenne Dachplatte deutet das moegliche
Vordach an, ohne seitliche Waende oder erfundene Stuetzen. Der Aussenanlagenplan
zeigt nur dessen vermutete Dachkante gestrichelt. Die Einfahrt beginnt am
zurueckgesetzten Garagentor. Kein vermessener Bestand.
Die verzerrte Fotogrammetrie ist nicht als Fassadentextur uebernommen.
Der uns zugewandte Westgiebel zeigt entsprechend der Detailaufnahme ein
oberes Fenster und zwei unterschiedlich grosse Fenster ueber der Garage.
Rahmen, aussenliegende Scheiben und Fensterbaenke sind separat modelliert;
Abmessungen und Hoehen sind aus dem Bild geschaetzt.

Schematische Modellmasse: Haus ca. 10,7 x 8,8 m, Traufe weiterhin 5,50 m
ueber Gelaende; Garage mit angepasster Breite bis direkt an die Ostgrenze,
Hoehe 2,60 m. Die lokale Dachneigung
38 Grad wird mit dem Grundriss transformiert. Lage, Orientierung und Grundflaeche
sind angenaehert. Fensteraufteilung,
Balkondetails, Dachaufbauten und Vegetation sind angenaehert. Ohne vermessene
Bestandsmasse ist dies kein belastbarer Abstands- oder Verschattungsnachweis.
Das bestehende Haus und die Garage auf dem vorhandenen Grundstueck werden nicht
modelliert: Dort bleibt ausschliesslich der geplante Doppelhausentwurf.
Weiter entfernte Nachbarhaeuser bleiben schematisch; Dachanschluesse haben
den gleichen Gelaendebezug wie die Hauskoerper und geschlossene Untersichten.

### Direkte Nachbarn Nr. 12, 50 und 52

Die drei Platzhalter fuer Nr. 12, 50 und 52 sind durch eigenstaendige,
an den bereitgestellten Ansichten orientierte
Modelle ersetzt. Dachkoerper sind geschlossen; Dachfenster, Ziegelreihen,
Schornsteine, Rinnen, Fallrohre, Fassadenfenster und Terrassen sind modelliert.

| Haus | Schematischer Hauskoerper, ca. | Traufe / lokale Dachneigung | Markante Merkmale |
| --- | --- | --- | --- |
| Nr. 12 | 12,5 x 9,2 m | 5,10 m / 34 Grad | Graubraunes Walmdach, oestliche Garage, Hoehe 2,60 m, dunkellaubiger Baum im rueckwaertigen Garten |
| Hallerstrasse 50 | 12,3 x 9,8 m | 5,25 m / 39 Grad | Rotes Satteldach, Suedbalkon, niedriger Ostanbau, Hoehe 2,75 m, fuenf Solarmodule |
| Hallerstrasse 52 | 11,5 x 9,8 m | 5,20 m / 36 Grad | Heller Putz, graubraunes Satteldach, westliche Zufahrt, Suedterrasse und Garten |

Nr. 12 ist von An der Roeth erschlossen; Nr. 50 und 52 haben noerdliche Zufahrten.
Die Modellgeometrie bleibt ausserhalb des eigenen Grundstuecks.
Nachbargrenzen sind nicht neu vermessen oder verbindlich rekonstruiert.
Alle genannten Masse, Dachformen, Fensteraufteilungen, Solarfeld- und
Gartendetails sind Bildschaetzungen, keine gesicherten Bestandsangaben.
Der geplante Doppelhausentwurf bleibt unveraendert. Die Umgebungsmodelle folgen
dem Schalter Nachbarschaft.

Die Umgebungsbaeume haben leicht unregelmaessige, gegliederte Laubkronen,
dezente Farbvariation und verjuengte Astgabeln. Ihre Verteilung folgt jetzt
urspruenglich 48 abgelesenen Kronen-/Gehoelzflaechen im bereitgestellten Draufblick
(995 x 720 Pixel), statt automatisch gesetzten Einzelbaeumen. Drei Dachpunkte
an Nr. 12, 50 und 8 registrieren das Bild auf die bestehende Lagebasis.
Kronenmitten und zwei Radien bestimmen Standort und Ausdehnung; die grosse
dunkle Krone nordwestlich, der niedrigere noerdliche Gehoelzstreifen und die
Gruppen in den gegenueberliegenden Gaerten sind separat erfasst.
Die neueren Detailaufnahmen verfeinern die Vorgaerten von Nr. 8 und den
gegenueberliegenden Doppelhaeusern Nr. 9 und 11: Fuenf grobe Kronen sind durch
20 kleinere, unterschiedlich hohe Laub-/Strauchgruppen ersetzt (insgesamt
63 Kronengruppen). Unregelmaessige Beete lassen die Hauszugaenge frei;
helle, dunkelgruene und roetliche Kronen folgen den sichtbaren Farbgruppen.
Alle anderen Kronen behalten ihre Positionen und prozeduralen Formen.
Dies ist keine exakte Baumzaehlung: zusammenhaengende Kronen koennen mehrere
Staemme verdecken, Schraegansicht und Schatten erschweren die Ablesung.
Hoehen, Baumarten und Kronenmasse sind geschaetzt, nicht vermessen; natuerliche
Kronenueberhaenge ueber Modellgrenzen sind moeglich. Alle erfassten
Kronenmittelpunkte liegen ausserhalb unseres Grundstuecks. Dessen vier
Gartenbaeume und uebrige Bepflanzung bleiben unveraendert. Instanzierte
Laubgruppen begrenzen den Detailaufwand ohne einzelne Blaetter zu simulieren.

Nutzerkorrektur: Die Garage von Nr. 8 steht unmittelbar an unserem oestlichen
Grenzzaun, die Garage von Nr. 12 unmittelbar an unserem westlichen Grenzzaun.
Ihre grundstuecksseitigen Waende folgen innerhalb der jeweiligen Baukoerper
der Grenzlinie. Bei Nr. 8 laeuft im vorderen Abschnitt nur die mutmassliche
Dachkante weiter. Hausanschluesse und Wohnhauspositionen bleiben erhalten;
die Garagengrundrisse sind leicht trapezfoermig. Laenge, Hoehe und
Konstruktion sind Bildannahmen.

### Umfeld und suedliche Strassenseite

Das Umfeldmodell ist eine schematische Entwurfsumgebung. Hauspositionen,
Stellplaetze und Strassenverlaeufe sind angenaehert; es ist keine amtliche
Georeferenzierung und kein vermessener Abstands- oder Verschattungsnachweis.
Pixelablesung und Gebaeudevereinfachung begrenzen die Genauigkeit.

Mehrere schematische Nachbargebaeude und beide geknickten Strassenkanten
ersetzen die gleichmaessigen Platzhalter. Suedlich stehen nun die Paare
19/17, 15/13, 11b/11a, 9b/9a, das Einzelhaus 7 und 5a/5 mit Nebengebaeuden.
Nr. 4 und 6 sind ebenfalls getrennt angeschlossene Baukoerper. Kleine Erker,
Rueckspruenge und die getrennten Teile des Anbaus von Nr. 50 bleiben vereinfacht.
Grundstuecksgrenzen sind Bodenlinien, keine behaupteten vorhandenen Zaunanlagen.
Altbestand und Garage unter dem Marker werden weiterhin nicht dargestellt.

Die zusaetzliche Vogelperspektive dient der vorlaeufigen Zuordnung von Farben
und Hoehen: 9a/9b mit niedrigerem roten Dach (Traufe 5,1 m, 30 Grad),
11a/11b mit grauem Dach (5,6 m, 40 Grad), 13/15 mit grauem Dach und Gauben
(5,4 m, 42 Grad), 17/19 mit rotbraunem Dach (5,6 m, 38 Grad),
Nr. 7 mit hoeherem grauem Dach, drei Gauben und Dachfenstern (5,9 m, 42 Grad).
Helle weissliche Fassaden, Fenster, Rinnen und Schornsteine sind angenaehert.
Diese Hausnummernzuordnung, Gaubenzahlen, Dachformen und Meterwerte sind
Bildinterpretationen, keine gesicherten Bestandsdaten. Nicht deutlich sichtbare
Gebaeude bleiben schematisch; die weiter entfernte Flachdachreihe ist nicht erfasst.

Der Aussenanlagenplan zeigt dieselben Hausumrisse wie 3D. Nachbarobjekte lassen
sich auswaehlen und mit dem vorhandenen Massband an Haus- und Gebaeudeecken
messen. Angezeigte Nachbarmasse sind schematische Modellmasse und nicht vermessen.

### Parken und Garten

Je Terrasse 5,00 x 3,00 m Hauptflaeche und ein Ruecklauf von 0,75 x 1,50 m
ums aeussere Hauseck: zusammen 16,125 m2 statt zuvor 18 m2. Ost liegt die
Hauptflaeche bei x=2,75 bis 7,75 m, z=10 bis 13 m; der Ruecklauf bei
x=7,00 bis 7,75 m, z=8,50 bis 10 m. West gespiegelt mit 1,20 m Suedversatz.
Die seitlichen Lichtschaechte bleiben frei. Grundriss, Messobjekte, Aussenplan,
3D-Dielen und Moeblierung verwenden dieselben Terrassendaten.

Je Haushaelfte zwei unabhaengig von An der Roeth erreichbare Stellplaetze:
ein Holzcarport aussen im Suedosten bzw. Suedwesten und ein offener Platz
daneben zur Gartenmitte. Keine hintereinander blockierten Stellplaetze.
Carport-Aussenmass 3,00 x 6,00 m, vier 16-cm-Pfosten, lichte Breite 2,68 m;
beide Stellflaechen jeweils mindestens 2,50 x 5,00 m frei von Pfosten.
Die ueberdachte Stellflaeche liegt 0,125 m von der Zaunkante und 0,375 m von
der Lamellenwand entfernt; der Wagen steht mittig darauf, also 0,125 m zur
Zaunseite versetzt.
Die Dachkante haelt genau 3,00 m kuerzesten senkrechten Abstand zur schraegen
Suedgrenze. Dies war bereits fuer beide Carports erreicht; die Carport- und
Tonnengruppen wurden deshalb nicht weiter zur Strasse verschoben.
Der offene Stellplatz ist 5,00 m lang, mit mindestens 0,45 m Vorflaeche in
Fahrtrichtung bis zur Suedgrenze. Wegen der schraegen Grenze ist die Vorflaeche
an der anderen Kante etwas laenger. Zwischen den beiden liegt ein 0,90 m
breiter Fuss-/Fahrradweg; auch der Hausweg hat 0,90 m Anschlussbreite.
Beide Carports, Stellplaetze, Zufahrten und Seitenwege sind parallel zur
jeweiligen aeusseren Zaunlinie gedreht; die aeussere Carportkante liegt
jeweils 18 cm innerhalb der Grenze.
Die aeusseren Nachbargrenzen bleiben unueberschritten; keine Bauteilueberstaende.

Schlankes Pultdach mit 3 Grad Neigung (rund 5,2 Prozent), standardmaessig ohne Begruenung: anthrazitgraues,
beschichtetes Stahlprofilblech auf sichtbarem Holztragwerk, seitliche
Abschlussbleche. Rund 31,5 cm Hoehenunterschied auf 6 m; niedrige Dachunterkante
hinten bei Modellhoehe 2,50 m, hohe Einfahrt vorne bei 2,81 m (Gelaende -0,14 m).
Rueckwaertige Rinne mit Fallrohr innerhalb der eigenen Grundflaeche;
kein freier Wasserablauf zum Nachbarn oder auf die Strasse vorgesehen.
Das ist ein preisbewusstes Materialkonzept, kein kalkuliertes Angebot oder
Lebensdauerversprechen. 3 Grad ist eine uebliche Mindestneigung fuer Trapezblech
ohne Querstoss; konkretes Profil, Ueberlappungen und Dichtungen nach Herstellervorgaben
auswaehlen; Korrosionsschutz, Befestigung, Kondensatschutz/Belueftung,
Schall bei Regen und Regenwasseranschluss sind noch auszuarbeiten.
Alternativ lassen sich beide Carports gemeinsam auf ein bepflanztes Gruendach
umschalten: sichtbare Substratschicht, umlaufender Kiesstreifen, Randprofile,
dreidimensionale Sedumrosetten in unterschiedlichen Toenen und einzelne Blueten.
Der Aufbau folgt derselben Dachneigung; die Blechprofilrippen sind dabei verdeckt.
Schematische extensive Begruenung, kein gepruefter Systemaufbau: zusaetzliche
Nasslast, Tragwerk, wurzelfeste Abdichtung, Drainage, Schubsicherung und
Entwaesserungsanschluss muessen fachlich geplant werden.
Offene Einfahrt, geschlossene Holzrueckwand, Zaunseite offen (dort steht die
Nachbargarage). Zur Gartenseite eine durchgehende vertikale Lamellenwand zwischen
den Pfosten: 6 x 6 cm Holzlamellen im 10-cm-Raster (4 cm Fugen), 6,5 cm ueber dem
Belag beginnend und bis unter den geneigten Randtraeger reichend, im Holzton der
Fassade. Frontal bleibt sie zu 40 Prozent offen und belueftet; ab etwa 34 Grad
Schraegsicht schliessen sich die Fugen optisch, sodass vom Wohnzimmer und von der
Terrasse aus das Auto verdeckt ist. Zwischen Karosserie und Lamellen bleiben rund
0,67 m, zur Zaunseite rund 0,66 m bis zur Grenze: Tueren lassen sich bis zur ersten
Raste oeffnen, ein volles Aufschwenken braeuchte einen breiteren Carport. Das
fruehere kurze Lamellenfeld an der Zaunseite ist entfernt. Die Lamellenwand
kollidiert im Rundgang als durchgehende Flaeche.
Dahinter je eine Tonnenflaeche 2,25 x 0,90 m fuer Kompost, Restmuell und Papier:
drei schematische 240-l-Tonnen mit je 60 x 75 cm Grundflaeche. Separate
Bedienflaeche 0,90 m tief auf der Nordseite, ueber den Seitenweg erreichbar;
konkrete Tonnenabmessungen beim Entsorger pruefen. Keine Einengung der Stellflaeche.
Holztoene folgen Ost und West getrennt der Hausfassade. Darstellung in 3D
mit Dach sowie im Rundgang. Rueckwaende, Pfosten und Tonnen kollidieren.

Der Baum-Reiter oeffnet den separaten 2D-Aussenanlagenplan fuer beide Haelften:
Hauskoerper, Terrassen, Carports, Stellplaetze, Wege, Tonnen und Zaunabschnitte
mit echten Kantenmassen, Aussparungen der Einfahrten und 3-m-Suedabstand.
Objekte auswaehlen fuer Detailmasse; Bemaßung, Zoom, Verschieben, freies Massband
mit Eckfang und SVG-Export sind vorhanden. Der Export heisst
Hausentwurf-Aussenanlagen.svg. Die 2D-Geometrie stammt aus denselben Daten wie 3D;
Masse beider Parkbereiche werden entlang gedrehter Kanten statt an
achsparallelen Boxen gemessen. Auswahl- und Tastaturfokuskonturen bleiben
2 Bildschirmpixel breit, ohne vergroesserte native SVG-Fokusringe.
Rasenfugen-Fahrspuren statt vollflaechig gepflasterter Zufahrt, gruene
Zwischenstreifen und durchlaessige Stellflaechen; der breite mittlere
Suedgarten bleibt zusammenhaengend. Keine dekorativen Autos im Gartenmodell.
Durchlaessige Belaege sind trotzdem befestigte Flaechen und erfordern einen
geeigneten Unterbau. Statik (Schnee- und Windlast), Punktfundamente, Entwaesserung,
Bordsteinabsenkung, Sichtfelder und die zulaessige Grenzbebauung sind fachlich
und baurechtlich zu pruefen. Die Masse sind Entwurfsvorgaben, kein
Genehmigungs- oder Stellplatzsatzungsnachweis.

| Ebene | Verteilung | Lichte Modellflaechen, gerundet |
| --- | --- | --- |
| EG | Rechteckiges Dusch-WC, Diele inkl. offener Schwelle, offener Wohn-/Koch-/Essbereich | 3,1 / 8,8 / 39,4 m2 |
| OG | Bad mit Duschnische, Kind Nordost, Kind Sued, Abstellkammer, 1,05-m-Flur | 9,9 / 15,4 / 18,0 / 2,3 / 3,6 m2 |
| DG | Eltern/Ankleide, Gaeste/Arbeit, Flur inkl. Nische | Bodenflaechen 19,5 / 14,4 / 2,5 m2; hoehengewichtet 16,4 / 11,6 / 2,5 m2 |
| KG | Technik, Waschen/Lager, Kinderpartyraum, Flur inkl. Nische | Nutzflaechen 11,9 / 10,0 / 24,9 / 3,3 m2 |

Im Ost-Carport steht ein grob modellierter grauer Seat Leon ST, mittig auf der
markierten Stellflaeche und vorwaerts eingeparkt: Front zur Rueckwand, Heck zur suedlichen Einfahrt.
Abmessungen aus der bereitgestellten Zeichnung:
4,642 m Laenge, 1,799 m Karosseriebreite ohne Spiegel, 1,991 m mit Spiegeln,
1,448 m Hoehe und 2,686 m Radstand. Form und Farbe orientieren sich schematisch
am Fahrzeugfoto; Foto und Masszeichnung zeigen unterschiedliche Modellgenerationen.
Zwischen Spiegeln und Lamellenwand bleiben rund 57 cm, zwischen Karosserie und
Lamellen rund 67 cm; das ist kein Nachweis fuer voll geoeffnete Tueren. Ein Klick oder Antippen des Autos
laesst es gerade rueckwaerts auf die suedliche Fahrbahn rollen; erneutes Anklicken
faehrt es vorwaerts auf denselben Carportplatz zurueck. Waehrend der Fahrt kann
die Richtung erneut umgekehrt werden. Raeder und Schatten bewegen sich mit.
Die Aussenansicht zoomt bei Bedarf etwas heraus, damit der Wagen anklickbar bleibt.
Bei reduzierter Bewegung wird direkt zwischen den Positionen gewechselt.
Die Parkposition gilt fuer die aktuelle 3D-Szene und wird beim Neuaufbau zurueckgesetzt.
Reine Anschauungsanimation ohne Verkehrsmodell, Fahrzeugkollision oder bewegliche
Tueren; das Auto steht draussen quer zur Fahrbahn, keine Schleppkurvenpruefung.

Die kompakte U-Wendeltreppe orientiert sich an der annahernd quadratischen
Herstellerreferenz: Kern 2,10 x 2,20 m bei x=0,40..2,50 und z=3,10..5,30 m.
Sie wurde gegenueber der mittigen Testposition genau 80 cm nach Norden verschoben.
An- und Austritt zeigen nach Osten. 16 Steigungen, nominell 90 cm Laufbreite,
acht direkt aufeinanderfolgende Wendelstufen, kein gerader Mittellauf.
Die Zwischenwaende und Einbauschraenke der bisherigen Nische sind entfernt.
Auch die Bodenfuellung entfaellt oberhalb des Kellers: offenes Treppenauge,
4,62 m2 Deckenaussparung, mit 1 m hohem Gelaender am Flurrand.
Keine gepruefte Hersteller- oder Ausfuehrungsgeometrie. Huellrechteck-Ersparnis
ist kein Wohnflaechengewinn; Wandflaechen werden nicht als Raumflaeche gezaehlt.
Aussenhuelle 7 x 10 m und Wandstaerken bleiben unveraendert. Der Verteiler ist
95 cm licht breit; im OG reicht er bis z=6,96 m zu Suedzimmer und offener Leseecke.
Prioritaeten: ausgeglichene Kinderzimmer, offene Leseecke, kompaktes Bad,
Familienwohnen mit Bestandsmoebeln sowie Eltern/Ankleide und Gaeste/Arbeit.
Im EG liegt die 90-x-90-cm-Dusche jetzt im Suedwesten direkt an Haustrennwand
und Treppenwand: x=0,40..1,30,z=2,04..2,94 m. Die Duschbucht ist nur 90 cm
breit. Das Dusch-WC hat 3,996 m2, seinen Eingang im Norden an der Dielenseite
und WC sowie Waschbecken an der Nordwand. 90-cm-Tuer nach innen oeffnend.
Rechts neben der Dusche liegt eine offene Vorratsnische: x=1,46..2,66,
z=1,95..2,94 m, 120 x 99 cm bzw. 1,188 m2. Regal 25 cm tief an der Westwand,
92,5 cm freie Flaeche bis zur oestlichen Oeffnung. Zugang von der Kueche;
keine abgeschlossene oder separat belueftete Speisekammer. Der bisherige separate
Vorratshochschrank bleibt entfallen. Garderobe jetzt
176 x 56 x 240 cm in der 180 x 60 cm Eingangsnische, Front nach Norden zur Diele.
Die alte Nordwandgarderobe entfaellt, die Sitzbank bleibt. Raum-, Moebel- und Schwenkflaechen geometrisch sowie Zugaenge
in der Simulation geprueft, kein Barrierefreiheits- oder Sanitaernachweis.
Westliche Dielenwand bleibt bei z=1,79 m.
Oestliche 180 cm der Wand jetzt 60 cm suedlicher bei z=2,39 m,
Kuechenseite z=2,55 m. Ruecksprungwand 16 cm bei x=4,66..4,82 m.
Haustuer weiterhin um 35 statt etwa 20 cm
nach Norden auf z=0,75..1,75 m, damit sie nicht mit der Kuechenwand kollidiert.
Seitenlicht jetzt z=0,39..0,74 m, Vordach ab z=0. Anschluesse, schmale Pfeiler
und Tragwerk ungeprueft. Nur EG geaendert; Treppe und obere Geschosse unveraendert.
Wohnen/Kochen/Essen hat 38,4068 m2; Diele einschliesslich Schwelle 6,8716 m2.
Gegenueber der verworfenen 120-cm-Nische: Diele +0,36 m2, Wohnen -0,552 m2,
davon 0,192 m2 fuer die neue kurze Hochschrank-Rueckwand.
Der vollbreite Wohnbereich beginnt bei z=5,46 m. Das Regal folgt der Treppenwand;
Sofa und Couchtisch sind suedlich versetzt, Sideboard und TV unveraendert.
Der Keller hat drei Nutzraeume: Technik ueber die ganze Nordbreite (15,9 m2),
Waschen/Lager als Rechteck oestlich der Treppe (6,3 m2) und einen Hobbyraum ueber die ganze
suedliche Hausbreite. Als Kinderpartyraum eingerichtet: freie Tanzflaeche,
Sitzbank, niedriger Snacktisch und kleines Spielzeugregal am Rand. Diskokugel
mit 36 cm Durchmesser, Unterkante 1,95 m, drei dauerhaft leuchtende Farben
und langsam wandernde Lichtpunkte; kein Blitzen oder Stroboskop.
Reduzierte-Bewegung-Systemeinstellung stoppt die Animation. Moeblierung
schaltet auch die Partyausstattung. Deckenbefestigung, Elektroinstallation,
Lueftung und zulaessige Kellernutzung sind noch fachlich zu pruefen.
Kein separater Abstellraum.

Der Installationsschacht ist in allen vier Geschossen vollstaendig aus der
Planung entfernt, einschliesslich seiner Flaechenabzuege. Leitungsfuehrung und
erforderliche Installationsflaechen sind spaeter neu zu planen.
Das OG-Bad hat 9,9136 m2: Hauptbereich 3,31 x 2,56 m plus
120 x 120 cm bodengleiche Duschnische oben rechts. Hauptbreite fuer die
90-cm-Tuer nach Norden vom Flur beibehalten. Wanne 180 x 80 cm,
WC und 100-cm-Waschplatz. Gefaelle, Abdichtung und Leitungen ungeprueft.
Die Lesenische entfaellt. Direkt suedlich der unveraenderten Treppe liegt
eine querliegende Abstellkammer: 2,10 x 1,10 m licht, 2,31 m2,
90-cm-Tuer nach innen, 30 cm tiefes Stirnregal. Lueftung ungeprueft.
Kind Nordost 15,363 m2 mit 2,75 x 4,82 m Hauptflaeche und Nordfensternische.
Kind Sued 18,038 m2 als durchgehendes Rechteck 6,22 x 2,90 m.
Unterschied rund 2,7 m2; eine volle 3-x-4-m-Flaeche wird noch nicht erreicht.
Beide haben 90-x-200-cm-Bett, 140-x-60-cm-Schreibtisch und 160-cm-Schrank,
eigenen Flurzugang und je zwei Fenster (Nord/Ost beziehungsweise Sued/Ost).
Der Verteiler hat 3,633 m2. Keine Einbauschraenke oder Zwischenwaende im
Treppenauge; dessen offene Flaeche ist nicht Teil der Raumflaechen.
Beide EG-Treppenzugaenge sind 90 cm breit und deckenhoch offen,
ohne Tueren, Tuerkollisionen oder Sturz im Modell.
Abstand zur ersten Stufe, Podestbedarf, Kopffreiheit und Brandschutz der
offenen Geschossverbindung sind fachlich zu pruefen.

Im DG liegt die Wandmitte der Ost-West-Zimmertrennung auf der Firstlinie z=5 m.
Beide Raeume gehen unabhaengig vom Verteiler (2,09 m2) ab.
Er beginnt bei z=3,10 m. Der ehemalige noerdliche Flurbereich gehoert
zum Gaestezimmer; die ungenutzte obere Treppenantrittsseite ist geschlossen.
Der letzte Treppenaustritt bleibt frei zugaenglich, das Treppenauge offen.
Eltern/Ankleide: 19,7448 m2 Bodenflaeche, 16,6892 m2 hoehengewichtet.
Das Bett (180 x 200 cm) hat das Kopfteil zur Firstwand; westlich nur 43 cm,
oestlich 62 cm Platz. Der westliche Bettzugang ist in dieser Testvariante
eingeschraenkt. Am Fussende sinkt die Dachhoehe zum Rand des 60-cm-Streifens
auf etwa 1,82 m, in dessen Mitte liegt sie knapp ueber 2 m. Ankleide im Suedwesten.
Elterntuer bei z=5,30 m, nach Norden in den Verteiler oeffnend.
Gaeste/Arbeit: 14,3528 m2 Bodenflaeche, 11,2972 m2 hoehengewichtet.
140-x-200-cm-Gaesteschlafsofa im ausgezogenen Zustand, 60 cm Seiten- und
Fusszugang; 140-cm-Schreibtisch an der Firstwand, niedriger Stauraum im Nordwesten.
Kein Ausklappmechanismus simuliert. Zwei gleich grosse Ostgiebelfenster bleiben.
Nord- und Suedtraufstreifen unter 1,20 m sind mit 16 cm starken Waenden
geschlossen, ohne Tueren oder separat waehlbare Raeume. Raumseitige Wandkanten
bei z=1,525 m und z=8,475 m, lichte Hoehe dort etwa 1,31 m. Die 1,20-m-Linie
liegt jeweils auf der abgesperrten Wandseite. Abgetrennte Streifen und neue
Wandflaechen sind aus Grund- und Wohnflaechen entfernt. Dachfenster, Anschluesse,
Belichtung und Aufenthaltsraum-Eignung muessen fachlich geprueft werden.

EG: 1,30 m breiter, deckenhoher Durchgang (2,65 m) statt Dielentuer,
ohne Sturz im Modell; Tragwerk fachlich zu klaeren. Fliesen in Diele und Baedern,
Eichenparkett auch in den Fluren von KG/OG/DG. L-Sofa zum TV an der
Suedwand. Bestandssofa 250 cm lang, normale Tiefe 80 cm, Gesamttiefe an der
Recamiere 170 cm. Essbank an der Ostwand, drei Stuehle nur gegenueber.
Eiche-Sideboard 180 cm lang, 45 cm tief, 60 cm hoch; weisses Buecherregal mit
Schubladen 212 cm lang, 40 cm tief, 212 cm hoch, vor der geschlossenen Suedwand
der Treppe. Haustuer nach innen oeffnend, auch in der gespiegelten Westhaelfte.
Tuerhohes Seitenlicht am Eingang: 35 x 210 cm Festverglasung.
L-Vordach in Holz mit 120 cm Ausladung, 220 cm Laenge und Unterkante 235 cm;
16 cm Dachstaerke und 12 cm noerdliche Seitenwange. Konstruktion ungeprueft.

Kueche: zwei parallele Nord-Sued-Zeilen, nach Sueden offen.
Mittlere Zeile: Kuehlschrank und Backofenschrank je 60 x 60 x 255 cm,
x=4,12..4,72, z=2,55..3,75 m; Fronten nach Osten zum Arbeitsgang.
Dahinter nur 120 cm lange, deckenhohe Rueckwand bei x=3,96..4,12 m.
Suedlich davon niedrige Kochhalbinsel 180 x 86 cm ab x=3,96,z=3,75 m,
ohne hohe Rueckwand. Zwei 90-cm-Auszugsmodule, 60 cm tief, Front nach Osten;
zwei rueckseitige Faecher 90 cm breit und nur 20 cm tief, Front nach Westen.
80-cm-Kochfeld laengs zur Zeile bei x=4,22,z=3,83 m, 92 cm freie Arbeitslaenge
am Suedende. Nur 8 cm zum Hochschrank: erforderliche Herstellerabstaende,
Waermeschutz, Ausschnitt und Platzbedarf der Muldenlueftung ungeprueft.
Ostzeile 300 x 60 cm bei x=6,02,z=2,55 m: 60 cm Kaffeeplatz,
60 cm Geschirrspueler, 80 cm Spuelenschrank, 90 cm Auszug/Arbeitsplatz
und 10 cm Einbauzugabe. Siebtraeger nach Westen zum Arbeitsgang gedreht.
Fensterposition und Spuele unveraendert; Wasser/Elektro ungeplant.
Arbeitsgang 120 cm, vor Hochschraenken 130 cm. Westlicher Durchgang
zwischen Treppe und Mittelzeile weiterhin 130 cm. Kuechenzugang nur von
Sueden: direkte Verbindung Eingang-Wohnen bleibt frei, zum Kuehlschrank
entsteht ein laengerer Weg. Keine verbindende Querzeile am Suedende.
Zum Esstisch 145 cm; bei angenommenen zusaetzlichen 60 cm Sitzbedarf
an der Nordkante bleiben 85 cm. Bank und drei Weststuehle bleiben erhalten.
Arbeitsplatten gesamt 3,348 m2 statt 4,16 m2 der verworfenen Quer-Kueche.
Kein Flaechen- oder Nettostauraumgewinn behauptet; bessere Wegeaufteilung
und breitere Garderobe sind die Prioritaet. Innenmasse herstellerabhaengig.
`kitchenStorage.ts` teilt nutzbare Module fuer Plan, Messwerkzeug und 3D.
Tests pruefen Modulgrenzen, 60-cm-Oeffnungsflaechen ohne feste Hindernisse,
Geraeteauswahl und beidseitige Rapier-Laufwege. Schrankfronten/Geschirrspueler
sind nicht animiert oder separat kollidierend. Ein 60-cm-Auszug laesst
im 120-cm-Arbeitsgang nur 60 cm Restbreite. Gegenueberliegende geoeffnete
Auszuege und stehende Personen koennen den Gang blockieren;
gleichzeitige Bedienung ist nicht als konfliktfrei nachgewiesen.
Moebelfronten, Eckblenden, Geraeteeinbau, Wasser/Elektro und Lueftung bleiben
Entwurfsannahmen und muessen mit dem Kuechenhersteller geprueft werden.

- Aussenhuelle: 7,00 m Ost-West x 10,00 m Nord-Sued. 70 m2 je Ebene sind NICHT
  die Wohnflaeche oder die Gesamt-BGF des Hauses.
- Aussenwaende 38 cm, westlicher Trennwand-Platzbedarf 40 cm, Innenwaende 16 cm.
  Wandstaerke allein garantiert keinen Schallschutz; Aufbau, Anschluesse und
  tragende Innenwaende sind noch nicht festgelegt oder bemessen.
- EG/OG: 2,65 m lichte Hoehe, 35 cm Decken-/Fussbodenpaket, 3,00 m Geschosshoehe.
  KG: 2,40 m lichte Hoehe und 2,74 m Geschosshoehe, Kellerdecke gesamt 34 cm.
- Haupttreppe: durchgehende U-Wendelung ohne Podest oder geraden Mittellauf.
  16 Steigungen je Ebene: vier Nordstufen, acht Wendelstufen,
  drei Suedstufen und der Geschossaustritt.
  Gerade Auftritte 25 cm, letzte Trittplatte 50 cm;
  angenommene Wendel-Lauflinie rund 25,5 cm.
  Steigung EG/OG 18,75 cm, KG 17,125 cm; regulaeres Schrittmass ca. 59,3..63,0 cm.
  Nominell 90 cm Laufbreite, durch Gelaender und Handlaeufe reduziert.
  Kern 2,10 m Ost-West x 2,20 m Nord-Sued, x=0,40..2,50,z=3,10..5,30.
  Huellrechteck und Deckenaussparung 4,62 m2, keine Bodenfuellung im Auge.
  Antritt Nordost bei z=3,55 m, Austritt Suedost bei z=4,85 m.
  Lichte Flurbreite 95 cm. Beide Enden liegen auf derselben Seite.
  OG-Tuerverteiler reicht bis z=6,96 m; kein zusaetzlicher Querflur.
  Die berechnete DG-Dachhoehe liegt ueber der Treppe ueber 2 m.
  Das ersetzt keinen Kopffreiheitsnachweis zwischen Stufen und Geschossdecken.
  Radiale Innenkanten nur etwa 7,8 cm: fachgerechte Stufenverziehung und
  gleichmaessige Auftritte sind noch zu planen. Handlaeufe bisher segmentiert.
  Nutzbare Laufbreite, Kopffreiheit, Treppennorm, Tragwerk und Brandschutz
  sind nicht nachgewiesen. Die Simulation ist keine Ausfuehrungsvorlage.
  Alle vier Geschosse verwenden ausschliesslich den Hauptentwurf. 2D, Stufen,
  Gelaender, Deckenloecher und Kollisionen verwenden dieselbe Geometrie.
- Beide Hausdaecher zeigen leicht erhoehte Ziegelreihen im 32-cm-Raster entlang
  der Dachneigung, entsprechend der schematischen Nachbardarstellung. Die Reihen
  sind 12 mm hoch und folgen als dunklere Abstufung der jeweils gewaehlten
  Dachfarbe, getrennt fuer Ost und West. Dachfenster bleiben ausgespart.
  Nur eine Oberflaechenstudie, keine konkrete Ziegel- oder Deckungsspezifikation.
- Beide Haushaelften erhalten je eine Dachrinne an der Nord- und Suedtraufe.
  Je Traufe sitzt ein trennwandnahes Fallrohr auf der inneren Seite; zusammen
  sind das vier sichtbare Fallrohre fuer das Doppelhaus, die bis zum Gelaende
  reichen. Unterirdische Leitungen, Gefaelle, Kanal- oder Zisternenanschluss
  sowie hydraulische Bemessung sind nicht modelliert und fachlich zu planen.
- Satteldach: 35 Grad, First Ost-West. 50 cm Kniestock wird hier als LICHTE Hoehe
  ueber Fertigfussboden am inneren Dachansatz interpretiert. Das ist eine Annahme,
  nicht die nachgewiesene baurechtliche Kniestockdefinition. Dachpaket 35 cm normal
  zur Dachflaeche. Zwei Dachfenster je Haelfte, beide 114 x 140 cm:
  Nord bei x=2,93 / z=1,55 m, Sued bei x=2,93 / z=6,60 m.
  Fenstermitten bei x=3,50 m in der Mitte der DHH. Das Treppenfenster ist entfernt,
  einschliesslich Dachoeffnung und Kollision. Brandschutzabstaende ungeprueft.
  Gaengige Nennformate in der Dachflaeche; Projektionstiefe ist Laenge mal cos(35 Grad).
  Zwei gleiche Ostgiebelfenster, je 98 x 118 cm, Bruestung 90 cm, bei z=3,00
  und 5,50 m. Beide Zimmer haben Licht von Dach- und Giebelseite.
  Dachpaneele und Kollision lassen beide Oeffnungen frei. Einbau-/Rohbaumasse
  und Produktverfuegbarkeit beim gewaehlten Hersteller bestaetigen; kein Tageslichtnachweis.
  Belichtung, Einbau und erforderlicher Abstand zur Haustrennwand ungeprueft.
- Westliche Trennwand ohne Oeffnungen. Westhaelfte vollstaendig bei x=0 gespiegelt,
  1,20 m nach Sueden versetzt: KG/EG/OG/DG, Moebel, Stufen, Fenster, Tueren,
  Dachfenster, Terrasse, Vordach und Lichtschaechte. Kollisionen und bewegliche
  Oeffnungen sind ebenfalls gespiegelt; Hausanschluss und Wanddoppelung ungeprueft.
- Suedterrasse 5 x 3 m plus 0,75 x 1,50 m Eckstueck, separat ausgewiesen. Die 3 m breite Verglasung besteht aus
  1,5 m beweglichem und 1,5 m festem Teil. Der bewegliche Fluegel wird seitlich
  vor das feste Feld geschoben; Hub 12 mm illustrativ, kein Beschlagdetail.
  Terrasse mit 14,4 cm breiten Holzdielen im 15-cm-Raster, Fugen 6 mm;
  Laengen und Randbretter folgen Hauptflaeche und Eckstueck.

## Gelaende, Sonne und Fassaden

### Gartenflächen der Osthälfte

In **Außenanlagen → 2D → Gartenflächen** stehen pro Bereich Gesamtfläche und
freie Fläche nebeneinander. Die Umschaltung **Gesamt / Frei** ändert nur die
farbige Planebene. „Nord“ und „Süd“ beginnen jeweils an der Außenwand, „Ost“
liegt dazwischen seitlich des Hauses. Die Hausgrundfläche ist in keinem Wert
enthalten. Für „Frei“ werden geplante Zufahrt, Pflaster, Stellplätze (auch
Rasengitter), Carport, Tonnenflächen, Terrasse samt Stufe, Wärmepumpenpodest,
Eingangsstufen und Kiesstreifen abgezogen. Beete bleiben Teil der freien Fläche.

Die Berechnung verwendet die Planpolygone aus dem Modell; gemeinsame Beläge
werden je Bereich nur einmal abgezogen. Die Werte sind Planungshilfen und
keine amtliche Flächenangabe oder Versiegelungsbilanz.

### Flurstück 74 und Teilung

Die fünf Ecken stammen aus den Mittellinien der amtlichen ALKIS-Parzellarkarte
in UTM32 (EPSG:25832), kontrolliert an der Flurkarte 1:250 vom 09.12.2026
(ADBV Erlangen). Die gesamte Kontur einschließlich Westknick misst im Modell
610,56 m²; der Grundbuchwert ist 611 m². Es wurde weder nachskaliert noch ein
Kataster-Grenzpunktnachweis übernommen. Die neuen Hausachsen und das Luftbild
teilen sich ein maßstabstreues Koordinatensystem; Bestandsobjekte wurden aus
ihrer bisherigen Registrierung neu eingepasst.

Die Teilung läuft parallel zur Verbindung der Mittelpunkte der Nord- und
Südgrenze. Ihre Querposition wird auf zwei gleich große Modellflächen berechnet
(je 305,28 m²). Das ist die gewünschte 50:50-Variante, nicht die vermessene oder
in der Urkunde gerundete Aufteilung. Quelle der Kartengeometrie:
Bayerische Vermessungsverwaltung, ALKIS-Parzellarkarte 2026,
© Bayerische Vermessungsverwaltung – [www.geodaten.bayern.de](https://www.geodaten.bayern.de/),
Daten verändert.

### Abstandsflächen im Außenanlagenplan

**Haus Ost:** Die Lage orientiert sich am E3.1-Grundriss vom 14.12.2026 und
am EG-Abstandsflächenblatt vom 10.12.2026. Das Gebäude bleibt 7,20 × 10,59 m;
die Kommunwand liegt auf der berechneten Teilungslinie. Die Nordwestecke
bleibt 3,35 m entlang der Teilungslinie von der Nordgrenze entfernt (kein
Lot). Durch die neue Achse verschiebt bzw. dreht sich die Lage auf der
Katasterkarte, nicht der Grundriss.

Die Ostansicht im Außenanlagenplan zeigt die im EG-Beiblatt eingezeichneten
Flächen: je 3,27 m an Nord- und Südtraufe sowie Ostgiebel mit geradlinigen Flanken
von 3,00 m bis 4,27 m am First (Maßangabe des Zeichners). Der Westversatz ist dort
nicht nachgewiesen und erscheint nicht als EG-Fläche. Die Planung und Abstands-
flächen der Westhälfte sind nicht Bestandteil dieses Beiblatts.

**Haus West:** Die Flächen bleiben eine Modellannahme. Die Nordposition des
6,70 × 11,50 m großen Platzhalters folgt aus der Nordtraufen-Abstandsfläche
(ca. 3,31 m) an seiner Nordwestecke. Das Modell nimmt dieselben Geschosse,
Dachneigung und denselben Dachaufbau wie im Osthaus an; das freie südliche
Wandstück wird vorsorglich angezeigt. Das ist keine Aussage darüber, welche
Flächen im späteren Entwurf rechtlich erforderlich sind.

Rote Schraffur zeigt ausschließlich die geometrische Überlagerung mit Flächen
außerhalb der jeweils in der App gezeigten Hälfte. Andere Objektauswahl blendet
das Profil aus. Der SVG-Export enthält den angezeigten Plan, nicht die amtliche
Grundstücksgrenze. Profilpunkte bleiben Fangpunkte des Maßbands.

Die Flächen folgen den Wandnormalen, nicht der schrägen Grundstücksgrenze;
an Gebäudeecken werden keine kreisförmigen Abstandspuffer ergänzt.
Änderungen der zentralen Modellparameter aktualisieren die überschlägige Westberechnung nach Neuladen;
Keine Höhen-/Maßbearbeitung im UI.

Grundregel nach [Art. 6 Abs. 1–6 BayBO](https://www.gesetze-bayern.de/Content/Document/BayBO-6),
Fassung ab 01.05.2026, geprüft am 15.09.2026. Nicht die Sonderregel für Gemeinden
mit mehr als 250.000 Einwohnern. Örtliche Satzungen/Bebauungsplan bleiben ungeprüft.
Ebene Geländeannahme, kein vermessenes Urgelände oder amtlicher Teilungsplan.
Keine Prüfung zulässiger Überdeckungen, privilegierter Garagen, Nachbargebäude,
Vorbauten, Dachaufbauten oder rechtlich gesicherter Flächen auf Nachbargrundstücken.
Rot ist eine geometrische Warnung, keine Feststellung der Unzulässigkeit;
türkis ist umgekehrt keine Freigabe. Kein Genehmigungs- oder Abstandsflächennachweis.

Die Nachbarschaft und die vorgesehenen Hauspositionen sind Entwurfsannahmen.
Dachueberstaende, Vordach, Grenzwanddetails und rechtliche Abstandsdefinitionen
sind von diesem geometrischen Hauskoerpernachweis nicht abgedeckt.
Gelaende liegt vorlaeufig 20 cm unter EG-Fertigboden. Wege, Terrassen und
Lichtschachtroste behalten gesonderte Anschlusshoehen; Nachbargelaende ist
nicht vermessen. Drei kleine Kellerfenster
mit Lichtschacht, Rost und sichtbarer Tiefe ersetzen die frueheren Vollformatfenster.
Abdeckungen/Lichtschacht-Aussenmasse jetzt 100 x 50 cm, Innenmasse kleiner.
Abdichtung, Entwaesserung, Ueberflutungsschutz und realer Gelaendeverlauf sind offen.

SunCalc 2 berechnet den Sonnenstand fuer ca. 49,593 N / 11,052 O an 20. Maerz,
21. Juni und 21. Dezember 2026 mit MEZ/MESZ. Sonnenwinkel werden fuer Three.js
explizit von Grad/Nordazimut in Radiant/Suedazimut umgerechnet. Keine reale
Umgebungserfassung, kein Horizontmodell und kein normativer Besonnungsnachweis;
Innenbeleuchtung und Materialwirkung sind illustrativ.

Glas wirft keinen undurchsichtigen Schatten mehr; Rahmen und Laibungen bleiben
Schattenwerfer. Direkte Sonne gelangt auch durch geschlossene Verglasungen.
Keine spektrale Transmission, Lichtbrechung, Kaustik oder indirekte Tageslichtsimulation.
Statische Orbitbilder werden nur bei Aenderung neu gezeichnet; Schattenkarten
bei Sonnen-/Oeffnungs-/Szenenaenderungen. Der Rundgang rendert kontinuierlich.

Die abschaltbare Nachbarschaft folgt einer schematischen Lagebasis; Farben und
Hoehen der suedlichen Reihe sind anhand der zusaetzlichen
Vogelperspektive angenaehert. Bestehende Modellachsen bleiben erhalten.
Strassen, Nachbargrenzen und Hausumrisse verwenden dieselbe Lagebasis in 2D/3D.
Nachbarhoehen und Positionen sind keine belastbare Verschattungsgrundlage;
siehe Umfeldbeschreibung oben.
Garten: vier Baeume, Randpflanzung, Zaun mit seitlichen Zugangsluecken und eine
45 cm breite, 1,45 m hohe Trennhecke von Nord nach Sued, ausgenommen die Haeuser.
Zaun, Hecke, Wege und Hintergrund sind ohne physikalische Kollisionskoerper;
Grenzabstaende, Entwaesserung und tatsaechliche Zugaenge bleiben ungeprueft.

Fassadenkompositionen: Putz durchgehend, Holz ab EG, Holz OG/DG, Holz nur OG
ohne DG, OG plus Eingang, Ostgiebel, Eingang oder vertikale Holzfelder.
Die Holzbekleidung besteht jetzt aus echten, einzeln zugeschnittenen Profilkoerpern
auf Ost-, Nord- und Suedfassade, einschliesslich Giebeldreieck und Eckanschluessen.
Die gemeinsame Westwand bleibt frei. Architektur, Dach, Fenster und Tueren werden
nicht verschoben. Zusaetzliche Bekleidungsdicke liegt ausserhalb der bestehenden Wand.

| Profil | Sichtbreite / Fuge | Brettdicke |
| --- | --- | --- |
| A: vertikal, Nut-und-Feder-Anmutung | 135 / 3 mm | 22 mm |
| B: Boden-Deckel | 115 mm Boden, 40 mm Deckel, 130 mm Raster | 22 + 20 mm |
| C: vertikale Rhombusleisten | 60 / 12 mm, schraeger Querschnitt | 26 mm |
| D: schmale vertikale Leisten | 38 / 15 mm | 32 mm |
| E: horizontale Schalung | 140 / 3 mm, geneigte Vorderseite | 24 mm |
| F: vertikaler Stufenfalz | 190 mm Brett, 174 mm Raster, 16 mm Ueberlappung, 2 mm Schattenfuge | 24 mm, gefalzte Kanten |
| G: vertikale Wechselbreiten | 90 / 140 / 190 mm im regelmaessigen Wechsel, je 4 mm Fuge | 24 mm |
| H: genutete Breitbretter, vertikal | 190 / 3 mm, drei 6 mm breite und 3 mm tiefe Nuten pro Brett | 24 mm |
| I: vertikales Trapezprofil | 135 / 5 mm, beidseitig 18 mm breite Schraegen | 10 mm Rand, 28 mm Mitte |
| J: vertikale Leisten mit Tiefenwechsel | 45 / 75 mm im Wechsel, je 10 mm Fuge | 24 / 40 mm |
| Zusaetzliche offene Leisten | 38 / 42 mm | 32 mm |

F-J ergaenzen A-E; E bleibt die bestehende horizontale Variante. Alle neuen
Profile sind durchgehend vertikal mit festem, regelmaessigem Wiederholungsraster.
Falze, Nuten, Schraegen und Tiefenspruenge sind echte Querschnittsgeometrie,
keine Textursimulation. F hat ineinandergreifende Falze ohne separate Deckleisten;
H bildet flache Nuten mit schraegen Flanken und geschlossenem Nutgrund ab.
G und J wiederholen ihre Breiten-/Tiefenfolge ohne zufaellige Muster.
Profilquerschnitte bleiben bei Fenster- und Giebelschnitten lagegleich und
werden auch fuer die Holz-L-Form am Eingang verwendet. Masse sind Entwurfskonzepte,
keine Herstellerprofile oder Freigabe fuer vertikale Bewitterung/Entwaesserung.

40 mm Abstand zur Wand, dunkle Hintergrundbahn, quer zur Bekleidung angeordnete
Traglattung sowie Abschluss- und Fensterbleche sind geometrisch sichtbar.
Geschossweise Brettabschnitte erhalten einen 40 mm hohen Metallabschluss,
18 mm vor der aeussersten Profilkante und mit 6 mm Abstand zum Holz darueber.
Diese Masse naehern die staerkeren Trennlinien der Fotoreferenz an; sie sind
nicht aus dem Bild vermessen. Die Hausgeometrie entspricht wolfhaus-angebot-v1,
die neuen Holzprofile und Vergleichsansichten bleiben zusaetzlich verfuegbar.
Bei A/E schliesst eine vereinfachte hinterlegte Feder die Fugen; verdeckte
Nutgeometrie und Befestiger sind nicht einzeln konstruiert. Die offenen Systeme
setzen eine geeignete UV- und witterungsbestaendige Fassadenbahn voraus.

Fichte, europaeische Laerche, Douglasie und Thermofichte erhalten unterschiedliche
Farben und lokal erzeugte Maserungs-/Astbilder mit dezenter Brettstreuung;
die bisherigen Farbtoene bleiben zusaetzlich erhalten. Naturbelassen, leicht
geoelt und silbergrau bewittert sind getrennt waehlbar. Bewitterung ist ein
visueller Endzustand, keine zeit-, standort- oder holzartspezifische Prognose.
PBR-Materialien mit Rauheit, feinem Bump und echten Schlagschatten; keine
Pathtracing-Aufnahme und keine physikalische globale Beleuchtung/AO-Simulation.

Standard sind schmale Metalllaibungen. Optional werden Seiten und Sturz mit
Holz ausgekleidet; die Fensterbank bleibt Metall. Ein weiterer Entwurf setzt
30 x 40 mm Leisten mit 70 mm Luecken vor maximal etwa 28 Prozent der Breite
des noerdlichen OG-Giebelfensters. Rund 90 Prozent der gesamten Fensterflaeche
bleiben frontal frei. Der Schirm liegt vor dem Raffstore, nicht im Schwenkweg
der nach innen oeffnenden Fluegel. Der Raffstore-Auslass am Sturz bleibt frei.
Keine Rettungsweg-, Tageslicht-, Wartungs-, Brandschutz- oder Anschlussfreigabe;
Hinterlueftungsquerschnitte, Befestigung, Fensterbankgefaelle, Abdichtung und
Entwaesserung muessen fachlich geplant werden. Neue Fassadenteile sind visuell,
nicht zusaetzliche Rundgang-Kollisionskoerper. 2D-Grundriss und Abstandsberechnung
bleiben unveraendert und enthalten die neue Bekleidungsdicke nicht.

Flexible Belegung: 3D > Szene > Fassadenentwurf > "Freie Holzflaechen".
Pro Haushaelfte sind Nordseite, freier Ost-/Westgiebel und Suedseite jeweils
fuer EG, OG und DG getrennt waehlbar. Das Raster schaltet ganze Seitenabschnitte
eines Geschosses; ein Zwischenzustand kennzeichnet Teilflaechen.
"Vorlage als Holzflaechen" uebernimmt den aktuellen Fassadenentwurf als neuen
editierbaren Entwurf. Der normale Wechsel zwischen Vorlage und freiem Modus
behaelt einen bereits vorhandenen freien Entwurf bei.

Holzflaechen und Putzausschnitte sind beliebig kombinierbare Rechtecke je
Seite/Geschoss: Beginn/Ende entlang der Fassade und Unter-/Oberkante in Prozent.
Zwei Bereichsregler mit je zwei Griffen ersetzen die Zahlenfelder: waagerecht
fuer Beginn/Ende und senkrecht fuer Unter-/Oberkante. Die Prozentbereiche werden
angezeigt; Tastaturpfeile erlauben Feinanpassungen in 0,1-Prozent-Schritten.
Am Giebel verlaeuft die Breitenachse von Nord nach Sued, an Nord-/Suedseite von
der Haustrennwand zum freien Giebel, auch am gespiegelten Westhaus.
Hoehen beziehen sich auf den Geschossabschnitt einschliesslich unterem
Deckenrand; im DG auf die maximale Giebelhoehe bzw. die niedrige Trauffassade.
Das Dach schneidet die Rechtecke automatisch zu. Fenster und Tueren bleiben
ausgespart. Ueberlappende Holzflaechen werden vereinigt; aktive Putzausschnitte
werden danach abgezogen, unabhaengig von ihrer Reihenfolge. Profilraster und
Maserung bleiben beim Zuschneiden durchgehend. Freie Schnittkanten sind
Entwurfsgeometrie, keine geplanten Blech-/Abdichtungsanschluesse.
Flaechen lassen sich deaktivieren, duplizieren, verschieben, vergroessern und
loeschen. Holzprofil, Farbe und Oberflaeche gelten weiterhin pro Haushaelfte.
Vordach bleibt unabhaengig schaltbar. Aenderungen erfolgen im laufenden
3D-Modell ohne Kamerasprung. Entwuerfe bleiben bei Ansichts-/Geschosswechseln
erhalten und koennen unter "Meine Entwuerfe" fuer spaetere Sitzungen gespeichert werden.

Ein Klick auf eine freie Fassade im 3D-Modell waehlt Haus, Seite und Geschoss
auch im Szenenmenue. Das eingeblendete Bedienfeld und die Rahmen-Griffe steuern
dieselben Flaechen: Kanten aendern Grenzen, der mittlere Griff verschiebt die
Flaeche. Erst eine Bearbeitung ueberfuehrt eine Vorlage in freie Holzflaechen.

Bedienung: 3D > Szene > Fassadenentwurf "Putz + Holz OG und DG" fuer Holz in den
oberen Geschossen. Unter "Holzfassade / 3D" Profil, Holzart, Oberflaeche und
Fensteranschluss pro Haushaelfte einstellen. "Fassadenvergleich" oeffnet vier
Uebersichten: A-J in Laerche, A/C in vier Holzarten, drei Fensteranschluesse und
drei Oberflaechenzustaende. Jede der 24 Kombinationen hat eine Gesamt- und
Detailansicht (840 x 700 Pixel), vergroesserbar und einzeln als PNG ladbar.
Alle Gesamtansichten haben dieselbe Kamera, Beleuchtung, Belichtung und Groesse.
Auch alle Profildetails A-J verwenden denselben Fassadenausschnitt, dieselbe
Kamera, naturbelassene Laerche, Farbpalette und Metallfensteranschluesse.
Einheitliche 4096-Pixel-Schattenkarten loesen die feinen Profilkanten auf;
die gewaehlte Holzart/Farbe der Hauptansicht beeinflusst diesen Vergleich nicht.
Fensterdetails erhalten innerhalb ihrer Vergleichsreihe einen engeren OG-Ausschnitt.
Der Vergleich isoliert Haus Ost; Grundstueck und Partnerhaus bleiben im Hauptmodell
erhalten. Die Vergleichsbilder veraendern keine Einstellung der Hauptansicht.
Geometrie wird pro Haus in maximal 14 Materialgruppen gebuendelt; reine Farb- und
Oberflaechenwechsel verwenden die bestehende Geometrie weiter.

## Grenzen

**Kein genehmigungsfaehiger Bauplan, keine Ausfuehrungsplanung, keine Statik.**
Grundlage sind die Angaben der Bauherren, nicht ein vermessener Lageplan oder
gepruefter Bebauungsplan. Baugrenzen, Abstands-/Grundstuecksflaechen, Versatz,
Nachbaranschluss, Erschliessung, Trauf-/Firsthoehen, Vollgeschoss-Einstufung,
Brand-/Schallschutz, Rettungswege, Belichtung, Lichtschaechte und Abdichtung
muessen fachplanerisch geprueft werden. KG-Fenster und Technik sind schematisch.

Flaechen werden aus disjunkten lichten Raumrechtecken berechnet. Ein Schacht ist
vorerst weder vorgesehen noch abgezogen; Einbaumoebel werden mitgerechnet. Tuerschwellen und Treppenloch sind
nicht als Raumflaeche enthalten. EG/OG/DG-Flure enthalten die gemeinsame freie
Erschliessung vor der Treppe. Unter 1 m Dachhoehe erfolgt keine, zwischen 1 und 2 m
halbe und ab 2 m volle Anrechnung. Keller und Terrasse sind nicht in der
Wohnflaechensumme enthalten. Die Auswertung orientiert sich an
[WoFlV §3](https://www.gesetze-im-internet.de/woflv/__3.html) und
[WoFlV §4](https://www.gesetze-im-internet.de/woflv/__4.html), ist aber kein
vollstaendiger oder amtlicher Wohnflaechennachweis.

Der Rundgang ist eine Massstabsvisualisierung, kein Nachweis von Barrierefreiheit
oder DIN-Konformitaet. Kollisionskoerper von Moebeln sind vereinfachte Huellen;
Innentuerfluegel sind zwischen 0 und 90 Grad einstellbar, Dachfenster zwischen
0 und 36 Grad, der Terrassenfluegel zwischen geschlossen und 1,50 m verschoben.
Werte werden direkt gesetzt, nicht zeitlich animiert. Die Haustechnik hat
keine Leistungsberechnung. Keine Toilette im DG, keine Gauben, kein Dachbad.

## Entwicklung und Pruefung

```sh
npm test
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```

- `src/model.ts`: gemeinsame Quelle fuer Masse, Geschosse, Raumflaechen,
  Oeffnungen, Moebel, Dachhoehen und Treppen des Hauptentwurfs.
- `src/FloorPlan.tsx`: technische SVG-Darstellung und Auswahl.
- `src/measure.ts`: Objektmasse, Fangpunkte und Messrechnung.
- `src/SectionView.tsx` / `src/section.ts`: echte Modellquerschnitte und Schnittmassband.
- `src/scene.ts`: Three.js-Geometrie, aus denselben Daten abgeleitete Kollisionen,
  lokal erzeugte Eichen-Bitmaptextur und masshaltige Moebel.
- `src/walk.ts`: Rapier Character Controller, fester 60-Hz-Schritt, Treppen und Tueren.
- `src/HouseScene.tsx`: GPU-Lebenszyklus, Orbit-, Maus- und Touchsteuerung.
- `src/context.ts`: Sonnenstand, schematisches Grundstueck und Materialauswahl.
- `src/surroundings.ts`: abschaltbare Nachbarschaft, Zaun und Garten.
- `tests/double-house.spec.ts`: Mausrad, Spiegelung, West-Rundgang, getrennte
  Hausfarben, Umgebungsschalter und GPU-Schattenvergleich fuer Glas.
- `src/facade.ts`: Weltkoordinaten-basierte Fassadenbekleidung nur auf Aussenflaechen.
- `src/model.test.ts`: Raumziele, Innenflaechen, Dach, Treppenschnitt und DG-Moebel.
- `src/geometry.ts`: getrennte Flaechennormalen fuer ebene Giebel und Dachkeile.
- `tests/main-design.spec.ts`: volle/geschnittene Wandhoehen, plane Giebel, L-Vordach.
- `tests/house.spec.ts`: Desktop/Mobil, Screenshots und Canvas-Pixel,
  SVG-Export, Tastatur/Touch, Wandkollision, Tueren und Treppenbewegung.
- `tests/revision.spec.ts`: Hauptentwurf, neue Zugaenge, alle Osttreppen auf/ab,
  weisse Decken, Dachfensterlage, Sonnenbewegung und offene Tuerdurchgaenge.
- `tests/facade.spec.ts`: acht Fassadenkompositionen, Holztoene und Lamellen auf Desktop/Mobil,
  Screenshots, Pixelvergleich, Shaderfehler und stabile Kameraposition;
  GPU-Proben fuer innere/aeussere Laibungen, Eckkanten und Giebelrueckspruenge.
- `tests/tools.spec.ts`: Hover-Masse, Massband unter Zoom, Schnittmassband, beide
  Schnittachsen, Teiloeffnungen, nach innen drehende Fenster und Treppenhaus-Dachfenster.

Screenshots und Fehlertraces liegen nach dem Lauf in `test-results/`. Browsertests
verwenden Chromium; Safari/WebKit und Firefox sind nicht Bestandteil dieser Abnahme.
Das nur im Entwicklungsmodus vorhandene `window.__house` erlaubt deterministische
Einstiegspunkte und Positionspruefungen. Im Produktionsbuild ist es nicht vorhanden.

## Bibliotheken und Assets

React (MIT), Vite (MIT), Three.js (MIT), Rapier (Apache-2.0), Lucide (ISC), SunCalc (BSD-2-Clause).
IBM Plex Sans wird lokal ueber Fontsource eingebunden (SIL Open Font License 1.1).
Die jeweiligen Lizenztexte befinden sich in den installierten Paketen.
Alle Moebelgeometrien und die generierte Holztextur wurden fuer diesen Entwurf
erstellt; es werden keine fremden Modell-/Bilddownloads oder CDN-Hotlinks verwendet.
