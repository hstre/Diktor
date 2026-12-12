# Entwicklungstagebuch

Hier steht, was wann entschieden und gebaut wurde und warum. Verworfene Wege und offene Fragen stehen mit dabei, damit man später nachvollziehen kann, wie es zum jetzigen Stand kam.

Neue Einträge kommen oben dazu.

---

## 2026-12-11 – Diktatansicht mit Vorlesen und Textvergleich

Commit `4d9a5fb`

### Gebaut

- Web-App unter `app/` für das iPad. Sie besteht aus vier Ansichten: Profil, Diktatauswahl, Diktat und Abschluss.
- **Vorlesen** über die Web Speech API des Geräts:
  - Zu Beginn jedes Satzes wird der ganze Satz automatisch einmal vorgelesen.
  - Danach kann das Kind Abschnitt für Abschnitt hören, mit „Noch einmal“ wiederholen und zum Schluss den ganzen Satz zur Kontrolle hören.
  - Wahlweise wird langsamer vorgelesen (Tempo 0,7 statt 0,9).
- **Textvergleich** in `src/vergleich.mjs`, wortweise über eine Ausrichtung der Token (Levenshtein-artig):
  - Ähnliche Wörter werden als „falsch geschrieben“ gepaart. Sie gelten nicht als „fehlt“ plus „zu viel“.
  - Ein Wort wird nie mit einem Satzzeichen gepaart.
  - Leerzeichen und Anführungszeichenformen sind egal. Groß-/Kleinschreibung und Satzzeichen zählen.
  - Weicht ein Wort an einer Übungsstelle ab, wird der Fehler dem Lernziel zugeordnet. Andere Abweichungen werden nur markiert.
- **Hinweise:** An einer Übungsstelle kommt zuerst der Hinweistext des Lernziels, ohne die Lösung. Sonst gibt es allgemeine Hinweise, z. B. zu Groß-/Kleinschreibung, Satzzeichen oder einem fehlenden Wort.
- **Erfassung** pro Übungsstelle: `auf_anhieb`, `nach_hinweis` oder `loesung_gezeigt`, jeweils mit eindeutiger Kennung (`crypto.randomUUID`). Vorläufig liegt das im `localStorage`.
- `data/index.json`, weil der Browser keine Ordner auflisten kann. Es wird von `npm run pruefen` erzeugt, und ein Test prüft, dass es aktuell ist.
- Entwicklungsserver `tools/server.mjs` ohne Abhängigkeiten. Er liefert nur `app/`, `src/` und `data/` aus.
- Lernziele haben jetzt das Feld `thema_titel` („das und dass“), damit die Diktatauswahl kurze Bezeichnungen zeigen kann.

### Entscheidungen

- **Kein Framework, kein Build-Schritt.** Die App besteht aus reinen ES-Modulen. Sie läuft auf jedem Webserver, und die Module aus `src/` werden unverändert in Node (Tests) und im Browser genutzt.
- **Text nur als Text einfügen.** Ein kleiner Helfer (`app/dom.mjs`) setzt Inhalte nie per `innerHTML`. So können Namen aus dem Profil und Eingaben des Kindes keinen Code einschleusen.
- **Eingabefeld bleibt beim Prüfen erhalten.** Nur die Rückmeldung wird neu aufgebaut. Sonst verliert das iPad den Fokus, und die Tastatur klappt bei jedem Prüfen zu.
- **Abschlussanzeige vorsichtig formuliert:** „Heute auf Anhieb richtig“ / „Noch einmal üben“. Die erste Fassung sagte „Geht schon gut“. Das wurde verworfen, weil ein Lernziel laut Konzept erst nach mehreren richtigen Erstversuchen in verschiedenen Texten und mit zeitlichem Abstand als sicher gilt. Ein einzelnes Diktat zeigt das nicht.
- **Zulässige Varianten** gelten nur für den ganzen Satz. Stimmt eine Variante, sind alle Übungsstellen richtig. Varianten sollen sich deshalb nur außerhalb von Übungsstellen unterscheiden, z. B. bei der Stellung von Anführungszeichen.

### Getestet

