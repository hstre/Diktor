// Lernstand mit simulierten Lernverläufen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berechneLernstand, bewerteLernziel, sammleGelegenheiten, empfehle, auswertungFuerLerndatei, tagVon, LERNSTAND_REGELN } from '../src/lernstand.mjs';
import { migriereAltdaten } from '../src/lerndatei.mjs';

const K = 'deutsch.rechtschreibung.das-dass.konjunktion';
const A = 'deutsch.rechtschreibung.das-dass.artikel';
const DK = 'deutsch.rechtschreibung.doppelkonsonanten';
const LERNZIELE = [K, A, 'deutsch.rechtschreibung.das-dass.relativpronomen', DK].map((id) => ({ id, titel: id.split('.').at(-1) }));
const BY_ID = new Map(LERNZIELE.map((l) => [l.id, l]));
const VORLAGEN = [
  { id: 'das-dass-01', titel: 'Gemeinsam gebaut', klassenstufen: [4, 5, 6], lernziele: { k: K, a: A } },
  { id: 'das-dass-02', titel: 'Endlich ist es da', klassenstufen: [4, 5, 6], lernziele: { k: K, a: A } },
  { id: 'doppelkonsonanten-01', titel: 'Sonne', klassenstufen: [3, 4], lernziele: { d: DK } },
  { id: 'doppelkonsonanten-02', titel: 'Bereit', klassenstufen: [3, 4], lernziele: { d: DK } },
];

// Verläufe einer Stelle: wie sie im Versuch gespeichert wären.
const ANTWORT = {
  selbst: { antworten: ['dass'], hilfen: [] },
  gross: { antworten: ['Dass', 'dass'], hilfen: [{ nach_pruefung: 1, art: 'markierung' }, { nach_pruefung: 1, art: 'gezielter_hinweis', hinweis: 'gross_klein' }] },
  markierung: { antworten: ['das', 'dass'], hilfen: [{ nach_pruefung: 1, art: 'markierung' }] },
  hinweis: { antworten: ['das', 'dass'], hilfen: [{ nach_pruefung: 1, art: 'markierung' }, { nach_pruefung: 1, art: 'gezielter_hinweis', hinweis: 'lernziel' }] },
  loesung: { antworten: ['das'], hilfen: [{ nach_pruefung: 1, art: 'markierung' }, { nach_pruefung: 1, art: 'loesung' }] },
  unklar: { antworten: [''], hilfen: [] },
};

let n = 0;
/** Ein Versuch an einem Satz: tag 'TT' im Dezember 2026, Stellen mit dem Lernziel „dass“. */
function versuch(vorlage, satz, tag, ...verlaeufe) {
  const id = `v${++n}`;
  const zeit = `2026-12-${tag}T10:${String(n % 60).padStart(2, '0')}:00`;
  return {
    id, fach: 'deutsch', bereich: 'deutsch.rechtschreibung',
    aufgabe: { id: `diktor.${vorlage}.s${satz}`, version: 1 },
    beginn: zeit, ende: zeit, abschluss: 'richtig', pruefungen: 1, lernziele: [K],
    teile: verlaeufe.map((art, i) => ({
      id: `v${i + 1}`, lernziel: K, soll: 'dass',
      antworten: ANTWORT[art].antworten.map((wert, j) => ({ pruefung: j + 1, wert })),
      hilfen: ANTWORT[art].hilfen,
    })),
    details: { diktor: { vorlage, satz } },
  };
}

const stand = (versuche, jetzt = '2026-12-20T09:00:00') => berechneLernstand(versuche, LERNZIELE, { jetzt });
const ziel = (versuche, jetzt) => stand(versuche, jetzt).lernziele[K];

test('ohne Versuche: keine Beobachtung, sofort fällig', () => {
  const z = ziel([]);
  assert.equal(z.status, 'keine_beobachtung');
  assert.equal(z.faellig, true);
});

test('ein einzelner Ausrutscher ist kein Urteil', () => {
  const z = ziel([versuch('das-dass-01', 3, '10', 'hinweis')]);
  assert.equal(z.status, 'zu_wenig_beobachtungen');
  assert.equal(z.gelegenheiten, 1);
});

test('ein einzelner Erfolg ist auch kein Urteil', () => {
  assert.equal(ziel([versuch('das-dass-01', 3, '10', 'selbst')]).status, 'zu_wenig_beobachtungen');
});

test('Großschreibfehler bei „Dass“ zählt als selbstständig für das/dass', () => {
  const z = ziel([versuch('das-dass-01', 3, '10', 'gross'), versuch('das-dass-02', 2, '12', 'selbst')]);
  assert.equal(z.status, 'gelingt');
  assert.equal(z.zaehler.selbststaendig, 2);
});

