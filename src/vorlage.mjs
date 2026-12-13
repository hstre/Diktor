// Setzt Diktatvorlagen mit Profil- und Hobbyangaben zusammen.
// Ohne Abhängigkeiten, damit dasselbe Modul im Browser und in Node läuft.

export const ROLLEN = ['herstellbar', 'wuenschbar', 'zubehoer'];
export const GENERA = ['m', 'f', 'n'];
export const NOMEN_FORMEN = ['sg', 'pl', 'nom_best', 'akk_best', 'dat_best'];
export const HANDLUNG_FORMEN = ['infinitiv', 'partizip', 'ergebnis_ns'];
export const PRONOMEN_FORMEN = ['nom', 'akk', 'dat'];
export const ERSATZ_HOBBY = 'allgemein';

export const STANDARDPROFIL = Object.freeze({ vorname: 'Mira', pronomen: 'sie', freunde: ['Ben'] });
const STANDARDFREUND = 'Ben';

const ARTIKEL = {
  nom: { m: 'der', f: 'die', n: 'das' },
  akk: { m: 'den', f: 'die', n: 'das' },
  dat: { m: 'dem', f: 'der', n: 'dem' },
};

const PRONOMEN = {
  sie: { nom: 'sie', akk: 'sie', dat: 'ihr' },
  er: { nom: 'er', akk: 'ihn', dat: 'ihm' },
};

// [[wort|kuerzel]]  oder  {^ref.unterref:form}
const TOKEN = /\[\[([^\]|]+)\|([^\]]+)\]\]|\{(\^?)([a-z_]+)(?:\.([a-z_]+))?(?::([a-z_]+))?\}/g;
const ABSCHNITT_TRENNER = '//';

/** Zerlegt einen Vorlagentext in Literale, Übungsstellen und Platzhalter. */
export function zerlege(text) {
  const teile = [];
  let pos = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > pos) teile.push({ art: 'text', text: text.slice(pos, m.index) });
    if (m[1] !== undefined) {
      teile.push({ art: 'stelle', text: m[1], kuerzel: m[2] });
    } else {
      teile.push({ art: 'platzhalter', gross: m[3] === '^', ref: m[4], unterref: m[5] ?? null, form: m[6] ?? null, roh: m[0] });
    }
    pos = m.index + m[0].length;
  }
  if (pos < text.length) teile.push({ art: 'text', text: text.slice(pos) });
  return teile;
}

/** Alle Platzhalter einer Vorlage (über alle Sätze und Varianten). */
export function platzhalterDerVorlage(vorlage) {
  const ergebnis = [];
  for (const satz of vorlage.saetze) {
    for (const t of [satz.text, ...(satz.varianten ?? [])]) {
      for (const teil of zerlege(t)) if (teil.art !== 'text') ergebnis.push(teil);
    }
  }
  return ergebnis;
}

function lernzielMenge(vorlage) {
  return new Set(Object.values(vorlage.lernziele ?? {}));
}

function mindestKlassenstufe(vorlage) {
  return Math.min(...vorlage.klassenstufen);
}

/** Nomen eines Hobbys, die eine Lücke der Vorlage füllen können. */
export function passendeNomen(vorlage, hobby, lueckenName) {
  const luecke = vorlage.luecken[lueckenName];
  const lernziel = luecke.lernziel ? vorlage.lernziele[luecke.lernziel] : null;
  const stufe = mindestKlassenstufe(vorlage);
  return (hobby.nomen ?? []).filter((n) =>
    (!luecke.genus || n.genus === luecke.genus) &&
    (!luecke.rolle || (n.rollen ?? []).includes(luecke.rolle)) &&
    (!lernziel || (n.lernziele ?? []).includes(lernziel)) &&
    (luecke.rolle !== 'herstellbar' || n.handlung) &&
    (n.klassenstufe_ab ?? 1) <= stufe
  );
}

/**
 * Alle möglichen Belegungen der Lücken mit Wörtern dieses Hobbys.
 * Leeres Array: Das Hobby kann die Vorlage nicht füllen.
 */
export function belegungen(vorlage, hobby) {
  const benoetigtePhrasen = platzhalterDerVorlage(vorlage)
    .filter((p) => p.art === 'platzhalter' && p.ref === 'hobby')
    .map((p) => p.form);
  if (benoetigtePhrasen.some((f) => !(hobby.phrasen ?? {})[f])) return [];

  let ergebnis = [{}];
  for (const name of Object.keys(vorlage.luecken ?? {})) {
    const kandidaten = passendeNomen(vorlage, hobby, name);
    ergebnis = ergebnis.flatMap((b) => kandidaten.map((n) => ({ ...b, [name]: n })));
  }
  return ergebnis;
}

/**
 * Wählt das Hobby für eine Vorlage. Kann das gewünschte Hobby die Vorlage
 * nicht vollständig füllen, wird die ganze Vorlage mit dem Ersatzhobby
 * gefüllt, damit die Geschichte in sich stimmig bleibt.
 */
