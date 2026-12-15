import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import { getDailyVerse, getChapterCountsAllBooks, type DailyVerseInfo } from "../lib/db/bibleDb";
import { getCurrentStreakCount, getSettings, listChats, listLesezeichen, listStilleZeit } from "../lib/db/userDb";
import { anzahlGeleseneKapitel, createChat, getGeleseneKapitel, saveChat } from "../lib/db/userDb";
import type { ChatGespraech } from "../types";
import { useVerseDetail } from "../lib/VerseDetailContext";

function greeting(name: string): string {
  const h = new Date().getHours();
  const base = h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend";
  return name ? `${base}, ${name}` : base;
}

const TILES = [
  { to: "/lesen", titel: "Bibel lesen", sub: "Weiterlesen", bg: "var(--petrol)", fg: "var(--gold-hell)" },
  { to: "/suche", titel: "Eine Stelle finden", sub: "Volltextsuche", bg: "var(--gold)", fg: "var(--petrol)" },
  { to: "/spiele", titel: "BibelSpiele", sub: "Quiz, Tabu, Spion", bg: "var(--petrol)", fg: "var(--gold-hell)" },
  { to: "/lernen", titel: "Bibelverse lernen", sub: "Merkverse üben", bg: "var(--gold)", fg: "var(--petrol)" },
  { to: "/erforschen", titel: "Erforschen", sub: "Themen-Aufsätze", bg: "var(--petrol)", fg: "var(--gold-hell)" },
  { to: "/freunde", titel: "Freunde", sub: "Gemeinsam lesen", bg: "var(--gold)", fg: "var(--petrol)" },
];

export default function HomeScreen() {
  const navigate = useFlipNavigate();
  const { open: openVerseDetail } = useVerseDetail();
  const [name, setName] = useState("");
  const [daily, setDaily] = useState<DailyVerseInfo | null>(null);
  const [streak, setStreak] = useState(0);
  const [recentChats, setRecentChats] = useState<ChatGespraech[]>([]);
  const [fortschritt, setFortschritt] = useState<{ gelesen: number; gesamt: number } | null>(null);
  const [stilleZeitAnzahl, setStilleZeitAnzahl] = useState(0);
  const [markierungenAnzahl, setMarkierungenAnzahl] = useState(0);

  useEffect(() => {
    getSettings().then((s) => setName(s.profilName));
    getDailyVerse().then(setDaily);
    getCurrentStreakCount().then(setStreak);
    listChats().then((chats) => setRecentChats(chats.slice(0, 3)));
    Promise.all([getChapterCountsAllBooks(), getGeleseneKapitel()]).then(([counts, gelesen]) => {
      const gesamt = Object.values(counts).reduce((s, n) => s + n, 0);
      setFortschritt({ gelesen: anzahlGeleseneKapitel(gelesen), gesamt });
    });
    listStilleZeit().then((all) => setStilleZeitAnzahl(all.length));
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
        <h1>Amibel</h1>
        <p>{greeting(name)}</p>
      </div>

      <button
        className="tile"
        style={{
          background: "linear-gradient(135deg, var(--gold-hell), var(--gold) 130%)",
          color: "var(--petrol)",
          marginBottom: 14,
        }}
        onClick={() => startChat("alltag", "Etwas beschäftigt mich")}
      >
        <span className="tile-title">Etwas beschäftigt mich</span>
        <span className="tile-sub">Alltagsfragen, Rat und ein offenes Ohr</span>
      </button>

      <div className="tile-grid">
        <button
          className="tile"
          style={{ background: "var(--gold)", color: "var(--petrol)" }}
          onClick={() => startChat("bibel", "Einen Vers verstehen")}
        >
          <span className="tile-title">Einen Vers verstehen</span>
          <span className="tile-sub">Frag nach einer Stelle</span>
        </button>
        {TILES.map((t) => (
          <button
            key={t.titel}
            className="tile"
            style={{ background: t.bg, color: t.fg }}
            onClick={() => navigate(t.to)}
          >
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

      <div className="card" style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 10 }}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--gold)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2.5c1 3 .5 4.5-1 6-2 2-3 3.5-3 5.8a4.5 4.5 0 0 0 9 0c0-1.2-.4-2-1-2.8.1 1.8-.6 2.8-1.5 3.3.6-2.3-.2-3.8-1.5-5-1 2-2 2.6-2.3 3.8-.6-.9-.8-1.9-.5-3 .6-2.2 2.3-3.4 1.8-8.1Z" />
        </svg>
        <p style={{ margin: 0 }}>Serie: {streak} {streak === 1 ? "Tag" : "Tage"}</p>
      </div>

      {fortschritt && (
        <div
          className="card"
          style={{ marginTop: 10, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
          onClick={() => navigate("/fortschritt")}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--petrol)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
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

      {stilleZeitAnzahl > 0 && (
        <div
          className="card"
          style={{ marginTop: 10, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
          onClick={() => navigate("/stillezeit")}
        >
          <p style={{ margin: 0 }}>
            📝 Meine Stille Zeit: {stilleZeitAnzahl} {stilleZeitAnzahl === 1 ? "Eintrag" : "Einträge"}
          </p>
          <span style={{ color: "var(--text-muted)" }}>›</span>
        </div>
      )}

      {markierungenAnzahl > 0 && (
        <div
          className="card"
          style={{ marginTop: 10, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
          onClick={() => navigate("/markierungen")}
        >
          <p style={{ margin: 0 }}>
            🖍 Meine Markierungen: {markierungenAnzahl} {markierungenAnzahl === 1 ? "Vers" : "Verse"}
          </p>
          <span style={{ color: "var(--text-muted)" }}>›</span>
        </div>
      )}

      {recentChats.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3>Zuletzt</h3>
          {recentChats.map((c) => (
            <div key={c.id} className="card" style={{ marginBottom: 8, cursor: "pointer" }} onClick={() => navigate(`/chat/${c.id}`)}>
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
