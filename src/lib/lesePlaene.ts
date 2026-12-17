import { getChapterCountsAllBooks, getAllBooks } from "./db/bibleDb";
import { datumLokal, getLeseLog, kvGet, kvSet, type LeseLogEintrag } from "./db/userDb";

interface Abschnitt {
  osis: string;
  von?: number;
  bis?: number;
}

export interface LesePlan {
  id: string;
  titel: string;
  kurz: string;
  tage: number;
  thema: boolean;
  /** Einleitung mit Hintergrund - wird beim Plan und am ersten Tag gezeigt */
  hintergrund?: string;
  abschnitte: Abschnitt[] | "AT+NT" | "NT";
}

export const LESEPLAENE: LesePlan[] = [
  {
    id: "tuerkei",
    titel: "Briefe in die heutige Türkei",
    kurz: "Galater, Epheser, Kolosser, Timotheus, Petrus und die sieben Gemeinden der Offenbarung",
    tage: 14,
    thema: true,
    hintergrund:
      "Ein großer Teil des Neuen Testaments ist an Menschen im Gebiet der heutigen Türkei geschrieben – damals hieß die Region Kleinasien. Paulus selbst stammte aus Tarsus an der Südküste, und in Antiochia (heute Antakya) wurden die Jünger zum ersten Mal „Christen“ genannt. Die Galater lebten in Zentralanatolien (z. B. Ikonion, heute Konya), Ephesus lag bei Selçuk, Kolossä bei Denizli – dort wohnte auch Philemon. Timotheus leitete die Gemeinde in Ephesus, und Petrus schrieb an Christen in Pontus, Galatien, Kappadozien, Asia und Bithynien. Zum Schluss: die sieben Gemeinden der Offenbarung – Ephesus, Smyrna (İzmir), Pergamon (Bergama), Thyatira (Akhisar), Sardes (bei Salihli), Philadelphia (Alaşehir) und Laodizea (bei Denizli).",
    abschnitte: [
      { osis: "GAL" },
      { osis: "EPH" },
      { osis: "COL" },
      { osis: "PHM" },
      { osis: "1TI" },
      { osis: "2TI" },
      { osis: "1PE" },
      { osis: "REV", von: 1, bis: 3 },
    ],
  },
  {
    id: "paulus",
    titel: "Unterwegs mit Paulus",
    kurz: "Vom Verfolger zum Missionar: seine Bekehrung und alle Reisen bis Rom",
    tage: 10,
    thema: true,
    hintergrund:
      "Saulus aus Tarsus verfolgte die ersten Christen – bis ihm Jesus vor Damaskus (Syrien) begegnete. Danach reiste er rund 15.000 km, meist zu Fuß oder per Schiff: Auf drei Missionsreisen zog er durch Zypern, die heutige Türkei und Griechenland und gründete überall Gemeinden. Am Ende kam er als Gefangener nach Rom – mit Schiffbruch vor Malta. Lies dazu gern mal eine Karte des Mittelmeers mit.",
    abschnitte: [{ osis: "ACT", von: 9, bis: 9 }, { osis: "ACT", von: 13, bis: 28 }],
  },
  {
    id: "gefaengnis",
    titel: "Briefe aus dem Gefängnis",
    kurz: "Epheser, Philipper, Kolosser, Philemon – geschrieben in Ketten",
    tage: 8,
    thema: true,
    hintergrund:
      "Diese vier Briefe schrieb Paulus, während er gefangen war – nach traditioneller Sicht in Rom um 60–62 n. Chr., wo er unter Hausarrest stand und an einen Soldaten gekettet war (manche denken auch an Ephesus oder Cäsarea). Erstaunlich: Gerade der Philipperbrief ist voller Freude. Philippi in Nordgriechenland war die erste Gemeinde in Europa.",
    abschnitte: [{ osis: "EPH" }, { osis: "PHP" }, { osis: "COL" }, { osis: "PHM" }],
  },
  {
    id: "exil",
    titel: "Gottes Volk in der Fremde",
    kurz: "Exil in Babylon und Persien: Klagelieder, Daniel, Ester, Psalm 137",
    tage: 14,
    thema: true,
    hintergrund:
      "587 v. Chr. zerstörte der babylonische König Nebukadnezar Jerusalem und den Tempel. Viele Judäer wurden nach Babylon verschleppt – in den heutigen Irak, südlich von Bagdad. Psalm 137 („An den Flüssen Babylons saßen wir und weinten“) und die Klagelieder zeigen den Schmerz. Daniel diente am Königshof in Babylon, und Ester wurde später Königin in Susa, der persischen Hauptstadt im heutigen Iran. Die Frage dahinter: Wie lebt man treu zu Gott, wenn alles Vertraute weg ist?",
    abschnitte: [{ osis: "PSA", von: 137, bis: 137 }, { osis: "LAM" }, { osis: "DAN" }, { osis: "EST" }],
  },
  {
    id: "anfang",
    titel: "Am Anfang: Abraham und die Väter",
    kurz: "Das 1. Buch Mose – von der Schöpfung bis Josef in Ägypten",
    tage: 25,
    thema: true,
    hintergrund:
      "Abraham stammte aus Ur in Mesopotamien (Südirak) und zog mit seiner Familie zuerst nach Haran – das liegt in der heutigen Südosttürkei bei Şanlıurfa. Von dort rief ihn Gott ins Land Kanaan. Sein Enkel Jakob kehrte später nach Haran zurück, um seine Frauen zu finden, und Jakobs Sohn Josef landete als Sklave in Ägypten. Das 1. Buch Mose spannt also einen Bogen über den ganzen „fruchtbaren Halbmond“.",
    abschnitte: [{ osis: "GEN" }],
  },
  {
    id: "evangelien",
    titel: "Das Leben Jesu",
    kurz: "Alle vier Evangelien in 30 Tagen",
    tage: 30,
    thema: true,
    hintergrund:
      "Vier Menschen erzählen dasselbe Leben aus verschiedenen Blickwinkeln: Matthäus schreibt für jüdische Leser und zeigt Jesus als den verheißenen Messias. Markus ist kurz und schnell, Lukas recherchiert sorgfältig wie ein Historiker, und Johannes schreibt viel später und tiefer – „damit ihr glaubt“. Das meiste spielt in Galiläa (rund um den See Genezareth) und in Jerusalem, um das Jahr 30 n. Chr.",
    abschnitte: [{ osis: "MAT" }, { osis: "MRK" }, { osis: "LUK" }, { osis: "JHN" }],
  },
  {
    id: "nt90",
    titel: "Neues Testament in 90 Tagen",
    kurz: "Von Matthäus bis Offenbarung, etwa 3 Kapitel am Tag",
    tage: 90,
    thema: false,
    abschnitte: "NT",
  },
  {
    id: "psalmen30",
    titel: "Psalmen in 30 Tagen",
    kurz: "Alle 150 Psalmen, 5 pro Tag",
    tage: 30,
    thema: false,
    abschnitte: [{ osis: "PSA" }],
  },
  {
    id: "sprueche31",
    titel: "Ein Monat Sprüche",
    kurz: "Jeden Tag ein Kapitel Lebensweisheit",
    tage: 31,
    thema: false,
    abschnitte: [{ osis: "PRO" }],
  },
  {
    id: "jahr",
    titel: "Die ganze Bibel in einem Jahr",
    kurz: "Alle 1189 Kapitel, gut 3 am Tag",
    tage: 365,
    thema: false,
    abschnitte: "AT+NT",
  },
];

