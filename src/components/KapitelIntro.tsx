import { useEffect, useState } from "react";
import type { VerseRow } from "../types";
import { askKapitelZusammenfassung } from "../lib/ai/provider";
import { decryptSecret } from "../lib/crypto";
import { kvGet, kvSet } from "../lib/db/userDb";
import { useSettings } from "../lib/SettingsContext";
import { BUCH_INFOS } from "../lib/buchInfos";

/** Lesezeit und - auf Wunsch - "Worum geht's?" ueber dem Kapitel. Die
 * Zusammenfassung entsteht nur auf Tippen (nie automatisch) und wird pro
 * Kapitel gemerkt. */
export default function KapitelIntro({
  osis,
  bookName,
  kapitel,
  verse,
  mitZusammenfassung,
}: {
  osis: string;
  bookName: string;
  kapitel: number;
  verse: VerseRow[];
  mitZusammenfassung: boolean;
}) {
  const { settings } = useSettings();
  const [text, setText] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const schluessel = `zusammenfassung_${osis}_${kapitel}`;

  useEffect(() => {
    setText(null);
    setFehler("");
    kvGet<string>(schluessel).then((t) => t && setText(t));
  }, [schluessel]);

  const woerter = verse.reduce((n, v) => n + v.text.split(/\s+/).length, 0);
  const minuten = Math.max(1, Math.round(woerter / 200));

  async function erklaeren() {
    if (!settings) return;
    setFehler("");
    if (settings.aiProvider === "aus") {
      const info = BUCH_INFOS[osis];
      setText(info ? `Im Buch ${bookName} geht es um: ${info.worum}` : "");
      setFehler("Für eine Zusammenfassung genau dieses Kapitels in den Einstellungen die KI einschalten.");
      return;
    }
    setLaedt(true);
    try {
      let apiKey = "";
      if (settings.aiProvider !== "gemeinsam") {
        const enc = await kvGet<string>(`api_key_${settings.aiProvider}`);
        apiKey = enc ? await decryptSecret(enc) : "";
      }
      const ergebnis = await askKapitelZusammenfassung(
        { provider: settings.aiProvider, apiKey, model: settings.aiModell || undefined },
        { stelle: `${bookName} ${kapitel}`, text: verse.map((v) => `${v.verse} ${v.text}`).join("\n") }
      );
      setText(ergebnis);
      await kvSet(schluessel, ergebnis);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Hat nicht geklappt.");
    } finally {
      setLaedt(false);
    }
  }

  if (verse.length === 0) return null;
  return (
    <div className="kapitel-intro">
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>ca. {minuten} Min. Lesezeit</span>
        {mitZusammenfassung && !text && (
          <button data-fortschritt="" className="chip klein" onClick={erklaeren} disabled={laedt}>
            {laedt ? "Einen Moment…" : "Worum geht's?"}
          </button>
        )}
      </div>
      {text && <p className="kapitel-intro-text">{text}</p>}
      {fehler && <p style={{ margin: "6px 0 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>{fehler}</p>}
    </div>
  );
}
