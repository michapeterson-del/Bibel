import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import { getDailyVerse, getChapterCountsAllBooks, type DailyVerseInfo } from "../lib/db/bibleDb";
import { getCurrentStreakCount, getSettings, listChats, listLesezeichen, listStilleZeit } from "../lib/db/userDb";
import { anzahlGeleseneKapitel, createChat, getGeleseneKapitel, saveChat } from "../lib/db/userDb";
import type { ChatGespraech } from "../types";
import { useVerseDetail } from "../lib/VerseDetailContext";
import Glyph from "../components/Glyphs";
import GelesenEintragenModal from "../components/GelesenEintragenModal";
import { getPlanStand, portionText, type PlanStand } from "../lib/lesePlaene";
import { getAllBooks } from "../lib/db/bibleDb";
import { abzeichenInitialisieren } from "../lib/abzeichen";
import { useEntdecken } from "../lib/EntdeckenContext";
import type { FunktionId } from "../lib/entdecken";
import NeuEntdecktKarte from "../components/NeuEntdecktKarte";
import EntdeckteLinks from "../components/EntdeckteLinks";

function greeting(name: string): string {
  const h = new Date().getHours();
  const base = h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend";
  return name ? `${base}, ${name}` : base;
}

// Einheitlicher Gold-Akzent fuer alle Kacheln: var(--petrol) als Akzentfarbe
// war im Dark Mode gegen die (ebenfalls bordeauxfarbene) Kartenfarbe praktisch
// unsichtbar - deshalb hier bewusst nur noch eine Akzentfarbe statt Petrol/Gold
// im Wechsel.
const TILES: { to: string; titel: string; sub: string; funktion?: FunktionId }[] = [
  { to: "/lesen", titel: "Bibel lesen", sub: "Weiterlesen" },
  { to: "/suche", titel: "Eine Stelle finden", sub: "Volltextsuche" },
  { to: "/spiele", titel: "BibelSpiele", sub: "Quiz, Tabu, Spion" },
  { to: "/leseplan", titel: "Lesepläne", sub: "Mit Hintergrundinfos", funktion: "leseplaene" },
  { to: "/gebet", titel: "Gebetsliste", sub: "Anliegen und Erhörungen", funktion: "gebet" },
  { to: "/lernen", titel: "Bibelverse lernen", sub: "Merkverse üben" },
  { to: "/erforschen", titel: "Erforschen", sub: "Themen-Aufsätze" },
];

