# Kartenwerk

Ein Karteneditor für D&D-Kampfkarten und Dungeons mit deutscher Oberfläche. Die fertigen Karten lassen sich direkt in den [Würfelwerk-Spieltisch](https://github.com/AlexSeiff/dnd-spieltisch) einspielen. React, TypeScript und Vite – wie Würfelwerk.

## Lokal starten

Voraussetzung: Node.js 24 LTS und npm.

```powershell
cd C:\dev\kartenwerk
npm.cmd ci
npm.cmd run dev
```

Öffne http://127.0.0.1:5174 (Würfelwerk nutzt 5173, beide laufen also parallel).

## Online nutzen

- Editor: https://alexseiff.github.io/kartenwerk/
- Quellcode: https://github.com/AlexSeiff/kartenwerk

Jeder Push auf `main` testet, baut und veröffentlicht die App über `.github/workflows/pages.yml` (Settings → Pages → GitHub Actions). Die Online-Version speichert ihre Karte getrennt von localhost im jeweiligen Browser.

## Funktionen

- **Rasterkarte** von 4 × 4 bis 60 × 60 Feldern, 1 Feld = 1,5 m. Vorlage „Würfelwerk-Kampfkarte“ mit genau 12 × 10 Feldern.
- **12 Geländearten**: Gras, Erde, Sand, Schnee, Pflaster, Kerkerboden, Holzdielen, Wasser, tiefes Wasser, Lava, Wand und Leere. Wände werfen Schatten, Gewässer bekommen Uferkanten.
- **15 Objekte**: Tür, Treppe, Truhe, Tisch, Bett, Fass, Säule, Statue, Fackel, Lagerfeuer, Falle, Knochen, Baum, Busch und Fels – jeweils drehbar.
- **Werkzeuge**: Pinsel (1×1 bis 5×5), Fläche, Raum (Wände außen, Boden innen), Füllen, Objekt, Text, Auswahl (verschieben, drehen, löschen) und Radierer.
- Rückgängig/Wiederholen (100 Schritte), Zoom, Raster ein/aus, automatisches Speichern im Browser.
- Projektdateien (`.kartenwerk.json`) speichern und wieder öffnen.
- Alle Grafiken werden im Browser per Canvas gezeichnet – keine fremden Bilddateien, keine Lizenzfragen.

### Tastenkürzel

| Taste | Aktion |
| --- | --- |
| B · U · W · F · O · T · V · E | Pinsel · Fläche · Raum · Füllen · Objekt · Text · Auswahl · Radierer |
| Rechtsklick | Radieren (Objekte und Texte) |
| R | Ausgewähltes Objekt drehen bzw. Drehung für das nächste Objekt |
| Entf | Auswahl löschen |
| Strg+Z · Strg+Y | Rückgängig · Wiederholen |
| Strg+S | Projektdatei speichern |
| + · − · Strg+Mausrad | Zoom |
| G | Raster ein/aus |

## Karten in Würfelwerk einspielen

Rechts unter „In Würfelwerk einspielen“ das Ziel wählen:

| Ziel | Kartengröße | Wo in Würfelwerk |
| --- | --- | --- |
| Kampfkarte | genau 12 × 10 Felder | Karte „Die alte Brücke“ – die Felder liegen exakt unter den Figuren |
| Atlas: Dungeon / Stadtplan / Weltkarte | frei | Atlas → jeweilige Karte → eigenes Bild |

Dann gibt es zwei Wege:

1. **Bild exportieren** – erzeugt ein PNG (bei Bedarf WebP/JPEG), immer unter 2 MB. Kampfkarten haben 1200 × 1000 px, Atlaskarten bis 2000 px Kantenlänge. Das Bild in Würfelwerk über den Bildimport der Zielkarte laden.
2. **In Spielstand einbauen** – in Würfelwerk den Spielstand exportieren, hier die JSON-Datei auswählen und die erzeugte Datei `wuerfelwerk-mit-….json` in Würfelwerk importieren. Nur das Kartenbild wird ersetzt; Charaktere, Kampf, Würfe und Notizen bleiben unverändert. Das Format entspricht der Importprüfung von Würfelwerk (`schemaVersion 1`, Data-URL bis 2,8 Mio. Zeichen).

Das Raster kann optional ins Bild gezeichnet werden. Für die Kampfkarte ist das meist nicht nötig, weil Würfelwerk ein eigenes, zuschaltbares Raster hat.

## Datenspeicherung

Die aktuelle Karte liegt im localStorage dieses Browsers unter `kartenwerk.map.v1`. Kein Konto, kein Server. Wer eine Karte behalten will, speichert sie zusätzlich als Projektdatei.

## Prüfen und bauen

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

Die Tests prüfen die Bearbeitungsfunktionen (Malen, Füllen, Räume, Objekte, Größe ändern), den Rückgängig-Verlauf, das Projektformat und das Einbauen in Würfelwerk-Spielstände. Build führt zusätzlich die TypeScript-Prüfung aus.

GitHub Actions prüft jeden Push auf `main` und jeden Pull Request (`.github/workflows/ci.yml`); `pages.yml` veröffentlicht zusätzlich jeden Push auf `main`.

## Projektstruktur

- `src/domain/`: Datenmodell, Bearbeitungsfunktionen, Verlauf, Projektdatei, Würfelwerk-Anbindung, Beispielkarte – ohne Browser-Abhängigkeiten, daher direkt testbar.
- `src/render/`: Canvas-Renderer für Gelände und Objekte sowie Bildexport.
- `src/components/`: Kartenfläche und Vorschaukacheln.
- `src/App.tsx`: Editor-Oberfläche.
- `tests/`: Tests mit dem eingebauten Node-Test-Runner.

## Ideen für später

Freie Wandlinien zwischen Feldern, Ebenen, eigene Bild-Stempel, Nebel des Krieges, Kartenvorlagen und ein natives Kartenformat in Würfelwerk (mit Hindernissen für die Bewegungsberechnung und größeren Kampfkarten).

## Lizenz

Eigener Code unter der [MIT-Lizenz](LICENSE). Lucide-Symbole unter ISC.
