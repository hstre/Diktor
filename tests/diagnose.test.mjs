import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeDaten } from '../tools/daten.mjs';
import { rendere, waehleHobby } from '../src/vorlage.mjs';
import { diagnostiziere, waehleHinweis, bewerteStelle } from '../src/diagnose.mjs';

const daten = ladeDaten();
const ersatz = daten.hobbys.find((h) => h.id === 'allgemein');
const PROFIL = { vorname: 'Mira', pronomen: 'sie', freunde: ['Ana'] };

function satz(vorlagenId, hobbyId, index) {
  const v = daten.vorlagen.find((x) => x.id === vorlagenId);
  const wahl = waehleHobby(v, daten.hobbys.find((h) => h.id === hobbyId), ersatz);
  return rendere(v, { profil: PROFIL, hobby: wahl.hobby, belegung: wahl.belegungen[0] }).saetze[index];
}

// „Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.“
const DASS = satz('das-dass-01', 'fussball', 2);
const SOLL = DASS.text;
const pruefe = (eingabe, s = DASS) => {
  const d = diagnostiziere(s, eingabe);
  return { d, hinweis: waehleHinweis(d, daten.lernzieleById) };
};
const stelle = (d, wort, n = 0) => d.stellen.filter((s) => s.wort === wort)[n];

// ---------- Regressionstest aus Issue #1 ----------

