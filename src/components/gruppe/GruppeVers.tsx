import { useEffect, useState } from "react";
import type { BookMeta, GruppenVers, LesegruppeMitglied, VerseRow } from "../../types";
import { getChapterCount, getVerseRange } from "../../lib/db/bibleDb";
import { gruppeAktion } from "../../lib/db/freundeApi";
import { addLernVers, datumLokal, listLernverse } from "../../lib/db/userDb";
import { useSettings } from "../../lib/SettingsContext";
import { useFlipNavigate } from "../../lib/pageFlip";

export default function GruppeVers({
  gruppeId,
  vers,
  mitglieder,
  meinId,
  buecher,
  onAktualisiert,
}: {
  gruppeId: string;
  vers: GruppenVers | null;
  mitglieder: LesegruppeMitglied[];
  meinId: string;
  buecher: BookMeta[];
  onAktualisiert: () => void;
}) {
  const { settings } = useSettings();
  const navigate = useFlipNavigate();
  const [verse, setVerse] = useState<VerseRow[]>([]);
  const [waehlen, setWaehlen] = useState(false);
  const [osis, setOsis] = useState("JHN");
  const [kapitelAnzahl, setKapitelAnzahl] = useState(0);
  const [kapitel, setKapitel] = useState(3);
  const [von, setVon] = useState(16);
  const [bis, setBis] = useState(16);
  const [vorschau, setVorschau] = useState<VerseRow[]>([]);
  const [fehler, setFehler] = useState("");

  const uebersetzung = settings?.standardUebersetzung ?? "LUT1912";

  useEffect(() => {
    if (vers) getVerseRange(vers.osis, vers.kapitel, vers.von, vers.bis, uebersetzung).then(setVerse);
  }, [vers, uebersetzung]);

  useEffect(() => {
    getChapterCount(osis).then(setKapitelAnzahl);
  }, [osis]);

  useEffect(() => {
    if (waehlen) getVerseRange(osis, kapitel, von, Math.max(von, bis), uebersetzung).then(setVorschau);
  }, [waehlen, osis, kapitel, von, bis, uebersetzung]);

  async function aktion(fn: () => Promise<void>) {
    setFehler("");
    try {
      await fn();
      onAktualisiert();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Hat nicht geklappt.");
    }
  }

  async function ueben() {
    if (!vers) return;
    const vorhanden = (await listLernverse()).some((l) => l.osis === vers.osis && l.kapitel === vers.kapitel && l.vers === vers.von);
    if (!vorhanden) await addLernVers({ osis: vers.osis, kapitel: vers.kapitel, vers: vers.von, uebersetzung });
    navigate("/lernen");
  }

  const ichKann = vers?.gelernt.includes(meinId) ?? false;
  const stelle = vers ? `${verse[0]?.bookName ?? vers.osis} ${vers.kapitel},${vers.von}${vers.bis > vers.von ? `–${vers.bis}` : ""}` : "";

  return (
    <div>
      {fehler && <p style={{ color: "var(--fehler-fg)" }}>{fehler}</p>}
      {vers && !waehlen && (
        <div className="card" style={{ marginBottom: 12 }}>
          <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)" }}>Vers der Woche</p>
          <p style={{ margin: "8px 0", fontStyle: "italic", lineHeight: 1.5 }}>„{verse.map((v) => v.text).join(" ")}“</p>
          <p style={{ margin: 0, fontWeight: 700 }}>{stelle}</p>
          <div style={{ marginTop: 12 }}>
            {mitglieder.map((m) => {
              const kann = vers.gelernt.includes(m.id);
              return (
                <div key={m.id} className="rangliste-zeile">
                  <span className={`rangliste-platz${kann ? " erster" : ""}`}>{kann ? "✓" : ""}</span>
                  <span style={{ flex: 1, fontWeight: m.id === meinId ? 700 : 500 }}>{m.id === meinId ? "Du" : m.name}</span>
                  <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{kann ? "kann ihn" : "übt noch"}</span>
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="btn secondary" style={{ flex: 1 }} onClick={ueben}>
              Üben
            </button>
            <button
              className={`btn ${ichKann ? "secondary" : ""}`}
              style={{ flex: 1 }}
              onClick={() => aktion(() => gruppeAktion("gruppe-vers-gelernt", { gruppeId, gelernt: !ichKann }))}
            >
              {ichKann ? "Doch noch nicht" : "✓ Ich kann ihn"}
            </button>
          </div>
        </div>
      )}
      {!vers && !waehlen && <p style={{ color: "var(--text-muted)" }}>Noch kein Vers der Woche. Sucht euch einen aus und lernt ihn gemeinsam auswendig.</p>}
      {!waehlen && (
        <button className="btn secondary" style={{ width: "100%" }} onClick={() => setWaehlen(true)}>
          {vers ? "Neuen Vers der Woche wählen" : "Vers der Woche wählen"}
        </button>
      )}
      {waehlen && (
        <div className="card">
          <select
            value={osis}
            onChange={(e) => {
              setOsis(e.target.value);
              setKapitel(1);
              setVon(1);
              setBis(1);
            }}
          >
            {buecher.map((b) => (
              <option key={b.osis} value={b.osis}>
                {b.name_de}
              </option>
            ))}
          </select>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
            <select value={kapitel} onChange={(e) => setKapitel(Number(e.target.value))} aria-label="Kapitel" style={{ flex: 1, width: "auto" }}>
              {Array.from({ length: kapitelAnzahl }, (_, i) => i + 1).map((k) => (
                <option key={k} value={k}>
                  Kap. {k}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={von}
              onChange={(e) => {
                const v = Math.max(1, Number(e.target.value) || 1);
                setVon(v);
                if (bis < v) setBis(v);
              }}
              aria-label="Von Vers"
              style={{ width: 70 }}
            />
            <span style={{ color: "var(--text-muted)" }}>bis</span>
            <input
              type="number"
              min={von}
              value={bis}
              onChange={(e) => setBis(Math.max(von, Number(e.target.value) || von))}
              aria-label="Bis Vers"
              style={{ width: 70 }}
            />
          </div>
          <p style={{ margin: "10px 0 0", fontStyle: "italic", fontSize: "0.92rem", minHeight: 20 }}>
            {vorschau.length ? `„${vorschau.map((v) => v.text).join(" ")}“` : "Diesen Vers gibt es nicht."}
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button className="btn secondary" style={{ flex: 1 }} onClick={() => setWaehlen(false)}>
              Abbrechen
            </button>
            <button
              className="btn"
              style={{ flex: 1 }}
              disabled={vorschau.length === 0}
              onClick={() =>
                aktion(async () => {
                  await gruppeAktion("gruppe-vers", {
                    gruppeId,
                    osis,
                    kapitel,
                    von,
                    bis: von + vorschau.length - 1,
                    seit: datumLokal(),
                    versText: vorschau.map((v) => v.text).join(" "),
                  });
                  setWaehlen(false);
                })
              }
            >
              Für die Gruppe festlegen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
