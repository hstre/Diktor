# Diktor – Diktattrainer

Schüler üben Diktate mit Geschichten über ihre eigenen Hobbys. Die Schule gibt die Rechtschreibziele vor. Der Lernstand bleibt beim Kind.

## Stand

Erster Baustein: **Datenformat und Beispieldaten** für Diktatvorlagen und Hobby-Wörterbücher, dazu ein Modul, das daraus die verbindliche Diktatfassung zusammensetzt. Eine Oberfläche gibt es noch nicht.

```
data/lernziele.json      gemeinsamer Katalog der Lernziele
data/hobbys/*.json       Wörterbücher: allgemein, Fußball, Reiten, Zeichnen, Videospiele, Tiere
data/vorlagen/*.json     Vorlagen: 2 × das/dass, 2 × Doppelkonsonanten
schema/                  JSON-Schemas für Editor und Prüfung
src/vorlage.mjs          Zusammensetzen (läuft in Node und im Browser)
src/pruefung.mjs         Strukturprüfung
tools/kombinationen.mjs  schreibt alle Kombinationen zur Durchsicht
pruefung/                Ausgabe für die Durchsicht durch eine Lehrkraft
```

Beschreibung des Formats: [docs/datenformat.md](docs/datenformat.md)

## Benutzung

Node.js 22 oder neuer, keine weiteren Abhängigkeiten.

```
npm test
npm run pruefen
```
