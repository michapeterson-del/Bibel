import { anzahlGeleseneKapitel, datumLokal, getGeleseneKapitel, getLeseLog, getStreak, kvGet, kvSet } from "./db/userDb";

/** Schrittweise Freischaltung: Neue Nutzer sehen anfangs nur das Wichtigste.
 * Wer liest, entdeckt nach und nach weitere Funktionen - hoechstens eine pro
 * Tag, damit niemand mit allem auf einmal ueberfordert wird. */
export interface Funktion {
  id: FunktionId;
  titel: string;
  text: string;
  /** Wohin "Ausprobieren" fuehrt */
  ziel?: string;
  bedingung: (s: Stand) => boolean;
}

export type FunktionId =
  | "darum"
  | "personen"
  | "frage"
  | "orte"
  | "leseplaene"
  | "querverweise"
  | "gebet"
  | "landkarte"
  | "abzeichen"
  | "versbild"
  | "einschlaf"
  | "zeitstrahl"
  | "rueckblick";

export interface Stand {
  kapitel: number;
  lesetage: number;
}

// Reihenfolge = Reihenfolge, in der man die Funktionen entdeckt
export const FUNKTIONEN: Funktion[] = [
  { id: "darum", titel: "Worum geht's?", text: "Über jedem Kapitel kannst du dir jetzt in zwei, drei Sätzen erklären lassen, worum es darin geht.", ziel: "/lesen", bedingung: (s) => s.kapitel >= 1 },
  { id: "personen", titel: "Wer ist das?", text: "Namen im Bibeltext sind jetzt fein golden unterstrichen. Tipp drauf, und du erfährst, wer das ist.", ziel: "/lesen", bedingung: (s) => s.kapitel >= 2 },
  { id: "frage", titel: "Frage zum Nachdenken", text: "Wenn du ein Kapitel abhakst, bekommst du jetzt eine kleine Frage, die dir beim Nachdenken hilft.", bedingung: (s) => s.kapitel >= 3 },
  { id: "orte", titel: "Orte-Karte", text: "Kommen in einem Kapitel Orte vor, zeigt dir der Knopf „Orte“ sie auf einer echten Karte – mit ihrer heutigen Lage.", ziel: "/lesen", bedingung: (s) => s.kapitel >= 4 },
  { id: "leseplaene", titel: "Lesepläne", text: "Lies mit einem Plan – zum Beispiel „Briefe in die heutige Türkei“ mit Hintergrundinfos zu jedem Buch.", ziel: "/leseplan", bedingung: (s) => s.lesetage >= 2 },
  { id: "querverweise", titel: "Passende Stellen", text: "Tipp auf einen Vers: Unten siehst du jetzt andere Bibelstellen, die dazu passen.", ziel: "/lesen", bedingung: (s) => s.kapitel >= 6 },
  { id: "gebet", titel: "Gebetsliste", text: "Schreib deine Gebetsanliegen auf und markiere später, was erhört wurde. Nur für dich.", ziel: "/gebet", bedingung: (s) => s.lesetage >= 3 },
  { id: "landkarte", titel: "Bibel-Landkarte", text: "Alle 66 Bücher als Kacheln – sie füllen sich mit Gold, je mehr du liest.", ziel: "/landkarte", bedingung: (s) => s.kapitel >= 8 },
  { id: "abzeichen", titel: "Abzeichen", text: "Für Meilensteine beim Lesen gibt es jetzt Abzeichen. Schau mal, welche du schon hast.", ziel: "/abzeichen", bedingung: (s) => s.kapitel >= 10 },
  { id: "versbild", titel: "Vers als Bild", text: "Tipp auf einen Vers und wähle „Als Bild“ – zum Beispiel für deinen Sperrbildschirm.", ziel: "/lesen", bedingung: (s) => s.kapitel >= 12 },
  { id: "einschlaf", titel: "Einschlafmodus", text: "Beim Vorlesen kannst du jetzt einen Timer stellen – danach hört die App von selbst auf.", ziel: "/lesen", bedingung: (s) => s.kapitel >= 15 },
  { id: "zeitstrahl", titel: "Zeitstrahl", text: "Von der Schöpfung bis zur Offenbarung – sieh, wann was passiert ist und was du davon schon gelesen hast.", ziel: "/zeitstrahl", bedingung: (s) => s.kapitel >= 20 },
  { id: "rueckblick", titel: "Jahresrückblick", text: "Dein Bibeljahr in Zahlen – zum Durchtippen wie eine Story.", ziel: "/rueckblick", bedingung: (s) => s.lesetage >= 14 || (new Date().getMonth() === 11 && s.kapitel >= 10) },
];

