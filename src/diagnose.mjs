// Fehlerdiagnose: ordnet Abweichungen den Übungsstellen zu, bewertet pro
// Stelle, ob das Lernziel erfüllt ist, und wählt einen gezielten Hinweis.
//
// Die Bewertungsregeln sind versioniert. Gespeichert werden nur Beobachtungen
// (was geschrieben wurde, welche Hilfe zu sehen war). Die Bewertung lässt sich
// daraus mit jeder Regelversion neu berechnen (siehe lernstand.mjs).

import { vergleiche, zerlegeInToken, istWort } from './vergleich.mjs';

export const DIAGNOSE_REGELN = Object.freeze({
  id: 'diktor.diagnose',
  version: 1,
  beschreibung: [
    'Gleiche Schreibung: richtig, Lernziel erfüllt.',
    'Nur Groß-/Kleinschreibung abweichend: Lernziel erfüllt (die Regel des Lernziels wurde angewendet).',
    'das/dass: Steht das jeweils andere Wort da, ist das Lernziel verfehlt (Verwechslung). Andere Schreibungen: offen.',
    'Doppelkonsonanten: Unterscheidet sich das Wort nur in der Verdopplung von Buchstaben, ist das Lernziel verfehlt. Ist der verdoppelte Buchstabe des Sollworts vorhanden und der Fehler woanders, ist das Lernziel erfüllt. Sonst offen.',
    'Fehlendes Wort an einer Übungsstelle: offen (das Kind hat das Wort vielleicht nicht gehört).',
    'Unbekanntes Thema: nur exakte oder bis auf Groß-/Kleinschreibung gleiche Schreibung zählt als erfüllt, sonst offen.',
  ],
});

/** Thema eines Lernziels aus seiner Kennung: deutsch.rechtschreibung.das-dass.konjunktion → das-dass */
export function themaVon(lernziel) {
  return String(lernziel).split('.')[2] ?? null;
}

const klein = (s) => s.toLocaleLowerCase('de-DE');
const entdoppelt = (s) => klein(s).replace(/(\p{L})\1+/gu, '$1');
const verdoppelungen = (s) => [...klein(s).matchAll(/(\p{L})\1/gu)].map((m) => m[0]);

/**
 * Bewertet eine Übungsstelle.
 * befund:    richtig | gross_klein | verwechslung | falsch | fehlt
 * bewertung: erfuellt | verfehlt | unklar   (bezogen auf das Lernziel)
 * ursache:   plausible Ursache oder null, wenn sie offen bleibt
 */
export function bewerteStelle(lernziel, soll, ist) {
  if (ist == null || ist === '') return { befund: 'fehlt', bewertung: 'unklar', ursache: null };
  if (ist === soll) return { befund: 'richtig', bewertung: 'erfuellt', ursache: null };
  if (klein(ist) === klein(soll)) return { befund: 'gross_klein', bewertung: 'erfuellt', ursache: 'gross_klein' };

  switch (themaVon(lernziel)) {
    case 'das-dass': {
      const i = klein(ist);
      if ((i === 'das' || i === 'dass') && i !== klein(soll)) {
        return { befund: 'verwechslung', bewertung: 'verfehlt', ursache: 'das_dass_verwechselt' };
      }
      return { befund: 'falsch', bewertung: 'unklar', ursache: null };
    }
    case 'doppelkonsonanten': {
      if (entdoppelt(ist) === entdoppelt(soll)) {
        const ursache = ist.length < soll.length ? 'verdopplung_fehlt'
          : ist.length > soll.length ? 'verdopplung_zuviel' : 'verdopplung_falsche_stelle';
        return { befund: 'verwechslung', bewertung: 'verfehlt', ursache };
      }
      const noetig = verdoppelungen(soll);
      if (noetig.length && noetig.every((d) => klein(ist).includes(d))) {
        return { befund: 'falsch', bewertung: 'erfuellt', ursache: null };
      }
      return { befund: 'falsch', bewertung: 'unklar', ursache: null };
    }
    default:
      return { befund: 'falsch', bewertung: 'unklar', ursache: null };
  }
}

