import { useEffect, useState } from "react";
import { berechneAbzeichen, neueAbzeichen, type AbzeichenStand } from "../lib/abzeichen";
import Header from "../components/Header";
import Glyph from "../components/Glyphs";

export function AbzeichenMedaille({ abzeichen, groesse = 64 }: { abzeichen: AbzeichenStand; groesse?: number }) {
  return (
    <span
      className={`abzeichen-medaille${abzeichen.erreicht ? " erreicht" : ""}`}
      style={{ width: groesse, height: groesse }}
      aria-hidden="true"
    >
      <Glyph name={abzeichen.symbol} size={Math.round(groesse * 0.42)} />
    </span>
  );
}

export default function AbzeichenScreen() {
  const [liste, setListe] = useState<AbzeichenStand[]>([]);

  useEffect(() => {
    berechneAbzeichen().then(setListe);
    // Was man hier schon sieht, muss spaeter nicht nochmal als "neu" auftauchen
    neueAbzeichen();
  }, []);

  const erreicht = liste.filter((a) => a.erreicht).length;

  return (
    <div>
      <Header title="Abzeichen" onBack />
      <div className="card" style={{ marginBottom: 16, textAlign: "center", background: "var(--bibel-bg)", borderColor: "transparent" }}>
        <p style={{ margin: 0, fontSize: "2rem", fontWeight: 700, color: "var(--bibel-fg)" }}>
          {erreicht} / {liste.length}
        </p>
        <p style={{ margin: "4px 0 0", color: "var(--bibel-fg)" }}>Abzeichen gesammelt</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 14 }}>
        {liste.map((a) => (
          <div key={a.id} style={{ textAlign: "center", opacity: a.erreicht ? 1 : 0.75 }}>
            <AbzeichenMedaille abzeichen={a} />
            <p style={{ margin: "6px 0 2px", fontWeight: 700, fontSize: "0.85rem" }}>{a.titel}</p>
            <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--text-muted)" }}>
              {a.erreicht ? a.beschreibung : `${a.beschreibung} · ${a.wert}/${a.ziel}`}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
