import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import {
  anfrageAblehnen,
  anfrageAnnehmen,
  anfrageListe,
  benachrichtigungenAktivieren,
  freundeFotosListe,
  freundeListe,
  freundFotoUrl,
  gemeinsameSerie,
  getMeinFreundeKonto,
  kontoErstellen,
  lesegruppenListe,
  meinFortschritt,
  meineGeteiltenNotizen,
  meinFotoUrl,
  streakMelden,
  wochenRangliste,
} from "../lib/db/freundeApi";
import { getAllBooks, getBookByOsis } from "../lib/db/bibleDb";
import { getCurrentStreakCount, getLeseFortschritt, getSettings } from "../lib/db/userDb";
import FotoTeilenModal from "../components/FotoTeilenModal";
import FotoStoryModal, { type FotoStoryEintrag } from "../components/FotoStoryModal";
import FreundHinzufuegenModal from "../components/FreundHinzufuegenModal";
import LesegruppeErstellenModal from "../components/LesegruppeErstellenModal";
import Glyph from "../components/Glyphs";
import NotizKarte from "../components/NotizKarte";
import type {
  BookMeta,
  FreundeFotoFeedEintrag,
  FreundesListeEintrag,
  FreundesSucheEintrag,
  FreundGelesenesKapitel,
  FreundNotiz,
  LesegruppeEintrag,
  MeinFreundeKonto,
  WochenRanglistenEintrag,
} from "../types";

