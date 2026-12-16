import { useRef } from "react";
import { useModalClose } from "../lib/useModalClose";
import { useConfirmContext } from "../lib/ConfirmContext";

/** Rendert nichts, solange niemand useConfirm() aufgerufen hat - liest den
 * Zustand zentral aus ConfirmContext, genau wie VerseDetailModal. Einmal in
 * Layout.tsx eingebunden, deckt das jede Stelle in der App ab. */
export default function ConfirmModal() {
  const { anfrage, bestaetigen, abbrechen } = useConfirmContext();
  // useModalClose feuert nur EINEN Callback nach der Schliessen-Animation -
  // welcher der beiden Ausgaenge (bestaetigt/abgebrochen) das sein soll,
  // merkt sich dieser Ref, damit beide Buttons dieselbe sanfte Animation
  // durchlaufen statt der Bestaetigen-Button das Modal abrupt verschwinden
  // zu lassen.
  const ausgangRef = useRef<"bestaetigen" | "abbrechen">("abbrechen");
  const { schliesst, requestClose } = useModalClose(() => {
    if (ausgangRef.current === "bestaetigen") bestaetigen();
    else abbrechen();
  });

  if (!anfrage) return null;

  function schliesseMit(ausgang: "bestaetigen" | "abbrechen") {
    ausgangRef.current = ausgang;
    requestClose();
  }

  return (
    <div className={`modal-overlay confirm-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={() => schliesseMit("abbrechen")}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        {anfrage.title && <h3 style={{ marginTop: 0 }}>{anfrage.title}</h3>}
        <p style={{ margin: anfrage.title ? 0 : "0 0 4px" }}>{anfrage.message}</p>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button className="btn secondary" style={{ flex: 1 }} onClick={() => schliesseMit("abbrechen")}>
            {anfrage.cancelLabel ?? "Abbrechen"}
          </button>
          <button
            className="btn"
            style={{ flex: 1, ...(anfrage.destructive ? { background: "var(--fehler-fg)", color: "var(--fehler-bg)" } : {}) }}
            onClick={() => schliesseMit("bestaetigen")}
          >
            {anfrage.confirmLabel ?? "Bestätigen"}
          </button>
        </div>
      </div>
    </div>
  );
}
