# Die Lerndatei

Stand: Format `lerndatei`, Version 1 (Diktor 0.2.0).
Schema: `schema/lerndatei.schema.json`. Beispiel mit Deutsch und Mathematik: `docs/beispiele/lerndatei-deutsch-mathematik.json`.
Code: `src/lerndatei.mjs` (Format, Prüfung, Zusammenführen, Export, Übernahme), `src/beobachtung.mjs` (Diktor-Versuche), `src/interpretation.mjs`, `app/lernspeicher.mjs` (IndexedDB).

Die Lerndatei ist der gemeinsame Kern für mehrere Lernanwendungen. Diktor ist die erste. Eine Mathe-Anwendung soll dieselbe Datei lesen und ergänzen können, ohne dass eine der beiden die Daten der anderen verstehen muss.

## Drei Ebenen

Die Idee stammt aus Layer 9 / MIVP, wie der Auftrag sie beschreibt. Die Originalquellen lagen mir nicht vor. Umgesetzt ist die Beschreibung aus Issue #1, nicht das Original.

| Ebene | Was | Wo | Gespeichert? |
|---|---|---|---|
| **Beobachtung** | Was das Kind geschrieben hat, welche Hilfe es gab und was danach geschrieben wurde. Keine Deutung. | `versuche[]` | ja, unverändert |
| **Interpretation** | Wie ein einzelner Teil gelaufen ist (selbstständig, nach Markierung, nach Hinweis, mit Lösung, unklar). Ist die Ursache nicht eindeutig, bleibt sie offen. | `src/interpretation.mjs`, Regeln `diktor.interpretation` v1 | nein, wird jedes Mal aus den Beobachtungen berechnet |
| **Kompetenzstand** | Was über mehrere Übungen hinweg gelingt. Eine einzelne Abweichung reicht nicht für ein Urteil, und spätere Erfolge korrigieren frühere Einschätzungen. | `auswertungen.<fach>` | ja, aber nur als Zwischenstand mit Regelname, Regelversion und Belegen; jederzeit neu berechenbar |

Gespeichert sind also nur Beobachtungen. Interpretation und Kompetenzstand lassen sich aus ihnen neu berechnen, auch mit späteren, verbesserten Regeln. Dazu trägt jede Ableitung den Namen und die Version ihrer Regeln. Diktor-Versuche tragen zusätzlich die Version der Fehlerdiagnose (`details.diktor.diagnose_regeln`), mit der die Hinweise damals ausgewählt wurden.

## Kompetenzstand: Regeln `diktor.lernstand` v1

Code: `src/lernstand.mjs`. Die Regeln stehen dort auch als Text (`LERNSTAND_REGELN.beschreibung`) und werden mit jeder Auswertung exportiert.

- **Gelegenheit** = ein Lernziel in einem Text (Vorlage) an einem Kalendertag. Je Aufgabe (Satz) und Tag zählt nur der erste Versuch. Wer denselben Satz gleich noch einmal schreibt, übt; das ist kein neuer Beleg.
- Eine Gelegenheit ist **selbstständig**, wenn alle eindeutig bewerteten Stellen beim ersten Prüfen das Lernziel erfüllten. Sonst zählt die stärkste Hilfe (Lösung > Hinweis > Markierung). Gelegenheiten nur mit unklaren Stellen zählen nicht.
- Ausgewertet wird **von der neuesten Gelegenheit rückwärts**. Höchstens ein Fehlschlag wird übergangen, wenn davor schon selbstständige Gelegenheiten liegen (Ausrutscher). Was vor einem zweiten Fehlschlag liegt, zählt für das Urteil nicht mehr. So korrigieren spätere Erfolge frühere Einschätzungen. Die Zähler bleiben trotzdem vollständig.

| Status | Bedingung | Nächste Wiederholung |
|---|---|---|
| `gelingt` | ≥ 2 selbstständige Gelegenheiten an ≥ 2 Tagen in ≥ 2 Texten | 3, 6, 12, 24, höchstens 30 Tage; nach Ausrutscher 1 Tag |
| `ueben` | die beiden neuesten Gelegenheiten nicht selbstständig | sofort |
| `zu_wenig_beobachtungen` | < 2 Gelegenheiten oder alle an einem Tag | 1 Tag |
| `im_aufbau` | sonst | 1 Tag |
| `keine_beobachtung` | noch nichts | sofort |

