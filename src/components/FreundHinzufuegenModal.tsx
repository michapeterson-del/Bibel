import { useEffect, useState } from "react";
import { useModalClose } from "../lib/useModalClose";
import { anfrageSenden, freundeSuchen, mitFreundVerbinden } from "../lib/db/freundeApi";
import Glyph from "./Glyphs";
import type { FreundesSucheEintrag, MeinFreundeKonto } from "../types";

interface Props {
  konto: MeinFreundeKonto;
  onClose: () => void;
  onVerbunden: () => void;
}

/** Eigenes Modal fuer alle Wege, einen Freund hinzuzufuegen (Namenssuche,
 * eigenen Einladungscode teilen, fremden Code eingeben) - vorher drei
 * Karten, die dauerhaft den Freunde-Bildschirm dominiert haben, obwohl man
 * sie nur selten braucht. Jetzt hinter dem "+"-Button in der Kopfzeile,
 * damit der Hauptbildschirm sich auf die eigenen Fotos und bestehenden
 * Freunde konzentrieren kann. */
export default function FreundHinzufuegenModal({ konto, onClose, onVerbunden }: Props) {
  const { schliesst, requestClose } = useModalClose(onClose);
  const [sucheText, setSucheText] = useState("");
  const [sucheErgebnisse, setSucheErgebnisse] = useState<FreundesSucheEintrag[]>([]);
  const [sucheLaedt, setSucheLaedt] = useState(false);
  const [angefragt, setAngefragt] = useState<Set<string>>(new Set());
  const [code, setCode] = useState("");
  const [codeLaedt, setCodeLaedt] = useState(false);
  const [codeKopiert, setCodeKopiert] = useState(false);
  const [fehler, setFehler] = useState("");

  useEffect(() => {
    if (sucheText.trim().length < 2) {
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
  }, [sucheText]);

  async function anfrageSchicken(zielId: string) {
    try {
      await anfrageSenden(zielId);
      setAngefragt((prev) => new Set(prev).add(zielId));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Anfrage konnte nicht gesendet werden.");
    }
  }

  async function freundHinzufuegen() {
    setFehler("");
    if (!code.trim()) {
      setFehler("Bitte einen Einladungscode eingeben.");
      return;
    }
    setCodeLaedt(true);
    try {
      await mitFreundVerbinden(code.trim());
      setCode("");
      onVerbunden();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Konnte nicht verbinden.");
    } finally {
      setCodeLaedt(false);
    }
  }

  async function codeTeilen() {
    const text = `Lies mit mir in der Bibel-App! Mein Einladungscode: ${konto.einladungscode}`;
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

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <h3 style={{ margin: 0 }}>Freund hinzufügen</h3>
          <button className="icon-btn" onClick={requestClose} aria-label="Schliessen">
            <Glyph name="close" size={18} />
          </button>
        </div>

        <p style={{ marginTop: 0, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
          <Glyph name="search" /> Freunde finden
        </p>
        <input
          type="text"
          placeholder="Name eingeben…"
          value={sucheText}
          onChange={(e) => setSucheText(e.target.value)}
          style={{ marginBottom: sucheErgebnisse.length > 0 || sucheLaedt ? 10 : 16 }}
        />
        {sucheLaedt && <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Suche…</p>}
        {!sucheLaedt && sucheText.trim().length >= 2 && sucheErgebnisse.length === 0 && (
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Niemand gefunden.</p>
        )}
        {sucheErgebnisse.map((s) => (
          <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <p style={{ margin: 0 }}>{s.name}</p>
            <button className="chip" onClick={() => anfrageSchicken(s.id)} disabled={angefragt.has(s.id)}>
              {angefragt.has(s.id) ? "✓ Angefragt" : "+ Anfragen"}
            </button>
          </div>
        ))}

        <div style={{ height: 1, background: "var(--border)", margin: "14px 0" }} />

        <p style={{ marginTop: 0, marginBottom: 6, fontWeight: 700 }}>Dein Einladungscode</p>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "var(--petrol)",
            borderRadius: "var(--radius-md)",
            padding: "10px 14px",
            marginBottom: 16,
          }}
        >
          <span style={{ fontSize: "1.3rem", fontWeight: 700, letterSpacing: "0.08em", color: "var(--gold-hell)" }}>
            {konto.einladungscode}
          </span>
          <button className="chip" onClick={codeTeilen}>
            {codeKopiert ? "✓ Kopiert" : (
              <>
                <Glyph name="share" /> Teilen
              </>
            )}
          </button>
        </div>

        <p style={{ marginTop: 0, marginBottom: 6, fontWeight: 700 }}>Oder Einladungscode eingeben</p>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            type="text"
            placeholder="Einladungscode"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            style={{ flex: 1 }}
          />
          <button data-fortschritt="" className="btn" onClick={freundHinzufuegen} disabled={codeLaedt}>
            {codeLaedt ? "…" : "Hinzufügen"}
          </button>
        </div>
        {fehler && <p style={{ color: "var(--fehler-fg)", marginTop: 8 }}>{fehler}</p>}
      </div>
    </div>
  );
}
