// Ebene 1 der Lerndatei: Beobachtung.
// Hält fest, was das Kind bei welcher Prüfung geschrieben hat, welche Hilfe es
// gesehen hat und ob die Lösung gezeigt wurde. Keine Bewertung, keine Namen.

import { DIAGNOSE_REGELN } from './diagnose.mjs';

const klein = (s) => String(s).toLocaleLowerCase('de-DE');

/** Ersetzt Namen aus dem Profil, damit sie nicht in den Lernverlauf gelangen. */
export function schwaerzer(namen = []) {
  const menge = new Set(namen.filter(Boolean).map(klein));
  return (wert) => (wert != null && menge.has(klein(wert)) ? null : wert);
}

function bereichVon(lernziele) {
  const teile = String(lernziele[0] ?? '').split('.');
  return teile.length >= 2 ? `${teile[0]}.${teile[1]}` : null;
}

/**
 * Baut einen Versuch im Format der Lerndatei (siehe docs/lerndatei.md).
 *
 * pruefungen: [{ diagnose, hinweis }] in der Reihenfolge der Prüfungen.
 *   hinweis ist der angezeigte gezielte Hinweis (oder null, wenn alles richtig war).
 * loesungGezeigt: true, wenn das Kind nach der letzten Prüfung die Lösung geöffnet hat.
 * namen: Vorname und Freunde aus dem Profil – werden geschwärzt.
 */
export function erstelleVersuch({ id, fassung, satzIndex, pruefungen, loesungGezeigt = false, beginn, ende, anwendung, namen = [], vorlesen = null }) {
  const satz = fassung.saetze[satzIndex];
  const schwaerze = schwaerzer(namen);
  const letzte = pruefungen.length;
  const lernziele = [...new Set(satz.stellen.map((s) => s.lernziel))];

  const teile = satz.stellen.map((stelle, i) => {
    const antworten = pruefungen.map((p, k) => {
      const wert = p.diagnose.stellen[i].ist;
      const geschwaerzt = schwaerze(wert);
      return geschwaerzt === null && wert ? { pruefung: k + 1, wert: null, geschwaerzt: true } : { pruefung: k + 1, wert };
    });
    const hilfen = [];
    pruefungen.forEach((p, k) => {
      if (p.diagnose.korrekt) return;
      if (p.diagnose.stellen[i].befund !== 'richtig') hilfen.push({ nach_pruefung: k + 1, art: 'markierung' });
      if (p.hinweis?.ziel?.teil === stelle.teil) hilfen.push({ nach_pruefung: k + 1, art: 'gezielter_hinweis', hinweis: p.hinweis.art });
    });
    if (loesungGezeigt) hilfen.push({ nach_pruefung: letzte, art: 'loesung' });
    return { id: stelle.teil, lernziel: stelle.lernziel, soll: stelle.wort, antworten, hilfen };
  });

  const abweichungen = [];
  const hinweise = [];
  pruefungen.forEach((p, k) => {
    p.diagnose.abweichungen.forEach((a, index) => {
      const persoenlich = a.persoenlich || (a.ist != null && schwaerze(a.ist) === null);
      abweichungen.push({
        pruefung: k + 1,
        index,
        art: a.art,
        soll: persoenlich ? null : a.soll,
        ist: persoenlich ? null : a.ist,
        zeichen: a.zeichen,
        gross_klein: a.nurGrossKlein,
        ...(persoenlich ? { persoenlich: true } : {}),
      });
    });
    if (p.hinweis) hinweise.push({ nach_pruefung: k + 1, art: p.hinweis.art, ziel: p.hinweis.ziel });
  });

  const richtig = pruefungen.at(-1)?.diagnose.korrekt ?? false;
  return {
    id,
    fach: 'deutsch',
    bereich: bereichVon(lernziele),
    aufgabe: { id: satz.aufgabe, version: fassung.vorlage_version ?? 1 },
    anwendung,
    beginn,
    ende,
    abschluss: richtig ? 'richtig' : loesungGezeigt ? 'loesung_gezeigt' : 'abgebrochen',
    pruefungen: letzte,
    lernziele,
    teile,
    details: {
      diktor: {
        vorlage: fassung.vorlage,
        satz: satzIndex + 1,
        hobby: fassung.hobby,
        woerter: fassung.woerter,
        diagnose_regeln: { id: DIAGNOSE_REGELN.id, version: DIAGNOSE_REGELN.version },
        abweichungen,
        hinweise,
        // Wer hat vorgelesen? 'stimme' (Sprachausgabe) oder 'person' (z. B. Lehrkraft).
        ...(vorlesen ? { vorlesen } : {}),
      },
    },
  };
}