Die Empfehlung „Als Nächstes“ nimmt zuerst Fälliges in dieser Reihenfolge: üben, Ausrutscher, im Aufbau, zu wenig, Wiederholung, Neues. Gewählt wird die Vorlage der passenden Klassenstufe, die am längsten nicht geschrieben wurde. Jede Empfehlung hat einen kurzen Grund.

Die Zahlen (2 Gelegenheiten, 3 Tage, Verdopplung) sind gesetzt, nicht empirisch bestimmt. Sie sollten mit echten Verläufen überprüft werden.

## Aufbau der Datei

```json
{
  "format": "lerndatei",
  "version": 1,
  "exportiert_am": "2026-12-12T09:00:00.000Z",
  "exportiert_von": { "id": "diktor", "version": "0.2.0" },
  "lerner": { "id": "0b7c4b2e-…" },
  "profil": { "vorname": "Mira", "freunde": ["Ana", "Ben"], "hobbys": ["Fußball"], "pronomen": "sie", "klasse": 4 },
  "versuche": [ … ],
  "auswertungen": { "deutsch": { … }, "mathematik": { … } },
  "konflikte": [ … ]
}
```

- `lerner.id` ist eine zufällige Kennung und enthält keinen Namen. Sie verbindet die Datei mit einem Lernprofil.
- `profil` steht getrennt vom Lernverlauf. Beim Export kann es weggelassen werden („Name, Freunde und Hobbys mitnehmen“). Die Versuche bleiben auch ohne Profil vollständig auswertbar.
- Unbekannte Felder auf oberster Ebene (im Beispiel `erweiterungen`) werden beim Import aufbewahrt und beim Export wieder ausgegeben.

## Stabile Kennungen

| Ebene | Feld | Beispiel | Regel |
|---|---|---|---|
| Fach | `fach` | `deutsch`, `mathematik` | kleingeschrieben, ohne Umlaute |
| Bereich | `bereich` | `deutsch.rechtschreibung` | `<fach>.<bereich>` |
| Lernziel | `teile[].lernziel`, `lernziele[]` | `deutsch.rechtschreibung.das-dass.konjunktion` | `<bereich>.<ziel>`; Diktor-Lernziele stehen in `data/lernziele.json` |
| Aufgabe | `aufgabe.id`, `aufgabe.version` | `diktor.das-dass-01.s2`, Version 1 | `<anwendung>.<vorlage>.s<satz>`; die Version ist die Version der Vorlage |
| Versuch | `id` | UUID | einmal vergeben, nie geändert |
| Teil | `teile[].id` | `v1`, `l.verb`, `p.fussball.ort.1` | innerhalb der Aufgabe stabil, solange die Vorlage ihre Version behält |

Ein Versuch ist eine Bearbeitung einer Aufgabe: bei Diktor ein Satz, von „Satz anhören“ bis „Nächster Satz“. Ein Teil ist eine Übungsstelle in diesem Satz, also ein Wort, an dem ein Lernziel geübt wird.

## Ein Versuch: gemeinsame Felder und fachspezifische Einzelheiten

Gemeinsame Felder (jede Anwendung füllt sie, jede kann sie lesen):

| Feld | Bedeutung |
|---|---|
| `id`, `fach`, `bereich`, `aufgabe`, `anwendung` | siehe oben |
| `beginn`, `ende` | ISO-Zeitpunkte |
| `abschluss` | `richtig`, `loesung_gezeigt` oder `abgebrochen` |
| `pruefungen` | wie oft „Prüfen“ gedrückt wurde |
| `lernziele` | die Lernziele der Aufgabe |
| `teile[]` | je Teil: `id`, `lernziel`, `soll`, `antworten[]`, `hilfen[]` |
| `teile[].antworten[]` | `{ pruefung, wert }`, also was bei der n-ten Prüfung an dieser Stelle stand. `wert: null` heißt, dass an der Stelle nichts stand. Geschwärzte Werte tragen `geschwaerzt: true`. |
| `teile[].hilfen[]` | `{ nach_pruefung, art }` mit `art` = `markierung`, `gezielter_hinweis` (dazu `hinweis`) oder `loesung` |
| `unbekannt[]` | Felder, die nicht erfasst wurden (siehe Übernahme) |
| `herkunft` | nur bei übernommenen Daten |