export interface KapitelRef {
  osis: string;
  kapitel: number;
}

export async function planKapitel(plan: LesePlan): Promise<KapitelRef[]> {
  const anzahl = await getChapterCountsAllBooks();
  let abschnitte: Abschnitt[];
  if (plan.abschnitte === "AT+NT" || plan.abschnitte === "NT") {
    const books = await getAllBooks();
    abschnitte = books.filter((b) => plan.abschnitte === "AT+NT" || b.testament === "NT").map((b) => ({ osis: b.osis }));
  } else {
    abschnitte = plan.abschnitte;
  }
  const liste: KapitelRef[] = [];
  for (const a of abschnitte) {
    const bis = a.bis ?? anzahl[a.osis] ?? 0;
    for (let k = a.von ?? 1; k <= bis; k++) liste.push({ osis: a.osis, kapitel: k });
  }
  return liste;
}

export async function planTage(plan: LesePlan): Promise<KapitelRef[][]> {
  const kapitel = await planKapitel(plan);
  const tage: KapitelRef[][] = [];
  for (let i = 0; i < plan.tage; i++) {
    tage.push(kapitel.slice(Math.floor((i * kapitel.length) / plan.tage), Math.floor(((i + 1) * kapitel.length) / plan.tage)));
  }
  return tage.filter((t) => t.length > 0);
}

