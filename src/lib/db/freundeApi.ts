// Freunde-Space: eigenes Konto (Name + Einladungscode, kein Passwort) wird
// lokal gespeichert (kvGet/kvSet, wie die uebrigen Einstellungen). Der Server
// speichert nur: Name, Einladungscode, wer mit wem befreundet ist, welche
// Kapitel gelesen wurden und bewusst geteilte Notizen (osis/kapitel/text) -
// niemals die privaten Stille-Zeit-Felder.
import type {
  FotoAnsicht,
  FotoEmpfaengerInfo,
  FotoReaktion,
  FreundeFotoFeedEintrag,
  FreundesListeEintrag,
  FreundesSucheEintrag,
  FreundGelesenesKapitel,
  FreundNotiz,
  GruppenExtras,
  LesegruppeDetail,
  LesegruppeEintrag,
  MeinFreundeKonto,
  WochenRanglistenEintrag,
} from "../../types";
import { datumLokal, kvGet, kvSet } from "./userDb";

const KV_SCHLUESSEL = "freunde_konto";

export async function getMeinFreundeKonto(): Promise<MeinFreundeKonto | undefined> {
  return kvGet<MeinFreundeKonto>(KV_SCHLUESSEL);
}

async function speichereMeinFreundeKonto(konto: MeinFreundeKonto): Promise<void> {
  await kvSet(KV_SCHLUESSEL, konto);
}

async function leseFehler(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try {
    const json = JSON.parse(text);
    return json?.error || text || `Fehler ${res.status}`;
  } catch {
    return text || `Fehler ${res.status}`;
  }
}

export async function kontoErstellen(name: string): Promise<MeinFreundeKonto> {
  const res = await fetch("/api/freunde/konto", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
  const konto = (await res.json()) as MeinFreundeKonto;
  await speichereMeinFreundeKonto(konto);
  return konto;
}

export async function mitFreundVerbinden(code: string): Promise<{ id: string; name: string }> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Konto anlegen.");
  const res = await fetch("/api/freunde/verbinden", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, code }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
  return res.json();
}

export async function freundeSuchen(name: string): Promise<FreundesSucheEintrag[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein || !name.trim()) return [];
  const res = await fetch(
    `/api/freunde/suche?nutzerId=${encodeURIComponent(mein.id)}&q=${encodeURIComponent(name.trim())}`
  );
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { ergebnisse: FreundesSucheEintrag[] };
  return data.ergebnisse;
}