const ueberlappt = (a, b) => a.start < b.ende && b.start < a.ende;

/**
 * Vergleicht die Eingabe mit dem Satz und bewertet jede Übungsstelle.
 * Ergebnis:
 *   korrekt, variante, vergleich (für die Markierungen)
 *   stellen:      Übungsstellen mit ist, befund, bewertung, ursache
 *   abweichungen: Fehler außerhalb von Übungsstellen (falsch, fehlt, zuviel)
 *   fehler:       alle Fehler in Satzreihenfolge, als Verweise auf stellen/abweichungen
 */
export function diagnostiziere(satz, eingabe) {
  const vergleich = vergleiche(satz, eingabe);
  const { schritte } = vergleich;
  const refToken = zerlegeInToken(satz.text);
  const schrittVonRef = new Map();
  schritte.forEach((s, i) => { if (s.ref) schrittVonRef.set(s.ref.index, i); });

  // Das Wort davor in der Sollfassung und ob es in der Eingabe richtig dasteht.
  const vorherVon = (refIndex) => {
    if (refIndex == null || refIndex <= 0) return null;
    const t = refToken[refIndex - 1];
    return { text: t.text, vorhanden: schritte[schrittVonRef.get(t.index)]?.typ === 'gleich' };
  };

  const stellen = satz.stellen.map((stelle) => {
    const betroffen = [];
    schritte.forEach((s, i) => { if (s.ref && ueberlappt(s.ref, stelle)) betroffen.push(i); });
    const ist = vergleich.korrekt ? stelle.wort : betroffen.map((i) => schritte[i].ein?.text).filter(Boolean).join(' ');
    const refIndex = betroffen.length ? schritte[betroffen[0]].ref.index : null;
    return {
      ...stelle,
      ist,
      ...bewerteStelle(stelle.lernziel, stelle.wort, ist),
      ordnung: betroffen.length ? betroffen[0] : Infinity,
      refIndex,
      vorher: vorherVon(refIndex),
    };
  });

  const abweichungen = [];
  if (!vergleich.korrekt) {
    let letzteRef = null;
    schritte.forEach((s, i) => {
      if (s.typ !== 'gleich' && !(s.ref && satz.stellen.some((st) => ueberlappt(s.ref, st)))) {
        const token = (s.ref ?? s.ein).text;
        abweichungen.push({
          art: s.typ,
          soll: s.ref?.text ?? null,
          ist: s.ein?.text ?? null,
          zeichen: !istWort(token),
          nurGrossKlein: Boolean(s.nurGrossKlein),
          refIndex: s.ref?.index ?? null,
          vorher: s.ref ? vorherVon(s.ref.index) : (letzteRef ? { text: letzteRef.text, vorhanden: true } : null),
          persoenlich: Boolean(s.ref && (satz.persoenlich ?? []).some((p) => ueberlappt(s.ref, p))),
          ordnung: i,
        });
      }
      if (s.ref) letzteRef = s.ref;
    });
  }

  const fehler = [
    ...stellen.map((s, index) => ({ typ: 'stelle', index, ordnung: s.ordnung, aktiv: s.befund !== 'richtig' })).filter((f) => f.aktiv),
    ...abweichungen.map((a, index) => ({ typ: 'abweichung', index, ordnung: a.ordnung })),
  ].sort((a, b) => a.ordnung - b.ordnung).map(({ typ, index }) => ({ typ, index }));

  return { korrekt: vergleich.korrekt, variante: vergleich.variante, vergleich, stellen, abweichungen, fehler };
}

function ortVon(x) {
  if (x.refIndex === 0) return 'am Satzanfang';
  if (!x.vorher?.vorhanden) return null;
  switch (x.vorher.text) {
    case ',': return 'nach dem Komma';
    case ':': return 'nach dem Doppelpunkt';
    case '„': case '"': case '“': return 'am Anfang der wörtlichen Rede';
    default: return null;
  }
}

