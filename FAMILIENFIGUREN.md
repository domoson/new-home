# Familie im Haus

Im vorhandenen Fotomodus-Projekt den Patch anwenden. Keine neuen npm-Pakete und keine Konten nötig. Im **Rundgang → Szene → Familie im Haus → Personen** erscheinen vier 3D-Modelle im jeweils aktiven Stockwerk. Die Option **Dezente Bewegung** schaltet leichtes Gewichtsverlagern statt des alten Hin-und-Her-Gleitens ein. Im Fotomodus stehen die Figuren still.

Erwachsene: 176 und 169 cm. Jungen: 117 cm (6 J.) und 104 cm (4 J.), beide geschätzt. Die Modelle sind fiktive Stellvertreter, keine Porträts. Wer die Kinderhöhen ändern möchte, passt die stehenden und sitzenden GLB-Modelle gemeinsam an (die sichtbaren Maßangaben werden aus `familySizes` in `src/scalePeople.ts` erzeugt).

Die GLB liegt unter `public/family/` und wird beim ersten Einschalten der Figuren geladen. Alle Texturen sind eingebettet. Mit `npm run build` wird die Datei mit in den statischen Build kopiert. Siehe `public/family/SOURCES.md` für Credits.