export function waehleHobby(vorlage, hobby, ersatz) {
  if (hobby) {
    const b = belegungen(vorlage, hobby);
    if (b.length) return { hobby, belegungen: b, ersatz: false };
  }
  const b = belegungen(vorlage, ersatz);
  if (!b.length) throw new Error(`Vorlage ${vorlage.id}: Auch das Ersatzhobby „${ersatz.id}“ kann sie nicht füllen.`);
  return { hobby: ersatz, belegungen: b, ersatz: true };
}

function vervollstaendigeProfil(profil) {
  if (!profil?.vorname) return { ...STANDARDPROFIL };
  return {
    vorname: profil.vorname,
    pronomen: profil.pronomen ?? null, // ohne Angabe wird der Name wiederholt
    freunde: profil.freunde?.length ? profil.freunde : [STANDARDFREUND],
  };
}

// Wandelt Markup in Hobbyphrasen ([[wort|volle.lernziel.id]]) in Segmente um.
// Markiert wird nur, was die Vorlage tatsächlich übt. „quelle“ ergibt die
// stabile Kennung der Übungsstelle, z. B. p.fussball.aktivitaet_inf.1
function phrasenSegmente(text, geuebt, quelle) {
  let n = 0;
  return zerlege(text).map((t) => {
    if (t.art === 'stelle') {
      n++;
      return geuebt.has(t.kuerzel) ? { text: t.text, lernziel: t.kuerzel, teil: `${quelle}.${n}` } : { text: t.text, lernziel: null };
    }
    if (t.art === 'text') return { text: t.text, lernziel: null };
    throw new Error(`Platzhalter sind in Hobbyphrasen nicht erlaubt: ${t.roh}`);
  });
}

function nomenSegmente(nomen, form, geuebt, lueckenName) {
  const lernziel = (nomen.lernziele ?? []).find((l) => geuebt.has(l)) ?? null;
  const wort = (text) => (lernziel ? { text, lernziel, teil: `l.${lueckenName}` } : { text, lernziel: null });
  switch (form) {
    case 'sg': return [wort(nomen.wort)];
    case 'pl':
      if (!nomen.plural) throw new Error(`Nomen ${nomen.id} hat keinen Plural.`);
      return [wort(nomen.plural)];
    case 'nom_best': return [{ text: `${ARTIKEL.nom[nomen.genus]} `, lernziel: null }, wort(nomen.wort)];
    case 'akk_best': return [{ text: `${ARTIKEL.akk[nomen.genus]} `, lernziel: null }, wort(nomen.akk ?? nomen.wort)];
    case 'dat_best': return [{ text: `${ARTIKEL.dat[nomen.genus]} `, lernziel: null }, wort(nomen.dat ?? nomen.wort)];
    default: throw new Error(`Unbekannte Nomenform: ${form}`);
  }
}

function platzhalterSegmente(p, kontext) {
  const { profil, hobby, belegung, geuebt } = kontext;
  const einfach = (text) => [{ text, lernziel: null }];
  // Namen und Pronomen sind persönliche Angaben. Sie werden markiert, damit
  // sie nicht in den fachübergreifenden Lernverlauf gelangen.
  const persoenlich = (text) => [{ text, lernziel: null, persoenlich: true }];
  switch (p.ref) {
    case 'name': return persoenlich(profil.vorname);
    case 'freund': return persoenlich(profil.freunde[0]);
    case 'pron': {
      const formen = PRONOMEN[profil.pronomen];
      return persoenlich(formen ? formen[p.form] : profil.vorname);
    }
    case 'hobby': return phrasenSegmente(hobby.phrasen[p.form], geuebt, `p.${hobby.id}.${p.form}`);
    default: {
      const nomen = belegung[p.ref];
      if (!nomen) throw new Error(`Unbekannter Platzhalter: ${p.roh}`);
      if (p.unterref === 'handlung') {
        const h = nomen.handlung;
        if (p.form === 'ergebnis_ns') return phrasenSegmente(h.ergebnis_ns, geuebt, `p.${hobby.id}.${nomen.id}.ergebnis_ns`);
        return einfach(h[p.form]);
      }
      return nomenSegmente(nomen, p.form, geuebt, p.ref);
    }
  }
}

function grossAnfang(segmente) {
  if (!segmente.length) return segmente;
  const [erstes, ...rest] = segmente;
  return [{ ...erstes, text: erstes.text.charAt(0).toUpperCase() + erstes.text.slice(1) }, ...rest];
}