Fachspezifisches steht unter `details.<anwendung>`. Andere Anwendungen müssen es nicht verstehen, dürfen es aber nicht verändern oder löschen. Für Diktor (`details.diktor`):

- `vorlage`, `satz` (ab 1), `hobby`, `woerter`
- `diagnose_regeln`: `{ name: "diktor.diagnose", version: 1 }`
- `abweichungen[]`: alle Abweichungen jeder Prüfung (`pruefung`, `art`, `soll`, `ist`, `zeichen`, `gross_klein`)
- `vorlesen`: wer vorgelesen hat, `{ art: "stimme" }` oder `{ art: "person", satz_angezeigt: n }`. Beim Vorlesen durch eine Person (z. B. Lehrkraft) zählt `satz_angezeigt`, wie oft der Satz der vorlesenden Person gezeigt wurde. Interpretation und Lernstand werten den Versuch gleich. Das Feld macht nur sichtbar, dass die Bedingungen andere waren.
- `hinweise[]`: welcher Hinweis nach welcher Prüfung gezeigt wurde und worauf er zielte (`ziel.teil` oder `ziel.abweichung`). Damit lässt sich nachvollziehen, welche Stelle ein Hinweis meinte, auch wenn danach zwei Fehler verbessert wurden.

### Datensparsamkeit

- Gespeichert wird nur der Ausschnitt, der für die Auswertung nötig ist: die Übungsstellen und die Abweichungen. Den ganzen Satz speichert Diktor nicht, er lässt sich über Vorlage und Version wiederherstellen.
- Namen aus dem Profil (Vorname, Freunde) werden in Antworten und Abweichungen geschwärzt (`wert: null, geschwaerzt: true`). Abweichungen an persönlichen Stellen tragen `persoenlich: true`. Der Lernverlauf enthält keine Namen; der Browser-Test „Keine Namen im Lernverlauf“ prüft das.
- Das Hobby steht im Versuch (`details.diktor.hobby`), weil es bestimmt, welcher Text geschrieben wurde. Es bleibt auch beim Export ohne Profil im Lernverlauf (Entscheidung Steffen, 2026-12-12).

## Speicherung im Browser

- IndexedDB, Datenbank `diktor`, Version 1. Speicher: `versuche` (Schlüssel `id`), `konflikte`, `meta` (Profil, Lerner-ID, letzter Export, Übernahmevermerk).
- Neue Versuche werden mit `add` geschrieben. Ein vorhandener Versuch wird dabei nie überschrieben.
- Beim Start fragt die App `navigator.storage.persist()` an. Die Lerndatei-Seite zeigt, ob der Browser dauerhaftes Speichern zugesagt hat. Ohne Zusage, und ohne IndexedDB (dann nur im Arbeitsspeicher), bittet sie darum, regelmäßig zu exportieren. Safari auf dem iPad kann Website-Daten nach längerer Nichtnutzung löschen. Der Export ist deshalb die eigentliche Sicherung.

## Übernahme aus der ersten Version (localStorage)

Diktor 0.1 speicherte je Übungsstelle `{ id, lernziel, vorlage, satz, wort, datum, ergebnis }` unter `diktor.versuche` und das Profil unter `diktor.profil`.

