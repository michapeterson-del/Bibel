import { useEffect, useRef, useState } from "react";
import { useModalClose } from "../lib/useModalClose";
import { useConfirm } from "../lib/ConfirmContext";
import {
  fotoAngesehenMelden,
  fotoAnsichtenListe,
  fotoEmpfaengerListe,
  fotoLoeschen,
  fotoReaktionSetzen,
  fotoReaktionenListe,
} from "../lib/db/freundeApi";
import type { FotoAnsicht, FotoEmpfaengerInfo, FotoReaktion } from "../types";
import Glyph from "./Glyphs";
import Skelett from "./Skelett";
import Herz from "./Herz";

export interface FotoStoryEintrag {
  fotoId: string;
  imageUrl: string;
  titel: string;
  untertitel?: string;
  datum: string;
  ownerId: string;
}

interface Props {
  eintraege: FotoStoryEintrag[];
  startIndex: number;
  meinId: string;
  onClose: () => void;
  onDeleted?: (fotoId: string) => void;
}

const REAKTIONS_EMOJIS = ["👍", "❤️", "😂", "😮", "🙏"];

/** Vollbild-"Story"-Ansicht fuer geteilte Streak-Fotos, angelehnt an
 * Instagram/BeReal: ein Foto nach dem anderen, per Tap/Wisch wechselbar,
 * mit Fortschrittsbalken oben, Reaktionen und (fuer eigene Fotos) wer es
 * gesehen hat und an wen es ging. */
