import type { CSSProperties } from "react";
import { useEntdecken } from "../lib/EntdeckenContext";
import type { FunktionId } from "../lib/entdecken";
import { useFlipNavigate } from "../lib/pageFlip";

const LINKS: { id: FunktionId; ziel: string; text: string }[] = [
  { id: "landkarte", ziel: "/landkarte", text: "Landkarte" },
  { id: "zeitstrahl", ziel: "/zeitstrahl", text: "Zeitstrahl" },
  { id: "abzeichen", ziel: "/abzeichen", text: "Abzeichen" },
  { id: "rueckblick", ziel: "/rueckblick", text: "Jahresrückblick" },
];

/** Knoepfe zu Fortschritts-Ansichten - nur die schon entdeckten. */
export default function EntdeckteLinks({ style }: { style?: CSSProperties }) {
  const { hat } = useEntdecken();
  const navigate = useFlipNavigate();
  const sichtbar = LINKS.filter((l) => hat(l.id));
  if (sichtbar.length === 0) return null;
  return (
    <div className="chip-row" style={style}>
      {sichtbar.map((l) => (
        <button key={l.id} className="chip" onClick={() => navigate(l.ziel)}>
          {l.text}
        </button>
      ))}
    </div>
  );
}