- Beim ersten Start von 0.2 werden die Einträge nach Vorlage, Satz und Zeitpunkt zu Versuchen gruppiert. Die alten Kennungen werden zu Teil-Kennungen, die Versuchs-Kennung ist `migriert-<erste alte Kennung>`. Eine wiederholte Übernahme erzeugt deshalb keine Doppel.
- Was damals nicht gespeichert wurde, steht in `unbekannt` (z. B. `beginn`, `pruefungen`, `details.diktor.abweichungen`). Diese Felder werden nicht geraten.
- Das alte Ergebnis steht unverändert in `details.diktor.alte_ergebnisse`. Die Interpretation macht daraus nur bei `auf_anhieb` „selbstständig“, alles andere wird „unklar“. Ob „nach Hinweis“ damals eine Markierung oder einen gezielten Hinweis bedeutete, lässt sich nicht mehr feststellen.
- Die alten localStorage-Einträge bleiben stehen. Ein Vermerk in `meta` verhindert eine zweite Übernahme. Das Kind sieht einmal die Meldung „… gespeicherte Ergebnisse aus der früheren Version wurden in die Lerndatei übernommen.“

## Export, Import und Zusammenführen

Export: „Lerndatei exportieren“ lädt `lerndatei-JJJJ-MM-TT.json` herunter. Enthalten sind alle Versuche aller Fächer, alle Auswertungen, aufbewahrte Konflikte, unbekannte Felder und, wenn gewünscht, das Profil.

Import („Lerndatei öffnen“) folgt festen Regeln:

1. **Beschädigte Datei** (kein JSON, falsches Format, Pflichtfelder fehlen, zu neue Version): Es wird nichts übernommen, und die Gründe werden angezeigt. Der Bestand bleibt unverändert.
2. **Anderes Lernprofil** (`lerner.id` weicht ab): Die Datei wird nur auf einem **wirklich leeren Gerät** übernommen und dann mit diesem Gerät verbunden. Leer heißt: kein Profil (auch kein Vorname, keine Hobbys, kein Pronomen, keine Klasse), keine Versuche, keine Konflikte, keine Auswertungen und keine Zusatzdaten (`geraetIstLeer()`). Ist schon etwas gespeichert, wird nichts übernommen. Sonst landen fremde Übungen unter dem Namen des Kindes, das auf dem Gerät angelegt ist.
3. **Versuche** werden über ihre `id` abgeglichen:
   - neue `id`: übernehmen
   - gleiche `id`, gleicher Inhalt: nichts tun. Ein erneuter Import erzeugt also keine Doppel.
   - gleiche `id`, anderer Inhalt: Der vorhandene Versuch bleibt. Der abweichende wird unter `konflikte[]` aufbewahrt und gemeldet. Es wird nichts stillschweigend überschrieben.
4. **Profil**: Es wird nur übernommen, wenn auf dem Gerät noch keines angelegt ist. Bei einer Abweichung bleibt das vorhandene, und das wird gemeldet.
5. **Auswertungen**: Sie werden je Fach übernommen, wenn es hier noch keine gibt. Liegen zwei verschiedene vor, gewinnt die mit dem neueren `berechnet_am`, und das wird gemeldet. Auswertungen sind abgeleitet und lassen sich neu berechnen, deshalb ist das vertretbar.
6. **Fremde Fächer und unbekannte Felder** werden vollständig aufbewahrt und wieder exportiert. Das prüfen ein Node-Test und ein Browser-Test mit der Mathe-Beispieldatei.

Der Vergleich „gleicher Inhalt“ arbeitet mit sortierten Schlüsseln (`kanonisch()`). Unterschiedliche Reihenfolge der Felder ist also kein Konflikt.

## Grenzen und offene Punkte

- Konflikte werden aufbewahrt, aber es gibt noch keine Ansicht, um sie aufzulösen. Geplant ist, dass ein großes Sprachmodell über eine API einen Vorschlag macht (siehe Tagebuch, 2026-12-12). Bis dahin bleibt alles unverändert erhalten.
- Ein Lernprofil auf mehreren Geräten funktioniert nur über Export und Import, nicht automatisch.
- Es gibt keine Verschlüsselung. Die Datei ist lesbares JSON. Wer sie hat, sieht den Lernverlauf und, falls mitexportiert, das Profil.
- Version 2 des Formats bräuchte eine Übernahmeregel. Dateien mit höherer Version lehnt die App ab, statt Felder zu verlieren.
