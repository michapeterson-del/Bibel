import { useEffect, useState, type ReactNode } from "react";
import { getAllBooks } from "../lib/db/bibleDb";
import { fotoHochladen, getMeinFreundeKonto, kapitelGelesenMelden } from "../lib/db/freundeApi";
import { berechneRueckblick, verfuegbareJahre, type Rueckblick } from "../lib/rueckblick";
import { erzeugeRueckblickBild } from "../lib/leseBild";
import { bufferZuBase64 } from "../lib/bildKompression";
import { BUCH_INFOS } from "../lib/buchInfos";
import Header from "../components/Header";
import Skelett from "../components/Skelett";

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

function Gross({ children }: { children: ReactNode }) {
  return <p className="rueckblick-zahl">{children}</p>;
}

export default function RueckblickScreen() {
  const [jahre, setJahre] = useState<number[]>([]);
  const [jahr, setJahr] = useState(new Date().getFullYear());
  const [daten, setDaten] = useState<Rueckblick | null>(null);
  const [namen, setNamen] = useState<Record<string, string>>({});
  const [folie, setFolie] = useState(0);
  const [hatFreundeKonto, setHatFreundeKonto] = useState(false);
  const [postStatus, setPostStatus] = useState<"" | "laedt" | "fertig">("");
  const [fehler, setFehler] = useState("");

  useEffect(() => {
    verfuegbareJahre().then(setJahre);
    getAllBooks().then((b) => setNamen(Object.fromEntries(b.map((x) => [x.osis, x.name_de]))));
    getMeinFreundeKonto().then((k) => setHatFreundeKonto(!!k));
  }, []);

  useEffect(() => {
    setDaten(null);
    setFolie(0);
    setPostStatus("");
    berechneRueckblick(jahr).then(setDaten);
  }, [jahr]);

  if (!daten) return <Skelett />;

  const topName = daten.topBuch ? namen[daten.topBuch.osis] ?? daten.topBuch.osis : "";
  const leer = daten.kapitel === 0 && daten.lesetage === 0;
  const maxMonat = Math.max(1, ...daten.monate);

  const folien: ReactNode[] = leer
    ? [
        <>
          <p className="rueckblick-klein">Dein Bibeljahr {jahr}</p>
          <p className="rueckblick-titel">Hier ist noch alles leer</p>
          <p className="rueckblick-klein">Trag ein, was du liest – am Ende des Jahres steht hier dein Rückblick.</p>
        </>,
      ]
    : [
        <>
          <p className="rueckblick-klein">Dein</p>
          <p className="rueckblick-titel">Bibeljahr</p>
          <Gross>{jahr}</Gross>
          <p className="rueckblick-klein">Tippe, um weiterzublättern</p>
        </>,
        <>
          <p className="rueckblick-klein">Du hast gelesen</p>
          <Gross>{daten.kapitel}</Gross>
          <p className="rueckblick-titel">Kapitel</p>
          <p className="rueckblick-klein">Das sind {daten.prozentBibel.toLocaleString("de-DE")} % der ganzen Bibel.</p>
        </>,
        <>
          <p className="rueckblick-klein">An</p>
          <Gross>{daten.lesetage}</Gross>
          <p className="rueckblick-titel">{daten.lesetage === 1 ? "Tag" : "Tagen"} warst du dabei</p>
          <p className="rueckblick-klein">
            Deine längste Serie: {daten.laengsteSerie} {daten.laengsteSerie === 1 ? "Tag" : "Tage"} am Stück
          </p>
        </>,
        ...(daten.topBuch
          ? [
              <>
                <p className="rueckblick-klein">Dein Buch des Jahres</p>
                <p className="rueckblick-titel" style={{ fontSize: "2.4rem" }}>
                  {topName}
                </p>
                <p className="rueckblick-klein">mit {daten.topBuch.anzahl} gelesenen Kapiteln</p>
                {BUCH_INFOS[daten.topBuch.osis] && (
                  <p className="rueckblick-klein" style={{ marginTop: 18, fontStyle: "italic" }}>
                    {BUCH_INFOS[daten.topBuch.osis].worum}
                  </p>
                )}
              </>,
            ]
          : []),
        ...(daten.lieblingsmonat !== undefined
          ? [
              <>
                <p className="rueckblick-klein">Dein Lesemonat</p>
                <p className="rueckblick-titel">{MONATE[daten.lieblingsmonat]}</p>
                <div className="rueckblick-monate">
                  {daten.monate.map((n, i) => (
                    <div key={i} title={`${MONATE[i]}: ${n}`}>
                      <span style={{ height: `${(n / maxMonat) * 100}%`, opacity: i === daten.lieblingsmonat ? 1 : 0.5 }} />
                      <small>{MONATE[i][0]}</small>
                    </div>
                  ))}
                </div>
              </>,
            ]
          : []),
        <>
          <p className="rueckblick-klein">Unterwegs in</p>
          <Gross>{daten.buecher}</Gross>
          <p className="rueckblick-titel">{daten.buecher === 1 ? "Buch" : "Büchern"} der Bibel</p>
          <p className="rueckblick-klein">
            {daten.gedanken > 0 ? `${daten.gedanken} Gedanken notiert · ` : ""}
            {daten.abzeichen} Abzeichen gesammelt
          </p>
        </>,
        <>
          <p className="rueckblick-klein">Danke, dass du dir Zeit für Gottes Wort nimmst.</p>
          <p className="rueckblick-titel">Auf ein neues Jahr!</p>
          <p className="rueckblick-klein" style={{ marginTop: 16 }}>
            {daten.kapitel} Kapitel · {daten.lesetage} {daten.lesetage === 1 ? "Lesetag" : "Lesetage"} · {daten.buecher}{" "}
            {daten.buecher === 1 ? "Buch" : "Bücher"}
          </p>
        </>,
      ];

  const letzte = folie === folien.length - 1;

  async function posten() {
    if (!daten) return;
    setPostStatus("laedt");
    setFehler("");
    try {
      const blob = await erzeugeRueckblickBild({
        jahr: daten.jahr,
        kapitel: daten.kapitel,
        lesetage: daten.lesetage,
        laengsteSerie: daten.laengsteSerie,
        buecher: daten.buecher,
        buchDesJahres: topName || undefined,
      });
      const osis = daten.topBuch?.osis ?? "GEN";
      const kapitel = daten.topBuch?.ersterKapitel ?? 1;
      const fotoId = await fotoHochladen(osis, kapitel, bufferZuBase64(await blob.arrayBuffer()), true);
      await kapitelGelesenMelden(osis, kapitel, true, fotoId);
      setPostStatus("fertig");
    } catch (e) {
      setPostStatus("");
      setFehler(e instanceof Error ? e.message : "Konnte nicht gepostet werden.");
    }
  }

  return (
    <div>
      <Header title="Jahresrückblick" onBack />
      {jahre.length > 1 && (
        <div className="chip-row" style={{ marginBottom: 12 }}>
          {jahre.map((j) => (
            <button key={j} className={`chip${j === jahr ? " active" : ""}`} onClick={() => setJahr(j)}>
              {j}
            </button>
          ))}
        </div>
      )}

      <div className="rueckblick-folie">
        <div className="rueckblick-balken">
          {folien.map((_, i) => (
            <span key={i} className={i <= folie ? "an" : ""} />
          ))}
        </div>
        <div key={`${jahr}-${folie}`} className="rueckblick-inhalt">
          {folien[folie]}
        </div>
        <button className="rueckblick-tippen links" aria-label="Zurück" onClick={() => setFolie((f) => Math.max(0, f - 1))} />
        <button
          className="rueckblick-tippen rechts"
          aria-label="Weiter"
          onClick={() => setFolie((f) => Math.min(folien.length - 1, f + 1))}
        />
      </div>

      {letzte && !leer && (
        <>
          {hatFreundeKonto && (
            <button className="btn" style={{ width: "100%", marginTop: 14 }} onClick={posten} disabled={postStatus !== ""}>
              {postStatus === "fertig" ? "✓ Im Freunde-Space gepostet" : postStatus === "laedt" ? "Postet…" : "Im Freunde-Space posten"}
            </button>
          )}
          {fehler && <p style={{ color: "var(--fehler-fg)" }}>{fehler}</p>}
          <button className="btn secondary" style={{ width: "100%", marginTop: 8 }} onClick={() => setFolie(0)}>
            Nochmal ansehen
          </button>
        </>
      )}

      {daten.erfasstSeit && (
        <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: 14 }}>
          Kapitel werden seit dem {daten.erfasstSeit.split("-").reverse().join(".")} mit Datum erfasst – davor
          Gelesenes zählt hier nicht mit. Lesetage kommen aus deiner Serie.
        </p>
      )}
    </div>
  );
}
