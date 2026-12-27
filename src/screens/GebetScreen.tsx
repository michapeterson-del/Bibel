import { useEffect, useState } from "react";
import {
  gebetErhoert,
  gebetHinzufuegen,
  gebetLoeschen,
  gebeteLaden,
  gebetWiederOeffnen,
  type Gebetsanliegen,
} from "../lib/gebet";
import { useConfirm } from "../lib/ConfirmContext";
import Header from "../components/Header";
import Glyph from "../components/Glyphs";

const datum = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });

export default function GebetScreen() {
  const confirm = useConfirm();
  const [liste, setListe] = useState<Gebetsanliegen[]>([]);
  const [neu, setNeu] = useState("");
  const [ansicht, setAnsicht] = useState<"offen" | "erhoert">("offen");
  const [erhoertId, setErhoertId] = useState<string | null>(null);
  const [erhoertNotiz, setErhoertNotiz] = useState("");

  useEffect(() => {
    gebeteLaden().then(setListe);
  }, []);

  const offen = liste.filter((g) => !g.erhoert_am);
  const erhoert = liste.filter((g) => g.erhoert_am).sort((a, b) => (a.erhoert_am! < b.erhoert_am! ? 1 : -1));

  async function hinzufuegen() {
    if (!neu.trim()) return;
    setListe(await gebetHinzufuegen(neu.trim()));
    setNeu("");
    setAnsicht("offen");
  }

  async function alsErhoert(id: string) {
    setListe(await gebetErhoert(id, erhoertNotiz.trim()));
    setErhoertId(null);
    setErhoertNotiz("");
  }

  async function loeschen(id: string) {
    if (!(await confirm("Dieses Anliegen löschen?", { destructive: true, confirmLabel: "Löschen" }))) return;
    setListe(await gebetLoeschen(id));
  }

  return (
    <div>
      <Header title="Gebetsliste" onBack />
      <p style={{ color: "var(--text-muted)", marginTop: 0, fontSize: "0.9rem" }}>
        Schreib auf, wofür du betest. Wenn Gott antwortet, markiere es als erhört – mit der Zeit siehst du, wie viel
        passiert ist. Nur für dich, bleibt auf deinem Gerät.
      </p>

      <div className="card" style={{ marginBottom: 14 }}>
        <textarea value={neu} onChange={(e) => setNeu(e.target.value)} rows={2} placeholder="Neues Anliegen…" style={{ width: "100%", resize: "vertical" }} />
        <button className="btn" style={{ width: "100%", marginTop: 8 }} onClick={hinzufuegen} disabled={!neu.trim()}>
          Hinzufügen
        </button>
      </div>

      <div className="chip-row" style={{ marginBottom: 12 }}>
        <button className={`chip ${ansicht === "offen" ? "active" : ""}`} onClick={() => setAnsicht("offen")}>
          Offen ({offen.length})
        </button>
        <button className={`chip ${ansicht === "erhoert" ? "active" : ""}`} onClick={() => setAnsicht("erhoert")}>
          Erhört ({erhoert.length})
        </button>
      </div>

      {ansicht === "offen" && offen.length === 0 && <p style={{ color: "var(--text-muted)" }}>Gerade keine offenen Anliegen.</p>}
      {ansicht === "offen" &&
        offen.map((g) => (
          <div key={g.id} className="card" style={{ marginBottom: 8 }}>
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{g.text}</p>
            <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>seit {datum(g.erstellt_am)}</p>
            {erhoertId === g.id ? (
              <div style={{ marginTop: 10 }}>
                <input
                  type="text"
                  value={erhoertNotiz}
                  onChange={(e) => setErhoertNotiz(e.target.value)}
                  placeholder="Wie hat Gott geantwortet? (optional)"
                />
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button className="btn secondary" style={{ flex: 1 }} onClick={() => setErhoertId(null)}>
                    Abbrechen
                  </button>
                  <button className="btn" style={{ flex: 1 }} onClick={() => alsErhoert(g.id)}>
                    Als erhört speichern
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button className="chip" onClick={() => setErhoertId(g.id)}>
                  ✓ Erhört
                </button>
                <button className="chip" data-halten="" onClick={() => loeschen(g.id)} aria-label="Löschen">
                  <Glyph name="trash" size={15} />
                </button>
              </div>
            )}
          </div>
        ))}

      {ansicht === "erhoert" && erhoert.length === 0 && (
        <p style={{ color: "var(--text-muted)" }}>Noch nichts als erhört markiert.</p>
      )}
      {ansicht === "erhoert" &&
        erhoert.map((g) => (
          <div key={g.id} className="card" style={{ marginBottom: 8, borderColor: "var(--gold)" }}>
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{g.text}</p>
            {g.erhoert_notiz && <p className="nachdenk-frage" style={{ margin: "8px 0 0" }}>{g.erhoert_notiz}</p>}
            <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
              Gebetet seit {datum(g.erstellt_am)} · erhört am {datum(g.erhoert_am!)}
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button className="chip" onClick={async () => setListe(await gebetWiederOeffnen(g.id))}>
                Wieder öffnen
              </button>
              <button className="chip" data-halten="" onClick={() => loeschen(g.id)} aria-label="Löschen">
                <Glyph name="trash" size={15} />
              </button>
            </div>
          </div>
        ))}
    </div>
  );
}
