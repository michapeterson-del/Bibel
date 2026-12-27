import { useEffect, useRef, useState } from "react";
import { komprimiereBild } from "../lib/bildKompression";
import {
  fotoHochladen,
  freundeListe,
  gruppeSpeichern,
  gruppenListe,
  kapitelGelesenMelden,
} from "../lib/db/freundeApi";
import { useModalClose } from "../lib/useModalClose";
import Glyph from "./Glyphs";
import type { FreundesListeEintrag } from "../types";

export default function FotoTeilenModal({
  bookName,
  chapter,
  osis,
  onClose,
}: {
  bookName: string;
  chapter: number;
  osis: string;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [vorschau, setVorschau] = useState<string | null>(null);
  const [bildBase64, setBildBase64] = useState<string | null>(null);
  const [benachrichtigen, setBenachrichtigen] = useState(true);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const [fertig, setFertig] = useState(false);

  const { schliesst, requestClose } = useModalClose(onClose);
  const [freunde, setFreunde] = useState<FreundesListeEintrag[]>([]);
  const [modus, setModus] = useState<"alle" | "ausgewaehlt">("alle");
  const [ausgewaehlt, setAusgewaehlt] = useState<Set<string>>(new Set());
  const [gruppen, setGruppen] = useState<Record<string, string[]>>({});
  const [neueGruppeName, setNeueGruppeName] = useState("");

  useEffect(() => {
    freundeListe().then(setFreunde).catch(() => setFreunde([]));
    gruppenListe().then(setGruppen).catch(() => setGruppen({}));
  }, []);

  async function dateiGewaehlt(e: React.ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0];
    e.target.value = "";
    if (!datei) return;
    setFehler("");
    try {
      const komprimiert = await komprimiereBild(datei);
      setBildBase64(komprimiert);
      setVorschau(`data:image/jpeg;base64,${komprimiert}`);
    } catch {
      setFehler("Foto konnte nicht verarbeitet werden.");
    }
  }

  function umschalten(id: string) {
    setAusgewaehlt((prev) => {
      const naechste = new Set(prev);
      if (naechste.has(id)) naechste.delete(id);
      else naechste.add(id);
      return naechste;
    });
  }

  function gruppeAnwenden(ids: string[]) {
    setAusgewaehlt(new Set(ids.filter((id) => freunde.some((f) => f.id === id))));
  }

  async function alsGruppeSpeichern() {
    if (!neueGruppeName.trim() || ausgewaehlt.size === 0) return;
    await gruppeSpeichern(neueGruppeName.trim(), [...ausgewaehlt]);
    setGruppen(await gruppenListe());
    setNeueGruppeName("");
  }

  async function teilen() {
    if (!bildBase64) return;
    if (modus === "ausgewaehlt" && ausgewaehlt.size === 0) {
      setFehler("Bitte mindestens einen Freund auswählen.");
      return;
    }
    setLaedt(true);
    setFehler("");
    try {
      const empfaengerIds = modus === "ausgewaehlt" ? [...ausgewaehlt] : undefined;
      const fotoId = await fotoHochladen(osis, chapter, bildBase64, benachrichtigen, empfaengerIds);
      await kapitelGelesenMelden(osis, chapter, true, fotoId);
      setFertig(true);
      setTimeout(requestClose, 1200);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht geteilt werden.");
      setLaedt(false);
    }
  }

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={laedt ? undefined : requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <Glyph name="camera" size={20} /> Foto teilen
          </h3>
          {!laedt && (
            <button className="icon-btn" onClick={requestClose} aria-label="Abbrechen">
              <Glyph name="close" size={18} />
            </button>
          )}
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
          {bookName} {chapter} – wähle, wer dieses Foto sehen darf.
        </p>

        {fertig ? (
          <p style={{ fontWeight: 600 }}>✓ Geteilt!</p>
        ) : (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={dateiGewaehlt}
              style={{ display: "none" }}
            />

            {vorschau ? (
              <>
                <img
                  src={vorschau}
                  alt="Vorschau"
                  style={{ width: "100%", borderRadius: 12, marginBottom: 10, maxHeight: 320, objectFit: "cover" }}
                />

                <p style={{ fontWeight: 600, marginBottom: 6, fontSize: "0.88rem" }}>An wen?</p>
                <div className="chip-row" style={{ marginBottom: 10 }}>
                  <button
                    data-fortschritt=""
                    className={`chip ${modus === "alle" ? "active" : ""}`}
                    onClick={() => setModus("alle")}
                    disabled={laedt}
                  >
                    Alle Freunde
                  </button>
                  <button
                    data-fortschritt=""
                    className={`chip ${modus === "ausgewaehlt" ? "active" : ""}`}
                    onClick={() => setModus("ausgewaehlt")}
                    disabled={laedt}
                  >
                    Nur bestimmte
                  </button>
                </div>

                {modus === "ausgewaehlt" && (
                  <div style={{ marginBottom: 10 }}>
                    {Object.keys(gruppen).length > 0 && (
                      <div className="chip-row" style={{ marginBottom: 8 }}>
                        {Object.entries(gruppen).map(([gname, ids]) => (
                          <button data-fortschritt="" key={gname} className="chip" onClick={() => gruppeAnwenden(ids)} disabled={laedt}>
                            <Glyph name="people" size={15} /> {gname}
                          </button>
                        ))}
                      </div>
                    )}
                    {freunde.length === 0 && (
                      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Noch keine Freunde verbunden.</p>
                    )}
                    {freunde.map((f) => (
                      <label
                        key={f.id}
                        style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: "0.9rem" }}
                      >
                        <input
                          type="checkbox"
                          checked={ausgewaehlt.has(f.id)}
                          onChange={() => umschalten(f.id)}
                          disabled={laedt}
                        />
                        {f.name}
                      </label>
                    ))}
                    {ausgewaehlt.size > 0 && (
                      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                        <input
                          type="text"
                          placeholder="Gruppenname (z.B. Familie)"
                          value={neueGruppeName}
                          onChange={(e) => setNeueGruppeName(e.target.value)}
                          style={{ flex: 1 }}
                        />
                        <button className="chip" onClick={alsGruppeSpeichern} disabled={laedt || !neueGruppeName.trim()}>
                          Als Gruppe speichern
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, fontSize: "0.88rem" }}>
                  <input
                    type="checkbox"
                    checked={benachrichtigen}
                    onChange={(e) => setBenachrichtigen(e.target.checked)}
                    disabled={laedt}
                  />
                  <Glyph name="bell" size={16} /> Benachrichtigen
                </label>
                {fehler && <p style={{ color: "var(--fehler-fg)", marginBottom: 8 }}>{fehler}</p>}
                <div style={{ display: "flex", gap: 8 }}>
                  <button data-fortschritt="" className="chip" onClick={() => inputRef.current?.click()} disabled={laedt}>
                    Neues Foto
                  </button>
                  <button data-fortschritt="" className="btn" style={{ flex: 1 }} onClick={teilen} disabled={laedt}>
                    {laedt ? "Teilt…" : "Teilen"}
                  </button>
                </div>
              </>
            ) : (
              <>
                {fehler && <p style={{ color: "var(--fehler-fg)", marginBottom: 8 }}>{fehler}</p>}
                <button className="btn" style={{ width: "100%" }} onClick={() => inputRef.current?.click()}>
                  Kamera öffnen
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
