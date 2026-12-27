import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import { getAllBooks } from "../lib/db/bibleDb";
import {
  LESEPLAENE,
  getPlanStand,
  kapitelSchluessel,
  planBeenden,
  planKapitel,
  planStarten,
  portionText,
  type LesePlan,
  type PlanStand,
} from "../lib/lesePlaene";
import { BUCH_INFOS } from "../lib/buchInfos";
import { useConfirm } from "../lib/ConfirmContext";
import Header from "../components/Header";
import Glyph from "../components/Glyphs";
import Skelett from "../components/Skelett";

function BuchHintergrund({ osis, name }: { osis: string; name: string }) {
  const info = BUCH_INFOS[osis];
  if (!info) return null;
  return (
    <details className="card" style={{ marginBottom: 8 }}>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>Hintergrund: {name}</summary>
      <p style={{ margin: "10px 0 6px" }}>{info.worum}</p>
      <p style={{ margin: "0 0 4px", fontSize: "0.88rem" }}>
        <strong>Wer:</strong> {info.wer}
      </p>
      <p style={{ margin: "0 0 4px", fontSize: "0.88rem" }}>
        <strong>Wann:</strong> {info.wann}
      </p>
      <p style={{ margin: 0, fontSize: "0.88rem" }}>
        <strong>Wo:</strong> {info.wo}
      </p>
    </details>
  );
}

