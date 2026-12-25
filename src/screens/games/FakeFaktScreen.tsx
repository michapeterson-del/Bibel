import { useEffect, useRef, useState } from "react";
import daten from "../../data/fakeFakt.json";
import { getVerseRange } from "../../lib/db/bibleDb";
import { kvGet, kvSet } from "../../lib/db/userDb";
import { useFlipNavigate } from "../../lib/pageFlip";
import Header from "../../components/Header";

interface Aussage {
  id: string;
  aussage: string;
  fakt: boolean;
  erklaerung: string;
  stelle?: { osis: string; kapitel: number; von: number; bis: number };
}

const ALLE = daten as Aussage[];
const RUNDE = 15;
const BLITZ_SEKUNDEN = 60;
type Modus = "runde" | "blitz";

function mischen<T>(liste: T[]): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ungefaehr halb Fakes, halb Fakten - sonst koennte man einfach immer
 * "Fakt" druecken. Noch nicht gesehene Aussagen kommen zuerst dran. */
function stapelBauen(anzahl: number, gesehen: Set<string>): Aussage[] {
  const sortiert = (liste: Aussage[]) => {
    const neu = mischen(liste.filter((a) => !gesehen.has(a.id)));
    const alt = mischen(liste.filter((a) => gesehen.has(a.id)));
    return [...neu, ...alt];
  };
  const fakes = sortiert(ALLE.filter((a) => !a.fakt));
  const fakten = sortiert(ALLE.filter((a) => a.fakt));
  const halbe = Math.min(Math.ceil(anzahl / 2), fakes.length, fakten.length);
  return mischen([...fakes.slice(0, halbe), ...fakten.slice(0, Math.min(anzahl - halbe, halbe))]);
}

function stelleText(a: Aussage, bookName?: string) {
  if (!a.stelle) return "";
  const { kapitel, von, bis } = a.stelle;
  return `${bookName ?? a.stelle.osis} ${kapitel},${von}${bis > von ? `–${bis}` : ""}`;
}

function Beleg({ aussage }: { aussage: Aussage }) {
  const [text, setText] = useState("");
  const [buch, setBuch] = useState<string>();
  useEffect(() => {
    setText("");
    const s = aussage.stelle;
    if (!s) return;
    getVerseRange(s.osis, s.kapitel, s.von, s.bis, "LUT1912").then((rows) => {
      setText(rows.map((r) => r.text).join(" "));
      setBuch(rows[0]?.bookName);
    });
  }, [aussage]);
  if (!aussage.stelle || !text) return null;
  return (
    <p className="ff-beleg">
      „{text.length > 260 ? `${text.slice(0, 260)}…` : text}“ <strong>({stelleText(aussage, buch)})</strong>
    </p>
  );
}

