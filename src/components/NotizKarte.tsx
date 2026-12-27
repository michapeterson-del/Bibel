import { useState } from "react";
import type { FreundNotiz } from "../types";
import { NOTIZ_REAKTIONEN, notizKommentieren, notizReaktionSetzen } from "../lib/db/freundeApi";
import Glyph from "./Glyphs";
import Herz from "./Herz";

/** Ein geteilter Gedanke mit Reaktionen und Kommentaren. Bei eigenen
 * Gedanken (`eigene`) sieht man nur, wer wie reagiert hat, und kann antworten. */
export default function NotizKarte({
  notiz,
  titel,
  eigene,
  onAktualisiert,
}: {
  notiz: FreundNotiz;
  titel: string;
  eigene: boolean;
  onAktualisiert: () => void;
}) {
  const [kommentar, setKommentar] = useState("");
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState("");
  const meine = notiz.reaktionen.find((r) => r.ich)?.emoji ?? null;

  async function reagieren(emoji: string) {
    setFehler("");
    try {
      await notizReaktionSetzen(notiz.id, meine === emoji ? null : emoji);
      onAktualisiert();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Hat nicht geklappt.");
    }
  }

  async function senden() {
    if (!kommentar.trim()) return;
    setSendet(true);
    setFehler("");
    try {
      await notizKommentieren(notiz.id, kommentar.trim());
      setKommentar("");
      onAktualisiert();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Hat nicht geklappt.");
    } finally {
      setSendet(false);
    }
  }

  const anzahl = (emoji: string) => notiz.reaktionen.find((r) => r.emoji === emoji)?.anzahl ?? 0;

  return (
    <div className="card" style={{ marginBottom: 8 }}>
      <p style={{ margin: "0 0 6px", fontWeight: 700 }}>{titel}</p>
      <p style={{ margin: 0 }}>{notiz.text}</p>
      <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
        {new Date(notiz.erstellt_am).toLocaleDateString("de-DE")}
      </p>

      <div className="notiz-reaktionen">
        {NOTIZ_REAKTIONEN.map((emoji) =>
          eigene ? (
            anzahl(emoji) > 0 && (
              <span key={emoji} className="notiz-reaktion">
                {emoji} {anzahl(emoji)}
              </span>
            )
          ) : (
            <button
              key={emoji}
              className={`notiz-reaktion${meine === emoji ? " aktiv" : ""}`}
              onClick={() => reagieren(emoji)}
              aria-pressed={meine === emoji}
            >
              {emoji === "❤️" ? <Herz an={meine === emoji} /> : emoji}
              {anzahl(emoji) > 0 ? ` ${anzahl(emoji)}` : ""}
            </button>
          )
        )}
      </div>

      {notiz.kommentare.length > 0 && (
        <div className="notiz-kommentare">
          {notiz.kommentare.map((k) => (
            <p key={k.id} style={{ margin: "0 0 6px" }}>
              <strong>{k.von_name}:</strong> {k.text}
            </p>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <input
          type="text"
          value={kommentar}
          maxLength={500}
          onChange={(e) => setKommentar(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && senden()}
          placeholder={eigene ? "Antworten…" : "Kommentieren…"}
          style={{ flex: 1 }}
        />
        <button className="icon-btn" onClick={senden} disabled={sendet || !kommentar.trim()} aria-label="Senden">
          <Glyph name="send" size={17} />
        </button>
      </div>
      {fehler && <p style={{ color: "var(--fehler-fg)", margin: "6px 0 0" }}>{fehler}</p>}
    </div>
  );
}
