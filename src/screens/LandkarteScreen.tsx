import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import type { BookMeta } from "../types";
import { getAllBooks, getChapterCountsAllBooks } from "../lib/db/bibleDb";
import { getGeleseneKapitel, type GeleseneKapitel } from "../lib/db/userDb";
import { BUCH_INFOS } from "../lib/buchInfos";
import { useModalClose } from "../lib/useModalClose";
import Header from "../components/Header";
import Glyph from "../components/Glyphs";

const KURZ: Record<string, string> = {
  GEN: "1Mo", EXO: "2Mo", LEV: "3Mo", NUM: "4Mo", DEU: "5Mo", JOS: "Jos", JDG: "Ri", RUT: "Rut",
  "1SA": "1Sam", "2SA": "2Sam", "1KI": "1Kön", "2KI": "2Kön", "1CH": "1Chr", "2CH": "2Chr", EZR: "Esr",
  NEH: "Neh", EST: "Est", JOB: "Hiob", PSA: "Ps", PRO: "Spr", ECC: "Pred", SNG: "Hld", ISA: "Jes",
  JER: "Jer", LAM: "Klgl", EZK: "Hes", DAN: "Dan", HOS: "Hos", JOL: "Joel", AMO: "Am", OBA: "Obd",
  JON: "Jona", MIC: "Mi", NAM: "Nah", HAB: "Hab", ZEP: "Zef", HAG: "Hag", ZEC: "Sach", MAL: "Mal",
  MAT: "Mt", MRK: "Mk", LUK: "Lk", JHN: "Joh", ACT: "Apg", ROM: "Röm", "1CO": "1Kor", "2CO": "2Kor",
  GAL: "Gal", EPH: "Eph", PHP: "Phil", COL: "Kol", "1TH": "1Thess", "2TH": "2Thess", "1TI": "1Tim",
  "2TI": "2Tim", TIT: "Tit", PHM: "Phlm", HEB: "Hebr", JAS: "Jak", "1PE": "1Petr", "2PE": "2Petr",
  "1JN": "1Joh", "2JN": "2Joh", "3JN": "3Joh", JUD: "Jud", REV: "Offb",
};

// Gruppen ueber die kanonische Reihenfolge (book_order 1-66)
const GRUPPEN: { name: string; von: number; bis: number }[] = [
  { name: "Gesetz (Mose)", von: 1, bis: 5 },
  { name: "Geschichte", von: 6, bis: 17 },
  { name: "Poesie & Weisheit", von: 18, bis: 22 },
  { name: "Große Propheten", von: 23, bis: 27 },
  { name: "Kleine Propheten", von: 28, bis: 39 },
  { name: "Evangelien", von: 40, bis: 43 },
  { name: "Apostelgeschichte", von: 44, bis: 44 },
  { name: "Briefe des Paulus", von: 45, bis: 57 },
  { name: "Weitere Briefe", von: 58, bis: 65 },
  { name: "Offenbarung", von: 66, bis: 66 },
];

