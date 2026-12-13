// Die persönliche Lerndatei: Format, Prüfung, Zusammenführen, Export und
// Übernahme alter Daten. Reine Funktionen ohne Browser-Abhängigkeit.
// Formatbeschreibung: docs/lerndatei.md, Schema: schema/lerndatei.schema.json

export const LERNDATEI_FORMAT = 'lerndatei';
export const LERNDATEI_VERSION = 1;

const BEKANNTE_FELDER = new Set([
  'format', 'version', 'exportiert_am', 'exportiert_von', 'lerner', 'profil', 'versuche', 'auswertungen', 'konflikte',
]);

const istObjekt = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const istText = (x) => typeof x === 'string' && x.length > 0;

/** JSON mit sortierten Schlüsseln, für den Vergleich von Einträgen. */
export function kanonisch(wert) {
  if (Array.isArray(wert)) return `[${wert.map(kanonisch).join(',')}]`;
  if (istObjekt(wert)) return `{${Object.keys(wert).sort().map((k) => `${JSON.stringify(k)}:${kanonisch(wert[k])}`).join(',')}}`;
  return JSON.stringify(wert);
}

export function leererBestand(lernerId) {
  return { lerner: { id: lernerId }, profil: null, versuche: [], konflikte: [], auswertungen: {}, zusatz: {} };
}

export function profilIstLeer(p) {
  return !p || (!p.vorname && !(p.freunde ?? []).length && !(p.hobbys ?? []).length);
}

/**
 * Ist auf dem Gerät noch nichts zu diesem Kind gespeichert? Nur dann darf eine
 * Lerndatei mit fremder Lerner-ID übernommen werden. Strenger als profilIstLeer:
 * Auch Pronomen oder Klasse zählen als Angaben.
 */
export function geraetIstLeer(bestand) {
  const p = bestand.profil;
  const profilLeer = !p || Object.values(p).every((w) => w == null || w === '' || (Array.isArray(w) && !w.length));
  return profilLeer
    && !(bestand.versuche ?? []).length
    && !(bestand.konflikte ?? []).length
    && !Object.keys(bestand.auswertungen ?? {}).length
    && !Object.keys(bestand.zusatz ?? {}).length;
}

function pruefeVersuch(v, wo) {
  const f = [];
  if (!istObjekt(v)) return [`${wo}: kein Objekt`];
  if (!istText(v.id)) f.push(`${wo}: Kennung „id“ fehlt`);
  if (!istText(v.fach)) f.push(`${wo}: „fach“ fehlt`);
  if (!istObjekt(v.aufgabe) || !istText(v.aufgabe.id)) f.push(`${wo}: „aufgabe.id“ fehlt`);
  if (!Array.isArray(v.teile)) f.push(`${wo}: „teile“ fehlt`);
  else v.teile.forEach((t, i) => {
    const w = `${wo}, Teil ${i + 1}`;
    if (!istObjekt(t)) { f.push(`${w}: kein Objekt`); return; }
    if (!istText(t.id)) f.push(`${w}: Kennung „id“ fehlt`);
    if (!istText(t.lernziel)) f.push(`${w}: „lernziel“ fehlt`);
    if (!Array.isArray(t.antworten)) f.push(`${w}: „antworten“ fehlt`);
    if (!Array.isArray(t.hilfen)) f.push(`${w}: „hilfen“ fehlt`);
  });
  for (const feld of ['beginn', 'ende']) {
    if (v[feld] != null && Number.isNaN(Date.parse(v[feld]))) f.push(`${wo}: „${feld}“ ist kein Zeitpunkt`);
  }
  return f;
}

