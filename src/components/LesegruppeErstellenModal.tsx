import { useState } from "react";
import { useModalClose } from "../lib/useModalClose";
import { lesegruppeErstellen } from "../lib/db/freundeApi";
import Glyph from "./Glyphs";
import type { FreundesListeEintrag, LesegruppeEintrag } from "../types";

interface Props {
  freunde: FreundesListeEintrag[];
  onClose: () => void;
  onErstellt: (gruppe: LesegruppeEintrag) => void;
}

/** Modal zum Anlegen einer echten Lesegruppe: Name + Auswahl aus den
 * eigenen Freunden. Im Unterschied zur rein lokalen "Gruppe" beim
 * Foto-Teilen entsteht hier ein serverseitiger Datensatz, den alle
 * hinzugefuegten Mitglieder sehen. */
export default function LesegruppeErstellenModal({ freunde, onClose, onErstellt }: Props) {
  const { schliesst, requestClose } = useModalClose(onClose);
  const [name, setName] = useState("");
  const [ausgewaehlt, setAusgewaehlt] = useState<Set<string>>(new Set());
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");

  function umschalten(id: string) {
    setAusgewaehlt((prev) => {
      const naechste = new Set(prev);
      if (naechste.has(id)) naechste.delete(id);
      else naechste.add(id);
      return naechste;
    });
  }

  async function erstellen() {
    if (!name.trim()) {
      setFehler("Bitte einen Namen für die Gruppe eingeben.");
      return;
    }
    setLaedt(true);
    setFehler("");
    try {
      const gruppe = await lesegruppeErstellen(name.trim(), [...ausgewaehlt]);
      onErstellt(gruppe);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Gruppe konnte nicht erstellt werden.");
      setLaedt(false);
    }
  }

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={laedt ? undefined : requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>Lesegruppe erstellen</h3>
          {!laedt && (
            <button className="icon-btn" onClick={requestClose} aria-label="Abbrechen">
              <Glyph name="close" size={18} />
            </button>
          )}
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
          Alle Mitglieder sehen sich gegenseitig und einen gemeinsamen Foto-Feed – unabhängig davon, ob
          sie auch direkt miteinander befreundet sind.
        </p>
        <input
          type="text"
          placeholder="Name der Gruppe (z.B. Bibelkreis)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={laedt}
          style={{ marginBottom: 10 }}
        />
        <p style={{ fontWeight: 600, fontSize: "0.88rem", marginBottom: 6 }}>Freunde hinzufügen</p>
        {freunde.length === 0 && (
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
            Noch keine Freunde verbunden – du kannst die Gruppe trotzdem anlegen und später Mitglieder
            hinzufügen.
          </p>
        )}
        {freunde.map((f) => (
          <label key={f.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: "0.9rem" }}>
            <input
              type="checkbox"
              checked={ausgewaehlt.has(f.id)}
              onChange={() => umschalten(f.id)}
              disabled={laedt}
            />
            {f.name}
          </label>
        ))}
        {fehler && <p style={{ color: "var(--fehler-fg)", marginTop: 8, marginBottom: 0 }}>{fehler}</p>}
        <button data-fortschritt="" className="btn" style={{ width: "100%", marginTop: 14 }} onClick={erstellen} disabled={laedt}>
          {laedt ? "Erstellt…" : "Gruppe erstellen"}
        </button>
      </div>
    </div>
  );
}
