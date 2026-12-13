# Gerätetests (Schul-iPad)

Stand: 2026-12-12, Diktor 0.2.0.

Ein echtes iPad stand bisher nicht zur Verfügung. Diese Datei trennt deshalb klar:

- **A. Simuliert**: automatisch getestet in Chromium mit iPad-Emulation (Bildschirmgröße, Touch, User-Agent) und einer nachgebauten Sprachausgabe. Das ist kein Safari und keine echte iPad-Sprachausgabe.
- **B. Offen**: nur auf einem echten iPad prüfbar, noch nicht durchgeführt.

## A. Simuliert (automatisch, `npm run test:browser`)

| Bereich | Was geprüft wird | Test |
|---|---|---|
| Vorlesen | Beim Start eines Satzes wird der ganze Satz einmal vorgelesen, mit der lokalen deutschen Stimme. | `vorlesen.browser.test.mjs` |
| Wiederholen | „Noch einmal“ wiederholt den zuletzt gehörten Abschnitt. | dto. |
| Abschnitte | „Nächster Abschnitt“ liest den Satzanfang. | dto. |
| Tempo | „Langsamer vorlesen“ setzt das Tempo von 0,9 auf 0,7. | dto. |
| Nur lokale Stimme | Gibt es nur eine Netzstimme, kommt eine Meldung mit Anleitung, die Knöpfe sind gesperrt, und es wird nichts vorgelesen. | dto. |
| Keine Stimme | Meldung „keine deutsche Stimme installiert“ | dto. |
| Netzstimme erlauben | Erst nach dem Abschalten von „Nur Stimmen … auf dem Gerät“ (Profilseite) wird die Netzstimme benutzt. Die Wahl bleibt gespeichert. | dto. |
| Späte Stimmen | Meldet der Browser die Stimmen erst nach 0,6 s, wartet die App darauf. | dto. |
| Vorlesen durch eine Person | Ohne Stimme gibt es den Knopf „Eine Person liest vor“. Der Satz erscheint nur auf Knopfdruck in einem Blatt, das die Eingabe verdeckt. Das Gerät spricht nicht, und der Versuch vermerkt `vorlesen.art = "person"`. Als Einstellung auf der Profilseite gilt das auch mit vorhandener Stimme. | dto. |
| Tastatur | Das Eingabefeld hat `autocorrect=off`, `autocapitalize=off`, `spellcheck=false`, `autocomplete=off`. | dto. |
| Lerndatei | Speicherung in IndexedDB übersteht das Neuladen. Export und Import, Übernahme aus localStorage | `lerndatei.browser.test.mjs` |
| Ablauf | Das „Dass“-Beispiel von der Eingabe bis zur Empfehlung | `lernstand.browser.test.mjs` |

Was die Simulation **nicht** zeigt: ob Safari `localService` korrekt meldet, ob die Stimme wirklich ohne Netz spricht, wie die iPad-Tastatur reagiert und ob Safari die Daten behält.

## B. Offen: auf einem echten iPad prüfen

Vorbereitung: iPad mit aktuellem iPadOS, Safari. Diktor einmal mit Netz öffnen, danach Tests mit und ohne WLAN.
Bitte für jede Zeile Datum, iPad-Modell, iPadOS-Version und Ergebnis eintragen.

| # | Test | Erwartung | Ergebnis |
|---|---|---|---|
| 1 | **Vorlesen**: Diktat starten | Der Satz wird sofort mit einer deutschen Stimme vorgelesen. Profilseite zeigt „Vorlesestimme: … (de-DE, auf dem Gerät)“. | offen |
| 2 | Vorlesen **ohne WLAN** (Flugmodus) | Vorlesen funktioniert genauso. | offen |
| 3 | **Keine deutsche Stimme geladen** (falls herstellbar) | Meldung mit Anleitung, kein Vorlesen mit fremder Stimme | offen |
| 4 | Welche Stimmen meldet Safari? In der Konsole: `speechSynthesis.getVoices().filter(v => v.lang.startsWith('de')).map(v => [v.name, v.localService])` | Notieren. Melden alle `localService: true`? | offen |
| 3a | **Eine Person liest vor**: Satz anzeigen, vorlesen, verbergen, Kind schreibt | Das Blatt verdeckt das Eingabefeld vollständig, nach „Satz verbergen“ ist nichts mehr zu sehen. Prüfen, ob das Kind den Satz beim Halten des iPads sehen kann. | offen |
| 5 | **Wiederholen**: „Noch einmal“, „Nächster Abschnitt“ | Es wird jeweils der richtige Teil gelesen. Kein Abbruch nach dem ersten Tippen | offen |
| 6 | **Tempo**: „Langsamer vorlesen“ | hörbar langsamer, aber gut verständlich | offen |
| 7 | **Tastaturvorschläge**: Satz tippen | keine Wortvorschläge in der Leiste über der Tastatur | offen |
| 8 | **Autokorrektur**: „dass“ als „das“ tippen, Leertaste | Das Wort bleibt so stehen, wie es getippt wurde. | offen |
| 9 | **Großschreibung**: Satzanfang klein tippen | keine automatische Großschreibung | offen |
| 10 | Externe Tastatur (falls vorhanden) | wie 7–9 | offen |
| 11 | **Wiederherstellung der Lerndatei**: Diktat schreiben, Safari-Tab schließen, iPad neu starten, Diktor öffnen | Lernstand und Lerndatei unverändert | offen |
| 12 | Lerndatei **exportieren** | Die Datei landet in „Dateien“ (Downloads) und ist als JSON lesbar. | offen |
| 13 | Lerndatei auf einem zweiten iPad **öffnen** | Bericht „… neue Versuche übernommen“, Lernstand gleich | offen |
| 14 | Datei erneut öffnen | „0 neue Versuche übernommen“ | offen |
| 15 | Als Web-App zum Home-Bildschirm hinzufügen | Lerndatei der Web-App ist getrennt von Safari (das ist erwartbar). Prüfen und dokumentieren, ob die Meldung zum Speichern passt. | offen |
| 16 | Dauerhaftes Speichern: Lerndatei-Seite | Welcher Text erscheint („zugesagt“ oder „kann löschen“)? | offen |
| 17 | Längere Nichtnutzung (≥ 7 Tage, Safari-Tab) | Sind die Daten noch da? Safari löscht Website-Daten nach längerer Nichtnutzung unter Umständen. | offen |

## Bekannte Grenzen

- Ob eine Stimme lokal ist, meldet der Browser über `localService`. Diktor kann das nicht unabhängig nachprüfen. Test 2 (Flugmodus) ist deshalb der eigentliche Nachweis.
- Auch mit gesetzter Stimme bestimmt am Ende Safari, wie gesprochen wird. Diktor setzt die Stimme bei jedem Vorlesen ausdrücklich und spricht ohne erlaubte Stimme gar nicht.
- `autocorrect` und `autocapitalize` sind Safari-Attribute. Ob die Vorschlagsleiste der iPad-Tastatur wirklich verschwindet, hängt von iPadOS ab.
