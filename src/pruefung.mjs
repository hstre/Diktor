// Strukturprüfung für Lernziele, Hobbys und Vorlagen.
// Liefert Fehlertexte; ein leeres Array heißt: in Ordnung.

import {
  ROLLEN, GENERA, NOMEN_FORMEN, HANDLUNG_FORMEN, PRONOMEN_FORMEN,
  zerlege, platzhalterDerVorlage,
} from './vorlage.mjs';

const ID = /^[a-z0-9]+(?:[-.][a-z0-9]+)*$/;

export function pruefeLernziele(datei) {
  const fehler = [];
  if (datei.format !== 'diktor.lernziele/1') fehler.push('lernziele: unbekanntes Format');
  const gesehen = new Set();
  for (const l of datei.lernziele ?? []) {
    if (!ID.test(l.id ?? '')) fehler.push(`Lernziel mit ungültiger Kennung: ${l.id}`);
    if (gesehen.has(l.id)) fehler.push(`Lernziel doppelt: ${l.id}`);
    gesehen.add(l.id);
    for (const feld of ['fach', 'bereich', 'titel', 'hinweis']) if (!l[feld]) fehler.push(`Lernziel ${l.id}: „${feld}“ fehlt`);
    if (l.pruefmuster) {
      try { new RegExp(l.pruefmuster, 'giu'); } catch { fehler.push(`Lernziel ${l.id}: Prüfmuster ist kein gültiger regulärer Ausdruck`); }
    }
  }
  return fehler;
}

export function pruefeHobby(hobby, lernzieleById) {
  const f = [];
  const wo = `Hobby ${hobby.id}`;
  if (hobby.format !== 'diktor.hobby/1') f.push(`${wo}: unbekanntes Format`);
  if (!ID.test(hobby.id ?? '')) f.push(`${wo}: ungültige Kennung`);
  if (!hobby.name) f.push(`${wo}: „name“ fehlt`);
  const ids = new Set();
  for (const n of hobby.nomen ?? []) {
    const w = `${wo}, Nomen ${n.id}`;
    if (ids.has(n.id)) f.push(`${w}: Kennung doppelt`);
    ids.add(n.id);
    if (!n.wort) f.push(`${w}: „wort“ fehlt`);
    if (!GENERA.includes(n.genus)) f.push(`${w}: Genus muss m, f oder n sein`);
    for (const r of n.rollen ?? []) if (!ROLLEN.includes(r)) f.push(`${w}: unbekannte Rolle „${r}“`);
    for (const l of n.lernziele ?? []) if (!lernzieleById.has(l)) f.push(`${w}: unbekanntes Lernziel „${l}“`);
    if ((n.rollen ?? []).includes('herstellbar')) {
      const h = n.handlung;
      if (!h) f.push(`${w}: Rolle „herstellbar“ braucht eine „handlung“`);
      else {
        for (const feld of ['infinitiv', 'partizip', 'hilfsverb', 'ergebnis_ns']) if (!h[feld]) f.push(`${w}: handlung.${feld} fehlt`);
        if (h.hilfsverb && h.hilfsverb !== 'haben') f.push(`${w}: Bisher sind nur Handlungen mit „haben“ vorgesehen`);
        if (h.ergebnis_ns) f.push(...pruefePhrase(h.ergebnis_ns, `${w}, ergebnis_ns`, lernzieleById));
      }
    }
  }
  for (const [schluessel, text] of Object.entries(hobby.phrasen ?? {})) {
    f.push(...pruefePhrase(text, `${wo}, Phrase ${schluessel}`, lernzieleById));
  }
  return f;
}

function pruefePhrase(text, wo, lernzieleById) {
  const f = [];
  for (const t of zerlege(text)) {
    if (t.art === 'platzhalter') f.push(`${wo}: Platzhalter sind hier nicht erlaubt (${t.roh})`);
    if (t.art === 'stelle' && !lernzieleById.has(t.kuerzel)) f.push(`${wo}: unbekanntes Lernziel „${t.kuerzel}“`);
  }
  return f;
}