/** Prüft eine eingelesene Lerndatei. Ergebnis: Liste von Fehlern (leer = in Ordnung). */
export function pruefeLerndatei(daten) {
  if (!istObjekt(daten)) return ['Die Datei enthält keine Lerndatei.'];
  if (daten.format !== LERNDATEI_FORMAT) return ['Die Datei ist keine Lerndatei (Feld „format“ fehlt oder stimmt nicht).'];
  if (!Number.isInteger(daten.version) || daten.version < 1) return ['Die Versionsangabe der Lerndatei ist ungültig.'];
  if (daten.version > LERNDATEI_VERSION) {
    return [`Die Lerndatei hat Version ${daten.version}. Diese App kennt nur Version ${LERNDATEI_VERSION}. Bitte die App aktualisieren.`];
  }
  const f = [];
  if (!istObjekt(daten.lerner) || !istText(daten.lerner.id)) f.push('Die Kennung des Lernprofils („lerner.id“) fehlt.');
  if (daten.profil != null && !istObjekt(daten.profil)) f.push('„profil“ ist ungültig.');
  if (daten.auswertungen != null && !istObjekt(daten.auswertungen)) f.push('„auswertungen“ ist ungültig.');
  if (daten.konflikte != null && !Array.isArray(daten.konflikte)) f.push('„konflikte“ ist ungültig.');
  if (!Array.isArray(daten.versuche)) f.push('„versuche“ fehlt.');
  else {
    const gesehen = new Map();
    daten.versuche.forEach((v, i) => {
      f.push(...pruefeVersuch(v, `Versuch ${i + 1}`));
      if (istObjekt(v) && istText(v.id)) {
        const vorher = gesehen.get(v.id);
        if (vorher !== undefined && vorher !== kanonisch(v)) f.push(`Versuch ${i + 1}: Kennung ${v.id} kommt mit unterschiedlichem Inhalt doppelt vor.`);
        gesehen.set(v.id, kanonisch(v));
      }
    });
  }
  return f;
}

/** Liest den Text einer Datei. Ergebnis: { daten } oder { fehler: [...] }. */
export function leseLerndatei(text) {
  let daten;
  try {
    daten = JSON.parse(text);
  } catch {
    return { fehler: ['Die Datei ist beschädigt oder keine JSON-Datei.'] };
  }
  const fehler = pruefeLerndatei(daten);
  return fehler.length ? { fehler } : { daten };
}

/**
 * Führt eine eingelesene Lerndatei mit dem Bestand zusammen. Ändert nichts am
 * übergebenen Bestand, sondern liefert einen neuen.
 *
 * Regeln:
 * - Versuche werden über ihre Kennung abgeglichen. Gleiche Kennung und gleicher
 *   Inhalt: nichts passiert (kein Doppel). Gleiche Kennung, anderer Inhalt:
 *   Der vorhandene Eintrag bleibt, der abweichende wird als Konflikt aufbewahrt.
 * - Gehört die Datei zu einem anderen Lernprofil, wird sie nur auf einem
 *   wirklich leeren Gerät übernommen (kein Profil, keine Versuche, keine
 *   Konflikte, Auswertungen oder Zusatzdaten). Sonst wird nichts übernommen.
 * - Das Profil wird nur übernommen, wenn hier noch keines angelegt ist.
 * - Auswertungen anderer Fächer und unbekannte Felder werden aufbewahrt.
 *
 * Ergebnis: { bestand, bericht } oder { fehler: [...] }
 */