export async function anfrageSenden(zielId: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Freunde-Konto anlegen.");
  const res = await fetch("/api/freunde/anfrage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, zielId }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

export async function anfrageListe(): Promise<FreundesSucheEintrag[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(`/api/freunde/anfragen?nutzerId=${encodeURIComponent(mein.id)}`);
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { anfragen: FreundesSucheEintrag[] };
  return data.anfragen;
}

export async function anfrageAnnehmen(vonId: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Freunde-Konto anlegen.");
  const res = await fetch("/api/freunde/anfrage-annehmen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, vonId }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

export async function anfrageAblehnen(vonId: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Freunde-Konto anlegen.");
  const res = await fetch("/api/freunde/anfrage-ablehnen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, vonId }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

export async function freundeListe(): Promise<FreundesListeEintrag[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(`/api/freunde/liste?nutzerId=${encodeURIComponent(mein.id)}`);
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { freunde: FreundesListeEintrag[] };
  return data.freunde;
}

export async function streakMelden(streakTage: number, sichtbar: boolean): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return;
  await fetch("/api/freunde/streak-melden", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, streakTage, sichtbar }),
  });
}

export async function freundFortschritt(freundId: string): Promise<FreundGelesenesKapitel[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(
    `/api/freunde/fortschritt?nutzerId=${encodeURIComponent(mein.id)}&freundId=${encodeURIComponent(freundId)}`
  );
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { gelesen: FreundGelesenesKapitel[] };
  return data.gelesen;
}

export function freundFotoUrl(nutzerId: string, freundId: string, fotoId: string): string {
  return `/api/freunde/foto?nutzerId=${encodeURIComponent(nutzerId)}&freundId=${encodeURIComponent(freundId)}&fotoId=${encodeURIComponent(fotoId)}`;
}

/** Zusammengefasster Foto-Feed ueber alle Freunde hinweg, statt jeden
 * einzeln aufsuchen zu muessen - neueste zuerst. */
export async function freundeFotosListe(): Promise<FreundeFotoFeedEintrag[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(`/api/freunde/freunde-fotos?nutzerId=${encodeURIComponent(mein.id)}`);
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { fotos: FreundeFotoFeedEintrag[] };
  return data.fotos;
}

// ---------- Lesegruppen: echter gemeinsamer Raum (Server), nicht zu
// verwechseln mit der rein lokalen "Gruppe" weiter unten (nur eine
// gespeicherte Freundesauswahl fuers Foto-Teilen auf diesem Geraet). ----

export async function lesegruppeErstellen(name: string, mitgliederIds: string[]): Promise<LesegruppeEintrag> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch("/api/freunde/lesegruppe-erstellen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, name, mitgliederIds }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { id: string; name: string };
  return { id: data.id, name: data.name, mitgliederAnzahl: mitgliederIds.length + 1 };
}

export async function lesegruppenListe(): Promise<LesegruppeEintrag[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(`/api/freunde/lesegruppen?nutzerId=${encodeURIComponent(mein.id)}`);
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { gruppen: LesegruppeEintrag[] };
  return data.gruppen;
}

export async function lesegruppeDetails(gruppeId: string): Promise<LesegruppeDetail> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch(
    `/api/freunde/lesegruppe?nutzerId=${encodeURIComponent(mein.id)}&gruppeId=${encodeURIComponent(gruppeId)}`
  );
  if (!res.ok) throw new Error(await leseFehler(res));
  return res.json();
}

export async function lesegruppeMitgliedHinzufuegen(gruppeId: string, mitgliedId: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch("/api/freunde/lesegruppe-mitglied", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, gruppeId, mitgliedId }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

export async function lesegruppeVerlassen(gruppeId: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return;
  await fetch("/api/freunde/lesegruppe-verlassen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, gruppeId }),
  });
}

/** Eigene gelesene Kapitel inkl. eigener Fotos - fuer die "Meine Fotos"-
 * Ansicht im Freunde-Bereich (ohne Freundschaft noetig, es sind ja die
 * eigenen Daten). */
export async function meinFortschritt(): Promise<FreundGelesenesKapitel[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(`/api/freunde/mein-fortschritt?nutzerId=${encodeURIComponent(mein.id)}`);
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { gelesen: FreundGelesenesKapitel[] };
  return data.gelesen;
}

export function meinFotoUrl(fotoId: string, nutzerId: string): string {
  return `/api/freunde/mein-foto?nutzerId=${encodeURIComponent(nutzerId)}&fotoId=${encodeURIComponent(fotoId)}`;
}

export async function freundNotizen(freundId: string): Promise<FreundNotiz[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(
    `/api/freunde/notizen?nutzerId=${encodeURIComponent(mein.id)}&freundId=${encodeURIComponent(freundId)}`
  );
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { notizen: FreundNotiz[] };
  return data.notizen;
}

/** Fire-and-forget: wird z.B. beim "Als gelesen markieren" im Lese-Bildschirm
 * aufgerufen. Ohne Freunde-Konto passiert einfach nichts (kein Fehler). */
export async function kapitelGelesenMelden(
  osis: string,
  kapitel: number,
  gelesen: boolean,
  fotoId?: string
): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return;
  try {
    await fetch("/api/freunde/kapitel-gelesen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nutzerId: mein.id, osis, kapitel, gelesen, fotoId, datum: datumLokal() }),
    });
  } catch {
    // Melden an den Freunde-Space ist nur eine Zusatzfunktion - bei Fehler
    // (z.B. kein Netz) bleibt das lokale "gelesen" trotzdem gesetzt.
  }
}

/** Laedt ein (bereits clientseitig komprimiertes) Foto als Beweis fuer die
 * Streak hoch, oder ein frei geteiltes Foto. Wirft bei Fehler - anders als
 * kapitelGelesenMelden ist das Foto hier Pflicht, ein stiller Fehlschlag
 * waere irritierend. `benachrichtigen` loest (falls der Nutzer Push erlaubt
 * hat) eine Benachrichtigung bei allen Freunden aus. */
export async function fotoHochladen(
  osis: string,
  kapitel: number,
  bildBase64: string,
  benachrichtigen = false,
  empfaengerIds?: string[]
): Promise<string> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Freunde-Konto anlegen.");
  const res = await fetch("/api/freunde/foto", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, osis, kapitel, bildBase64, benachrichtigen, empfaengerIds }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { id: string };
  return data.id;
}