- 24 Tests mit `node --test`, alle grün. Neu sind 12 Tests zum Vergleich, u. a. „das“ statt „dass“, „dass“ statt Relativpronomen, fehlendes Komma, fehlendes Wort, nur Groß-/Kleinschreibung, ausgelassene Übungsstelle, Varianten und Markierungen.
- Ein ganzes Diktat wurde in Playwright mit emuliertem iPad (gen 7) durchgespielt. Die Sprachausgabe war dabei simuliert, um festzuhalten, welcher Text vorgelesen wird. Abgedeckt waren richtig auf Anhieb, Fehler mit Hinweis und Verbesserung sowie Lösung anzeigen. Außerdem ein leeres Profil und eine leere Eingabe. In der Konsole traten keine Fehler auf.

### Nicht getestet / offen

- **Kein Test auf einem echten iPad.** Offen bleibt, wie die deutsche Stimme klingt und ob Kommas als Pausen hörbar sind. Ebenso, ob das automatische Vorlesen beim Satzwechsel startet, denn Safari verlangt dafür eine Nutzeraktion, und `cancel()` direkt vor `speak()` ist in Safari als unzuverlässig bekannt.
- **Wortvorschläge der iPad-Tastatur** lassen sich von der Webseite aus nicht zuverlässig abschalten. Autokorrektur und automatische Großschreibung sind abgeschaltet. Sicher geht es nur über die Geräteverwaltung, das ist mit der Schul-IT zu klären.
- **`localStorage` ist eine Übergangslösung**, denn Safari kann die Daten löschen. Der nächste Schritt dafür ist die Lerndatei.
- **Ein getrennt geschriebenes Wort** („da ss“) wird als Fehler erkannt, aber nicht sicher der Übungsstelle zugeordnet.

---

## 2026-12-11 – Datenformat und Beispieldaten

Commit `30e840c`

### Ausgangspunkt

Ausgangspunkt war das Konzept-PDF „Diktattrainer – Konzept und Oberflächenskizzen“ (5 Seiten). Darin war vorgesehen, dass ein kleines Sprachmodell im Browser (WebLLM, Kandidat Qwen3.5-4B mit 4 Bit) die Geschichten frei an Namen und Hobbys anpasst.

### Diskussion vor dem Bauen

1. **Risiken des Sprachmodells auf dem iPad:**
   - Ein 4B-Modell braucht etwa 2,5–3 GB Speicher allein für die Gewichte. Auf iPads mit 3–4 GB RAM ist das kaum machbar.
   - Kleine Modelle machen im Deutschen Rechtschreibfehler. Die geplante Prüfung (Pflichtwörter, Länge, Satzbausteine) findet Fehler im *übrigen* Text nicht.
   - Ein Diktattrainer, der falsche Schreibungen vorgibt, richtet Schaden an.
2. **Speicherplatz abfragen:**
   - Wie viel Speicherplatz frei ist, lässt sich über `navigator.storage.estimate()` ermitteln.
   - Den Arbeitsspeicher kann man in Safari nicht abfragen. `navigator.deviceMemory` fehlt, und die WebGPU-Grenzwerte zeigen nur, ob ein Modell grundsätzlich unmöglich ist.
   - Vorschlag deshalb: Das Laden versuchen und vorher eine Markierung als Absturzschutz setzen.
3. **Zwei Modellstufen (Nano/Mini)** – Idee aus der Diskussion:
   - Sinnvoll nur mit getrennten Aufgaben. Nano wählt aus geprüften Wortlisten, Mini formuliert freier, mit Prüfung und Rückfall.
   - Geräte, die Mini nicht schaffen, laden nur Nano. Das entlastet auch das WLAN.
4. **Datenbank für Hobbys und Übungen vorbereiten** – Idee aus der Diskussion. Sie wurde zur Grundlage, weil sie das Hauptrisiko beseitigt:
   - Jedes Wort stammt aus einer geprüften Quelle.
   - Das Sprachmodell wird optional.

### Abgewogen

| Weg | Aufwand Korrekturlesen | Ergebnis |
|---|---|---|
| A: fertige Texte je Vorlage × Hobby | bei 50 × 30 rund 1.500 Texte, also 7.500 Sätze | natürlicher, aber kaum zu prüfen |
| **B: Vorlagen mit typisierten Lücken + Hobby-Wörterbuch** | ~30 Hobbys × ~20 Einträge | etwas gleichförmiger, aber prüfbar |

