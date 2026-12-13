# Datenformat für Vorlagen und Hobbys

Stand: Version 1 (`diktor.vorlage/1`, `diktor.hobby/1`, `diktor.lernziele/1`)

## Grundidee

Die Geschichten werden **nicht frei erzeugt**. Sie werden aus zwei geprüften Bausteinen zusammengesetzt:

1. **Vorlagen** (`data/vorlagen/`): Diktattexte mit markierten Übungsstellen und typisierten Lücken.
2. **Hobby-Wörterbücher** (`data/hobbys/`): geprüfte Wörter und Wendungen pro Hobby, mit den Grammatikangaben, die zum Einsetzen nötig sind.

Jedes Wort im fertigen Diktat stammt damit aus einer geprüften Quelle. Korrekturlesen muss man nur die Bausteine und eine Stichprobe der Kombinationen, nicht jeden möglichen Text einzeln.

Ein Sprachmodell ist dafür nicht nötig. Es kann später hinzukommen, etwa um unbekannte Hobbys einem vorhandenen zuzuordnen.

## Lernziele (`data/lernziele.json`)

Ein gemeinsamer Katalog mit Kennungen der Form `fach.bereich.thema[.unterthema]`:

```
deutsch.rechtschreibung.das-dass.konjunktion
deutsch.rechtschreibung.doppelkonsonanten
```

Dieselben Kennungen stehen später in der Lerndatei des Kindes. Ein Mathe- oder Englischtrainer ergänzt eigene Einträge, etwa `mathematik.bruchrechnung.erweitern`.

| Feld | Bedeutung |
|---|---|
| `hinweis` | Erster Hinweis an das Kind, wenn an einer solchen Stelle ein Fehler ist |
| `pruefmuster` | Regulärer Ausdruck, der in der Durchsicht nicht markierte Wörter meldet, die zur Regel passen könnten |

## Vorlage

```json
{
  "format": "diktor.vorlage/1",
  "id": "das-dass-01",
  "titel": "Gemeinsam gebaut",
  "klassenstufen": [4, 5, 6],
  "lernziele": {
    "k": "deutsch.rechtschreibung.das-dass.konjunktion",
    "a": "deutsch.rechtschreibung.das-dass.artikel",
    "r": "deutsch.rechtschreibung.das-dass.relativpronomen"
  },
  "luecken": {
    "werk": { "typ": "nomen", "genus": "n", "rolle": "herstellbar" }
  },
  "saetze": [
    { "text": "{name} hofft, // [[dass|k]] [[das|a]] {werk:sg}, // [[das|r]] die beiden {werk.handlung:partizip} haben, // {werk.handlung:ergebnis_ns}." }
  ]
}
```

Ergebnis für das Hobby Fußball:

> Mira hofft, **dass** **das** Tor, **das** die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.

### Schreibweise im Satztext

| Schreibweise | Bedeutung |
|---|---|
| `[[dass\|k]]` | Übungsstelle. Das Wort wird für das Lernziel mit dem Kürzel `k` gewertet. |
| `//` | Grenze zwischen zwei Vorleseabschnitten |
| `{name}` | Vorname aus dem Profil |
| `{freund}` | Erster Freund aus dem Profil |
| `{pron:nom}` `{pron:akk}` `{pron:dat}` | sie/er in der passenden Form. Ohne Pronomen im Profil wird der Name eingesetzt. |
| `{^pron:nom}` | wie oben, mit großem Anfangsbuchstaben (Satzanfang) |
| `{hobby:aktivitaet_inf}` | Wendung aus dem Hobby, z. B. „Fußball spielen“ |
| `{werk:sg}` `{werk:pl}` | Nomen aus der Lücke `werk`, ohne Artikel |
| `{werk:nom_best}` `{werk:akk_best}` `{werk:dat_best}` | Nomen mit bestimmtem Artikel im passenden Fall, z. B. „den Ball“ |
| `{werk.handlung:infinitiv}` `…:partizip` `…:ergebnis_ns` | Was man mit dem Gegenstand macht |

### Lücken

Eine Lücke beschreibt, welche Wörter passen. Nur Wörter, die alle Bedingungen erfüllen, werden eingesetzt.

| Bedingung | Zweck |
|---|---|
| `genus` | Pflicht, wenn der Artikel fest im Text steht. Im das/dass-Diktat steht „das“ als Übungsstelle vor der Lücke, also muss das Nomen sächlich sein. |
| `rolle` | Damit der Satz inhaltlich passt: `herstellbar` (man baut oder malt es), `wuenschbar` (man bekommt es geschenkt), `zubehoer` (man holt es für das Hobby) |
| `lernziel` | Das Wort muss selbst ein Übungswort sein. Es wird dann als Übungsstelle markiert, ohne den Artikel. |

