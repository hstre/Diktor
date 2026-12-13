// Browser-Tests (Chromium, iPad-Emulation, simulierte Sprachausgabe).
// Start: npm run test:browser
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ladePlaywright, umgebung, geraet, profilAnlegen, schreibe, weiter, exportiere, oeffneDatei, oeffneApp, neuLaden, zurLerndatei, neueAnsicht } from './hilfen.mjs';
import { pruefeLerndatei } from '../../src/lerndatei.mjs';

const BEISPIEL = readFileSync(new URL('../../docs/beispiele/lerndatei-deutsch-mathematik.json', import.meta.url), 'utf8');
const ohne = !ladePlaywright() && 'Playwright ist nicht installiert';
let u;
before(async () => { if (!ohne) u = await umgebung(); });
after(async () => { await u?.schliessen(); });

const ALT = [
  { id: 'a1', lernziel: 'deutsch.rechtschreibung.das-dass.artikel', vorlage: 'das-dass-01', satz: 1, wort: 'das', datum: '2026-12-11T22:00:00.000Z', ergebnis: 'auf_anhieb' },
  { id: 'a2', lernziel: 'deutsch.rechtschreibung.das-dass.konjunktion', vorlage: 'das-dass-01', satz: 2, wort: 'dass', datum: '2026-12-11T22:01:00.000Z', ergebnis: 'nach_hinweis' },
  { id: 'a3', lernziel: 'deutsch.rechtschreibung.das-dass.artikel', vorlage: 'das-dass-01', satz: 2, wort: 'das', datum: '2026-12-11T22:01:00.000Z', ergebnis: 'auf_anhieb' },
  { id: 'a4', lernziel: 'deutsch.rechtschreibung.das-dass.konjunktion', vorlage: 'das-dass-01', satz: 3, wort: 'dass', datum: '2026-12-11T22:02:00.000Z', ergebnis: 'loesung_gezeigt' },
];

test('Übernahme aus localStorage: einmalig, ohne Verlust, alte Daten bleiben stehen', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u, {
    vorher: `if (!sessionStorage.getItem('gesetzt')) {
      sessionStorage.setItem('gesetzt', '1');
      localStorage.setItem('diktor.versuche', ${JSON.stringify(JSON.stringify(ALT))});
      localStorage.setItem('diktor.profil', ${JSON.stringify(JSON.stringify({ vorname: 'Mira', freunde: ['Ana'], hobbys: ['Fußball'], pronomen: 'sie', klasse: 4 }))});
    }`,
  });
  await oeffneApp(seite, u.basis);
  assert.match(await seite.textContent('main'), /4 gespeicherte Ergebnisse aus der früheren Version/);
  assert.match(await seite.textContent('h1'), /Hallo Mira/, 'Das Profil wurde übernommen.');
  await zurLerndatei(seite);
  assert.match(await seite.textContent('main'), /Deutsch: 3 Versuche/);
  await neuLaden(seite);
  await zurLerndatei(seite);
  const text = await seite.textContent('main');
  assert.match(text, /Deutsch: 3 Versuche/, 'Nach dem Neuladen gleich viele Versuche.');
  assert.doesNotMatch(text, /gespeicherte Ergebnisse aus der früheren Version/, 'Die Übernahme läuft nur einmal.');
  assert.equal(await seite.evaluate(() => JSON.parse(localStorage.getItem('diktor.versuche')).length), 4, 'Altdaten bleiben erhalten.');
  const { daten } = await exportiere(seite);
  assert.deepEqual(daten.versuche.flatMap((v) => v.teile.map((t) => t.id)).sort(), ['a1', 'a2', 'a3', 'a4']);
  assert.ok(daten.versuche.every((v) => v.unbekannt.includes('beginn')));
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});