export default function FakeFaktScreen() {
  const navigate = useFlipNavigate();
  const [phase, setPhase] = useState<"start" | "spiel" | "ende">("start");
  const [modus, setModus] = useState<Modus>("runde");
  const [stapel, setStapel] = useState<Aussage[]>([]);
  const [index, setIndex] = useState(0);
  const [antwort, setAntwort] = useState<boolean | null>(null);
  const [richtig, setRichtig] = useState(0);
  const [serie, setSerie] = useState(0);
  const [besteSerie, setBesteSerie] = useState(0);
  const [fehler, setFehler] = useState<Aussage[]>([]);
  const [rest, setRest] = useState(BLITZ_SEKUNDEN);
  const [blitzFarbe, setBlitzFarbe] = useState<"" | "gut" | "schlecht">("");
  const [bestwerte, setBestwerte] = useState<Record<Modus, number>>({ runde: 0, blitz: 0 });
  const [neuerRekord, setNeuerRekord] = useState(false);
  const endeRef = useRef(0);
  const richtigRef = useRef(0);

  useEffect(() => {
    kvGet<Record<Modus, number>>("fakefakt_bestwerte").then((b) => b && setBestwerte(b));
  }, []);

  async function starten(m: Modus) {
    const gesehen = new Set((await kvGet<string[]>("fakefakt_gesehen")) ?? []);
    setModus(m);
    setStapel(stapelBauen(m === "runde" ? RUNDE : ALLE.length, gesehen));
    setIndex(0);
    setAntwort(null);
    setRichtig(0);
    richtigRef.current = 0;
    setSerie(0);
    setBesteSerie(0);
    setFehler([]);
    setNeuerRekord(false);
    setBlitzFarbe("");
    setRest(BLITZ_SEKUNDEN);
    endeRef.current = Date.now() + BLITZ_SEKUNDEN * 1000;
    setPhase("spiel");
  }

  async function beenden(punkte: number) {
    if (punkte > bestwerte[modus]) {
      const neu = { ...bestwerte, [modus]: punkte };
      setBestwerte(neu);
      setNeuerRekord(true);
      await kvSet("fakefakt_bestwerte", neu);
    }
    setPhase("ende");
  }

  useEffect(() => {
    if (phase !== "spiel" || modus !== "blitz") return;
    const id = window.setInterval(() => {
      const sekunden = Math.max(0, Math.ceil((endeRef.current - Date.now()) / 1000));
      setRest(sekunden);
      if (sekunden === 0) {
        window.clearInterval(id);
        beenden(richtigRef.current);
      }
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, modus]);

  const aktuell = stapel[index];

  async function tippen(sagtFakt: boolean) {
    if (!aktuell || antwort !== null || (modus === "blitz" && Date.now() >= endeRef.current)) return;
    const korrekt = sagtFakt === aktuell.fakt;
    const neueRichtig = richtig + (korrekt ? 1 : 0);
    setRichtig(neueRichtig);
    richtigRef.current = neueRichtig;
    const neueSerie = korrekt ? serie + 1 : 0;
    setSerie(neueSerie);
    setBesteSerie((b) => Math.max(b, neueSerie));
    if (!korrekt) setFehler((f) => [...f, aktuell]);
    const gesehen = (await kvGet<string[]>("fakefakt_gesehen")) ?? [];
    if (!gesehen.includes(aktuell.id)) kvSet("fakefakt_gesehen", [...gesehen, aktuell.id]);

    if (modus === "blitz") {
      setBlitzFarbe(korrekt ? "gut" : "schlecht");
      window.setTimeout(() => {
        setBlitzFarbe("");
        if (index + 1 >= stapel.length) beenden(neueRichtig);
        else setIndex((i) => i + 1);
      }, 350);
      return;
    }
    setAntwort(sagtFakt);
  }

  function weiter() {
    if (index + 1 >= stapel.length) {
      beenden(richtig);
      return;
    }
    setIndex((i) => i + 1);
    setAntwort(null);
  }

  if (phase === "start") {
    return (
      <div>
        <Header title="Fake oder Fakt" onBack />
        <button
          className="tile"
          style={{ marginBottom: 20, background: "var(--rose-bg)", color: "var(--rose-fg)" }}
          onClick={() => navigate("/spiele/fakefakt/party")}
        >
          <span className="tile-title">Partyspiel</span>
          <span className="tile-sub">Handy herumreichen: Jeder bekommt einen verrückten Bibel-Fakt – wer hat den Fake?</span>
        </button>
        <h3 style={{ marginBottom: 4 }}>Allein spielen</h3>
        <p style={{ marginTop: 0, fontSize: "0.9rem", color: "var(--text-muted)" }}>
          Steht das wirklich so in der Bibel – oder ist es ein Fake? {ALLE.length} Aussagen mit Auflösung und Bibelstelle.
        </p>
        <button className="tile" style={{ marginBottom: 12, background: "var(--blau-hell-bg)", color: "var(--blau-hell-fg)" }} onClick={() => starten("runde")}>
          <span className="tile-title">Runde spielen</span>
          <span className="tile-sub">
            {RUNDE} Aussagen mit Auflösung{bestwerte.runde ? ` · Bestwert: ${bestwerte.runde}/${RUNDE}` : ""}
          </span>
        </button>
        <button className="tile" style={{ background: "var(--gelb-bg)", color: "var(--gelb-fg)" }} onClick={() => starten("blitz")}>
          <span className="tile-title">{BLITZ_SEKUNDEN}-Sekunden-Blitz</span>
          <span className="tile-sub">
            So viele wie möglich in einer Minute{bestwerte.blitz ? ` · Bestwert: ${bestwerte.blitz} richtig` : ""}
          </span>
        </button>
        <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: 14 }}>
          Tipp: Spielt es zu zweit oder in der Gruppe – einer liest vor, alle rufen „Fake!“ oder „Fakt!“.
        </p>
      </div>
    );
  }

  if (phase === "ende") {
    return (
      <div>
        <Header title="Fake oder Fakt" onBack />
        <div className="card" style={{ textAlign: "center", marginBottom: 16 }}>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>{modus === "runde" ? "Dein Ergebnis" : "In 60 Sekunden"}</p>
          <p style={{ margin: "6px 0", fontSize: "2.4rem", fontWeight: 700 }}>
            {modus === "runde" ? `${richtig} / ${stapel.length}` : `${richtig} richtig`}
          </p>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>
            {neuerRekord ? "Neuer Bestwert! " : ""}Längste Serie: {besteSerie}
            {modus === "blitz" && fehler.length > 0 ? ` · ${fehler.length} falsch` : ""}
          </p>
        </div>
        {fehler.length > 0 && (
          <>
            <h3>Das solltest du dir merken</h3>
            {fehler.map((a) => (
              <div key={a.id} className="card" style={{ marginBottom: 8 }}>
                <p style={{ margin: 0, fontWeight: 700 }}>{a.aussage}</p>
                <p style={{ margin: "4px 0 0", fontSize: "0.85rem", fontWeight: 700, color: a.fakt ? "var(--salbei-fg)" : "var(--fehler-fg)" }}>
                  {a.fakt ? "Fakt" : "Fake"}
                </p>
                <p style={{ margin: "4px 0 0", fontSize: "0.9rem" }}>{a.erklaerung}</p>
                {a.stelle && <p style={{ margin: "4px 0 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>{stelleText(a)}</p>}
              </div>
            ))}
          </>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button className="btn secondary" style={{ flex: 1 }} onClick={() => navigate(-1)}>
            Zu den Spielen
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={() => starten(modus)}>
            Nochmal
          </button>
        </div>
      </div>
    );
  }

  if (!aktuell) return null;
  const korrekt = antwort !== null && antwort === aktuell.fakt;

  return (
    <div>
      <Header title="Fake oder Fakt" onBack />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", color: "var(--text-muted)", marginBottom: 8 }}>
        <span>{modus === "runde" ? `Aussage ${index + 1} von ${stapel.length}` : `Noch ${rest} s`}</span>
        <span>
          {richtig} richtig{serie >= 3 ? ` · Serie ${serie}` : ""}
        </span>
      </div>
      {modus === "blitz" && (
        <div className="ff-zeit">
          <span style={{ width: `${(rest / BLITZ_SEKUNDEN) * 100}%` }} />
        </div>
      )}

      <div
        key={aktuell.id}
        className={`card ff-karte${antwort !== null ? (korrekt ? " gut" : " schlecht") : ""}${blitzFarbe ? ` ${blitzFarbe}` : ""}`}
      >
        <p className="ff-aussage">{aktuell.aussage}</p>
      </div>

      {antwort === null ? (
        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
          <button className="ff-knopf fake" onClick={() => tippen(false)}>
            Fake
          </button>
          <button className="ff-knopf fakt" onClick={() => tippen(true)}>
            Fakt
          </button>
        </div>
      ) : (
        <div className="card" style={{ marginTop: 14 }}>
          <p style={{ margin: 0, fontWeight: 700, fontSize: "1.1rem" }}>
            {korrekt ? "Richtig!" : "Leider daneben."} Das ist ein {aktuell.fakt ? "Fakt" : "Fake"}.
          </p>
          <p style={{ margin: "8px 0 0" }}>{aktuell.erklaerung}</p>
          <Beleg aussage={aktuell} />
          <button className="btn" style={{ width: "100%", marginTop: 12 }} onClick={weiter}>
            {index + 1 >= stapel.length ? "Ergebnis ansehen" : "Weiter"}
          </button>
        </div>
      )}
    </div>
  );
}