export interface AktiverPlan {
  planId: string;
  start: string; // YYYY-MM-DD
}

export async function getAktiverPlan(): Promise<AktiverPlan | null> {
  return (await kvGet<AktiverPlan>("aktiver_leseplan")) ?? null;
}

export async function planStarten(planId: string, start = datumLokal()): Promise<void> {
  await kvSet("aktiver_leseplan", { planId, start } satisfies AktiverPlan);
}

export async function planBeenden(abgeschlossen: boolean): Promise<void> {
  const aktiv = await getAktiverPlan();
  if (aktiv && abgeschlossen) {
    const fertige = (await kvGet<string[]>("abgeschlossene_leseplaene")) ?? [];
    if (!fertige.includes(aktiv.planId)) await kvSet("abgeschlossene_leseplaene", [...fertige, aktiv.planId]);
  }
  await kvSet("aktiver_leseplan", null);
}

export async function getAbgeschlosseneLeseplaene(): Promise<string[]> {
  return (await kvGet<string[]>("abgeschlossene_leseplaene")) ?? [];
}

export function kapitelSchluessel(r: KapitelRef): string {
  return `${r.osis}:${r.kapitel}`;
}

export interface PlanStand {
  plan: LesePlan;
  start: string;
  tage: KapitelRef[][];
  erledigt: Set<string>;
  /** Index des ersten noch nicht komplett gelesenen Tages (= tage.length, wenn fertig) */
  aktuellerTag: number;
  /** Tag, an dem man laut Kalender sein sollte (0-basiert) */
  sollTag: number;
  fertig: boolean;
}

export function tageSeit(start: string): number {
  const [j, m, t] = start.split("-").map(Number);
  const s = new Date(j, m - 1, t);
  const heute = new Date();
  heute.setHours(0, 0, 0, 0);
  return Math.round((heute.getTime() - s.getTime()) / 86400000);
}

/** Ein Kapitel zaehlt fuer den Plan, wenn es seit Planstart gelesen wurde -
 * frueher Gelesenes zaehlt bewusst nicht, sonst waere ein neuer Plan sofort
 * halb "fertig". */
export async function getPlanStand(): Promise<PlanStand | null> {
  const aktiv = await getAktiverPlan();
  if (!aktiv) return null;
  const plan = LESEPLAENE.find((p) => p.id === aktiv.planId);
  if (!plan) return null;
  const [tage, log] = await Promise.all([planTage(plan), getLeseLog()]);
  const erledigt = new Set(log.filter((e: LeseLogEintrag) => e.datum >= aktiv.start).map((e) => kapitelSchluessel(e)));
  let aktuellerTag = tage.findIndex((t) => t.some((k) => !erledigt.has(kapitelSchluessel(k))));
  if (aktuellerTag < 0) aktuellerTag = tage.length;
  return {
    plan,
    start: aktiv.start,
    tage,
    erledigt,
    aktuellerTag,
    sollTag: Math.min(tageSeit(aktiv.start), tage.length - 1),
    fertig: aktuellerTag >= tage.length,
  };
}

/** "Matthäus 1–3" / "Galater 6, Epheser 1" - kompakte Anzeige einer Tagesportion */
export function portionText(tag: KapitelRef[], buchName: (osis: string) => string): string {
  const gruppen: { osis: string; von: number; bis: number }[] = [];
  for (const k of tag) {
    const letzte = gruppen[gruppen.length - 1];
    if (letzte && letzte.osis === k.osis && letzte.bis === k.kapitel - 1) letzte.bis = k.kapitel;
    else gruppen.push({ osis: k.osis, von: k.kapitel, bis: k.kapitel });
  }
  return gruppen.map((g) => `${buchName(g.osis)} ${g.von}${g.bis > g.von ? `–${g.bis}` : ""}`).join(", ");
}
