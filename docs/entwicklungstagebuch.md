# Entwicklungstagebuch

Hier steht, was wann entschieden und gebaut wurde und warum. Verworfene Wege und offene Fragen stehen mit dabei, damit man später nachvollziehen kann, wie es zum jetzigen Stand kam.

Neue Einträge kommen oben dazu.

---

## 2026-12-13 – Lehrpläne der 16 Länder

### Auftrag

Für jedes Land klären, in welcher Klassenstufe die Lehrpläne Doppelkonsonanten und das/dass ansetzen. Daraus Vorlagen für einzelne Lernziele und Klassenstufen ableiten. Ergebnis mit allen Quellen: [`docs/lehrplaene.md`](lehrplaene.md).

### Gefunden

- **Doppelkonsonanten:** überall, wo ein Dokument vorlag, Grundschule. Einführung in Kl. 1/2 an Zweisilbern, Sicherung und `ck`/`tz` in Kl. 3/4.
- **das/dass:** nur selten ausdrücklich genannt. Die Belege reichen von SL Kl. 3/4 (Konjunktion „dass“ unterscheiden) über BW Kl. 5/6 (Subjunktion dass, Artikel und Relativpronomen) bis VERA-8 und den hessischen Abschlussarbeiten. Die meisten Grundschulpläne nennen nur allgemein Strategien.
- „dass“ steht als Funktionswort in den Grundwortschatzlisten von BE, SH und im hessischen Entwurf, aber nicht in denen von BY (3/4) und NRW.
- Der Saarländer Lehrplan rät, das und dass nicht gemeinsam einzuführen (Ranschburg’sche Hemmung). Das stützt Vorlagen für einzelne Lernziele.

### Nicht geschafft

- HB, HH (Bildungsplan 2022) und MV: Die Server lehnen den automatischen Abruf ab (403/502), auch über einen zweiten Weg.
- Thüringen: Den aktuellen Grundschullehrplan habe ich nicht gefunden, nur den vorläufigen von 1993.
- Ob der Saarländer Plan von 2009 noch gilt, ist offen.
- Die Suche lief nach Stichwörtern. „Nicht genannt“ heißt deshalb nicht, dass das Thema im Land nicht vorkommt.

### Folgerung (Vorschlag, noch nicht umgesetzt)

- Die Klassenstufen der vorhandenen Vorlagen (Doppelkonsonanten 3–4, das/dass 4–6) passen zu den Belegen.
- Neue Vorlagen, je mit einem Lernziel:
  - „das“ als Artikel für Kl. 3/4
  - „dass“ als Konjunktion für Kl. 4–6
  - Relativpronomen für Kl. 5/6
- Ein Bundesland-Feld im Profil bringt für diese zwei Themen kaum etwas. Stattdessen eine Klassenstufe je Lernziel, die sich in den Einstellungen überschreiben lässt.

### Nächste Schritte

1. Die fehlenden Pläne (HB, HH, MV, TH) von Hand im Browser laden und nachtragen.
2. Eine Lehrkraft schaut auf die Ableitung.
3. Danach die Vorlagen für einzelne Lernziele schreiben und mit `npm run pruefen` prüfen.

---

## 2026-12-13 – Fehler beim Import: fremde Lerndatei auf Gerät mit Profil

### Gemeldet

Steffen hat beim Prüfen von PR #2 mit Testdaten diesen Fall nachgestellt: Auf dem Gerät ist ein Kind mit Profil angelegt, hat aber noch nicht geübt. Öffnet man dann die Lerndatei eines anderen Kindes, übernimmt Diktor dessen Lerner-ID und Übungen und behält den bisherigen Namen. Fremde Übungen stehen damit unter dem falschen Namen.

### Ursache

