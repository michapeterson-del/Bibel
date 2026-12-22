import { kvGet, kvSet } from "./db/userDb";

/** Private Gebetsliste - nur lokal auf dem Geraet, wie Stille Zeit. */
export interface Gebetsanliegen {
  id: string;
  text: string;
  erstellt_am: string;
  erhoert_am?: string;
  erhoert_notiz?: string;
}

const SCHLUESSEL = "gebetsliste";

export async function gebeteLaden(): Promise<Gebetsanliegen[]> {
  return (await kvGet<Gebetsanliegen[]>(SCHLUESSEL)) ?? [];
}

async function speichern(liste: Gebetsanliegen[]) {
  await kvSet(SCHLUESSEL, liste);
  return liste;
}

export async function gebetHinzufuegen(text: string): Promise<Gebetsanliegen[]> {
  const liste = await gebeteLaden();
  return speichern([{ id: crypto.randomUUID(), text, erstellt_am: new Date().toISOString() }, ...liste]);
}

export async function gebetErhoert(id: string, notiz: string): Promise<Gebetsanliegen[]> {
  const liste = await gebeteLaden();
  return speichern(
    liste.map((g) => (g.id === id ? { ...g, erhoert_am: new Date().toISOString(), erhoert_notiz: notiz || undefined } : g))
  );
}

export async function gebetWiederOeffnen(id: string): Promise<Gebetsanliegen[]> {
  const liste = await gebeteLaden();
  return speichern(liste.map((g) => (g.id === id ? { id: g.id, text: g.text, erstellt_am: g.erstellt_am } : g)));
}

export async function gebetLoeschen(id: string): Promise<Gebetsanliegen[]> {
  return speichern((await gebeteLaden()).filter((g) => g.id !== id));
}