Entscheidung: **B als Grundlage.** Einzelne fertige Texte nach A können später ergänzt werden.

### Gebaut

- `data/lernziele.json`: gemeinsamer Katalog mit Kennungen wie `deutsch.rechtschreibung.das-dass.konjunktion`, jeweils mit Hinweistext und Prüfmuster.
- 6 Hobby-Wörterbücher: allgemein (Ersatz), Fußball, Reiten, Zeichnen, Videospiele, Tiere.
- 4 Vorlagen: 2 × das/dass (Klasse 4–6), 2 × Doppelkonsonanten (Klasse 3–4).
- Schreibweise im Vorlagentext: `[[wort|kürzel]]` für eine Übungsstelle, `{platzhalter:form}` für eine Einsetzung, `//` als Grenze zwischen Vorleseabschnitten.
- `src/vorlage.mjs` (Zusammensetzen) und `src/pruefung.mjs` (Strukturprüfung), beide ohne Abhängigkeiten.
- JSON-Schemas in `schema/`. Die Beispieldateien wurden einmal mit ajv gegen die Schemas geprüft.
- `tools/kombinationen.mjs` schreibt alle Kombinationen nach `pruefung/kombinationen.md`, zum Korrekturlesen mit Abhaken-Kästchen.

### Entscheidungen

- **Grammatik über Lückenbedingungen absichern.** Im das/dass-Diktat steht „das“ als Übungsstelle fest vor der Lücke, also muss das Nomen sächlich sein (`genus: n`). Rollen (`herstellbar`, `wuenschbar`, `zubehoer`) sorgen dafür, dass Nomen und Verb inhaltlich zusammenpassen. Ohne sie kämen Sätze wie „das Trikot gemalt“ heraus.
- **Rückfall für die ganze Vorlage.** Kann ein Hobby eine Lücke nicht füllen, wird die ganze Vorlage mit „allgemein“ gefüllt. Andernfalls entstünden Mischgeschichten.
- **Übungsstellen in Hobbywendungen** werden mit voller Lernziel-Kennung markiert (`[[Fußball|…doppelkonsonanten]]`). Sie zählen nur in Vorlagen, die dieses Lernziel üben.
- **Lehnwörter:** „Controller“ bekommt kein Doppelkonsonanten-Lernziel, weil das „ll“ nicht der deutschen Regel folgt. Videospiele fällt deshalb bei `doppelkonsonanten-02` auf „allgemein“ zurück. Das ist gewollt.
- **Pronomen:** Ohne Angabe im Profil wird der Name eingesetzt. Zwei Sätze, die dadurch schief klangen, wurden umformuliert. Ein Beispiel: „das die beiden aufgebaut haben“ statt „das sie mit Ana aufgebaut hat“.
- **Prüfmuster** pro Lernziel melden in der Durchsicht Wörter, die zur Regel passen, aber nicht markiert sind. Das ist nur ein Hinweis, kein Fehler.

### Offen

- Ob das Profil ein Pronomen abfragt, ist noch nicht entschieden. Das Konzept sieht es nicht vor. Die App fragt es inzwischen freiwillig ab.
- Die Beispieltexte muss eine Lehrkraft durchsehen.
- Neue Vorlagen müssen selbst geschrieben werden. Texte aus Schulbüchern dürfen wegen des Urheberrechts nicht übernommen werden.

---

## Nächste Schritte (Stand 2026-12-11)

1. Test auf einem Schul-iPad: Vorlesen, Tastatur, Wortvorschläge.
2. Lerndatei nach Konzept S. 5: IndexedDB, Export/Import, Zusammenführen über Versuchskennungen.
3. Lernstand-Ansicht und Auswahl der nächsten Übung (Wiederholung mit wachsendem Abstand).
4. Mehr Vorlagen und Hobbys, gemeinsam mit einer Lehrkraft.
5. Später, optional: WebLLM-Machbarkeitstest auf den iPads (Nano/Mini).
