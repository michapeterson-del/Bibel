import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useFlipNavigate } from "../lib/pageFlip";
import { freundeListe, freundFortschritt, freundNotizen } from "../lib/db/freundeApi";
import { getAllBooks } from "../lib/db/bibleDb";
import type { BookMeta, FreundGelesenesKapitel, FreundNotiz } from "../types";

export default function FreundDetailScreen() {
  const { id } = useParams();
  const navigate = useFlipNavigate();
  const [name, setName] = useState("");
  const [gelesen, setGelesen] = useState<FreundGelesenesKapitel[]>([]);
  const [notizen, setNotizen] = useState<FreundNotiz[]>([]);
  const [buecher, setBuecher] = useState<BookMeta[]>([]);
  const [fehler, setFehler] = useState("");
  const [geladen, setGeladen] = useState(false);

  useEffect(() => {
    if (!id) return;
    async function laden() {
      try {
        const [liste, fortschritt, meineNotizen, alleBuecher] = await Promise.all([
          freundeListe(),
          freundFortschritt(id!),
          freundNotizen(id!),
          getAllBooks(),
        ]);
        setName(liste.find((f) => f.id === id)?.name ?? "Freund");
        setGelesen(fortschritt);
        setNotizen(meineNotizen);
        setBuecher(alleBuecher);
      } catch (e) {
        setFehler(e instanceof Error ? e.message : "Konnte nicht geladen werden.");
      } finally {
        setGeladen(true);
      }
    }
    laden();
    function beiFokus() {
      if (document.visibilityState === "visible") laden();
    }
    document.addEventListener("visibilitychange", beiFokus);
    window.addEventListener("focus", beiFokus);
    return () => {
      document.removeEventListener("visibilitychange", beiFokus);
      window.removeEventListener("focus", beiFokus);
    };
  }, [id]);

  function buchName(osis: string): string {
    return buecher.find((b) => b.osis === osis)?.name_de ?? osis;
  }

  if (!geladen) return <p>Lädt…</p>;

  return (
    <div>
      <div className="header-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück">←</button>
        <h2 style={{ flex: 1, margin: 0 }}>{name}</h2>
      </div>

      {fehler && <p style={{ color: "var(--lila-fg)" }}>{fehler}</p>}

      <h3>Gelesene Kapitel ({gelesen.length})</h3>
      {gelesen.length === 0 && <p style={{ color: "var(--text-muted)" }}>Noch nichts als gelesen markiert.</p>}
      <div className="chip-row" style={{ flexWrap: "wrap", marginBottom: 16 }}>
        {gelesen.map((g) => (
          <span key={`${g.osis}-${g.kapitel}`} className="chip">
            {buchName(g.osis)} {g.kapitel}
          </span>
        ))}
      </div>

      <h3>Geteilte Notizen</h3>
      {notizen.length === 0 && <p style={{ color: "var(--text-muted)" }}>Noch keine Notizen geteilt.</p>}
      {notizen.map((n, i) => (
        <div key={i} className="card" style={{ marginBottom: 8 }}>
          <p style={{ margin: "0 0 6px", fontWeight: 700 }}>
            {buchName(n.osis)} {n.kapitel}
          </p>
          <p style={{ margin: 0 }}>{n.text}</p>
          <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
            {new Date(n.erstellt_am).toLocaleDateString("de-DE")}
          </p>
        </div>
      ))}
    </div>
  );
}
