import type { ReactElement } from "react";

type GlyphName = "speaker" | "share" | "camera" | "bell" | "wave" | "search" | "people" | "close" | "chevron-left" | "chevron-right";

const PFADE: Record<GlyphName, ReactElement> = {
  speaker: (
    <>
      <path d="M4 9v6h4l5 4V5L8 9H4z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 6a8.5 8.5 0 0 1 0 12" />
    </>
  ),
  share: (
    <>
      <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
      <path d="M12 3v12" />
      <path d="M7.5 7.5 12 3l4.5 4.5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.4" />
    </>
  ),
  bell: (
    <>
      <path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>
  ),
  wave: (
    <>
      <path d="M8 13V7a2 2 0 1 1 4 0v5" />
      <path d="M12 12V5a2 2 0 1 1 4 0v7" />
      <path d="M16 12V7a2 2 0 1 1 4 0v7c0 4-2.5 7-6 7h-1c-2.5 0-4-1-5.5-3L4.5 14a1.6 1.6 0 0 1 2.3-2.2L8 13" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m20 20-4.3-4.3" />
    </>
  ),
  people: (
    <>
      <circle cx="8.5" cy="8" r="3" />
      <path d="M2.5 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="17" cy="8.5" r="2.4" />
      <path d="M15.3 14.2c2.6.4 4.7 2.6 4.7 5.3" />
    </>
  ),
  close: (
    <>
      <path d="M5 5l14 14" />
      <path d="M19 5 5 19" />
    </>
  ),
  "chevron-left": <path d="M15 5 8 12l7 7" />,
  "chevron-right": <path d="M9 5l7 7-7 7" />,
};

/** Schlichte Linien-Icons, inline mit Text nutzbar (statt Emoji). */
export default function Glyph({ name, size = 18 }: { name: GlyphName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0, verticalAlign: "-3px" }}
    >
      {PFADE[name]}
    </svg>
  );
}