export function fuehreZusammen(bestand, eingang, { jetzt = new Date().toISOString() } = {}) {
  const bericht = { neu: 0, vorhanden: 0, konflikte: 0, lerner: 'gleich', profil: 'keins', auswertungen: [], zusatz: [] };
  const neu = {
    lerner: bestand.lerner,
    profil: bestand.profil,
    versuche: [...bestand.versuche],
    konflikte: [...(bestand.konflikte ?? [])],
    auswertungen: { ...(bestand.auswertungen ?? {}) },
    zusatz: { ...(bestand.zusatz ?? {}) },
  };

  if (eingang.lerner?.id !== bestand.lerner?.id) {
    // Eine fremde Lerner-ID nur auf einem wirklich leeren Gerät: Sonst landen
    // fremde Übungen unter dem Namen des Kindes, das hier schon angelegt ist.
    if (!geraetIstLeer(bestand)) {
      return { fehler: [
        'Diese Lerndatei gehört zu einem anderen Lernprofil. Damit nichts vermischt wird, wurde sie nicht übernommen.',
        'Auf diesem Gerät ist schon ein Kind angelegt. Eine fremde Lerndatei lässt sich nur auf einem Gerät öffnen, auf dem noch nichts gespeichert ist.',
      ] };
    }
    neu.lerner = eingang.lerner;
    bericht.lerner = 'uebernommen';
  }

  const index = new Map(neu.versuche.map((v) => [v.id, kanonisch(v)]));
  const konfliktSchluessel = new Set(neu.konflikte.map((k) => kanonisch(k.abgelehnt)));
  for (const v of eingang.versuche ?? []) {
    const vorhanden = index.get(v.id);
    if (vorhanden === undefined) {
      neu.versuche.push(v);
      index.set(v.id, kanonisch(v));
      bericht.neu++;
    } else if (vorhanden === kanonisch(v)) {
      bericht.vorhanden++;
    } else {
      bericht.konflikte++;
      if (!konfliktSchluessel.has(kanonisch(v))) {
        neu.konflikte.push({ versuch: v.id, festgestellt_am: jetzt, grund: 'gleiche Kennung, anderer Inhalt', abgelehnt: v });
        konfliktSchluessel.add(kanonisch(v));
      }
    }
  }
  for (const k of eingang.konflikte ?? []) {
    if (k?.abgelehnt && !konfliktSchluessel.has(kanonisch(k.abgelehnt))) {
      neu.konflikte.push(k);
      konfliktSchluessel.add(kanonisch(k.abgelehnt));
    }
  }

  if (eingang.profil && !profilIstLeer(eingang.profil)) {
    if (profilIstLeer(neu.profil)) { neu.profil = eingang.profil; bericht.profil = 'uebernommen'; }
    else bericht.profil = kanonisch(neu.profil) === kanonisch(eingang.profil) ? 'gleich' : 'abweichend_beibehalten';
  }

  for (const [fach, a] of Object.entries(eingang.auswertungen ?? {})) {
    const alt = neu.auswertungen[fach];
    if (!alt) { neu.auswertungen[fach] = a; bericht.auswertungen.push({ fach, aenderung: 'uebernommen' }); }
    else if (kanonisch(alt) !== kanonisch(a)) {
      // Auswertungen sind abgeleitet. Die neuere gewinnt; das wird berichtet.
      const neuer = String(a?.berechnet_am ?? '') > String(alt?.berechnet_am ?? '');
      if (neuer) neu.auswertungen[fach] = a;
      bericht.auswertungen.push({ fach, aenderung: neuer ? 'aktualisiert' : 'beibehalten' });
    }
  }

  for (const [schluessel, wert] of Object.entries(eingang)) {
    if (BEKANNTE_FELDER.has(schluessel)) continue;
    if (!(schluessel in neu.zusatz)) { neu.zusatz[schluessel] = wert; bericht.zusatz.push({ feld: schluessel, aenderung: 'uebernommen' }); }
    else if (kanonisch(neu.zusatz[schluessel]) !== kanonisch(wert)) bericht.zusatz.push({ feld: schluessel, aenderung: 'abweichend_beibehalten' });
  }

  return { bestand: neu, bericht };
}

/**
 * Erzeugt die Exportdatei. Unbekannte Felder, fremde Fächer und Auswertungen
 * anderer Anwendungen bleiben vollständig erhalten.
 * auswertungen: eigene, frisch berechnete Auswertungen (überschreiben den Bestand für ihr Fach).
 */
