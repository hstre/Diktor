import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeDaten } from '../tools/daten.mjs';
import { rendere, waehleHobby } from '../src/vorlage.mjs';
import { diagnostiziere, waehleHinweis } from '../src/diagnose.mjs';
import { erstelleVersuch } from '../src/beobachtung.mjs';

const daten = ladeDaten();
const ersatz = daten.hobbys.find((h) => h.id === 'allgemein');
const PROFIL = { vorname: 'Mira', pronomen: 'sie', freunde: ['Ana'] };

function fassung(vorlagenId, hobbyId) {
  const v = daten.vorlagen.find((x) => x.id === vorlagenId);
  const wahl = waehleHobby(v, daten.hobbys.find((h) => h.id === hobbyId), ersatz);
  return rendere(v, { profil: PROFIL, hobby: wahl.hobby, belegung: wahl.belegungen[0] });
}

function spiele(f, satzIndex, eingaben, { loesung = false } = {}) {
  const satz = f.saetze[satzIndex];
  const pruefungen = eingaben.map((e) => {
    const diagnose = diagnostiziere(satz, e);
    return { diagnose, hinweis: waehleHinweis(diagnose, daten.lernzieleById) };
  });
  return erstelleVersuch({
    id: 'test-1', fassung: f, satzIndex, pruefungen, loesungGezeigt: loesung,
    beginn: '2026-12-12T09:00:00.000Z', ende: '2026-12-12T09:01:00.000Z',
    anwendung: { id: 'diktor', version: 'test' }, namen: ['Mira', 'Ana'],
  });
}

const F = fassung('das-dass-01', 'fussball');

test('zwei Fehler, ein gezielter Hinweis, beide verbessert: nachvollziehbar, welcher Stelle der Hinweis galt', () => {
  const v = spiele(F, 2, [
    'Mira hofft, das das Tor, dass die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.',
    'Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.',
  ]);
  const [k, a, r] = v.teile;
  assert.deepEqual(k.hilfen, [{ nach_pruefung: 1, art: 'markierung' }, { nach_pruefung: 1, art: 'gezielter_hinweis', hinweis: 'lernziel' }]);
  assert.deepEqual(a.hilfen, []);
  assert.deepEqual(r.hilfen, [{ nach_pruefung: 1, art: 'markierung' }], 'Die zweite Stelle hat nur eine Markierung gesehen.');
  assert.deepEqual(k.antworten, [{ pruefung: 1, wert: 'das' }, { pruefung: 2, wert: 'dass' }]);
  assert.deepEqual(r.antworten, [{ pruefung: 1, wert: 'dass' }, { pruefung: 2, wert: 'das' }]);
  assert.deepEqual(v.details.diktor.hinweise, [{ nach_pruefung: 1, art: 'lernziel', ziel: { teil: 'v1' } }]);
  assert.equal(v.abschluss, 'richtig');
  assert.equal(v.pruefungen, 2);
});

test('Kennungen: Fach, Bereich, Lernziel, Aufgabe, Teil', () => {
  const v = spiele(F, 2, [F.saetze[2].text]);
  assert.equal(v.fach, 'deutsch');
  assert.equal(v.bereich, 'deutsch.rechtschreibung');
  assert.deepEqual(v.aufgabe, { id: 'diktor.das-dass-01.s3', version: 1 });
  assert.deepEqual(v.teile.map((t) => t.id), ['v1', 'v2', 'v3']);
  assert.deepEqual(v.lernziele, [
    'deutsch.rechtschreibung.das-dass.konjunktion',
    'deutsch.rechtschreibung.das-dass.artikel',
    'deutsch.rechtschreibung.das-dass.relativpronomen',
  ]);
  assert.deepEqual(v.teile[0].hilfen, []);
});

test('Lösung angezeigt wird bei allen Stellen vermerkt', () => {
  const v = spiele(F, 3, ['Am Abend sind beide froh das alles geklappt hat.'], { loesung: true });
  assert.equal(v.abschluss, 'loesung_gezeigt');
  assert.deepEqual(v.teile[0].hilfen.map((h) => h.art), ['markierung', 'gezielter_hinweis', 'loesung']);
});

test('Namen gelangen nicht in den Lernverlauf', () => {
  // Satz 1: „Am Samstag trifft sich Mira mit Ana.“ – Fehler im Namen des Freundes
  const v = spiele(F, 0, ['Am Samstag trifft sich Mira mit Anna.', 'Am Samstag trifft sich Mira mit Ana.']);
  const json = JSON.stringify(v);
  assert.ok(!json.includes('Mira') && !json.includes('Ana') && !json.includes('Anna'), json);
  assert.deepEqual(v.details.diktor.abweichungen, [
    { pruefung: 1, index: 0, art: 'falsch', soll: null, ist: null, zeichen: false, gross_klein: false, persoenlich: true },
  ]);
});

test('Hinweis auf eine Abweichung außerhalb der Stellen wird mit Ziel gespeichert', () => {
  const v = spiele(F, 2, ['Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schus stehen bleibt.', F.saetze[2].text]);
  assert.deepEqual(v.details.diktor.hinweise, [{ nach_pruefung: 1, art: 'schreibung', ziel: { abweichung: 0 } }]);
  assert.ok(v.teile.every((t) => t.hilfen.length === 0));
});

test('wer vorgelesen hat, steht im Versuch (nur wenn angegeben)', () => {
  const f = fassung('das-dass-01', 'fussball');
  const satz = f.saetze[0];
  const diagnose = diagnostiziere(satz, satz.text);
  const basis = { id: 'x', fassung: f, satzIndex: 0, pruefungen: [{ diagnose, hinweis: null }], beginn: '2026-12-12T09:00:00Z', ende: '2026-12-12T09:01:00Z', anwendung: { id: 'diktor', version: 'test' } };
  assert.deepEqual(erstelleVersuch({ ...basis, vorlesen: { art: 'person', satz_angezeigt: 2 } }).details.diktor.vorlesen, { art: 'person', satz_angezeigt: 2 });
  assert.equal('vorlesen' in erstelleVersuch(basis).details.diktor, false);
});