`fuehreZusammen()` hat bei abweichender Lerner-ID nur geprüft, ob es schon **Versuche** gibt. Ein angelegtes Profil ohne Versuche galt als leer. Weil das vorhandene Profil Vorrang hat, blieb der Name, während Lerner-ID und Übungen aus der fremden Datei kamen. Mein ursprünglicher Test hatte nur die Fälle „Gerät mit Versuchen“ und „ganz leeres Gerät“ abgedeckt, nicht den Fall dazwischen.

### Behoben

- Neue Funktion `geraetIstLeer()` in `src/lerndatei.mjs`. Eine fremde Lerner-ID wird nur übernommen, wenn kein Profil (keinerlei Angaben, auch nicht Pronomen oder Klasse), keine Versuche, keine Konflikte, keine Auswertungen und keine Zusatzdaten da sind.
- Sonst wird die Datei abgelehnt, mit dem Grund: Auf dem Gerät ist schon ein Kind angelegt. Der Bestand bleibt unverändert.
- Tests, die vor dem Fix fehlschlugen und jetzt bestehen:
  - Node: der gemeldete Fall, und jeder Teil von „nicht leer“ einzeln
  - Browser: Profil „Lea“ anlegen, Miras Datei öffnen. Danach ist der Name noch Lea, die Lerner-ID unverändert und kein fremder Versuch gespeichert. Gegenprobe: Ohne den Fix schlägt der Browser-Test fehl.
- `docs/lerndatei.md`, Importregel 2, präzisiert.

### Folge für die Bedienung

Ein Kind, das schon auf einem Gerät angelegt ist, kann seine Lerndatei von einem anderen Gerät nur öffnen, wenn sie dieselbe Lerner-ID hat. Für den Fall „ein Gerät, mehrere Kinder nacheinander“ gibt es noch keinen Weg (z. B. Profil wechseln oder Gerät leeren). Das ist für den Schultest zu klären.

### Stand

93 Node-Tests, 15 Browser-Tests, `npm run pruefen`: alle in Ordnung.

---

## 2026-12-12 – Entscheidungen zu den offenen Fragen, Vorlesen durch eine Person

### Steffens Antworten

| Frage | Entscheidung | Folge |
|---|---|---|
| Soll eine Lehrkraft vorlesen können, wenn das Gerät keine Stimme hat? | **Ja** | umgesetzt (siehe unten) |
| Soll das Hobby beim Export ohne Profil wegfallen? | **Nein** | bleibt im Versuch. In `docs/lerndatei.md` vermerkt. |
| Wer löst Konflikte in der Lerndatei auf? | **Eventuell ein großes Modell über eine API** | geplant, noch nicht gebaut (siehe unten) |
| Braucht es Vorlagen für einzelne das/dass-Lernziele? | **Vermutlich ja. Dafür die Lehrpläne der einzelnen Bundesländer ansehen.** | eigener Arbeitsschritt, noch nicht begonnen |

### Gebaut: Vorlesen durch eine Person

- Ohne erlaubte Stimme enthält die Meldung den Knopf „Eine Person liest vor“. Das gilt dann für das ganze Diktat. Auf der Profilseite lässt es sich auch dauerhaft einschalten, auch wenn eine Stimme da ist (z. B. für Diktate im Unterricht).
- Statt der Vorleseknöpfe gibt es „Satz für die vorlesende Person anzeigen“. Ein Blatt über der ganzen Seite zeigt den Satz und seine Abschnitte, mit kurzen Hinweisen zum Vorlesen (Satzzeichen nicht mitsprechen, Schreibweise nicht betonen). „Satz verbergen“ entfernt den Text wieder aus der Seite.
- Der Versuch vermerkt `details.diktor.vorlesen = { art: 'person', satz_angezeigt: n }`. Der Lernstand wertet ihn wie jeden anderen Versuch. Ob das richtig ist, wissen wir nicht. Eine Person kann unbewusst betonen („dasss“). Mit dem Vermerk lässt sich das später getrennt auswerten.
- Tests: 2 Browser-Tests (ohne Stimme → Person; Einstellung trotz Stimme) und 1 Node-Test. Gerätetest Nr. 3a ergänzt: Kann das Kind beim Halten des iPads mitlesen?

