// Das „Dass“-Beispiel aus Issue #1, Schritt für Schritt mit dem echten Code:
// Eingabe → Diagnose → Hinweis → Verbesserung → Beobachtung → Interpretation
// → Lernstand → nächste Übung.
// Aufruf: npm run beispiel   (schreibt docs/beispiel-dass.md)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ladeDaten, DATEN } from './daten.mjs';
import { rendere, waehleHobby } from '../src/vorlage.mjs';
import { diagnostiziere, waehleHinweis, DIAGNOSE_REGELN } from '../src/diagnose.mjs';
import { erstelleVersuch } from '../src/beobachtung.mjs';
import { interpretiereVersuch } from '../src/interpretation.mjs';
import { berechneLernstand, empfehle } from '../src/lernstand.mjs';

const daten = ladeDaten();
const ersatz = daten.hobbys.find((h) => h.id === 'allgemein');
const vorlage = daten.vorlagen.find((v) => v.id === 'das-dass-01');
const fussball = daten.hobbys.find((h) => h.id === 'fussball');
const wahl = waehleHobby(vorlage, fussball, ersatz);
const belegung = wahl.belegungen.find((b) => JSON.stringify(b).includes('tor')) ?? wahl.belegungen[0];
const profil = { vorname: 'Mira', pronomen: 'sie', freunde: ['Ana'], hobbys: ['Fußball'], klasse: 4 };
const fassung = rendere(vorlage, { profil, hobby: wahl.hobby, belegung });
const satzIndex = 2;
const satz = fassung.saetze[satzIndex];
const SOLL = 'Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.';
if (satz.text !== SOLL) throw new Error(`Unerwarteter Satz: ${satz.text}`);

const eingaben = [SOLL.replace(', dass', ', Dass'), SOLL];
const pruefungen = eingaben.map((e) => {
  const diagnose = diagnostiziere(satz, e);
  return { diagnose, hinweis: waehleHinweis(diagnose, daten.lernzieleById) };
});
const versuch = erstelleVersuch({
  id: 'beispiel-dass-1', fassung, satzIndex, pruefungen,
  beginn: '2026-12-12T09:00:00.000Z', ende: '2026-12-12T09:01:10.000Z',
  anwendung: { id: 'diktor', version: '0.2.0' }, namen: ['Mira', 'Ana'],
});
const interpretation = interpretiereVersuch(versuch);
const jetzt = '2026-12-12T09:05:00.000Z';
const lernziele = [...daten.lernzieleById.values()];
const stand = berechneLernstand([versuch], lernziele, { jetzt });
const vorschlaege = empfehle(stand, daten.vorlagen, daten.lernzieleById, { klasse: profil.klasse, versuche: [versuch], anzahl: 3 });

const json = (x) => ['```json', JSON.stringify(x, null, 2), '```'].join('\n');
const K = 'deutsch.rechtschreibung.das-dass.konjunktion';
const [p1, p2] = pruefungen;

const md = `# Beispiel „Dass“: von der Eingabe bis zur nächsten Übung

Erzeugt mit \`npm run beispiel\` (\`tools/beispiel-dass.mjs\`) aus dem echten Code. Nicht von Hand bearbeiten.

Vorlage \`${vorlage.id}\` (Version ${fassung.vorlage_version}), Hobby Fußball, Satz ${satzIndex + 1}:

> ${SOLL}

Übungsstellen: ${satz.stellen.map((s) => `„${s.wort}“ (${s.lernziel.split('.').at(-1)}, Teil \`${s.teil}\`)`).join(', ')}

## 1. Eingabe

> ${eingaben[0]}

## 2. Diagnose (Regeln \`${DIAGNOSE_REGELN.id}\` v${DIAGNOSE_REGELN.version})

| Stelle | Soll | Ist | Befund | Bewertung fürs Lernziel |
|---|---|---|---|---|
${p1.diagnose.stellen.map((s) => `| ${s.teil} | ${s.wort} | ${s.ist} | ${s.befund} | ${s.bewertung} |`).join('\n')}

