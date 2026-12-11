// Kleiner Helfer zum Aufbau von Elementen. Text wird immer als Text
// eingefügt, nie als HTML, damit Profilangaben und Eingaben sicher sind.
export function h(tag, attrs = {}, ...kinder) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kind of kinder.flat()) {
    if (kind == null || kind === false) continue;
    el.append(kind instanceof Node ? kind : String(kind));
  }
  return el;
}

/** Wandelt Segmente aus vergleich.mjs in markierte Textknoten um. */
export function segmentKnoten(segmente) {
  return segmente.map((s) => {
    if (!s.klassen.length) return document.createTextNode(s.text);
    if (s.klassen.includes('fehlt')) return h('span', { class: 'fehlt', title: 'Hier fehlt etwas', 'aria-label': 'Hier fehlt etwas' }, '‸');
    return h('span', { class: s.klassen.join(' ') }, s.text);
  });
}