Grenze: Ob das Kind wirklich nicht hinsieht, kann die App nicht prüfen. Das Blatt verbirgt den Satz nur, solange es nicht offen ist.

### Plan: Konflikte mit einem großen Modell auflösen

Noch nicht gebaut. Die Rahmenbedingungen, damit die Lerndatei-Regeln gelten:

- Nur auf ausdrücklichen Wunsch, mit Hinweis, dass Daten an einen fremden Dienst gehen. Ohne Netz oder ohne Zustimmung bleibt es wie heute: Beide Fassungen werden aufbewahrt.
- Geschickt werden nur die beiden widersprüchlichen Versuche. Kein Profil, keine Namen (die sind ohnehin geschwärzt), keine anderen Versuche.
- Das Modell macht einen Vorschlag mit Begründung. Übernommen wird erst nach Bestätigung durch eine Person, und es wird nie still überschrieben. Die verworfene Fassung bleibt in `konflikte[]` erhalten.
- Offene Punkte: welcher Anbieter, ob Schulen eine API-Anbindung datenschutzrechtlich dürfen und wer den Schlüssel verwaltet. Praktisch entstehen Konflikte nur, wenn zwei Anwendungen dieselbe Versuchs-ID mit anderem Inhalt schreiben. Das sollte selten sein. Erst bauen, wenn es vorkommt.

### Plan: Vorlagen je Lernziel und Lehrpläne

Noch nicht begonnen. Vorschlag für den Ablauf:

1. Für jedes Bundesland den Lehrplan Deutsch (Grundschule und Sekundarstufe I) heraussuchen: Fundstelle, Stand, in welcher Klassenstufe das/dass und Doppelkonsonanten vorkommen.
2. Daraus `klassenstufen` je Lernziel und Land ableiten. Das Profil bräuchte dann ein Feld „Bundesland“.
3. Vorlagen erzeugen, die jeweils nur ein Lernziel üben (z. B. nur „dass“ als Konjunktion). Das Datenformat erlaubt das schon. Die Empfehlung kann dann gezielt das schwächste Lernziel wählen.
4. Jede neue Vorlage läuft durch `npm run pruefen` und wird von einer Lehrkraft durchgesehen (`pruefung/kombinationen.md`).

---

## 2026-12-12 – Issue #1, Abschluss

### Gebaut

- **`docs/beispiel-dass.md`**: das „Dass“-Beispiel von der Eingabe über Diagnose, Hinweis, Beobachtung, Interpretation und Lernstand bis zur nächsten Übung. Es wird mit `npm run beispiel` (`tools/beispiel-dass.mjs`) aus dem echten Code erzeugt, nicht von Hand geschrieben. Bilder aus dem Browser-Durchlauf sind eingebunden.
- README auf den neuen Stand gebracht. Die alten Bilder, die noch das alte Hinweisverhalten zeigten, sind entfernt.

### Teststand

| Prüfung | Ergebnis |
|---|---|
| `npm test` (Node) | 90 bestanden, 0 fehlgeschlagen |
| `npm run test:browser` (Chromium, iPad-Emulation, simulierte Stimmen) | 12 bestanden, 0 fehlgeschlagen |
| `npm run pruefen` | Daten in Ordnung, 23 Texte mit 109 Sätzen, 0 Hinweise |
| Echtes iPad | nicht durchgeführt, siehe `docs/geraetetest.md` Teil B |

### Offene Fragen an Steffen

(Antworten zu 3–6: siehe Eintrag „Entscheidungen zu den offenen Fragen“.)

