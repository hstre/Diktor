// Ebene 3 der Lerndatei: Kompetenzstand.
// Leitet aus den Interpretationen (Ebene 2) ab, was über mehrere Übungen
// hinweg gelingt, und schlägt die nächste Übung vor. Reine Funktionen; das
// Ergebnis kann als Zwischenstand in auswertungen.deutsch gespeichert werden,
// lässt sich aber jederzeit aus den Beobachtungen neu berechnen.

import { interpretiereVersuch, INTERPRETATION_REGELN } from './interpretation.mjs';

export const LERNSTAND_REGELN = Object.freeze({
  id: 'diktor.lernstand',
  version: 1,
  interpretation: { id: INTERPRETATION_REGELN.id, version: INTERPRETATION_REGELN.version },
  beschreibung: [
    'Gezählt wird je Lernziel in Gelegenheiten: ein Text (Vorlage) an einem Tag.',
    'Wird dieselbe Aufgabe (derselbe Satz) am selben Tag mehrmals geschrieben, zählt nur der erste Versuch. Wiederholen ist Üben, kein neuer Beleg.',
    'Eine Gelegenheit ist selbstständig, wenn alle eindeutig bewerteten Stellen des Lernziels selbstständig richtig waren. Sonst zählt die stärkste Hilfe: Lösung vor Hinweis vor Markierung. Gelegenheiten nur mit unklaren Stellen zählen nicht.',
    'Ausgewertet wird von der neuesten Gelegenheit rückwärts. Höchstens eine nicht selbstständige Gelegenheit wird dabei übergangen, wenn davor schon selbstständige liegen (Ausrutscher). Ältere Gelegenheiten vor einem zweiten Fehlschlag zählen nicht mehr: Spätere Erfolge ersetzen frühere Einschätzungen.',
    '„Gelingt“: In dieser Folge mindestens 2 selbstständige Gelegenheiten an mindestens 2 Tagen in mindestens 2 verschiedenen Texten.',
    '„Üben“: Die beiden neuesten Gelegenheiten waren nicht selbstständig.',
    '„Zu wenig Beobachtungen“: weniger als 2 Gelegenheiten oder alle an einem Tag. Eine einzelne Abweichung reicht für kein Urteil.',
    'Sonst „im Aufbau“.',
    'Wiederholung: „gelingt“ nach 3, 6, 12, 24, höchstens 30 Tagen (wächst mit jeder weiteren selbstständigen Gelegenheit); nach einem Ausrutscher nach 1 Tag. „Im Aufbau“ und „zu wenig“ nach 1 Tag, „üben“ sofort.',
  ],
});

export const STATUS = ['keine_beobachtung', 'zu_wenig_beobachtungen', 'im_aufbau', 'ueben', 'gelingt'];

/** Kalendertag (Ortszeit des Geräts) als JJJJ-MM-TT. */
export function tagVon(zeit) {
  const d = new Date(zeit);
  if (Number.isNaN(d.getTime())) return null;
  const zwei = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
}

// Rangfolge der Hilfen für eine Gelegenheit: höher = mehr Hilfe.
const HILFE_RANG = { selbststaendig: 0, verbessert_ohne_hilfe: 1, verbessert_nach_markierung: 2, verbessert_nach_hinweis: 3, offen: 4, loesung: 5 };
const ZAEHLER = { selbststaendig: 'selbststaendig', verbessert_ohne_hilfe: 'markierung', verbessert_nach_markierung: 'markierung', verbessert_nach_hinweis: 'hinweis', loesung: 'loesung', offen: 'offen', unklar: 'unklar' };

function leererZaehler() {
  return { selbststaendig: 0, markierung: 0, hinweis: 0, loesung: 0, offen: 0, unklar: 0 };
}

/**
 * Bildet die Gelegenheiten je Lernziel aus allen Versuchen.
 * Ergebnis: Map lernziel → { gelegenheiten (alt → neu), zaehler, belege }
 */
