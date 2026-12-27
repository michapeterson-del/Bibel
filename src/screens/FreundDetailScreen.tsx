import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useFlipNavigate } from "../lib/pageFlip";
import { freundeListe, freundFortschritt, freundNotizen, gemeinsameSerie, getMeinFreundeKonto } from "../lib/db/freundeApi";
import { getAllBooks } from "../lib/db/bibleDb";
import Glyph from "../components/Glyphs";
import FotoStoryModal, { type FotoStoryEintrag } from "../components/FotoStoryModal";
import NotizKarte from "../components/NotizKarte";
import type { BookMeta, FreundGelesenesKapitel, FreundNotiz } from "../types";
import Skelett from "../components/Skelett";

export default function FreundDetailScreen() {
  const { id } = useParams();
  const navigate = useFlipNavigate();
  const [name, setName] = useState("");
  const [gemeinsameTage, setGemeinsameTage] = useState<string[]>([]);
  const [gelesen, setGelesen] = useState<FreundGelesenesKapitel[]>([]);
  const [notizen, setNotizen] = useState<FreundNotiz[]>([]);
  const [buecher, setBuecher] = useState<BookMeta[]>([]);
  const [meinId, setMeinId] = useState<string | null>(null);
  const [fehler, setFehler] = useState("");
  const [geladen, setGeladen] = useState(false);
  const [storyIndex, setStoryIndex] = useState<number | null>(null);

  async function notizenNeuLaden() {
    if (id) setNotizen(await freundNotizen(id));
  }

  useEffect(() => {
    if (!id) return;
    async function laden() {
      try {
        const [liste, fortschritt, meineNotizen, alleBuecher, meinKonto] = await Promise.all([
          freundeListe(),
          freundFortschritt(id!),
          freundNotizen(id!),
          getAllBooks(),
          getMeinFreundeKonto(),
        ]);
        const freund = liste.find((f) => f.id === id);
        setName(freund?.name ?? "Freund");
        setGemeinsameTage(freund?.gemeinsameTage ?? []);
        setGelesen(fortschritt);
        setNotizen(meineNotizen);
        setBuecher(alleBuecher);
        setMeinId(meinKonto?.id ?? null);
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

  function fotoUrl(fotoId: string): string {
    return `/api/freunde/foto?nutzerId=${encodeURIComponent(meinId ?? "")}&freundId=${encodeURIComponent(id ?? "")}&fotoId=${encodeURIComponent(fotoId)}`;
  }

  if (!geladen) return <Skelett />;

  const fotos = gelesen.filter((g): g is FreundGelesenesKapitel & { foto_id: string } => !!g.foto_id);
  const storyEintraege: FotoStoryEintrag[] = fotos.map((g) => ({
    fotoId: g.foto_id,
    imageUrl: fotoUrl(g.foto_id),
    titel: `${buchName(g.osis)} ${g.kapitel}`,
    untertitel: name,
    datum: g.gelesen_am,
    ownerId: id ?? "",
  }));

  return (
    <div>
      <div className="header-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück">←</button>
        <h2 style={{ flex: 1, margin: 0 }}>{name}</h2>
      </div>

      {fehler && <p style={{ color: "var(--fehler-fg)" }}>{fehler}</p>}

      {(() => {
        const serie = gemeinsameSerie(gemeinsameTage);
        return (
          <div className="card" style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <span style={{ color: "var(--gold)", display: "inline-flex" }}>
              <Glyph name="flame" size={26} />
            </span>
            <div>
              <p style={{ margin: 0, fontWeight: 700 }}>
                Gemeinsame Serie: {serie.tage} {serie.tage === 1 ? "Tag" : "Tage"}
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                {serie.heuteGeschafft
                  ? "Heute habt ihr beide gelesen – stark!"
                  : "Wächst nur an Tagen, an denen ihr beide lest. Heute fehlt noch jemand."}
              </p>
            </div>
          </div>
        );
      })()}

      <h3>Gelesene Kapitel ({gelesen.length})</h3>
      {gelesen.length === 0 && <p style={{ color: "var(--text-muted)" }}>Noch nichts als gelesen markiert.</p>}
      <div className="chip-row" style={{ flexWrap: "wrap", marginBottom: 16 }}>
        {gelesen.map((g) => (
          <span key={`${g.osis}-${g.kapitel}`} className="chip">
            {buchName(g.osis)} {g.kapitel}
          </span>
        ))}
      </div>

      <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Glyph name="camera" size={20} /> Fotos
      </h3>
      {fotos.length === 0 && <p style={{ color: "var(--text-muted)" }}>Noch keine Fotos geteilt.</p>}
      {fotos.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 16 }}>
          {fotos.map((g, i) => (
            <button
              key={`${g.osis}-${g.kapitel}`}
              className="foto-thumb-btn"
              onClick={() => setStoryIndex(i)}
              aria-label={`Foto ${buchName(g.osis)} ${g.kapitel} ansehen`}
            >
              <img
                src={fotoUrl(g.foto_id)}
                alt={`${buchName(g.osis)} ${g.kapitel}`}
                style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 10 }}
              />
              <p style={{ fontSize: "0.7rem", margin: "4px 0 0", color: "var(--text-muted)", textAlign: "center" }}>
                {buchName(g.osis)} {g.kapitel}
              </p>
            </button>
          ))}
        </div>
      )}

      {storyIndex !== null && (
        <FotoStoryModal
          eintraege={storyEintraege}
          startIndex={storyIndex}
          meinId={meinId ?? ""}
          onClose={() => setStoryIndex(null)}
        />
      )}

      <h3>Geteilte Gedanken</h3>
      {notizen.length === 0 && <p style={{ color: "var(--text-muted)" }}>Noch keine Gedanken geteilt.</p>}
      {notizen.map((n) => (
        <NotizKarte
          key={n.id}
          notiz={n}
          titel={`${buchName(n.osis)} ${n.kapitel}`}
          eigene={false}
          onAktualisiert={notizenNeuLaden}
        />
      ))}
    </div>
  );
}
