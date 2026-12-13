import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  leseLerndatei, pruefeLerndatei, fuehreZusammen, erzeugeExport, migriereAltdaten, leererBestand, kanonisch,
} from '../src/lerndatei.mjs';

const BEISPIEL_TEXT = readFileSync(new URL('../docs/beispiele/lerndatei-deutsch-mathematik.json', import.meta.url), 'utf8');
const beispiel = () => JSON.parse(BEISPIEL_TEXT);
const JETZT = '2026-12-12T12:00:00.000Z';
const DIKTOR = { id: 'diktor', version: 'test' };

function importiere(bestand, text) {
  const gelesen = leseLerndatei(text);
  if (gelesen.fehler) return gelesen;
  return fuehreZusammen(bestand, gelesen.daten, { jetzt: JETZT });
}

test('Beispieldatei ist gültig', () => {
  assert.deepEqual(pruefeLerndatei(beispiel()), []);
});

test('Mathematikdaten bleiben beim Einlesen und erneuten Exportieren vollständig erhalten', () => {
  const { bestand } = importiere(leererBestand('geraet-neu'), BEISPIEL_TEXT);
  const aus = erzeugeExport(bestand, { jetzt: JETZT, anwendung: DIKTOR });
  const original = beispiel();
  const mathe = (d) => d.versuche.filter((v) => v.fach === 'mathematik');
  assert.deepEqual(mathe(aus), mathe(original));
  assert.deepEqual(aus.auswertungen.mathematik, original.auswertungen.mathematik);
  assert.deepEqual(aus.erweiterungen, original.erweiterungen, 'Unbekannte Felder anderer Anwendungen bleiben erhalten.');
  assert.deepEqual(aus.lerner, original.lerner);
  assert.deepEqual(aus.profil, original.profil);
  // Alle Versuche sind inhaltlich unverändert.
  const nachId = (d) => new Map(d.versuche.map((v) => [v.id, kanonisch(v)]));
  assert.deepEqual(nachId(aus), nachId(original));
  // Und die exportierte Datei ist selbst wieder gültig.
  assert.deepEqual(pruefeLerndatei(JSON.parse(JSON.stringify(aus))), []);
});

test('wiederholter Import verdoppelt keine Versuche', () => {
  const erst = importiere(leererBestand('x'), BEISPIEL_TEXT);
  assert.equal(erst.bericht.neu, 4);
  const zweit = importiere(erst.bestand, BEISPIEL_TEXT);
  assert.equal(zweit.bericht.neu, 0);
  assert.equal(zweit.bericht.vorhanden, 4);
  assert.equal(zweit.bestand.versuche.length, 4);
  // Auch der Export des Exports führt zu keinem Doppel.
  const export1 = JSON.stringify(erzeugeExport(zweit.bestand, { jetzt: JETZT, anwendung: DIKTOR }));
  const dritt = importiere(zweit.bestand, export1);
  assert.equal(dritt.bestand.versuche.length, 4);
});

test('widersprüchlicher Eintrag überschreibt nichts, sondern wird als Konflikt aufbewahrt', () => {
  const { bestand } = importiere(leererBestand('x'), BEISPIEL_TEXT);
  const veraendert = beispiel();
  veraendert.versuche[1].teile[0].antworten[0].wert = 'das';
  const r = importiere(bestand, JSON.stringify(veraendert));
  assert.equal(r.bericht.konflikte, 1);
  assert.equal(r.bestand.versuche.length, 4);
  const behalten = r.bestand.versuche.find((v) => v.id === veraendert.versuche[1].id);
  assert.equal(behalten.teile[0].antworten[0].wert, 'Dass', 'Der vorhandene Eintrag bleibt.');
  assert.equal(r.bestand.konflikte.length, 1);
  assert.equal(r.bestand.konflikte[0].abgelehnt.teile[0].antworten[0].wert, 'das', 'Der abweichende Eintrag geht nicht verloren.');
  // Derselbe Konflikt noch einmal: kein zweiter Konflikteintrag.
  const nochmal = importiere(r.bestand, JSON.stringify(veraendert));
  assert.equal(nochmal.bestand.konflikte.length, 1);
  // Konflikte reisen mit dem Export.
  assert.equal(erzeugeExport(nochmal.bestand, { jetzt: JETZT, anwendung: DIKTOR }).konflikte.length, 1);
});