test('Diktatsatz wird in IndexedDB gespeichert und übersteht das Neuladen', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u);
  await profilAnlegen(seite, u.basis);
  await neueAnsicht(seite, () => seite.click('button.auswahl:has-text("Gemeinsam gebaut")'));
  await schreibe(seite);
  await weiter(seite);
  await neuLaden(seite);
  const { daten } = await exportiere(seite);
  assert.equal(daten.versuche.length, 1);
  const [v] = daten.versuche;
  assert.equal(v.aufgabe.id, 'diktor.das-dass-01.s1');
  assert.equal(v.abschluss, 'richtig');
  assert.deepEqual(pruefeLerndatei(daten), []);
  assert.ok(!JSON.stringify(daten.versuche).includes('Mira'), 'Keine Namen im Lernverlauf.');
  assert.equal(daten.profil.vorname, 'Mira', 'Das Profil steht getrennt in „profil“.');
  const ohneProfil = await exportiere(seite, { mitProfil: false });
  assert.equal(ohneProfil.daten.profil, undefined);
  assert.match(ohneProfil.name, /^lerndatei-\d{4}-\d{2}-\d{2}\.json$/);
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});

test('Beispieldatei Deutsch + Mathematik: Import, Anzeige, erneuter Export erhält Mathematik vollständig', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u);
  await oeffneApp(seite, u.basis);
  const text = await oeffneDatei(seite, 'beispiel.json', BEISPIEL);
  assert.match(text, /4 neue Versuche übernommen, 0 waren schon vorhanden/);
  assert.match(text, /Mathematik: 2 Versuche/);
  assert.match(text, /Das Profil wurde übernommen/);
  const { daten } = await exportiere(seite);
  const original = JSON.parse(BEISPIEL);
  const mathe = (d) => d.versuche.filter((v) => v.fach === 'mathematik');
  assert.deepEqual(mathe(daten), mathe(original));
  assert.deepEqual(daten.auswertungen.mathematik, original.auswertungen.mathematik);
  assert.deepEqual(daten.erweiterungen, original.erweiterungen);

  const nochmal = await oeffneDatei(seite, 'beispiel.json', BEISPIEL);
  assert.match(nochmal, /0 neue Versuche übernommen, 4 waren schon vorhanden/);
  assert.match(nochmal, /Mathematik: 2 Versuche/);

  const kaputt = await oeffneDatei(seite, 'kaputt.json', BEISPIEL.slice(0, 300));
  assert.match(kaputt, /Die Datei wurde nicht übernommen/);
  assert.match(kaputt, /beschädigt/);
  assert.match(kaputt, /Deutsch: 2 Versuche/);
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});

test('Lerndatei eines anderen Kindes wird nicht mit vorhandenen Versuchen vermischt', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u);
  await profilAnlegen(seite, u.basis);
  await neueAnsicht(seite, () => seite.click('button.auswahl:has-text("Gemeinsam gebaut")'));
  await schreibe(seite);
  await weiter(seite);
  await neuLaden(seite); // Während des Diktats gibt es keine Navigation.
  const text = await oeffneDatei(seite, 'fremd.json', BEISPIEL);
  assert.match(text, /anderen Lernprofil/);
  assert.match(text, /Deutsch: 1 Versuch(?!e)/);
  assert.doesNotMatch(text, /Mathematik/);
  await ctx.close();
});

test('Regression PR #2: Profil ohne Übungen – fremde Lerndatei wird nicht unter dem falschen Namen übernommen', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u);
  await profilAnlegen(seite, u.basis, { vorname: 'Lea', freunde: 'Tom', hobbys: 'Reiten' });
  const lernerVorher = await seite.evaluate(() => new Promise((ok) => {
    indexedDB.open('diktor').onsuccess = (e) => { e.target.result.transaction('meta').objectStore('meta').get('lerner').onsuccess = (r) => ok(r.target.result); };
  }));
  const text = await oeffneDatei(seite, 'mira.json', BEISPIEL); // gehört einem anderen Kind
  assert.match(text, /Die Datei wurde nicht übernommen/);
  assert.match(text, /anderen Lernprofil/);
  assert.match(text, /Noch keine Versuche/);
  assert.doesNotMatch(text, /Mathematik/);
  await neuLaden(seite);
  assert.match(await seite.textContent('h1'), /Hallo Lea/, 'Der Name bleibt, und es hängt nichts Fremdes daran.');
  const { daten } = await exportiere(seite);
  assert.deepEqual(daten.lerner, lernerVorher, 'Die Lerner-ID des Geräts bleibt unverändert.');
  assert.equal(daten.versuche.length, 0);
  assert.equal(daten.profil.vorname, 'Lea');
  assert.equal(daten.erweiterungen, undefined);
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});