Zusätzlich gilt: `klassenstufe_ab` des Wortes darf nicht über der niedrigsten Klassenstufe der Vorlage liegen.

### Rückfall auf „allgemein“

Kann ein Hobby **eine** Lücke einer Vorlage nicht füllen, wird die **ganze** Vorlage mit dem Hobby `allgemein` gefüllt. Sonst entstünden Mischgeschichten (Controller-Kind holt eine Mappe und will dann Videospiele spielen).

## Hobby

```json
{
  "format": "diktor.hobby/1",
  "id": "fussball",
  "name": "Fußball",
  "synonyme": ["Fussball", "Kicken", "Fußballverein"],
  "nomen": [
    {
      "id": "tor", "wort": "Tor", "genus": "n", "plural": "Tore",
      "rollen": ["herstellbar"],
      "handlung": {
        "infinitiv": "aufbauen", "partizip": "aufgebaut", "hilfsverb": "haben",
        "ergebnis_ns": "beim ersten Schuss stehen bleibt"
      }
    },
    {
      "id": "ball", "wort": "Ball", "genus": "m", "rollen": ["zubehoer"],
      "lernziele": ["deutsch.rechtschreibung.doppelkonsonanten"]
    }
  ],
  "phrasen": {
    "aktivitaet_inf": "[[Fußball|deutsch.rechtschreibung.doppelkonsonanten]] spielen"
  }
}
```

- `synonyme` ordnen freie Profilangaben zu („Fußballverein“ → Fußball).
- In `phrasen` und `ergebnis_ns` können Übungsstellen mit der **vollen** Lernziel-Kennung markiert werden. Gewertet werden sie nur in Vorlagen, die dieses Lernziel üben. Sonst ist es normaler Text.
- `akk` und `dat` braucht man nur bei abweichenden Formen (der Hase → den Hasen).

## Ergebnis des Zusammensetzens

`rendere()` in `src/vorlage.mjs` liefert pro Satz:

```json
{
  "text": "Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.",
  "abschnitte": ["Mira hofft,", "dass das Tor,", "das die beiden aufgebaut haben,", "beim ersten Schuss stehen bleibt."],
  "stellen": [
    { "start": 12, "ende": 16, "wort": "dass", "lernziel": "deutsch.rechtschreibung.das-dass.konjunktion" },
    { "start": 17, "ende": 20, "wort": "das",  "lernziel": "deutsch.rechtschreibung.das-dass.artikel" },
    { "start": 26, "ende": 29, "wort": "das",  "lernziel": "deutsch.rechtschreibung.das-dass.relativpronomen" }
  ],
  "varianten": []
}
```

Derselbe Text dient zum Vorlesen (`abschnitte`) und für den Textvergleich (`text`, `stellen`). Der Vergleich findet Abweichungen, und `stellen` ordnet sie einem Lernziel zu.

## Arbeitsablauf

```
npm test          # Struktur und Zusammensetzen prüfen
npm run pruefen   # alle Kombinationen nach pruefung/kombinationen.md schreiben
```

`pruefung/kombinationen.md` ist zum Korrekturlesen gedacht: eine Übersicht, welches Hobby welche Vorlage füllen kann, und jeder erzeugte Text mit fett gesetzten Übungsstellen. Mit `--alle-pronomen` werden zusätzlich die Fassungen mit „er“ und ohne Pronomen ausgegeben.

Die JSON-Schemas in `schema/` ermöglichen Prüfung und Autovervollständigung im Editor (z. B. VS Code über `"$schema"`).

## Bekannte Grenzen und offene Entscheidungen

- **Ohne Pronomen wiederholt sich der Name.** „Kim weiß, …“ statt „Sie weiß, …“ ist korrekt, klingt aber auf Dauer schwerfällig. Vorlagen sollten Pronomen sparsam einsetzen. Ob das Profil ein Pronomen abfragt, ist noch zu entscheiden.
- **Nur ein Freund** wird verwendet (`{freund}` ist der erste Eintrag).
- **Nicht markierte Wörter werden nicht gewertet.** Schreibt ein Kind „Fusball“ in einer das/dass-Vorlage, zeigt der Vergleich den Fehler an, ordnet ihn aber keinem Lernziel zu. Das ist gewollt.
- **Wortarten:** Bisher gibt es nur Lücken für Nomen. Verben stecken in `handlung` und in fertigen Wendungen. Weitere Lückentypen kommen dazu, wenn Vorlagen sie brauchen.
- **Inhaltliche Passung** (z. B. ob man ein Pony „bekommen“ möchte) sichern nur die Rollen ab. Die Durchsicht durch eine Lehrkraft ersetzen sie nicht.
- **Urheberrecht:** Vorlagen werden neu geschrieben, nicht aus Schulbüchern übernommen.
