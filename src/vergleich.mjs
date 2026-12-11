// Wortweiser Vergleich zwischen der verbindlichen Fassung eines Satzes und
// der Eingabe des Kindes. Ohne Abhängigkeiten, läuft in Node und im Browser.

// Wörter (auch mit Bindestrich oder Apostroph) und einzelne Satzzeichen.
const TOKEN = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu;
const WORT = /^[\p{L}\p{N}]/u;

// Gleichwertige Zeichen, die auf dem iPad je nach Tastatur unterschiedlich kommen.
function normalisiereToken(t) {
  return t.normalize('NFC').replace(/[„“”«»"]/g, '"').replace(/[‚‘’`´]/g, "'").replace(/[–—]/g, '-');
}

export function zerlegeInToken(text) {
  return [...text.matchAll(TOKEN)].map((m) => ({ text: m[0], start: m.index, ende: m.index + m[0].length }));
}

function levenshtein(a, b) {
  const zeile = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = zeile[0];
    zeile[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const oben = zeile[j];
      zeile[j] = Math.min(zeile[j] + 1, zeile[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = oben;
    }
  }
  return zeile[b.length];
}

const KOSTEN_LUECKE = 1;

// Ähnliche Wörter sollen als „falsch geschrieben“ gepaart werden, nicht als
// „fehlt“ plus „zu viel“. Wort und Satzzeichen werden nie gepaart.
function ersetzungsKosten(a, b) {
  const na = normalisiereToken(a), nb = normalisiereToken(b);
  if (na === nb) return 0;
  const wa = WORT.test(a), wb = WORT.test(b);
  if (wa !== wb) return 2.5;
  if (!wa) return 1;
  if (na.toLowerCase() === nb.toLowerCase()) return 0.4;
  const anteil = levenshtein(na.toLowerCase(), nb.toLowerCase()) / Math.max(na.length, nb.length);
  return anteil <= 0.5 ? 1 : 1.8;
}

function richte(ref, ein) {
  const n = ref.length, m = ein.length;
  const d = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = 1; i <= n; i++) d[i][0] = i * KOSTEN_LUECKE;
  for (let j = 1; j <= m; j++) d[0][j] = j * KOSTEN_LUECKE;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(
        d[i - 1][j - 1] + ersetzungsKosten(ref[i - 1].text, ein[j - 1].text),
        d[i - 1][j] + KOSTEN_LUECKE,
        d[i][j - 1] + KOSTEN_LUECKE,
      );
    }
  }
  const schritte = [];
  let i = n, j = m;
  const fast = (a, b) => Math.abs(a - b) < 1e-9;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && fast(d[i][j], d[i - 1][j - 1] + ersetzungsKosten(ref[i - 1].text, ein[j - 1].text))) {
      const r = ref[i - 1], e = ein[j - 1];
      const gleich = normalisiereToken(r.text) === normalisiereToken(e.text);
      const nurGrossKlein = !gleich && normalisiereToken(r.text).toLowerCase() === normalisiereToken(e.text).toLowerCase();
      schritte.push({ typ: gleich ? 'gleich' : 'falsch', ref: r, ein: e, nurGrossKlein });
      i--; j--;
    } else if (i > 0 && fast(d[i][j], d[i - 1][j] + KOSTEN_LUECKE)) {
      schritte.push({ typ: 'fehlt', ref: ref[i - 1] });
      i--;
    } else {
      schritte.push({ typ: 'zuviel', ein: ein[j - 1] });
      j--;
    }
  }
  return schritte.reverse();
}

function gleicheTokenfolge(a, b) {
  const ta = zerlegeInToken(a), tb = zerlegeInToken(b);
  return ta.length === tb.length && ta.every((t, i) => normalisiereToken(t.text) === normalisiereToken(tb[i].text));
}

/**
 * Vergleicht die Eingabe mit dem Satz (Ergebnis von rendere()).
 * Leerzeichen und Anführungszeichenformen spielen keine Rolle,
 * Groß- und Kleinschreibung und Satzzeichen schon.
 */