interface Eintrag {
  id: FunktionId;
  am: string;
}

const SCHLUESSEL = "entdeckt";
const GESEHEN = "entdeckt_gesehen";

async function stand(): Promise<Stand> {
  const [gelesen, log, streak] = await Promise.all([getGeleseneKapitel(), getLeseLog(), getStreak()]);
  const tage = new Set(log.map((e) => e.datum));
  for (const t of streak.tage) if (t.minuten >= 5) tage.add(t.datum);
  return { kapitel: anzahlGeleseneKapitel(gelesen), lesetage: tage.size };
}

export interface EntdeckenStand {
  entdeckt: Set<FunktionId>;
  /** Freigeschaltet, aber Erklaerkarte noch nicht weggeklickt */
  neu: Funktion | null;
}

/** Prueft, ob heute eine weitere Funktion dran ist, und liefert den Stand.
 * Beim allerersten Aufruf (Update fuer bestehende Nutzer) wird alles, was sie
 * sich schon "erlesen" haben, still freigeschaltet. */
export async function entdeckungenAktualisieren(): Promise<EntdeckenStand> {
  const [liste, gesehen, s] = await Promise.all([kvGet<Eintrag[]>(SCHLUESSEL), kvGet<FunktionId[]>(GESEHEN), stand()]);
  const heute = datumLokal();
  let eintraege = liste ?? [];
  let gesehenListe = gesehen ?? [];
  if (!liste) {
    // am: "" - still Freigeschaltetes belegt nicht den "eine pro Tag"-Platz
    eintraege = FUNKTIONEN.filter((f) => f.bedingung(s)).map((f) => ({ id: f.id, am: "" }));
    gesehenListe = eintraege.map((e) => e.id);
    await Promise.all([kvSet(SCHLUESSEL, eintraege), kvSet(GESEHEN, gesehenListe)]);
  } else if (!eintraege.some((e) => e.am === heute)) {
    const naechste = FUNKTIONEN.find((f) => !eintraege.some((e) => e.id === f.id) && f.bedingung(s));
    if (naechste) {
      eintraege = [...eintraege, { id: naechste.id, am: heute }];
      await kvSet(SCHLUESSEL, eintraege);
    }
  }
  const entdeckt = new Set(eintraege.map((e) => e.id));
  const neueId = [...eintraege].reverse().find((e) => !gesehenListe.includes(e.id))?.id;
  return { entdeckt, neu: FUNKTIONEN.find((f) => f.id === neueId) ?? null };
}

export async function alsGesehenMarkieren(id: FunktionId): Promise<void> {
  const gesehen = (await kvGet<FunktionId[]>(GESEHEN)) ?? [];
  if (!gesehen.includes(id)) await kvSet(GESEHEN, [...gesehen, id]);
}

/** "Alle Funktionen sofort anzeigen" in den Einstellungen */
export async function alleFreischalten(): Promise<void> {
  const heute = datumLokal();
  await Promise.all([
    kvSet(SCHLUESSEL, FUNKTIONEN.map((f) => ({ id: f.id, am: heute }))),
    kvSet(GESEHEN, FUNKTIONEN.map((f) => f.id)),
  ]);
}