1. **Layer 9 / MIVP**: Die Originalquellen lagen nicht vor. Passt die Umsetzung der drei Ebenen (`docs/lerndatei.md`) zum Gedanken dahinter?
2. **Schwellen für „klappt schon“** (2 Gelegenheiten, 2 Tage, 2 Texte) und Abstände (3 → 30 Tage): Sind sie so in Ordnung, oder gibt es Vorgaben aus der Didaktik?
3. **Ohne lokale Stimme** kann das Kind das Diktat nicht hören. Soll es einen Modus geben, in dem eine Lehrkraft vorliest?
4. **Hobby im Lernverlauf**: Es steht im Versuch, weil es bestimmt, welcher Text geschrieben wurde. Soll es beim Export ohne Profil ebenfalls wegfallen?
5. **Konflikte in der Lerndatei** werden aufbewahrt, aber nicht angezeigt. Wer soll sie auflösen (Kind, Lehrkraft)?
6. Das/dass hat drei Lernziele, die Vorlagen üben immer alle drei. Braucht es Vorlagen, die gezielt nur eines üben?

### Grenzen der Diagnose (Zusammenfassung)

- Die Wortzuordnung ist ein Vergleich von Wortfolgen. Bei mehreren fehlenden oder zusätzlichen Wörtern dicht beieinander kann die Zuordnung zu einer Übungsstelle danebenliegen. Dann wird „unklar“ gespeichert, nicht „falsch“.
- Ein Hinweis zielt immer auf genau eine Stelle. Verbessert das Kind danach zwei Fehler, ist über `details.diktor.hinweise` nachvollziehbar, welcher gemeint war. Ob das Kind den Hinweis verstanden hat, lässt sich daraus nicht ablesen.
- Ursachen („Verwechslung“, „Verdopplung fehlt“) sind Vermutungen über die Schreibung, keine Diagnose über das Kind.

### Wie die nächste Sitzung weitermachen kann

1. Gerätetest am iPad nach `docs/geraetetest.md` Teil B. Ergebnisse dort eintragen.
2. Antworten auf die offenen Fragen einarbeiten.
3. Danach erst WebLLM (optional): Die Lerndatei und der Lernstand funktionieren ohne Modell und ohne Konto.

---

## 2026-12-12 – Issue #1, Schritt 4: Schul-iPad, lokaler Vorlesemodus

### Gebaut

- **`app/sprache.mjs`**:
  - Im lokalen Modus (Standard) nur deutsche Stimmen mit `localService === true`.
  - Ohne solche Stimme gibt es eine Meldung mit Anleitung (Bedienungshilfen → Gesprochene Inhalte → Stimmen). Die Vorleseknöpfe sind gesperrt, und es wird nicht vorgelesen.
  - Die Stimme wird bei jedem Vorlesen ausdrücklich gesetzt. Verschwindet die lokale Stimme, wechselt Diktor nicht auf eine Netzstimme.
  - Die App wartet beim Start bis zu 1,5 s auf die Stimmenliste.
- **Profilseite**:
  - Schalter „Nur Stimmen verwenden, die auf dem Gerät gespeichert sind (empfohlen)“ mit Erklärung, was beim Ausschalten passiert
  - Anzeige der benutzten Stimme. Das ist auch für den Gerätetest gedacht.
- **Tests**:
  - 8 Node-Tests für Stimmenwahl und Sprecher
  - 6 Browser-Tests mit simulierten Stimmen: lokal, nur Netz, keine, verspätet, Netz nach Opt-in, Tastatur-Attribute
- **`docs/geraetetest.md`**: simulierte Tests (Teil A) und offene Tests am echten iPad (Teil B, 17 Punkte mit Erwartung) getrennt.

### Grenzen, ehrlich

- Getestet ist eine nachgebaute Sprachausgabe in Chromium, kein Safari. Ob Safari auf dem iPad `localService` richtig meldet, ist offen. Der eigentliche Nachweis ist der Flugmodus-Test (Gerätetest Nr. 2).
- Ohne Stimme kann das Kind das Diktat nicht hören. Eine Notlösung (z. B. eine Lehrkraft liest vor, und der Satz wird nur ihr gezeigt) gibt es noch nicht. Das ist eine offene Frage an Steffen.
- Der Test „Stimmen kommen verspätet“ würde auch ohne das Warten beim Start bestehen, weil `sprich()` die Stimmen ohnehin neu abfragt. Das Warten sorgt vor allem dafür, dass beim ersten Bild keine falsche Meldung erscheint.