function BuchSheet({
  buch,
  gelesen,
  gesamt,
  onClose,
}: {
  buch: BookMeta;
  gelesen: number[];
  gesamt: number;
  onClose: () => void;
}) {
  const navigate = useFlipNavigate();
  const { schliesst, requestClose } = useModalClose(onClose);
  const info = BUCH_INFOS[buch.osis];
  const ersterOffener = Array.from({ length: gesamt }, (_, i) => i + 1).find((k) => !gelesen.includes(k));
  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>{buch.name_de}</h3>
          <button className="icon-btn" onClick={requestClose} aria-label="Schließen">
            <Glyph name="close" size={18} />
          </button>
        </div>
        <p style={{ margin: "6px 0 10px", color: "var(--text-muted)", fontSize: "0.88rem" }}>
          {gelesen.length === gesamt ? "✓ Komplett gelesen" : `${gelesen.length} von ${gesamt} Kapiteln gelesen`}
        </p>
        {info && (
          <>
            <p style={{ margin: "0 0 10px" }}>{info.worum}</p>
            <p style={{ margin: "0 0 4px", fontSize: "0.88rem" }}>
              <strong>Wer:</strong> {info.wer}
            </p>
            <p style={{ margin: "0 0 4px", fontSize: "0.88rem" }}>
              <strong>Wann:</strong> {info.wann}
            </p>
            <p style={{ margin: 0, fontSize: "0.88rem" }}>
              <strong>Wo:</strong> {info.wo}
            </p>
          </>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button
            className="btn secondary"
            style={{ flex: 1 }}
            onClick={() => navigate("/fortschritt", { state: { buch: buch.osis } })}
          >
            Kapitel abhaken
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={() => navigate(`/lesen/${buch.osis}/${ersterOffener ?? 1}`)}>
            {ersterOffener && gelesen.length > 0 ? `Weiter mit ${ersterOffener}` : "Lesen"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LandkarteScreen() {
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [anzahl, setAnzahl] = useState<Record<string, number>>({});
  const [gelesen, setGelesen] = useState<GeleseneKapitel>({});
  const [gewaehlt, setGewaehlt] = useState<BookMeta | null>(null);
  const [eingeblendet, setEingeblendet] = useState(false);

  useEffect(() => {
    Promise.all([getAllBooks(), getChapterCountsAllBooks(), getGeleseneKapitel()]).then(([b, a, g]) => {
      setBooks(b);
      setAnzahl(a);
      setGelesen(g);
      // Einen Frame spaeter fuellen, damit die Kacheln sichtbar "volllaufen"
      requestAnimationFrame(() => requestAnimationFrame(() => setEingeblendet(true)));
    });
  }, []);

  const anteil = (b: BookMeta) => (anzahl[b.osis] ? (gelesen[b.osis]?.length ?? 0) / anzahl[b.osis] : 0);
  const komplett = books.filter((b) => anteil(b) >= 1).length;
  const angefangen = books.filter((b) => anteil(b) > 0 && anteil(b) < 1).length;

  return (
    <div>
      <Header title="Bibel-Landkarte" onBack />

      <div className="card" style={{ marginBottom: 16, textAlign: "center", background: "var(--bibel-bg)", borderColor: "transparent" }}>
        <p style={{ margin: 0, fontSize: "2rem", fontWeight: 700, color: "var(--bibel-fg)" }}>{komplett} / 66</p>
        <p style={{ margin: "4px 0 0", color: "var(--bibel-fg)" }}>
          Bücher komplett{angefangen > 0 ? ` · ${angefangen} angefangen` : ""}
        </p>
      </div>

      {GRUPPEN.map((g) => {
        const gruppe = books.filter((b) => b.book_order >= g.von && b.book_order <= g.bis);
        const fertig = gruppe.filter((b) => anteil(b) >= 1).length;
        return (
          <div key={g.name} style={{ marginBottom: 16 }}>
            <p style={{ margin: "0 0 6px", fontWeight: 600, fontSize: "0.9rem" }}>
              {g.name}{" "}
              <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>
                {fertig}/{gruppe.length}
              </span>
            </p>
            <div className="landkarte-raster">
              {gruppe.map((b) => {
                const a = anteil(b);
                return (
                  <button
                    key={b.osis}
                    className={`landkarte-kachel${a >= 1 ? " komplett" : ""}`}
                    onClick={() => setGewaehlt(b)}
                    aria-label={`${b.name_de}: ${Math.round(a * 100)} Prozent gelesen`}
                  >
                    <span className="landkarte-fuellung" style={{ height: `${eingeblendet ? a * 100 : 0}%` }} />
                    <span className="landkarte-name">{KURZ[b.osis] ?? b.name_de}</span>
                    {a >= 1 && <span className="landkarte-haken">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {gewaehlt && (
        <BuchSheet
          buch={gewaehlt}
          gelesen={gelesen[gewaehlt.osis] ?? []}
          gesamt={anzahl[gewaehlt.osis] ?? 0}
          onClose={() => setGewaehlt(null)}
        />
      )}
    </div>
  );
}
