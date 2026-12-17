/** Verkleinert ein aufgenommenes/gewaehltes Foto auf eine fuer den Freunde-
 * Space angemessene Groesse, bevor es als Base64 hochgeladen wird. */
export async function komprimiereBild(datei: File): Promise<string> {
  const bitmap = await createImageBitmap(datei);
  const MAX = 1000;
  const skala = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const breite = Math.round(bitmap.width * skala);
  const hoehe = Math.round(bitmap.height * skala);
  const canvas = document.createElement("canvas");
  canvas.width = breite;
  canvas.height = hoehe;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nicht verfügbar");
  ctx.drawImage(bitmap, 0, 0, breite, hoehe);
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Komprimierung fehlgeschlagen"))), "image/jpeg", 0.72)
  );
  const buffer = await blob.arrayBuffer();
  return bufferZuBase64(buffer);
}

export function bufferZuBase64(buffer: ArrayBuffer): string {
  let binaer = "";
  const bytes = new Uint8Array(buffer);
  const chunkGroesse = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkGroesse) {
    binaer += String.fromCharCode(...bytes.subarray(i, i + chunkGroesse));
  }
  return btoa(binaer);
}
