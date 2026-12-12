// Browser-Tests für den lokalen Vorlesemodus (simulierte Stimmen).
// Ersetzen keinen Test auf einem echten iPad: siehe docs/geraetetest.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ladePlaywright, umgebung, geraet, profilAnlegen, neueAnsicht } from './hilfen.mjs';

const ohne = !ladePlaywright() && 'Playwright ist nicht installiert';
let u;
before(async () => { if (!ohne) u = await umgebung(); });
after(async () => { await u?.schliessen(); });

const gesprochen = (seite) => seite.evaluate(() => window.__gesprochen);
const ANNA = { lang: 'de-DE', name: 'Anna', localService: true };
const NETZ = { lang: 'de-DE', name: 'Google Deutsch', localService: false };
const ENGLISCH = { lang: 'en-US', name: 'Samantha', localService: true };

async function diktatStarten(seite) {
  await neueAnsicht(seite, () => seite.click('button.auswahl:has-text("Gemeinsam gebaut")'));
}

test('lokale Stimme: Vorlesen, Wiederholen, Abschnitte und Tempo', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u, { stimmen: [NETZ, ANNA, ENGLISCH] });
  await profilAnlegen(seite, u.basis);
  await diktatStarten(seite);
  let g = await gesprochen(seite);
  assert.equal(g.length, 1, 'Der ganze Satz wird einmal vorgelesen.');
  assert.equal(g[0].stimme, 'Anna');
  assert.equal(g[0].lokal, true);
  assert.equal(g[0].tempo, 0.9);
  await seite.click('button:has-text("Nächster Abschnitt")');
  await seite.click('button:has-text("Noch einmal")');
  g = await gesprochen(seite);
  assert.equal(g[1].text, g[2].text, '„Noch einmal“ wiederholt den letzten Abschnitt.');
  assert.ok(g[0].text.startsWith(g[1].text));
  await seite.check('text=Langsamer vorlesen');
  await seite.click('button:has-text("Ganzer Satz")');
  g = await gesprochen(seite);
  assert.equal(g.at(-1).tempo, 0.7);
  assert.ok(g.every((x) => x.stimme === 'Anna'), 'Nie eine andere Stimme.');
  assert.equal(await seite.locator('.stimmen-meldung').count(), 0);
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});

test('nur Netzstimme: verständliche Meldung, nichts wird vorgelesen', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u, { stimmen: [NETZ, ENGLISCH] });
  await profilAnlegen(seite, u.basis);
  await diktatStarten(seite);
  const text = await seite.textContent('main');
  assert.match(text, /Auf diesem Gerät ist keine deutsche Stimme gespeichert/);
  assert.match(text, /Bedienungshilfen → Gesprochene Inhalte → Stimmen/);
  assert.equal(await seite.isDisabled('button:has-text("Ganzer Satz")'), true);
  assert.equal(await seite.isDisabled('button:has-text("Noch einmal")'), true);
  assert.deepEqual(await gesprochen(seite), [], 'Kein stiller Wechsel auf die Netzstimme.');
  assert.deepEqual(seite.fehler, []);
  await ctx.close();
});

test('Netzstimme nur nach ausdrücklichem Ausschalten des lokalen Modus', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u, { stimmen: [NETZ] });
  await profilAnlegen(seite, u.basis);
  await neueAnsicht(seite, () => seite.click('nav button:has-text("Profil")'));
  assert.match(await seite.textContent('#stimme'), /keine passende Stimme/);
  await seite.uncheck('input[name=nur-lokal]');
  assert.match(await seite.textContent('#stimme'), /Google Deutsch \(de-DE, aus dem Internet\)/);
  await neueAnsicht(seite, () => seite.click('nav button:has-text("Diktate")'));
  await diktatStarten(seite);
  const g = await gesprochen(seite);
  assert.equal(g.length, 1);
  assert.equal(g[0].stimme, 'Google Deutsch');
  assert.equal(await seite.evaluate(() => JSON.parse(localStorage.getItem('diktor.einstellungen')).nurLokaleStimme), false, 'Die Wahl bleibt gespeichert.');
  await ctx.close();
});

test('Eingabefeld: Autokorrektur, Großschreibhilfe und Rechtschreibprüfung sind abgeschaltet', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u);
  await profilAnlegen(seite, u.basis);
  await diktatStarten(seite);
  const attr = await seite.evaluate(() => {
    const t = document.querySelector('textarea');
    return { autocorrect: t.getAttribute('autocorrect'), autocapitalize: t.getAttribute('autocapitalize'), spellcheck: t.getAttribute('spellcheck'), autocomplete: t.getAttribute('autocomplete') };
  });
  // Ob die iPad-Tastatur sich daran hält (Vorschlagsleiste!), lässt sich nur am Gerät prüfen.
  assert.deepEqual(attr, { autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', autocomplete: 'off' });
  await ctx.close();
});

test('gar keine Stimme: Meldung „keine deutsche Stimme installiert“', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u, { stimmen: [] });
  await profilAnlegen(seite, u.basis);
  await diktatStarten(seite);
  assert.match(await seite.textContent('main'), /keine deutsche Stimme installiert/);
  assert.deepEqual(await gesprochen(seite), []);
  await ctx.close();
});

test('Stimmen kommen verspätet: die App wartet und liest dann lokal vor', { skip: ohne }, async () => {
  const { ctx, seite } = await geraet(u, { stimmen: [ANNA], stimmenNachMs: 600 });
  await profilAnlegen(seite, u.basis);
  await diktatStarten(seite);
  const g = await gesprochen(seite);
  assert.equal(g.length, 1);
  assert.equal(g[0].stimme, 'Anna');
  await ctx.close();
});