/** Fire-and-forget wie kapitelGelesenMelden: wird beim Oeffnen eines Fotos
 * in der Story-Ansicht aufgerufen, damit der Besitzer sehen kann, wer es
 * sich schon angesehen hat. Eigene Fotos zaehlen serverseitig nicht als
 * "angesehen". */
export async function fotoAngesehenMelden(fotoId: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return;
  try {
    await fetch("/api/freunde/foto-angesehen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nutzerId: mein.id, fotoId }),
    });
  } catch {
    // nur fuer die "Gesehen von"-Anzeige - bei Fehler (z.B. kein Netz)
    // einfach schweigen.
  }
}

/** Nur fuer eigene Fotos: wer hat es sich angesehen. */
export async function fotoAnsichtenListe(fotoId: string): Promise<FotoAnsicht[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(
    `/api/freunde/foto-ansichten?nutzerId=${encodeURIComponent(mein.id)}&fotoId=${encodeURIComponent(fotoId)}`
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { ansichten: FotoAnsicht[] };
  return data.ansichten;
}

/** Nur fuer eigene Fotos: an wen geteilt ("alle" oder bestimmte Freunde). */
export async function fotoEmpfaengerListe(fotoId: string): Promise<FotoEmpfaengerInfo> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return { alle: true, empfaenger: [] };
  const res = await fetch(
    `/api/freunde/foto-empfaenger-liste?nutzerId=${encodeURIComponent(mein.id)}&fotoId=${encodeURIComponent(fotoId)}`
  );
  if (!res.ok) return { alle: true, empfaenger: [] };
  return (await res.json()) as FotoEmpfaengerInfo;
}

/** Setzt/aendert die eigene Reaktion auf ein Foto; leerer String entfernt sie
 * wieder (Toggle beim erneuten Antippen desselben Emoji uebernimmt die
 * aufrufende Stelle). */
export async function fotoReaktionSetzen(fotoId: string, emoji: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return;
  await fetch("/api/freunde/foto-reaktion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, fotoId, emoji }),
  });
}

export async function fotoReaktionenListe(fotoId: string): Promise<FotoReaktion[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(
    `/api/freunde/foto-reaktionen?nutzerId=${encodeURIComponent(mein.id)}&fotoId=${encodeURIComponent(fotoId)}`
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { reaktionen: FotoReaktion[] };
  return data.reaktionen;
}

/** Loescht ein eigenes Foto unwiderruflich. Das Kapitel bleibt als gelesen
 * markiert, nur das Foto dazu verschwindet. */
export async function fotoLoeschen(fotoId: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein eigenes Freunde-Konto.");
  const res = await fetch("/api/freunde/foto-loeschen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, fotoId }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

function urlBase64ZuUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rohdaten = window.atob(base64);
  const ausgabe = new Uint8Array(rohdaten.length);
  for (let i = 0; i < rohdaten.length; ++i) ausgabe[i] = rohdaten.charCodeAt(i);
  return ausgabe;
}

/** Taegliche Lese-Erinnerung per Push (null = aus). Der Server schickt sie
 * nur, wenn an dem Tag noch kein Kapitel abgehakt wurde. */
export async function erinnerungSetzen(zeit: string | null): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Für Erinnerungen brauchst du ein Freunde-Konto (Freunde-Tab).");
  const res = await fetch("/api/freunde/erinnerung", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, zeit, zeitzone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

/** Fragt die Benachrichtigungs-Erlaubnis ab und abonniert Web-Push fuer
 * dieses Geraet. Gibt true zurueck, wenn danach aktiv benachrichtigt wird. */
export async function benachrichtigungenAktivieren(): Promise<boolean> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Freunde-Konto anlegen.");
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Push-Benachrichtigungen werden auf diesem Geraet/Browser nicht unterstuetzt.");
  }
  const keyRes = await fetch("/api/freunde/vapid-public-key");
  if (!keyRes.ok) throw new Error(await leseFehler(keyRes));
  const { key, aktiv } = (await keyRes.json()) as { key: string; aktiv: boolean };
  if (!aktiv || !key) throw new Error("Push ist serverseitig noch nicht eingerichtet.");

  const erlaubnis = await Notification.requestPermission();
  if (erlaubnis !== "granted") return false;

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ZuUint8Array(key) as BufferSource,
    });
  }
  const res = await fetch("/api/freunde/push-abo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, subscription: subscription.toJSON() }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
  return true;
}

