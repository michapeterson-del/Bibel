import { useEffect, useState } from "react";
import type { Translation, VerseRow } from "../types";
import { getVerseRange } from "../lib/db/bibleDb";
import { querverweiseFuer, type Querverweis } from "../lib/querverweise";

/** "Passende Stellen" im Vers-Fenster: Querverweise mit kurzem Textauszug. */
export default function PassendeStellen({
  osis,
  kapitel,
  vers,
  uebersetzung,
  onOeffnen,
}: {
  osis: string;
  kapitel: number;
  vers: number;
  uebersetzung: Translation;
  onOeffnen: (ziel: Querverweis) => void;
}) {
  const [stellen, setStellen] = useState<{ ref: Querverweis; verse: VerseRow[] }[] | null>(null);

  useEffect(() => {
    let aktiv = true;
    setStellen(null);
    querverweiseFuer(osis, kapitel, vers)
      .then((refs) =>
        Promise.all(refs.map(async (ref) => ({ ref, verse: await getVerseRange(ref.osis, ref.kapitel, ref.von, ref.bis, uebersetzung) })))
      )
      .then((liste) => aktiv && setStellen(liste.filter((s) => s.verse.length > 0)))
      .catch(() => aktiv && setStellen([]));
    return () => {
      aktiv = false;
    };
  }, [osis, kapitel, vers, uebersetzung]);

  if (!stellen || stellen.length === 0) return null;
  return (
    <div style={{ marginTop: 16 }}>
      <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: "0.92rem" }}>Passende Stellen</p>
      {stellen.map(({ ref, verse }) => {
        const text = verse.map((v) => v.text).join(" ");
        return (
          <button key={`${ref.osis}${ref.kapitel}:${ref.von}`} className="orte-zeile" onClick={() => onOeffnen(ref)}>
            <span style={{ fontWeight: 700 }}>
              {verse[0].bookName} {ref.kapitel},{ref.von}
              {ref.bis > ref.von ? `–${ref.bis}` : ""}
            </span>
            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
              {text.length > 140 ? `${text.slice(0, 140)}…` : text}
            </span>
          </button>
        );
      })}
      <p style={{ margin: "6px 0 0", fontSize: "0.72rem", color: "var(--text-muted)" }}>Querverweise: OpenBible.info (CC BY)</p>
    </div>
  );
}
