// Browser-Tests für Lernstand und Empfehlung. Start: npm run test:browser
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ladePlaywright, umgebung, geraet, profilAnlegen, schreibe, weiter, exportiere, oeffneDatei, oeffneApp, neueAnsicht } from './hilfen.mjs';

const ohne = !ladePlaywright() && 'Playwright ist nicht installiert';
let u;
before(async () => { if (!ohne) u = await umgebung(); });
after(async () => { await u?.schliessen(); });

const K = 'deutsch.rechtschreibung.das-dass.konjunktion';

test('„Dass“-Beispiel: Eingabe → Hinweis → Ende → Lernstand → nächste Übung', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u);
  await profilAnlegen(seite, u.basis, { klasse: '5' });
  await neueAnsicht(seite, () => seite.click('button.auswahl:has-text("Gemeinsam gebaut")'));
  for (let i = 0; i < 4; i++) {
    const soll = await schreibe(seite, (s) => s.replace(/, dass /, ', Dass '));
    if (/, dass /.test(soll)) {
      assert.match(await seite.textContent('main'), /Schau dir die Groß- und Kleinschreibung nach dem Komma an\./);
      await schreibe(seite, soll);
      assert.match(await seite.textContent('main'), /Gut verbessert/);
    }
    await weiter(seite);
  }
  const ende = await seite.textContent('main');
  assert.match(ende, /Geschafft/);
  assert.match(ende, /Heute selbstständig richtig„dass“ als Konjunktion/, 'Großschreibung macht das/dass nicht schlechter.');
  assert.match(ende, /Als Nächstes/);

  await neueAnsicht(seite, () => seite.click('nav button:has-text("Lernstand")'));
  const stand = await seite.textContent('main');
  assert.match(stand, /Dazu gibt es noch zu wenige Übungen/);
  assert.match(stand, /„dass“ als Konjunktion\d × allein richtig/);
  assert.doesNotMatch(stand, /Doppelkonsonanten/, 'Für Klasse 5 gibt es dazu kein Diktat, also wird es auch nicht als ungeübt angezeigt.');
  assert.match(stand, /Als Nächstes/);
  assert.doesNotMatch(stand, /Das klappt schon/, 'Ein einziges Diktat reicht nicht für „klappt schon“.');

  const { daten } = await exportiere(seite);
  const a = daten.auswertungen.deutsch;
  assert.equal(a.regeln.id, 'diktor.lernstand');
  assert.equal(a.lernziele[K].status, 'zu_wenig_beobachtungen');
  assert.equal(a.lernziele[K].belege.length, 2);
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});

// Simulierter Verlauf über mehrere Tage, als Lerndatei importiert.
function simulierteLerndatei() {
  const versuch = (id, vorlage, satz, tag, werte, hilfen = []) => ({
    id, fach: 'deutsch', bereich: 'deutsch.rechtschreibung',
    aufgabe: { id: `diktor.${vorlage}.s${satz}`, version: 1 }, anwendung: { id: 'diktor', version: '0.2.0' },
    beginn: `${tag}T15:00:00.000Z`, ende: `${tag}T15:01:00.000Z`, abschluss: 'richtig', pruefungen: werte.length, lernziele: [K],
    teile: [{ id: 'v1', lernziel: K, soll: 'dass', antworten: werte.map((wert, i) => ({ pruefung: i + 1, wert })), hilfen }],
    details: { diktor: { vorlage, satz } },
  });
  const tag = (minus) => new Date(Date.now() - minus * 86400000).toISOString().slice(0, 10);
  return {
    format: 'lerndatei', version: 1, lerner: { id: 'sim-1' },
    profil: { vorname: 'Mira', freunde: ['Ana'], hobbys: ['Fußball'], pronomen: 'sie', klasse: 5 },
    versuche: [
      versuch('s1', 'das-dass-01', 3, tag(20), ['das', 'dass'], [{ nach_pruefung: 1, art: 'gezielter_hinweis', hinweis: 'lernziel' }]),
      versuch('s2', 'das-dass-01', 3, tag(20), ['dass']), // gleicher Satz, gleicher Tag: zählt nicht
      versuch('s3', 'das-dass-02', 2, tag(10), ['dass']),
      versuch('s4', 'das-dass-01', 4, tag(5), ['dass']),
    ],
  };
}

test('simulierter Verlauf: später selbstständig → „klappt schon“ mit Wiederholungstermin', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u);
  await oeffneApp(seite, u.basis);
  await oeffneDatei(seite, 'sim.json', JSON.stringify(simulierteLerndatei()));
  await neueAnsicht(seite, () => seite.click('nav button:has-text("Lernstand")'));
  const stand = await seite.textContent('main');
  assert.match(stand, /Das klappt schon.*„dass“ als Konjunktion2 × allein richtig · 1 × mit Hinweis verbessert/);
  assert.match(stand, /Wiederholen ab|Jetzt wiederholen/);
  assert.match(stand, /Noch nicht geübt/);
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});