function grossKleinHinweis(x) {
  const ort = ortVon(x);
  return ort ? `Schau dir die Groß- und Kleinschreibung ${ort} an.` : `Schau dir die Groß- und Kleinschreibung bei „${x.ist}“ an.`;
}

function wortFehltHinweis(x) {
  const ort = ortVon(x);
  if (ort) return `Da fehlt ein Wort ${ort}.`;
  if (x.vorher) return `Da fehlt ein Wort nach „${x.vorher.text}“.`;
  return 'Da fehlt ein Wort.';
}

function hinweisFuerStelle(s, lernzieleById) {
  const ziel = { teil: s.teil };
  switch (s.befund) {
    case 'gross_klein':
      return { art: 'gross_klein', text: grossKleinHinweis(s), ziel, lernziel: null };
    case 'fehlt':
      return { art: 'wort_fehlt', text: wortFehltHinweis(s), ziel, lernziel: null };
    case 'verwechslung': {
      const ort = ortVon(s);
      const blick = ort ? `Schau dir „${s.ist}“ ${ort} an.` : `Schau dir „${s.ist}“ noch einmal an.`;
      const regel = lernzieleById?.get(s.lernziel)?.hinweis ?? '';
      return { art: 'lernziel', text: `${blick} ${regel}`.trim(), ziel, lernziel: s.lernziel };
    }
    default:
      return { art: 'schreibung', text: `Schau dir „${s.ist}“ noch einmal an.`, ziel, lernziel: null };
  }
}

function hinweisFuerAbweichung(a, index) {
  const ziel = { abweichung: index };
  if (a.art === 'falsch') {
    if (a.nurGrossKlein) return { art: 'gross_klein', text: grossKleinHinweis(a), ziel, lernziel: null };
    if (a.zeichen) return { art: 'satzzeichen', text: `Schau dir das Satzzeichen „${a.ist}“ an.`, ziel, lernziel: null };
    return { art: 'schreibung', text: `Schau dir „${a.ist}“ noch einmal an.`, ziel, lernziel: null };
  }
  if (a.art === 'fehlt') {
    if (a.zeichen) {
      const text = a.vorher ? `Schau dir die Satzzeichen nach „${a.vorher.text}“ an.` : 'Schau dir die Satzzeichen am Satzanfang an.';
      return { art: 'satzzeichen', text, ziel, lernziel: null };
    }
    return { art: 'wort_fehlt', text: wortFehltHinweis(a), ziel, lernziel: null };
  }
  if (a.zeichen) return { art: 'satzzeichen', text: `Schau dir das Satzzeichen „${a.ist}“ an. Gehört es dorthin?`, ziel, lernziel: null };
  return { art: 'wort_zuviel', text: `Schau dir „${a.ist}“ an. Gehört das Wort in den Satz?`, ziel, lernziel: null };
}

/**
 * Wählt genau einen gezielten Hinweis. Vorrang hat die erste Übungsstelle, an
 * der das Lernziel verfehlt ist, danach der erste Fehler im Satz. Alle Fehler
 * werden zusätzlich markiert. Der Hinweis verrät die Lösung nicht.
 * ziel: { teil } oder { abweichung } – damit lässt sich später nachvollziehen,
 * welcher Stelle der Hinweis galt.
 */
export function waehleHinweis(diagnose, lernzieleById) {
  if (diagnose.korrekt) return null;
  const f = diagnose.fehler.find((x) => x.typ === 'stelle' && diagnose.stellen[x.index].bewertung === 'verfehlt') ?? diagnose.fehler[0];
  if (!f) return null;
  return f.typ === 'stelle'
    ? hinweisFuerStelle(diagnose.stellen[f.index], lernzieleById)
    : hinweisFuerAbweichung(diagnose.abweichungen[f.index], f.index);
}