test('beschädigte und ungültige Dateien werden abgelehnt, ohne den Bestand zu ändern', () => {
  const { bestand } = importiere(leererBestand('x'), BEISPIEL_TEXT);
  const vorher = kanonisch(bestand);
  const faelle = {
    abgeschnitten: BEISPIEL_TEXT.slice(0, 500),
    leer: '',
    falschesFormat: JSON.stringify({ ...beispiel(), format: 'etwas-anderes' }),
    neuereVersion: JSON.stringify({ ...beispiel(), version: 2 }),
    ohneLerner: JSON.stringify({ ...beispiel(), lerner: {} }),
    versuchOhneId: JSON.stringify({ ...beispiel(), versuche: [{ ...beispiel().versuche[0], id: '' }] }),
    teilOhneLernziel: JSON.stringify({ ...beispiel(), versuche: [{ ...beispiel().versuche[0], teile: [{ id: 'x', antworten: [], hilfen: [] }] }] }),
    doppelteIdInDatei: JSON.stringify({ ...beispiel(), versuche: [beispiel().versuche[0], { ...beispiel().versuche[0], abschluss: 'abgebrochen' }] }),
    keinZeitpunkt: JSON.stringify({ ...beispiel(), versuche: [{ ...beispiel().versuche[0], beginn: 'gestern' }] }),
  };
  for (const [name, text] of Object.entries(faelle)) {
    const r = importiere(bestand, text);
    assert.ok(r.fehler?.length, `${name} hätte abgelehnt werden müssen`);
    assert.equal(r.bestand, undefined);
  }
  assert.equal(kanonisch(bestand), vorher);
  assert.match(importiere(bestand, faelle.neuereVersion).fehler[0], /Version 2/);
});

test('Datei eines anderen Lernprofils wird nicht mit vorhandenen Versuchen vermischt', () => {
  const { bestand } = importiere(leererBestand('x'), BEISPIEL_TEXT);
  const fremd = { ...beispiel(), lerner: { id: 'jemand-anderes' } };
  const r = importiere(bestand, JSON.stringify(fremd));
  assert.match(r.fehler[0], /anderen Lernprofil/);
  // Auf einem neuen Gerät ohne Versuche wird die Kennung übernommen.
  const neu = importiere(leererBestand('geraet'), JSON.stringify(fremd));
  assert.equal(neu.bericht.lerner, 'uebernommen');
  assert.equal(neu.bestand.lerner.id, 'jemand-anderes');
});

test('Regression PR #2: Profil ohne Übungen + fremde Lerndatei → abgelehnt, nichts vermischt', () => {
  // Gerät mit angelegtem Profil („Lea“), aber noch ohne Versuch.
  const bestand = { ...leererBestand('geraet-lea'), profil: { vorname: 'Lea', freunde: ['Tom'], hobbys: ['Reiten'] } };
  const vorher = kanonisch(bestand);
  const r = importiere(bestand, BEISPIEL_TEXT); // gehört Mira (andere Lerner-ID)
  assert.ok(r.fehler?.length, 'Die fremde Lerndatei darf nicht übernommen werden.');
  assert.match(r.fehler[0], /anderen Lernprofil/);
  assert.equal(r.bestand, undefined);
  assert.equal(kanonisch(bestand), vorher, 'Bestand, Lerner-ID und Profil bleiben unverändert.');
});

test('fremde Lerner-ID nur auf einem wirklich leeren Gerät', () => {
  const fremd = JSON.stringify({ ...beispiel(), lerner: { id: 'jemand-anderes' } });
  const nichtLeer = {
    profil: { ...leererBestand('g'), profil: { vorname: 'Lea', freunde: [], hobbys: [] } },
    nurHobby: { ...leererBestand('g'), profil: { vorname: null, freunde: [], hobbys: ['Reiten'] } },
    konflikte: { ...leererBestand('g'), konflikte: [{ versuch: 'v', abgelehnt: { id: 'v' } }] },
    auswertungen: { ...leererBestand('g'), auswertungen: { mathematik: { berechnet_am: JETZT } } },
    zusatz: { ...leererBestand('g'), zusatz: { erweiterungen: {} } },
  };
  for (const [name, bestand] of Object.entries(nichtLeer)) {
    assert.ok(importiere(bestand, fremd).fehler?.length, `${name}: hätte abgelehnt werden müssen`);
  }
  // Leer heißt: kein Profil, keine Versuche, keine Konflikte, keine Auswertungen, keine Zusatzdaten.
  const leer = importiere(leererBestand('g'), fremd);
  assert.equal(leer.bericht.lerner, 'uebernommen');
  assert.equal(leer.bestand.lerner.id, 'jemand-anderes');
  // Ein leeres Profil-Objekt (Formular ohne Angaben) zählt als leer.
  const leeresProfil = importiere({ ...leererBestand('g'), profil: { vorname: null, freunde: [], hobbys: [], pronomen: null, klasse: null } }, fremd);
  assert.equal(leeresProfil.bericht.lerner, 'uebernommen');
});

test('Profil wird nur übernommen, wenn hier keines angelegt ist', () => {
  const leer = importiere(leererBestand('x'), BEISPIEL_TEXT);
  assert.equal(leer.bericht.profil, 'uebernommen');
  const eigenes = { ...leererBestand('0b7c4b2e-6a9e-4d3f-9a3c-2f1e8d7c6b5a'), profil: { vorname: 'Mira', freunde: ['Lea'], hobbys: [] } };
  const r = importiere(eigenes, BEISPIEL_TEXT);
  assert.equal(r.bericht.profil, 'abweichend_beibehalten');
  assert.deepEqual(r.bestand.profil.freunde, ['Lea']);
});