### Nächste Sitzung

Abschluss:

- „Dass“-Beispiel als nachvollziehbares Skript und Dokument
- README aktualisieren
- alle Tests laufen lassen
- PR zu Issue #1

---

## 2026-12-12 – Issue #1, Schritt 3: Lernstand und nächste Übung

### Gebaut

- **`src/lernstand.mjs`** mit versionierten Regeln `diktor.lernstand` v1. Die Regeln stehen in `docs/lerndatei.md` und im Code als Text.
  - Gezählt wird in Gelegenheiten: Lernziel × Text × Tag.
  - Nur der erste Versuch je Satz und Tag zählt.
  - Die Bewertung läuft rückwärts von der neuesten Gelegenheit. Ein Ausrutscher wird übergangen, ältere Fehlschläge vor einem zweiten zählen nicht mehr für das Urteil.
  - „Gelingt“ erst bei 2 selbstständigen Gelegenheiten an 2 Tagen in 2 Texten.
  - Wiederholungsabstände 3 → 6 → 12 → 24 → 30 Tage, nach einem Ausrutscher 1 Tag.
- **Zähler**, die selbstständig, nach Markierung, mit Hinweis, Lösung, nicht beendet und unklar trennen.
- **Empfehlung** mit Priorität und kurzem Grund. Sie wählt die Vorlage, die am längsten nicht geschrieben wurde, und beachtet die Klassenstufe.
- **App**:
  - neue Seite „Lernstand“ mit den Gruppen „klappt schon“, „übst du gerade“, „zu wenige Übungen“, „noch nicht geübt“
  - Karte „Als Nächstes“ auf Auswahl, Ende und Lernstand
  - Der Export enthält `auswertungen.deutsch` mit Regeln, Version, Zeitpunkt und Belegen (Versuchs-IDs).
- **Tests**:
  - 22 Node-Tests mit simulierten Verläufen: einzelner Ausrutscher, mehrere Versuche am selben Satz, derselbe Text an mehreren Tagen, spätere Erfolge nach anfänglichen Schwierigkeiten, zwei Fehlschläge in Folge, wachsende Abstände, Altdaten, andere Fächer.
  - 2 Browser-Tests: das „Dass“-Beispiel von der Eingabe bis zur Empfehlung und ein importierter Verlauf über drei Wochen.

### Was nicht auf Anhieb ging

- Die erste Fassung zählte einen Fehlschlag *vor* einer Erfolgsfolge als „Ausrutscher“. Das Kind hätte dann „Zuletzt war ein Fehler dabei“ gelesen, obwohl die letzten zwei Übungen fehlerfrei waren. Fehlschläge am Anfang der Folge sind jetzt nur ihre Grenze.
- Im Screenshot standen die Anführungszeichen doppelt („„das“ als Artikel“), weil die Lernziel-Titel schon welche enthalten.
- Ebenfalls im Screenshot: Ein Kind der Klasse 5 sah Doppelkonsonanten als „noch nicht geübt“, obwohl es dafür kein Diktat in seiner Stufe gibt. Ungeübtes erscheint jetzt nur, wenn es ein passendes Diktat gibt.

### Grenzen, ehrlich

- Die Schwellen (2/2/2) und Abstände sind gesetzt, nicht geprüft. Mit nur 4 Vorlagen (je 2 pro Thema) heißt „2 verschiedene Texte“ im Moment: beide Texte des Themas.
- Das/dass hat drei Lernziele, aber die Vorlagen decken immer alle drei zugleich ab. Die Empfehlung kann deshalb nicht gezielt nur „dass als Konjunktion“ üben lassen.
- Kommt eine Lerndatei aus einer anderen Zeitzone, können sich Kalendertage verschieben. Gerechnet wird in der Ortszeit des Geräts.
- Die Empfehlung „ab Sonntag“ ist ein Vorschlag. Das Kind kann jederzeit jedes Diktat schreiben.

