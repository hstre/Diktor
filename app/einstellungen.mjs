// Geräteeinstellungen (Vorlesetempo, Vorlesemodus). Keine Lerndaten:
// Profil und Lernverlauf liegen in der Lerndatei (lernspeicher.mjs).

const EINSTELLUNGEN = 'diktor.einstellungen';

export function ladeEinstellungen() {
  try {
    return { langsam: false, nurLokaleStimme: true, vorlesenDurchPerson: false, ...JSON.parse(localStorage.getItem(EINSTELLUNGEN) ?? '{}') };
  } catch {
    return { langsam: false, nurLokaleStimme: true, vorlesenDurchPerson: false };
  }
}

export function speichereEinstellungen(e) {
  try {
    localStorage.setItem(EINSTELLUNGEN, JSON.stringify(e));
    return true;
  } catch {
    return false;
  }
}