test('Export ohne persönliche Angaben enthält keine Namen', () => {
  const { bestand } = importiere(leererBestand('x'), BEISPIEL_TEXT);
  const aus = JSON.stringify(erzeugeExport(bestand, { mitProfil: false, jetzt: JETZT, anwendung: DIKTOR }));
  for (const name of ['Mira', 'Ana', 'Ben']) assert.ok(!aus.includes(`"${name}"`) && !aus.includes(name), name);
});

test('neuere Auswertung eines anderen Fachs gewinnt, ältere wird nicht übernommen', () => {
  const { bestand } = importiere(leererBestand('x'), BEISPIEL_TEXT);
  const neuer = beispiel();
  neuer.auswertungen.mathematik = { ...neuer.auswertungen.mathematik, berechnet_am: '2026-12-12T08:00:00.000Z', lernziele: {} };
  const r = importiere(bestand, JSON.stringify(neuer));
  assert.deepEqual(r.bericht.auswertungen, [{ fach: 'mathematik', aenderung: 'aktualisiert' }]);
  const aelter = beispiel();
  aelter.auswertungen.mathematik = { ...aelter.auswertungen.mathematik, berechnet_am: '2026-01-01T00:00:00.000Z' };
  const r2 = importiere(r.bestand, JSON.stringify(aelter));
  assert.deepEqual(r2.bericht.auswertungen, [{ fach: 'mathematik', aenderung: 'beibehalten' }]);
  assert.equal(r2.bestand.auswertungen.mathematik.berechnet_am, '2026-12-12T08:00:00.000Z');
});

// ---------- Übernahme aus localStorage (Diktor 0.1) ----------

const ALT = [
  { id: 'a1', lernziel: 'deutsch.rechtschreibung.das-dass.artikel', vorlage: 'das-dass-01', satz: 1, wort: 'das', datum: '2026-12-11T22:00:00.000Z', ergebnis: 'auf_anhieb' },
  { id: 'a2', lernziel: 'deutsch.rechtschreibung.das-dass.konjunktion', vorlage: 'das-dass-01', satz: 2, wort: 'dass', datum: '2026-12-11T22:01:00.000Z', ergebnis: 'nach_hinweis' },
  { id: 'a3', lernziel: 'deutsch.rechtschreibung.das-dass.artikel', vorlage: 'das-dass-01', satz: 2, wort: 'das', datum: '2026-12-11T22:01:00.000Z', ergebnis: 'auf_anhieb' },
  { id: 'a4', lernziel: 'deutsch.rechtschreibung.das-dass.konjunktion', vorlage: 'das-dass-01', satz: 3, wort: 'dass', datum: '2026-12-11T22:02:00.000Z', ergebnis: 'loesung_gezeigt' },
];

test('Übernahme alter Versuche: nichts geht verloren, fehlende Angaben sind als unbekannt gekennzeichnet', () => {
  const versuche = migriereAltdaten(ALT);
  assert.equal(versuche.length, 3, 'Stellen desselben Satzes werden zu einem Versuch zusammengefasst.');
  const teilIds = versuche.flatMap((v) => v.teile.map((t) => t.id)).sort();
  assert.deepEqual(teilIds, ['a1', 'a2', 'a3', 'a4']);
  const [v1, v2, v3] = versuche;
  assert.deepEqual(v1.aufgabe, { id: 'diktor.das-dass-01.s2', version: null });
  assert.deepEqual(v1.teile[0].antworten, [{ pruefung: 1, wert: 'das' }]);
  assert.ok(v2.teile[0].unbekannt.includes('antworten'));
  assert.deepEqual(v2.details.diktor.alte_ergebnisse, { a2: 'nach_hinweis', a3: 'auf_anhieb' });
  assert.deepEqual(v3.teile[0].hilfen, [{ nach_pruefung: null, art: 'loesung' }]);
  assert.ok(v1.unbekannt.includes('beginn'));
  assert.equal(v1.herkunft.art, 'migration');
  // Die übernommenen Versuche sind gültig.
  assert.deepEqual(pruefeLerndatei({ format: 'lerndatei', version: 1, lerner: { id: 'x' }, versuche }), []);
});

test('wiederholte Übernahme erzeugt keine Doppel', () => {
  const datei = (versuche) => ({ format: 'lerndatei', version: 1, lerner: { id: 'x' }, versuche });
  const erst = fuehreZusammen(leererBestand('x'), datei(migriereAltdaten(ALT)));
  const zweit = fuehreZusammen(erst.bestand, datei(migriereAltdaten(ALT)));
  assert.equal(zweit.bericht.neu, 0);
  assert.equal(zweit.bestand.versuche.length, 3);
});