test('Regression #1: „Dass“ nach dem Komma ist ein Fehler der Großschreibung, keine Verwechslung', () => {
  assert.equal(SOLL, 'Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  const { d, hinweis } = pruefe('Mira hofft, Dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.equal(d.korrekt, false);
  assert.equal(hinweis.text, 'Schau dir die Groß- und Kleinschreibung nach dem Komma an.');
  const dass = stelle(d, 'dass');
  assert.equal(dass.befund, 'gross_klein');
  assert.equal(dass.bewertung, 'erfuellt', 'Die Wahl von „dass“ ist richtig und darf nicht als verfehlt gelten.');
  assert.deepEqual(hinweis.ziel, { teil: dass.teil });
  assert.ok(d.stellen.every((s) => s.bewertung === 'erfuellt'));
});

// ---------- Bewertung einzelner Stellen ----------

test('Bewertung: das/dass', () => {
  const k = 'deutsch.rechtschreibung.das-dass.konjunktion';
  assert.deepEqual(bewerteStelle(k, 'dass', 'dass'), { befund: 'richtig', bewertung: 'erfuellt', ursache: null });
  assert.deepEqual(bewerteStelle(k, 'dass', 'Dass'), { befund: 'gross_klein', bewertung: 'erfuellt', ursache: 'gross_klein' });
  assert.deepEqual(bewerteStelle(k, 'dass', 'das'), { befund: 'verwechslung', bewertung: 'verfehlt', ursache: 'das_dass_verwechselt' });
  assert.deepEqual(bewerteStelle(k, 'dass', 'Das'), { befund: 'verwechslung', bewertung: 'verfehlt', ursache: 'das_dass_verwechselt' });
  assert.deepEqual(bewerteStelle(k, 'dass', 'dahs'), { befund: 'falsch', bewertung: 'unklar', ursache: null });
  assert.deepEqual(bewerteStelle(k, 'dass', ''), { befund: 'fehlt', bewertung: 'unklar', ursache: null });
});

test('Bewertung: Doppelkonsonanten', () => {
  const dk = 'deutsch.rechtschreibung.doppelkonsonanten';
  assert.deepEqual(bewerteStelle(dk, 'rennen', 'renen'), { befund: 'verwechslung', bewertung: 'verfehlt', ursache: 'verdopplung_fehlt' });
  assert.deepEqual(bewerteStelle(dk, 'Sonne', 'sone'), { befund: 'verwechslung', bewertung: 'verfehlt', ursache: 'verdopplung_fehlt' });
  assert.deepEqual(bewerteStelle(dk, 'Wasser', 'Wassser'), { befund: 'verwechslung', bewertung: 'verfehlt', ursache: 'verdopplung_zuviel' });
  assert.deepEqual(bewerteStelle(dk, 'Sonne', 'sonne'), { befund: 'gross_klein', bewertung: 'erfuellt', ursache: 'gross_klein' });
  // Doppelkonsonant richtig, aber anderer Fehler im Wort: Regel angewendet, Ursache des Fehlers offen.
  assert.deepEqual(bewerteStelle(dk, 'vergessen', 'fergessen'), { befund: 'falsch', bewertung: 'erfuellt', ursache: null });
  // Mehrdeutig: ß statt ss gehört zu einem anderen Lernziel (s-Laute).
  assert.deepEqual(bewerteStelle(dk, 'Wasser', 'Waßer'), { befund: 'falsch', bewertung: 'unklar', ursache: null });
});

// ---------- Hinweise für typische Fehler ----------

test('echte Verwechslung beim Relativpronomen: Hinweis mit Ort, wie im Konzept', () => {
  const { d, hinweis } = pruefe('Mira hofft, dass das Tor, dass die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  const r = stelle(d, 'das', 1);
  assert.equal(r.bewertung, 'verfehlt');
  assert.equal(r.ursache, 'das_dass_verwechselt');
  assert.equal(hinweis.art, 'lernziel');
  assert.match(hinweis.text, /^Schau dir „dass“ nach dem Komma an\. Bezieht sich das Wort/);
  assert.deepEqual(hinweis.ziel, { teil: r.teil });
});

test('fehlendes Wort außerhalb einer Übungsstelle', () => {
  const { d, hinweis } = pruefe('Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim Schuss stehen bleibt.');
  assert.ok(d.stellen.every((s) => s.bewertung === 'erfuellt'));
  assert.deepEqual(d.abweichungen.map((a) => [a.art, a.soll]), [['fehlt', 'ersten']]);
  assert.equal(hinweis.text, 'Da fehlt ein Wort nach „beim“.');
  assert.deepEqual(hinweis.ziel, { abweichung: 0 });
});

test('fehlendes Wort an einer Übungsstelle bleibt für das Lernziel offen', () => {
  const { d, hinweis } = pruefe('Mira hofft, das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  const dass = stelle(d, 'dass');
  assert.equal(dass.befund, 'fehlt');
  assert.equal(dass.bewertung, 'unklar');
  assert.equal(stelle(d, 'das', 0).bewertung, 'erfuellt');
  assert.equal(hinweis.text, 'Da fehlt ein Wort nach dem Komma.');
});

test('zusätzliches Wort', () => {
  const { d, hinweis } = pruefe('Mira hofft auch, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.deepEqual(d.abweichungen.map((a) => [a.art, a.ist]), [['zuviel', 'auch']]);
  assert.equal(hinweis.text, 'Schau dir „auch“ an. Gehört das Wort in den Satz?');
});

test('fehlendes Komma: Stelle bleibt richtig, Hinweis zu den Satzzeichen', () => {
  const { d, hinweis } = pruefe('Mira hofft dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.ok(d.stellen.every((s) => s.bewertung === 'erfuellt'));
  assert.deepEqual(d.abweichungen.map((a) => [a.art, a.soll, a.zeichen]), [['fehlt', ',', true]]);
  assert.equal(hinweis.text, 'Schau dir die Satzzeichen nach „hofft“ an.');
});

test('falsches Satzzeichen am Ende', () => {
  const { hinweis } = pruefe('Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt!');
  assert.equal(hinweis.text, 'Schau dir das Satzzeichen „!“ an.');
});

test('Großschreibung am Satzanfang außerhalb einer Übungsstelle', () => {
  const { hinweis } = pruefe('mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.equal(hinweis.text, 'Schau dir die Groß- und Kleinschreibung am Satzanfang an.');
});

test('Rechtschreibfehler außerhalb einer Übungsstelle', () => {
  const { d, hinweis } = pruefe('Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schus stehen bleibt.');
  assert.deepEqual(d.abweichungen.map((a) => [a.art, a.soll, a.ist]), [['falsch', 'Schuss', 'Schus']]);
  assert.equal(hinweis.text, 'Schau dir „Schus“ noch einmal an.');
});

test('mehrere Fehler: alle werden markiert, der Hinweis gilt der ersten verfehlten Übungsstelle', () => {
  const { d, hinweis } = pruefe('Mira hofft das das Tor, dass die beiden aufgebaut haben, beim ersten Schus stehen bleibt.');
  const [k, a, r] = d.stellen;
  assert.deepEqual([k.bewertung, a.bewertung, r.bewertung], ['verfehlt', 'erfuellt', 'verfehlt']);
  assert.deepEqual(d.abweichungen.map((x) => [x.art, x.soll]), [['fehlt', ','], ['falsch', 'Schuss']]);
  // Ohne Komma in der Eingabe wäre „nach dem Komma“ verwirrend.
  assert.match(hinweis.text, /^Schau dir „das“ noch einmal an\. Kannst du/);
  assert.deepEqual(hinweis.ziel, { teil: k.teil });
  // Reihenfolge der Fehler entspricht dem Satz.
  assert.deepEqual(d.fehler.map((f) => f.typ), ['abweichung', 'stelle', 'stelle', 'abweichung']);
});

test('Varianten gelten als richtig', () => {
  const s = { text: 'Er sagt: „Komm her!“', stellen: [], persoenlich: [], varianten: ['Er sagt: „Komm her“!'] };
  assert.equal(diagnostiziere(s, 'Er sagt: "Komm her"!').korrekt, true);
  assert.equal(waehleHinweis(diagnostiziere(s, 'Er sagt: "Komm her!"'), daten.lernzieleById), null);
});

test('Doppelkonsonanten im Satz', () => {
  const s = satz('doppelkonsonanten-01', 'fussball', 2); // Die beiden rennen schnell los und vergessen die Zeit.
  const { d, hinweis } = pruefe('Die beiden renen schnell los und fergessen die Zeit.', s);
  assert.deepEqual(d.stellen.map((x) => [x.wort, x.bewertung]), [['rennen', 'verfehlt'], ['schnell', 'erfuellt'], ['vergessen', 'erfuellt']]);
  assert.equal(stelle(d, 'vergessen').befund, 'falsch');
  assert.match(hinweis.text, /^Schau dir „renen“ noch einmal an\. Sprich das Wort langsam/);
});
