export type Translation = "LUT1912" | "SCH1951" | "MENGE1939";

export interface BookMeta {
  id: number;
  osis: string;
  name_de: string;
  testament: "AT" | "NT";
  book_order: number;
}

export interface VerseRef {
  osis: string;
  bookName: string;
  chapter: number;
  verse: number;
}

export interface VerseRow extends VerseRef {
  text: string;
}

export type LesezeichenTyp = "lesezeichen" | "markierung" | "notiz";
export type Farbe = "gelb" | "gruen" | "blau" | "rosa" | "lila";
export type FarbLabels = Record<Farbe, string>;

export interface LesezeichenEintrag {
  id: string;
  typ: LesezeichenTyp;
  uebersetzung: Translation;
  buch: string; // OSIS
  kapitel: number;
  vers_von: number;
  vers_bis: number;
  farbe: Farbe;
  notiz?: string;
  name?: string;
  tags: string[];
  erstellt_am: string;
  geaendert_am: string;
}

export interface LesezeichenExport {
  schema_version: 1;
  lesezeichen: LesezeichenEintrag[];
}

export type Klarheitsstufe = "kurz" | "normal" | "ausfuehrlich";
export type AiProvider = "gemeinsam" | "anthropic" | "openai" | "gemini" | "deepseek" | "aus";
export type ChatModus = "bibel" | "alltag";

export interface Bibelstelle {
  referenz: string;
  warum_relevant: string;
}

export type Einordnung = "klar" | "auslegungsfrage" | "keine_biblische_aussage" | "alltag";

export interface AiAntwort {
  kurzantwort: string;
  bibelstellen: Bibelstelle[];
  erklaerung: string;
  einordnung: Einordnung;
  konfessionell_umstritten: boolean;
  naechster_schritt: string;
  warnung?: string;
}

export interface ChatMessage {
  id: string;
  rolle: "user" | "assistant";
  text: string;
  antwort?: AiAntwort;
  erstellt_am: string;
}

export interface ChatGespraech {
  id: string;
  titel: string;
  modus: ChatModus;
  nachrichten: ChatMessage[];
  erstellt_am: string;
  geaendert_am: string;
}

export interface Einstellungen {
  profilName: string;
  profilTelefon: string;
  darkMode: "system" | "hell" | "dunkel";
  schriftgroesse: "klein" | "normal" | "gross";
  zeilenabstand: "eng" | "normal" | "locker";
  leseFarbe: "papier" | "klassisch";
  standardUebersetzung: Translation;
  versnummernAn: boolean;
  namenAntippbar: boolean;
  klarheitsstufe: Klarheitsstufe;
  konfessionelleVarianten: boolean;
  aiProvider: AiProvider;
  aiModell: string;
  streakAn: boolean;
  streakFreezeAn: boolean;
  streakFuerFreundeSichtbar: boolean;
  tagesErinnerungAn: boolean;
  tagesErinnerungZeit: string;
  lernErinnerungAn: boolean;
  lernErinnerungZeit: string;
  elevenlabsVoiceId: string;
  elevenlabsVoiceName: string;
}

export interface LeseFortschritt {
  osis: string;
  kapitel: number;
  vers: number;
  uebersetzung: Translation;
  aktualisiert_am: string;
}

export interface StreakTag {
  datum: string; // YYYY-MM-DD
  minuten: number;
}

export interface StreakStatus {
  tage: StreakTag[];
  freezesVerfuegbar: number;
  laengsteSerie: number;
}

export interface LernVers {
  id: string;
  osis: string;
  kapitel: number;
  vers: number;
  uebersetzung: Translation;
  gewusstCount: number;
  gelernt: boolean;
  erstellt_am: string;
}

export interface AntwortFeedback {
  id: string;
  chatId: string;
  nachrichtId: string;
  bewertung: "positiv" | "negativ";
  grund?: string;
  erstellt_am: string;
}

// ---------- BibelSpiele ----------

export type QuizStufe = "lehrling" | "erwachsener" | "diakon" | "gemeindeleiter";
export type QuizTyp = "single" | "multi" | "wahrfalsch" | "zahl" | "orden";

export interface QuizBeleg {
  osis: string;
  bookName: string;
  kapitel: number;
  versVon: number;
  versBis: number;
}