// zaehler nummeriert die Übungsstellen aus dem Vorlagentext (v1, v2, …) über
// alle Abschnitte eines Satzes hinweg.
function segmenteFuerText(text, vorlage, kontext, zaehler = { n: 0 }) {
  const segmente = [];
  for (const t of zerlege(text)) {
    if (t.art === 'text') segmente.push({ text: t.text, lernziel: null });
    else if (t.art === 'stelle') {
      const lernziel = vorlage.lernziele[t.kuerzel];
      if (!lernziel) throw new Error(`Vorlage ${vorlage.id}: unbekanntes Kürzel „${t.kuerzel}“.`);
      zaehler.n++;
      segmente.push({ text: t.text, lernziel, teil: `v${zaehler.n}` });
    } else {
      const s = platzhalterSegmente(t, kontext);
      segmente.push(...(t.gross ? grossAnfang(s) : s));
    }
  }
  return segmente;
}

function fuegeZusammen(segmente) {
  let text = '';
  const stellen = [];
  const persoenlich = [];
  for (const s of segmente) {
    const start = text.length, ende = start + s.text.length;
    if (s.lernziel) stellen.push({ start, ende, wort: s.text, lernziel: s.lernziel, teil: s.teil });
    if (s.persoenlich && s.text) persoenlich.push({ start, ende });
    text += s.text;
  }
  return { text, stellen, persoenlich };
}

/** Stabile Kennung einer Aufgabe (eines Satzes einer Vorlage). */
export function aufgabenId(vorlage, satzIndex) {
  return `diktor.${vorlage.id}.s${satzIndex + 1}`;
}

/**
 * Erzeugt die verbindliche Fassung eines Diktats.
 * Ergebnis je Satz: text, abschnitte (zum Vorlesen), stellen (Übungsstellen
 * mit Zeichenposition, Lernziel und stabiler Kennung „teil“), persoenlich
 * (Bereiche mit Namen) und zulässige varianten.
 */
export function rendere(vorlage, { profil, hobby, belegung = {} }) {
  const kontext = { profil: vervollstaendigeProfil(profil), hobby, belegung, geuebt: lernzielMenge(vorlage) };

  const saetze = vorlage.saetze.map((satz, index) => {
    const abschnittsTexte = satz.text.split(ABSCHNITT_TRENNER).map((a) => a.trim()).filter(Boolean);
    const segmente = [];
    const zaehler = { n: 0 };
    abschnittsTexte.forEach((a, i) => {
      if (i > 0) segmente.push({ text: ' ', lernziel: null });
      segmente.push(...segmenteFuerText(a, vorlage, kontext, zaehler));
    });
    const { text, stellen, persoenlich } = fuegeZusammen(segmente);
    const abschnitte = abschnittsTexte.map((a) => fuegeZusammen(segmenteFuerText(a, vorlage, kontext)).text);
    const varianten = (satz.varianten ?? []).map((v) =>
      fuegeZusammen(segmenteFuerText(v.split(ABSCHNITT_TRENNER).map((a) => a.trim()).join(' '), vorlage, kontext)).text
    );
    return { aufgabe: aufgabenId(vorlage, index), text, abschnitte, stellen, persoenlich, varianten };
  });

  return {
    vorlage: vorlage.id,
    vorlage_version: vorlage.version ?? 1,
    titel: vorlage.titel,
    hobby: hobby.id,
    woerter: Object.fromEntries(Object.entries(belegung).map(([k, n]) => [k, n.id])),
    saetze,
  };
}

/**
 * Findet Wörter, die zum Lernziel passen könnten, aber nicht als Übungsstelle
 * markiert sind (z. B. ein „dass“ ohne Markierung). Das sind Hinweise für die
 * Durchsicht, keine Fehler: Nicht jeder Treffer ist ein echter Fall der Regel.
 */
export function unmarkierteTreffer(satz, lernzielIds, lernzieleById) {
  const treffer = [];
  for (const id of lernzielIds) {
    const muster = lernzieleById.get(id)?.pruefmuster;
    if (!muster) continue;
    for (const m of satz.text.matchAll(new RegExp(muster, 'giu'))) {
      const start = m.index, ende = m.index + m[0].length;
      const abgedeckt = satz.stellen.some((s) => s.start < ende && start < s.ende);
      if (!abgedeckt && !treffer.some((t) => t.start === start)) treffer.push({ start, wort: m[0], lernziel: id });
    }
  }
  return treffer;
}

function normalisiere(s) {
  return s.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z]/g, '');
}

/** Ordnet eine freie Hobbyangabe aus dem Profil einem Hobby zu, sonst null. */
export function findeHobby(eingabe, hobbys) {
  const e = normalisiere(eingabe ?? '');
  if (!e) return null;
  const namen = (h) => [h.id, h.name, ...(h.synonyme ?? [])].map(normalisiere);
  const kandidaten = hobbys.filter((h) => h.id !== ERSATZ_HOBBY);
  return (
    kandidaten.find((h) => namen(h).includes(e)) ??
    // Teiltreffer nur für längere Begriffe, damit z. B. „Tor“ nicht überall passt.
    kandidaten.find((h) => namen(h).some((n) => n.length >= 5 && (e.includes(n) || n.includes(e) && e.length >= 5))) ??
    null
  );
}
