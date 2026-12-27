import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import { useVerseDetail } from "../lib/VerseDetailContext";
import type { Farbe, FarbLabels, LernVers, LesezeichenEintrag, Translation } from "../types";
import { getVerseRange } from "../lib/db/bibleDb";
import { deleteLesezeichen, getFarbLabels, listLesezeichen, saveLesezeichen } from "../lib/db/userDb";
import { addLernVers, createChat, listLernverse, removeLernVers, saveChat } from "../lib/db/userDb";
import TranslationSwitch from "./TranslationSwitch";
import { useSettings } from "../lib/SettingsContext";
import { useModalClose } from "../lib/useModalClose";
import Glyph from "./Glyphs";
import PassendeStellen from "./PassendeStellen";
import { erzeugeVersBild } from "../lib/leseBild";
import { useEntdecken } from "../lib/EntdeckenContext";

const FARBEN: { value: Farbe; hex: string }[] = [
  { value: "gelb", hex: "#EFE5BC" },
  { value: "gruen", hex: "#B2D2C2" },
  { value: "blau", hex: "#ABC6E4" },
  { value: "rosa", hex: "#E6BAC5" },
  { value: "lila", hex: "#D3B4CC" },
];

export default function VerseDetailModal() {
  const { target, close, bumpMarksVersion } = useVerseDetail();
  const { schliesst, requestClose } = useModalClose(close);
  const { settings } = useSettings();
  const navigate = useFlipNavigate();
  const { hat } = useEntdecken();
  const [bildLaedt, setBildLaedt] = useState(false);
  const [translation, setTranslation] = useState<Translation>(settings?.standardUebersetzung ?? "LUT1912");
  const [text, setText] = useState<string>("");
  const [zeigeFarbauswahl, setZeigeFarbauswahl] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [farbLabels, setFarbLabels] = useState<FarbLabels | null>(null);
  const [bestehendeMarkierung, setBestehendeMarkierung] = useState<LesezeichenEintrag | null>(null);
  const [bestehendeNotiz, setBestehendeNotiz] = useState<LesezeichenEintrag | null>(null);
  const [bestehenderLernVers, setBestehenderLernVers] = useState<LernVers | null>(null);

  useEffect(() => {
    if (!target) return;
    getFarbLabels().then(setFarbLabels);
    ladeBestehendeEintraege();
    setTranslation(settings?.standardUebersetzung ?? "LUT1912");
    setZeigeFarbauswahl(false);
    setShowNote(false);
    setNoteText("");
    setSavedMsg("");
  }, [target, settings?.standardUebersetzung]);

  async function ladeBestehendeEintraege() {
    if (!target) return;
    const alle = await listLesezeichen();
    const passtAufVers = (m: LesezeichenEintrag) =>
      m.buch === target.osis &&
      m.kapitel === target.chapter &&
      m.vers_von === target.verseVon &&
      m.vers_bis === target.verseBis;
    setBestehendeMarkierung(alle.find((m) => m.typ === "markierung" && passtAufVers(m)) ?? null);
    const notiz = alle.find((m) => m.typ === "notiz" && passtAufVers(m)) ?? null;
    setBestehendeNotiz(notiz);
    setNoteText(notiz?.notiz ?? "");

    const lernverse = await listLernverse();
    setBestehenderLernVers(
      lernverse.find((l) => l.osis === target.osis && l.kapitel === target.chapter && l.vers === target.verseVon) ??
        null
    );
  }

  useEffect(() => {
    if (!target) return;
    getVerseRange(target.osis, target.chapter, target.verseVon, target.verseBis, translation).then((rows) => {
      setText(rows.map((r) => r.text).join(" "));
    });
  }, [target, translation]);

  if (!target) return null;

  const label =
    target.verseVon === target.verseBis
      ? `${target.bookName} ${target.chapter},${target.verseVon}`
      : `${target.bookName} ${target.chapter},${target.verseVon}-${target.verseBis}`;

  const LESEZEICHEN_FARBE: Farbe = "lila";

  async function addLesezeichen() {
    if (!target) return;
    await saveLesezeichen({
      typ: "lesezeichen",
      uebersetzung: translation,
      buch: target.osis,
      kapitel: target.chapter,
      vers_von: target.verseVon,
      vers_bis: target.verseBis,
      farbe: LESEZEICHEN_FARBE,
      tags: [],
    });
    setSavedMsg("Lesezeichen gespeichert.");
    bumpMarksVersion();
  }

  async function addMarkierung(farbe: Farbe) {
    if (!target) return;
    await saveLesezeichen({
      id: bestehendeMarkierung?.id,
      typ: "markierung",
      uebersetzung: translation,
      buch: target.osis,
      kapitel: target.chapter,
      vers_von: target.verseVon,
      vers_bis: target.verseBis,
      farbe,
      tags: [],
    });
    setZeigeFarbauswahl(false);
    setSavedMsg("Markierung gespeichert.");
    bumpMarksVersion();
    ladeBestehendeEintraege();
  }

  async function markierungEntfernen() {
    if (!bestehendeMarkierung) return;
    await deleteLesezeichen(bestehendeMarkierung.id);
    setBestehendeMarkierung(null);
    setZeigeFarbauswahl(false);
    setSavedMsg("Markierung entfernt.");
    bumpMarksVersion();
  }

  async function saveNote() {
    if (!target || !noteText.trim()) return;
    await saveLesezeichen({
      id: bestehendeNotiz?.id,
      typ: "notiz",
      uebersetzung: translation,
      buch: target.osis,
      kapitel: target.chapter,
      vers_von: target.verseVon,
      vers_bis: target.verseBis,
      farbe: "gelb",
      notiz: noteText.trim(),
      tags: [],
    });
    setShowNote(false);
    setSavedMsg("Notiz gespeichert.");
    bumpMarksVersion();
    ladeBestehendeEintraege();
  }

  async function notizEntfernen() {
    if (!bestehendeNotiz) return;
    await deleteLesezeichen(bestehendeNotiz.id);
    setBestehendeNotiz(null);
    setNoteText("");
    setShowNote(false);
    setSavedMsg("Notiz entfernt.");
    bumpMarksVersion();
  }

  async function copyText() {
    await navigator.clipboard.writeText(`${text} (${label}, ${translationLabel(translation)})`);
    setSavedMsg("In Zwischenablage kopiert.");
  }

  async function shareText() {
    const shareData = { title: label, text: `${text} — ${label}` };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        /* Nutzer hat Teilen abgebrochen */
      }
    } else {
      await copyText();
    }
  }

  async function askInChat() {
    if (!target) return;
    const chat = await createChat("bibel", label);
    const question = `Was bedeutet ${label}?`;
    chat.nachrichten.push({
      id: crypto.randomUUID(),
      rolle: "user",
      text: question,
      erstellt_am: new Date().toISOString(),
    });
    await saveChat(chat);
    close();
    navigate(`/chat/${chat.id}?ask=1&osis=${target.osis}&kapitel=${target.chapter}&von=${target.verseVon}&bis=${target.verseBis}`);
  }

  async function alsBild() {
    if (!text) return;
    setBildLaedt(true);
    try {
      const blob = await erzeugeVersBild({ text, stelle: label });
      const datei = new File([blob], "vers.jpg", { type: "image/jpeg" });
      if (navigator.canShare?.({ files: [datei] })) {
        await navigator.share({ files: [datei] }).catch(() => {});
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = datei.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } finally {
      setBildLaedt(false);
    }
  }

  function readChapter() {
    if (!target) return;
    close();
    navigate(`/lesen/${target.osis}/${target.chapter}`);
  }

  async function lernenUmschalten() {
    if (!target) return;
    if (bestehenderLernVers) {
      await removeLernVers(bestehenderLernVers.id);
      setBestehenderLernVers(null);
      setSavedMsg("Aus der Lernliste entfernt.");
      return;
    }
    const neu = await addLernVers({
      osis: target.osis,
      kapitel: target.chapter,
      vers: target.verseVon,
      uebersetzung: translation,
    });
    setBestehenderLernVers(neu);
    setSavedMsg("Zur Lernliste hinzugefügt.");
  }

  function erforschenVers() {
    if (!target) return;
    close();
    navigate(
      `/erforschen?osis=${target.osis}&kapitel=${target.chapter}&von=${target.verseVon}&bis=${target.verseBis}`
    );
  }

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>{label}</h3>
          <button className="icon-btn" onClick={requestClose} aria-label="Schließen">
            <Glyph name="close" size={18} />
          </button>
        </div>
        <TranslationSwitch value={translation} onChange={setTranslation} />
        <p style={{ marginTop: 14, fontSize: "1.05rem" }}>{text}</p>

        {savedMsg && <p style={{ color: "var(--salbei-fg)", fontSize: "0.85rem" }}>{savedMsg}</p>}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          <button className="chip" onClick={addLesezeichen}>
            <Glyph name="star" size={15} /> Lesezeichen
          </button>
          <button
            className={`chip ${zeigeFarbauswahl ? "active" : ""}`}
            onClick={() => setZeigeFarbauswahl((v) => !v)}
          >
            <Glyph name="highlight" size={15} /> {bestehendeMarkierung ? "Markierung ändern" : "Markieren"}
          </button>
          <button className="chip" onClick={() => setShowNote((v) => !v)}>
            <Glyph name="note" size={15} /> {bestehendeNotiz ? "Notiz bearbeiten" : "Notiz"}
          </button>
          <button className="chip" onClick={shareText}>
            <Glyph name="share" size={15} /> Teilen
          </button>
          <button className="chip" onClick={copyText}>
            <Glyph name="clipboard" size={15} /> Kopieren
          </button>
          <button className="chip" onClick={readChapter}>
            <Glyph name="book" size={15} /> Kapitel lesen
          </button>
          <button className="chip" onClick={askInChat}>
            <Glyph name="chat" size={15} /> Dazu fragen
          </button>
          <button className="chip" onClick={erforschenVers}>
            <Glyph name="search" size={15} /> Erforschen
          </button>
          {hat("versbild") && (
            <button data-fortschritt="" className="chip" onClick={alsBild} disabled={bildLaedt}>
              <Glyph name="camera" size={15} /> {bildLaedt ? "Einen Moment…" : "Als Bild"}
            </button>
          )}
          <button className={`chip ${bestehenderLernVers ? "active" : ""}`} onClick={lernenUmschalten}>
            <Glyph name="brain" size={15} /> {bestehenderLernVers ? "In Lernliste" : "Lernen"}
          </button>
        </div>

        {zeigeFarbauswahl && (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
              {FARBEN.map((f) => {
                const aktiv = bestehendeMarkierung?.farbe === f.value;
                return (
                  <div key={f.value} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <button
                      onClick={() => addMarkierung(f.value)}
                      aria-label={f.value}
                      title={farbLabels?.[f.value]}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        background: f.hex,
                        border: aktiv ? "3px solid var(--salbei-fg)" : "1px solid var(--border)",
                        cursor: "pointer",
                      }}
                    />
                    <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>{farbLabels?.[f.value]}</span>
                  </div>
                );
              })}
            </div>
            {bestehendeMarkierung && (
              <button className="chip" style={{ marginTop: 10 }} onClick={markierungEntfernen}>
                <Glyph name="trash" size={15} /> Markierung entfernen
              </button>
            )}
          </div>
        )}

        {showNote && (
          <div style={{ marginTop: 10 }}>
            <textarea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Deine Notiz…" />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn" onClick={saveNote}>Notiz speichern</button>
              {bestehendeNotiz && (
                <button className="btn secondary" onClick={notizEntfernen}>
                  <Glyph name="trash" size={15} /> Entfernen
                </button>
              )}
            </div>
          </div>
        )}

        {hat("querverweise") && target && (
          <PassendeStellen
            osis={target.osis}
            kapitel={target.chapter}
            vers={target.verseVon}
            uebersetzung={translation}
            onOeffnen={(ziel) => {
              close();
              navigate(`/lesen/${ziel.osis}/${ziel.kapitel}`);
            }}
          />
        )}
      </div>
    </div>
  );
}

function translationLabel(t: Translation): string {
  if (t === "SCH1951") return "Schlachter 1951";
  if (t === "MENGE1939") return "Menge 1939";
  return "Luther 1912";
}
