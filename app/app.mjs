import { waehleHobby, belegungen, rendere, findeHobby, ERSATZ_HOBBY } from '../src/vorlage.mjs';
import { markiereEingabe, markiereLoesung } from '../src/vergleich.mjs';
import { diagnostiziere, waehleHinweis } from '../src/diagnose.mjs';
import { erstelleVersuch } from '../src/beobachtung.mjs';
import { interpretiereVersuch } from '../src/interpretation.mjs';
import { leseLerndatei, fuehreZusammen, erzeugeExport } from '../src/lerndatei.mjs';
import { berechneLernstand, empfehle, auswertungFuerLerndatei } from '../src/lernstand.mjs';
import { ladeDaten } from './daten.mjs';
import { erstelleSprecher, meldungZu, TEMPO } from './sprache.mjs';
import * as einstellungen from './einstellungen.mjs';
import { oeffneLernspeicher } from './lernspeicher.mjs';
import { h, segmentKnoten } from './dom.mjs';
import { ANWENDUNG } from './version.mjs';

const wurzel = document.getElementById('app');
const sprecher = erstelleSprecher({ nurLokal: einstellungen.ladeEinstellungen().nurLokaleStimme });
let daten = null;
let diktat = null; // laufendes Diktat
const lern = { speicher: null, bestand: null, hinweise: [], dauerhaft: null };

const LEERES_PROFIL = { vorname: null, freunde: [], hobbys: [], pronomen: null, klasse: null };
const profil = () => ({ ...LEERES_PROFIL, ...(lern.bestand?.profil ?? {}) });

const zufall = (liste) => liste[Math.floor(Math.random() * liste.length)];

let ansichten = 0;
function zeige(...knoten) {
  sprecher.stop();
  wurzel.replaceChildren(...knoten);
  // Zähler für automatische Tests: Jede neue Ansicht erhöht ihn.
  wurzel.dataset.ansicht = String(++ansichten);
  window.scrollTo(0, 0);
}

const NAVIGATION = [
  ['Diktate', () => zeigeAuswahl()],
  ['Lernstand', () => zeigeLernstand()],
  ['Lerndatei', () => zeigeLerndatei()],
  ['Profil', () => zeigeProfil()],
];

function rahmen(bereich, ...inhalt) {
  return h('main', { class: 'karte' },
    h('header', { class: 'kopf' }, h('span', { class: 'marke' }, 'Diktattrainer'), h('span', {}, bereich)),
    ...inhalt);
}

/** Rahmen mit Navigation für die Übersichtsseiten (nicht während eines Diktats). */
function seite(bereich, aktiv, ...inhalt) {
  const nav = h('nav', { class: 'navigation' }, NAVIGATION.map(([name, ziel]) =>
    h('button', { class: name === aktiv ? 'aktiv' : '', 'aria-current': name === aktiv ? 'page' : null, onclick: ziel }, name)));
  const hinweise = lern.hinweise.map((t) => h('p', { class: 'kasten hinweis klein' }, t));
  return rahmen(bereich, nav, ...hinweise, ...inhalt);
}

// ---------- Start ----------

async function start() {
  wurzel.replaceChildren(h('p', { class: 'laden' }, 'Diktate werden geladen …'));
  try {
    daten = await ladeDaten(new URL('../data/', import.meta.url));
  } catch (e) {
    wurzel.replaceChildren(rahmen('Fehler', h('h1', {}, 'Das hat nicht geklappt'), h('p', {}, e.message)));
    return;
  }
  await sprecher.bereit();
  const geoeffnet = await oeffneLernspeicher();
  lern.speicher = geoeffnet.speicher;
  lern.hinweise = geoeffnet.hinweise;
  lern.dauerhaft = geoeffnet.dauerhaft;
  lern.bestand = await lern.speicher.ladeBestand();
  lern.letzterExport = await lern.speicher.meta('letzter_export');
  const p = profil();
  if (p.vorname || p.hobbys.length || lern.bestand.versuche.length) zeigeAuswahl(); else zeigeProfil();
}

// ---------- Profil ----------

