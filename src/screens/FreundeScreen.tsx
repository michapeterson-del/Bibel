import { useEffect, useState } from "react";
import { useFlipNavigate } from "../lib/pageFlip";
import {
  benachrichtigungenAktivieren,
  freundeListe,
  getMeinFreundeKonto,
  kontoErstellen,
  mitFreundVerbinden,
} from "../lib/db/freundeApi";
import type { FreundesListeEintrag, MeinFreundeKonto } from "../types";

export default function FreundeScreen() {
  const navigate = useFlipNavigate();
  const [konto, setKonto] = useState<MeinFreundeKonto | null | undefined>(undefined);
  const [freunde, setFreunde] = useState<FreundesListeEintrag[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [fehler, setFehler] = useState("");
  const [laedt, setLaedt] = useState(false);
  const [codeKopiert, setCodeKopiert] = useState(false);
  const [pushStatus, setPushStatus] = useState<"unbekannt" | "aus" | "an">("unbekannt");
  const [pushFehler, setPushFehler] = useState("");
  const [pushLaedt, setPushLaedt] = useState(false);

  async function ladeAlles() {
    const k = await getMeinFreundeKonto();
    setKonto(k ?? null);
    if (k) setFreunde(await freundeListe());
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
            Leg dir ein Konto mit Namen an. Du bekommst einen Einladungscode, den du an Freunde
            schickst – damit seht ihr gegenseitig, welche Kapitel ihr gelesen habt, und könnt
            Notizen dazu teilen.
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
            <div className="card" style={{ marginBottom: 14, background: "var(--apricot-bg)", borderColor: "transparent" }}>
              <p style={{ marginTop: 0, fontWeight: 700, color: "var(--apricot-fg)" }}>🔔 Nichts verpassen</p>
              <p style={{ color: "var(--apricot-fg)", fontSize: "0.88rem" }}>
                Aktiviere Benachrichtigungen, damit du sofort mitbekommst, wenn ein Freund ein Foto
                teilt.
              </p>
              <button className="chip" onClick={pushAktivieren} disabled={pushLaedt}>
                {pushLaedt ? "…" : "Jetzt aktivieren"}
              </button>
              {pushFehler && <p style={{ color: "var(--lila-fg)", marginTop: 8 }}>{pushFehler}</p>}
            </div>
          )}

          <div className="card" style={{ marginBottom: 14, background: "var(--creme-bg)", borderColor: "transparent" }}>
            <p style={{ margin: 0, color: "var(--creme-fg)" }}>Dein Einladungscode</p>
            <p style={{ margin: "4px 0 10px", fontSize: "1.6rem", fontWeight: 700, letterSpacing: "0.08em", color: "var(--creme-fg)" }}>
              {konto.einladungscode}
            </p>
            <button className="chip" onClick={codeTeilen}>
              {codeKopiert ? "✓ Kopiert" : "↗ Code teilen"}
            </button>
          </div>

          <div className="card" style={{ marginBottom: 14 }}>
            <p style={{ marginTop: 0, fontWeight: 700 }}>Freund hinzufügen</p>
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
            {fehler && <p style={{ color: "var(--lila-fg)", marginTop: 8 }}>{fehler}</p>}
          </div>

          <h3>Deine Freunde</h3>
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
    </div>
  );
}
