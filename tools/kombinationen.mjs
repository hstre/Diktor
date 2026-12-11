#!/usr/bin/env node
// Prüft alle Daten und schreibt jede Kombination aus Vorlage und Hobby
// in pruefung/kombinationen.md, damit eine Lehrkraft sie durchsehen kann.
//
//   node tools/kombinationen.mjs                 Standardprofil (Mira, sie, Ben)
//   node tools/kombinationen.mjs --alle-pronomen zusätzlich „er“ und ohne Pronomen

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ladeDaten, erzeugeIndex, DATEN } from './daten.mjs';
import { pruefeLernziele, pruefeHobby, pruefeVorlage } from '../src/pruefung.mjs';
import { waehleHobby, rendere, unmarkierteTreffer, ERSATZ_HOBBY } from '../src/vorlage.mjs';

const PROFILE = [
  { vorname: 'Mira', pronomen: 'sie', freunde: ['Ben'] },
  { vorname: 'Tom', pronomen: 'er', freunde: ['Ana'] },
  { vorname: 'Kim', pronomen: null, freunde: ['Lea'] },
];

const alleProfile = process.argv.includes('--alle-pronomen');
const profile = alleProfile ? PROFILE : PROFILE.slice(0, 1);

const { lernzieleDatei, lernzieleById, hobbys, vorlagen } = ladeDaten();

// 1. Struktur prüfen
const fehler = [
  ...pruefeLernziele(lernzieleDatei),
  ...hobbys.flatMap((h) => pruefeHobby(h, lernzieleById)),
  ...vorlagen.flatMap((v) => pruefeVorlage(v, lernzieleById)),
];
for (const h of hobbys) if (`${h.id}.json` !== h._datei) fehler.push(`Hobby ${h.id}: Dateiname sollte ${h.id}.json sein`);
for (const v of vorlagen) if (`${v.id}.json` !== v._datei) fehler.push(`Vorlage ${v.id}: Dateiname sollte ${v.id}.json sein`);
const ersatz = hobbys.find((h) => h.id === ERSATZ_HOBBY);
if (!ersatz) fehler.push(`Das Ersatzhobby „${ERSATZ_HOBBY}“ fehlt.`);

if (fehler.length) {
  console.error(`${fehler.length} Fehler in den Daten:\n` + fehler.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}

// 2. Kombinationen erzeugen
const fett = (satz) => {
  let aus = '', pos = 0;
  for (const s of satz.stellen) {
    aus += satz.text.slice(pos, s.start) + `**${s.wort}**`;
    pos = s.ende;
  }
  return aus + satz.text.slice(pos);
};

const zeilen = [];
const matrix = [];
let anzahlTexte = 0, anzahlSaetze = 0, anzahlWarnungen = 0;

for (const vorlage of vorlagen) {
  const lernziele = [...new Set(Object.values(vorlage.lernziele))];
  zeilen.push(`## ${vorlage.titel} (\`${vorlage.id}\`)`, '');
  zeilen.push(`Klassenstufen ${vorlage.klassenstufen.join(', ')} · Lernziele: ${lernziele.map((id) => lernzieleById.get(id).titel).join(', ')}`, '');
  const matrixZeile = { vorlage: vorlage.id, zellen: [] };

  for (const hobby of hobbys) {
    const wahl = waehleHobby(vorlage, hobby, ersatz);
    const ersetzt = wahl.ersatz && hobby.id !== ERSATZ_HOBBY;
    matrixZeile.zellen.push(ersetzt ? '→ allgemein' : `${wahl.belegungen.length}`);
    if (ersetzt) {
      zeilen.push(`### ${hobby.name}`, '', `> Kein passendes Wort. Die App verwendet die Fassung „${ersatz.name}“.`, '');
      continue;
    }
    zeilen.push(`### ${hobby.name}`, '');
    for (const belegung of wahl.belegungen) {
      for (const profil of profile) {
        const diktat = rendere(vorlage, { profil, hobby: wahl.hobby, belegung });
        anzahlTexte++;
        const woerter = Object.values(belegung).map((n) => n.wort).join(', ');
        const kopf = [woerter && `Wörter: ${woerter}`, alleProfile && `Profil: ${profil.vorname}, ${profil.pronomen ?? 'kein Pronomen'}`].filter(Boolean).join(' · ');
        if (kopf) zeilen.push(`*${kopf}*`, '');
        diktat.saetze.forEach((satz, i) => {
          anzahlSaetze++;
          zeilen.push(`${i + 1}. ${fett(satz)}`);
          zeilen.push(`   <br><sub>Abschnitte: ${satz.abschnitte.join(' / ')}</sub>`);
          for (const t of unmarkierteTreffer(satz, lernziele, lernzieleById)) {
            anzahlWarnungen++;
            zeilen.push(`   <br>⚠ „${t.wort}“ passt zum Prüfmuster von *${lernzieleById.get(t.lernziel).titel}*, ist aber nicht als Übungsstelle markiert.`);
          }
        });
        zeilen.push('', '- [ ] geprüft', '');
      }
    }
  }
  matrix.push(matrixZeile);
}

const kopf = [
  '# Kombinationen zur Durchsicht',
  '',
  'Automatisch erzeugt mit `node tools/kombinationen.mjs`. Nicht von Hand bearbeiten.',
  '',
  'Übungsstellen sind **fett**. ⚠ markiert Wörter, die zur Regel passen könnten, aber nicht gewertet werden.',
  '',
  `${vorlagen.length} Vorlagen · ${hobbys.length} Hobbys · ${anzahlTexte} Texte · ${anzahlSaetze} Sätze · ${anzahlWarnungen} Hinweise`,
  '',
  '## Übersicht',
  '',
  'Anzahl möglicher Fassungen je Vorlage und Hobby. „→ allgemein“: Das Hobby kann die Vorlage nicht füllen.',
  '',
  `| Vorlage | ${hobbys.map((h) => h.name).join(' | ')} |`,
  `|---|${hobbys.map(() => '---').join('|')}|`,
  ...matrix.map((m) => `| ${m.vorlage} | ${m.zellen.join(' | ')} |`),
  '',
];

writeFileSync(join(DATEN, 'index.json'), JSON.stringify(erzeugeIndex({ hobbys, vorlagen }), null, 2) + '\n');

const ziel = join(DATEN, '..', 'pruefung');
mkdirSync(ziel, { recursive: true });
writeFileSync(join(ziel, 'kombinationen.md'), [...kopf, ...zeilen].join('\n'));
console.log(`Daten in Ordnung. ${anzahlTexte} Texte mit ${anzahlSaetze} Sätzen, ${anzahlWarnungen} Hinweise → pruefung/kombinationen.md`);
