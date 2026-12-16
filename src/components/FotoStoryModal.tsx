import { useRef, useState } from "react";
import { useModalClose } from "../lib/useModalClose";
import Glyph from "./Glyphs";

export interface FotoStoryEintrag {
  fotoId: string;
  imageUrl: string;
  titel: string;
  untertitel?: string;
  datum: string;
}

interface Props {
  eintraege: FotoStoryEintrag[];
  startIndex: number;
  onClose: () => void;
}

/** Vollbild-"Story"-Ansicht fuer geteilte Streak-Fotos, angelehnt an
 * Instagram/BeReal: ein Foto nach dem anderen, per Tap/Wisch wechselbar,
 * mit Fortschrittsbalken oben. Bewusst ohne Kommentare/Reaktionen - es geht
 * nur darum, eigene und geteilte Fotos ueberhaupt nochmal ansehen zu
 * koennen, nicht um einen vollen Social-Feed. */
export default function FotoStoryModal({ eintraege, startIndex, onClose }: Props) {
  const { schliesst, requestClose } = useModalClose(onClose);
  const [index, setIndex] = useState(startIndex);
  const touchStartX = useRef<number | null>(null);
  const aktuell = eintraege[index];

  function naechstes() {
    setIndex((i) => Math.min(i + 1, eintraege.length - 1));
  }
  function vorheriges() {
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

  if (!aktuell) return null;

  return (
    <div className={`foto-story-overlay${schliesst ? " foto-story-overlay--schliesst" : ""}`}>
      <div className="foto-story-progress">
        {eintraege.map((e, i) => (
          <div key={e.fotoId} className={`foto-story-progress-bar${i <= index ? " foto-story-progress-bar--done" : ""}`} />
        ))}
      </div>

      <button className="foto-story-close" onClick={requestClose} aria-label="Schliessen">
        <Glyph name="close" size={20} />
      </button>

      <div className="foto-story-image-wrap" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <img key={aktuell.fotoId} src={aktuell.imageUrl} alt={aktuell.titel} className="foto-story-image" />
        {index > 0 && (
          <button className="foto-story-tap-zone foto-story-tap-zone--left" onClick={vorheriges} aria-label="Vorheriges Foto">
            <Glyph name="chevron-left" size={22} />
          </button>
        )}
        {index < eintraege.length - 1 && (
          <button className="foto-story-tap-zone foto-story-tap-zone--right" onClick={naechstes} aria-label="Nächstes Foto">
            <Glyph name="chevron-right" size={22} />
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
    </div>
  );
}