### Nächste Sitzung

Schritt 4:

- Lokaler Vorlesemodus: nur lokale deutsche Stimmen, eine verständliche Meldung, wenn keine da ist, und kein stiller Wechsel auf eine Netzstimme.
- `docs/geraetetest.md`, die simulierte und offene Gerätetests getrennt aufführt.

---

## 2026-12-12 – Issue #1, Schritt 2: Lerndatei als gemeinsamer Kern

### Gebaut

- **Format `lerndatei` v1**: Beschreibung in `docs/lerndatei.md`, JSON-Schema in `schema/lerndatei.schema.json`.
  - Stabile Kennungen für Fach, Bereich, Lernziel, Aufgabe (`diktor.<vorlage>.s<n>` plus Vorlagenversion), Versuch (UUID) und Teil (Übungsstelle).
  - Gemeinsame Felder stehen oben, Fachspezifisches unter `details.<anwendung>`.
  - Das Profil steht getrennt vom Lernverlauf. Namen werden in den Versuchen geschwärzt.
- **Drei Ebenen**:
  - Beobachtung: `src/beobachtung.mjs`, speichert Antworten und Hilfen je Prüfung und Stelle.
  - Interpretation: `src/interpretation.mjs`, Regeln `diktor.interpretation` v1. Wird nicht gespeichert, sondern jedes Mal neu berechnet.
  - Kompetenzstand: `auswertungen.<fach>`, wird in Schritt 3 gefüllt.
- **`src/lerndatei.mjs`**: Prüfen, Lesen, Zusammenführen, Export, Übernahme der Altdaten. Reine Funktionen, in Node getestet.
- **`app/lernspeicher.mjs`**: IndexedDB mit Rückfall auf den Arbeitsspeicher. Dazu `storage.persist()` und die einmalige Übernahme aus localStorage. Die alten Einträge bleiben stehen.
- **Lerndatei-Seite** in der App:
  - Übersicht je Fach (fremde Fächer mit dem Vermerk „bewahrt sie auf“)
  - Speicherstatus und Datum des letzten Exports
  - Export mit und ohne Profil
  - Import mit Bericht (neu, vorhanden, Konflikte, Profil, Auswertungen)
- **Beispieldatei** Deutsch + Mathematik (`docs/beispiele/lerndatei-deutsch-mathematik.json`). Die beiden Deutsch-Versuche sind mit dem echten Code erzeugt, die Mathe-Versuche sind ausgedacht und nach dem Format aufgebaut.
- **Tests**:
  - Node: 60 Tests, darunter Zusammenführen, Doppelimport, Konflikt, fremdes Lernprofil, beschädigte Datei, Mathe bleibt bei Import und erneutem Export erhalten, Übernahme der Altdaten.
  - Browser (`npm run test:browser`, Chromium mit iPad-Emulation): 4 Tests für Übernahme, Speicherung über Neuladen, Import/Export der Beispieldatei und fremdes Profil.

### Was nicht auf Anhieb ging

- Alle vier Browser-Tests schlugen zuerst fehl. Ursache war kein Speicherfehler, sondern ein Zeitproblem in den Tests. Die App baut Ansichten asynchron auf (IndexedDB), und die Tests lasen noch die vorherige Seite. Ein Prüfskript zeigte, dass der Versuch korrekt in IndexedDB lag.
  - Lösung: Die Lerndatei-Ansicht wird jetzt synchron aufgebaut (Datum des letzten Exports steht im Speicher). Jede neue Ansicht erhöht außerdem einen Zähler `data-ansicht` am Wurzelelement, auf den die Tests warten.
  - Nebenbei fiel auf: Der Knopf „Lerndatei öffnen“ auf der Profilseite übergab das Klick-Ereignis als Meldung. Ist behoben.
