import type { Person } from "../lib/personen";
import { useModalClose } from "../lib/useModalClose";
import Glyph from "./Glyphs";

export default function PersonModal({ person, onClose }: { person: Person; onClose: () => void }) {
  const { schliesst, requestClose } = useModalClose(onClose);
  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)" }}>Wer ist das?</p>
            <h3 style={{ margin: "2px 0 0" }}>{person.name}</h3>
          </div>
          <button className="icon-btn" onClick={requestClose} aria-label="Schließen">
            <Glyph name="close" size={18} />
          </button>
        </div>
        <p style={{ margin: "10px 0 6px", fontWeight: 600 }}>{person.rolle}</p>
        <p style={{ margin: 0, lineHeight: 1.5 }}>{person.info}</p>
        {person.stellen && (
          <p style={{ margin: "10px 0 0", fontSize: "0.88rem", color: "var(--text-muted)" }}>
            <strong>Mehr lesen:</strong> {person.stellen}
          </p>
        )}
      </div>
    </div>
  );
}