export interface QuizFrage {
  id: string;
  stufe: QuizStufe;
  typ: QuizTyp;
  frage: string;
  optionen: string[] | null;
  richtig: string | string[];
  beleg: QuizBeleg;
  erklaerung: string;
}

export interface QuizSpieler {
  name: string;
  punkte: number;
}

export interface QuizSpielleiterErgebnis {
  datum: string;
  stufe: QuizStufe;
  spieler: QuizSpieler[];
}

// ---------- Stille Zeit ----------

export interface StilleZeitEintrag {
  id: string;
  osis: string;
  bookName: string;
  kapitel: number;
  betenUm: string;
  gedanken: string;
  dank: string;
  suenden: string;
  sorgen: string;
  personen: string;
  anliegen: string;
  handeln: string;
  erstellt_am: string;
}

// ---------- Freunde-Space ----------
// Bewusst getrennt von StilleZeitEintrag: hier gibt es NUR osis/kapitel/text,
// keines der privaten Felder (betenUm, suenden, sorgen usw.) landet je im
// Freunde-Space oder auf dem Server.

export interface MeinFreundeKonto {
  id: string;
  name: string;
  einladungscode: string;
}

export interface FreundesListeEintrag {
  id: string;
  name: string;
  gelesenAnzahl: number;
  streakTage: number | null;
  /** Tage (YYYY-MM-DD), an denen du und dieser Freund beide gelesen habt */
  gemeinsameTage: string[];
}

export interface FreundesSucheEintrag {
  id: string;
  name: string;
}

export interface LesegruppeEintrag {
  id: string;
  name: string;
  mitgliederAnzahl: number;
}

export interface LesegruppeMitglied {
  id: string;
  name: string;
}

export interface LesegruppeDetail {
  id: string;
  name: string;
  erstellerId: string;
  mitglieder: LesegruppeMitglied[];
  fotos: FreundeFotoFeedEintrag[];
  planId: string | null;
  planStart: string | null;
  /** Mitglieds-ID -> "OSIS:Kapitel" seit Planstart gelesen */
  planGelesen: Record<string, string[]>;
}

export interface GruppenGebet {
  id: string;
  von_id: string;
  von_name: string;
  text: string;
  erstellt_am: string;
  erhoert_am: string | null;
  beter_anzahl: number;
  ich_bete: boolean;
}

export interface GruppenAntwort {
  id: string;
  von_id: string;
  von_name: string;
  text: string;
  erstellt_am: string;
}

export interface GruppenFrage {
  id: string;
  von_id: string;
  von_name: string;
  text: string;
  erstellt_am: string;
  antworten: GruppenAntwort[];
}

export interface GruppenVers {
  osis: string;
  kapitel: number;
  von: number;
  bis: number;
  seit: string;
  gelernt: string[];
}

export interface GruppenExtras {
  gebete: GruppenGebet[];
  fragen: GruppenFrage[];
  vers: GruppenVers | null;
}

export interface WochenRanglistenEintrag {
  id: string;
  name: string;
  kapitel: number;
}

export interface NotizReaktion {
  emoji: string;
  anzahl: number;
  ich: boolean;
}

export interface NotizKommentar {
  id: string;
  text: string;
  erstellt_am: string;
  von_id: string;
  von_name: string;
}

export interface FreundGelesenesKapitel {
  osis: string;
  kapitel: number;
  gelesen_am: string;
  foto_id: string | null;
}

export interface FreundNotiz {
  id: string;
  osis: string;
  kapitel: number;
  text: string;
  erstellt_am: string;
  reaktionen: NotizReaktion[];
  kommentare: NotizKommentar[];
}

/** Ein Eintrag im zusammengefassten Foto-Feed ueber alle Freunde hinweg. */
export interface FreundeFotoFeedEintrag {
  osis: string;
  kapitel: number;
  gelesen_am: string;
  foto_id: string;
  owner_id: string;
  owner_name: string;
}

export interface FotoAnsicht {
  id: string;
  name: string;
  gesehen_am: string;
}

export interface FotoReaktion {
  id: string;
  name: string;
  emoji: string;
}

export interface FotoEmpfaengerInfo {
  alle: boolean;
  empfaenger: { id: string; name: string }[];
}
