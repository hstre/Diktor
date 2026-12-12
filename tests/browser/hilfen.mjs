// Hilfen für die Browser-Tests: Server starten, Browser mit simulierter
// Sprachausgabe öffnen. Playwright ist keine Projektabhängigkeit; fehlt es,
// werden die Browser-Tests übersprungen.
import { createRequire } from 'node:module';
import { starteServer } from '../../tools/server.mjs';

const require = createRequire(import.meta.url);

export function ladePlaywright() {
  try {
    return require('playwright');
  } catch {
    return null;
  }
}

export async function umgebung() {
  const pw = ladePlaywright();
  const server = await starteServer(0);
  const basis = `http://localhost:${server.address().port}`;
  const browser = await pw.chromium.launch();
  return {
    pw, basis, browser,
    async schliessen() { await browser.close(); server.close(); },
  };
}

/**
 * Neuer Browserkontext (wie ein frisches Gerät) mit simulierter Sprachausgabe.
 * stimmen: Liste von { lang, name, localService }.
 * Gesprochenes landet in window.__gesprochen (Text, Stimme, Tempo).
 */
export async function geraet(u, { stimmen = [{ lang: 'de-DE', name: 'Anna', localService: true }], vorher = null, stimmenNachMs = 0 } = {}) {
  const ctx = await u.browser.newContext({ ...u.pw.devices['iPad (gen 7)'], acceptDownloads: true });
  await ctx.addInitScript(([liste, nachMs]) => {
    window.__gesprochen = [];
    const ab = Date.now() + nachMs; // Manche Browser melden ihre Stimmen erst nach einer Weile.
    const synth = {
      speaking: false, pending: false,
      getVoices: () => (Date.now() < ab ? [] : liste.map((s) => ({ ...s, voiceURI: s.name, default: false }))),
      addEventListener() {}, removeEventListener() {},
      cancel() {},
      speak(u) { window.__gesprochen.push({ text: u.text, stimme: u.voice?.name ?? null, lokal: u.voice?.localService ?? null, tempo: u.rate }); },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  }, [stimmen, stimmenNachMs]);
  if (vorher) await ctx.addInitScript(vorher);
  const seite = await ctx.newPage();
  seite.fehler = [];
  seite.on('pageerror', (e) => seite.fehler.push(e.message));
  seite.on('console', (m) => { if (m.type() === 'error') seite.fehler.push(m.text()); });
  return { ctx, seite };
}

const ansicht = (seite) => seite.evaluate(() => Number(document.getElementById('app')?.dataset.ansicht ?? 0));

/** Führt eine Aktion aus und wartet, bis die App eine neue Ansicht zeigt. */
export async function neueAnsicht(seite, aktion) {
  const vorher = await ansicht(seite);
  await aktion();
  await seite.waitForFunction((n) => Number(document.getElementById('app')?.dataset.ansicht ?? 0) > n, vorher);
}

/** Lädt die App und wartet, bis die erste Ansicht steht (nicht die Ladeanzeige). */
export async function oeffneApp(seite, basis) {
  await seite.goto(`${basis}/app/`);
  await seite.waitForFunction(() => Number(document.getElementById('app')?.dataset.ansicht ?? 0) > 0);
}

export async function neuLaden(seite) {
  await seite.reload();
  await seite.waitForFunction(() => Number(document.getElementById('app')?.dataset.ansicht ?? 0) > 0);
}

export const zuletztGesprochen = (seite) => seite.evaluate(() => window.__gesprochen.at(-1)?.text ?? null);

export async function profilAnlegen(seite, basis, { vorname = 'Mira', freunde = 'Ana', hobbys = 'Fußball', pronomen = 'sie', klasse = '4' } = {}) {
  await oeffneApp(seite, basis);
  await seite.fill('input[name=vorname]', vorname);
  await seite.fill('input[name=freunde]', freunde);
  await seite.fill('input[name=hobbys]', hobbys);
  await seite.selectOption('select[name=pronomen]', pronomen);
  await seite.selectOption('select[name=klasse]', klasse);
  await neueAnsicht(seite, () => seite.click('button:has-text("Weiter")'));
}

/** Schreibt einen Satz und prüft. eingabe: Text oder Funktion(solltext) → Text. */
export async function schreibe(seite, eingabe) {
  const soll = await zuletztGesprochen(seite);
  await seite.fill('textarea', typeof eingabe === 'function' ? eingabe(soll) : eingabe ?? soll);
  await seite.click('button:has-text("prüfen")');
  return soll;
}

export async function weiter(seite) {
  // Die neue Ansicht erscheint erst, nachdem der Versuch gespeichert ist.
  await neueAnsicht(seite, () => seite.click('button:has-text("Nächster Satz"), button:has-text("Diktat abschließen")'));
}

export async function zurLerndatei(seite) {
  await neueAnsicht(seite, () => seite.click('nav button:has-text("Lerndatei")'));
}

export async function exportiere(seite, { mitProfil = true } = {}) {
  await zurLerndatei(seite);
  if (!mitProfil) await seite.uncheck('text=Name, Freunde und Hobbys mitnehmen');
  const [download] = await Promise.all([seite.waitForEvent('download'), seite.click('button:has-text("Lerndatei exportieren")')]);
  const pfad = await download.path();
  const { readFileSync } = await import('node:fs');
  return { name: download.suggestedFilename(), daten: JSON.parse(readFileSync(pfad, 'utf8')) };
}

export async function oeffneDatei(seite, name, text) {
  await zurLerndatei(seite);
  await neueAnsicht(seite, () => seite.setInputFiles('#lerndatei-datei', { name, mimeType: 'application/json', buffer: Buffer.from(text) }));
  return seite.textContent('main');
}
