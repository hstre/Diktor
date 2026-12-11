import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeDaten } from '../tools/daten.mjs';
import { rendere, waehleHobby } from '../src/vorlage.mjs';
import { vergleiche, waehleHinweis, markiereEingabe, markiereLoesung, zerlegeInToken } from '../src/vergleich.mjs';

const daten = ladeDaten();
const ersatz = daten.hobbys.find((h) => h.id === 'allgemein');

function satz(vorlagenId, hobbyId, index) {
  const v = daten.vorlagen.find((x) => x.id === vorlagenId);
  const wahl = waehleHobby(v, daten.hobbys.find((h) => h.id === hobbyId), ersatz);
  return rendere(v, { profil: { vorname: 'Mira', pronomen: 'sie', freunde: ['Ana'] }, hobby: wahl.hobby, belegung: wahl.belegungen[0] }).saetze[index];
}

const dassSatz = satz('das-dass-01', 'fussball', 2);
// „Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.“

test('Zerlegen trennt Wörter und Satzzeichen', () => {
  assert.deepEqual(zerlegeInToken('Mira hofft, dass Ball-Spiel.').map((t) => t.text), ['Mira', 'hofft', ',', 'dass', 'Ball-Spiel', '.']);
});

test('richtige Eingabe, auch mit abweichenden Leerzeichen', () => {
  const e = vergleiche(dassSatz, '  Mira hofft,  dass das Tor, das die beiden aufgebaut haben,\nbeim ersten Schuss stehen bleibt. ');
  assert.equal(e.korrekt, true);
  assert.ok(e.stellen.every((s) => s.korrekt));
});

test('„das“ statt „dass“ wird der Konjunktion zugeordnet', () => {
  const e = vergleiche(dassSatz, 'Mira hofft, das das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.equal(e.korrekt, false);
  assert.deepEqual(e.stellen.map((s) => s.korrekt), [false, true, true]);
  assert.equal(e.stellen[0].geschrieben, 'das');
  const hinweis = waehleHinweis(e, daten.lernzieleById);
  assert.equal(hinweis.lernziel, 'deutsch.rechtschreibung.das-dass.konjunktion');
  assert.match(hinweis.text, /^Schau dir „das“ noch einmal an\. Kannst du/);
});

test('„dass“ statt Relativpronomen „das“', () => {
  const e = vergleiche(dassSatz, 'Mira hofft, dass das Tor, dass die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.deepEqual(e.stellen.map((s) => s.korrekt), [true, true, false]);
});

test('Fehler außerhalb einer Übungsstelle wird markiert, aber keinem Lernziel zugeordnet', () => {
  const e = vergleiche(dassSatz, 'Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schus stehen bleibt.');
  assert.equal(e.korrekt, false);
  assert.ok(e.stellen.every((s) => s.korrekt));
  const falsch = e.schritte.filter((s) => s.typ === 'falsch');
  assert.deepEqual(falsch.map((s) => [s.ref.text, s.ein.text]), [['Schuss', 'Schus']]);
  assert.equal(waehleHinweis(e, daten.lernzieleById).lernziel, null);
});

test('fehlendes Komma und fehlendes Wort', () => {
  const e = vergleiche(dassSatz, 'Mira hofft dass das Tor, das die beiden aufgebaut haben, beim Schuss stehen bleibt.');
  assert.deepEqual(e.schritte.filter((s) => s.typ === 'fehlt').map((s) => s.ref.text), [',', 'ersten']);
  const nurKomma = vergleiche(dassSatz, 'Mira hofft dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.equal(waehleHinweis(nurKomma, daten.lernzieleById).text, 'Schau dir die Satzzeichen noch einmal an.');
});

test('nur Groß- und Kleinschreibung', () => {
  const e = vergleiche(dassSatz, 'mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.equal(e.korrekt, false);
  assert.equal(waehleHinweis(e, daten.lernzieleById).text, 'Achte auf die Groß- und Kleinschreibung.');
});

test('Doppelkonsonant vergessen', () => {
  const s = satz('doppelkonsonanten-01', 'fussball', 2); // Die beiden rennen schnell los und vergessen die Zeit.
  const e = vergleiche(s, 'Die beiden renen schnel los und vergessen die Zeit.');
  assert.deepEqual(e.stellen.map((x) => [x.wort, x.korrekt]), [['rennen', false], ['schnell', false], ['vergessen', true]]);
});

test('ausgelassene Übungsstelle', () => {
  const s = satz('doppelkonsonanten-01', 'fussball', 4); // Das war ein toller Tag!
  const e = vergleiche(s, 'Das war ein Tag!');
  assert.deepEqual(e.stellen.map((x) => x.korrekt), [false]);
  assert.match(waehleHinweis(e, daten.lernzieleById).text, /^An der markierten Stelle fehlt etwas\./);
});

test('zulässige Variante gilt als richtig', () => {
  const s = { text: 'Er sagt: „Komm her!“', stellen: [], varianten: ['Er sagt: „Komm her“!'] };
  assert.equal(vergleiche(s, 'Er sagt: "Komm her!"').korrekt, true);
  assert.equal(vergleiche(s, 'Er sagt: "Komm her"!').korrekt, true);
  assert.equal(vergleiche(s, 'Er sagt: "Komm her"').korrekt, false);
});

test('Markierungen in der Eingabe', () => {
  const eingabe = 'Mira hofft das das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.';
  const segmente = markiereEingabe(eingabe, vergleiche(dassSatz, eingabe));
  assert.equal(segmente.map((s) => s.text).join(''), eingabe);
  assert.deepEqual(
    segmente.filter((s) => s.klassen.length).map((s) => [s.text, s.klassen.join()]),
    [['', 'fehlt'], ['das', 'falsch']]
  );
});

test('Markierungen in der Lösung', () => {
  const eingabe = 'Mira hofft, das das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.';
  const segmente = markiereLoesung(dassSatz, vergleiche(dassSatz, eingabe));
  assert.equal(segmente.map((s) => s.text).join(''), dassSatz.text);
  assert.deepEqual(
    segmente.filter((s) => s.klassen.length).map((s) => [s.text, s.klassen.sort().join()]),
    [['dass', 'abweichung,stelle'], ['das', 'stelle'], ['das', 'stelle']]
  );
});
