import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { BookMeta, Farbe, FarbLabels, LesezeichenEintrag, VerseRow } from "../types";
import {
  getAllBooks,
  getBookByOsis,
  getChapterCount,
  getChapterVerses,
} from "../lib/db/bibleDb";
import {
  addAktivMinuten,
  getFarbLabels,
  getLeseFortschritt,
  istKapitelGelesen,
  kvGet,
  listLesezeichen,
  saveLeseFortschritt,
  setKapitelGelesen,
} from "../lib/db/userDb";
import { useSettings } from "../lib/SettingsContext";
import { useVerseDetail } from "../lib/VerseDetailContext";
import { decryptSecret } from "../lib/crypto";
import { chunkText, synthesize } from "../lib/tts/elevenlabs";
import { flipPage, hauptbereichRef } from "../lib/pageFlip";
import { getMeinFreundeKonto, kapitelGelesenMelden } from "../lib/db/freundeApi";
import TranslationSwitch from "../components/TranslationSwitch";
import BookPickerModal from "../components/BookPickerModal";
import FreundeNotizModal from "../components/FreundeNotizModal";
import FotoTeilenModal from "../components/FotoTeilenModal";
import GelesenEintragenModal from "../components/GelesenEintragenModal";
import PersonModal from "../components/PersonModal";
import OrteKarteModal from "../components/OrteKarteModal";
import { orteImText } from "../lib/orte";
import { useEntdecken } from "../lib/EntdeckenContext";
import NeuEntdecktKarte from "../components/NeuEntdecktKarte";
import KapitelIntro from "../components/KapitelIntro";
import { nameZerlegen, type Person } from "../lib/personen";
import Glyph from "../components/Glyphs";
import Skelett from "../components/Skelett";

type VorlesenStatus = "aus" | "laedt" | "spielt" | "pausiert";

const FARBE_HEX: Record<Farbe, string> = {
  gelb: "#EFE5BC",
  gruen: "#B2D2C2",
  blau: "#ABC6E4",
  rosa: "#E6BAC5",
  lila: "#D3B4CC",
};

