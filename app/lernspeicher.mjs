// Lokaler Speicher der Lerndatei in IndexedDB.
// Speicher „versuche“ (Schlüssel: id), „konflikte“, „meta“ (lerner, profil,
// auswertungen, zusatz, migration). Alles bleibt auf dem Gerät.

import { leererBestand, migriereAltdaten, fuehreZusammen, LERNDATEI_FORMAT, LERNDATEI_VERSION } from '../src/lerndatei.mjs';

const DB_NAME = 'diktor';
const DB_VERSION = 1;
const ALT_VERSUCHE = 'diktor.versuche';
const ALT_PROFIL = 'diktor.profil';

const anfrage = (r) => new Promise((ok, fehler) => { r.onsuccess = () => ok(r.result); r.onerror = () => fehler(r.error); });
const fertig = (tx) => new Promise((ok, fehler) => { tx.oncomplete = () => ok(); tx.onerror = () => fehler(tx.error); tx.onabort = () => fehler(tx.error ?? new Error('Abgebrochen')); });

function oeffneDb() {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('versuche')) db.createObjectStore('versuche', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('konflikte')) db.createObjectStore('konflikte', { autoIncrement: true });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(r.error);
    r.onblocked = () => fehler(new Error('Die Datenbank ist in einem anderen Tab geöffnet.'));
  });
}

function idbSpeicher(db) {
  return {
    art: 'indexeddb',
    async ladeBestand() {
      const tx = db.transaction(['versuche', 'konflikte', 'meta'], 'readonly');
      const meta = tx.objectStore('meta');
      const [versuche, konflikte, lerner, profil, auswertungen, zusatz] = await Promise.all([
        anfrage(tx.objectStore('versuche').getAll()),
        anfrage(tx.objectStore('konflikte').getAll()),
        anfrage(meta.get('lerner')),
        anfrage(meta.get('profil')),
        anfrage(meta.get('auswertungen')),
        anfrage(meta.get('zusatz')),
      ]);
      return { lerner: lerner ?? null, profil: profil ?? null, versuche, konflikte, auswertungen: auswertungen ?? {}, zusatz: zusatz ?? {} };
    },
    async meta(schluessel) {
      return anfrage(db.transaction('meta', 'readonly').objectStore('meta').get(schluessel));
    },
    async setzeMeta(schluessel, wert) {
      const tx = db.transaction('meta', 'readwrite');
      tx.objectStore('meta').put(wert, schluessel);
      await fertig(tx);
    },
    async fuegeVersuchHinzu(versuch) {
      const tx = db.transaction('versuche', 'readwrite');
      tx.objectStore('versuche').add(versuch); // add: schlägt bei vorhandener Kennung fehl, statt zu überschreiben
      await fertig(tx);
    },
    /** Schreibt einen zusammengeführten Bestand in einer einzigen Transaktion. */
    async schreibeBestand(b) {
      const tx = db.transaction(['versuche', 'konflikte', 'meta'], 'readwrite');
      const vs = tx.objectStore('versuche');
      // Kein await innerhalb der Transaktion: Safari schließt sie sonst unter Umständen vorzeitig.
      const schluessel = vs.getAllKeys();
      schluessel.onsuccess = () => {
        const vorhanden = new Set(schluessel.result);
        for (const v of b.versuche) if (!vorhanden.has(v.id)) vs.add(v);
      };
      const ks = tx.objectStore('konflikte');
      ks.clear();
      for (const k of b.konflikte) ks.add(k);
      const meta = tx.objectStore('meta');
      meta.put(b.lerner, 'lerner');
      meta.put(b.profil, 'profil');
      meta.put(b.auswertungen, 'auswertungen');
      meta.put(b.zusatz, 'zusatz');
      await fertig(tx);
    },
  };
}

/** Ersatz, wenn IndexedDB nicht verfügbar ist (z. B. manche private Modi). Daten gehen beim Schließen verloren. */
function arbeitsspeicher() {
  const daten = { versuche: new Map(), konflikte: [], meta: new Map() };
  return {
    art: 'arbeitsspeicher',
    async ladeBestand() {
      return {
        lerner: daten.meta.get('lerner') ?? null,
        profil: daten.meta.get('profil') ?? null,
        versuche: [...daten.versuche.values()],
        konflikte: [...daten.konflikte],
        auswertungen: daten.meta.get('auswertungen') ?? {},
        zusatz: daten.meta.get('zusatz') ?? {},
      };
    },
    async meta(k) { return daten.meta.get(k); },
    async setzeMeta(k, w) { daten.meta.set(k, w); },
    async fuegeVersuchHinzu(v) {
      if (daten.versuche.has(v.id)) throw new Error('Kennung schon vorhanden');
      daten.versuche.set(v.id, v);
    },
    async schreibeBestand(b) {
      for (const v of b.versuche) if (!daten.versuche.has(v.id)) daten.versuche.set(v.id, v);
      daten.konflikte = [...b.konflikte];
      for (const k of ['lerner', 'profil', 'auswertungen', 'zusatz']) daten.meta.set(k, b[k]);
    },
  };
}

function leseLocalStorage(schluessel) {
  try { return JSON.parse(localStorage.getItem(schluessel) ?? 'null'); } catch { return null; }
}

function neueKennung() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Öffnet den Speicher, legt beim ersten Start eine Lernprofil-Kennung an und
 * übernimmt einmalig die Daten der ersten Version aus localStorage.
 * Die alten Daten bleiben in localStorage stehen (kein Datenverlust).
 * Ergebnis: { speicher, hinweise: [...] }
 */
export async function oeffneLernspeicher() {
  const hinweise = [];
  let speicher;
  try {
    if (!globalThis.indexedDB) throw new Error('IndexedDB fehlt');
    speicher = idbSpeicher(await oeffneDb());
  } catch {
    speicher = arbeitsspeicher();
    hinweise.push('Dieser Browser erlaubt keinen dauerhaften Speicher. Dein Lernstand geht beim Schließen verloren. Exportiere die Lerndatei, bevor du aufhörst.');
  }

  if (!(await speicher.meta('lerner'))) await speicher.setzeMeta('lerner', { id: neueKennung() });

  if (!(await speicher.meta('migration.localstorage'))) {
    const alt = leseLocalStorage(ALT_VERSUCHE);
    const altProfil = leseLocalStorage(ALT_PROFIL);
    const bestand = await speicher.ladeBestand();
    const versuche = Array.isArray(alt) ? migriereAltdaten(alt) : [];
    const eingang = { format: LERNDATEI_FORMAT, version: LERNDATEI_VERSION, lerner: bestand.lerner, profil: altProfil, versuche };
    const r = fuehreZusammen(bestand, eingang);
    if (r.bestand) {
      await speicher.schreibeBestand(r.bestand);
      await speicher.setzeMeta('migration.localstorage', {
        am: new Date().toISOString(),
        eintraege: Array.isArray(alt) ? alt.length : 0,
        versuche: versuche.length,
        profil: r.bericht.profil,
      });
      if (versuche.length) hinweise.push(`${alt.length} gespeicherte Ergebnisse aus der früheren Version wurden in die Lerndatei übernommen.`);
    }
  }

  // Den Browser bitten, die Daten nicht automatisch zu löschen.
  let dauerhaft = null;
  try { dauerhaft = (await navigator.storage?.persist?.()) ?? null; } catch { /* nicht unterstützt */ }

  return { speicher, hinweise, dauerhaft };
}
