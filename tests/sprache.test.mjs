import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waehleStimme, meldungZu, erstelleSprecher } from '../app/sprache.mjs';

const anna = { name: 'Anna', lang: 'de-DE', localService: true };
const annaPremium = { name: 'Anna (Premium)', lang: 'de-DE', localService: true };
const netz = { name: 'Google Deutsch', lang: 'de-DE', localService: false };
const samantha = { name: 'Samantha', lang: 'en-US', localService: true };
const schweiz = { name: 'Petra', lang: 'de_CH', localService: true };

test('lokale deutsche Stimme wird gewählt, Premium bevorzugt', () => {
  assert.equal(waehleStimme([netz, anna, samantha]).stimme, anna);
  assert.equal(waehleStimme([anna, annaPremium]).stimme, annaPremium);
});

test('nur eine Netzstimme: im lokalen Modus keine Stimme, kein stiller Wechsel', () => {
  const r = waehleStimme([netz, samantha]);
  assert.equal(r.stimme, null);
  assert.equal(r.zustand, 'keine_lokale');
  assert.match(meldungZu(r.zustand).titel, /keine deutsche Stimme gespeichert/);
  assert.match(meldungZu(r.zustand).text, /Bedienungshilfen → Gesprochene Inhalte → Stimmen/);
});

test('Netzstimme nur, wenn der lokale Modus ausdrücklich ausgeschaltet ist', () => {
  assert.equal(waehleStimme([netz], { nurLokal: false }).stimme, netz);
  assert.equal(waehleStimme([netz, anna], { nurLokal: false }).stimme, anna, 'auch dann lokal bevorzugt');
});

test('localService muss ausdrücklich true sein', () => {
  assert.equal(waehleStimme([{ name: 'X', lang: 'de-DE' }]).zustand, 'keine_lokale');
});

test('andere deutsche Varianten und Unterstrich-Schreibweise', () => {
  assert.equal(waehleStimme([schweiz]).stimme, schweiz);
  assert.equal(waehleStimme([schweiz, anna]).stimme, anna, 'de-DE vor de-CH');
});

test('keine oder keine deutschen Stimmen', () => {
  assert.equal(waehleStimme([]).zustand, 'keine_stimmen');
  assert.equal(waehleStimme([samantha]).zustand, 'keine_deutsche');
  assert.match(meldungZu('keine_deutsche').titel, /keine deutsche Stimme installiert/);
  assert.equal(meldungZu('bereit'), null);
});

test('Sprecher ohne Sprachausgabe: verständlicher Zustand, sprich() gibt false', () => {
  const s = erstelleSprecher();
  assert.equal(s.verfuegbar, false);
  assert.equal(s.zustand, 'nicht_verfuegbar');
  assert.equal(s.sprich('Hallo'), false);
});

test('Sprecher setzt die Stimme bei jedem Vorlesen ausdrücklich', () => {
  const gesprochen = [];
  globalThis.speechSynthesis = { getVoices: () => [netz, anna], speak: (u) => gesprochen.push(u), cancel() {} };
  globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  try {
    const s = erstelleSprecher();
    assert.equal(s.sprich('Hallo', 0.7), true);
    assert.equal(gesprochen[0].voice, anna);
    assert.equal(gesprochen[0].rate, 0.7);
    globalThis.speechSynthesis.getVoices = () => [netz];
    assert.equal(s.sprich('Noch einmal'), false, 'Verschwindet die lokale Stimme, wird nicht auf die Netzstimme gewechselt.');
    assert.equal(gesprochen.length, 1);
  } finally {
    delete globalThis.speechSynthesis;
    delete globalThis.SpeechSynthesisUtterance;
  }
});
