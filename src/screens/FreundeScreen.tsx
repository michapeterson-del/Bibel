import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import {
  anfrageAblehnen,
  anfrageAnnehmen,
  anfrageListe,
  anfrageSenden,
  benachrichtigungenAktivieren,
  freundeListe,
  freundeSuchen,
  getMeinFreundeKonto,
  kontoErstellen,
  meinFortschritt,
  meinFotoUrl,
  mitFreundVerbinden,
} from "../lib/db/freundeApi";
import { getAllBooks, getBookByOsis } from "../lib/db/bibleDb";
import { getLeseFortschritt } from "../lib/db/userDb";
import FotoTeilenModal from "../components/FotoTeilenModal";
import FotoStoryModal, { type FotoStoryEintrag } from "../components/FotoStoryModal";
import Glyph from "../components/Glyphs";
import type { BookMeta, FreundesListeEintrag, FreundesSucheEintrag, FreundGelesenesKapitel, MeinFreundeKonto } from "../types";

export default function FreundeScreen() {
  const navigate = useFlipNavigate();
  const [konto, setKonto] = useState<MeinFreundeKonto | null | undefined>(undefined);
  const [freunde, setFreunde] = useState<FreundesListeEintrag[]>([]);
  const [anfragen, setAnfragen] = useState<FreundesSucheEintrag[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [fehler, setFehler] = useState("");
  const [laedt, setLaedt] = useState(false);
  const [codeKopiert, setCodeKopiert] = useState(false);
  const [pushStatus, setPushStatus] = useState<"unbekannt" | "aus" | "an">("unbekannt");
  const [pushFehler, setPushFehler] = useState("");
  const [pushLaedt, setPushLaedt] = useState(false);
  const [sucheText, setSucheText] = useState("");
  const [sucheErgebnisse, setSucheErgebnisse] = useState<FreundesSucheEintrag[]>([]);
  const [sucheLaedt, setSucheLaedt] = useState(false);
  const [angefragt, setAngefragt] = useState<Set<string>>(new Set());
  const [leseKontext, setLeseKontext] = useState<{ osis: string; kapitel: number; bookName: string } | null>(null);
  const [zeigeFotoTeilen, setZeigeFotoTeilen] = useState(false);
  const [meineFotos, setMeineFotos] = useState<FreundGelesenesKapitel[]>([]);
  const [buecher, setBuecher] = useState<BookMeta[]>([]);
  const [meineStoryIndex, setMeineStoryIndex] = useState<number | null>(null);

  async function ladeAlles() {
    const k = await getMeinFreundeKonto();
    setKonto(k ?? null);
    if (k) {
      setFreunde(await freundeListe());
      setAnfragen(await anfrageListe());
      const [fotos, alleBuecher] = await Promise.all([meinFortschritt(), getAllBooks()]);
      setMeineFotos(fotos.filter((g) => g.foto_id));
      setBuecher(alleBuecher);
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

  // Namenssuche mit kurzer Verzoegerung, damit nicht bei jedem Tastenanschlag
  // eine eigene Anfrage rausgeht.
  useEffect(() => {
    if (!konto || sucheText.trim().length < 2) {
      setSucheErgebnisse([]);
      return;
    }
    let abgebrochen = false;
    setSucheLaedt(true);
    const timer = setTimeout(async () => {
      try {
        const ergebnisse = await freundeSuchen(sucheText);
        if (!abgebrochen) setSucheErgebnisse(ergebnisse);
      } catch {
        if (!abgebrochen) setSucheErgebnisse([]);
      } finally {
        if (!abgebrochen) setSucheLaedt(false);
      }
    }, 400);
    return () => {
      abgebrochen = true;
      clearTimeout(timer);
    };
  }, [sucheText, konto]);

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

  async function freundHinzufuegen() {
    setFehler("");
    if (!code.trim()) {
      setFehler("Bitte einen Einladungscode eingeben.");
      return;
    }
    setLaedt(true);
    try {
      await mitFreundVerbinden(code.trim());
      setCode("");
      setFreunde(await freundeListe());
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht verbinden.");
    } finally {
      setLaedt(false);
    }
  }

  async function codeTeilen() {
    if (!konto) return;
    const text = `Lies mit mir in der Amibel-App Bibel! Mein Einladungscode: ${konto.einladungscode}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* abgebrochen */
      }
    }
    await navigator.clipboard.writeText(konto.einladungscode);
    setCodeKopiert(true);
    setTimeout(() => setCodeKopiert(false), 2000);
  }

  async function anfrageSchicken(zielId: string) {
    try {
      await anfrageSenden(zielId);
      setAngefragt((prev) => new Set(prev).add(zielId));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Anfrage konnte nicht gesendet werden.");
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

  if (konto === undefined) return <p>Lädt…</p>;

  return (
    <div>
      <div className="header-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück">←</button>
        <h2 style={{ flex: 1, margin: 0 }}>Freunde</h2>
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
          {fehler && <p style={{ color: "var(--lila-fg)", marginTop: 8 }}>{fehler}</p>}
        </div>
      )}

      {konto && (
        <>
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
              {pushFehler && <p style={{ color: "var(--lila-fg)", marginTop: 8 }}>{pushFehler}</p>}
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

          <h3 style={{ marginBottom: 8 }}>Freund hinzufügen</h3>

          <div className="card" style={{ marginBottom: 10 }}>
            <p style={{ marginTop: 0, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
              <Glyph name="search" /> Freunde finden
            </p>
            <input
              type="text"
              placeholder="Name eingeben…"
              value={sucheText}
              onChange={(e) => setSucheText(e.target.value)}
              style={{ marginBottom: sucheErgebnisse.length > 0 || sucheLaedt ? 10 : 0 }}
            />
            {sucheLaedt && <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Suche…</p>}
            {!sucheLaedt && sucheText.trim().length >= 2 && sucheErgebnisse.length === 0 && (
              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Niemand gefunden.</p>
            )}
            {sucheErgebnisse.map((s) => (
              <div
                key={s.id}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}
              >
                <p style={{ margin: 0 }}>{s.name}</p>
                <button className="chip" onClick={() => anfrageSchicken(s.id)} disabled={angefragt.has(s.id)}>
                  {angefragt.has(s.id) ? "✓ Angefragt" : "+ Anfragen"}
                </button>
              </div>
            ))}
            {fehler && <p style={{ color: "var(--lila-fg)", marginTop: 8 }}>{fehler}</p>}
          </div>

          <div className="card" style={{ marginBottom: 10, background: "var(--petrol)", borderColor: "transparent" }}>
            <p style={{ margin: 0, color: "var(--gold-hell)" }}>Dein Einladungscode</p>
            <p style={{ margin: "4px 0 10px", fontSize: "1.6rem", fontWeight: 700, letterSpacing: "0.08em", color: "var(--gold-hell)" }}>
              {konto.einladungscode}
            </p>
            <button className="chip" onClick={codeTeilen}>
              {codeKopiert ? "✓ Kopiert" : (
                <>
                  <Glyph name="share" /> Code teilen
                </>
              )}
            </button>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <p style={{ marginTop: 0, fontWeight: 700 }}>Oder per Einladungscode</p>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="text"
                placeholder="Einladungscode"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                style={{ flex: 1 }}
              />
              <button className="btn" onClick={freundHinzufuegen} disabled={laedt}>
                {laedt ? "…" : "Hinzufügen"}
              </button>
            </div>
          </div>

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

          <h3 style={{ marginBottom: 8 }}>Deine Freunde</h3>
          {freunde.length === 0 && (
            <p style={{ color: "var(--text-muted)" }}>Noch keine Freunde verbunden.</p>
          )}
          {freunde.map((f) => (
            <div
              key={f.id}
              className="card"
              style={{ marginBottom: 8, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              onClick={() => navigate(`/freunde/${f.id}`)}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>{f.name}</p>
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  {f.gelesenAnzahl} Kapitel gelesen
                </p>
              </div>
              <span style={{ color: "var(--text-muted)" }}>›</span>
            </div>
          ))}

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

      {meineStoryIndex !== null && (
        <FotoStoryModal
          eintraege={meineStoryEintraege}
          startIndex={meineStoryIndex}
          meinId={konto?.id ?? ""}
          onClose={() => setMeineStoryIndex(null)}
          onDeleted={(fotoId) => setMeineFotos((prev) => prev.filter((g) => g.foto_id !== fotoId))}
        />
      )}
    </div>
  );
}
