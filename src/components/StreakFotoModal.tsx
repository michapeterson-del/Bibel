import { useRef, useState } from "react";

export default function StreakFotoModal({
  bookName,
  chapter,
  onBestaetigt,
  onClose,
}: {
  bookName: string;
  chapter: number;
  onBestaetigt: (bildBase64: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [vorschau, setVorschau] = useState<string | null>(null);
  const [bildBase64, setBildBase64] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");

  async function dateiGewaehlt(e: React.ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0];
    e.target.value = "";
    if (!datei) return;
    setFehler("");
    try {
      const komprimiert = await komprimiereBild(datei);
      setBildBase64(komprimiert);
      setVorschau(`data:image/jpeg;base64,${komprimiert}`);
    } catch {
      setFehler("Foto konnte nicht verarbeitet werden.");
    }
  }

  async function bestaetigen() {
    if (!bildBase64) return;
    setLaedt(true);
    setFehler("");
    try {
      await onBestaetigt(bildBase64);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht gespeichert werden.");
      setLaedt(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={laedt ? undefined : onClose}>
      <div className="modal-sheet card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>📸 Foto für deine Serie</h3>
          {!laedt && (
            <button className="icon-btn" onClick={onClose} aria-label="Abbrechen">
              ✕
            </button>
          )}
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
          {bookName} {chapter} – ein kurzer Schnappschuss als Beweis, dass du wirklich gelesen hast.
          Deine Freunde sehen dieses Foto. Ohne Foto zählt das Kapitel nicht für deine Serie.
        </p>

        <input ref={inputRef} type="file" accept="image/*" capture="user" onChange={dateiGewaehlt} style={{ display: "none" }} />

        {vorschau ? (
          <>
            <img
              src={vorschau}
              alt="Vorschau"
              style={{ width: "100%", borderRadius: 12, marginBottom: 10, maxHeight: 320, objectFit: "cover" }}
            />
            {fehler && <p style={{ color: "var(--lila-fg)", marginBottom: 8 }}>{fehler}</p>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="chip" onClick={() => inputRef.current?.click()} disabled={laedt}>
                Neues Foto
              </button>
              <button className="btn" style={{ flex: 1 }} onClick={bestaetigen} disabled={laedt}>
                {laedt ? "Speichert…" : "Teilen & Kapitel abschließen"}
              </button>
            </div>
          </>
        ) : (
          <>
            {fehler && <p style={{ color: "var(--lila-fg)", marginBottom: 8 }}>{fehler}</p>}
            <button className="btn" style={{ width: "100%" }} onClick={() => inputRef.current?.click()}>
              Kamera öffnen
            </button>
          </>
        )}
      </div>
    </div>
  );
}

async function komprimiereBild(datei: File): Promise<string> {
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

function bufferZuBase64(buffer: ArrayBuffer): string {
  let binaer = "";
  const bytes = new Uint8Array(buffer);
  const chunkGroesse = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkGroesse) {
    binaer += String.fromCharCode(...bytes.subarray(i, i + chunkGroesse));
  }
  return btoa(binaer);
}