test('mehrere Versuche am selben Satz am selben Tag: nur der erste zählt', () => {
  const versuche = [
    versuch('das-dass-01', 3, '10', 'hinweis'),
    versuch('das-dass-01', 3, '10', 'selbst'),
    versuch('das-dass-01', 3, '10', 'selbst'),
    versuch('das-dass-01', 3, '10', 'selbst'),
  ];
  const z = ziel(versuche);
  assert.equal(z.gelegenheiten, 1);
  assert.equal(z.zaehler.hinweis, 1);
  assert.equal(z.zaehler.selbststaendig, 0);
  assert.equal(z.status, 'zu_wenig_beobachtungen');
});

test('derselbe Text an mehreren Tagen reicht nicht für „gelingt“', () => {
  const z = ziel([
    versuch('das-dass-01', 3, '10', 'selbst'),
    versuch('das-dass-01', 3, '11', 'selbst'),
    versuch('das-dass-01', 3, '12', 'selbst'),
  ]);
  assert.equal(z.status, 'im_aufbau');
});

test('zwei Texte an einem Tag reichen nicht für „gelingt“', () => {
  const z = ziel([versuch('das-dass-01', 3, '10', 'selbst'), versuch('das-dass-02', 2, '10', 'selbst')]);
  assert.equal(z.status, 'zu_wenig_beobachtungen');
});

test('spätere selbstständige Erfolge korrigieren frühere Schwierigkeiten', () => {
  const frueh = [
    versuch('das-dass-01', 3, '01', 'loesung'),
    versuch('das-dass-02', 2, '02', 'hinweis'),
    versuch('das-dass-01', 4, '03', 'markierung'),
  ];
  assert.equal(ziel(frueh, '2026-12-04T09:00:00').status, 'ueben');
  const spaeter = [...frueh, versuch('das-dass-02', 2, '08', 'selbst'), versuch('das-dass-01', 3, '12', 'selbst')];
  const z = ziel(spaeter);
  assert.equal(z.status, 'gelingt');
  assert.equal(z.ausrutscher, false, 'Fehlschläge vor der Erfolgsfolge sind kein Ausrutscher.');
  assert.equal(z.intervall_tage, 3);
  const nochSpaeter = [...spaeter, versuch('das-dass-01', 4, '15', 'selbst')];
  const z2 = ziel(nochSpaeter);
  assert.equal(z2.status, 'gelingt');
  assert.equal(z2.zaehler.loesung, 1, 'Die Zählung bleibt vollständig, auch wenn das Urteil sich ändert.');
});

test('ein Ausrutscher nach gefestigtem Können: bleibt „gelingt“, aber Wiederholung nach 1 Tag', () => {
  const versuche = [
    versuch('das-dass-01', 3, '01', 'selbst'),
    versuch('das-dass-02', 2, '04', 'selbst'),
    versuch('das-dass-01', 4, '10', 'selbst'),
    versuch('das-dass-02', 2, '16', 'hinweis'),
  ];
  const z = ziel(versuche, '2026-12-16T18:00:00');
  assert.equal(z.status, 'gelingt');
  assert.equal(z.ausrutscher, true);
  assert.equal(z.intervall_tage, 1);
  assert.equal(z.faellig_am, '2026-12-17');
  assert.equal(z.faellig, false);
});

test('zwei Fehlschläge hintereinander: wieder üben', () => {
  const versuche = [
    versuch('das-dass-01', 3, '01', 'selbst'),
    versuch('das-dass-02', 2, '04', 'selbst'),
    versuch('das-dass-01', 4, '10', 'hinweis'),
    versuch('das-dass-02', 3, '11', 'loesung'),
  ];
  const z = ziel(versuche);
  assert.equal(z.status, 'ueben');
  assert.equal(z.faellig, true);
});

test('Wiederholungsabstände wachsen mit jeder selbstständigen Gelegenheit', () => {
  const abstaende = [];
  const vs = [];
  const tage = ['01', '02', '05', '11', '23', '28'];
  tage.forEach((t, i) => {
    vs.push(versuch(i % 2 ? 'das-dass-02' : 'das-dass-01', 2, t, 'selbst'));
    const z = ziel(vs, `2026-12-${t}T20:00:00`);
    if (z.status === 'gelingt') abstaende.push(z.intervall_tage);
  });
  assert.deepEqual(abstaende, [3, 6, 12, 24, 30]);
});

test('mehrere Stellen in einem Text am selben Tag sind eine Gelegenheit; die stärkste Hilfe zählt', () => {
  const g = sammleGelegenheiten([
    versuch('das-dass-01', 3, '10', 'selbst', 'markierung'),
    versuch('das-dass-01', 4, '10', 'selbst'),
  ]).get(K).gelegenheiten;
  assert.equal(g.length, 1);
  assert.equal(g[0].ergebnis, 'verbessert_nach_markierung');
  assert.equal(g[0].stellen, 3);
});

