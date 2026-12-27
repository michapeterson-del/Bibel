import { useState } from "react";
import { notizTeilen } from "../lib/db/freundeApi";
import { useModalClose } from "../lib/useModalClose";
import Glyph from "./Glyphs";

export default function FreundeNotizModal({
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
  const { schliesst, requestClose } = useModalClose(onClose);
  const [text, setText] = useState("");
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const [fertig, setFertig] = useState(false);

  async function teilen() {
    if (!text.trim()) {
      setFehler("Bitte kurz schreiben, was du teilen möchtest.");
      return;
    }
    setLaedt(true);
    setFehler("");
    try {
      await notizTeilen(osis, chapter, text.trim());
      setFertig(true);
      setTimeout(requestClose, 1200);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht geteilt werden.");
    } finally {
      setLaedt(false);
    }
  }

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>Mit Freunden teilen</h3>
          <button className="icon-btn" onClick={requestClose} aria-label="Abbrechen">
            <Glyph name="close" size={18} />
          </button>
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
          {bookName} {chapter} – diese Notiz sehen nur deine Freunde, sonst niemand. Deine privaten
          Stille-Zeit-Einträge sind davon komplett getrennt und bleiben nur auf deinem Gerät.
        </p>
        {fertig ? (
          <p style={{ fontWeight: 600 }}>✓ Geteilt!</p>
        ) : (
          <>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder="Was ist dir beim Lesen aufgefallen?"
              style={{ width: "100%", resize: "vertical", marginBottom: 10 }}
              autoFocus
            />
            {fehler && <p style={{ color: "var(--fehler-fg)", marginBottom: 8 }}>{fehler}</p>}
            <button data-fortschritt="" className="btn" style={{ width: "100%" }} onClick={teilen} disabled={laedt}>
              {laedt ? "Teilt…" : "Teilen"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
