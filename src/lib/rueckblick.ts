import { getLeseLog, getStreak, listStilleZeit } from "./db/userDb";
import { berechneAbzeichen } from "./abzeichen";

export interface Rueckblick {
  jahr: number;
  kapitel: number;
  prozentBibel: number;
  lesetage: number;
  laengsteSerie: number;
  buecher: number;
  topBuch?: { osis: string; anzahl: number; ersterKapitel: number };
  monate: number[];
  lieblingsmonat?: number;
  gedanken: number;
  abzeichen: number;
  /** Ab wann Kapitel mit Datum erfasst werden - aeltere zaehlen nicht mit */
  erfasstSeit?: string;
}

const GESAMT_KAPITEL = 1189;

function naechsterTag(datum: string): string {
  const [j, m, t] = datum.split("-").map(Number);
  const d = new Date(j, m - 1, t + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function laengsteFolge(tage: string[]): number {
  const sortiert = [...tage].sort();
  let best = 0;
  let aktuell = 0;
  let vorher = "";
  for (const t of sortiert) {
    aktuell = vorher && naechsterTag(vorher) === t ? aktuell + 1 : 1;
    best = Math.max(best, aktuell);
    vorher = t;
  }
  return best;
}

export async function verfuegbareJahre(): Promise<number[]> {
  const [log, streak] = await Promise.all([getLeseLog(), getStreak()]);
  const jahre = new Set<number>([new Date().getFullYear()]);
  for (const e of log) jahre.add(Number(e.datum.slice(0, 4)));
  for (const t of streak.tage) if (t.minuten >= 5) jahre.add(Number(t.datum.slice(0, 4)));
  return Array.from(jahre).sort((a, b) => b - a);
}

export async function berechneRueckblick(jahr: number): Promise<Rueckblick> {
  const [log, streak, stilleZeit, abzeichen] = await Promise.all([
    getLeseLog(),
    getStreak(),
    listStilleZeit(),
    berechneAbzeichen(),
  ]);
  const praefix = String(jahr);
  const imJahr = log.filter((e) => e.datum.startsWith(praefix));

  const proBuch = new Map<string, { anzahl: number; ersterKapitel: number }>();
  const monate = Array.from({ length: 12 }, () => 0);
  for (const e of imJahr) {
    const b = proBuch.get(e.osis);
    proBuch.set(e.osis, { anzahl: (b?.anzahl ?? 0) + 1, ersterKapitel: Math.min(b?.ersterKapitel ?? e.kapitel, e.kapitel) });
    monate[Number(e.datum.slice(5, 7)) - 1]++;
  }
  let topBuch: Rueckblick["topBuch"];
  for (const [osis, v] of proBuch) if (!topBuch || v.anzahl > topBuch.anzahl) topBuch = { osis, ...v };
  const maxMonat = Math.max(...monate);

  const tage = new Set(imJahr.map((e) => e.datum));
  for (const t of streak.tage) if (t.minuten >= 5 && t.datum.startsWith(praefix)) tage.add(t.datum);

  const erfasstSeit = log.length ? log.reduce((min, e) => (e.datum < min ? e.datum : min), log[0].datum) : undefined;

  return {
    jahr,
    kapitel: imJahr.length,
    prozentBibel: Math.round((imJahr.length / GESAMT_KAPITEL) * 1000) / 10,
    lesetage: tage.size,
    laengsteSerie: laengsteFolge(Array.from(tage)),
    buecher: proBuch.size,
    topBuch,
    monate,
    lieblingsmonat: maxMonat > 0 ? monate.indexOf(maxMonat) : undefined,
    gedanken: stilleZeit.filter((e) => e.gedanken.trim() && e.erstellt_am.startsWith(praefix)).length,
    abzeichen: abzeichen.filter((a) => a.erreicht).length,
    erfasstSeit,
  };
}