export default function FreundeScreen() {
  const navigate = useFlipNavigate();
  const [konto, setKonto] = useState<MeinFreundeKonto | null | undefined>(undefined);
  const [freunde, setFreunde] = useState<FreundesListeEintrag[]>([]);
  const [anfragen, setAnfragen] = useState<FreundesSucheEintrag[]>([]);
  const [name, setName] = useState("");
  const [fehler, setFehler] = useState("");
  const [laedt, setLaedt] = useState(false);
  const [pushStatus, setPushStatus] = useState<"unbekannt" | "aus" | "an">("unbekannt");
  const [pushFehler, setPushFehler] = useState("");
  const [pushLaedt, setPushLaedt] = useState(false);
  const [leseKontext, setLeseKontext] = useState<{ osis: string; kapitel: number; bookName: string } | null>(null);
  const [zeigeFotoTeilen, setZeigeFotoTeilen] = useState(false);
  const [zeigeFreundHinzufuegen, setZeigeFreundHinzufuegen] = useState(false);
  const [zeigeGruppeErstellen, setZeigeGruppeErstellen] = useState(false);
  const [gruppen, setGruppen] = useState<LesegruppeEintrag[]>([]);
  const [meineFotos, setMeineFotos] = useState<FreundGelesenesKapitel[]>([]);
  const [freundeFotos, setFreundeFotos] = useState<FreundeFotoFeedEintrag[]>([]);
  const [buecher, setBuecher] = useState<BookMeta[]>([]);
  const [meineStoryIndex, setMeineStoryIndex] = useState<number | null>(null);
  const [freundeStoryIndex, setFreundeStoryIndex] = useState<number | null>(null);
  const [meinStreak, setMeinStreak] = useState(0);
  const [rangliste, setRangliste] = useState<WochenRanglistenEintrag[]>([]);
  const [meineNotizen, setMeineNotizen] = useState<FreundNotiz[]>([]);

  async function ladeAlles() {
    const k = await getMeinFreundeKonto();
    setKonto(k ?? null);
    if (k) {
      setFreunde(await freundeListe());
      setAnfragen(await anfrageListe());
      setGruppen(await lesegruppenListe());
      wochenRangliste().then(setRangliste).catch(() => {});
      meineGeteiltenNotizen().then(setMeineNotizen).catch(() => {});
      const [fotos, freundeFotosGeladen, alleBuecher] = await Promise.all([
        meinFortschritt(),
        freundeFotosListe(),
        getAllBooks(),
      ]);
      setMeineFotos(fotos.filter((g) => g.foto_id));
      setFreundeFotos(freundeFotosGeladen);
      setBuecher(alleBuecher);

      const [streakTage, einstellungen] = await Promise.all([getCurrentStreakCount(), getSettings()]);
      setMeinStreak(streakTage);
      streakMelden(streakTage, einstellungen.streakFuerFreundeSichtbar).catch(() => {});
    }
    const fortschritt = await getLeseFortschritt();
    if (fortschritt) {
      const buch = await getBookByOsis(fortschritt.osis);
      if (buch) setLeseKontext({ osis: fortschritt.osis, kapitel: fortschritt.kapitel, bookName: buch.name_de });
    }
  }

  useEffect(() => {
    ladeAlles();
    // Kommt der Nutzer von einer anderen App (z.B. nach dem Teilen des Codes
    // per WhatsApp) auf diesen Tab zurueck, soll die Freundesliste/Zahl
    // gelesener Kapitel aktuell sein, ohne dass er den Bildschirm verlassen
    // und neu oeffnen muss.
    function beiFokus() {
      if (document.visibilityState === "visible") ladeAlles();
    }
    document.addEventListener("visibilitychange", beiFokus);
    window.addEventListener("focus", beiFokus);
    return () => {
      document.removeEventListener("visibilitychange", beiFokus);
      window.removeEventListener("focus", beiFokus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    async function pushStatusPruefen() {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushStatus("aus");
        return;
      }
      try {
        const registration = await navigator.serviceWorker.ready;
        const sub = await registration.pushManager.getSubscription();
        setPushStatus(sub ? "an" : "aus");
      } catch {
        setPushStatus("aus");
      }
    }
    if (konto) pushStatusPruefen();
  }, [konto]);

  async function pushAktivieren() {
    setPushFehler("");
    setPushLaedt(true);
    try {
      const aktiviert = await benachrichtigungenAktivieren();
      setPushStatus(aktiviert ? "an" : "aus");
      if (!aktiviert) setPushFehler("Benachrichtigungen wurden nicht erlaubt.");
    } catch (e) {
      setPushFehler(e instanceof Error ? e.message : "Konnte nicht aktiviert werden.");
    } finally {
      setPushLaedt(false);
    }
  }

  async function kontoAnlegen() {
    setFehler("");
    if (!name.trim()) {
      setFehler("Bitte einen Namen eingeben.");
      return;
    }
    setLaedt(true);
    try {
      await kontoErstellen(name.trim());
      await ladeAlles();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konto konnte nicht angelegt werden.");
    } finally {
      setLaedt(false);
    }
  }

  async function anfrageAnnehmenKlick(vonId: string) {
    try {
      await anfrageAnnehmen(vonId);
      setAnfragen((prev) => prev.filter((a) => a.id !== vonId));
      setFreunde(await freundeListe());
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht angenommen werden.");
    }
  }

  async function anfrageAblehnenKlick(vonId: string) {
    try {
      await anfrageAblehnen(vonId);
      setAnfragen((prev) => prev.filter((a) => a.id !== vonId));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht abgelehnt werden.");
    }
  }

  function buchName(osis: string): string {
    return buecher.find((b) => b.osis === osis)?.name_de ?? osis;
  }

  const meineStoryEintraege: FotoStoryEintrag[] = konto
    ? meineFotos.map((g) => ({
        fotoId: g.foto_id!,
        imageUrl: meinFotoUrl(g.foto_id!, konto.id),
        titel: `${buchName(g.osis)} ${g.kapitel}`,
        datum: g.gelesen_am,
        ownerId: konto.id,
      }))
    : [];

  const freundeStoryEintraege: FotoStoryEintrag[] = konto
    ? freundeFotos.map((f) => ({
        fotoId: f.foto_id,
        imageUrl: freundFotoUrl(konto.id, f.owner_id, f.foto_id),
        titel: `${buchName(f.osis)} ${f.kapitel}`,
        untertitel: f.owner_name,
        datum: f.gelesen_am,
        ownerId: f.owner_id,
      }))
    : [];

  if (konto === undefined) return <p>Lädt…</p>;

  return (
    <div>
      <div className="header-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück">←</button>
        <h2 style={{ flex: 1, margin: 0 }}>Freunde</h2>
        {konto && (
          <button className="icon-btn" onClick={() => setZeigeFreundHinzufuegen(true)} aria-label="Freund hinzufügen">
            <Glyph name="person-add" size={19} />
          </button>
        )}
      </div>

      {!konto && (
        <div className="card">
          <p style={{ marginTop: 0, fontWeight: 700 }}>Mit Freunden gemeinsam lesen</p>
          <p style={{ color: "var(--text-muted)" }}>
            Leg dir ein Konto mit Namen an. Dann kannst du Freunde per Namenssuche finden oder
            über deinen Einladungscode verbinden – damit seht ihr gegenseitig, welche Kapitel ihr
            gelesen habt, und könnt Fotos/Notizen dazu teilen.
          </p>
          <input
            type="text"
            placeholder="Dein Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ marginBottom: 10 }}
          />
          <button className="btn" style={{ width: "100%" }} onClick={kontoAnlegen} disabled={laedt}>
            {laedt ? "Lädt…" : "Konto anlegen"}
          </button>
          {fehler && <p style={{ color: "var(--fehler-fg)", marginTop: 8 }}>{fehler}</p>}
        </div>
      )}

      {konto && (
        <>
          {meinStreak > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14 }}>
              <span style={{ color: "var(--gold)", display: "inline-flex" }}>
                <Glyph name="flame" size={18} />
              </span>
              <p style={{ margin: 0, fontWeight: 600 }}>
                Deine Streak: {meinStreak} {meinStreak === 1 ? "Tag" : "Tage"}
              </p>
            </div>
          )}

          {(leseKontext || meineFotos.length > 0 || freundeFotos.length > 0) && (
            <div className="story-leiste">
              <div className="story-leiste-scroll">
                {(leseKontext || meineFotos.length > 0) && (
                  <button
                    className="story-avatar-btn"
                    onClick={() => {
                      if (meineFotos.length > 0) setMeineStoryIndex(0);
                      else setZeigeFotoTeilen(true);
                    }}
                    aria-label={meineFotos.length > 0 ? "Deine Fotos ansehen" : "Foto teilen"}
                  >
                    {meineFotos.length > 0 ? (
                      <span className="story-avatar-ring">
                        <img src={meinFotoUrl(meineFotos[0].foto_id!, konto.id)} alt="" />
                      </span>
                    ) : (
                      <span className="story-avatar-ring story-avatar-ring--leer">
                        <Glyph name="camera" size={22} />
                      </span>
                    )}
                    <p className="story-avatar-label">Du</p>
                  </button>
                )}
                {freundeFotos.slice(0, 10).map((f, i) => (
                  <button
                    key={`${f.owner_id}-${f.osis}-${f.kapitel}`}
                    className="story-avatar-btn"
                    onClick={() => setFreundeStoryIndex(i)}
                    aria-label={`Foto von ${f.owner_name}, ${buchName(f.osis)} ${f.kapitel} ansehen`}
                  >
                    <span className="story-avatar-ring">
                      <img src={freundFotoUrl(konto.id, f.owner_id, f.foto_id)} alt="" />
                    </span>
                    <p className="story-avatar-label">{f.owner_name}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {pushStatus === "aus" && (
            <div className="card" style={{ marginBottom: 14, background: "var(--gold-hell)", borderColor: "transparent" }}>
              <p style={{ marginTop: 0, fontWeight: 700, color: "var(--petrol)", display: "flex", alignItems: "center", gap: 6 }}>
                <Glyph name="bell" /> Nichts verpassen
              </p>
              <p style={{ color: "var(--petrol)", fontSize: "0.88rem" }}>
                Aktiviere Benachrichtigungen, damit du sofort mitbekommst, wenn ein Freund ein Foto
                teilt.
              </p>
              <button className="chip" onClick={pushAktivieren} disabled={pushLaedt}>
                {pushLaedt ? "…" : "Jetzt aktivieren"}
              </button>
              {pushFehler && <p style={{ color: "var(--fehler-fg)", marginTop: 8 }}>{pushFehler}</p>}
            </div>
          )}

          {anfragen.length > 0 && (
            <div className="card" style={{ marginBottom: 14 }}>
              <p style={{ marginTop: 0, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                <Glyph name="wave" /> Freundschaftsanfragen
              </p>
              {anfragen.map((a) => (
                <div
                  key={a.id}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 8 }}
                >
                  <p style={{ margin: 0, fontWeight: 600 }}>{a.name}</p>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="chip" onClick={() => anfrageAblehnenKlick(a.id)}>Ablehnen</button>
                    <button className="chip active" onClick={() => anfrageAnnehmenKlick(a.id)}>Annehmen</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(leseKontext || meineFotos.length > 0) && (
            <>
              <h3 style={{ marginBottom: 8 }}>Meine Fotos</h3>
              <div className="card" style={{ marginBottom: 20 }}>
                {leseKontext && (
                  <button className="chip" style={{ marginBottom: meineFotos.length > 0 ? 12 : 0 }} onClick={() => setZeigeFotoTeilen(true)}>
                    <Glyph name="camera" /> Foto teilen
                  </button>
                )}
                {meineFotos.length > 0 ? (
                  <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
                    {meineFotos.slice(0, 10).map((g, i) => (
                      <button
                        key={`${g.osis}-${g.kapitel}`}
                        className="foto-thumb-btn"
                        style={{ width: 72, flexShrink: 0 }}
                        onClick={() => setMeineStoryIndex(i)}
                        aria-label={`Foto ${buchName(g.osis)} ${g.kapitel} ansehen`}
                      >
                        <img
                          src={meinFotoUrl(g.foto_id!, konto!.id)}
                          alt={`${buchName(g.osis)} ${g.kapitel}`}
                          style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 10 }}
                        />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.85rem" }}>Noch keine Fotos geteilt.</p>
                )}
              </div>
            </>
          )}

          {freunde.length > 0 && rangliste.length > 1 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <p style={{ margin: "0 0 4px", fontWeight: 700 }}>Wochen-Challenge</p>
              <p style={{ margin: "0 0 10px", fontSize: "0.8rem", color: "var(--text-muted)" }}>
                Wer liest diese Woche die meisten Kapitel? Neue Runde jeden Montag.
              </p>
              {rangliste.slice(0, 8).map((r) => {
                const platz = rangliste.findIndex((x) => x.kapitel === r.kapitel) + 1;
                const ich = r.id === konto.id;
                return (
                  <div key={r.id} className={`rangliste-zeile${ich ? " ich" : ""}`}>
                    <span className={`rangliste-platz${platz === 1 && r.kapitel > 0 ? " erster" : ""}`}>{platz}</span>
                    <span style={{ flex: 1, fontWeight: ich ? 700 : 500 }}>{ich ? "Du" : r.name}</span>
                    <span style={{ fontSize: "0.88rem" }}>
                      {r.kapitel} Kapitel
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <h3 style={{ marginBottom: 8 }}>Deine Freunde</h3>
          {freunde.length === 0 && (
            <p style={{ color: "var(--text-muted)" }}>
              Noch keine Freunde verbunden. Tippe oben rechts auf <Glyph name="person-add" size={14} />, um jemanden zu finden.
            </p>
          )}
          {freunde.map((f) => (
            <div
              key={f.id}
              className="card tappable"
              style={{ marginBottom: 8, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              onClick={() => navigate(`/freunde/${f.id}`)}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>{f.name}</p>
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 10 }}>
                  <span>{f.gelesenAnzahl} Kapitel gelesen</span>
                  {f.streakTage !== null && f.streakTage > 0 && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                      <Glyph name="flame" size={13} /> {f.streakTage}
                    </span>
                  )}
                  {gemeinsameSerie(f.gemeinsameTage).tage > 0 && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--gold)", fontWeight: 600 }}>
                      <Glyph name="flame" size={13} /> {gemeinsameSerie(f.gemeinsameTage).tage} gemeinsam
                    </span>
                  )}
                </p>
              </div>
              <span style={{ color: "var(--text-muted)" }}>›</span>
            </div>
          ))}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Deine Lesegruppen</h3>
            <button className="icon-btn" onClick={() => setZeigeGruppeErstellen(true)} aria-label="Lesegruppe erstellen">
              <Glyph name="person-add" size={17} />
            </button>
          </div>
          {gruppen.length === 0 && (
            <p style={{ color: "var(--text-muted)" }}>
              Noch keine Lesegruppe. Erstelle eine, damit mehrere Freunde zusammen sehen können, wer
              was liest und teilt.
            </p>
          )}
          {gruppen.map((g) => (
            <div
              key={g.id}
              className="card tappable"
              style={{ marginBottom: 8, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              onClick={() => navigate(`/freunde/gruppen/${g.id}`)}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>{g.name}</p>
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  {g.mitgliederAnzahl} {g.mitgliederAnzahl === 1 ? "Mitglied" : "Mitglieder"}
                </p>
              </div>
              <span style={{ color: "var(--text-muted)" }}>›</span>
            </div>
          ))}

          {meineNotizen.length > 0 && (
            <>
              <h3 style={{ margin: "20px 0 8px" }}>Deine geteilten Gedanken</h3>
              {meineNotizen.slice(0, 5).map((n) => (
                <NotizKarte
                  key={n.id}
                  notiz={n}
                  titel={`${buchName(n.osis)} ${n.kapitel}`}
                  eigene
                  onAktualisiert={() => meineGeteiltenNotizen().then(setMeineNotizen).catch(() => {})}
                />
              ))}
            </>
          )}

          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: 16 }}>
            Deine Freunde sehen nur, welche Kapitel du gelesen hast und Notizen, die du bewusst
            dafür teilst. Deine privaten Stille-Zeit-Einträge (Gebet, Sorgen usw.) bleiben immer
            nur auf deinem Gerät.
          </p>
        </>
      )}

      {zeigeFotoTeilen && leseKontext && (
        <FotoTeilenModal
          bookName={leseKontext.bookName}
          chapter={leseKontext.kapitel}
          osis={leseKontext.osis}
          onClose={() => setZeigeFotoTeilen(false)}
        />
      )}

      {zeigeFreundHinzufuegen && konto && (
        <FreundHinzufuegenModal
          konto={konto}
          onClose={() => setZeigeFreundHinzufuegen(false)}
          onVerbunden={async () => {
            setFreunde(await freundeListe());
            setZeigeFreundHinzufuegen(false);
          }}
        />
      )}

      {zeigeGruppeErstellen && (
        <LesegruppeErstellenModal
          freunde={freunde}
          onClose={() => setZeigeGruppeErstellen(false)}
          onErstellt={(gruppe) => {
            navigate(`/freunde/gruppen/${gruppe.id}`);
          }}
        />
      )}

      {meineStoryIndex !== null && (
        <FotoStoryModal
          eintraege={meineStoryEintraege}
          startIndex={meineStoryIndex}
          meinId={konto?.id ?? ""}
          onClose={() => setMeineStoryIndex(null)}
          onDeleted={(fotoId) => setMeineFotos((prev) => prev.filter((g) => g.foto_id !== fotoId))}
        />
      )}

      {freundeStoryIndex !== null && (
        <FotoStoryModal
          eintraege={freundeStoryEintraege}
          startIndex={freundeStoryIndex}
          meinId={konto?.id ?? ""}
          onClose={() => setFreundeStoryIndex(null)}
        />
      )}
    </div>
  );
}
