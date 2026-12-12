// Vorlesen mit der Web Speech API des Geräts.
//
// Lokaler Modus (Standard): Diktor liest nur mit deutschen Stimmen vor, die
// das Gerät selbst als lokal meldet (localService). Gibt es keine, wird
// nicht vorgelesen und eine verständliche Meldung angezeigt. Es gibt keinen
// stillen Wechsel auf eine Netzstimme: Die Stimme wird bei jedem Vorlesen
// ausdrücklich gesetzt.
//
// Grenze: Ob eine Stimme wirklich lokal ist, meldet der Browser selbst
// (SpeechSynthesisVoice.localService). Diktor kann das nicht unabhängig prüfen.
//
// Auf dem iPad muss das erste Vorlesen durch ein Tippen ausgelöst werden;
// sprich() wird deshalb immer direkt aus einem Klick heraus aufgerufen.

export const TEMPO = { normal: 0.9, langsam: 0.7 };

export const STIMMEN_HILFE = 'Auf dem iPad: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Deutsch, dann eine Stimme laden.';

const istDeutsch = (v) => v.lang?.toLowerCase().replace('_', '-').startsWith('de');

/**
 * Wählt die Vorlesestimme.
 * Ergebnis: { stimme, zustand } mit zustand
 *   'bereit' | 'keine_stimmen' | 'keine_deutsche' | 'keine_lokale'
 */
export function waehleStimme(stimmen, { nurLokal = true } = {}) {
  if (!stimmen.length) return { stimme: null, zustand: 'keine_stimmen' };
  const deutsch = stimmen.filter(istDeutsch);
  if (!deutsch.length) return { stimme: null, zustand: 'keine_deutsche' };
  const kandidaten = nurLokal ? deutsch.filter((v) => v.localService === true) : deutsch;
  if (!kandidaten.length) return { stimme: null, zustand: 'keine_lokale' };
  const dede = (v) => /de-de/i.test(v.lang.replace('_', '-'));
  const stimme =
    kandidaten.find((v) => dede(v) && v.localService && /premium|enhanced|erweitert/i.test(v.name)) ??
    kandidaten.find((v) => dede(v) && v.localService) ??
    kandidaten.find(dede) ??
    kandidaten[0];
  return { stimme, zustand: 'bereit' };
}

/** Text für das Kind (und die Lehrkraft), wenn nicht vorgelesen werden kann. */
export function meldungZu(zustand) {
  switch (zustand) {
    case 'nicht_verfuegbar':
      return { titel: 'Dieses Gerät kann leider nicht vorlesen.', text: 'Der Browser unterstützt keine Sprachausgabe.' };
    case 'keine_stimmen':
    case 'keine_deutsche':
      return { titel: 'Auf diesem Gerät ist keine deutsche Stimme installiert.', text: STIMMEN_HILFE };
    case 'keine_lokale':
      return {
        titel: 'Auf diesem Gerät ist keine deutsche Stimme gespeichert.',
        text: `Diktor liest nur mit Stimmen vor, die auf dem Gerät selbst liegen. So wird nichts ins Internet geschickt, und das Vorlesen klappt auch ohne Netz. ${STIMMEN_HILFE}`,
      };
    default:
      return null;
  }
}

export function erstelleSprecher({ nurLokal = true } = {}) {
  const synth = globalThis.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
    return {
      verfuegbar: false, zustand: 'nicht_verfuegbar', stimme: null,
      bereit: async () => {}, setzeNurLokal() {}, sprich: () => false, stop() {},
    };
  }

  let modusLokal = nurLokal;
  let wahl = { stimme: null, zustand: 'keine_stimmen' };
  const aktualisiere = () => { wahl = waehleStimme(synth.getVoices() ?? [], { nurLokal: modusLokal }); };
  aktualisiere();
  synth.addEventListener?.('voiceschanged', aktualisiere);

  return {
    verfuegbar: true,
    get zustand() { return wahl.zustand; },
    get stimme() { return wahl.stimme; },
    get nurLokal() { return modusLokal; },
    /** Wartet, bis der Browser seine Stimmen gemeldet hat (höchstens wartezeit ms). */
    async bereit(wartezeit = 1500) {
      const ende = Date.now() + wartezeit;
      while (wahl.zustand === 'keine_stimmen' && Date.now() < ende) {
        await new Promise((ok) => setTimeout(ok, 100));
        aktualisiere();
      }
    },
    setzeNurLokal(wert) { modusLokal = wert; aktualisiere(); },
    /** Liest vor. Ergebnis: true, wenn vorgelesen wird; false, wenn keine erlaubte Stimme da ist. */
    sprich(text, tempo = TEMPO.normal) {
      aktualisiere();
      if (!wahl.stimme) return false;
      if (synth.speaking || synth.pending) synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = wahl.stimme; // ausdrücklich, damit der Browser nicht selbst eine Stimme wählt
      u.lang = wahl.stimme.lang;
      u.rate = tempo;
      synth.speak(u);
      return true;
    },
    stop() { synth.cancel(); },
  };
}
