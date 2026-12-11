import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ladeDaten, erzeugeIndex, DATEN } from '../tools/daten.mjs';
import { pruefeLernziele, pruefeHobby, pruefeVorlage } from '../src/pruefung.mjs';
import { rendere, waehleHobby, unmarkierteTreffer, findeHobby, zerlege } from '../src/vorlage.mjs';

const daten = ladeDaten();
const vorlage = (id) => daten.vorlagen.find((v) => v.id === id);
const hobby = (id) => daten.hobbys.find((h) => h.id === id);
const ersatz = hobby('allgemein');

function diktat(vorlagenId, hobbyId, profil) {
  const v = vorlage(vorlagenId);
  const wahl = waehleHobby(v, hobby(hobbyId), ersatz);
  return { wahl, ergebnis: rendere(v, { profil, hobby: wahl.hobby, belegung: wahl.belegungen[0] }) };
}

test('alle Daten sind strukturell gültig', () => {
  const fehler = [
    ...pruefeLernziele(daten.lernzieleDatei),
    ...daten.hobbys.flatMap((h) => pruefeHobby(h, daten.lernzieleById)),
    ...daten.vorlagen.flatMap((v) => pruefeVorlage(v, daten.lernzieleById)),
  ];
  assert.deepEqual(fehler, []);
});

test('data/index.json ist aktuell (sonst: npm run pruefen)', () => {
  const index = JSON.parse(readFileSync(join(DATEN, 'index.json'), 'utf8'));
  assert.deepEqual(index, erzeugeIndex(daten));
});

test('Fußball-Fassung des das/dass-Diktats', () => {
  const { ergebnis } = diktat('das-dass-01', 'fussball', { vorname: 'Mira', pronomen: 'sie', freunde: ['Ana'] });
  const satz = ergebnis.saetze[2];
  assert.equal(satz.text, 'Mira hofft, dass das Tor, das die beiden aufgebaut haben, beim ersten Schuss stehen bleibt.');
  assert.deepEqual(satz.abschnitte, ['Mira hofft,', 'dass das Tor,', 'das die beiden aufgebaut haben,', 'beim ersten Schuss stehen bleibt.']);
  assert.deepEqual(
    satz.stellen.map((s) => [satz.text.slice(s.start, s.ende), s.lernziel.split('.').pop()]),
    [['dass', 'konjunktion'], ['das', 'artikel'], ['das', 'relativpronomen']]
  );
});

test('Übungsstellen zeigen auf die richtigen Zeichen', () => {
  for (const v of daten.vorlagen) {
    for (const h of daten.hobbys) {
      const wahl = waehleHobby(v, h, ersatz);
      for (const belegung of wahl.belegungen) {
        for (const satz of rendere(v, { hobby: wahl.hobby, belegung }).saetze) {
          for (const s of satz.stellen) assert.equal(satz.text.slice(s.start, s.ende), s.wort);
          assert.equal(satz.abschnitte.join(' '), satz.text);
        }
      }
    }
  }
});

test('Hobby ohne passendes Wort fällt für die ganze Vorlage auf „allgemein“ zurück', () => {
  const { wahl, ergebnis } = diktat('doppelkonsonanten-02', 'videospiele');
  assert.equal(wahl.ersatz, true);
  assert.equal(ergebnis.hobby, 'allgemein');
  assert.equal(ergebnis.saetze[2].text, 'Mira will heute draußen spielen.');
});

test('Nomen mit Lernziel wird ohne Artikel als Übungsstelle markiert', () => {
  const { ergebnis } = diktat('doppelkonsonanten-02', 'reiten');
  const satz = ergebnis.saetze[1];
  assert.equal(satz.text, 'Zuerst holt sie den Sattel.');
  assert.deepEqual(satz.stellen.map((s) => s.wort), ['Sattel']);
});

test('Markierung in Hobbyphrasen zählt nur, wenn die Vorlage das Lernziel übt', () => {
  const dk = diktat('doppelkonsonanten-01', 'fussball').ergebnis.saetze[1];
  assert.deepEqual(dk.stellen.map((s) => s.wort), ['will', 'Fußball']);
});

test('Profil: Pronomen, fehlendes Pronomen und fehlende Angaben', () => {
  assert.equal(diktat('das-dass-02', 'reiten', { vorname: 'Tom', pronomen: 'er' }).ergebnis.saetze[1].text, 'Er weiß, dass heute etwas Schönes passiert.');
  assert.equal(diktat('das-dass-02', 'reiten', { vorname: 'Kim' }).ergebnis.saetze[1].text, 'Kim weiß, dass heute etwas Schönes passiert.');
  assert.equal(diktat('das-dass-02', 'reiten', { vorname: 'Kim' }).ergebnis.saetze[3].text, 'Auch Ben freut sich, dass es geklappt hat.');
  assert.equal(diktat('das-dass-02', 'reiten').ergebnis.saetze[0].text, 'Heute ist ein besonderer Tag für Mira.');
});

test('unmarkierte Treffer werden gemeldet', () => {
  const satz = { text: 'Ich weiß, dass die Sonne scheint.', stellen: [{ start: 9, ende: 13 }] };
  const treffer = unmarkierteTreffer(satz, ['deutsch.rechtschreibung.doppelkonsonanten', 'deutsch.rechtschreibung.das-dass.konjunktion'], daten.lernzieleById);
  assert.deepEqual(treffer.map((t) => t.wort), ['Sonne']);
});

test('freie Hobbyangaben werden zugeordnet', () => {
  assert.equal(findeHobby('Fussball', daten.hobbys)?.id, 'fussball');
  assert.equal(findeHobby('Fußballverein', daten.hobbys)?.id, 'fussball');
  assert.equal(findeHobby('Meerschweinchen', daten.hobbys)?.id, 'tiere');
  assert.equal(findeHobby('Pony', daten.hobbys)?.id, 'reiten');
  assert.equal(findeHobby('Schach', daten.hobbys), null);
  assert.equal(findeHobby('', daten.hobbys), null);
});

test('Prüfung meldet fehlerhafte Vorlagen', () => {
  const kaputt = {
    format: 'diktor.vorlage/1', id: 'kaputt', titel: 'x', klassenstufen: [3],
    lernziele: { k: 'gibt.es.nicht' }, luecken: {},
    saetze: [{ text: '{werk:sg} und {pron} und [[dass|x]]' }],
  };
  const fehler = pruefeVorlage(kaputt, daten.lernzieleById);
  assert.ok(fehler.some((f) => f.includes('unbekanntes Lernziel')));
  assert.ok(fehler.some((f) => f.includes('verweist auf keine Lücke')));
  assert.ok(fehler.some((f) => f.includes('{pron} braucht eine Form')));
  assert.ok(fehler.some((f) => f.includes('unbekanntes Kürzel „x“')));
});

test('Zerlegen erkennt Großschreibung am Platzhalter', () => {
  const [p] = zerlege('{^pron:nom}');
  assert.deepEqual([p.gross, p.ref, p.form], [true, 'pron', 'nom']);
});