test('unklare Stellen zählen nicht für das Urteil', () => {
  const z = ziel([versuch('das-dass-01', 3, '10', 'unklar'), versuch('das-dass-02', 2, '12', 'unklar')]);
  assert.equal(z.status, 'keine_beobachtung');
  assert.equal(z.zaehler.unklar, 2);
});

test('Zähler trennen selbstständig, Markierung, Hinweis und Lösung', () => {
  const z = ziel([versuch('das-dass-01', 3, '10', 'selbst', 'markierung', 'hinweis', 'loesung')]);
  assert.deepEqual(z.zaehler, { selbststaendig: 1, markierung: 1, hinweis: 1, loesung: 1, offen: 0, unklar: 0 });
});

test('übernommene Altdaten fließen ein, nur „auf Anhieb“ zählt', () => {
  const alt = migriereAltdaten([
    { id: 'a', lernziel: K, vorlage: 'das-dass-01', satz: 2, wort: 'dass', datum: '2026-12-01T10:00:00', ergebnis: 'auf_anhieb' },
    { id: 'b', lernziel: K, vorlage: 'das-dass-02', satz: 1, wort: 'dass', datum: '2026-12-03T10:00:00', ergebnis: 'nach_hinweis' },
  ]);
  const z = ziel(alt);
  assert.equal(z.gelegenheiten, 1);
  assert.equal(z.status, 'zu_wenig_beobachtungen');
});

test('andere Fächer werden nicht mitgezählt', () => {
  const mathe = { ...versuch('das-dass-01', 3, '10', 'selbst'), fach: 'mathematik' };
  assert.equal(ziel([mathe]).status, 'keine_beobachtung');
});

test('Empfehlung: „üben“ vor Neuem, mit Grund; anderer Text als zuletzt', () => {
  const versuche = [versuch('das-dass-01', 3, '10', 'hinweis'), versuch('das-dass-01', 4, '11', 'loesung')];
  const s = stand(versuche);
  const [erste] = empfehle(s, VORLAGEN, BY_ID, { klasse: 4, versuche });
  assert.equal(erste.lernziel, K);
  assert.equal(erste.status, 'ueben');
  assert.equal(erste.vorlage, 'das-dass-02', 'Nicht wieder derselbe Text.');
  assert.match(erste.grund, /zweimal Hilfe/);
});

test('Empfehlung: Klassenstufe wird beachtet, jede Vorlage nur einmal', () => {
  const s = stand([]);
  const liste = empfehle(s, VORLAGEN, BY_ID, { klasse: 6 });
  assert.ok(liste.every((e) => e.vorlage.startsWith('das-dass')));
  assert.equal(new Set(liste.map((e) => e.vorlage)).size, liste.length);
});

test('Empfehlung: Gekonntes ohne Fälligkeit kommt nach Fälligem', () => {
  const versuche = [versuch('das-dass-01', 3, '15', 'selbst'), versuch('das-dass-02', 2, '18', 'selbst')];
  const liste = empfehle(stand(versuche), VORLAGEN, BY_ID, { klasse: 4, versuche });
  const dass = liste.find((e) => e.lernziel === K);
  assert.ok(!dass || liste.indexOf(dass) > 0);
  assert.equal(liste[0].faellig, true);
});

test('Auswertung für die Lerndatei: Regeln, Version, Belege, nur Beobachtetes', () => {
  const versuche = [versuch('das-dass-01', 3, '10', 'selbst'), versuch('das-dass-02', 2, '12', 'selbst')];
  const a = auswertungFuerLerndatei(stand(versuche));
  assert.equal(a.regeln.id, LERNSTAND_REGELN.id);
  assert.equal(a.regeln.version, 1);
  assert.ok(a.regeln.beschreibung.length > 3);
  assert.deepEqual(Object.keys(a.lernziele), [K]);
  assert.deepEqual(a.lernziele[K].belege.sort(), versuche.map((v) => v.id).sort());
});

test('tagVon nutzt den Kalendertag', () => {
  assert.equal(tagVon('2026-12-05T10:00:00'), '2026-12-05');
  assert.equal(tagVon('kaputt'), null);
});

test('Gelegenheiten sind unabhängig von der Reihenfolge der Versuche', () => {
  const versuche = [versuch('das-dass-01', 3, '01', 'loesung'), versuch('das-dass-02', 2, '08', 'selbst'), versuch('das-dass-01', 3, '12', 'selbst')];
  assert.deepEqual(ziel([...versuche].reverse()), ziel(versuche));
  assert.equal(bewerteLernziel([]).status, 'keine_beobachtung');
});