export function erzeugeExport(bestand, { mitProfil = true, jetzt = new Date().toISOString(), anwendung, auswertungen = {} } = {}) {
  const versuche = [...bestand.versuche].sort((a, b) =>
    String(a.beginn ?? a.ende ?? '').localeCompare(String(b.beginn ?? b.ende ?? '')) || a.id.localeCompare(b.id));
  const datei = {
    format: LERNDATEI_FORMAT,
    version: LERNDATEI_VERSION,
    exportiert_am: jetzt,
    exportiert_von: anwendung,
    lerner: bestand.lerner,
  };
  if (mitProfil && !profilIstLeer(bestand.profil)) datei.profil = bestand.profil;
  datei.versuche = versuche;
  const alle = { ...(bestand.auswertungen ?? {}), ...auswertungen };
  if (Object.keys(alle).length) datei.auswertungen = alle;
  if (bestand.konflikte?.length) datei.konflikte = bestand.konflikte;
  for (const [k, v] of Object.entries(bestand.zusatz ?? {})) if (!BEKANNTE_FELDER.has(k)) datei[k] = v;
  return datei;
}

/**
 * Übernimmt die Daten der ersten Version (localStorage, Diktor 0.1) ohne Verlust.
 * Altes Format je Übungsstelle: { id, lernziel, vorlage, satz (ab 0), wort, datum, ergebnis }
 * Was damals nicht gespeichert wurde, steht in „unbekannt“.
 * Die Kennungen sind aus den alten Kennungen abgeleitet: Eine wiederholte
 * Übernahme erzeugt dieselben Versuche und damit keine Doppel.
 */
export function migriereAltdaten(alteVersuche = []) {
  const gruppen = new Map();
  for (const e of alteVersuche) {
    if (!istObjekt(e) || !istText(e.id)) continue;
    const schluessel = `${e.vorlage}|${e.satz}|${e.datum}`;
    if (!gruppen.has(schluessel)) gruppen.set(schluessel, []);
    gruppen.get(schluessel).push(e);
  }
  return [...gruppen.values()].map((eintraege) => {
    const e0 = eintraege[0];
    const satz = Number.isInteger(e0.satz) ? e0.satz + 1 : null;
    const lernziele = [...new Set(eintraege.map((e) => e.lernziel).filter(Boolean))];
    const bereich = lernziele[0] ? lernziele[0].split('.').slice(0, 2).join('.') : null;
    return {
      id: `migriert-${e0.id}`,
      fach: 'deutsch',
      bereich,
      aufgabe: { id: e0.vorlage && satz ? `diktor.${e0.vorlage}.s${satz}` : 'unbekannt', version: null },
      anwendung: { id: 'diktor', version: '0.1' },
      beginn: null,
      ende: e0.datum ?? null,
      abschluss: eintraege.some((e) => e.ergebnis === 'loesung_gezeigt') ? 'loesung_gezeigt' : 'richtig',
      pruefungen: null,
      lernziele,
      teile: eintraege.map((e) => {
        const teil = { id: e.id, lernziel: e.lernziel, soll: e.wort ?? null, antworten: [], hilfen: [], unbekannt: [] };
        if (e.ergebnis === 'auf_anhieb') {
          // Damals hieß „auf Anhieb“: beim ersten Prüfen exakt richtig.
          teil.antworten = [{ pruefung: 1, wert: e.wort }];
          teil.unbekannt = ['weitere_antworten', 'hilfen'];
        } else if (e.ergebnis === 'loesung_gezeigt') {
          teil.hilfen = [{ nach_pruefung: null, art: 'loesung' }];
          teil.unbekannt = ['antworten', 'weitere_hilfen'];
        } else {
          teil.unbekannt = ['antworten', 'hilfen'];
        }
        return teil;
      }),
      unbekannt: ['beginn', 'pruefungen', 'aufgabe.version', 'teile.position', 'details.diktor.hobby', 'details.diktor.abweichungen', 'details.diktor.hinweise'],
      herkunft: { art: 'migration', quelle: 'localStorage diktor.versuche', format: 'diktor 0.1' },
      details: {
        diktor: {
          vorlage: e0.vorlage ?? null,
          satz,
          alte_ergebnisse: Object.fromEntries(eintraege.map((e) => [e.id, e.ergebnis])),
        },
      },
    };
  });
}