Fehler außerhalb der Übungsstellen: ${p1.diagnose.abweichungen.length ? p1.diagnose.abweichungen.map((a) => `${a.art} („${a.soll ?? ''}“ → „${a.ist ?? ''}“)`).join('; ') : 'keine'}.

Die Großschreibung von „Dass“ ist ein Fehler, aber kein das/dass-Fehler. Das Lernziel gilt als **erfüllt**.

## 3. Hinweis

> **${p1.hinweis.text}**

<img src="bilder/dass-hinweis.png" width="360" alt="Hinweis zur Groß- und Kleinschreibung nach dem Komma">

Art: \`${p1.hinweis.art}\`, Ziel: \`${JSON.stringify(p1.hinweis.ziel)}\`. Der Hinweis zielt also auf die Abweichung, nicht auf das Lernziel das/dass.

## 4. Verbesserung

> ${eingaben[1]}

Ergebnis: ${p2.diagnose.korrekt ? 'richtig' : 'noch nicht richtig'}.

## 5. Beobachtung (gespeichert in der Lerndatei)

Gespeichert werden die Antworten an den Übungsstellen, Fehler außerhalb davon (hier keine) und welcher Hinweis worauf zielte. Der ganze Satz und Namen werden nicht gespeichert. Das „Dass“ steht in \`teile[0].antworten\`:

${json({ ...versuch, details: { diktor: { ...versuch.details.diktor } } })}

## 6. Interpretation (Regeln \`diktor.interpretation\` v1, nicht gespeichert)

| Teil | Lernziel | erste Antwort | Verlauf |
|---|---|---|---|
${interpretation.map((i) => `| ${i.teil} | ${i.lernziel.split('.').at(-1)} | ${i.erster.befund} / ${i.erster.bewertung} | **${i.verlauf}** |`).join('\n')}

## 7. Lernstand (Regeln \`diktor.lernstand\` v1)

„dass“ als Konjunktion: Status **${stand.lernziele[K].status}**, ${stand.lernziele[K].gelegenheiten} Gelegenheit, Zähler ${JSON.stringify(stand.lernziele[K].zaehler)}, wieder fällig am ${stand.lernziele[K].faellig_am}.

Ein einzelner Satz an einem Tag reicht für kein Urteil, auch kein positives.

## 8. Nächste Übung

Das/dass wurde heute geübt und ist erst morgen wieder fällig (zu wenige Beobachtungen → Abstand 1 Tag). Für heute schlägt Diktor deshalb das Thema vor, das noch nicht geübt wurde.

${vorschlaege.map((v, i) => `${i + 1}. **${daten.vorlagen.find((x) => x.id === v.vorlage).titel}** (\`${v.vorlage}\`)${v.faellig ? '' : `, ab ${v.faellig_am}`}: ${v.grund}`).join('\n')}

<img src="bilder/dass-ende.png" width="360" alt="Ende des Diktats mit „Als Nächstes“"> <img src="bilder/lernstand.png" width="360" alt="Lernstand nach dem ersten Diktat">

(Die Bilder zeigen einen ganzen Diktatdurchlauf aus dem Browser-Test, Klasse 5. Deshalb ist dort Doppelkonsonanten nicht im Angebot, und der Vorschlag ist das zweite das/dass-Diktat ab morgen.)

In der App erscheint der erste Vorschlag als Karte „Als Nächstes“ auf der Ende-Seite, der Diktat-Auswahl und der Lernstand-Seite. Das bildet auch der Browser-Test \`tests/browser/lernstand.browser.test.mjs\` ab (ganzer Diktatdurchlauf).
`;

writeFileSync(join(DATEN, '..', 'docs', 'beispiel-dass.md'), md);
console.log('docs/beispiel-dass.md geschrieben.');
console.log(`Hinweis: ${p1.hinweis.text}`);
console.log(`Verlauf dass: ${interpretation.find((i) => i.lernziel === K)?.verlauf}`);
console.log(`Nächste Übung: ${vorschlaege[0]?.vorlage} – ${vorschlaege[0]?.grund}`);
