import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useFlipNavigate } from "../lib/pageFlip";
import type { Topic } from "../lib/db/bibleDb";
import { getTopicVerses, getTopics, getVerseRange, searchFullText } from "../lib/db/bibleDb";
import { useSettings } from "../lib/SettingsContext";
import { askEssay } from "../lib/ai/provider";
import { kvGet, kvSet } from "../lib/db/userDb";
import { decryptSecret } from "../lib/crypto";
import { createChat, listChats, saveChat } from "../lib/db/userDb";
import type { ChatGespraech, VerseRow } from "../types";
import Glyph from "../components/Glyphs";
import DenktNachAnimation from "../components/DenktNachAnimation";

const ERFORSCHEN_PRAEFIX = "Erforschen: ";

export default function ExploreScreen() {
  const { settings } = useSettings();
  const navigate = useFlipNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [customThema, setCustomThema] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [essay, setEssay] = useState<{ thema: string; text: string; verse: VerseRow[] } | null>(null);
  const [gespeicherteThemen, setGespeicherteThemen] = useState<ChatGespraech[]>([]);
  const [stichwort, setStichwort] = useState("");
  const [stil, setStil] = useState<"text" | "stichworte">("text");
  const versAusReaderVerarbeitet = useRef(false);
  // Gewaehltes Thema/Vers - geschrieben wird erst nach "Los", nie automatisch
  const [vorauswahl, setVorauswahl] = useState<{ thema: string; topicId?: number; verseOverride?: VerseRow[] } | null>(null);

  useEffect(() => {
    getTopics().then(setTopics);
    ladeGespeicherteThemen();
    kvGet<"text" | "stichworte">("erforschen_stil").then((v) => v && setStil(v));
  }, []);

  // Kommt man mit einem konkreten Vers aus dem Lese-Bildschirm hierher
  // (VerseDetailModal -> "Erforschen"), wird der Vers als Thema vorgemerkt -
  // der Aufsatz nutzt dann genau diesen Vers statt einer Stichwortsuche.
  useEffect(() => {
    if (versAusReaderVerarbeitet.current || !settings) return;
    const osis = searchParams.get("osis");
    const kapitel = searchParams.get("kapitel");
    const von = searchParams.get("von");
    const bis = searchParams.get("bis");
    if (!osis || !kapitel || !von || !bis) return;
    versAusReaderVerarbeitet.current = true;
    setSearchParams({}, { replace: true });
    (async () => {
      const verse = await getVerseRange(
        osis,
        parseInt(kapitel, 10),
        parseInt(von, 10),
        parseInt(bis, 10),
        settings.standardUebersetzung
      );
      if (verse.length === 0) return;
      const erster = verse[0];
      const letzter = verse[verse.length - 1];
      const thema =
        erster.verse === letzter.verse
          ? `${erster.bookName} ${erster.chapter},${erster.verse}`
          : `${erster.bookName} ${erster.chapter},${erster.verse}-${letzter.verse}`;
      setCustomThema(thema);
      setVorauswahl({ thema, verseOverride: verse });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, settings]);

  function stilWaehlen(neu: "text" | "stichworte") {
    setStil(neu);
    kvSet("erforschen_stil", neu);
  }

  async function ladeGespeicherteThemen() {
    const alle = await listChats();
    setGespeicherteThemen(alle.filter((c) => c.titel.startsWith(ERFORSCHEN_PRAEFIX)));
  }

  const gefilterteThemen = gespeicherteThemen.filter((c) =>
    c.titel.slice(ERFORSCHEN_PRAEFIX.length).toLowerCase().includes(stichwort.trim().toLowerCase())
  );

  async function verseForThema(thema: string, topicId?: number): Promise<VerseRow[]> {
    if (topicId) return getTopicVerses(topicId);
    const hits = await searchFullText(thema);
    return hits.slice(0, 18);
  }

  async function erstelleAufsatz(
    thema: string,
    opts?: { topicId?: number; verseOverride?: VerseRow[] }
  ) {
    if (!settings) return;
    if (settings.aiProvider === "aus") {
      setError("Kein KI-Anbieter eingerichtet. Öffne Einstellungen → KI.");
      return;
    }
    setBusy(true);
    setError("");
    setEssay(null);
    try {
      const verse = opts?.verseOverride ?? (await verseForThema(thema, opts?.topicId));
      if (verse.length === 0) {
        setError("Zu diesem Thema wurden keine passenden Bibelstellen gefunden. Versuch ein anderes Stichwort.");
        return;
      }
      let apiKey = "";
      if (settings.aiProvider !== "gemeinsam") {
        const apiKeyEnc = await kvGet<string>(`api_key_${settings.aiProvider}`);
        apiKey = apiKeyEnc ? await decryptSecret(apiKeyEnc) : "";
        if (!apiKey) {
          setError("Kein API-Schlüssel hinterlegt. Öffne Einstellungen → KI.");
          return;
        }
      }
      const referenzen = verse.map((v) => ({ referenz: `${v.bookName} ${v.chapter},${v.verse}`, text: v.text }));
      const text = await askEssay(
        { provider: settings.aiProvider, apiKey, model: settings.aiModell || undefined },
        { thema, verse: referenzen, stil }
      );
      setEssay({ thema, text, verse });

      const chat = await createChat("bibel", `Erforschen: ${thema}`);
      chat.nachrichten.push({
        id: crypto.randomUUID(),
        rolle: "assistant",
        text,
        erstellt_am: new Date().toISOString(),
      });
      await saveChat(chat);
      await ladeGespeicherteThemen();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unbekannter Fehler.");
    } finally {
      setBusy(false);
    }
  }

  function los() {
    const thema = customThema.trim();
    if (vorauswahl && vorauswahl.thema === thema) {
      erstelleAufsatz(thema, { topicId: vorauswahl.topicId, verseOverride: vorauswahl.verseOverride });
    } else {
      erstelleAufsatz(thema);
    }
  }

  async function share() {
    if (!essay) return;
    const text = `${essay.thema}\n\n${essay.text}`;
    if (navigator.share) {
      try { await navigator.share({ text }); } catch { /* abgebrochen */ }
    } else {
      await navigator.clipboard.writeText(text);
    }
  }

  return (
    <div>
      <div className="header-bar">
        <h1 style={{ fontSize: "1.3rem" }}>Erforschen</h1>
      </div>

      <p style={{ color: "var(--text-muted)" }}>Wähle ein Thema oder gib ein eigenes ein und tippe auf „Los“ – Amibel schreibt dir dazu einen Aufsatz mit Bibelzitaten.</p>

      <div className="chip-row" style={{ marginBottom: 10 }}>
        <button className={`chip ${stil === "text" ? "active" : ""}`} onClick={() => stilWaehlen("text")}>
          <Glyph name="note" size={15} /> Ausführlicher Text
        </button>
        <button className={`chip ${stil === "stichworte" ? "active" : ""}`} onClick={() => stilWaehlen("stichworte")}>
          <Glyph name="key" size={15} /> Stichwortartig
        </button>
      </div>

      <div className="chip-row" style={{ marginBottom: 14 }}>
        {topics.map((t) => (
          <button
            key={t.id}
            className={`chip ${vorauswahl?.topicId === t.id ? "active" : ""}`}
            onClick={() => {
              setCustomThema(t.name);
              setVorauswahl({ thema: t.name, topicId: t.id });
            }}
            disabled={busy}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <input
          type="text"
          placeholder="Eigenes Thema…"
          value={customThema}
          onChange={(e) => {
            setCustomThema(e.target.value);
            if (vorauswahl && e.target.value.trim() !== vorauswahl.thema) setVorauswahl(null);
          }}
        />
        <button className="btn" disabled={busy || !customThema.trim()} onClick={los}>
          Los
        </button>
      </div>

      {busy && <DenktNachAnimation text="Amibel schreibt" />}
      {error && (
        <div className="card" style={{ background: "var(--fehler-bg)", color: "var(--fehler-fg)" }}>
          {error}
          {error.includes("Einstellungen") && (
            <div style={{ marginTop: 8 }}>
              <button className="btn secondary" onClick={() => navigate("/einstellungen")}>Zu den Einstellungen</button>
            </div>
          )}
        </div>
      )}

      {essay && (
        <div className="card">
          <h2>{essay.thema}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{essay.text}</p>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button className="chip" onClick={share}>
              <Glyph name="share" size={15} /> Teilen
            </button>
            <button className="chip" onClick={() => navigator.clipboard.writeText(essay.text)}>
              <Glyph name="clipboard" size={15} /> Kopieren
            </button>
          </div>
        </div>
      )}

      {gespeicherteThemen.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <h3>Deine bisherigen Themen</h3>
          <input
            type="text"
            placeholder="Nach Stichwort suchen…"
            value={stichwort}
            onChange={(e) => setStichwort(e.target.value)}
            style={{ marginBottom: 10 }}
          />
          {gefilterteThemen.length === 0 && (
            <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Kein gespeichertes Thema passt zu „{stichwort}".</p>
          )}
          {gefilterteThemen.map((c) => (
            <div key={c.id} className="card" style={{ marginBottom: 8, cursor: "pointer" }} onClick={() => navigate(`/chat/${c.id}`)}>
              <p style={{ margin: 0, fontWeight: 600 }}>{c.titel.slice(ERFORSCHEN_PRAEFIX.length)}</p>
              <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                {new Date(c.erstellt_am).toLocaleDateString("de-DE")}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
