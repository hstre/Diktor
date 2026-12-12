import { waehleHobby, belegungen, rendere, findeHobby, ERSATZ_HOBBY } from '../src/vorlage.mjs';
import { markiereEingabe, markiereLoesung } from '../src/vergleich.mjs';
import { diagnostiziere, waehleHinweis } from '../src/diagnose.mjs';
import { ladeDaten } from './daten.mjs';
import { erstelleSprecher, TEMPO } from './sprache.mjs';
import * as speicher from './speicher.mjs';
import { h, segmentKnoten } from './dom.mjs';

const wurzel = document.getElementById('app');
const sprecher = erstelleSprecher();
let daten = null;
let diktat = null; // laufendes Diktat

const zufall = (liste) => liste[Math.floor(Math.random() * liste.length)];

function zeige(...knoten) {
  sprecher.stop();
  wurzel.replaceChildren(...knoten);
  window.scrollTo(0, 0);
}

function rahmen(bereich, ...inhalt) {
  return h('main', { class: 'karte' },
    h('header', { class: 'kopf' }, h('span', { class: 'marke' }, 'Diktattrainer'), h('span', {}, bereich)),
    ...inhalt);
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
  const p = speicher.ladeProfil();
  if (p.vorname || p.hobbys.length) zeigeAuswahl(); else zeigeProfil();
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
  const p = speicher.ladeProfil();
  const form = h('form', { class: 'formular' },
    feld('Vorname', 'vorname', p.vorname, { autocapitalize: 'words' }),
    feld('Freunde', 'freunde', p.freunde.join(', '), { placeholder: 'z. B. Ben, Ana', autocapitalize: 'words' }),
    feld('Hobbys', 'hobbys', p.hobbys.join(', '), { placeholder: 'z. B. Fußball, Reiten' }),
    auswahlFeld('In der Geschichte heißt es über dich', 'pronomen',
      [['', 'nur mein Name'], ['sie', '„sie“'], ['er', '„er“']], p.pronomen ?? ''),
    auswahlFeld('Klasse', 'klasse',
      [['', 'keine Angabe'], ...[3, 4, 5, 6].map((k) => [String(k), `Klasse ${k}`])], p.klasse ? String(p.klasse) : ''),
    h('button', { class: 'primaer', type: 'submit' }, 'Weiter'));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const liste = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    speicher.speichereProfil({
      vorname: String(f.get('vorname') ?? '').trim() || null,
      freunde: liste(f.get('freunde')),
      hobbys: liste(f.get('hobbys')),
      pronomen: f.get('pronomen') || null,
      klasse: Number(f.get('klasse')) || null,
    });
    zeigeAuswahl();
  });

  zeige(rahmen('Profil',
    h('h1', {}, 'Deine Diktate'),
    h('p', { class: 'unterzeile' }, 'Wovon sollen deine Geschichten handeln?'),
    form,
    h('p', { class: 'notiz' }, 'Alle Angaben sind freiwillig und bleiben auf diesem Gerät.')));
}

// ---------- Auswahl ----------

function themen(vorlage) {
  const titel = Object.values(vorlage.lernziele).map((id) => daten.lernzieleById.get(id)?.thema_titel ?? id);
  return [...new Set(titel)].join(', ');
}

function zeigeAuswahl() {
  const p = speicher.ladeProfil();
  let liste = daten.vorlagen;
  if (p.klasse) {
    const passend = liste.filter((v) => v.klassenstufen.includes(p.klasse));
    if (passend.length) liste = passend;
  }
  const erkannt = p.hobbys.map((x) => findeHobby(x, daten.hobbys)).filter(Boolean);
  const unbekannt = p.hobbys.filter((x) => !findeHobby(x, daten.hobbys));

  zeige(rahmen('Deutsch',
    h('h1', {}, p.vorname ? `Hallo ${p.vorname}!` : 'Diktat wählen'),
    h('p', { class: 'unterzeile' }, 'Welches Diktat möchtest du schreiben?'),
    h('div', { class: 'liste' }, liste.map((v) =>
      h('button', { class: 'auswahl', onclick: () => starteDiktat(v) },
        h('strong', {}, v.titel),
        h('span', {}, themen(v)),
        h('span', { class: 'klein' }, `Klasse ${Math.min(...v.klassenstufen)}–${Math.max(...v.klassenstufen)}`)))),
    erkannt.length || unbekannt.length ? h('p', { class: 'notiz' },
      erkannt.length ? `Deine Geschichten handeln von: ${[...new Set(erkannt.map((x) => x.name))].join(', ')}. ` : '',
      unbekannt.length ? `Zu „${unbekannt.join('“, „')}“ gibt es noch keine Geschichten.` : '') : null,
    h('button', { class: 'sekundaer', onclick: zeigeProfil }, 'Profil ändern')));
}

// ---------- Diktat ----------

function starteDiktat(vorlage) {
  const p = speicher.ladeProfil();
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
  diktat = { vorlage, fassung, index: 0, ergebnisse: [] };
  zeigeSatz();
}

function neuerSatzzustand() {
  return { abschnitt: -1, zuletzt: null, versuche: 0, erster: null, letzter: null, behoben: [], pruefungen: [], loesung: false, fertig: false };
}

function tempo() {
  return speicher.ladeEinstellungen().langsam ? TEMPO.langsam : TEMPO.normal;
}

