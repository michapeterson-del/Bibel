import { useEntdecken } from "../lib/EntdeckenContext";
import { useFlipNavigate } from "../lib/pageFlip";
import Glyph from "./Glyphs";

/** Erklaerkarte fuer die zuletzt freigeschaltete Funktion - erscheint, bis
 * man sie ausprobiert oder wegklickt. */
export default function NeuEntdecktKarte() {
  const { neu, gesehen } = useEntdecken();
  const navigate = useFlipNavigate();
  if (!neu) return null;
  return (
    <div className="card neu-entdeckt">
      <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: "var(--gold)", display: "flex", alignItems: "center", gap: 6 }}>
        <Glyph name="star" size={14} /> Neu entdeckt
      </p>
      <p style={{ margin: "4px 0 4px", fontWeight: 700, fontSize: "1.05rem" }}>{neu.titel}</p>
      <p style={{ margin: 0, fontSize: "0.92rem" }}>{neu.text}</p>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button className="btn secondary" style={{ flex: 1 }} onClick={() => gesehen(neu.id)}>
          Okay
        </button>
        {neu.ziel && (
          <button
            className="btn"
            style={{ flex: 1 }}
            onClick={() => {
              gesehen(neu.id);
              navigate(neu.ziel!);
            }}
          >
            Ausprobieren
          </button>
        )}
      </div>
    </div>
  );
}