export default function ReaderScreen() {
  const { osis: osisParam, kapitel: kapitelParam } = useParams();
  const navigate = useNavigate();
  const { settings, update } = useSettings();
  const { open: openVerseDetail, marksVersion } = useVerseDetail();
  const { hat, pruefen } = useEntdecken();

  const [book, setBook] = useState<BookMeta | null>(null);
  const [chapter, setChapter] = useState<number>(kapitelParam ? parseInt(kapitelParam, 10) : 1);
  const [chapterCount, setChapterCount] = useState(0);
  const [verses, setVerses] = useState<VerseRow[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [marks, setMarks] = useState<LesezeichenEintrag[]>([]);
  const [fertigMsg, setFertigMsg] = useState(false);
  const [farbLabels, setFarbLabels] = useState<FarbLabels | null>(null);
  const [hatFreundeKonto, setHatFreundeKonto] = useState(false);
  const [zeigeFreundeNotiz, setZeigeFreundeNotiz] = useState(false);
  const [zeigeFotoTeilen, setZeigeFotoTeilen] = useState(false);
  const [zeigeLeseOptionen, setZeigeLeseOptionen] = useState(false);
  const [zeigeGelesenFragen, setZeigeGelesenFragen] = useState(false);
  const [person, setPerson] = useState<Person | null>(null);
  const [zeigeOrte, setZeigeOrte] = useState(false);
  const orte = useMemo(() => orteImText(verses.map((v) => v.text)), [verses]);

  const [vorlesenStatus, setVorlesenStatus] = useState<VorlesenStatus>("aus");
  const [vorlesenFehler, setVorlesenFehler] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlsRef = useRef<string[]>([]);
  const audioIndexRef = useRef(0);
  // true, waehrend ein automatischer Kapitelwechsel läuft, damit die
  // laufende Wiedergabe dabei nicht durch den Kapitelwechsel-Cleanup gestoppt wird
  const autoWeiterRef = useRef(false);
  // Audio fuer das naechste Kapitel, das schon waehrend der letzten Passage des
  // aktuellen Kapitels im Hintergrund geladen wird - dadurch entsteht beim
  // Kapitelwechsel keine Ladeluecke, in der Handy/Browser die Wiedergabe (z.B.
  // bei gesperrtem Bildschirm) als beendet ansehen und die Seite pausieren koennten
  const praefetchRef = useRef<{ key: string; urls: string[] } | null>(null);
  const praefetchInFlightKeyRef = useRef<string | null>(null);
  const vorgeladenFuerNaechstesRef = useRef<string[] | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getFarbLabels().then(setFarbLabels);
    getMeinFreundeKonto().then((k) => setHatFreundeKonto(!!k));
  }, []);

  useEffect(() => {
    return () => {
      praefetchRef.current?.urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Einschlafmodus: nach Ablauf wird gestoppt - per Intervall und zusaetzlich
  // an jeder Abschnittsgrenze, falls iOS Timer im Hintergrund drosselt
  const [schlafMinuten, setSchlafMinuten] = useState(0);
  const [schlafRest, setSchlafRest] = useState(0);
  const schlafEndeRef = useRef<number | null>(null);

  function schlafTimerWeiter() {
    const optionen = [0, 15, 30, 60];
    const naechste = optionen[(optionen.indexOf(schlafMinuten) + 1) % optionen.length];
    setSchlafMinuten(naechste);
    setSchlafRest(naechste);
    schlafEndeRef.current = naechste ? Date.now() + naechste * 60000 : null;
  }

  function schlafZeitAbgelaufen() {
    return schlafEndeRef.current !== null && Date.now() >= schlafEndeRef.current;
  }

  useEffect(() => {
    if (!schlafMinuten) return;
    const id = window.setInterval(() => {
      if (schlafZeitAbgelaufen()) {
        vorlesenStoppen();
        return;
      }
      if (schlafEndeRef.current) setSchlafRest(Math.ceil((schlafEndeRef.current - Date.now()) / 60000));
    }, 10000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schlafMinuten]);

  function vorlesenStoppen() {
    schlafEndeRef.current = null;
    setSchlafMinuten(0);
    audioRef.current?.pause();
    audioUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    audioUrlsRef.current = [];
    audioIndexRef.current = 0;
    autoWeiterRef.current = false;
    vorgeladenFuerNaechstesRef.current = null;
    if (praefetchRef.current) {
      praefetchRef.current.urls.forEach((url) => URL.revokeObjectURL(url));
      praefetchRef.current = null;
    }
    setVorlesenStatus("aus");
  }

  useEffect(() => {
    // Bei einem manuell ausgeloesten Kapitelwechsel laufende Wiedergabe beenden;
    // beim automatischen Weiterlesen (naechstes Kapitel) läuft sie einfach weiter
    return () => {
      if (!autoWeiterRef.current) vorlesenStoppen();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, chapter]);

  async function naechstesKapitelBestimmen(): Promise<{ osis: string; chapter: number } | null> {
    if (!book) return null;
    if (chapter < chapterCount) return { osis: book.osis, chapter: chapter + 1 };
    const books = await getAllBooks();
    const idx = books.findIndex((b) => b.osis === book.osis);
    const naechstesBuch = idx >= 0 ? books[idx + 1] : undefined;
    return naechstesBuch ? { osis: naechstesBuch.osis, chapter: 1 } : null;
  }

  async function praefetchNaechstesKapitel() {
    if (!settings?.elevenlabsVoiceId) return;
    const next = await naechstesKapitelBestimmen();
    if (!next) return;
    const key = `${next.osis}:${next.chapter}`;
    if (praefetchRef.current?.key === key || praefetchInFlightKeyRef.current === key) return;
    praefetchInFlightKeyRef.current = key;
    try {
      const enc = await kvGet<string>("api_key_elevenlabs");
      const apiKey = enc ? await decryptSecret(enc) : "";
      const naechsteVerse = await getChapterVerses(next.osis, next.chapter, settings.standardUebersetzung);
      const chunks = chunkText(naechsteVerse.map((v) => v.text));
      const urls: string[] = [];
      for (const chunk of chunks) {
        const blob = await synthesize(apiKey, settings.elevenlabsVoiceId, chunk);
        urls.push(URL.createObjectURL(blob));
      }
      praefetchRef.current = { key, urls };
    } catch {
      // Vorab-Laden ist nur eine Optimierung - bei Fehler wird beim eigentlichen
      // Kapitelwechsel ganz normal nachgeladen
    } finally {
      if (praefetchInFlightKeyRef.current === key) praefetchInFlightKeyRef.current = null;
    }
  }

  async function kapitelEndeErreicht() {
    const next = await naechstesKapitelBestimmen();
    if (!next || !book) {
      setVorlesenStatus("aus");
      return;
    }
    const key = `${next.osis}:${next.chapter}`;
    vorgeladenFuerNaechstesRef.current = praefetchRef.current?.key === key ? praefetchRef.current.urls : null;
    if (praefetchRef.current && praefetchRef.current.key !== key) {
      praefetchRef.current.urls.forEach((url) => URL.revokeObjectURL(url));
    }
    praefetchRef.current = null;
    audioUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    audioUrlsRef.current = [];
    audioIndexRef.current = 0;
    autoWeiterRef.current = true;
    flipPage(cardRef.current, "vor");
    if (next.osis === book.osis) {
      setChapter(next.chapter);
      navigate(`/lesen/${book.osis}/${next.chapter}`, { replace: true });
      return;
    }
    const nb = await getBookByOsis(next.osis);
    if (!nb) {
      autoWeiterRef.current = false;
      setVorlesenStatus("aus");
      return;
    }
    setBook(nb);
    setChapter(next.chapter);
    navigate(`/lesen/${next.osis}/${next.chapter}`, { replace: true });
  }

  function spieleChunk(index: number) {
    if (schlafZeitAbgelaufen()) {
      vorlesenStoppen();
      return;
    }
    const audio = audioRef.current;
    if (!audio || index >= audioUrlsRef.current.length) {
      kapitelEndeErreicht();
      return;
    }
    audioIndexRef.current = index;
    audio.src = audioUrlsRef.current[index];
    audio.play().catch(() => setVorlesenFehler("Wiedergabe konnte nicht gestartet werden."));
    setVorlesenStatus("spielt");
    // Ab der letzten Passage des Kapitels schon das naechste im Hintergrund laden,
    // damit beim Kapitelende sofort und ohne Ladepause weitergelesen werden kann
    if (index === audioUrlsRef.current.length - 1) {
      praefetchNaechstesKapitel();
    }
  }

  async function starteFrischeWiedergabe() {
    const vorgeladen = vorgeladenFuerNaechstesRef.current;
    vorgeladenFuerNaechstesRef.current = null;
    if (vorgeladen) {
      audioUrlsRef.current = vorgeladen;
      spieleChunk(0);
      return;
    }
    setVorlesenFehler("");
    if (!settings?.elevenlabsVoiceId) {
      setVorlesenFehler("Keine ElevenLabs-Stimme eingerichtet. Öffne Einstellungen → Vorlesen.");
      setVorlesenStatus("aus");
      return;
    }
    const enc = await kvGet<string>("api_key_elevenlabs");
    const apiKey = enc ? await decryptSecret(enc) : "";
    setVorlesenStatus("laedt");
    try {
      const chunks = chunkText(verses.map((v) => v.text));
      const urls: string[] = [];
      for (const chunk of chunks) {
        const blob = await synthesize(apiKey, settings.elevenlabsVoiceId, chunk);
        urls.push(URL.createObjectURL(blob));
      }
      audioUrlsRef.current = urls;
      spieleChunk(0);
    } catch (e) {
      setVorlesenFehler(e instanceof Error ? e.message : "Vorlesen ist fehlgeschlagen.");
      setVorlesenStatus("aus");
    }
  }

  async function vorlesenStarten() {
    if (vorlesenStatus === "spielt") {
      audioRef.current?.pause();
      setVorlesenStatus("pausiert");
      return;
    }
    if (vorlesenStatus === "pausiert") {
      audioRef.current?.play().catch(() => setVorlesenFehler("Wiedergabe konnte nicht gestartet werden."));
      setVorlesenStatus("spielt");
      return;
    }
    await starteFrischeWiedergabe();
  }

  // Nach einem automatischen Kapitelwechsel: sobald die Verse des neuen
  // Kapitels geladen sind, Vorlesen dort nahtlos fortsetzen
  useEffect(() => {
    if (!autoWeiterRef.current || verses.length === 0) return;
    autoWeiterRef.current = false;
    starteFrischeWiedergabe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verses]);

  // Media-Session-Infos setzen, solange vorgelesen wird: das ist das Signal, mit
  // dem iOS/Android eine Seite als aktive Audiowiedergabe erkennen, Sperrbildschirm-
  // Steuerung anzeigen und die Wiedergabe bei gesperrtem Bildschirm weiterlaufen lassen
  useEffect(() => {
    if (!("mediaSession" in navigator) || !book) return;
    if (vorlesenStatus === "aus") {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = "none";
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("stop", null);
      return;
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `${book.name_de} ${chapter}`,
      artist: settings?.elevenlabsVoiceName ? `Bibel – ${settings.elevenlabsVoiceName}` : "Bibel liest vor",
    });
    navigator.mediaSession.playbackState = vorlesenStatus === "spielt" ? "playing" : "paused";
    navigator.mediaSession.setActionHandler("play", () => vorlesenStarten());
    navigator.mediaSession.setActionHandler("pause", () => vorlesenStarten());
    navigator.mediaSession.setActionHandler("stop", () => vorlesenStoppen());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vorlesenStatus, book, chapter]);

  // Initiales Buch/Kapitel bestimmen: aus URL, sonst Lesefortschritt, sonst Johannes 1
  useEffect(() => {
    (async () => {
      if (osisParam) {
        const b = await getBookByOsis(osisParam);
        if (b) {
          // Referenz nur wechseln, wenn es tatsaechlich ein anderes Buch ist - sonst
          // loest ein programmatischer navigate() (z.B. beim automatischen
          // Kapitelwechsel beim Vorlesen) hier unnoetig einen zweiten, verzoegerten
          // Zustandswechsel mit neuer Objektreferenz aus und reisst laufende
          // Wiedergabe wieder ab
          setBook((prev) => (prev && prev.osis === b.osis ? prev : b));
          setChapter(kapitelParam ? parseInt(kapitelParam, 10) : 1);
          return;
        }
      }
      const progress = await getLeseFortschritt();
      if (progress) {
        const b = await getBookByOsis(progress.osis);
        if (b) {
          // Ist das zuletzt gelesene Kapitel schon als "gelesen" markiert (ueber
          // "Als gelesen markieren"), beim naechsten Oeffnen von "Lesen" gleich
          // mit dem naechsten Kapitel weitermachen statt wieder das fertige zu
          // zeigen - erspart das manuelle Nachschauen/Weiterklicken
          const schonGelesen = await istKapitelGelesen(progress.osis, progress.kapitel);
          if (!schonGelesen) {
            setBook(b);
            setChapter(progress.kapitel);
            return;
          }
          const kapitelzahlDort = await getChapterCount(progress.osis);
          if (progress.kapitel < kapitelzahlDort) {
            setBook(b);
            setChapter(progress.kapitel + 1);
            return;
          }
          const books = await getAllBooks();
          const idx = books.findIndex((x) => x.osis === b.osis);
          const naechstesBuch = idx >= 0 ? books[idx + 1] : undefined;
          setBook(naechstesBuch ?? b);
          setChapter(naechstesBuch ? 1 : progress.kapitel);
          return;
        }
      }
      const books = await getAllBooks();
      const john = books.find((b) => b.osis === "JHN");
      setBook(john ?? books[0]);
      setChapter(1);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [osisParam, kapitelParam]);

  useEffect(() => {
    if (!book) return;
    getChapterCount(book.osis).then(setChapterCount);
  }, [book]);

  useEffect(() => {
    if (!book || !settings) return;
    getChapterVerses(book.osis, chapter, settings.standardUebersetzung).then(setVerses);
    saveLeseFortschritt({ osis: book.osis, kapitel: chapter, vers: 1, uebersetzung: settings.standardUebersetzung });
    istKapitelGelesen(book.osis, chapter).then(setFertigMsg);
    setZeigeGelesenFragen(false);
  }, [book, chapter, settings?.standardUebersetzung]);

  useEffect(() => {
    if (!book) return;
    listLesezeichen().then((all) =>
      setMarks(all.filter((m) => m.buch === book.osis && m.kapitel === chapter))
    );
  }, [book, chapter, marksVersion]);

  if (!book || !settings) return <Skelett />;

  function goChapter(delta: number) {
    const next = chapter + delta;
    if (next < 1 || next > chapterCount) return;
    flipPage(cardRef.current, delta > 0 ? "vor" : "zurueck");
    setChapter(next);
    navigate(`/lesen/${book!.osis}/${next}`, { replace: true });
  }

  function markForVerse(verseNum: number) {
    return marks.find(
      (m) => m.typ !== "notiz" && verseNum >= m.vers_von && verseNum <= m.vers_bis
    );
  }

  function notizFuerVerse(verseNum: number) {
    return marks.find(
      (m) => m.typ === "notiz" && verseNum >= m.vers_von && verseNum <= m.vers_bis
    );
  }

  function versText(text: string) {
    if (!settings?.namenAntippbar || !hat("personen") || !book) return text;
    return nameZerlegen(text, book.testament).map((t, i) =>
      t.person ? (
        <span
          key={i}
          className="person-name"
          onClick={(e) => {
            e.stopPropagation();
            setPerson(t.person!);
          }}
        >
          {t.text}
        </span>
      ) : (
        t.text
      )
    );
  }

  async function kapitelFertig() {
    const neuerStatus = !fertigMsg;
    await setKapitelGelesen(book!.osis, chapter, neuerStatus);
    kapitelGelesenMelden(book!.osis, chapter, neuerStatus);
    pruefen();
    if (neuerStatus) {
      await addAktivMinuten(5);
      setZeigeGelesenFragen(true);
    }
    setFertigMsg(neuerStatus);
  }

  return (
    <div>
      <div className="header-bar">
        <button className="chip bibelstelle-titel" onClick={() => setShowPicker(true)}>
          {book.name_de} {chapter} ▾
        </button>
        <div style={{ marginLeft: "auto", display: "flex", gap: 4, alignItems: "center" }}>
          <button
            className="icon-btn"
            onClick={() => {
              flipPage(hauptbereichRef.current, "vor");
              navigate(`/stillezeit/kapitel/${book.osis}/${chapter}`);
            }}
            aria-label="Einträge zu diesem Kapitel"
          >
            <Glyph name="clipboard" size={17} />
          </button>
          <button className="icon-btn" onClick={() => goChapter(-1)} disabled={chapter <= 1}>‹</button>
          <button className="icon-btn" onClick={() => goChapter(1)} disabled={chapter >= chapterCount}>›</button>
          <button
            className={`icon-btn ${zeigeLeseOptionen ? "active" : ""}`}
            onClick={() => setZeigeLeseOptionen((v) => !v)}
            aria-expanded={zeigeLeseOptionen}
            aria-label="Übersetzung & Leseoptionen"
          >
            <Glyph name="sliders" size={18} />
          </button>
        </div>
      </div>

      <div className={`ausklapp-panel${zeigeLeseOptionen ? " offen" : ""}`}>
        <div>
          <p style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-muted)", marginTop: 10, marginBottom: 6 }}>
            Übersetzung
          </p>
          <TranslationSwitch value={settings.standardUebersetzung} onChange={(t) => update({ standardUebersetzung: t })} />
          <div style={{ display: "flex", gap: 8, marginTop: 10, marginBottom: 2, flexWrap: "wrap" }}>
            <select
              value={settings.schriftgroesse}
              onChange={(e) => update({ schriftgroesse: e.target.value as typeof settings.schriftgroesse })}
              style={{ width: "auto" }}
            >
              <option value="klein">Klein</option>
              <option value="normal">Normal</option>
              <option value="gross">Groß</option>
            </select>
            <select
              value={settings.zeilenabstand}
              onChange={(e) => update({ zeilenabstand: e.target.value as typeof settings.zeilenabstand })}
              style={{ width: "auto" }}
            >
              <option value="eng">Eng</option>
              <option value="normal">Normal</option>
              <option value="locker">Locker</option>
            </select>
            <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: "0.85rem" }}>
              <input
                type="checkbox"
                checked={settings.versnummernAn}
                onChange={(e) => update({ versnummernAn: e.target.checked })}
              />
              Versnummern
            </label>
          </div>
        </div>
      </div>

      <div className="chip-row" style={{ marginTop: 10, alignItems: "center" }}>
        <button className="chip klein" onClick={vorlesenStarten} disabled={vorlesenStatus === "laedt"}>
          {vorlesenStatus === "laedt" && (
            <>
              <Glyph name="refresh" size={13} className="spin" /> Lädt…
            </>
          )}
          {vorlesenStatus === "spielt" && (
            <>
              <Glyph name="pause" size={13} /> Pause
            </>
          )}
          {vorlesenStatus === "pausiert" && (
            <>
              <Glyph name="play" size={13} /> Weiter
            </>
          )}
          {vorlesenStatus === "aus" && (
            <>
              <Glyph name="speaker" size={13} /> Vorlesen
            </>
          )}
        </button>
        {vorlesenStatus !== "aus" && (
          // Bewusst 36px statt 44px (muss neben den anderen Vorlesen-Chips in
          // eine Zeile passen), liegt ueber dem HIG-Mindestmass von 28px.
          <button className="icon-btn" onClick={vorlesenStoppen} aria-label="Vorlesen stoppen" style={{ minWidth: 36, minHeight: 36, padding: 6 }}>
            <Glyph name="stop" size={13} />
          </button>
        )}
        {vorlesenStatus !== "aus" && hat("einschlaf") && (
          <button className={`chip klein${schlafMinuten ? " active" : ""}`} onClick={schlafTimerWeiter} aria-label="Einschlaf-Timer">
            <Glyph name="moon" size={13} /> {schlafMinuten ? `${schlafRest} Min` : "Timer"}
          </button>
        )}
        {orte.length > 0 && hat("orte") && (
          <button className="chip klein" onClick={() => setZeigeOrte(true)}>
            <Glyph name="pin" size={13} /> Orte
          </button>
        )}
        {hatFreundeKonto && (
          <button className="chip klein" onClick={() => setZeigeFreundeNotiz(true)}>
            <Glyph name="share" size={13} /> Teilen
          </button>
        )}
        {hatFreundeKonto && (
          <button className="chip klein" onClick={() => setZeigeFotoTeilen(true)}>
            <Glyph name="camera" size={13} /> Foto
          </button>
        )}
      </div>
      {vorlesenFehler && (
        <p style={{ color: "var(--fehler-fg)", fontSize: "0.82rem", marginTop: 4 }}>
          {vorlesenFehler}
          {vorlesenFehler.includes("Einstellungen") && (
            <>
              {" "}
              <button
                className="chip"
                onClick={() => {
                  flipPage(hauptbereichRef.current, "vor");
                  navigate("/einstellungen");
                }}
                style={{ marginLeft: 6 }}
              >
                Zu den Einstellungen
              </button>
            </>
          )}
        </p>
      )}
      <audio
        ref={audioRef}
        onEnded={() => spieleChunk(audioIndexRef.current + 1)}
        style={{ display: "none" }}
      />

      <KapitelIntro
        osis={book.osis}
        bookName={book.name_de}
        kapitel={chapter}
        verse={verses}
        mitZusammenfassung={hat("darum")}
      />

      <div
        ref={cardRef}
        className="bibel-seite"
        style={{ fontSize: "var(--base-font-size)", lineHeight: "var(--base-line-height)" }}
      >
        {verses.map((v, idx) => {
          const mark = markForVerse(v.verse);
          const istMarkierung = mark?.typ === "markierung";
          const istLesezeichen = mark?.typ === "lesezeichen";
          const notiz = notizFuerVerse(v.verse);
          return (
            <span
              key={v.verse}
              className={`verse-row ${mark ? "marked" : ""}`}
              title={istMarkierung ? farbLabels?.[mark!.farbe] : undefined}
              style={{
                display: "inline",
                background: istMarkierung ? FARBE_HEX[mark!.farbe] : undefined,
                color: istMarkierung ? "#332f1a" : undefined,
                boxDecorationBreak: istMarkierung ? "clone" : undefined,
                WebkitBoxDecorationBreak: istMarkierung ? "clone" : undefined,
                cursor: "pointer",
              }}
              onClick={() =>
                openVerseDetail({
                  osis: book.osis,
                  bookName: book.name_de,
                  chapter,
                  verseVon: v.verse,
                  verseBis: v.verse,
                })
              }
            >
              {settings.versnummernAn && <sup className="verse-num">{v.verse}</sup>}
              {istLesezeichen && <span title="Lesezeichen" style={{ marginRight: 2 }}>⭐</span>}
              {idx === 0 ? (
                <>
                  <span className="drop-cap">{v.text.charAt(0)}</span>
                  {versText(v.text.slice(1))}
                </>
              ) : (
                versText(v.text)
              )}
              {notiz && (
                <span title={notiz.notiz} style={{ marginLeft: 3, marginRight: 3, display: "inline-flex", verticalAlign: "-2px" }}>
                  <Glyph name="edit" size={13} />
                </span>
              )}
              {" "}
            </span>
          );
        })}
      </div>

      <button
        className={fertigMsg ? "btn" : "btn secondary"}
        style={{ width: "100%", marginTop: 14 }}
        onClick={kapitelFertig}
      >
        {fertigMsg ? "✓ Kapitel fertig gelesen" : "Als gelesen markieren"}
      </button>

      <div style={{ marginTop: 12 }}>
        <NeuEntdecktKarte />
      </div>

      {person && <PersonModal person={person} onClose={() => setPerson(null)} />}
      {zeigeOrte && <OrteKarteModal titel={`${book.name_de} ${chapter}`} orte={orte} onClose={() => setZeigeOrte(false)} />}
      {zeigeGelesenFragen && (
        <GelesenEintragenModal
          vorauswahl={{ osis: book.osis, bookName: book.name_de, kapitel: chapter }}
          onClose={() => setZeigeGelesenFragen(false)}
        />
      )}

      {showPicker && (
        <BookPickerModal
          onClose={() => setShowPicker(false)}
          onSelect={(osis, ch) => {
            setShowPicker(false);
            const richtung = osis === book.osis ? (ch >= chapter ? "vor" : "zurueck") : "vor";
            flipPage(cardRef.current, richtung);
            navigate(`/lesen/${osis}/${ch}`);
          }}
        />
      )}

      {zeigeFreundeNotiz && (
        <FreundeNotizModal
          bookName={book.name_de}
          chapter={chapter}
          osis={book.osis}
          onClose={() => setZeigeFreundeNotiz(false)}
        />
      )}
      {zeigeFotoTeilen && (
        <FotoTeilenModal
          bookName={book.name_de}
          chapter={chapter}
          osis={book.osis}
          onClose={() => setZeigeFotoTeilen(false)}
        />
      )}
    </div>
  );
}