function zeigeSatz() {
  const satz = diktat.fassung.saetze[diktat.index];
  const z = (diktat.satz = neuerSatzzustand());
  const anzahl = diktat.fassung.saetze.length;

  const sprich = (text, zuletzt) => { z.zuletzt = zuletzt; sprecher.sprich(text, tempo()); };
  const ganzerSatz = () => sprich(satz.text, 'ganz');

  const abschnittKnopf = h('button', { class: 'knopf breit' });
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

  const langsam = h('input', { type: 'checkbox', checked: speicher.ladeEinstellungen().langsam });
  langsam.addEventListener('change', () => speicher.speichereEinstellungen({ ...speicher.ladeEinstellungen(), langsam: langsam.checked }));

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
    const ergebnis = diagnose.vergleich;
    z.versuche++;
    z.erster ??= ergebnis;
    z.letzter = { ergebnis, text, diagnose, hinweis };
    z.pruefungen.push({ diagnose, hinweis });
    ergebnis.stellen.forEach((s, i) => { if (s.korrekt) z.behoben[i] = true; });
    if (ergebnis.korrekt) z.fertig = true;
    aktualisiere();
  }

  function loesung() {
    z.loesung = true;
    z.fertig = true;
    aktualisiere();
  }

  function weiter() {
    halteFest(satz, z);
    diktat.index++;
    if (diktat.index >= anzahl) zeigeEnde();
    else { zeigeSatz(); }
  }

  const titel = h('h1', {}, diktat.fassung.titel);
  zeige(rahmen('Deutsch',
    titel,
    h('span', { class: 'abzeichen' }, `Satz ${diktat.index + 1} von ${anzahl}`),
    sprecher.verfuegbar ? null : h('p', { class: 'meldung' }, 'Dieses Gerät kann leider nicht vorlesen.'),
    h('h2', {}, 'Satz anhören'),
    h('div', { class: 'reihe' },
      h('button', { class: 'knopf', onclick: () => { ganzerSatz(); } }, 'Ganzer Satz'),
      h('button', { class: 'knopf', onclick: nochmal }, 'Noch einmal')),
    abschnittKnopf,
    punkte,
    h('label', { class: 'schalter' }, langsam, ' Langsamer vorlesen'),
    h('h2', {}, h('label', { for: 'eingabe' }, 'Dein Text')),
    eingabe,
    rueckmeldung,
    aktionen,
    h('p', { class: 'notiz' }, 'Die Vorlage bleibt beim Schreiben verborgen.')));

  aktualisiere();
  // Direkt nach dem Tippen auf „Diktat“ bzw. „Nächster Satz“: ganzen Satz einmal vorlesen.
  ganzerSatz();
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

// Hält pro Übungsstelle fest, wie sie gelungen ist (Konzept S. 3 und 5).
function halteFest(satz, z) {
  const datum = new Date().toISOString();
  const versuche = satz.stellen.map((stelle, i) => {
    let ergebnis;
    if (z.erster?.stellen[i].korrekt) ergebnis = 'auf_anhieb';
    else if (z.behoben[i]) ergebnis = 'nach_hinweis';
    else ergebnis = 'loesung_gezeigt';
    return {
      id: speicher.neueKennung(),
      lernziel: stelle.lernziel,
      vorlage: diktat.vorlage.id,
      satz: diktat.index,
      wort: stelle.wort,
      datum,
      ergebnis,
    };
  });
  diktat.ergebnisse.push(...versuche);
  speicher.fuegeVersucheHinzu(versuche);
}

// ---------- Abschluss ----------

const ERGEBNIS_TEXT = {
  auf_anhieb: 'auf Anhieb richtig',
  nach_hinweis: 'nach Hinweis richtig',
  loesung_gezeigt: 'mit Lösung',
};

function zeigeEnde() {
  const nachLernziel = new Map();
  for (const e of diktat.ergebnisse) {
    const liste = nachLernziel.get(e.lernziel) ?? [];
    liste.push(e);
    nachLernziel.set(e.lernziel, liste);
  }
  const zeilen = [...nachLernziel].map(([id, liste]) => {
    const anzahl = (art) => liste.filter((e) => e.ergebnis === art).length;
    const sicher = anzahl('auf_anhieb') === liste.length;
    return h('div', { class: `kasten ${sicher ? 'gut' : 'hinweis'}` },
      // Ob ein Lernziel „sicher“ ist, zeigt erst der Lernstand über mehrere Diktate.
      h('span', { class: 'klein' }, sicher ? 'Heute auf Anhieb richtig' : 'Noch einmal üben'),
      h('strong', {}, daten.lernzieleById.get(id)?.titel ?? id),
      h('p', { class: 'klein' }, Object.keys(ERGEBNIS_TEXT)
        .filter((art) => anzahl(art))
        .map((art) => `${anzahl(art)} × ${ERGEBNIS_TEXT[art]}`).join(' · ')));
  });

  zeige(rahmen('Deutsch',
    h('h1', {}, 'Geschafft!'),
    h('p', { class: 'unterzeile' }, `Du hast „${diktat.fassung.titel}“ fertig geschrieben.`),
    ...zeilen,
    h('button', { class: 'primaer', onclick: zeigeAuswahl }, 'Noch ein Diktat'),
    h('button', { class: 'sekundaer', onclick: zeigeProfil }, 'Profil ändern')));
}

start();
