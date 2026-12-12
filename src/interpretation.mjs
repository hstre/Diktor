// Ebene 2 der Lerndatei: Interpretation.
// Leitet aus den gespeicherten Beobachtungen ab, wie eine Übungsstelle
// gelungen ist und welche Fehlerursache plausibel ist. Wird nie gespeichert,
// sondern bei Bedarf neu berechnet – mit der jeweils gültigen Regelversion.

import { bewerteStelle, DIAGNOSE_REGELN } from './diagnose.mjs';

export const INTERPRETATION_REGELN = Object.freeze({
  id: 'diktor.interpretation',
  version: 1,
  diagnose: { id: DIAGNOSE_REGELN.id, version: DIAGNOSE_REGELN.version },
  beschreibung: [
    'Maßgeblich ist die erste Antwort an einer Stelle, bewertet mit den Diagnoseregeln.',
    'Lernziel bei der ersten Antwort erfüllt: selbstständig (auch wenn an anderen Stellen Hilfe nötig war).',
    'Lernziel zuerst verfehlt, später erfüllt: verbessert. Ob nach einer Markierung oder nach einem gezielten Hinweis für genau diese Stelle, entscheidet, welche Hilfe vor der verbesserten Antwort angezeigt wurde.',
    'Lernziel verfehlt und nicht verbessert, Lösung gezeigt: mit Lösung.',
    'Erste Antwort nicht eindeutig (fehlendes Wort, anderer Fehler, geschwärzt): unklar. Zählt nicht für den Kompetenzstand.',
    'Übernommene Altdaten (Diktor 0.1): nur „auf Anhieb“ ist eindeutig. Alles andere ist unklar, weil die alte Version Großschreibfehler nicht von Verwechslungen unterschied.',
  ],
});

export const VERLAEUFE = ['selbststaendig', 'verbessert_nach_markierung', 'verbessert_nach_hinweis', 'verbessert_ohne_hilfe', 'loesung', 'offen', 'unklar'];

function interpretiereAltenTeil(teil, versuch) {
  const alt = versuch.details?.diktor?.alte_ergebnisse?.[teil.id];
  if (alt === 'auf_anhieb') {
    return { erster: { befund: 'richtig', bewertung: 'erfuellt', ursache: null }, verlauf: 'selbststaendig', quelle: 'migration' };
  }
  return { erster: { befund: 'unbekannt', bewertung: 'unklar', ursache: null }, verlauf: 'unklar', quelle: 'migration' };
}

/** Interpretiert eine Stelle eines Versuchs. */
export function interpretiereTeil(teil, versuch) {
  if (versuch.herkunft?.art === 'migration' || (teil.unbekannt ?? []).includes('antworten')) {
    return interpretiereAltenTeil(teil, versuch);
  }
  const antworten = teil.antworten ?? [];
  const erste = antworten[0];
  if (!erste || erste.geschwaerzt || erste.wert == null) {
    return { erster: { befund: 'unbekannt', bewertung: 'unklar', ursache: null }, verlauf: 'unklar' };
  }
  const erster = bewerteStelle(teil.lernziel, teil.soll, erste.wert);
  if (erster.bewertung === 'erfuellt') return { erster, verlauf: 'selbststaendig' };
  if (erster.bewertung === 'unklar') return { erster, verlauf: 'unklar' };

  const verbessert = antworten.slice(1).find((a) => !a.geschwaerzt && bewerteStelle(teil.lernziel, teil.soll, a.wert).bewertung === 'erfuellt');
  const hilfen = teil.hilfen ?? [];
  if (verbessert) {
    const davor = hilfen.filter((h) => h.nach_pruefung != null && h.nach_pruefung < verbessert.pruefung);
    const verlauf = davor.some((h) => h.art === 'gezielter_hinweis') ? 'verbessert_nach_hinweis'
      : davor.some((h) => h.art === 'markierung') ? 'verbessert_nach_markierung' : 'verbessert_ohne_hilfe';
    return { erster, verlauf, verbessert_bei: verbessert.pruefung };
  }
  if (hilfen.some((h) => h.art === 'loesung')) return { erster, verlauf: 'loesung' };
  return { erster, verlauf: 'offen' };
}

/** Interpretiert alle Stellen eines Deutsch-Versuchs. Andere Fächer: leere Liste. */
export function interpretiereVersuch(versuch) {
  if (versuch.fach !== 'deutsch') return [];
  return (versuch.teile ?? []).map((teil) => ({
    versuch: versuch.id,
    teil: teil.id,
    lernziel: teil.lernziel,
    aufgabe: versuch.aufgabe?.id ?? null,
    text: versuch.details?.diktor?.vorlage ?? versuch.aufgabe?.id ?? null,
    zeit: versuch.beginn ?? versuch.ende ?? null,
    ...interpretiereTeil(teil, versuch),
  }));
}