export function vergleiche(satz, eingabe) {
  const schritte = richte(zerlegeInToken(satz.text), zerlegeInToken(eingabe));
  let korrekt = schritte.every((s) => s.typ === 'gleich');
  let variante = false;
  if (!korrekt && (satz.varianten ?? []).some((v) => gleicheTokenfolge(v, eingabe))) {
    korrekt = true;
    variante = true;
  }

  const stellen = satz.stellen.map((stelle) => {
    const betroffen = schritte.filter((s) => s.ref && s.ref.start < stelle.ende && stelle.start < s.ref.ende);
    const ok = korrekt || betroffen.every((s) => s.typ === 'gleich');
    const geschrieben = betroffen.filter((s) => s.ein).map((s) => s.ein.text).join(' ');
    return { ...stelle, korrekt: ok, geschrieben };
  });

  return { korrekt, variante, schritte, stellen };
}

/** Wählt den ersten Hinweis für das Kind. Verrät die Lösung nicht. */
export function waehleHinweis(ergebnis, lernzieleById) {
  if (ergebnis.korrekt) return null;
  const stelle = ergebnis.stellen.find((s) => !s.korrekt);
  if (stelle) {
    const lernziel = lernzieleById.get(stelle.lernziel);
    const blick = stelle.geschrieben ? `Schau dir „${stelle.geschrieben}“ noch einmal an.` : 'An der markierten Stelle fehlt etwas.';
    return { text: `${blick} ${lernziel?.hinweis ?? ''}`.trim(), lernziel: stelle.lernziel };
  }
  const fehler = ergebnis.schritte.filter((s) => s.typ !== 'gleich');
  const istZeichen = (s) => !WORT.test((s.ref ?? s.ein).text);
  let text;
  if (fehler.every((s) => s.typ === 'falsch' && s.nurGrossKlein)) text = 'Achte auf die Groß- und Kleinschreibung.';
  else if (fehler.every(istZeichen)) text = 'Schau dir die Satzzeichen noch einmal an.';
  else if (fehler.every((s) => s.typ === 'fehlt')) text = 'Da fehlt noch etwas. Hör dir den Satz noch einmal an.';
  else if (fehler.every((s) => s.typ === 'zuviel')) text = 'Da steht etwas zu viel.';
  else text = 'Schau dir die markierten Wörter noch einmal an.';
  return { text, lernziel: null };
}

/**
 * Zerlegt einen Text an den Grenzen der angegebenen Bereiche.
 * Bereiche der Länge 0 werden als leere Marker-Segmente ausgegeben.
 * Ergebnis: [{ text, klassen: [...] }]
 */
export function segmentiere(text, bereiche) {
  const grenzen = new Set([0, text.length]);
  for (const b of bereiche) { grenzen.add(b.start); grenzen.add(b.ende); }
  const punkte = [...grenzen].sort((a, b) => a - b);
  const segmente = [];
  for (let k = 0; k < punkte.length; k++) {
    const p = punkte[k];
    for (const b of bereiche) if (b.start === p && b.ende === p) segmente.push({ text: '', klassen: [b.klasse] });
    if (k === punkte.length - 1) break;
    const q = punkte[k + 1];
    const klassen = bereiche.filter((b) => b.start <= p && q <= b.ende && b.start < b.ende).map((b) => b.klasse);
    segmente.push({ text: text.slice(p, q), klassen });
  }
  return segmente.filter((s) => s.text || s.klassen.length);
}

/** Markierungen für die Eingabe des Kindes: falsch, zuviel und fehlt (Einfügepunkt). */
export function markiereEingabe(eingabe, ergebnis) {
  const bereiche = [];
  let zuletzt = 0;
  for (const s of ergebnis.schritte) {
    if (s.ein) zuletzt = s.ein.ende;
    if (s.typ === 'falsch') bereiche.push({ start: s.ein.start, ende: s.ein.ende, klasse: 'falsch' });
    if (s.typ === 'zuviel') bereiche.push({ start: s.ein.start, ende: s.ein.ende, klasse: 'zuviel' });
    if (s.typ === 'fehlt') bereiche.push({ start: zuletzt, ende: zuletzt, klasse: 'fehlt' });
  }
  return segmentiere(eingabe, bereiche);
}

/** Markierungen für die Lösung: Übungsstellen und Stellen, an denen die Eingabe abwich. */
export function markiereLoesung(satz, ergebnis) {
  const bereiche = satz.stellen.map((s) => ({ start: s.start, ende: s.ende, klasse: 'stelle' }));
  for (const s of ergebnis?.schritte ?? []) {
    if (s.ref && s.typ !== 'gleich') bereiche.push({ start: s.ref.start, ende: s.ref.ende, klasse: 'abweichung' });
  }
  return segmentiere(satz.text, bereiche);
}
