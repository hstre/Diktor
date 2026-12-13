# Diktor – Diktattrainer

Schüler üben Diktate mit Geschichten über ihre eigenen Hobbys. Die Schule gibt die Rechtschreibziele vor. Der Lernstand bleibt beim Kind.

## Stand

- Verlauf und Entscheidungen: [docs/entwicklungstagebuch.md](docs/entwicklungstagebuch.md). Aktueller Auftrag: [Issue #1](https://github.com/hstre/Diktor/issues/1)
- **Datenformat und Beispieldaten** für Diktatvorlagen und Hobby-Wörterbücher ([docs/datenformat.md](docs/datenformat.md))
- **Diktatansicht** als Web-App für das iPad:
  - Vorlesen in Abschnitten, nur mit lokalen deutschen Stimmen
  - Fehlerdiagnose mit gezieltem Hinweis
  - Lösung
- **Lerndatei** ([docs/lerndatei.md](docs/lerndatei.md)):
  - Beobachtung, Interpretation und Kompetenzstand getrennt
  - IndexedDB, Export/Import/Zusammenführen
  - fächerübergreifend (Beispiel Deutsch + Mathematik)
- **Lernstand und nächste Übung**: was gelingt, wo es zu wenig Beobachtungen gibt, was als Nächstes dran ist und warum. Wiederholungen mit wachsenden Abständen.
- Durchgespieltes Beispiel: [docs/beispiel-dass.md](docs/beispiel-dass.md)
- Gerätetests: [docs/geraetetest.md](docs/geraetetest.md). Bisher nur simuliert, ein echtes iPad steht noch aus.
- Lehrpläne der Länder zu Doppelkonsonanten und das/dass: [docs/lehrplaene.md](docs/lehrplaene.md). Drei Länder (HB, HH, MV) fehlen noch, Thüringen nur mit altem Plan.

Noch nicht umgesetzt: Sprachmodell (später, optional), Auflösen von Konflikten in der Lerndatei, Abgleich zwischen Geräten ohne Datei.

<p>
  <img src="docs/bilder/dass-hinweis.png" width="360" alt="Hinweis nach einem Großschreibfehler bei „Dass“">
  <img src="docs/bilder/lernstand.png" width="360" alt="Lernstand mit Empfehlung für die nächste Übung">
</p>

## Starten

Node.js 22 oder neuer, keine weiteren Abhängigkeiten.

```
npm start         # http://localhost:8080/
npm test              # Node-Tests
npm run test:browser  # Browser-Tests (Chromium, iPad-Emulation); braucht Playwright, sonst übersprungen
npm run pruefen       # Daten prüfen, data/index.json und pruefung/kombinationen.md erzeugen
npm run beispiel      # docs/beispiel-dass.md aus dem echten Code neu erzeugen
```

Auf dem Schulserver reicht jeder Webserver, der die Ordner `app/`, `src/` und `data/` ausliefert. Einstieg ist `app/index.html`.

## Ablauf eines Diktats

1. Die App wählt passend zum Hobby im Profil eine Fassung der Vorlage. Fehlt ein passendes Hobby, nimmt sie die allgemeine Fassung.
2. Der ganze Satz wird vorgelesen. Danach kann das Kind Abschnitt für Abschnitt hören, jeden wiederholen und zum Schluss den ganzen Satz zur Kontrolle hören. Wahlweise wird langsamer vorgelesen.
3. Nach „Eingabe prüfen“ ordnet die App jede Abweichung zu (`src/diagnose.mjs`). Ein Großschreibfehler bei „Dass“ ist kein das/dass-Fehler. Es kommt genau ein Hinweis, der auf eine bestimmte Stelle zielt. Leerzeichen und Anführungszeichenformen spielen keine Rolle, Groß- und Kleinschreibung und Satzzeichen schon.
4. Das Kind verbessert selbst oder lässt sich die Lösung zeigen.
5. Gespeichert wird je Satz ein Versuch in der Lerndatei: die Antworten an den Übungsstellen bei jeder Prüfung, welche Hilfe wann gezeigt wurde und worauf sie zielte. Namen werden geschwärzt.
6. Lernstand und Empfehlung werden daraus berechnet (`src/interpretation.mjs`, `src/lernstand.mjs`).

## Aufbau

```
app/                     Web-App (Ansichten, Vorlesen, IndexedDB-Speicher)
src/vorlage.mjs          Vorlagen zusammensetzen
src/vergleich.mjs        Textvergleich, Markierungen
src/diagnose.mjs         Fehler zuordnen, Hinweis wählen (Regeln versioniert)
src/beobachtung.mjs      Versuch für die Lerndatei erstellen
src/interpretation.mjs   Verlauf je Übungsstelle (Regeln versioniert)
src/lernstand.mjs        Kompetenzstand, Wiederholung, Empfehlung (Regeln versioniert)
src/lerndatei.mjs        Format, Prüfung, Zusammenführen, Export, Übernahme alter Daten
src/pruefung.mjs         Strukturprüfung der Daten
data/                    Lernziele, Hobbys, Vorlagen, index.json
schema/                  JSON-Schemas (Vorlagen, Hobbys, Lernziele, Lerndatei)
tools/                   Prüfwerkzeug, Entwicklungsserver, Beispielskript
pruefung/                Ausgabe zur Durchsicht durch eine Lehrkraft
tests/                   Node-Tests; tests/browser/ Browser-Tests
docs/                    Doku, Tagebuch, Beispiele
```

## Bekannte Grenzen

- **Vorlesen:** Die Stimme kommt vom Gerät (Web Speech API). Diktor nimmt standardmäßig nur Stimmen, die der Browser als lokal meldet. Gibt es keine, erscheint eine Anleitung (Bedienungshilfen → Gesprochene Inhalte → Stimmen), und es wird nicht vorgelesen. Ob Safari „lokal“ richtig meldet, ist erst am echten iPad prüfbar (Flugmodus-Test in [docs/geraetetest.md](docs/geraetetest.md)).
- **Tastatur:** Autokorrektur und automatische Großschreibung sind im Eingabefeld abgeschaltet. Die Wortvorschläge über der iPad-Tastatur lassen sich von einer Webseite aus nicht zuverlässig abschalten. Sie können das Diktat verfälschen. Sicher geht das nur über die Geräteverwaltung der Schule (Einschränkung „Vorschläge der Tastatur“ bei betreuten Geräten).
- **Speicher:** Die Lerndatei liegt in IndexedDB, die App fragt dauerhaftes Speichern an. Safari kann Daten von Webseiten trotzdem löschen, die länger nicht benutzt wurden. Die eigentliche Sicherung ist der Export.
- **Lernstand:** Die Schwellen (2 selbstständige Gelegenheiten an 2 Tagen in 2 Texten) und Abstände sind gesetzt, nicht empirisch geprüft.
