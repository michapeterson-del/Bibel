import { useState } from "react";
import type { GruppenGebet } from "../../types";
import { gruppeAktion } from "../../lib/db/freundeApi";
import { useConfirm } from "../../lib/ConfirmContext";
import Glyph from "../Glyphs";

export default function GruppeGebet({
  gruppeId,
  gebete,
  meinId,
  onAktualisiert,
}: {
  gruppeId: string;
  gebete: GruppenGebet[];
  meinId: string;
  onAktualisiert: () => void;
}) {
  const confirm = useConfirm();
  const [text, setText] = useState("");
  const [fehler, setFehler] = useState("");

  async function aktion(fn: () => Promise<void>) {
    setFehler("");
    try {
      await fn();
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
          placeholder="Wofür sollen die anderen beten?"
          style={{ width: "100%", resize: "vertical" }}
        />
        <button
          className="btn"
          style={{ width: "100%", marginTop: 8 }}
          disabled={!text.trim()}
          onClick={() =>
            aktion(async () => {
              await gruppeAktion("gruppe-gebet", { gruppeId, text: text.trim() });
              setText("");
            })
          }
        >
          Anliegen teilen
        </button>
      </div>
      {fehler && <p style={{ color: "var(--fehler-fg)" }}>{fehler}</p>}
      {gebete.length === 0 && <p style={{ color: "var(--text-muted)" }}>Noch keine Gebetsanliegen in dieser Gruppe.</p>}
      {gebete.map((g) => {
        const eigenes = g.von_id === meinId;
        return (
          <div key={g.id} className="card" style={{ marginBottom: 8, borderColor: g.erhoert_am ? "var(--gold)" : undefined }}>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)" }}>
              {eigenes ? "Du" : g.von_name} · {new Date(g.erstellt_am).toLocaleDateString("de-DE")}
              {g.erhoert_am && <strong style={{ color: "var(--gold)" }}> · Erhört!</strong>}
            </p>
            <p style={{ margin: "6px 0 0", whiteSpace: "pre-wrap" }}>{g.text}</p>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
              {eigenes ? (
                <>
                  <span style={{ fontSize: "0.88rem" }}>
                    🙏 {g.beter_anzahl} {g.beter_anzahl === 1 ? "betet" : "beten"} für dich
                  </span>
                  <button className="chip" onClick={() => aktion(() => gruppeAktion("gruppe-gebet-erhoert", { gebetId: g.id }))}>
                    {g.erhoert_am ? "Doch noch offen" : "✓ Erhört"}
                  </button>
                  <button
                    className="chip"
                    data-halten=""
                    aria-label="Löschen"
                    onClick={async () => {
                      if (await confirm("Dieses Anliegen löschen?", { destructive: true, confirmLabel: "Löschen" }))
                        aktion(() => gruppeAktion("gruppe-eintrag-loeschen", { typ: "gebet", id: g.id }));
                    }}
                  >
                    <Glyph name="trash" size={15} />
                  </button>
                </>
              ) : (
                <button
                  className={`notiz-reaktion${g.ich_bete ? " aktiv" : ""}`}
                  aria-pressed={g.ich_bete}
                  onClick={() => aktion(() => gruppeAktion("gruppe-gebet-beten", { gebetId: g.id, an: !g.ich_bete }))}
                >
                  🙏 Ich bete dafür{g.beter_anzahl > 0 ? ` · ${g.beter_anzahl}` : ""}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