- In `schreibeBestand` stand zuerst ein `await` innerhalb der IndexedDB-Transaktion. Safari schließt Transaktionen, sobald keine Anfrage mehr offen ist. Deshalb läuft das jetzt über `onsuccess`-Rückrufe.
- `\b` in einem Test-Regex passte nicht, weil `textContent` die Absätze ohne Leerzeichen aneinanderhängt („VersuchGespeichert“).

### Grenzen, ehrlich

- **Layer 9 / MIVP**: Die Originalquellen lagen mir nicht vor. Umgesetzt ist die Beschreibung im Auftrag (drei Ebenen, Ursache offen lassen, Einzelabweichung reicht nicht). Ob das dem Original entspricht, muss Steffen beurteilen.
- Bei übernommenen Altdaten ist nur „auf Anhieb“ sicher deutbar. „nach_hinweis“ bleibt unklar, weil 0.1 Markierung und Hinweis nicht getrennt hat.
- Konflikte werden aufbewahrt, aber es gibt noch keine Ansicht, um sie aufzulösen.
- Das Hobby steht im Lernverlauf. Ob es dort hingehört oder ins Profil, ist offen.
- Auf einem echten iPad ist nichts davon getestet. Vor allem offen: ob Safari IndexedDB nach Tagen ohne Nutzung behält und ob der Download der Exportdatei in der „Dateien“-App landet.

### Nächste Sitzung

Schritt 3: `src/lernstand.mjs` mit versionierten Kompetenzregeln. Geplant:

- Zählung je Lernziel, Text und Tag. Nur der erste Versuch je Aufgabe und Tag zählt.
- Ein Lernziel gilt erst nach mindestens zwei selbstständigen Erfolgen an zwei Tagen in zwei Texten als „gelingt“.
- Wiederholungen mit wachsenden Abständen.
- Getrennte Anzeige: selbstständig, mit Markierung, mit Hinweis, mit Lösung.
- Danach Lernstand-Seite und Empfehlung „Als Nächstes“. Auswertung nach `auswertungen.deutsch` mit Regeln und Belegen.

---

## 2026-12-12 – Issue #1, Schritt 1: Fehler präziser zuordnen

