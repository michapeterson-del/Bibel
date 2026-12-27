import { useState } from "react";
import type { GruppenFrage } from "../../types";
import { gruppeAktion } from "../../lib/db/freundeApi";
import { useConfirm } from "../../lib/ConfirmContext";
import Glyph from "../Glyphs";

function AntwortFeld({ frageId, onGesendet }: { frageId: string; onGesendet: () => void }) {
  const [text, setText] = useState("");
  const [sendet, setSendet] = useState(false);
  async function senden() {
    if (!text.trim()) return;
    setSendet(true);
    try {
      await gruppeAktion("gruppe-antwort", { frageId, text: text.trim() });
      setText("");
      onGesendet();
    } finally {
      setSendet(false);
    }
  }
  return (
    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
      <input
        type="text"
        value={text}
        maxLength={500}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && senden()}
        placeholder="Antworten…"
        style={{ flex: 1 }}
      />
      <button className="icon-btn" onClick={senden} disabled={sendet || !text.trim()} aria-label="Antwort senden">
        <Glyph name="send" size={17} />
      </button>
    </div>
  );
}

export default function GruppeFragen({
  gruppeId,
  fragen,
  meinId,
  onAktualisiert,
}: {
  gruppeId: string;
  fragen: GruppenFrage[];
  meinId: string;
  onAktualisiert: () => void;
}) {
  const confirm = useConfirm();
  const [text, setText] = useState("");
  const [fehler, setFehler] = useState("");

  async function fragen_stellen() {
    setFehler("");
    try {
      await gruppeAktion("gruppe-frage", { gruppeId, text: text.trim() });
      setText("");
      onAktualisiert();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Hat nicht geklappt.");
    }
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: 12 }}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={500}
          placeholder="z. B. „Wie versteht ihr Johannes 3,16?“"
          style={{ width: "100%", resize: "vertical" }}
        />
        <button className="btn" style={{ width: "100%", marginTop: 8 }} disabled={!text.trim()} onClick={fragen_stellen}>
          Frage stellen
        </button>
      </div>
      {fehler && <p style={{ color: "var(--fehler-fg)" }}>{fehler}</p>}
      {fragen.length === 0 && <p style={{ color: "var(--text-muted)" }}>Noch keine Fragen – stell die erste!</p>}
      {fragen.map((f) => (
        <div key={f.id} className="card" style={{ marginBottom: 8 }}>
          <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)", display: "flex", justifyContent: "space-between" }}>
            <span>
              {f.von_id === meinId ? "Du" : f.von_name} · {new Date(f.erstellt_am).toLocaleDateString("de-DE")}
            </span>
            {f.von_id === meinId && (
              <button
                className="chip klein"
                data-halten=""
                aria-label="Frage löschen"
                onClick={async () => {
                  if (!(await confirm("Diese Frage mit allen Antworten löschen?", { destructive: true, confirmLabel: "Löschen" }))) return;
                  await gruppeAktion("gruppe-eintrag-loeschen", { typ: "frage", id: f.id });
                  onAktualisiert();
                }}
              >
                <Glyph name="trash" size={13} />
              </button>
            )}
          </p>
          <p style={{ margin: "6px 0 0", fontWeight: 700, whiteSpace: "pre-wrap" }}>{f.text}</p>
          {f.antworten.length > 0 && (
            <div className="notiz-kommentare">
              {f.antworten.map((a) => (
                <p key={a.id} style={{ margin: "0 0 6px" }}>
                  <strong>{a.von_id === meinId ? "Du" : a.von_name}:</strong> {a.text}
                </p>
              ))}
            </div>
          )}
          <AntwortFeld frageId={f.id} onGesendet={onAktualisiert} />
        </div>
      ))}
    </div>
  );
}
