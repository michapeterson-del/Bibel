import { useEffect, useRef, useState } from "react";
import type { BookMeta } from "../types";
import { getAllBooks, getChapterCount } from "../lib/db/bibleDb";
import {
  addAktivMinuten,
  getCurrentStreakCount,
  getLeseFortschritt,
  getSettings,
  istKapitelGelesen,
  saveLeseFortschritt,
  saveStilleZeit,
  setKapitelGelesen,
} from "../lib/db/userDb";
import { fotoHochladen, getMeinFreundeKonto, kapitelGelesenMelden, notizTeilen, streakMelden } from "../lib/db/freundeApi";
import { erzeugeLeseBild } from "../lib/leseBild";
import { neueAbzeichen, type AbzeichenStand } from "../lib/abzeichen";
import { AbzeichenMedaille } from "../screens/AbzeichenScreen";
import { bufferZuBase64, komprimiereBild } from "../lib/bildKompression";
import { useModalClose } from "../lib/useModalClose";
import { useEntdecken } from "../lib/EntdeckenContext";
import { frageFuerKapitel } from "../lib/fragen";
import Glyph from "./Glyphs";

const ueberschrift = { fontWeight: 600, margin: "16px 0 6px", fontSize: "0.92rem" } as const;
const hinweis = { fontWeight: 400, color: "var(--text-muted)" } as const;

/** Fragt nach jedem Lesen: was gelesen wurde, was fuer Freunde sichtbar sein
 * soll (optional) und was nur privat bleibt - danach (mit Freunde-Konto)
 * ein Bild zum Posten im Freunde-Space. Mit `vorauswahl` (aus dem Lesebildschirm) ist das
 * Kapitel schon markiert; ohne (z.B. in der gedruckten Bibel gelesen) waehlt
 * man Buch und Kapitel hier selbst. */