Auftrag: [Issue #1](https://github.com/hstre/Diktor/issues/1) bzw. `AUFTRAG.md`.

### Ausgangsfehler (reproduziert)

Eingabe „Mira hofft, **Dass** das Tor, …“. Der bisherige Code setzte die Übungsstelle „dass“ auf falsch und gab den das/dass-Hinweis aus:

```
Stellen: dass:false das:true das:true
Hinweis: Schau dir „Dass“ noch einmal an. Kannst du das Wort durch „dieses“ oder „welches“ ersetzen? …
```

Ursache: `vergleiche()` kannte nur „Token gleich / nicht gleich“. Eine Stelle galt schon bei abweichender Großschreibung als falsch. Jede falsche Stelle bekam dann den Hinweis ihres Lernziels.

### Gebaut

- **Regressionstest zuerst** (`tests/diagnose.test.mjs`). Vor der Umsetzung schlug er fehl.
- **`src/diagnose.mjs`** mit versionierten Regeln `diktor.diagnose` v1:
  - `bewerteStelle(lernziel, soll, ist)` liefert drei Werte:
    - `befund`: richtig | gross_klein | verwechslung | falsch | fehlt
    - `bewertung` bezogen auf das Lernziel: erfuellt | verfehlt | unklar
    - `ursache`, oder `null`, wenn sie offen bleibt
  - Großschreibung allein verschlechtert die Bewertung von das/dass nicht.
  - Bei den Doppelkonsonanten wird zwischen fehlender Verdopplung, überzähliger Verdopplung und einem anderen Fehler im Wort unterschieden.
  - `diagnostiziere(satz, eingabe)` liefert die Stellen samt Bewertung, die Abweichungen außerhalb der Stellen und alle Fehler in Satzreihenfolge.
  - `waehleHinweis()` wählt genau **einen** gezielten Hinweis. Vorrang hat die erste Stelle mit verfehltem Lernziel, sonst gilt der erste Fehler im Satz. Der Hinweis nennt den Ort („nach dem Komma“, „am Satzanfang“, „nach ‚hofft‘“) und hat ein **Ziel** (`{teil}` oder `{abweichung}`). Alle Fehler werden weiterhin markiert.
- **Stabile Kennungen für Übungsstellen** in `rendere()`:
  - `v1, v2 …` für Stellen aus dem Vorlagentext
  - `l.<lücke>` für Hobbywörter in Lücken
  - `p.<hobby>.<phrase>.<n>` für Markierungen in Hobbywendungen
  - Jeder Satz hat außerdem eine Aufgabenkennung `diktor.<vorlage>.s<n>`.
- **Persönliche Bereiche** (Namen, Pronomen) werden in `rendere()` als `persoenlich` markiert.
- **`src/beobachtung.mjs`**: Pro Übungsstelle werden alle Antworten festgehalten, außerdem jede gesehene Hilfe. Hilfen sind `markierung`, `gezielter_hinweis` (mit Hinweisart) und `loesung`, jeweils mit der Prüfung, nach der sie angezeigt wurde. Namen werden geschwärzt.
- Die App nutzt die neue Diagnose für Hinweise und Markierungen.

### Getestet (automatisiert, 43 Tests grün)

- Regression „Dass“ → „Schau dir die Groß- und Kleinschreibung nach dem Komma an.“, Stelle `bewertung: erfuellt`
- Echte Verwechslung (das ↔ dass, auch „Das“ statt „dass“), fehlendes Wort innerhalb und außerhalb einer Stelle, zusätzliches Wort, fehlendes Komma, falsches Satzzeichen, Großschreibung am Satzanfang, Rechtschreibfehler außerhalb einer Stelle, Doppelkonsonanten
- Mehrere Fehler in einem Satz. Der Hinweis gilt der ersten verfehlten Stelle. Fehlt das Komma in der Eingabe, sagt der Hinweis nicht „nach dem Komma“.
- **Zwei Fehler, ein gezielter Hinweis, beide verbessert:** Gespeichert wird, dass Stelle `v1` den Hinweis bekam und Stelle `v3` nur die Markierung.
- Namen erscheinen nirgends im gespeicherten Versuch, auch nicht, wenn das Kind einen Namen falsch schreibt.
- Browser (simuliert, iPad-Emulation): Die App zeigt beim „Dass“-Fall den richtigen Hinweis und markiert nur „Dass“.

### Grenzen der Diagnose

- „Unklar“ ist gewollt häufig. Beispiele: Ein fehlendes Wort an einer Stelle (vielleicht nicht gehört), „dahs“ statt „dass“ oder „Waßer“ statt „Wasser“ (gehört zum Thema s-Laute).
- Ein getrennt geschriebenes Wort („da ss“) wird als falsches Wort plus zusätzliches Wort erkannt, aber nicht zusammengeführt.
- Ob ein Hinweis das Kind tatsächlich erreicht hat (gelesen, verstanden), lässt sich nicht beobachten. Gespeichert wird nur, dass er angezeigt wurde.
- Die Ortsangabe ist bewusst einfach (Satzanfang, nach Komma/Doppelpunkt, nach dem vorherigen Wort). Sie kann einen Namen nennen. Das passiert nur in der Anzeige, nicht in der Lerndatei.

### Nächste Sitzung

Schritt 2 (Lerndatei). Die App speichert noch im alten Format (`localStorage`, Funktion `halteFest` in `app/app.mjs`). Das wird durch `erstelleVersuch()` und IndexedDB ersetzt.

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