export default function HomeScreen() {
  const navigate = useFlipNavigate();
  const { hat } = useEntdecken();
  const { open: openVerseDetail } = useVerseDetail();
  const [name, setName] = useState("");
  const [daily, setDaily] = useState<DailyVerseInfo | null>(null);
  const [streak, setStreak] = useState(0);
  const [recentChats, setRecentChats] = useState<ChatGespraech[]>([]);
  const [fortschritt, setFortschritt] = useState<{ gelesen: number; gesamt: number } | null>(null);
  const [stilleZeitAnzahl, setStilleZeitAnzahl] = useState(0);
  const [markierungenAnzahl, setMarkierungenAnzahl] = useState(0);
  const [zeigeEintragen, setZeigeEintragen] = useState(false);
  const [planStand, setPlanStand] = useState<PlanStand | null>(null);
  const [buchNamen, setBuchNamen] = useState<Record<string, string>>({});

  function fortschrittLaden() {
    getCurrentStreakCount().then(setStreak);
    Promise.all([getChapterCountsAllBooks(), getGeleseneKapitel()]).then(([counts, gelesen]) => {
      const gesamt = Object.values(counts).reduce((s, n) => s + n, 0);
      setFortschritt({ gelesen: anzahlGeleseneKapitel(gelesen), gesamt });
    });
    listStilleZeit().then((all) => setStilleZeitAnzahl(all.length));
    getPlanStand().then(setPlanStand);
  }

  useEffect(() => {
    getSettings().then((s) => setName(s.profilName));
    getDailyVerse().then(setDaily);
    listChats().then((chats) => setRecentChats(chats.slice(0, 3)));
    fortschrittLaden();
    abzeichenInitialisieren();
    getAllBooks().then((b) => setBuchNamen(Object.fromEntries(b.map((x) => [x.osis, x.name_de]))));
    listLesezeichen().then((all) => setMarkierungenAnzahl(all.filter((i) => i.typ === "markierung").length));
  }, []);

  async function startChat(modus: "alltag" | "bibel", titel: string) {
    const chat = await createChat(modus, titel);
    await saveChat(chat);
    navigate(`/chat/${chat.id}`);
  }

  return (
    <div>
      <div className="home-bible-header">
        <h1>Bibel</h1>
        <p>{greeting(name)}</p>
      </div>

      <NeuEntdecktKarte />

      <button className="tile" style={{ marginBottom: 14 }} onClick={() => startChat("alltag", "Etwas beschäftigt mich")}>
        <span className="tile-title">Etwas beschäftigt mich</span>
        <span className="tile-sub">Alltagsfragen, Rat und ein offenes Ohr</span>
      </button>

      <div className="tile-grid">
        <button className="tile" onClick={() => startChat("bibel", "Einen Vers verstehen")}>
          <span className="tile-title">Einen Vers verstehen</span>
          <span className="tile-sub">Frag nach einer Stelle</span>
        </button>
        {TILES.filter((t) => !t.funktion || hat(t.funktion)).map((t) => (
          <button key={t.titel} className="tile" onClick={() => navigate(t.to)}>
            <span className="tile-title">{t.titel}</span>
            <span className="tile-sub">{t.sub}</span>
          </button>
        ))}
      </div>

      {daily && (
        <div className="card" style={{ marginTop: 16, background: "var(--gold-hell)", borderColor: "transparent" }}>
          <p style={{ margin: "0 0 6px", fontWeight: 700, color: "var(--petrol)" }}>Vers des Tages</p>
          <p
            style={{ margin: "0 0 8px", color: "var(--petrol)", cursor: "pointer" }}
            onClick={() =>
              openVerseDetail({
                osis: daily.osis,
                bookName: daily.bookName,
                chapter: daily.chapter,
                verseVon: daily.verse,
                verseBis: daily.verse,
              })
            }
          >
            „{daily.text}"
          </p>
          <p style={{ margin: 0, color: "var(--petrol)", fontWeight: 600 }}>
            {daily.bookName} {daily.chapter},{daily.verse}
          </p>
        </div>
      )}

      {planStand && (
        <div
          className="card tappable"
          style={{ marginTop: 16, cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
          onClick={() => navigate("/leseplan")}
        >
          <span style={{ color: "var(--gold)", display: "inline-flex" }}>
            <Glyph name="book" size={20} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
              {planStand.plan.titel}
              {!planStand.fertig && ` · Tag ${planStand.aktuellerTag + 1}/${planStand.tage.length}`}
            </p>
            <p style={{ margin: "2px 0 0", fontWeight: 600 }}>
              {planStand.fertig
                ? "Plan geschafft!"
                : `Heute: ${portionText(planStand.tage[planStand.aktuellerTag], (o) => buchNamen[o] ?? o)}`}
            </p>
          </div>
          <span style={{ color: "var(--text-muted)" }}>›</span>
        </div>
      )}

      <div className="card" style={{ marginTop: planStand ? 10 : 16, display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ color: "var(--gold)", display: "inline-flex" }}>
          <Glyph name="flame" size={20} />
        </span>
        <p style={{ margin: 0 }}>Serie: {streak} {streak === 1 ? "Tag" : "Tage"}</p>
      </div>

      {fortschritt && (
        <div
          className="card tappable"
          style={{ marginTop: 10, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
          onClick={() => navigate("/fortschritt")}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--gold)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
            <path d="M12 6c-1.8-1.3-4.2-2-7-2v13c2.8 0 5.2.7 7 2" />
            <path d="M12 6c1.8-1.3 4.2-2 7-2v13c-2.8 0-5.2.7-7 2" />
            <path d="M12 6v13" />
          </svg>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0 }}>
              Lesefortschritt: {fortschritt.gelesen}/{fortschritt.gesamt} Kapitel
              {fortschritt.gesamt > 0 && ` (${Math.round((fortschritt.gelesen / fortschritt.gesamt) * 100)}%)`}
            </p>
            <div style={{ height: 6, background: "var(--border)", borderRadius: 3, marginTop: 6, overflow: "hidden" }}>
              <div
                style={{
                  height: "100%",
                  width: `${fortschritt.gesamt > 0 ? (fortschritt.gelesen / fortschritt.gesamt) * 100 : 0}%`,
                  background: "var(--gold)",
                }}
              />
            </div>
          </div>
          <span style={{ marginLeft: 10, color: "var(--text-muted)" }}>›</span>
        </div>
      )}

      <EntdeckteLinks style={{ marginTop: 10 }} />
      <button className="btn secondary" style={{ width: "100%", marginTop: 10 }} onClick={() => setZeigeEintragen(true)}>
        ✓ In der Bibel gelesen? Eintragen
      </button>
      {zeigeEintragen && (
        <GelesenEintragenModal onClose={() => setZeigeEintragen(false)} onGespeichert={fortschrittLaden} />
      )}

      {stilleZeitAnzahl > 0 && (
        <div
          className="card tappable"
          style={{ marginTop: 10, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
          onClick={() => navigate("/stillezeit")}
        >
          <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <Glyph name="note" size={18} /> Meine Stille Zeit: {stilleZeitAnzahl} {stilleZeitAnzahl === 1 ? "Eintrag" : "Einträge"}
          </p>
          <span style={{ color: "var(--text-muted)" }}>›</span>
        </div>
      )}

      {markierungenAnzahl > 0 && (
        <div
          className="card tappable"
          style={{ marginTop: 10, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
          onClick={() => navigate("/markierungen")}
        >
          <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <Glyph name="highlight" size={18} /> Meine Markierungen: {markierungenAnzahl} {markierungenAnzahl === 1 ? "Vers" : "Verse"}
          </p>
          <span style={{ color: "var(--text-muted)" }}>›</span>
        </div>
      )}

      {recentChats.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3>Zuletzt</h3>
          {recentChats.map((c) => (
            <div key={c.id} className="card tappable" style={{ marginBottom: 8, cursor: "pointer" }} onClick={() => navigate(`/chat/${c.id}`)}>
              <p style={{ margin: 0, fontWeight: 600 }}>{c.titel}</p>
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                {c.nachrichten.at(-1)?.text.slice(0, 80) ?? "Noch keine Nachrichten"}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
