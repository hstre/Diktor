# Diktor – Diktattrainer

Schüler üben Diktate mit Geschichten über ihre eigenen Hobbys. Die Schule gibt die Rechtschreibziele vor. Der Lernstand bleibt beim Kind.

## Stand

- Verlauf und Entscheidungen: [docs/entwicklungstagebuch.md](docs/entwicklungstagebuch.md)
- **Datenformat und Beispieldaten** für Diktatvorlagen und Hobby-Wörterbücher ([docs/datenformat.md](docs/datenformat.md))
- **Diktatansicht** als Web-App für das iPad: Profil, Diktatauswahl, Vorlesen in Abschnitten, wortweiser Textvergleich mit Hinweis, Lösung, Abschluss

Noch nicht umgesetzt: Lernstand-Ansicht, Lerndatei (Export/Import, IndexedDB), Auswahl der nächsten Übung anhand des Lernstands, Sprachmodell.

<p>
  <img src="docs/bilder/diktat-hinweis.png" width="360" alt="Hinweis nach einem Fehler">
  <img src="docs/bilder/diktat-loesung.png" width="360" alt="Lösung mit markierten Abweichungen">
</p>

## Starten

Node.js 22 oder neuer, keine weiteren Abhängigkeiten.

```
npm start         # http://localhost:8080/
npm test
npm run pruefen   # Daten prüfen, data/index.json und pruefung/kombinationen.md erzeugen
```

Auf dem Schulserver reicht jeder Webserver, der die Ordner `app/`, `src/` und `data/` ausliefert. Einstieg ist `app/index.html`.

## Ablauf eines Diktats

1. Die App wählt passend zum Hobby im Profil eine Fassung der Vorlage. Fehlt ein passendes Hobby, nimmt sie die allgemeine Fassung.
2. Der ganze Satz wird vorgelesen. Danach kann das Kind Abschnitt für Abschnitt hören, jeden wiederholen und zum Schluss den ganzen Satz zur Kontrolle hören. Wahlweise wird langsamer vorgelesen.
3. Nach „Eingabe prüfen“ vergleicht die App Wort für Wort. Bei einem Fehler an einer Übungsstelle erscheint der Hinweis zum Lernziel, andere Abweichungen werden nur markiert. Leerzeichen und Anführungszeichenformen spielen keine Rolle, Groß- und Kleinschreibung und Satzzeichen schon.
4. Das Kind verbessert selbst oder lässt sich die Lösung zeigen.
5. Pro Übungsstelle wird gespeichert: `auf_anhieb`, `nach_hinweis` oder `loesung_gezeigt`. Vorläufig liegt das im `localStorage` des Browsers.

## Aufbau

```
app/                     Web-App (HTML, CSS, Ansichten, Vorlesen, Speicher)
src/vorlage.mjs          Vorlagen zusammensetzen
src/vergleich.mjs        Textvergleich, Hinweise, Markierungen
src/pruefung.mjs         Strukturprüfung der Daten
data/                    Lernziele, Hobbys, Vorlagen, index.json
schema/                  JSON-Schemas
tools/                   Prüfwerkzeug und Entwicklungsserver
pruefung/                Ausgabe zur Durchsicht durch eine Lehrkraft
tests/                   Tests (node --test)
```

## Bekannte Grenzen

- **Vorlesen:** Die Stimme kommt vom Gerät (Web Speech API). Qualität und Betonung hängen von den installierten deutschen Stimmen ab. Auf dem iPad klingen die „erweiterten“ Stimmen deutlich besser, sie müssen aber in den Einstellungen geladen werden (Bedienungshilfen → Gesprochene Inhalte → Stimmen). Getestet ist das Vorlesen bisher nur mit einer simulierten Sprachausgabe, noch nicht auf einem echten iPad.
- **Tastatur:** Autokorrektur und automatische Großschreibung sind im Eingabefeld abgeschaltet. Die Wortvorschläge über der iPad-Tastatur lassen sich von einer Webseite aus nicht zuverlässig abschalten. Sie können das Diktat verfälschen. Sicher geht das nur über die Geräteverwaltung der Schule (Einschränkung „Vorschläge der Tastatur“ bei betreuten Geräten).
- **Speicher:** `localStorage` ist eine Übergangslösung. Safari kann Daten von Webseiten löschen, die länger nicht benutzt wurden. Die Lerndatei mit Export ist der nächste Schritt dafür.
