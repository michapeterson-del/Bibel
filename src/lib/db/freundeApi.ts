// Freunde-Space: eigenes Konto (Name + Einladungscode, kein Passwort) wird
// lokal gespeichert (kvGet/kvSet, wie die uebrigen Einstellungen). Der Server
// speichert nur: Name, Einladungscode, wer mit wem befreundet ist, welche
// Kapitel gelesen wurden und bewusst geteilte Notizen (osis/kapitel/text) -
// niemals die privaten Stille-Zeit-Felder.
import type {
  FreundesListeEintrag,
  FreundGelesenesKapitel,
  FreundNotiz,
  MeinFreundeKonto,
} from "../../types";
import { kvGet, kvSet } from "./userDb";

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

export async function freundeListe(): Promise<FreundesListeEintrag[]> {
  const mein = await getMeinFreundeKonto();
  if (!mein) return [];
  const res = await fetch(`/api/freunde/liste?nutzerId=${encodeURIComponent(mein.id)}`);
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { freunde: FreundesListeEintrag[] };
  return data.freunde;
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
      body: JSON.stringify({ nutzerId: mein.id, osis, kapitel, gelesen, fotoId }),
    });
  } catch {
    // Melden an den Freunde-Space ist nur eine Zusatzfunktion - bei Fehler
    // (z.B. kein Netz) bleibt das lokale "gelesen" trotzdem gesetzt.
  }
}

/** Laedt ein (bereits clientseitig komprimiertes) Foto als Beweis fuer die
 * Streak hoch. Wirft bei Fehler - anders als kapitelGelesenMelden ist das
 * Foto hier Pflicht, ein stiller Fehlschlag waere irritierend. */
export async function fotoHochladen(osis: string, kapitel: number, bildBase64: string): Promise<string> {
  const mein = await getMeinFreundeKonto();
  if (!mein) throw new Error("Erst ein eigenes Freunde-Konto anlegen.");
  const res = await fetch("/api/freunde/foto", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nutzerId: mein.id, osis, kapitel, bildBase64 }),
  });
  if (!res.ok) throw new Error(await leseFehler(res));
  const data = (await res.json()) as { id: string };
  return data.id;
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