export async function meineGeteiltenNotizen(): Promise<FreundNotiz[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(`/api/freunde/meine-notizen?nutzerId=${encodeURIComponent(mein.id)}`);
  if (!res.ok) throw new Error(await leseFehler(res));
  return ((await res.json()) as { notizen: FreundNotiz[] }).notizen;
}

export const NOTIZ_REAKTIONEN = ["🙏", "❤️", "💡", "🙌", "Amen"] as const;

export async function notizReaktionSetzen(notizId: string, emoji: string | null): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch("/api/freunde/notiz-reaktion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, notizId, emoji }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

export async function notizKommentieren(notizId: string, text: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch("/api/freunde/notiz-kommentar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, notizId, text }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

/** Montag 00:00 Uhr dieser Woche in lokaler Zeit */
export function wochenBeginn(jetzt = new Date()): Date {
  const d = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export async function wochenRangliste(): Promise<WochenRanglistenEintrag[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(
    `/api/freunde/wochen-rangliste?nutzerId=${encodeURIComponent(mein.id)}&seit=${encodeURIComponent(wochenBeginn().toISOString())}`
  );
  if (!res.ok) throw new Error(await leseFehler(res));
  return ((await res.json()) as { rangliste: WochenRanglistenEintrag[] }).rangliste;
}

export async function lesegruppePlanSetzen(gruppeId: string, planId: string | null, planTitel = ""): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch("/api/freunde/lesegruppe-plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, gruppeId, planId, start: datumLokal(), planTitel }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

/** Gemeinsame Serie: aufeinanderfolgende Tage, an denen beide gelesen haben.
 * Heute zaehlt mit, wenn beide schon gelesen haben - sonst endet die Serie
 * erst, wenn auch gestern fehlt (heute ist ja noch Zeit). */
export function gemeinsameSerie(tage: string[]): { tage: number; heuteGeschafft: boolean } {
  const set = new Set(tage);
  const d = new Date();
  const heuteGeschafft = set.has(datumLokal(d));
  if (!heuteGeschafft) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(datumLokal(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return { tage: n, heuteGeschafft };
}

export async function gruppeExtras(gruppeId: string): Promise<GruppenExtras> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch(
    `/api/freunde/gruppe-extras?nutzerId=${encodeURIComponent(mein.id)}&gruppeId=${encodeURIComponent(gruppeId)}`
  );
  if (!res.ok) throw new Error(await leseFehler(res));
  return res.json();
}

/** Gemeinsamer Aufruf fuer Gebet/Fragen/Vers-der-Woche-Aktionen in Lesegruppen */
export async function gruppeAktion(
  pfad:
    | "gruppe-gebet"
    | "gruppe-gebet-beten"
    | "gruppe-gebet-erhoert"
    | "gruppe-frage"
    | "gruppe-antwort"
    | "gruppe-eintrag-loeschen"
    | "gruppe-vers"
    | "gruppe-vers-gelernt",
  daten: Record<string, unknown>
): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Kein Freunde-Konto");
  const res = await fetch(`/api/freunde/${pfad}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, ...daten }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

export async function notizTeilen(osis: string, kapitel: number, text: string): Promise<void> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Freunde-Konto anlegen.");
  const res = await fetch("/api/freunde/notiz", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, osis, kapitel, text }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
}

// ---------- Gruppen beim Teilen (nur lokal, keine Serverdaten) ----------
// Eine "Gruppe" ist nur eine bequeme, auf diesem Geraet gespeicherte
// Vorauswahl von Freunde-IDs fuer "An wen teilen?" - keine eigene Serverseite
// noetig, da nur die ausgewaehlten IDs beim Teilen selbst mitgeschickt werden.
const GRUPPEN_SCHLUESSEL = "freunde_gruppen";

export async function gruppenListe(): Promise<Record<string, string[]>> {
  return (await kvGet<Record<string, string[]>>(GRUPPEN_SCHLUESSEL)) ?? {};
}

export async function gruppeSpeichern(name: string, freundIds: string[]): Promise<void> {
  const gruppen = await gruppenListe();
  gruppen[name] = freundIds;
  await kvSet(GRUPPEN_SCHLUESSEL, gruppen);
}

export async function gruppeLoeschen(name: string): Promise<void> {
  const gruppen = await gruppenListe();
  delete gruppen[name];
  await kvSet(GRUPPEN_SCHLUESSEL, gruppen);
}
