#!/usr/bin/env node
// Einfacher Webserver für Entwicklung und Tests im Schulnetz.
//   npm start            → http://localhost:8080/
//   PORT=3000 npm start
// Für den Betrieb reicht jeder Webserver, der den Projektordner ausliefert.

import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = fileURLToPath(new URL('..', import.meta.url));
const FREIGEGEBEN = ['app', 'src', 'data'];
const TYPEN = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const port = Number(process.env.PORT) || 8080;

createServer((anfrage, antwort) => {
  const pfad = decodeURIComponent(new URL(anfrage.url, 'http://x').pathname);
  if (pfad === '/' || pfad === '/app') {
    antwort.writeHead(302, { Location: '/app/' });
    return antwort.end();
  }
  const relativ = normalize(pfad.endsWith('/') ? pfad + 'index.html' : pfad).replace(/^[/\\]+/, '');
  if (relativ.startsWith('..') || !FREIGEGEBEN.includes(relativ.split(sep)[0])) {
    antwort.writeHead(404);
    return antwort.end('Nicht gefunden');
  }
  const datei = join(WURZEL, relativ);
  try {
    if (!statSync(datei).isFile()) throw new Error();
  } catch {
    antwort.writeHead(404);
    return antwort.end('Nicht gefunden');
  }
  antwort.writeHead(200, { 'Content-Type': TYPEN[extname(datei)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  createReadStream(datei).pipe(antwort);
}).listen(port, () => console.log(`Diktattrainer läuft auf http://localhost:${port}/`));