export default function GelesenEintragenModal({
  vorauswahl,
  onClose,
  onGespeichert,
}: {
  vorauswahl?: { osis: string; bookName: string; kapitel: number };
  onClose: () => void;
  onGespeichert?: () => void;
}) {
  const { schliesst, requestClose } = useModalClose(onClose);
  const { pruefen, hat } = useEntdecken();
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [osis, setOsis] = useState(vorauswahl?.osis ?? "");
  const [kapitelAnzahl, setKapitelAnzahl] = useState(0);
  const [von, setVon] = useState(vorauswahl?.kapitel ?? 1);
  const [bis, setBis] = useState(vorauswahl?.kapitel ?? 1);
  const [hatFreundeKonto, setHatFreundeKonto] = useState(false);
  const [oeffentlich, setOeffentlich] = useState("");
  const [privat, setPrivat] = useState("");
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const [bild, setBild] = useState<{ blob: Blob; url: string } | null>(null);
  // Eigenes Kamerafoto (z. B. von der gedruckten Bibel) statt des erzeugten Bildes
  const [eigenesFoto, setEigenesFoto] = useState<string | null>(null);
  const kameraRef = useRef<HTMLInputElement>(null);
  const [postStatus, setPostStatus] = useState<"" | "laedt" | "fertig">("");
  const [abgeschlossen, setAbgeschlossen] = useState(false);
  const [neue, setNeue] = useState<AbzeichenStand[]>([]);

  useEffect(() => {
    getMeinFreundeKonto().then((k) => setHatFreundeKonto(!!k));
    if (vorauswahl) return;
    (async () => {
      const [b, fortschritt] = await Promise.all([getAllBooks(), getLeseFortschritt()]);
      setBooks(b);
      if (!fortschritt) {
        setOsis(b[0]?.osis ?? "");
        return;
      }
      // Vorschlag: das Kapitel nach dem zuletzt gelesenen
      let kapitel = fortschritt.kapitel;
      if (await istKapitelGelesen(fortschritt.osis, kapitel)) {
        kapitel = Math.min(kapitel + 1, await getChapterCount(fortschritt.osis));
      }
      setOsis(fortschritt.osis);
      setVon(kapitel);
      setBis(kapitel);
    })();
  }, [vorauswahl]);

  useEffect(() => {
    if (osis && !vorauswahl) getChapterCount(osis).then(setKapitelAnzahl);
  }, [osis, vorauswahl]);

  useEffect(() => () => {
    if (bild) URL.revokeObjectURL(bild.url);
  }, [bild]);

  const bookName = vorauswahl?.bookName ?? books.find((b) => b.osis === osis)?.name_de ?? "";
  const kapitelListe = Array.from({ length: kapitelAnzahl }, (_, i) => i + 1);

  async function speichern() {
    if (!osis) return;
    setLaedt(true);
    setFehler("");
    try {
      if (!vorauswahl) {
        for (let k = von; k <= bis; k++) {
          await setKapitelGelesen(osis, k, true);
          kapitelGelesenMelden(osis, k, true);
        }
        await addAktivMinuten(5);
        // "Weiterlesen" in der App setzt dann direkt nach dem eingetragenen
        // Kapitel an (der Lesebildschirm springt bei einem schon gelesenen
        // Fortschritts-Kapitel automatisch eins weiter).
        const einstellungen = await getSettings();
        await saveLeseFortschritt({ osis, kapitel: bis, vers: 1, uebersetzung: einstellungen.standardUebersetzung });
      }
      if (privat.trim()) {
        await saveStilleZeit({
          osis,
          bookName,
          kapitel: von,
          betenUm: "",
          gedanken: frage ? `${frage}\n\n${privat.trim()}` : privat.trim(),
          dank: "",
          suenden: "",
          sorgen: "",
          personen: "",
          anliegen: "",
          handeln: "",
        });
      }
      if (oeffentlich.trim()) await notizTeilen(osis, von, oeffentlich.trim());
      onGespeichert?.();
      pruefen();
      if (hatFreundeKonto) {
        Promise.all([getCurrentStreakCount(), getSettings()])
          .then(([serie, einstellungen]) => streakMelden(serie, einstellungen.streakFuerFreundeSichtbar))
          .catch(() => {});
      }
      const neuErreicht = await neueAbzeichen();
      setNeue(neuErreicht);
      // Das Bild ist nur zum Posten im Freunde-Space da - ohne Konto und ohne
      // neues Abzeichen gibt es nichts mehr zu zeigen.
      if (!hatFreundeKonto && neuErreicht.length === 0) {
        requestClose();
        return;
      }
      if (hatFreundeKonto) {
        const blob = await erzeugeLeseBild({ bookName, von, bis, abzeichen: neuErreicht[0]?.titel });
        setBild({ blob, url: URL.createObjectURL(blob) });
      }
      setAbgeschlossen(true);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht gespeichert werden.");
    } finally {
      setLaedt(false);
    }
  }

  async function fotoGewaehlt(datei: File | undefined) {
    if (!datei) return;
    setFehler("");
    try {
      setEigenesFoto(await komprimiereBild(datei));
      setPostStatus("");
    } catch {
      setFehler("Das Foto konnte nicht geladen werden.");
    }
  }

  async function imFreundeSpacePosten() {
    if (!bild && !eigenesFoto) return;
    setPostStatus("laedt");
    setFehler("");
    try {
      const base64 = eigenesFoto ?? bufferZuBase64(await bild!.blob.arrayBuffer());
      // Erst die Verknuepfung mit dem Kapitel macht das Foto im Freunde-Feed sichtbar
      const fotoId = await fotoHochladen(osis, bis, base64, true);
      await kapitelGelesenMelden(osis, bis, true, fotoId);
      setPostStatus("fertig");
    } catch (e) {
      setPostStatus("");
      setFehler(e instanceof Error ? e.message : "Konnte nicht gepostet werden.");
    }
  }

  const frage = hat("frage") && osis ? frageFuerKapitel(osis, von) : null;
  const stelle = vorauswahl
    ? `${vorauswahl.bookName} ${vorauswahl.kapitel}`
    : `${bookName} ${von}${bis > von ? `–${bis}` : ""}`;

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>
            {abgeschlossen ? (bild ? "Dein Bild" : "Neues Abzeichen!") : vorauswahl ? "✓ Gelesen" : "Gelesen eintragen"}
          </h3>
          <button className="icon-btn" onClick={requestClose} aria-label="Schließen">
            <Glyph name="close" size={18} />
          </button>
        </div>

        {abgeschlossen ? (
          <>
            {neue.map((a) => (
              <div key={a.id} className="abzeichen-neu">
                <AbzeichenMedaille abzeichen={a} groesse={52} />
                <div>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)" }}>Neues Abzeichen</p>
                  <p style={{ margin: "2px 0 0", fontWeight: 700 }}>{a.titel}</p>
                  <p style={{ margin: "2px 0 0", fontSize: "0.82rem" }}>{a.beschreibung}</p>
                </div>
              </div>
            ))}
            {bild && (
              <>
                <img
                  src={eigenesFoto ? `data:image/jpeg;base64,${eigenesFoto}` : bild.url}
                  alt={`Bild zu ${stelle}`}
                  style={{ display: "block", margin: "14px auto 0", maxHeight: "45vh", maxWidth: "100%", borderRadius: 12 }}
                />
                {fehler && <p style={{ color: "var(--fehler-fg)", margin: "8px 0 0" }}>{fehler}</p>}
                <input
                  ref={kameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    fotoGewaehlt(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {postStatus !== "fertig" && (
                  // Wer in der gedruckten Bibel gelesen hat, hat sie meist vor sich liegen
                  <button
                    data-fortschritt=""
                    className={!vorauswahl && !eigenesFoto ? "btn" : "btn secondary"}
                    style={{ width: "100%", marginTop: 14 }}
                    onClick={() => kameraRef.current?.click()}
                    disabled={postStatus === "laedt"}
                  >
                    <Glyph name="camera" size={15} /> {eigenesFoto ? "Anderes Foto machen" : "Foto von deiner Bibel machen"}
                  </button>
                )}
                <button
                  className={!vorauswahl && !eigenesFoto && postStatus !== "fertig" ? "btn secondary" : "btn"}
                  style={{ width: "100%", marginTop: 8 }}
                  onClick={imFreundeSpacePosten}
                  disabled={postStatus !== ""}
                >
                  {postStatus === "fertig"
                    ? "✓ Im Freunde-Space gepostet"
                    : postStatus === "laedt"
                      ? "Postet…"
                      : "Im Freunde-Space posten"}
                </button>
              </>
            )}
            <button className="btn secondary" style={{ width: "100%", marginTop: 8 }} onClick={requestClose}>
              Fertig
            </button>
          </>
        ) : (
          <>
            <p style={{ ...ueberschrift, marginTop: 14 }}>Was hast du gelesen?</p>
            {vorauswahl ? (
              <p style={{ margin: 0 }}>{stelle}</p>
            ) : (
              <>
                <select
                  value={osis}
                  onChange={(e) => {
                    setOsis(e.target.value);
                    setVon(1);
                    setBis(1);
                  }}
                >
                  {books.map((b) => (
                    <option key={b.osis} value={b.osis}>
                      {b.name_de}
                    </option>
                  ))}
                </select>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
                  <select
                    value={von}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVon(v);
                      if (bis < v) setBis(v);
                    }}
                    aria-label="Von Kapitel"
                    style={{ flex: 1, width: "auto" }}
                  >
                    {kapitelListe.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                  <span style={{ color: "var(--text-muted)" }}>bis</span>
                  <select
                    value={bis}
                    onChange={(e) => setBis(Number(e.target.value))}
                    aria-label="Bis Kapitel"
                    style={{ flex: 1, width: "auto" }}
                  >
                    {kapitelListe
                      .filter((k) => k >= von)
                      .map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                  </select>
                </div>
              </>
            )}

            {hatFreundeKonto && (
              <>
                <p style={ueberschrift}>
                  Was ist dir aufgefallen? <span style={hinweis}>(sehen deine Freunde, optional)</span>
                </p>
                <textarea
                  value={oeffentlich}
                  onChange={(e) => setOeffentlich(e.target.value)}
                  rows={2}
                  placeholder="Leer lassen, wenn du nichts teilen willst"
                  style={{ width: "100%", resize: "vertical" }}
                />
              </>
            )}

            <p style={ueberschrift}>
              Nur für dich <span style={hinweis}>(privat, sieht niemand)</span>
            </p>
            {frage && <p className="nachdenk-frage">{frage}</p>}
            <textarea
              value={privat}
              onChange={(e) => setPrivat(e.target.value)}
              rows={2}
              placeholder={frage ? "Deine Antwort (optional)" : "Deine Gedanken zum Text"}
              style={{ width: "100%", resize: "vertical" }}
            />

            {fehler && <p style={{ color: "var(--fehler-fg)", margin: "8px 0 0" }}>{fehler}</p>}

            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button className="btn" style={{ flex: 1 }} onClick={speichern} disabled={laedt || !osis}>
                {laedt ? "Speichert…" : vorauswahl ? "Speichern" : "Als gelesen eintragen"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
