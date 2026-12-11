// Vorläufiger Speicher im Browser (localStorage).
// Später: IndexedDB und die exportierbare Lerndatei aus dem Konzept.

const PROFIL = 'diktor.profil';
const VERSUCHE = 'diktor.versuche';
const EINSTELLUNGEN = 'diktor.einstellungen';

function lese(schluessel, ersatz) {
  try {
    const wert = localStorage.getItem(schluessel);
    return wert ? JSON.parse(wert) : ersatz;
  } catch {
    return ersatz;
  }
}

function schreibe(schluessel, wert) {
  try {
    localStorage.setItem(schluessel, JSON.stringify(wert));
    return true;
  } catch {
    return false; // z. B. privater Modus oder Speicher voll
  }
}

export function ladeProfil() {
  return { vorname: null, freunde: [], hobbys: [], pronomen: null, klasse: null, ...lese(PROFIL, {}) };
}
export const speichereProfil = (profil) => schreibe(PROFIL, profil);

export function ladeEinstellungen() {
  return { langsam: false, ...lese(EINSTELLUNGEN, {}) };
}
export const speichereEinstellungen = (e) => schreibe(EINSTELLUNGEN, e);

export const ladeVersuche = () => lese(VERSUCHE, []);
export function fuegeVersucheHinzu(neue) {
  return schreibe(VERSUCHE, [...ladeVersuche(), ...neue]);
}

export function neueKennung() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
