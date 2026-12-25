import { useEffect, useState } from "react";
import daten from "../../data/fakeFaktParty.json";
import { getAllBooks } from "../../lib/db/bibleDb";
import { kvGet, kvSet } from "../../lib/db/userDb";
import Header from "../../components/Header";

interface Fakt {
  id: string;
  fakt: string;
  stelle: { osis: string; kapitel: number; von: number; bis: number };
}

const FAKTEN = daten as Fakt[];
const MIN_SPIELER = 3;
const MAX_SPIELER = 12;

type Phase = "setup" | "verteilen" | "vorlesen" | "abstimmung" | "aufloesung";

interface Runde {
  /** Index -> Fakt, oder null fuer Faker */
  karten: (Fakt | null)[];
  start: number;
}

function mischen<T>(liste: T[]): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function FakeFaktPartyScreen() {
  const [phase, setPhase] = useState<Phase>("setup");
  const [namen, setNamen] = useState<string[]>(["", "", "", ""]);
  const [fakerAnzahl, setFakerAnzahl] = useState(1);
  const [runde, setRunde] = useState<Runde | null>(null);
  const [index, setIndex] = useState(0);
  const [aufgedeckt, setAufgedeckt] = useState(false);
  const [verdacht, setVerdacht] = useState<Set<number>>(new Set());
  const [punkte, setPunkte] = useState<number[]>([]);
  const [rundeNr, setRundeNr] = useState(0);
  const [buchNamen, setBuchNamen] = useState<Record<string, string>>({});
  const [zeigeRegeln, setZeigeRegeln] = useState(false);

  useEffect(() => {
    kvGet<string[]>("fakefakt_spieler").then((n) => n && n.length >= MIN_SPIELER && setNamen(n));
    getAllBooks().then((b) => setBuchNamen(Object.fromEntries(b.map((x) => [x.osis, x.name_de]))));
  }, []);

  const spieler = namen.map((n, i) => n.trim() || `Spieler ${i + 1}`);
  // Mindestens zwei Ehrliche, sonst gibt es nichts mehr herauszufinden
  const maxFaker = Math.max(1, namen.length - 2);

  useEffect(() => {
    setFakerAnzahl((f) => Math.min(f, Math.max(1, namen.length - 2)));
  }, [namen.length]);

  async function neueRunde(liste = spieler) {
    const gesehen = new Set((await kvGet<string[]>("fakefakt_party_gesehen")) ?? []);
    const stapel = [...mischen(FAKTEN.filter((f) => !gesehen.has(f.id))), ...mischen(FAKTEN.filter((f) => gesehen.has(f.id)))];
    const faker = new Set(mischen(liste.map((_, i) => i)).slice(0, Math.min(fakerAnzahl, maxFaker)));
    let naechster = 0;
    const karten = liste.map((_, i) => (faker.has(i) ? null : stapel[naechster++]));
    const benutzt = karten.filter((k): k is Fakt => !!k).map((k) => k.id);
    const neuGesehen = [...gesehen, ...benutzt];
    // Sind fast alle gespielt, beginnt der Stapel von vorn
    await kvSet("fakefakt_party_gesehen", neuGesehen.length >= FAKTEN.length - liste.length ? benutzt : neuGesehen);
    setRunde({ karten, start: Math.floor(Math.random() * liste.length) });
    setIndex(0);
    setAufgedeckt(false);
    setVerdacht(new Set());
    setRundeNr((r) => r + 1);
    setPhase("verteilen");
  }

  async function spielStarten() {
    await kvSet("fakefakt_spieler", namen);
    setPunkte(spieler.map(() => 0));
    setRundeNr(0);
    neueRunde();
  }

  function aufloesen() {
    if (!runde) return;
    const neu = [...punkte];
    runde.karten.forEach((karte, i) => {
      if (karte !== null) return;
      if (verdacht.has(i)) {
        // Faker erwischt: alle Ehrlichen bekommen einen Punkt
        runde.karten.forEach((k, j) => k !== null && (neu[j] += 1));
      } else {
        neu[i] += 2;
      }
    });
    setPunkte(neu);
    setPhase("aufloesung");
  }

  function stelleText(f: Fakt) {
    const { osis, kapitel, von, bis } = f.stelle;
    return `${buchNamen[osis] ?? osis} ${kapitel},${von}${bis > von ? `–${bis}` : ""}`;
  }

  // ---------- Einrichten ----------
  if (phase === "setup") {
    return (
      <div>
        <Header
          title="Fake oder Fakt"
          onBack
          right={
            <button className="chip" onClick={() => setZeigeRegeln((z) => !z)}>
              Regeln
            </button>
          }
        />
        {zeigeRegeln && (
          <div className="card" style={{ marginBottom: 12 }}>
            <p style={{ margin: "0 0 6px", fontWeight: 700 }}>So geht's</p>
            <p style={{ margin: "0 0 6px" }}>
              Das Handy geht reihum. Jeder bekommt einen echten, überraschenden Fakt aus der Bibel – nur die Faker nicht.
              Sie sehen „FAKE“ und müssen sich selbst etwas ausdenken, das wie ein echter Bibel-Fakt klingt.
            </p>
            <p style={{ margin: "0 0 6px" }}>
              Dann liest jeder seine Aussage vor. Diskutiert und stimmt ab: Wer hat gefakt?
            </p>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-muted)" }}>
              Punkte: Ein unentdeckter Faker bekommt 2 Punkte. Wird ein Faker erwischt, bekommen alle Ehrlichen 1 Punkt.
            </p>
          </div>
        )}
        <div className="card" style={{ marginBottom: 12 }}>
          <p style={{ fontWeight: 600, margin: "0 0 10px" }}>Wie viele spielen mit?</p>
          <div className="stepper" style={{ marginBottom: 14 }}>
            <button
              aria-label="Einen Spieler weniger"
              disabled={namen.length <= MIN_SPIELER}
              onClick={() => setNamen((prev) => prev.slice(0, -1))}
            >
              −
            </button>
            <span className="stepper-wert">
              <strong>{namen.length}</strong> Spieler
            </span>
            <button
              aria-label="Einen Spieler mehr"
              disabled={namen.length >= MAX_SPIELER}
              onClick={() => setNamen((prev) => [...prev, ""])}
            >
              +
            </button>
          </div>
          {namen.map((name, i) => (
            <div key={i} className="ff-spieler-zeile">
              <span className="ff-spieler-nr">{i + 1}</span>
              <input
                type="text"
                value={name}
                placeholder={`Name von Spieler ${i + 1}`}
                autoComplete="off"
                enterKeyHint="next"
                onChange={(e) => setNamen((prev) => prev.map((n, j) => (j === i ? e.target.value : n)))}
                style={{ flex: 1 }}
              />
              {namen.length > MIN_SPIELER && (
                <button
                  className="icon-btn"
                  aria-label={`${spieler[i]} entfernen`}
                  onClick={() => setNamen((prev) => prev.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="card" style={{ marginBottom: 12 }}>
          <p style={{ fontWeight: 600, margin: "0 0 10px" }}>Wie viele Faker?</p>
          <div className="stepper">
            <button aria-label="Einen Faker weniger" disabled={fakerAnzahl <= 1} onClick={() => setFakerAnzahl((f) => f - 1)}>
              −
            </button>
            <span className="stepper-wert">
              <strong>{fakerAnzahl}</strong> Faker
            </span>
            <button aria-label="Einen Faker mehr" disabled={fakerAnzahl >= maxFaker} onClick={() => setFakerAnzahl((f) => f + 1)}>
              +
            </button>
          </div>
          <p style={{ margin: "10px 0 0", fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center" }}>
            {namen.length - fakerAnzahl} bekommen einen echten Fakt, {fakerAnzahl} {fakerAnzahl === 1 ? "muss" : "müssen"} sich einen ausdenken.
          </p>
        </div>
        <button className="btn" style={{ width: "100%" }} onClick={spielStarten}>
          Spiel starten
        </button>
      </div>
    );
  }

  if (!runde) return null;
  const anzahlFaker = runde.karten.filter((k) => k === null).length;

  // ---------- Karten verteilen ----------
  if (phase === "verteilen") {
    const karte = runde.karten[index];
    return (
      <div className="ff-party-buehne">
        <p style={{ color: "var(--text-muted)", margin: 0 }}>
          Runde {rundeNr} · Karte {index + 1} von {spieler.length}
        </p>
        {!aufgedeckt ? (
          <>
            <p style={{ margin: 0 }}>Gib das Handy an</p>
            <h2 style={{ margin: 0, fontSize: "2rem" }}>{spieler[index]}</h2>
            <button className="btn" onClick={() => setAufgedeckt(true)}>
              Ich bin {spieler[index]} – aufdecken
            </button>
          </>
        ) : (
          <>
            <div className={`card ff-party-karte${karte ? "" : " fake"}`}>
              {karte ? (
                <>
                  <p style={{ margin: "0 0 8px", fontSize: "0.85rem", fontWeight: 700 }}>DEIN FAKT</p>
                  <p style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, lineHeight: 1.4 }}>{karte.fakt}</p>
                  <p style={{ margin: "12px 0 0", fontSize: "0.82rem" }}>Das steht wirklich so in der Bibel. Lies es gleich genau so vor.</p>
                </>
              ) : (
                <>
                  <p style={{ margin: "0 0 8px", fontSize: "2rem", fontWeight: 700 }}>FAKE</p>
                  <p style={{ margin: 0, lineHeight: 1.45 }}>
                    Du hast keinen echten Fakt. Denk dir eine Aussage aus, die wie ein überraschender Bibel-Fakt klingt – so,
                    dass niemand es merkt.
                  </p>
                  {anzahlFaker > 1 && (
                    <p style={{ margin: "10px 0 0", fontSize: "0.85rem" }}>
                      {anzahlFaker === 2 ? "Es gibt noch einen weiteren Faker." : `Es gibt noch ${anzahlFaker - 1} weitere Faker.`}
                    </p>
                  )}
                </>
              )}
            </div>
            <button
              className="btn secondary"
              onClick={() => {
                setAufgedeckt(false);
                if (index + 1 >= spieler.length) setPhase("vorlesen");
                else setIndex((i) => i + 1);
              }}
            >
              {index + 1 >= spieler.length ? "Verdecken – los geht's" : "Verdecken und weitergeben"}
            </button>
          </>
        )}
      </div>
    );
  }

  // ---------- Vorlesen ----------
  if (phase === "vorlesen") {
    const reihenfolge = spieler.map((_, i) => (runde.start + i) % spieler.length);
    return (
      <div>
        <Header title="Fake oder Fakt" onBack />
        <div className="card" style={{ marginBottom: 12 }}>
          <p style={{ margin: 0, fontWeight: 700 }}>Jetzt liest jeder reihum seine Aussage vor</p>
          <p style={{ margin: "6px 0 0", fontSize: "0.9rem" }}>
            {anzahlFaker === 1 ? "Einer von euch hat gefakt." : `${anzahlFaker} von euch haben gefakt.`} Hört genau hin, fragt nach –
            und dann diskutiert: Wer war's?
          </p>
        </div>
        {reihenfolge.map((i, platz) => (
          <div key={i} className="rangliste-zeile">
            <span className="rangliste-platz">{platz + 1}</span>
            <span style={{ flex: 1, fontWeight: 600 }}>{spieler[i]}</span>
            {platz === 0 && <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>fängt an</span>}
          </div>
        ))}
        <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={() => setPhase("abstimmung")}>
          Zur Abstimmung
        </button>
      </div>
    );
  }

  // ---------- Abstimmung ----------
  if (phase === "abstimmung") {
    return (
      <div>
        <Header title="Wer hat gefakt?" onBack />
        <p style={{ marginTop: 0 }}>
          Einigt euch und tippt {anzahlFaker === 1 ? "den Faker" : `die ${anzahlFaker} Faker`} an.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {spieler.map((name, i) => {
            const gewaehlt = verdacht.has(i);
            return (
              <button
                key={i}
                className={`ff-party-name${gewaehlt ? " gewaehlt" : ""}`}
                aria-pressed={gewaehlt}
                onClick={() =>
                  setVerdacht((v) => {
                    const neu = new Set(v);
                    if (neu.has(i)) neu.delete(i);
                    else if (neu.size < anzahlFaker) neu.add(i);
                    return neu;
                  })
                }
              >
                {name}
              </button>
            );
          })}
        </div>
        <button className="btn" style={{ width: "100%", marginTop: 16 }} disabled={verdacht.size !== anzahlFaker} onClick={aufloesen}>
          Auflösen
        </button>
      </div>
    );
  }

  // ---------- Aufloesung ----------
  const erwischt = runde.karten.filter((k, i) => k === null && verdacht.has(i)).length;
  const rangfolge = spieler.map((name, i) => ({ name, punkte: punkte[i] ?? 0 })).sort((a, b) => b.punkte - a.punkte);
  return (
    <div>
      <Header title="Auflösung" onBack />
      <div className="card" style={{ textAlign: "center", marginBottom: 14 }}>
        <p style={{ margin: 0, fontSize: "1.4rem", fontWeight: 700 }}>
          {erwischt === anzahlFaker ? "Alle Faker erwischt!" : erwischt === 0 ? "Die Faker haben gewonnen!" : `${erwischt} von ${anzahlFaker} Fakern erwischt`}
        </p>
      </div>
      {runde.karten.map((karte, i) => (
        <div key={i} className="card" style={{ marginBottom: 8, borderColor: karte ? undefined : "var(--fehler-fg)" }}>
          <p style={{ margin: 0, display: "flex", justifyContent: "space-between", gap: 8, fontWeight: 700 }}>
            <span>{spieler[i]}</span>
            <span style={{ fontSize: "0.82rem", color: karte ? (verdacht.has(i) ? "var(--fehler-fg)" : "var(--text-muted)") : "var(--fehler-fg)" }}>
              {karte ? (verdacht.has(i) ? "zu Unrecht verdächtigt" : "ehrlich") : verdacht.has(i) ? "FAKER – erwischt" : "FAKER – entkommen"}
            </span>
          </p>
          {karte && (
            <p style={{ margin: "6px 0 0", fontSize: "0.92rem" }}>
              {karte.fakt} <span style={{ color: "var(--text-muted)" }}>({stelleText(karte)})</span>
            </p>
          )}
        </div>
      ))}
      <h3>Punktestand nach {rundeNr} {rundeNr === 1 ? "Runde" : "Runden"}</h3>
      {rangfolge.map((r, platz) => (
        <div key={r.name + platz} className="rangliste-zeile">
          <span className={`rangliste-platz${platz === 0 && r.punkte > 0 ? " erster" : ""}`}>{platz + 1}</span>
          <span style={{ flex: 1 }}>{r.name}</span>
          <span>{r.punkte} P.</span>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button className="btn secondary" style={{ flex: 1 }} onClick={() => setPhase("setup")}>
          Spieler ändern
        </button>
        <button className="btn" style={{ flex: 1 }} onClick={() => neueRunde()}>
          Nächste Runde
        </button>
      </div>
    </div>
  );
}