export default function FotoStoryModal({ eintraege, startIndex, meinId, onClose, onDeleted }: Props) {
  const { schliesst, requestClose } = useModalClose(onClose);
  const confirm = useConfirm();
  const [eigeneEintraege, setEigeneEintraege] = useState(eintraege);
  const [index, setIndex] = useState(startIndex);
  const [richtung, setRichtung] = useState<"vor" | "zurueck" | null>(null);
  const [loeschtLaedt, setLoeschtLaedt] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const aktuell = eigeneEintraege[index];
  const istEigenes = aktuell?.ownerId === meinId;

  const [reaktionen, setReaktionen] = useState<FotoReaktion[]>([]);
  const [infoOffen, setInfoOffen] = useState(false);
  const [infoLaedt, setInfoLaedt] = useState(false);
  const [ansichten, setAnsichten] = useState<FotoAnsicht[]>([]);
  const [empfaenger, setEmpfaenger] = useState<FotoEmpfaengerInfo | null>(null);

  useEffect(() => {
    if (!aktuell) return;
    setInfoOffen(false);
    fotoReaktionenListe(aktuell.fotoId).then(setReaktionen);
    if (aktuell.ownerId !== meinId) fotoAngesehenMelden(aktuell.fotoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktuell?.fotoId]);

  function naechstes() {
    setRichtung("vor");
    setIndex((i) => Math.min(i + 1, eigeneEintraege.length - 1));
  }
  function vorheriges() {
    setRichtung("zurueck");
    setIndex((i) => Math.max(i - 1, 0));
  }
  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (delta > 50) vorheriges();
    else if (delta < -50) naechstes();
  }

  async function infoOeffnen() {
    setInfoOffen(true);
    setInfoLaedt(true);
    const [a, e] = await Promise.all([fotoAnsichtenListe(aktuell.fotoId), fotoEmpfaengerListe(aktuell.fotoId)]);
    setAnsichten(a);
    setEmpfaenger(e);
    setInfoLaedt(false);
  }

  async function reagieren(emoji: string) {
    const meineAlte = reaktionen.find((r) => r.id === meinId)?.emoji;
    const neu = meineAlte === emoji ? "" : emoji;
    setReaktionen((prev) => {
      const ohneMeine = prev.filter((r) => r.id !== meinId);
      return neu ? [...ohneMeine, { id: meinId, name: "Du", emoji: neu }] : ohneMeine;
    });
    await fotoReaktionSetzen(aktuell.fotoId, neu);
  }

  async function loeschen() {
    if (!(await confirm("Dieses Foto wirklich löschen? Das kann nicht rückgängig gemacht werden.", { destructive: true, confirmLabel: "Löschen" })))
      return;
    setLoeschtLaedt(true);
    try {
      await fotoLoeschen(aktuell.fotoId);
      onDeleted?.(aktuell.fotoId);
      const rest = eigeneEintraege.filter((e) => e.fotoId !== aktuell.fotoId);
      if (rest.length === 0) {
        requestClose();
        return;
      }
      setEigeneEintraege(rest);
      setIndex((i) => Math.min(i, rest.length - 1));
      setInfoOffen(false);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Konnte nicht gelöscht werden.");
    } finally {
      setLoeschtLaedt(false);
    }
  }

  if (!aktuell) return null;

  return (
    <div className={`foto-story-overlay${schliesst ? " foto-story-overlay--schliesst" : ""}`}>
      <div className="foto-story-progress">
        {eigeneEintraege.map((e, i) => (
          <div key={e.fotoId} className={`foto-story-progress-bar${i <= index ? " foto-story-progress-bar--done" : ""}`} />
        ))}
      </div>

      <button className="foto-story-close" onClick={requestClose} aria-label="Schliessen">
        <Glyph name="close" size={20} />
      </button>

      <div className="foto-story-image-wrap" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <img
          key={aktuell.fotoId}
          src={aktuell.imageUrl}
          alt={aktuell.titel}
          className={`foto-story-image${richtung ? ` foto-story-image--${richtung}` : ""}`}
        />
        {index > 0 && (
          <button className="foto-story-tap-zone foto-story-tap-zone--left" onClick={vorheriges} aria-label="Vorheriges Foto">
            <Glyph name="chevron-left" size={22} />
          </button>
        )}
        {index < eigeneEintraege.length - 1 && (
          <button className="foto-story-tap-zone foto-story-tap-zone--right" onClick={naechstes} aria-label="Nächstes Foto">
            <Glyph name="chevron-right" size={22} />
          </button>
        )}
      </div>

      <div className="foto-story-reaktionen">
        {REAKTIONS_EMOJIS.map((e) => {
          const anzahl = reaktionen.filter((r) => r.emoji === e).length;
          const aktiv = reaktionen.some((r) => r.id === meinId && r.emoji === e);
          return (
            <button
              key={e}
              className={`foto-story-reaktion-btn${aktiv ? " foto-story-reaktion-btn--aktiv" : ""}`}
              onClick={() => reagieren(e)}
            >
              <span>{e === "❤️" ? <Herz an={aktiv} /> : e}</span>
              {anzahl > 0 && <span className="foto-story-reaktion-zahl">{anzahl}</span>}
            </button>
          );
        })}
        {istEigenes && (
          <button className="foto-story-info-btn" onClick={infoOeffnen} aria-label="Details">
            i
          </button>
        )}
      </div>

      <div className="foto-story-caption">
        <p style={{ margin: 0, fontWeight: 700 }}>{aktuell.titel}</p>
        {aktuell.untertitel && <p style={{ margin: "2px 0 0", opacity: 0.8, fontSize: "0.85rem" }}>{aktuell.untertitel}</p>}
        <p style={{ margin: "2px 0 0", opacity: 0.6, fontSize: "0.78rem" }}>
          {new Date(aktuell.datum).toLocaleDateString("de-DE")}
        </p>
      </div>

      {infoOffen && (
        <div className="foto-story-info-sheet" onClick={() => setInfoOffen(false)}>
          <div className="foto-story-info-card" onClick={(e) => e.stopPropagation()}>
            {infoLaedt ? (
              <Skelett zeilen={2} />
            ) : (
              <>
                <p style={{ margin: "0 0 4px", fontWeight: 700 }}>Geteilt mit</p>
                <p style={{ margin: "0 0 14px", color: "var(--text-muted)" }}>
                  {empfaenger?.alle
                    ? "Alle Freunde"
                    : empfaenger && empfaenger.empfaenger.length > 0
                      ? empfaenger.empfaenger.map((e) => e.name).join(", ")
                      : "Niemand (nur du)"}
                </p>
                <p style={{ margin: "0 0 4px", fontWeight: 700 }}>Gesehen von</p>
                <p style={{ margin: "0 0 16px", color: "var(--text-muted)" }}>
                  {ansichten.length > 0 ? ansichten.map((a) => a.name).join(", ") : "Noch niemand"}
                </p>
                <button data-fortschritt="" className="btn secondary" data-halten="" style={{ width: "100%", color: "var(--fehler-fg)" }} onClick={loeschen} disabled={loeschtLaedt}>
                  <Glyph name="trash" size={15} /> {loeschtLaedt ? "Löscht…" : "Foto löschen"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
