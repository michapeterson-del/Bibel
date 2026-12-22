/** Querverweise nach OpenBible.info (CC-BY), aufbereitet je Buch: pro Vers
 * die bis zu 5 am haeufigsten bestaetigten passenden Stellen. Die Datei eines
 * Buchs wird erst geladen, wenn man dort einen Vers antippt. */
export interface Querverweis {
  osis: string;
  kapitel: number;
  von: number;
  bis: number;
}

const cache = new Map<string, Promise<Record<string, [string, number, number, number][]>>>();

function buchLaden(osis: string) {
  let p = cache.get(osis);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}bible-data/querverweise/${osis}.json`).then((r) => {
      if (!r.ok) throw new Error("Querverweise nicht verfügbar");
      return r.json();
    });
    p.catch(() => cache.delete(osis));
    cache.set(osis, p);
  }
  return p;
}

export async function querverweiseFuer(osis: string, kapitel: number, vers: number): Promise<Querverweis[]> {
  const daten = await buchLaden(osis);
  return (daten[`${kapitel}:${vers}`] ?? []).map(([o, k, v, b]) => ({ osis: o, kapitel: k, von: v, bis: b }));
}
