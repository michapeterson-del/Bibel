import { useRef, useState } from "react";
import { komprimiereBild } from "../lib/bildKompression";
import { useModalClose } from "../lib/useModalClose";
import Glyph from "./Glyphs";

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
  const { schliesst, requestClose } = useModalClose(onClose);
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
      requestClose();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht gespeichert werden.");
      setLaedt(false);
    }
  }

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={laedt ? undefined : requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <Glyph name="camera" size={20} /> Foto für deine Serie
          </h3>
          {!laedt && (
            <button className="icon-btn" onClick={requestClose} aria-label="Abbrechen">
              <Glyph name="close" size={18} />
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
            {fehler && <p style={{ color: "var(--fehler-fg)", marginBottom: 8 }}>{fehler}</p>}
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
            {fehler && <p style={{ color: "var(--fehler-fg)", marginBottom: 8 }}>{fehler}</p>}
            <button className="btn" style={{ width: "100%" }} onClick={() => inputRef.current?.click()}>
              Kamera öffnen
            </button>
          </>
        )}
      </div>
    </div>
  );
}