export function sammleGelegenheiten(versuche) {
  // Nur der erste Versuch je Aufgabe und Tag.
  const erste = new Map();
  for (const v of versuche) {
    if (v.fach !== 'deutsch') continue;
    const zeit = v.beginn ?? v.ende;
    const tag = tagVon(zeit);
    if (!tag) continue;
    const schluessel = `${v.aufgabe?.id}|${tag}`;
    const vorher = erste.get(schluessel);
    if (!vorher || String(zeit) < String(vorher.beginn ?? vorher.ende)) erste.set(schluessel, v);
  }

  const proZiel = new Map();
  const eintrag = (id) => {
    if (!proZiel.has(id)) proZiel.set(id, { gruppen: new Map(), zaehler: leererZaehler() });
    return proZiel.get(id);
  };
  for (const v of erste.values()) {
    const tag = tagVon(v.beginn ?? v.ende);
    for (const i of interpretiereVersuch(v)) {
      if (!i.lernziel) continue;
      const e = eintrag(i.lernziel);
      e.zaehler[ZAEHLER[i.verlauf] ?? 'unklar']++;
      const g = `${i.text}|${tag}`;
      if (!e.gruppen.has(g)) e.gruppen.set(g, { text: i.text, tag, zeit: i.zeit, stellen: [], versuche: new Set() });
      const gruppe = e.gruppen.get(g);
      gruppe.stellen.push(i.verlauf);
      gruppe.versuche.add(i.versuch);
      if (String(i.zeit) > String(gruppe.zeit)) gruppe.zeit = i.zeit;
    }
  }

  const ergebnis = new Map();
  for (const [id, e] of proZiel) {
    const gelegenheiten = [...e.gruppen.values()].map((g) => {
      const eindeutig = g.stellen.filter((s) => s !== 'unklar');
      const ergebnis = !eindeutig.length ? 'unklar'
        : eindeutig.reduce((a, b) => (HILFE_RANG[b] > HILFE_RANG[a] ? b : a), 'selbststaendig');
      return { text: g.text, tag: g.tag, zeit: g.zeit, ergebnis, stellen: g.stellen.length, versuche: [...g.versuche].sort() };
    }).sort((a, b) => String(a.zeit).localeCompare(String(b.zeit)));
    ergebnis.set(id, { gelegenheiten, zaehler: e.zaehler });
  }
  return ergebnis;
}

function addiereTage(tag, n) {
  const [j, m, d] = tag.split('-').map(Number);
  return tagVon(new Date(j, m - 1, d + n, 12));
}

/** Bewertet ein Lernziel aus seinen Gelegenheiten. */
export function bewerteLernziel(gelegenheiten, { jetzt = new Date().toISOString() } = {}) {
  const gezaehlt = gelegenheiten.filter((g) => g.ergebnis !== 'unklar');
  const heute = tagVon(jetzt);
  const basis = { gelegenheiten: gezaehlt.length, ausrutscher: false, folge: [] };
  if (!gezaehlt.length) return { ...basis, status: 'keine_beobachtung', faellig_am: heute, intervall_tage: 0 };

  // Rückwärts: höchstens ein Ausrutscher wird übergangen.
  const folge = [];
  let fehlschlaege = 0;
  for (let i = gezaehlt.length - 1; i >= 0; i--) {
    const g = gezaehlt[i];
    if (g.ergebnis !== 'selbststaendig') {
      fehlschlaege++;
      if (fehlschlaege > 1) break;
    }
    folge.push(g);
  }
  // Ein Fehlschlag am Anfang der Folge ist nur ihre Grenze, kein Ausrutscher.
  while (folge.length && folge.at(-1).ergebnis !== 'selbststaendig') folge.pop();
  const selbst = folge.filter((g) => g.ergebnis === 'selbststaendig');
  const ausrutscher = folge.some((g) => g.ergebnis !== 'selbststaendig');
  const tage = new Set(selbst.map((g) => g.tag));
  const texte = new Set(selbst.map((g) => g.text));
  const letzte = gezaehlt.at(-1);
  const zweiLetzte = gezaehlt.slice(-2);
  const alleTage = new Set(gezaehlt.map((g) => g.tag));

  let status;
  let intervall;
  if (selbst.length >= 2 && tage.size >= 2 && texte.size >= 2) {
    status = 'gelingt';
    intervall = ausrutscher ? 1 : Math.min(30, 3 * 2 ** (selbst.length - 2));
  } else if (zweiLetzte.length === 2 && zweiLetzte.every((g) => g.ergebnis !== 'selbststaendig')) {
    status = 'ueben';
    intervall = 0;
  } else if (gezaehlt.length < 2 || alleTage.size < 2) {
    status = 'zu_wenig_beobachtungen';
    intervall = 1;
  } else {
    status = 'im_aufbau';
    intervall = 1;
  }
  return {
    ...basis,
    status,
    ausrutscher: status === 'gelingt' && ausrutscher,
    folge: folge.reverse().map((g) => ({ tag: g.tag, text: g.text, ergebnis: g.ergebnis })),
    selbststaendig_in_folge: selbst.length,
    letzte: { tag: letzte.tag, text: letzte.text, ergebnis: letzte.ergebnis },
    intervall_tage: intervall,
    faellig_am: addiereTage(letzte.tag, intervall),
  };
}

/**
 * Berechnet den Lernstand für alle bekannten Lernziele.
 * lernziele: Liste aus data/lernziele.json (damit auch Ungeübtes erscheint).
 */
export function berechneLernstand(versuche, lernziele, { jetzt = new Date().toISOString() } = {}) {
  const gesammelt = sammleGelegenheiten(versuche);
  const ids = [...new Set([...lernziele.map((l) => l.id), ...gesammelt.keys()])];
  const heute = tagVon(jetzt);
  const ziele = {};
  for (const id of ids) {
    const g = gesammelt.get(id) ?? { gelegenheiten: [], zaehler: leererZaehler() };
    const bewertung = bewerteLernziel(g.gelegenheiten, { jetzt });
    ziele[id] = {
      ...bewertung,
      faellig: bewertung.faellig_am <= heute,
      zaehler: g.zaehler,
      belege: [...new Set(g.gelegenheiten.flatMap((x) => x.versuche))],
    };
  }
  return {
    regeln: { id: LERNSTAND_REGELN.id, version: LERNSTAND_REGELN.version, interpretation: LERNSTAND_REGELN.interpretation },
    berechnet_am: jetzt,
    grundlage: { versuche: versuche.filter((v) => v.fach === 'deutsch').length },
    lernziele: ziele,
  };
}

