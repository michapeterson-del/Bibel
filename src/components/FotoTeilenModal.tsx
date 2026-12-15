import { useRef, useState } from "react";
import { komprimiereBild } from "../lib/bildKompression";
import { fotoHochladen, kapitelGelesenMelden } from "../lib/db/freundeApi";

export default function FotoTeilenModal({
  bookName,
  chapter,
  osis,
  onClose,
}: {
  bookName: string;
  chapter: number;
  osis: string;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [vorschau, setVorschau] = useState<string | null>(null);
  const [bildBase64, setBildBase64] = useState<string | null>(null);
  const [benachrichtigen, setBenachrichtigen] = useState(true);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const [fertig, setFertig] = useState(false);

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

  async function teilen() {
    if (!bildBase64) return;
    setLaedt(true);
    setFehler("");
    try {
      const fotoId = await fotoHochladen(osis, chapter, bildBase64, benachrichtigen);
      await kapitelGelesenMelden(osis, chapter, true, fotoId);
      setFertig(true);
      setTimeout(onClose, 1200);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht geteilt werden.");
      setLaedt(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={laedt ? undefined : onClose}>
      <div className="modal-sheet card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>📷 Foto teilen</h3>
          {!laedt && (
            <button className="icon-btn" onClick={onClose} aria-label="Abbrechen">
              ✕
            </button>
          )}
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
          {bookName} {chapter} – dieses Foto sehen nur deine Freunde.
        </p>

        {fertig ? (
          <p style={{ fontWeight: 600 }}>✓ Geteilt!</p>
        ) : (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={dateiGewaehlt}
              style={{ display: "none" }}
            />

            {vorschau ? (
              <>
                <img
                  src={vorschau}
                  alt="Vorschau"
                  style={{ width: "100%", borderRadius: 12, marginBottom: 10, maxHeight: 320, objectFit: "cover" }}
                />
                <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, fontSize: "0.88rem" }}>
                  <input
                    type="checkbox"
                    checked={benachrichtigen}
                    onChange={(e) => setBenachrichtigen(e.target.checked)}
                    disabled={laedt}
                  />
                  🔔 Freunde benachrichtigen
                </label>
                {fehler && <p style={{ color: "var(--lila-fg)", marginBottom: 8 }}>{fehler}</p>}
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="chip" onClick={() => inputRef.current?.click()} disabled={laedt}>
                    Neues Foto
                  </button>
                  <button className="btn" style={{ flex: 1 }} onClick={teilen} disabled={laedt}>
                    {laedt ? "Teilt…" : "Teilen"}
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
          </>
        )}
      </div>
    </div>
  );
}
