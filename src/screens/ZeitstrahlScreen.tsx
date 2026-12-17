import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import { getAllBooks, getChapterCountsAllBooks } from "../lib/db/bibleDb";
import { getGeleseneKapitel, type GeleseneKapitel } from "../lib/db/userDb";
import { STATIONEN, type Abschnitt, type Station } from "../lib/zeitstrahl";
import Header from "../components/Header";

function kapitelVon(a: Abschnitt, anzahl: Record<string, number>): number[] {
  const bis = a.bis ?? anzahl[a.osis] ?? 0;
  return Array.from({ length: Math.max(0, bis - (a.von ?? 1) + 1) }, (_, i) => (a.von ?? 1) + i);
}

export default function ZeitstrahlScreen() {
  const navigate = useFlipNavigate();
  const [anzahl, setAnzahl] = useState<Record<string, number>>({});
  const [gelesen, setGelesen] = useState<GeleseneKapitel>({});
  const [namen, setNamen] = useState<Record<string, string>>({});
  const [offen, setOffen] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getChapterCountsAllBooks(), getGeleseneKapitel(), getAllBooks()]).then(([a, g, b]) => {
      setAnzahl(a);
      setGelesen(g);
      setNamen(Object.fromEntries(b.map((x) => [x.osis, x.name_de])));
    });
  }, []);

  function stand(s: Station) {
    let gesamt = 0;
    let fertig = 0;
    for (const a of s.abschnitte) {
      const liste = kapitelVon(a, anzahl);
      gesamt += liste.length;
      fertig += liste.filter((k) => gelesen[a.osis]?.includes(k)).length;
    }
    return { gesamt, fertig, anteil: gesamt ? fertig / gesamt : 0 };
  }

  function abschnittText(a: Abschnitt) {
    const name = namen[a.osis] ?? a.osis;
    if (!a.von) return name;
    return `${name} ${a.von}${a.bis && a.bis !== a.von ? `–${a.bis}` : ""}`;
  }

  function oeffnen(a: Abschnitt) {
    const ersterOffener = kapitelVon(a, anzahl).find((k) => !gelesen[a.osis]?.includes(k)) ?? a.von ?? 1;
    navigate(`/lesen/${a.osis}/${ersterOffener}`);
  }

  let letzteEpoche = "";

  return (
    <div>
      <Header title="Zeitstrahl" onBack />
      <p style={{ color: "var(--text-muted)", marginTop: 0, fontSize: "0.9rem" }}>
        Von der Schöpfung bis zur Offenbarung. Die Punkte füllen sich, je mehr du von einer Station gelesen hast. Jahreszahlen
        sind ungefähre Angaben.
      </p>
      <div className="zeitstrahl">
        {STATIONEN.map((s) => {
          const { gesamt, fertig, anteil } = stand(s);
          const istOffen = offen === s.id;
          const ueberschrift =
            s.epoche !== letzteEpoche ? (s.epoche === "AT" ? "Altes Testament" : s.epoche === "NT" ? "Neues Testament" : null) : null;
          letzteEpoche = s.epoche;
          return (
            <div key={s.id}>
              {ueberschrift && <p className="zeitstrahl-epoche">{ueberschrift}</p>}
              <div className="zeitstrahl-station">
                <span
                  className={`zeitstrahl-punkt${anteil >= 1 ? " komplett" : ""}`}
                  style={{ ["--anteil" as string]: `${Math.round(anteil * 360)}deg` }}
                  aria-hidden="true"
                />
                <button className="zeitstrahl-inhalt" onClick={() => setOffen(istOffen ? null : s.id)} aria-expanded={istOffen}>
                  <span className="zeitstrahl-zeit">{s.zeit}</span>
                  <span className="zeitstrahl-titel">{s.titel}</span>
                  {gesamt > 0 && (
                    <span className="zeitstrahl-stand">
                      {fertig}/{gesamt} Kapitel gelesen
                    </span>
                  )}
                </button>
              </div>
              {istOffen && (
                <div className="zeitstrahl-details">
                  <p style={{ margin: "0 0 10px", lineHeight: 1.5 }}>{s.text}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {s.abschnitte.map((a, i) => (
                      <button key={i} className="chip" onClick={() => oeffnen(a)}>
                        {abschnittText(a)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