// Reihenfolge für die Empfehlung: kleinere Zahl zuerst.
const PRIORITAET = { ueben: 1, ausrutscher: 2, im_aufbau: 3, zu_wenig_beobachtungen: 4, gelingt: 5, keine_beobachtung: 6 };

function grund(z, titel) {
  switch (z.status) {
    case 'ueben': return `Bei ${titel} hast du zuletzt zweimal Hilfe gebraucht. Das üben wir noch einmal.`;
    case 'im_aufbau': return `${titel} klappt schon manchmal allein. Noch ein paar Übungen, dann sitzt es.`;
    case 'zu_wenig_beobachtungen': return `Zu ${titel} gibt es erst wenige Übungen. Noch eine, dann lässt sich mehr sagen.`;
    case 'gelingt': return z.ausrutscher
      ? `${titel} kannst du eigentlich. Zuletzt war ein Fehler dabei, deshalb kommt es bald noch einmal dran.`
      : `${titel} kannst du. Zur Sicherheit wiederholen wir es nach ${z.intervall_tage} Tagen.`;
    default: return `${titel} hast du noch nicht geübt.`;
  }
}

/**
 * Schlägt die nächste Übung vor.
 * vorlagen: Vorlagen mit { id, titel, klassenstufen, lernziele }.
 * Ergebnis: Liste von Vorschlägen, der beste zuerst:
 * { lernziel, vorlage, grund, status, faellig }
 */
export function empfehle(lernstand, vorlagen, lernzieleById, { klasse = null, versuche = [], anzahl = 3 } = {}) {
  let passend = vorlagen;
  if (klasse) {
    const k = vorlagen.filter((v) => v.klassenstufen.includes(klasse));
    if (k.length) passend = k;
  }
  // Wann wurde eine Vorlage zuletzt geschrieben?
  const zuletzt = new Map();
  for (const v of versuche) {
    const id = v.details?.diktor?.vorlage;
    const zeit = v.beginn ?? v.ende;
    if (id && String(zeit) > String(zuletzt.get(id) ?? '')) zuletzt.set(id, zeit);
  }

  const kandidaten = [];
  for (const [id, z] of Object.entries(lernstand.lernziele)) {
    const mitZiel = passend.filter((v) => Object.values(v.lernziele).includes(id));
    if (!mitZiel.length) continue;
    const schluessel = z.status === 'gelingt' && z.ausrutscher ? 'ausrutscher' : z.status;
    // Am längsten nicht geschriebene Vorlage zuerst, damit ein Erfolg nicht nur am selben Text hängt.
    const vorlage = [...mitZiel].sort((a, b) => String(zuletzt.get(a.id) ?? '').localeCompare(String(zuletzt.get(b.id) ?? '')) || a.id.localeCompare(b.id))[0];
    const titel = lernzieleById.get(id)?.titel ?? `„${id}“`;
    kandidaten.push({ lernziel: id, vorlage: vorlage.id, status: z.status, ausrutscher: z.ausrutscher, faellig: z.faellig, faellig_am: z.faellig_am, prioritaet: PRIORITAET[schluessel], grund: grund(z, titel) });
  }
  kandidaten.sort((a, b) =>
    (b.faellig - a.faellig) || (a.prioritaet - b.prioritaet) || String(a.faellig_am).localeCompare(String(b.faellig_am)) || a.lernziel.localeCompare(b.lernziel));
  // Jede Vorlage nur einmal vorschlagen.
  const gesehen = new Set();
  return kandidaten.filter((k) => !gesehen.has(k.vorlage) && gesehen.add(k.vorlage)).slice(0, anzahl);
}

/** Auswertung für die Lerndatei (auswertungen.deutsch). */
export function auswertungFuerLerndatei(lernstand) {
  return {
    regeln: { ...lernstand.regeln, beschreibung: LERNSTAND_REGELN.beschreibung },
    berechnet_am: lernstand.berechnet_am,
    grundlage: lernstand.grundlage,
    hinweis: 'Abgeleiteter Zwischenstand. Maßgeblich sind die Versuche; mit neueren Regeln neu berechnen.',
    lernziele: Object.fromEntries(Object.entries(lernstand.lernziele)
      .filter(([, z]) => z.status !== 'keine_beobachtung')
      .map(([id, z]) => [id, {
        status: z.status, ausrutscher: z.ausrutscher, gelegenheiten: z.gelegenheiten,
        zaehler: z.zaehler, faellig_am: z.faellig_am, belege: z.belege,
      }])),
  };
}

