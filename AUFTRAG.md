# Diktor – Auftrag an Claude

**Aktueller Auftrag** · [Issue #1 – Fehlerdiagnose und fachübergreifende Lerndatei](https://github.com/hstre/Diktor/issues/1) · Stand 12. Dezember 2026

Lies zu Beginn dieser Aufgabe den folgenden Auftrag und prüfe Issue #1 auf Ergänzungen. Bei Abweichungen gilt die jüngste Anweisung von Steffen. Prüfe den aktuellen Entwicklungsstand und setze am ersten offenen Punkt an. Halte nach jedem Arbeitsschritt im [Entwicklungstagebuch](https://github.com/hstre/Diktor/blob/claude/gifted-goldberg-7rpjvk/docs/entwicklungstagebuch.md) fest, was funktioniert, was offen ist und wie die nächste Sitzung weiterarbeiten kann.

Claude, bitte entwickle Diktor auf Basis deines [bisherigen Prototyps](https://github.com/hstre/Diktor/tree/claude/gifted-goldberg-7rpjvk) weiter. Setze die folgenden Schritte um, teste sie und dokumentiere die Ergebnisse im Entwicklungstagebuch. Behalte die personalisierten Vorlagen, die vorgegebenen Lernziele und das abschnittsweise Vorlesen bei.

## 1. Fehler präziser zuordnen

Beginne mit einem Regressionstest für diesen reproduzierten Fall.

- Solltext „Mira hofft, **dass** das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.“
- Eingabe „Mira hofft, **Dass** das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.“
- Erwartung „Schau dir die Groß- und Kleinschreibung nach dem Komma an.“ Die Wahl von *dass* ist richtig. Die Großschreibung darf die Bewertung der Unterscheidung *das/dass* nicht verschlechtern.

Prüfe auch echte Verwechslungen, fehlende und zusätzliche Wörter, Satzzeichen sowie mehrere Fehler im selben Satz. Halte pro Übungsstelle fest, welche Hilfe tatsächlich angezeigt wurde. Wenn das Kind zwei Fehler nach nur einem gezielten Hinweis verbessert, muss sich später nachvollziehen lassen, welcher Stelle der Hinweis galt.

## 2. Die persönliche Lerndatei als gemeinsamen Kern bauen

Übertrage den für Diktor relevanten Gedanken aus Layer 9 und MIVP. Trenne drei Ebenen.

1. **Beobachtung** – Was hat das Kind bei welchem Versuch geschrieben, welche Hilfe hat es gesehen und was hat es selbst korrigiert?
2. **Interpretation** – Welche Fehlerursache ist plausibel? Bei Mehrdeutigkeit bleibt die Ursache offen.
3. **Kompetenzstand** – Was lässt sich aus mehreren unabhängigen Übungen ableiten? Eine einzelne Abweichung reicht für eine dauerhafte Schwächenzuschreibung nicht aus. Spätere Erfolge müssen frühere Einschätzungen korrigieren können.

Speichere Beobachtungen so, dass sich Bewertungen bei geänderten Regeln neu berechnen lassen. Dokumentiere die Bewertungsregeln, ihre Version und die zugrunde liegenden Versuche. Speichere nur die dafür benötigten Ausschnitte. Halte persönliche Profilangaben wie Freundesnamen vom fachübergreifenden Lernverlauf getrennt.

- [ ] Definiere ein versioniertes, dokumentiertes JSON-Format mit stabilen Kennungen für Fach, Bereich, Lernziel, Aufgabe und Versuch. Trenne gemeinsame Felder von fachspezifischen Details.
- [ ] Nutze IndexedDB lokal und übernimm vorhandene Versuche aus localStorage ohne Datenverlust. Kennzeichne fehlende historische Angaben als unbekannt.
- [ ] Ermögliche Export, Import und Zusammenführen. Wiederholter Import darf keine Versuche verdoppeln. Beschädigte Dateien und widersprüchliche Einträge dürfen vorhandene Daten nicht still überschreiben.
- [ ] Belege die Wiederverwendbarkeit mit einer Beispieldatei für Deutsch und Mathematik. Teste, dass Diktor beim Einlesen und erneuten Exportieren die Mathematikdaten vollständig erhält. Ein eigener Mathematiktrainer ist dafür entbehrlich.

## 3. Lernstand und nächste Übung

Zeige dem Kind verständlich, was bereits gelingt, wo noch zu wenig Beobachtungen vorliegen und was es als Nächstes üben kann. Begründe die Empfehlung knapp. Unterscheide selbstständige Erfolge, Korrekturen mit Hilfe und angezeigte Lösungen. Plane Wiederholungen mit wachsendem Abstand. Teste mit simulierten Lernverläufen, dass ein einzelner Ausrutscher, mehrere Versuche am selben Satz und spätere selbstständige Erfolge angemessen gewichtet werden.

## 4. Einsatz auf dem Schul-iPad

Biete einen verlässlich lokalen Vorlesemodus an. Fehlt eine nachweislich lokale deutsche Stimme, zeige eine verständliche Meldung und vermeide einen stillen Wechsel auf eine Netzwerkstimme. Prüfe Vorlesen, Wiederholen, Tempo, Tastaturvorschläge, Autokorrektur und die Wiederherstellung der Lerndatei auf einem echten Schul-iPad, sobald eines verfügbar ist. Dokumentiere simulierte Tests und offene Gerätetests getrennt.

## Abschluss

Arbeite die Schritte in dieser Reihenfolge ab. Ein fehlendes Testgerät soll die übrige Entwicklung nicht aufhalten. WebLLM bleibt ein späterer, optionaler Versuch. Die Kernfunktionen müssen ohne Sprachmodell und ohne Benutzerkonto funktionieren.

Ergänze automatisierte Tests, führe die Testsuite und die Vorlagenprüfung aus und lege einen Pull Request mit Bezug auf diesen Auftrag vor. Dokumentiere auch fehlgeschlagene Ansätze, offene Fragen und Grenzen der Diagnose. Zeige am Beispiel „Dass“ den Weg von der Eingabe über die Rückmeldung bis zur nächsten Übung.
