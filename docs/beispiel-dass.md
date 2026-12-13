# Beispiel „Dass“: von der Eingabe bis zur nächsten Übung

Erzeugt mit `npm run beispiel` (`tools/beispiel-dass.mjs`) aus dem echten Code. Nicht von Hand bearbeiten.

Vorlage `das-dass-01` (Version 1), Hobby Fußball, Satz 3:

> Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.

Übungsstellen: „dass“ (konjunktion, Teil `v1`), „das“ (artikel, Teil `v2`), „das“ (relativpronomen, Teil `v3`)

## 1. Eingabe

> Mira hofft, Dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.

## 2. Diagnose (Regeln `diktor.diagnose` v1)

| Stelle | Soll | Ist | Befund | Bewertung fürs Lernziel |
|---|---|---|---|---|
| v1 | dass | Dass | gross_klein | erfuellt |
| v2 | das | das | richtig | erfuellt |
| v3 | das | das | richtig | erfuellt |

Fehler außerhalb der Übungsstellen: keine.

Die Großschreibung von „Dass“ ist ein Fehler, aber kein das/dass-Fehler. Das Lernziel gilt als **erfüllt**.

## 3. Hinweis

> **Schau dir die Groß- und Kleinschreibung nach dem Komma an.**

<img src="bilder/dass-hinweis.png" width="360" alt="Hinweis zur Groß- und Kleinschreibung nach dem Komma">

Art: `gross_klein`, Ziel: `{"teil":"v1"}`. Der Hinweis zielt also auf die Abweichung, nicht auf das Lernziel das/dass.

## 4. Verbesserung

> Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.

Ergebnis: richtig.

## 5. Beobachtung (gespeichert in der Lerndatei)

Gespeichert werden die Antworten an den Übungsstellen, Fehler außerhalb davon (hier keine) und welcher Hinweis worauf zielte. Der ganze Satz und Namen werden nicht gespeichert. Das „Dass“ steht in `teile[0].antworten`:

```json
{
  "id": "beispiel-dass-1",
  "fach": "deutsch",
  "bereich": "deutsch.rechtschreibung",
  "aufgabe": {
    "id": "diktor.das-dass-01.s3",
    "version": 1
  },
  "anwendung": {
    "id": "diktor",
    "version": "0.2.0"
  },
  "beginn": "2026-12-12T09:00:00.000Z",
  "ende": "2026-12-12T09:01:10.000Z",
  "abschluss": "richtig",
  "pruefungen": 2,
  "lernziele": [
    "deutsch.rechtschreibung.das-dass.konjunktion",
    "deutsch.rechtschreibung.das-dass.artikel",
    "deutsch.rechtschreibung.das-dass.relativpronomen"
  ],
  "teile": [
    {
      "id": "v1",
      "lernziel": "deutsch.rechtschreibung.das-dass.konjunktion",
      "soll": "dass",
      "antworten": [
        {
          "pruefung": 1,
          "wert": "Dass"
        },
        {
          "pruefung": 2,
          "wert": "dass"
        }
      ],
      "hilfen": [
        {
          "nach_pruefung": 1,
          "art": "markierung"
        },
        {
          "nach_pruefung": 1,
          "art": "gezielter_hinweis",
          "hinweis": "gross_klein"
        }
      ]
    },
    {
      "id": "v2",
      "lernziel": "deutsch.rechtschreibung.das-dass.artikel",
      "soll": "das",
      "antworten": [
        {
          "pruefung": 1,
          "wert": "das"
        },
        {
          "pruefung": 2,
          "wert": "das"
        }
      ],
      "hilfen": []
    },
    {
      "id": "v3",
      "lernziel": "deutsch.rechtschreibung.das-dass.relativpronomen",
      "soll": "das",
      "antworten": [
        {
          "pruefung": 1,
          "wert": "das"
        },
        {
          "pruefung": 2,
          "wert": "das"
        }
      ],
      "hilfen": []
    }
  ],
  "details": {
    "diktor": {
      "vorlage": "das-dass-01",
      "satz": 3,
      "hobby": "fussball",
      "woerter": {
        "werk": "tor"
      },
      "diagnose_regeln": {
        "id": "diktor.diagnose",
        "version": 1
      },
      "abweichungen": [],
      "hinweise": [
        {
          "nach_pruefung": 1,
          "art": "gross_klein",
          "ziel": {
            "teil": "v1"
          }
        }
      ]
    }
  }
}
```

## 6. Interpretation (Regeln `diktor.interpretation` v1, nicht gespeichert)

| Teil | Lernziel | erste Antwort | Verlauf |
|---|---|---|---|
| v1 | konjunktion | gross_klein / erfuellt | **selbststaendig** |
| v2 | artikel | richtig / erfuellt | **selbststaendig** |
| v3 | relativpronomen | richtig / erfuellt | **selbststaendig** |

## 7. Lernstand (Regeln `diktor.lernstand` v1)

„dass“ als Konjunktion: Status **zu_wenig_beobachtungen**, 1 Gelegenheit, Zähler {"selbststaendig":1,"markierung":0,"hinweis":0,"loesung":0,"offen":0,"unklar":0}, wieder fällig am 2026-12-13.

Ein einzelner Satz an einem Tag reicht für kein Urteil, auch kein positives.

## 8. Nächste Übung

Das/dass wurde heute geübt und ist erst morgen wieder fällig (zu wenige Beobachtungen → Abstand 1 Tag). Für heute schlägt Diktor deshalb das Thema vor, das noch nicht geübt wurde.

1. **Ein Nachmittag in der Sonne** (`doppelkonsonanten-01`): Doppelkonsonanten nach kurzem Selbstlaut hast du noch nicht geübt.
2. **Endlich ist es da** (`das-dass-02`), ab 2026-12-13: Zu „das“ als Artikel gibt es erst wenige Übungen. Noch eine, dann lässt sich mehr sagen.

<img src="bilder/dass-ende.png" width="360" alt="Ende des Diktats mit „Als Nächstes“"> <img src="bilder/lernstand.png" width="360" alt="Lernstand nach dem ersten Diktat">

(Die Bilder zeigen einen ganzen Diktatdurchlauf aus dem Browser-Test, Klasse 5. Deshalb ist dort Doppelkonsonanten nicht im Angebot, und der Vorschlag ist das zweite das/dass-Diktat ab morgen.)

In der App erscheint der erste Vorschlag als Karte „Als Nächstes“ auf der Ende-Seite, der Diktat-Auswahl und der Lernstand-Seite. Das bildet auch der Browser-Test `tests/browser/lernstand.browser.test.mjs` ab (ganzer Diktatdurchlauf).