export default function LeseplanScreen() {
  const navigate = useFlipNavigate();
  const confirm = useConfirm();
  const [stand, setStand] = useState<PlanStand | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [namen, setNamen] = useState<Record<string, string>>({});
  const [kapitelAnzahl, setKapitelAnzahl] = useState<Record<string, number>>({});
  const [offen, setOffen] = useState<string | null>(null);

  async function laden() {
    setStand(await getPlanStand());
    setGeladen(true);
  }

  useEffect(() => {
    laden();
    getAllBooks().then((b) => setNamen(Object.fromEntries(b.map((x) => [x.osis, x.name_de]))));
    Promise.all(LESEPLAENE.map(async (p) => [p.id, (await planKapitel(p)).length] as const)).then((e) =>
      setKapitelAnzahl(Object.fromEntries(e))
    );
  }, []);

  const buchName = (osis: string) => namen[osis] ?? osis;

  async function starten(plan: LesePlan) {
    if (stand && !(await confirm(`Deinen aktuellen Plan „${stand.plan.titel}“ beenden und „${plan.titel}“ starten?`, { confirmLabel: "Starten" })))
      return;
    await planStarten(plan.id);
    setOffen(null);
    await laden();
    window.scrollTo({ top: 0 });
  }

  async function beenden() {
    if (!stand) return;
    if (!stand.fertig && !(await confirm("Diesen Leseplan wirklich beenden?", { destructive: true, confirmLabel: "Beenden" }))) return;
    await planBeenden(stand.fertig);
    await laden();
  }

  if (!geladen) return <Skelett />;

  function planKarte(p: LesePlan) {
    const istOffen = offen === p.id;
    return (
      <div key={p.id} className="card tappable" style={{ marginBottom: 8, cursor: "pointer" }} onClick={() => setOffen(istOffen ? null : p.id)}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontWeight: 700 }}>{p.titel}</p>
            <p style={{ margin: "4px 0 0", fontSize: "0.88rem", color: "var(--text-muted)" }}>{p.kurz}</p>
            <p style={{ margin: "6px 0 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>
              {p.tage} Tage{kapitelAnzahl[p.id] ? ` · ${kapitelAnzahl[p.id]} Kapitel` : ""}
            </p>
          </div>
          <span>{istOffen ? "▲" : "▼"}</span>
        </div>
        {istOffen && (
          <div onClick={(e) => e.stopPropagation()} style={{ cursor: "default" }}>
            {p.hintergrund && <p style={{ margin: "12px 0 0", lineHeight: 1.5 }}>{p.hintergrund}</p>}
            <button className="btn" style={{ width: "100%", marginTop: 12 }} onClick={() => starten(p)}>
              Plan starten
            </button>
          </div>
        )}
      </div>
    );
  }

  const auswahl = (
    <>
      <h3>Mit Hintergrund</h3>
      <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: -6 }}>
        Thematische Pläne: Du erfährst, wo, wann und warum die Texte entstanden sind.
      </p>
      {LESEPLAENE.filter((p) => p.thema && p.id !== stand?.plan.id).map(planKarte)}
      <h3 style={{ marginTop: 20 }}>Klassisch</h3>
      {LESEPLAENE.filter((p) => !p.thema && p.id !== stand?.plan.id).map(planKarte)}
    </>
  );

  if (!stand) {
    return (
      <div>
        <Header title="Lesepläne" onBack />
        <p style={{ color: "var(--text-muted)", marginTop: 0 }}>
          Such dir einen Plan aus – die App zeigt dir dann jeden Tag, was dran ist, und hakt es automatisch ab, wenn du es
          liest (auch wenn du es über „In der Bibel gelesen“ einträgst).
        </p>
        {auswahl}
      </div>
    );
  }

  const heute = stand.tage[stand.aktuellerTag];
  const differenz = stand.sollTag - stand.aktuellerTag;
  const status = stand.fertig
    ? "Geschafft!"
    : differenz > 0
      ? `${differenz} ${differenz === 1 ? "Tag" : "Tage"} hinterher – kein Stress, einfach weiterlesen`
      : differenz < 0
        ? `${-differenz} ${differenz === -1 ? "Tag" : "Tage"} voraus`
        : "Du liegst genau im Plan";
  const prozent = Math.round((stand.aktuellerTag / stand.tage.length) * 100);
  const buecherHeute = heute ? Array.from(new Set(heute.map((k) => k.osis))) : [];
  const ersterOffener = heute?.find((k) => !stand.erledigt.has(kapitelSchluessel(k)));

  return (
    <div>
      <Header title="Leseplan" onBack />

      <div className="card" style={{ marginBottom: 14, background: "var(--bibel-bg)", borderColor: "transparent" }}>
        <p style={{ margin: 0, fontWeight: 700, color: "var(--bibel-fg)" }}>{stand.plan.titel}</p>
        <p style={{ margin: "4px 0 8px", color: "var(--bibel-fg)", fontSize: "0.9rem" }}>
          {stand.fertig ? `Alle ${stand.tage.length} Tage gelesen` : `Tag ${stand.aktuellerTag + 1} von ${stand.tage.length}`} · {status}
        </p>
        <div style={{ height: 6, background: "var(--border)", borderRadius: 3, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${prozent}%`, background: "var(--gold)" }} />
        </div>
      </div>

      {stand.fertig ? (
        <div className="card" style={{ textAlign: "center", marginBottom: 14 }}>
          <p style={{ fontSize: "1.3rem", fontWeight: 700, margin: "4px 0" }}>Plan abgeschlossen!</p>
          <p style={{ color: "var(--text-muted)" }}>Stark – du hast „{stand.plan.titel}“ komplett gelesen.</p>
          <button className="btn" style={{ width: "100%" }} onClick={beenden}>
            Abschließen und neuen Plan wählen
          </button>
        </div>
      ) : (
        heute && (
          <div className="card" style={{ marginBottom: 14 }}>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>Heute dran</p>
            <p style={{ margin: "4px 0 10px", fontSize: "1.15rem", fontWeight: 700 }}>{portionText(heute, buchName)}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {heute.map((k) => {
                const gelesen = stand.erledigt.has(kapitelSchluessel(k));
                return (
                  <button
                    key={kapitelSchluessel(k)}
                    className={`chip${gelesen ? " active" : ""}`}
                    onClick={() => navigate(`/lesen/${k.osis}/${k.kapitel}`)}
                  >
                    {gelesen ? "✓ " : ""}
                    {buchName(k.osis)} {k.kapitel}
                  </button>
                );
              })}
            </div>
            {ersterOffener && (
              <button
                className="btn"
                style={{ width: "100%", marginTop: 12 }}
                onClick={() => navigate(`/lesen/${ersterOffener.osis}/${ersterOffener.kapitel}`)}
              >
                <Glyph name="book" size={15} /> Jetzt lesen
              </button>
            )}
          </div>
        )
      )}

      {stand.plan.hintergrund && (
        <details className="card" style={{ marginBottom: 8 }} open={stand.aktuellerTag === 0}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Über diesen Plan</summary>
          <p style={{ margin: "10px 0 0", lineHeight: 1.5 }}>{stand.plan.hintergrund}</p>
        </details>
      )}
      {buecherHeute.map((osis) => (
        <BuchHintergrund key={osis} osis={osis} name={buchName(osis)} />
      ))}

      <h3 style={{ marginTop: 20 }}>Alle Tage</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(38px, 1fr))", gap: 6 }}>
        {stand.tage.map((tag, i) => {
          const komplett = tag.every((k) => stand.erledigt.has(kapitelSchluessel(k)));
          return (
            <div
              key={i}
              title={portionText(tag, buchName)}
              style={{
                aspectRatio: "1",
                borderRadius: 6,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "0.72rem",
                fontWeight: 600,
                background: komplett ? "var(--gold)" : "var(--card)",
                color: komplett ? "var(--petrol)" : "var(--text-muted)",
                border: i === stand.aktuellerTag ? "2px solid var(--gold)" : "1px solid var(--border)",
              }}
            >
              {i + 1}
            </div>
          );
        })}
      </div>

      {!stand.fertig && (
        <button className="btn secondary" style={{ width: "100%", marginTop: 20 }} onClick={beenden}>
          Plan beenden
        </button>
      )}

      <details style={{ marginTop: 20 }}>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Anderen Plan wählen</summary>
        <div style={{ marginTop: 10 }}>{auswahl}</div>
      </details>
    </div>
  );
}
