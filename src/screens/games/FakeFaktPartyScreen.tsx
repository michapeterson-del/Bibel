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

const NACH_ID = new Map(FAKTEN.map((f) => [f.id, f]));
const VERLAUF_KEY = "fakefakt_party_verlauf";
const kapitelVon = (f: Fakt) => `${f.stelle.osis} ${f.stelle.kapitel}`;

/**
 * Zieht Fakten, die am längsten nicht dran waren. Der Verlauf merkt sich die
 * gespielten Fakten (älteste zuerst); erst wenn alle durch sind, kommen die
 * ältesten wieder. Zusätzlich keine zwei Fakten aus demselben Kapitel in einer
 * Runde und keins aus den Kapiteln der letzten Runden.
 */
async function faktenZiehen(anzahl: number): Promise<Fakt[]> {
  const verlauf = ((await kvGet<string[]>(VERLAUF_KEY)) ?? []).filter((id) => NACH_ID.has(id));
  const gespielt = new Set(verlauf);
  const kuerzlich = new Set(verlauf.slice(-3 * MAX_SPIELER).map((id) => kapitelVon(NACH_ID.get(id)!)));
  const frisch = mischen(FAKTEN.filter((f) => !gespielt.has(f.id)));
  const aelteste = verlauf.map((id) => NACH_ID.get(id)!);
  const gewaehlt: Fakt[] = [];
  const kapitel = new Set<string>();
  const durchgaenge: [Fakt[], boolean][] = [
    [frisch, true],
    [[...frisch, ...aelteste], true],
    [[...frisch, ...aelteste], false],
  ];
  for (const [kandidaten, streng] of durchgaenge) {
    for (const f of kandidaten) {
      if (gewaehlt.length >= anzahl) break;
      if (gewaehlt.includes(f)) continue;
      const k = kapitelVon(f);
      if (streng && (kapitel.has(k) || kuerzlich.has(k))) continue;
      gewaehlt.push(f);
      kapitel.add(k);
    }
  }
  const ids = new Set(gewaehlt.map((f) => f.id));
  // Höchstens so viele merken, dass immer genug Neue übrig bleiben
  const neu = [...verlauf.filter((id) => !ids.has(id)), ...ids].slice(-(FAKTEN.length - 2 * MAX_SPIELER));
  await kvSet(VERLAUF_KEY, neu);
  return mischen(gewaehlt);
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
  const [rundenPunkte, setRundenPunkte] = useState<number[]>([]);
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
    const faker = new Set(mischen(liste.map((_, i) => i)).slice(0, Math.min(fakerAnzahl, maxFaker)));
    const gezogen = await faktenZiehen(liste.length - faker.size);
    let naechster = 0;
    const karten = liste.map((_, i) => (faker.has(i) ? null : gezogen[naechster++]));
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
    const plus = runde.karten.map(() => 0);
    runde.karten.forEach((karte, i) => {
      if (karte !== null) return;
      if (verdacht.has(i)) {
        // Faker erwischt: alle Ehrlichen bekommen einen Punkt
        runde.karten.forEach((k, j) => k !== null && (plus[j] += 1));
      } else {
        plus[i] += 2;
      }
    });
    setRundenPunkte(plus);
    setPunkte(punkte.map((p, i) => p + plus[i]));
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
  const ergebnis = erwischt === anzahlFaker ? "gewonnen" : erwischt === 0 ? "verloren" : "teils";
  const fakerIdx = runde.karten.flatMap((k, i) => (k === null ? [i] : []));
  const ehrlichIdx = runde.karten.flatMap((k, i) => (k !== null ? [i] : []));
  const getippt = [...verdacht].map((i) => spieler[i]);
  const rangfolge = spieler
    .map((name, i) => ({ name, punkte: punkte[i] ?? 0, plus: rundenPunkte[i] ?? 0 }))
    .sort((a, b) => b.punkte - a.punkte);
  // Gleiche Punkte = gleicher Platz
  const plaetze = rangfolge.map((r) => rangfolge.findIndex((x) => x.punkte === r.punkte) + 1);
  const plusText = (n: number) => (n > 0 ? `+${n} ${n === 1 ? "Punkt" : "Punkte"}` : null);

  return (
    <div style={{ paddingBottom: 24 }}>
      <Header title="Auflösung" onBack />
      <div className={`ff-ergebnis ${ergebnis}`}>
        <p className="ff-ergebnis-titel">
          {ergebnis === "gewonnen"
            ? anzahlFaker === 1
              ? "Faker erwischt!"
              : "Alle Faker erwischt!"
            : ergebnis === "verloren"
              ? anzahlFaker === 1
                ? "Der Faker ist entkommen!"
                : "Die Faker sind entkommen!"
              : `${erwischt} von ${anzahlFaker} Fakern erwischt`}
        </p>
        <p style={{ margin: "6px 0 0" }}>Ihr habt auf {getippt.join(" und ")} getippt.</p>
      </div>

      <p className="ff-abschnitt">{anzahlFaker === 1 ? "Der Faker" : "Die Faker"}</p>
      {fakerIdx.map((i) => (
        <div key={i} className="ff-reveal faker">
          <div className="ff-reveal-kopf">
            <span className="ff-reveal-name">{spieler[i]}</span>
            <span className={`ff-pill ${verdacht.has(i) ? "gut" : "schlecht"}`}>{verdacht.has(i) ? "erwischt" : "entkommen"}</span>
          </div>
          <p style={{ margin: "6px 0 0" }}>Hat sich die Aussage nur ausgedacht.</p>
          {plusText(rundenPunkte[i]) && <p className="ff-plus">{plusText(rundenPunkte[i])}</p>}
        </div>
      ))}

      <p className="ff-abschnitt">Die echten Fakten</p>
      {ehrlichIdx.map((i) => {
        const karte = runde.karten[i]!;
        return (
          <div key={i} className="ff-reveal">
            <div className="ff-reveal-kopf">
              <span className="ff-reveal-name">{spieler[i]}</span>
              {verdacht.has(i) && <span className="ff-pill warn">zu Unrecht verdächtigt</span>}
            </div>
            <p className="ff-reveal-fakt">{karte.fakt}</p>
            <p className="ff-reveal-stelle">{stelleText(karte)}</p>
            {plusText(rundenPunkte[i]) && <p className="ff-plus">{plusText(rundenPunkte[i])}</p>}
          </div>
        );
      })}

      <p className="ff-abschnitt">Punktestand nach {rundeNr} {rundeNr === 1 ? "Runde" : "Runden"}</p>
      <div className="card" style={{ padding: "6px 10px" }}>
        {rangfolge.map((r, n) => (
          <div key={r.name + n} className="rangliste-zeile">
            <span className={`rangliste-platz${plaetze[n] === 1 && r.punkte > 0 ? " erster" : ""}`}>{plaetze[n]}</span>
            <span style={{ flex: 1, fontWeight: 600 }}>{r.name}</span>
            {r.plus > 0 && <span className="ff-plus-klein">+{r.plus}</span>}
            <span style={{ minWidth: 44, textAlign: "right", fontWeight: 700 }}>{r.punkte} P.</span>
          </div>
        ))}
      </div>

      <button className="btn" style={{ width: "100%", marginTop: 18 }} onClick={() => neueRunde()}>
        Nächste Runde
      </button>
      <button className="btn secondary" style={{ width: "100%", marginTop: 8 }} onClick={() => setPhase("setup")}>
        Spieler ändern
      </button>
    </div>
  );
}