function feld(beschriftung, name, wert, attrs = {}) {
  return h('label', { class: 'feld' },
    h('span', {}, beschriftung),
    h('input', { name, value: wert ?? '', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', ...attrs }));
}

function auswahlFeld(beschriftung, name, optionen, wert) {
  return h('label', { class: 'feld' },
    h('span', {}, beschriftung),
    h('select', { name }, optionen.map(([w, t]) => h('option', { value: w, selected: w === wert }, t))));
}

function zeigeProfil() {
  const p = profil();
  const form = h('form', { class: 'formular' },
    feld('Vorname', 'vorname', p.vorname, { autocapitalize: 'words' }),
    feld('Freunde', 'freunde', p.freunde.join(', '), { placeholder: 'z. B. Ben, Ana', autocapitalize: 'words' }),
    feld('Hobbys', 'hobbys', p.hobbys.join(', '), { placeholder: 'z. B. Fußball, Reiten' }),
    auswahlFeld('In der Geschichte heißt es über dich', 'pronomen',
      [['', 'nur mein Name'], ['sie', '„sie“'], ['er', '„er“']], p.pronomen ?? ''),
    auswahlFeld('Klasse', 'klasse',
      [['', 'keine Angabe'], ...[3, 4, 5, 6].map((k) => [String(k), `Klasse ${k}`])], p.klasse ? String(p.klasse) : ''),
    h('button', { class: 'primaer', type: 'submit' }, 'Weiter'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const liste = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    const neu = {
      vorname: String(f.get('vorname') ?? '').trim() || null,
      freunde: liste(f.get('freunde')),
      hobbys: liste(f.get('hobbys')),
      pronomen: f.get('pronomen') || null,
      klasse: Number(f.get('klasse')) || null,
    };
    await lern.speicher.setzeMeta('profil', neu);
    lern.bestand.profil = neu;
    zeigeAuswahl();
  });

  zeige(seite('Profil', 'Profil',
    h('h1', {}, 'Deine Diktate'),
    h('p', { class: 'unterzeile' }, 'Wovon sollen deine Geschichten handeln?'),
    form,
    h('button', { class: 'sekundaer', onclick: () => zeigeLerndatei() }, 'Lerndatei öffnen'),
    vorleseEinstellung(),
    h('p', { class: 'notiz' }, 'Alle Angaben sind freiwillig und bleiben auf diesem Gerät. Sie werden getrennt vom Lernverlauf gespeichert.')));
}

// ---------- Auswahl ----------

function themen(vorlage) {
  const titel = Object.values(vorlage.lernziele).map((id) => daten.lernzieleById.get(id)?.thema_titel ?? id);
  return [...new Set(titel)].join(', ');
}

function zeigeAuswahl() {
  const p = profil();
  let liste = daten.vorlagen;
  if (p.klasse) {
    const passend = liste.filter((v) => v.klassenstufen.includes(p.klasse));
    if (passend.length) liste = passend;
  }
  const erkannt = p.hobbys.map((x) => findeHobby(x, daten.hobbys)).filter(Boolean);
  const unbekannt = p.hobbys.filter((x) => !findeHobby(x, daten.hobbys));

  zeige(seite('Deutsch', 'Diktate',
    h('h1', {}, p.vorname ? `Hallo ${p.vorname}!` : 'Diktat wählen'),
    empfehlungsKarte(),
    h('p', { class: 'unterzeile' }, 'Welches Diktat möchtest du schreiben?'),
    h('div', { class: 'liste' }, liste.map((v) =>
      h('button', { class: 'auswahl', onclick: () => starteDiktat(v) },
        h('strong', {}, v.titel),
        h('span', {}, themen(v)),
        h('span', { class: 'klein' }, `Klasse ${Math.min(...v.klassenstufen)}–${Math.max(...v.klassenstufen)}`)))),
    erkannt.length || unbekannt.length ? h('p', { class: 'notiz' },
      erkannt.length ? `Deine Geschichten handeln von: ${[...new Set(erkannt.map((x) => x.name))].join(', ')}. ` : '',
      unbekannt.length ? `Zu „${unbekannt.join('“, „')}“ gibt es noch keine Geschichten.` : '') : null));
}

// ---------- Diktat ----------

function starteDiktat(vorlage) {
  const p = profil();
  const ersatz = daten.hobbys.find((x) => x.id === ERSATZ_HOBBY);
  const moeglich = p.hobbys
    .map((x) => findeHobby(x, daten.hobbys))
    .filter((x) => x && belegungen(vorlage, x).length);
  const wahl = waehleHobby(vorlage, moeglich.length ? zufall(moeglich) : null, ersatz);
  const fassung = rendere(vorlage, {
    profil: { vorname: p.vorname, pronomen: p.pronomen, freunde: p.freunde },
    hobby: wahl.hobby,
    belegung: zufall(wahl.belegungen),
  });
  diktat = { vorlage, fassung, index: 0, versuche: [], namen: [p.vorname, ...p.freunde].filter(Boolean) };
  zeigeSatz();
}

function neuerSatzzustand() {
  return { beginn: new Date().toISOString(), abschnitt: -1, zuletzt: null, versuche: 0, letzter: null, pruefungen: [], loesung: false, fertig: false };
}

/** Meldung, wenn nicht vorgelesen werden kann (keine erlaubte Stimme). */
function stimmenMeldung(zusatz = null) {
  const m = meldungZu(sprecher.zustand);
  return m ? h('div', { class: 'kasten hinweis stimmen-meldung', role: 'alert' }, h('strong', {}, m.titel), h('p', {}, m.text), zusatz) : null;
}

/**
 * Vorlesen durch eine Person (z. B. Lehrkraft): Der Satz wird nur auf Knopfdruck
 * in einem eigenen Blatt gezeigt, das das Eingabefeld verdeckt.
 */
function vorlesenDurchPerson(satz, z) {
  const blatt = h('div', { class: 'vorleseblatt versteckt', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Satz zum Vorlesen' });
  const schliessen = () => { blatt.classList.add('versteckt'); blatt.replaceChildren(); };
  const oeffnen = () => {
    z.vorlesen.satz_angezeigt++;
    blatt.replaceChildren(h('div', { class: 'vorleseblatt-inhalt' },
      h('p', { class: 'klein' }, 'Nur für die vorlesende Person. Bitte so halten, dass das Kind den Satz nicht sieht.'),
      h('p', { class: 'vorlesesatz' }, satz.text),
      h('h3', {}, 'In Abschnitten'),
      h('ol', { class: 'vorleseabschnitte' }, satz.abschnitte.map((a) => h('li', {}, a))),
      h('p', { class: 'klein' }, 'Langsam und deutlich lesen, Satzzeichen nicht mitsprechen. Bitte nicht besonders betonen, wie ein Wort geschrieben wird.'),
      h('button', { class: 'primaer', onclick: schliessen }, 'Satz verbergen')));
    blatt.classList.remove('versteckt');
  };
  return [
    h('h2', {}, 'Satz vorlesen lassen'),
    h('p', { class: 'klein' }, 'Eine erwachsene Person liest den Satz vor. Er wird nur ihr gezeigt, nicht dir.'),
    h('button', { class: 'knopf breit', onclick: oeffnen }, 'Satz für die vorlesende Person anzeigen'),
    blatt,
  ];
}

function stimmenText() {
  if (!sprecher.verfuegbar) return 'Vorlesen: nicht verfügbar.';
  const s = sprecher.stimme;
  if (!s) return 'Vorlesen: keine passende Stimme.';
  return `Vorlesestimme: ${s.name} (${s.lang}, ${s.localService ? 'auf dem Gerät' : 'aus dem Internet'}).`;
}

function tempo() {
  return einstellungen.ladeEinstellungen().langsam ? TEMPO.langsam : TEMPO.normal;
}

function zeigeSatz() {
  const satz = diktat.fassung.saetze[diktat.index];
  const z = (diktat.satz = neuerSatzzustand());
  const anzahl = diktat.fassung.saetze.length;

  const sprich = (text, zuletzt) => { z.zuletzt = zuletzt; sprecher.sprich(text, tempo()); };
  const ganzerSatz = () => sprich(satz.text, 'ganz');

  const stumm = !sprecher.stimme;
  const person = diktat.person || einstellungen.ladeEinstellungen().vorlesenDurchPerson;
  z.vorlesen = { art: person ? 'person' : 'stimme', ...(person ? { satz_angezeigt: 0 } : {}) };
  const abschnittKnopf = h('button', { class: 'knopf breit', disabled: stumm });
  const punkte = h('div', { class: 'punkte', 'aria-hidden': 'true' });
  const zeigeAbschnitt = () => {
    const letzter = z.abschnitt >= satz.abschnitte.length - 1;
    abschnittKnopf.textContent = letzter ? 'Zur Kontrolle: ganzer Satz' : `Nächster Abschnitt (${z.abschnitt + 2} von ${satz.abschnitte.length})`;
    punkte.replaceChildren(...satz.abschnitte.map((_, i) => h('span', { class: i <= z.abschnitt ? 'an' : '' })));
  };
  abschnittKnopf.addEventListener('click', () => {
    if (z.abschnitt >= satz.abschnitte.length - 1) {
      z.abschnitt = -1;
      ganzerSatz();
    } else {
      z.abschnitt++;
      sprich(satz.abschnitte[z.abschnitt], z.abschnitt);
    }
    zeigeAbschnitt();
  });
  zeigeAbschnitt();

  const nochmal = () => {
    if (z.zuletzt === null || z.zuletzt === 'ganz') ganzerSatz();
    else sprich(satz.abschnitte[z.zuletzt], z.zuletzt);
  };

  const langsam = h('input', { type: 'checkbox', checked: einstellungen.ladeEinstellungen().langsam });
  langsam.addEventListener('change', () => einstellungen.speichereEinstellungen({ ...einstellungen.ladeEinstellungen(), langsam: langsam.checked }));

  const eingabe = h('textarea', {
    id: 'eingabe', rows: 3,
    autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false',
    'aria-label': 'Dein Text',
  });
  const rueckmeldung = h('section', { class: 'rueckmeldung', 'aria-live': 'polite' });
  const aktionen = h('div', { class: 'aktionen' });

  const aktualisiere = () => zeigeRueckmeldung({ satz, z, eingabe, rueckmeldung, aktionen, pruefe, loesung, weiter });

  function pruefe() {
    const text = eingabe.value;
    if (!text.trim()) {
      rueckmeldung.replaceChildren(h('p', { class: 'meldung' }, 'Schreib zuerst den Satz.'));
      eingabe.focus();
      return;
    }
    const diagnose = diagnostiziere(satz, text);
    const hinweis = waehleHinweis(diagnose, daten.lernzieleById);
    z.versuche++;
    z.letzter = { ergebnis: diagnose.vergleich, text, diagnose, hinweis };
    z.pruefungen.push({ diagnose, hinweis });
    if (diagnose.korrekt) z.fertig = true;
    aktualisiere();
  }

  function loesung() {
    z.loesung = true;
    z.fertig = true;
    aktualisiere();
  }

  async function weiter() {
    await halteFest(z);
    diktat.index++;
    if (diktat.index >= anzahl) zeigeEnde();
    else { zeigeSatz(); }
  }

  const titel = h('h1', {}, diktat.fassung.titel);
  const anhoeren = person ? vorlesenDurchPerson(satz, z) : [
    stumm ? stimmenMeldung(h('button', { class: 'sekundaer', onclick: () => { diktat.person = true; zeigeSatz(); } }, 'Eine Person liest vor')) : null,
    h('h2', {}, 'Satz anhören'),
    h('div', { class: 'reihe' },
      h('button', { class: 'knopf', disabled: stumm, onclick: () => { ganzerSatz(); } }, 'Ganzer Satz'),
      h('button', { class: 'knopf', disabled: stumm, onclick: nochmal }, 'Noch einmal')),
    abschnittKnopf,
    punkte,
    h('label', { class: 'schalter' }, langsam, ' Langsamer vorlesen'),
  ];
  zeige(rahmen('Deutsch',
    titel,
    h('span', { class: 'abzeichen' }, `Satz ${diktat.index + 1} von ${anzahl}`),
    ...anhoeren,
    h('h2', {}, h('label', { for: 'eingabe' }, 'Dein Text')),
    eingabe,
    rueckmeldung,
    aktionen,
    h('p', { class: 'notiz' }, 'Die Vorlage bleibt beim Schreiben verborgen.')));

  aktualisiere();
  // Direkt nach dem Tippen auf „Diktat“ bzw. „Nächster Satz“: ganzen Satz einmal vorlesen.
  if (!person) ganzerSatz();
}

function zeigeRueckmeldung({ satz, z, eingabe, rueckmeldung, aktionen, pruefe, loesung, weiter }) {
  const letzter = z.letzter;
  const kasten = [];
  const knoepfe = [];

  if (!letzter && !z.loesung) {
    knoepfe.push(h('button', { class: 'primaer', onclick: pruefe }, 'Eingabe prüfen'));
  } else if (z.fertig && !z.loesung) {
    kasten.push(h('div', { class: 'kasten gut' },
      h('strong', {}, z.versuche === 1 ? 'Richtig auf Anhieb!' : 'Gut verbessert!'),
      letzter.ergebnis.variante ? h('p', {}, 'Deine Schreibweise ist auch richtig.') : null));
    knoepfe.push(weiterKnopf(weiter));
  } else if (z.loesung) {
    kasten.push(h('div', { class: 'kasten loesung' },
      h('strong', {}, 'Lösung'),
      h('p', { class: 'satz' }, segmentKnoten(markiereLoesung(satz, letzter?.ergebnis))),
      letzter ? h('p', { class: 'klein' }, 'Dein Satz: ', segmentKnoten(markiereEingabe(letzter.text, letzter.ergebnis))) : null));
    knoepfe.push(weiterKnopf(weiter));
  } else {
    const hinweis = letzter.hinweis;
    kasten.push(
      h('h3', {}, 'Schau noch einmal hin'),
      h('div', { class: 'kasten hinweis' }, h('strong', {}, 'Hinweis'), h('p', {}, hinweis.text)),
      h('p', { class: 'klein' }, 'Geprüft:'),
      h('p', { class: 'satz geprueft' }, segmentKnoten(markiereEingabe(letzter.text, letzter.ergebnis))));
    knoepfe.push(
      h('button', { class: 'primaer', onclick: pruefe }, 'Erneut prüfen'),
      h('button', { class: 'sekundaer', onclick: loesung }, 'Lösung anzeigen'),
      h('p', { class: 'notiz' }, 'Der erste Versuch zählt für den Lernstand.'));
  }

  eingabe.readOnly = z.fertig;
  rueckmeldung.replaceChildren(...kasten);
  aktionen.replaceChildren(...knoepfe);
}

function weiterKnopf(weiter) {
  const letzter = diktat.index >= diktat.fassung.saetze.length - 1;
  return h('button', { class: 'primaer', onclick: weiter }, letzter ? 'Diktat abschließen' : 'Nächster Satz');
}

// Speichert die Beobachtung zu diesem Satz in der Lerndatei.
async function halteFest(z) {
  const versuch = erstelleVersuch({
    id: neueKennung(),
    fassung: diktat.fassung,
    satzIndex: diktat.index,
    pruefungen: z.pruefungen,
    loesungGezeigt: z.loesung,
    beginn: z.beginn,
    ende: new Date().toISOString(),
    anwendung: ANWENDUNG,
    namen: diktat.namen,
    vorlesen: z.vorlesen,
  });
  diktat.versuche.push(versuch);
  try {
    await lern.speicher.fuegeVersuchHinzu(versuch);
    lern.bestand.versuche.push(versuch);
  } catch {
    lern.hinweise = ['Ein Ergebnis konnte nicht gespeichert werden. Exportiere die Lerndatei zur Sicherheit.'];
  }
}

function neueKennung() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// ---------- Abschluss ----------

export const VERLAUF_TEXT = {
  selbststaendig: 'selbstständig richtig',
  verbessert_nach_markierung: 'nach Markierung selbst verbessert',
  verbessert_nach_hinweis: 'mit Hinweis verbessert',
  verbessert_ohne_hilfe: 'selbst verbessert',
  loesung: 'mit Lösung',
  offen: 'nicht abgeschlossen',
  unklar: 'nicht eindeutig',
};

function zeigeEnde() {
  const nachLernziel = new Map();
  for (const e of diktat.versuche.flatMap(interpretiereVersuch)) {
    if (!nachLernziel.has(e.lernziel)) nachLernziel.set(e.lernziel, []);
    nachLernziel.get(e.lernziel).push(e);
  }
  const zeilen = [...nachLernziel].map(([id, liste]) => {
    const anzahl = (art) => liste.filter((e) => e.verlauf === art).length;
    const allesSelbst = anzahl('selbststaendig') === liste.length;
    return h('div', { class: `kasten ${allesSelbst ? 'gut' : 'hinweis'}` },
      // Ob ein Lernziel „sicher“ ist, zeigt erst der Lernstand über mehrere Übungen.
      h('span', { class: 'klein' }, allesSelbst ? 'Heute selbstständig richtig' : 'Noch einmal üben'),
      h('strong', {}, daten.lernzieleById.get(id)?.titel ?? id),
      h('p', { class: 'klein' }, Object.keys(VERLAUF_TEXT)
        .filter((art) => anzahl(art))
        .map((art) => `${anzahl(art)} × ${VERLAUF_TEXT[art]}`).join(' · ')));
  });

  zeige(seite('Deutsch', null,
    h('h1', {}, 'Geschafft!'),
    h('p', { class: 'unterzeile' }, `Du hast „${diktat.fassung.titel}“ fertig geschrieben.`),
    ...zeilen,
    empfehlungsKarte(),
    h('button', { class: 'sekundaer', onclick: zeigeAuswahl }, 'Andere Diktate')));
}

function vorleseEinstellung() {
  const text = h('p', { class: 'klein', id: 'stimme' }, stimmenText());
  const lokal = h('input', { type: 'checkbox', name: 'nur-lokal', checked: sprecher.nurLokal ?? true });
  lokal.addEventListener('change', () => {
    einstellungen.speichereEinstellungen({ ...einstellungen.ladeEinstellungen(), nurLokaleStimme: lokal.checked });
    sprecher.setzeNurLokal(lokal.checked);
    text.textContent = stimmenText();
    meldung.replaceChildren(...[stimmenMeldung()].filter(Boolean));
  });
  const meldung = h('div', {}, stimmenMeldung());
  const personBox = h('input', { type: 'checkbox', name: 'person', checked: einstellungen.ladeEinstellungen().vorlesenDurchPerson });
  personBox.addEventListener('change', () =>
    einstellungen.speichereEinstellungen({ ...einstellungen.ladeEinstellungen(), vorlesenDurchPerson: personBox.checked }));
  return h('section', { class: 'einstellung' },
    h('h2', {}, 'Vorlesen'),
    h('label', { class: 'schalter' }, personBox, ' Eine Person liest vor (z. B. Lehrkraft), nicht das Gerät'),
    h('label', { class: 'schalter' }, lokal, ' Nur Stimmen verwenden, die auf dem Gerät gespeichert sind (empfohlen)'),
    h('p', { class: 'klein' }, 'Ausgeschaltet kann der Browser auch Stimmen aus dem Internet benutzen. Dann wird der vorgelesene Text an einen fremden Dienst geschickt.'),
    text,
    meldung);
}

// ---------- Lernstand ----------

const aktuellerLernstand = () => berechneLernstand(lern.bestand.versuche, [...daten.lernzieleById.values()]);

function vorschlaege(anzahl = 1) {
  return empfehle(aktuellerLernstand(), daten.vorlagen, daten.lernzieleById, { klasse: profil().klasse, versuche: lern.bestand.versuche, anzahl });
}

function datumText(tag) {
  const [j, m, d] = tag.split('-').map(Number);
  return new Date(j, m - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Karte „Als Nächstes“ mit Grund und Startknopf. */
function empfehlungsKarte() {
  const [v] = vorschlaege(1);
  const vorlage = v && daten.vorlagen.find((x) => x.id === v.vorlage);
  if (!vorlage) return null;
  return h('div', { class: 'kasten empfehlung' },
    h('span', { class: 'klein' }, v.faellig ? 'Als Nächstes' : `Als Nächstes (ab ${datumText(v.faellig_am)})`),
    h('strong', {}, `${vorlage.titel} (${themen(vorlage)})`),
    h('p', {}, v.grund),
    h('button', { class: 'primaer', onclick: () => starteDiktat(vorlage) }, 'Dieses Diktat schreiben'));
}

const STATUS_GRUPPEN = [
  ['gelingt', 'Das klappt schon', 'Mehrmals allein richtig, an verschiedenen Tagen und in verschiedenen Texten.'],
  ['ueben', 'Das übst du gerade', 'Zuletzt war zweimal Hilfe nötig.'],
  ['im_aufbau', 'Das übst du gerade', null],
  ['zu_wenig_beobachtungen', 'Dazu gibt es noch zu wenige Übungen', 'Für eine Aussage braucht es mindestens zwei Übungen an zwei verschiedenen Tagen.'],
  ['keine_beobachtung', 'Noch nicht geübt', null],
];

function zaehlerText(z) {
  const teile = [
    [z.selbststaendig, 'allein richtig'],
    [z.markierung, 'nach Markierung verbessert'],
    [z.hinweis, 'mit Hinweis verbessert'],
    [z.loesung, 'Lösung angesehen'],
    [z.offen, 'nicht beendet'],
    [z.unklar, 'nicht eindeutig'],
  ].filter(([n]) => n);
  return teile.map(([n, t]) => `${n} × ${t}`).join(' · ');
}

function zeigeLernstand() {
  const stand = aktuellerLernstand();
  const gruppen = new Map();
  // Ungeübtes nur zeigen, wenn es dafür ein Diktat in der passenden Klassenstufe gibt.
  const klasse = profil().klasse;
  const angeboten = new Set(daten.vorlagen
    .filter((v) => !klasse || v.klassenstufen.includes(klasse))
    .flatMap((v) => Object.values(v.lernziele)));
  for (const [id, z] of Object.entries(stand.lernziele)) {
    if (z.status === 'keine_beobachtung' && !angeboten.has(id)) continue;
    const [, titel] = STATUS_GRUPPEN.find(([s]) => s === z.status);
    if (!gruppen.has(titel)) gruppen.set(titel, []);
    gruppen.get(titel).push([id, z]);
  }
  const abschnitte = [...new Set(STATUS_GRUPPEN.map(([, t]) => t))].filter((t) => gruppen.has(t)).map((titel) => {
    const vorhanden = new Set(gruppen.get(titel).map(([, z]) => z.status));
    const erklaerung = STATUS_GRUPPEN.find(([s, , e]) => e && vorhanden.has(s))?.[2];
    return h('section', { class: 'lernstand-gruppe' },
      h('h2', {}, titel),
      erklaerung ? h('p', { class: 'klein' }, erklaerung) : null,
      gruppen.get(titel).map(([id, z]) => h('div', { class: `kasten ${z.status === 'gelingt' ? 'gut' : z.status === 'ueben' ? 'hinweis' : 'neutral'}` },
        h('strong', {}, daten.lernzieleById.get(id)?.titel ?? id),
        z.gelegenheiten ? h('p', { class: 'klein' }, zaehlerText(z.zaehler)) : null,
        z.status === 'gelingt' ? h('p', { class: 'klein' }, z.ausrutscher
          ? 'Zuletzt war ein Fehler dabei. Bald noch einmal üben.'
          : z.faellig ? 'Jetzt wiederholen.' : `Wiederholen ab ${datumText(z.faellig_am)}.`) : null)));
  });

  zeige(seite('Lernstand', 'Lernstand',
    h('h1', {}, 'Dein Lernstand'),
    empfehlungsKarte(),
    ...abschnitte,
    h('p', { class: 'notiz' }, 'Gezählt wird der erste Versuch je Satz und Tag. Wer einen Satz gleich noch einmal schreibt, übt – das zählt nicht als neuer Beleg.')));
}

// ---------- Lerndatei ----------

const FACHNAME = { deutsch: 'Deutsch', mathematik: 'Mathematik', englisch: 'Englisch' };

function ladeHerunter(dateiname, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = h('a', { href: url, download: dateiname });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function berichtText(bericht) {
  const zeilen = [`${bericht.neu} neue Versuche übernommen, ${bericht.vorhanden} waren schon vorhanden.`];
  if (bericht.konflikte) zeilen.push(`${bericht.konflikte} Einträge haben dieselbe Kennung, aber einen anderen Inhalt. Die vorhandenen bleiben unverändert, die abweichenden werden getrennt aufbewahrt.`);
  if (bericht.lerner === 'uebernommen') zeilen.push('Die Lerndatei ist jetzt mit diesem Gerät verbunden.');
  if (bericht.profil === 'uebernommen') zeilen.push('Das Profil wurde übernommen.');
  if (bericht.profil === 'abweichend_beibehalten') zeilen.push('Das Profil in der Datei weicht ab. Dein Profil auf diesem Gerät bleibt unverändert.');
  for (const a of bericht.auswertungen) zeilen.push(`Auswertung ${FACHNAME[a.fach] ?? a.fach}: ${a.aenderung === 'aktualisiert' ? 'aktualisiert (neuere Fassung)' : a.aenderung === 'uebernommen' ? 'übernommen' : 'beibehalten (vorhandene ist neuer)'}.`);
  for (const z of bericht.zusatz) zeilen.push(`Zusatzdaten „${z.feld}“: ${z.aenderung === 'uebernommen' ? 'übernommen' : 'vorhandene beibehalten'}.`);
  return zeilen;
}

function zeigeLerndatei(meldung = null) {
  const b = lern.bestand;
  const nachFach = new Map();
  for (const v of b.versuche) nachFach.set(v.fach, (nachFach.get(v.fach) ?? 0) + 1);
  const letzterExport = lern.letzterExport;

  const inhalt = nachFach.size
    ? [...nachFach].map(([fach, n]) => h('li', {}, `${FACHNAME[fach] ?? fach}: ${n} ${n === 1 ? 'Versuch' : 'Versuche'}`,
        fach === 'deutsch' ? null : h('span', { class: 'klein' }, ' – aus einer anderen Anwendung. Diktor zeigt sie nicht an, bewahrt sie aber auf.')))
    : [h('li', {}, 'Noch keine Versuche.')];

  let speicherText;
  if (lern.speicher.art !== 'indexeddb') speicherText = 'Achtung: Dieser Browser speichert nicht dauerhaft. Exportiere die Lerndatei, bevor du die App schließt.';
  else if (lern.dauerhaft) speicherText = 'Gespeichert auf diesem Gerät. Der Browser hat zugesagt, die Daten nicht von sich aus zu löschen.';
  else speicherText = 'Gespeichert auf diesem Gerät. Der Browser kann die Daten löschen, wenn wenig Speicher frei ist oder die App lange nicht benutzt wird. Exportiere die Lerndatei deshalb regelmäßig.';

  const mitProfil = h('input', { type: 'checkbox', checked: true });
  const datei = h('input', { type: 'file', accept: '.json,application/json', class: 'versteckt', id: 'lerndatei-datei' });
  datei.addEventListener('change', async () => {
    const f = datei.files?.[0];
    if (!f) return;
    const gelesen = leseLerndatei(await f.text());
    if (gelesen.fehler) return zeigeLerndatei({ art: 'fehler', titel: 'Die Datei wurde nicht übernommen', zeilen: gelesen.fehler.slice(0, 5) });
    const r = fuehreZusammen(lern.bestand, gelesen.daten);
    if (r.fehler) return zeigeLerndatei({ art: 'fehler', titel: 'Die Datei wurde nicht übernommen', zeilen: r.fehler });
    await lern.speicher.schreibeBestand(r.bestand);
    lern.bestand = await lern.speicher.ladeBestand();
    zeigeLerndatei({ art: 'gut', titel: 'Lerndatei zusammengeführt', zeilen: berichtText(r.bericht) });
  });

  const exportiere = async () => {
    const jetzt = new Date().toISOString();
    const inhalt = erzeugeExport(lern.bestand, { mitProfil: mitProfil.checked, jetzt, anwendung: ANWENDUNG, auswertungen: { deutsch: auswertungFuerLerndatei(berechneLernstand(lern.bestand.versuche, [...daten.lernzieleById.values()], { jetzt })) } });
    ladeHerunter(`lerndatei-${jetzt.slice(0, 10)}.json`, JSON.stringify(inhalt, null, 2));
    await lern.speicher.setzeMeta('letzter_export', jetzt);
    lern.letzterExport = jetzt;
    zeigeLerndatei({ art: 'gut', titel: 'Lerndatei exportiert', zeilen: ['Bewahre die Datei gut auf. Auf einem anderen Gerät kannst du sie hier wieder öffnen.'] });
  };

  zeige(seite('Lerndatei', 'Lerndatei',
    h('h1', {}, 'Deine Lerndatei'),
    h('p', { class: 'unterzeile' }, 'Hier steht, was du geübt hast. Die Datei bleibt auf diesem Gerät, bis du sie selbst exportierst.'),
    meldung ? h('div', { class: `kasten ${meldung.art === 'fehler' ? 'hinweis' : 'gut'}` },
      h('strong', {}, meldung.titel), meldung.zeilen.map((z) => h('p', {}, z))) : null,
    h('ul', { class: 'inhalt' }, inhalt),
    b.konflikte.length ? h('p', { class: 'klein' }, `${b.konflikte.length} abweichende Einträge aus früheren Zusammenführungen sind getrennt aufbewahrt.`) : null,
    h('p', { class: 'klein' }, speicherText),
    letzterExport ? h('p', { class: 'klein' }, `Zuletzt exportiert am ${new Date(letzterExport).toLocaleDateString('de-DE')}.`) : null,
    h('h2', {}, 'Exportieren'),
    h('label', { class: 'schalter' }, mitProfil, ' Name, Freunde und Hobbys mitnehmen'),
    h('button', { class: 'primaer', onclick: exportiere }, 'Lerndatei exportieren'),
    h('h2', {}, 'Öffnen und zusammenführen'),
    h('p', { class: 'klein' }, 'Versuche aus der Datei werden ergänzt. Was schon da ist, wird nicht verdoppelt und nicht überschrieben.'),
    datei,
    h('label', { for: 'lerndatei-datei', class: 'knopf breit dateiknopf', role: 'button', tabindex: '0' }, 'Lerndatei öffnen')));
}

start();