export function pruefeVorlage(vorlage, lernzieleById) {
  const f = [];
  const wo = `Vorlage ${vorlage.id}`;
  if (vorlage.format !== 'diktor.vorlage/1') f.push(`${wo}: unbekanntes Format`);
  if (!ID.test(vorlage.id ?? '')) f.push(`${wo}: ungültige Kennung`);
  if (!vorlage.titel) f.push(`${wo}: „titel“ fehlt`);
  if (!Array.isArray(vorlage.klassenstufen) || !vorlage.klassenstufen.length) f.push(`${wo}: „klassenstufen“ fehlt`);
  if (!vorlage.saetze?.length) f.push(`${wo}: keine Sätze`);

  const kuerzel = vorlage.lernziele ?? {};
  for (const [k, id] of Object.entries(kuerzel)) if (!lernzieleById.has(id)) f.push(`${wo}: Kürzel „${k}“ verweist auf unbekanntes Lernziel „${id}“`);

  const luecken = vorlage.luecken ?? {};
  const reserviert = new Set(['name', 'freund', 'pron', 'hobby']);
  for (const [name, l] of Object.entries(luecken)) {
    if (reserviert.has(name)) f.push(`${wo}: Lückenname „${name}“ ist reserviert`);
    if (l.typ !== 'nomen') f.push(`${wo}, Lücke ${name}: bisher ist nur der Typ „nomen“ vorgesehen`);
    if (l.genus && !GENERA.includes(l.genus)) f.push(`${wo}, Lücke ${name}: ungültiges Genus`);
    if (l.rolle && !ROLLEN.includes(l.rolle)) f.push(`${wo}, Lücke ${name}: unbekannte Rolle`);
    if (l.lernziel && !kuerzel[l.lernziel]) f.push(`${wo}, Lücke ${name}: unbekanntes Kürzel „${l.lernziel}“`);
  }

  let stellenAnzahl = Object.values(luecken).filter((l) => l.lernziel).length;
  for (const p of platzhalterDerVorlage(vorlage)) {
    if (p.art === 'stelle') {
      stellenAnzahl++;
      if (!kuerzel[p.kuerzel]) f.push(`${wo}: Übungsstelle „${p.text}“ hat unbekanntes Kürzel „${p.kuerzel}“`);
      continue;
    }
    const roh = p.roh;
    switch (p.ref) {
      case 'name': case 'freund':
        if (p.form || p.unterref) f.push(`${wo}: ${roh} nimmt keine Form an`);
        break;
      case 'pron':
        if (!PRONOMEN_FORMEN.includes(p.form)) f.push(`${wo}: ${roh} braucht eine Form (${PRONOMEN_FORMEN.join(', ')})`);
        break;
      case 'hobby':
        if (!p.form) f.push(`${wo}: ${roh} braucht den Namen einer Hobbyphrase`);
        break;
      default: {
        const l = luecken[p.ref];
        if (!l) { f.push(`${wo}: ${roh} verweist auf keine Lücke`); break; }
        if (p.unterref === 'handlung') {
          if (l.rolle !== 'herstellbar') f.push(`${wo}: ${roh} braucht eine Lücke mit Rolle „herstellbar“`);
          if (!HANDLUNG_FORMEN.includes(p.form)) f.push(`${wo}: ${roh} braucht eine Form (${HANDLUNG_FORMEN.join(', ')})`);
        } else if (p.unterref) {
          f.push(`${wo}: ${roh}: unbekannter Zusatz „${p.unterref}“`);
        } else if (!NOMEN_FORMEN.includes(p.form)) {
          f.push(`${wo}: ${roh} braucht eine Form (${NOMEN_FORMEN.join(', ')})`);
        }
      }
    }
  }
  if (stellenAnzahl === 0) f.push(`${wo}: keine Übungsstellen markiert`);
  return f;
}
