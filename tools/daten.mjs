// Lädt Lernziele, Hobbys und Vorlagen aus dem Ordner data/.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DATEN = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');

function leseJson(pfad) {
  try {
    return JSON.parse(readFileSync(pfad, 'utf8'));
  } catch (e) {
    throw new Error(`${pfad}: ${e.message}`);
  }
}

function leseOrdner(ordner) {
  return readdirSync(ordner).filter((d) => d.endsWith('.json')).sort().map((d) => {
    const inhalt = leseJson(join(ordner, d));
    return { ...inhalt, _datei: d };
  });
}

/** Inhaltsverzeichnis für den Browser, der keine Ordner auflisten kann. */
export function erzeugeIndex({ hobbys, vorlagen }) {
  return { format: 'diktor.index/1', hobbys: hobbys.map((h) => h.id), vorlagen: vorlagen.map((v) => v.id) };
}

export function ladeDaten(wurzel = DATEN) {
  const lernzieleDatei = leseJson(join(wurzel, 'lernziele.json'));
  const lernzieleById = new Map(lernzieleDatei.lernziele.map((l) => [l.id, l]));
  const hobbys = leseOrdner(join(wurzel, 'hobbys'));
  const vorlagen = leseOrdner(join(wurzel, 'vorlagen'));
  return { lernzieleDatei, lernzieleById, hobbys, vorlagen };
}
