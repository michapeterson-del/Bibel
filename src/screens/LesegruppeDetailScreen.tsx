import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useFlipNavigate } from "../lib/pageFlip";
import {
  freundeListe,
  freundFotoUrl,
  getMeinFreundeKonto,
  lesegruppeDetails,
  lesegruppeMitgliedHinzufuegen,
  lesegruppeVerlassen,
} from "../lib/db/freundeApi";
import { getAllBooks } from "../lib/db/bibleDb";
import { useConfirm } from "../lib/ConfirmContext";
import Glyph from "../components/Glyphs";
import FotoStoryModal, { type FotoStoryEintrag } from "../components/FotoStoryModal";
import type { BookMeta, FreundesListeEintrag, LesegruppeDetail } from "../types";

export default function LesegruppeDetailScreen() {
  const { id } = useParams();
  const navigate = useFlipNavigate();
  const confirm = useConfirm();
  const [gruppe, setGruppe] = useState<LesegruppeDetail | null>(null);
  const [meinId, setMeinId] = useState<string | null>(null);
  const [freunde, setFreunde] = useState<FreundesListeEintrag[]>([]);
  const [buecher, setBuecher] = useState<BookMeta[]>([]);
  const [fehler, setFehler] = useState("");
  const [geladen, setGeladen] = useState(false);
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [zeigeMitgliedHinzufuegen, setZeigeMitgliedHinzufuegen] = useState(false);
  const [hinzufuegenLaedt, setHinzufuegenLaedt] = useState<string | null>(null);

  async function laden() {
    if (!id) return;
    try {
      const [detail, meinKonto, meineFreunde, alleBuecher] = await Promise.all([
        lesegruppeDetails(id),
        getMeinFreundeKonto(),
        freundeListe(),
        getAllBooks(),
      ]);
      setGruppe(detail);
      setMeinId(meinKonto?.id ?? null);
      setFreunde(meineFreunde);
      setBuecher(alleBuecher);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Gruppe konnte nicht geladen werden.");
    } finally {
      setGeladen(true);
    }
  }

  useEffect(() => {
    laden();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function buchName(osis: string): string {
    return buecher.find((b) => b.osis === osis)?.name_de ?? osis;
  }

  async function mitgliedHinzufuegen(freundId: string) {
    if (!id) return;
    setHinzufuegenLaedt(freundId);
    try {
      await lesegruppeMitgliedHinzufuegen(id, freundId);
      await laden();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht hinzugefügt werden.");
    } finally {
      setHinzufuegenLaedt(null);
    }
  }

  async function gruppeVerlassen() {
    if (!id) return;
    if (!(await confirm("Diese Lesegruppe wirklich verlassen?", { destructive: true, confirmLabel: "Verlassen" }))) return;
    await lesegruppeVerlassen(id);
    navigate(-1);
  }

  if (!geladen) return <p>Lädt…</p>;

  if (!gruppe) {
    return (
      <div>
        <div className="header-bar">
          <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück">←</button>
          <h2 style={{ flex: 1, margin: 0 }}>Lesegruppe</h2>
        </div>
        <p style={{ color: "var(--fehler-fg)" }}>{fehler || "Gruppe nicht gefunden."}</p>
      </div>
    );
  }

  const storyEintraege: FotoStoryEintrag[] = meinId
    ? gruppe.fotos.map((f) => ({
        fotoId: f.foto_id,
        imageUrl: freundFotoUrl(meinId, f.owner_id, f.foto_id),
        titel: `${buchName(f.osis)} ${f.kapitel}`,
        untertitel: f.owner_name,
        datum: f.gelesen_am,
        ownerId: f.owner_id,
      }))
    : [];

  const mitgliedIds = new Set(gruppe.mitglieder.map((m) => m.id));
  const nochNichtDabei = freunde.filter((f) => !mitgliedIds.has(f.id));

  return (
    <div>
      <div className="header-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück">←</button>
        <h2 style={{ flex: 1, margin: 0 }}>{gruppe.name}</h2>
        <button
          className={`icon-btn ${zeigeMitgliedHinzufuegen ? "active" : ""}`}
          onClick={() => setZeigeMitgliedHinzufuegen((v) => !v)}
          aria-expanded={zeigeMitgliedHinzufuegen}
          aria-label="Mitglied hinzufügen"
        >
          <Glyph name="person-add" size={19} />
        </button>
      </div>

      {fehler && <p style={{ color: "var(--fehler-fg)" }}>{fehler}</p>}

      <div className={`ausklapp-panel${zeigeMitgliedHinzufuegen ? " offen" : ""}`}>
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <p style={{ marginTop: 0, fontWeight: 700 }}>Freund hinzufügen</p>
            {nochNichtDabei.length === 0 && (
              <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
                Alle deine Freunde sind schon in dieser Gruppe.
              </p>
            )}
            {nochNichtDabei.map((f) => (
              <div key={f.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <p style={{ margin: 0 }}>{f.name}</p>
                <button
                  className="chip"
                  onClick={() => mitgliedHinzufuegen(f.id)}
                  disabled={hinzufuegenLaedt === f.id}
                >
                  {hinzufuegenLaedt === f.id ? "…" : "Hinzufügen"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <h3 style={{ marginBottom: 8 }}>
        Mitglieder ({gruppe.mitglieder.length})
      </h3>
      <div className="chip-row" style={{ marginBottom: 20 }}>
        {gruppe.mitglieder.map((m) => (
          <span key={m.id} className={`chip ${m.id === meinId ? "active" : ""}`}>
            {m.id === meinId ? "Du" : m.name}
          </span>
        ))}
      </div>

      <h3 style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
        <Glyph name="camera" size={20} /> Gemeinsamer Foto-Feed
      </h3>
      {gruppe.fotos.length === 0 && (
        <p style={{ color: "var(--text-muted)" }}>Noch niemand in dieser Gruppe hat ein Foto geteilt.</p>
      )}
      {gruppe.fotos.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 20 }}>
          {gruppe.fotos.map((f, i) => (
            <button
              key={`${f.owner_id}-${f.osis}-${f.kapitel}`}
              className="foto-thumb-btn"
              onClick={() => setStoryIndex(i)}
              aria-label={`Foto von ${f.owner_name}, ${buchName(f.osis)} ${f.kapitel} ansehen`}
            >
              <img
                src={meinId ? freundFotoUrl(meinId, f.owner_id, f.foto_id) : ""}
                alt={`${f.owner_name}: ${buchName(f.osis)} ${f.kapitel}`}
                style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 10 }}
              />
              <p style={{ fontSize: "0.7rem", margin: "4px 0 0", color: "var(--text-muted)", textAlign: "center" }}>
                {f.owner_name}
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

      <button className="btn secondary" style={{ width: "100%", color: "var(--fehler-fg)" }} onClick={gruppeVerlassen}>
        Gruppe verlassen
      </button>
    </div>
  );
}
