# Wien Anders – City Guide für das Ungewöhnliche

Eine visuelle, interaktive Web-App zu den ungewöhnlichsten Orten Wiens: Grüfte und Bunker, Sagen und Kuriositäten.

**Live:** https://chrdienersberger-blip.github.io/wien-anders/

## Konzept

- **Sternkarte:** Alle Orte erscheinen als Sterne am Wiener Nachthimmel, jede Tour ist ein Sternbild. Ansicht für die Innenstadt oder ganz Wien.
- **Stories:** Wie bei Instagram tippt man sich durch Kurzgeschichten, sortiert nach Themen (Morbid, Unterwelt, Sagen, Beton, Kurios, Genuss).
- **Generative Kunst:** Jeder Ort hat eine eigene animierte Grafik, die aus seinem Namen erzeugt wird. Fotos braucht es dafür keine.
- **Geführte Touren:** Kompass-Pfeil, Entfernung und Gehzeit zur nächsten Station, Ankunftserkennung per GPS, Geschichten zum Vorlesen. Wer nicht in Wien ist, startet den Demo-Spaziergang.
- **Stempelpass:** Für jede Station gibt es einen Stempel, für jede Tour ein Abzeichen. Die Ränge reichen vom „Zuagrasten“ bis zum „Ehrenbürger der Unterwelt“.
- **Tageszeit:** Die Farben passen sich der aktuellen Uhrzeit in Wien an (Morgen, Tag, Abend, Nacht).
- **Wienerisch-Karten** zum Umdrehen, „Kuriosität des Tages“, „In meiner Nähe“.
- Installierbar als App (PWA), funktioniert offline.

## Technik

Ohne Build-Schritt und ohne Framework: HTML, CSS und JavaScript-Module. Leaflet und die Schriften (Fraunces, Space Grotesk) liegen im Repository. Von außen geladen werden nur die Kartenkacheln (CARTO / OpenStreetMap).

- `js/data.js` – alle Orte, Touren und Vokabeln. Hier fügt man neue Orte hinzu.
- `js/art.js` – Generator für die Grafiken.
- `js/app.js` – Ansichten, Router, Guide, Pass.

Lokal starten: `python3 -m http.server 8000` ausführen und `http://localhost:8000` öffnen.

## Automatisierung

`.github/workflows/pages.yml` prüft bei jedem Push die Syntax und die Inhalte (eindeutige IDs, Koordinaten in Wien, gültige Tour-Stationen) und veröffentlicht danach automatisch auf GitHub Pages.
