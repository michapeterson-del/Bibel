import { getAllBooks, getChapterCountsAllBooks } from "./db/bibleDb";
import { getCurrentStreakCount, getGeleseneKapitel, getStreak, kvGet, kvSet, listStilleZeit } from "./db/userDb";
import { getAbgeschlosseneLeseplaene } from "./lesePlaene";

export type AbzeichenSymbol = "book" | "flame" | "star" | "note";

export interface AbzeichenStand {
  id: string;
  titel: string;
  beschreibung: string;
  symbol: AbzeichenSymbol;
  wert: number;
  ziel: number;
  erreicht: boolean;
}

const EVANGELIEN = ["MAT", "MRK", "LUK", "JHN"];
const PAULUSBRIEFE = ["ROM", "1CO", "2CO", "GAL", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM"];

export async function berechneAbzeichen(): Promise<AbzeichenStand[]> {
  const [books, anzahl, gelesen, streak, aktuelleSerie, stilleZeit, plaene] = await Promise.all([
    getAllBooks(),
    getChapterCountsAllBooks(),
    getGeleseneKapitel(),
    getStreak(),
    getCurrentStreakCount(),
    listStilleZeit(),
    getAbgeschlosseneLeseplaene(),
  ]);
  const gelesenIn = (osis: string) => gelesen[osis]?.length ?? 0;
  const komplett = (osis: string) => (anzahl[osis] ?? 0) > 0 && gelesenIn(osis) >= anzahl[osis];
  const summe = (liste: string[]) => liste.reduce((s, o) => s + gelesenIn(o), 0);
  const ziel = (liste: string[]) => liste.reduce((s, o) => s + (anzahl[o] ?? 0), 0);

  const alle = books.map((b) => b.osis);
  const at = books.filter((b) => b.testament === "AT").map((b) => b.osis);
  const nt = books.filter((b) => b.testament === "NT").map((b) => b.osis);
  const kapitel = summe(alle);
  const buecherKomplett = alle.filter(komplett).length;
  const serie = Math.max(streak.laengsteSerie, aktuelleSerie);
  const gedanken = stilleZeit.filter((e) => e.gedanken.trim()).length;

  const liste: Omit<AbzeichenStand, "erreicht">[] = [
    { id: "kapitel-1", titel: "Erster Schritt", beschreibung: "Dein erstes Kapitel gelesen", symbol: "book", wert: kapitel, ziel: 1 },
    { id: "kapitel-10", titel: "Auf dem Weg", beschreibung: "10 Kapitel gelesen", symbol: "book", wert: kapitel, ziel: 10 },
    { id: "kapitel-50", titel: "Dranbleiber", beschreibung: "50 Kapitel gelesen", symbol: "book", wert: kapitel, ziel: 50 },
    { id: "kapitel-100", titel: "Hundert", beschreibung: "100 Kapitel gelesen", symbol: "book", wert: kapitel, ziel: 100 },
    { id: "kapitel-500", titel: "Bücherwurm", beschreibung: "500 Kapitel gelesen", symbol: "book", wert: kapitel, ziel: 500 },
    { id: "serie-3", titel: "Guter Start", beschreibung: "3 Tage am Stück gelesen", symbol: "flame", wert: serie, ziel: 3 },
    { id: "serie-7", titel: "Eine Woche dran", beschreibung: "7 Tage am Stück gelesen", symbol: "flame", wert: serie, ziel: 7 },
    { id: "serie-30", titel: "Ein Monat treu", beschreibung: "30 Tage am Stück gelesen", symbol: "flame", wert: serie, ziel: 30 },
    { id: "serie-100", titel: "Hundert Tage", beschreibung: "100 Tage am Stück gelesen", symbol: "flame", wert: serie, ziel: 100 },
    { id: "buch-1", titel: "Erstes Buch", beschreibung: "Ein Buch der Bibel komplett gelesen", symbol: "star", wert: buecherKomplett, ziel: 1 },
    { id: "buch-10", titel: "Zehn Bücher", beschreibung: "10 Bücher komplett gelesen", symbol: "star", wert: buecherKomplett, ziel: 10 },
    { id: "evangelien", titel: "Das Leben Jesu", beschreibung: "Alle vier Evangelien gelesen", symbol: "star", wert: summe(EVANGELIEN), ziel: ziel(EVANGELIEN) },
    { id: "psalmen", titel: "Psalmensänger", beschreibung: "Alle 150 Psalmen gelesen", symbol: "star", wert: gelesenIn("PSA"), ziel: anzahl.PSA ?? 150 },
    { id: "paulus", titel: "Paulus-Kenner", beschreibung: "Alle 13 Paulusbriefe gelesen", symbol: "star", wert: summe(PAULUSBRIEFE), ziel: ziel(PAULUSBRIEFE) },
    { id: "nt", titel: "Neues Testament", beschreibung: "Das ganze Neue Testament gelesen", symbol: "star", wert: summe(nt), ziel: ziel(nt) },
    { id: "at", titel: "Altes Testament", beschreibung: "Das ganze Alte Testament gelesen", symbol: "star", wert: summe(at), ziel: ziel(at) },
    { id: "bibel", titel: "Die ganze Bibel", beschreibung: "Alle 1189 Kapitel gelesen", symbol: "star", wert: kapitel, ziel: ziel(alle) },
    { id: "gedanken-10", titel: "Nachdenker", beschreibung: "10 Gedanken zum Text notiert", symbol: "note", wert: gedanken, ziel: 10 },
    { id: "leseplan", titel: "Plan geschafft", beschreibung: "Einen Leseplan komplett gelesen", symbol: "note", wert: plaene.length, ziel: 1 },
  ];
  return liste.map((a) => ({ ...a, wert: Math.min(a.wert, a.ziel), erreicht: a.ziel > 0 && a.wert >= a.ziel }));
}

const BEKANNT = "abzeichen_bekannt";

/** Liefert neu erreichte Abzeichen (seit dem letzten Aufruf) und merkt sie
 * sich. Beim allerersten Aufruf werden bereits erreichte still uebernommen -
 * sonst wuerde jemand mit viel Lesehistorie auf einen Schlag "zugeschuettet". */
export async function neueAbzeichen(): Promise<AbzeichenStand[]> {
  const [stand, bekannt] = await Promise.all([berechneAbzeichen(), kvGet<string[]>(BEKANNT)]);
  const erreicht = stand.filter((a) => a.erreicht);
  await kvSet(BEKANNT, erreicht.map((a) => a.id));
  if (!bekannt) return [];
  return erreicht.filter((a) => !bekannt.includes(a.id));
}

/** Legt beim ersten App-Start den Ausgangsstand fest, damit spaeter schon
 * das allererste neue Abzeichen gefeiert wird. */
export async function abzeichenInitialisieren(): Promise<void> {
  if ((await kvGet<string[]>(BEKANNT)) === undefined) await neueAbzeichen();
}
