import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useFlipNavigate } from "../lib/pageFlip";
import {
  freundeListe,
  freundFotoUrl,
  getMeinFreundeKonto,
  gruppeExtras,
  lesegruppeDetails,
  lesegruppeMitgliedHinzufuegen,
  lesegruppePlanSetzen,
  lesegruppeVerlassen,
} from "../lib/db/freundeApi";
import {
  LESEPLAENE,
  getAktiverPlan,
  kapitelSchluessel,
  planStarten,
  planTage,
  portionText,
  tageSeit,
  type KapitelRef,
} from "../lib/lesePlaene";
import { getAllBooks } from "../lib/db/bibleDb";
import { useConfirm } from "../lib/ConfirmContext";
import Glyph from "../components/Glyphs";
import FotoStoryModal, { type FotoStoryEintrag } from "../components/FotoStoryModal";
import GruppeGebet from "../components/gruppe/GruppeGebet";
import GruppeFragen from "../components/gruppe/GruppeFragen";
import GruppeVers from "../components/gruppe/GruppeVers";
import type { BookMeta, FreundesListeEintrag, GruppenExtras, LesegruppeDetail } from "../types";
import Skelett from "../components/Skelett";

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
  const [gruppenTage, setGruppenTage] = useState<KapitelRef[][] | null>(null);
  const [planWahl, setPlanWahl] = useState(LESEPLAENE[0].id);
  const [planLaedt, setPlanLaedt] = useState(false);
  const [meinPlanGleich, setMeinPlanGleich] = useState(false);
  // Reiter halten die Gruppenseite uebersichtlich statt alles untereinander
  const [reiter, setReiter] = useState<"lesen" | "gebet" | "fragen" | "vers">("lesen");
  const [extras, setExtras] = useState<GruppenExtras | null>(null);

  async function extrasLaden() {
    if (!id) return;
    try {
      setExtras(await gruppeExtras(id));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht geladen werden.");
    }
  }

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
    extrasLaden();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const plan = LESEPLAENE.find((p) => p.id === gruppe?.planId);
    if (!plan) {
      setGruppenTage(null);
      return;
    }
    planTage(plan).then(setGruppenTage);
    getAktiverPlan().then((a) => setMeinPlanGleich(a?.planId === plan.id && a.start === gruppe?.planStart));
  }, [gruppe?.planId, gruppe?.planStart]);

  async function gruppenPlanStarten() {
    if (!id) return;
    const plan = LESEPLAENE.find((p) => p.id === planWahl);
    setPlanLaedt(true);
    try {
      await lesegruppePlanSetzen(id, planWahl, plan?.titel);
      await laden();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Plan konnte nicht gestartet werden.");
    } finally {
      setPlanLaedt(false);
    }
  }

  async function gruppenPlanBeenden() {
    if (!id) return;
    if (!(await confirm("Den gemeinsamen Leseplan für alle beenden?", { destructive: true, confirmLabel: "Beenden" }))) return;
    await lesegruppePlanSetzen(id, null);
    await laden();
  }

  async function alsMeinenPlan() {
    if (!gruppe?.planId || !gruppe.planStart) return;
    await planStarten(gruppe.planId, gruppe.planStart);
    setMeinPlanGleich(true);
  }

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

  if (!geladen) return <Skelett />;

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
                  data-fortschritt=""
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

      <div className="chip-row" style={{ marginBottom: 16 }}>
        {(
          [
            ["lesen", "Lesen"],
            ["gebet", "Gebet"],
            ["fragen", "Fragen"],
            ["vers", "Vers der Woche"],
          ] as const
        ).map(([wert, text]) => (
          <button key={wert} className={`chip ${reiter === wert ? "active" : ""}`} onClick={() => setReiter(wert)}>
            {text}
          </button>
        ))}
      </div>

      {reiter === "lesen" && (
        <>
          <h3 style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
            <Glyph name="book" size={20} /> Gemeinsamer Leseplan
          </h3>
          {(() => {
            const plan = LESEPLAENE.find((p) => p.id === gruppe.planId);
            if (!plan || !gruppe.planStart) {
              return (
                <div className="card" style={{ marginBottom: 20 }}>
                  <p style={{ marginTop: 0, color: "var(--text-muted)", fontSize: "0.88rem" }}>
                    Lest alle zusammen denselben Plan – jeder sieht, wer den heutigen Abschnitt schon geschafft hat.
                  </p>
                  <select value={planWahl} onChange={(e) => setPlanWahl(e.target.value)}>
                    {LESEPLAENE.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.titel} ({p.tage} Tage)
                      </option>
                    ))}
                  </select>
                  <button data-fortschritt="" className="btn" style={{ width: "100%", marginTop: 10 }} onClick={gruppenPlanStarten} disabled={planLaedt}>
                    {planLaedt ? "Startet…" : "Für die Gruppe starten"}
                  </button>
                </div>
              );
            }
            if (!gruppenTage) return <Skelett />;
            const tagIndex = Math.min(Math.max(tageSeit(gruppe.planStart), 0), gruppenTage.length - 1);
            const heute = gruppenTage[tagIndex];
            const alle = gruppenTage.flat();
            const meinSet = new Set(gruppe.planGelesen[meinId ?? ""] ?? []);
            const ersterOffener = heute.find((k) => !meinSet.has(kapitelSchluessel(k)));
            return (
              <div className="card" style={{ marginBottom: 20 }}>
                <p style={{ margin: 0, fontWeight: 700 }}>{plan.titel}</p>
                <p style={{ margin: "2px 0 10px", fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  Tag {tagIndex + 1} von {gruppenTage.length} · Heute: {portionText(heute, buchName)}
                </p>
                {gruppe.mitglieder.map((m) => {
                  const set = new Set(gruppe.planGelesen[m.id] ?? []);
                  const heuteFertig = heute.every((k) => set.has(kapitelSchluessel(k)));
                  const gesamt = alle.filter((k) => set.has(kapitelSchluessel(k))).length;
                  return (
                    <div key={m.id} className="rangliste-zeile">
                      <span className={`rangliste-platz${heuteFertig ? " erster" : ""}`}>{heuteFertig ? "✓" : ""}</span>
                      <span style={{ flex: 1, fontWeight: m.id === meinId ? 700 : 500 }}>{m.id === meinId ? "Du" : m.name}</span>
                      <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        {Math.round((gesamt / alle.length) * 100)} %
                      </span>
                    </div>
                  );
                })}
                {ersterOffener && (
                  <button
                    className="btn"
                    style={{ width: "100%", marginTop: 10 }}
                    onClick={() => navigate(`/lesen/${ersterOffener.osis}/${ersterOffener.kapitel}`)}
                  >
                    <Glyph name="book" size={15} /> Heutigen Abschnitt lesen
                  </button>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  {!meinPlanGleich && (
                    <button className="btn secondary" style={{ flex: 1 }} onClick={alsMeinenPlan}>
                      Als meinen Plan übernehmen
                    </button>
                  )}
                  <button className="btn secondary" style={{ flex: 1 }} onClick={gruppenPlanBeenden}>
                    Plan beenden
                  </button>
                </div>
              </div>
            );
          })()}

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
        </>
      )}
      {reiter !== "lesen" && !extras && <Skelett />}
      {reiter === "gebet" && extras && meinId && (
        <GruppeGebet gruppeId={gruppe.id} gebete={extras.gebete} meinId={meinId} onAktualisiert={extrasLaden} />
      )}
      {reiter === "fragen" && extras && meinId && (
        <GruppeFragen gruppeId={gruppe.id} fragen={extras.fragen} meinId={meinId} onAktualisiert={extrasLaden} />
      )}
      {reiter === "vers" && extras && meinId && (
        <GruppeVers
          gruppeId={gruppe.id}
          vers={extras.vers}
          mitglieder={gruppe.mitglieder}
          meinId={meinId}
          buecher={buecher}
          onAktualisiert={extrasLaden}
        />
      )}
      <div style={{ height: 20 }} />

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
