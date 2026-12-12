import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpretiereTeil, interpretiereVersuch } from '../src/interpretation.mjs';
import { migriereAltdaten } from '../src/lerndatei.mjs';

const K = 'deutsch.rechtschreibung.das-dass.konjunktion';
const versuch = (teile, extra = {}) => ({ id: 'v', fach: 'deutsch', aufgabe: { id: 'diktor.x.s1' }, beginn: '2026-12-12T09:00:00Z', teile, ...extra });
const teil = (antworten, hilfen = []) => ({ id: 'v1', lernziel: K, soll: 'dass', antworten: antworten.map((wert, i) => ({ pruefung: i + 1, wert })), hilfen });

test('„Dass“ zählt als selbstständig: die Regel wurde angewendet', () => {
  const r = interpretiereTeil(teil(['Dass', 'dass'], [{ nach_pruefung: 1, art: 'markierung' }, { nach_pruefung: 1, art: 'gezielter_hinweis', hinweis: 'gross_klein' }]), versuch([]));
  assert.equal(r.verlauf, 'selbststaendig');
  assert.equal(r.erster.befund, 'gross_klein');
});

test('verbessert nach gezieltem Hinweis vs. nur nach Markierung', () => {
  const hinweis = interpretiereTeil(teil(['das', 'dass'], [{ nach_pruefung: 1, art: 'markierung' }, { nach_pruefung: 1, art: 'gezielter_hinweis', hinweis: 'lernziel' }]), versuch([]));
  assert.equal(hinweis.verlauf, 'verbessert_nach_hinweis');
  assert.equal(hinweis.erster.ursache, 'das_dass_verwechselt');
  const markierung = interpretiereTeil(teil(['das', 'dass'], [{ nach_pruefung: 1, art: 'markierung' }]), versuch([]));
  assert.equal(markierung.verlauf, 'verbessert_nach_markierung');
});

test('Hinweis erst nach der zweiten Prüfung zählt nicht für eine Verbesserung bei der zweiten', () => {
  const r = interpretiereTeil(teil(['das', 'dass'], [{ nach_pruefung: 1, art: 'markierung' }, { nach_pruefung: 2, art: 'gezielter_hinweis' }]), versuch([]));
  assert.equal(r.verlauf, 'verbessert_nach_markierung');
});

test('Lösung, offen und unklar', () => {
  assert.equal(interpretiereTeil(teil(['das'], [{ nach_pruefung: 1, art: 'loesung' }]), versuch([])).verlauf, 'loesung');
  assert.equal(interpretiereTeil(teil(['das']), versuch([])).verlauf, 'offen');
  assert.equal(interpretiereTeil(teil(['']), versuch([])).verlauf, 'unklar');
  assert.equal(interpretiereTeil(teil(['dahs', 'dass']), versuch([])).verlauf, 'unklar');
  assert.equal(interpretiereTeil({ ...teil([]), antworten: [{ pruefung: 1, wert: null, geschwaerzt: true }] }, versuch([])).verlauf, 'unklar');
});

test('übernommene Altdaten: nur „auf Anhieb“ ist eindeutig', () => {
  const [v] = migriereAltdaten([
    { id: 'a', lernziel: K, vorlage: 'das-dass-01', satz: 2, wort: 'dass', datum: '2026-12-11T22:00:00Z', ergebnis: 'auf_anhieb' },
    { id: 'b', lernziel: K, vorlage: 'das-dass-01', satz: 2, wort: 'das', datum: '2026-12-11T22:00:00Z', ergebnis: 'nach_hinweis' },
  ]);
  const r = interpretiereVersuch(v);
  assert.deepEqual(r.map((x) => x.verlauf), ['selbststaendig', 'unklar']);
  assert.ok(r.every((x) => x.quelle === 'migration'));
});

test('andere Fächer werden nicht interpretiert', () => {
  assert.deepEqual(interpretiereVersuch({ ...versuch([teil(['3'])]), fach: 'mathematik' }), []);
});
