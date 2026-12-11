// Vorlesen mit der Web Speech API des Geräts.
// Auf dem iPad muss das erste Vorlesen durch ein Tippen ausgelöst werden;
// sprich() wird deshalb immer direkt aus einem Klick heraus aufgerufen.

export const TEMPO = { normal: 0.9, langsam: 0.7 };

export function erstelleSprecher() {
  const synth = globalThis.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
    return { verfuegbar: false, stimme: null, sprich() {}, stop() {} };
  }

  let stimme = null;
  const waehleStimme = () => {
    const deutsch = synth.getVoices().filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith('de'));
    stimme =
      deutsch.find((v) => /de-de/i.test(v.lang) && v.localService && /premium|enhanced|erweitert/i.test(v.name)) ??
      deutsch.find((v) => /de-de/i.test(v.lang) && v.localService) ??
      deutsch.find((v) => /de-de/i.test(v.lang)) ??
      deutsch[0] ?? null;
  };
  waehleStimme();
  synth.addEventListener?.('voiceschanged', waehleStimme);

  return {
    verfuegbar: true,
    get stimme() { return stimme; },
    sprich(text, tempo = TEMPO.normal) {
      if (synth.speaking || synth.pending) synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      if (stimme) u.voice = stimme;
      u.rate = tempo;
      synth.speak(u);
    },
    stop() { synth.cancel(); },
  };
}
