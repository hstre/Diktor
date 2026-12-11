// Lädt Lernziele, Hobbys und Vorlagen vom Webserver.
export async function ladeDaten(basis) {
  const json = async (pfad) => {
    const antwort = await fetch(new URL(pfad, basis));
    if (!antwort.ok) throw new Error(`${pfad} konnte nicht geladen werden (${antwort.status}).`);
    return antwort.json();
  };
  const index = await json('index.json');
  const [lernziele, hobbys, vorlagen] = await Promise.all([
    json('lernziele.json'),
    Promise.all(index.hobbys.map((id) => json(`hobbys/${id}.json`))),
    Promise.all(index.vorlagen.map((id) => json(`vorlagen/${id}.json`))),
  ]);
  return { lernzieleById: new Map(lernziele.lernziele.map((l) => [l.id, l])), hobbys, vorlagen };
}
