import type { ReactElement } from "react";

type GlyphName =
  | "speaker"
  | "share"
  | "camera"
  | "bell"
  | "wave"
  | "search"
  | "people"
  | "close"
  | "chevron-left"
  | "chevron-right"
  | "note"
  | "highlight"
  | "book"
  | "warning"
  | "star"
  | "clipboard"
  | "chat"
  | "trash"
  | "refresh"
  | "palette"
  | "key"
  | "brain"
  | "edit"
  | "send"
  | "person-add"
  | "sliders"
  | "play"
  | "pause"
  | "stop"
  | "flame"
  | "pin"
  | "moon";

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
  note: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </>
  ),
  highlight: (
    <>
      <path d="M15.5 3.5 20.5 8.5 10 19H5v-5Z" />
      <path d="M4 22l2-4" />
    </>
  ),
  book: (
    <>
      <path d="M12 6c-1.8-1.3-4.2-2-7-2v13c2.8 0 5.2.7 7 2" />
      <path d="M12 6c1.8-1.3 4.2-2 7-2v13c-2.8 0-5.2.7-7 2" />
      <path d="M12 6v13" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3 2 20h20L12 3Z" />
      <path d="M12 10v4" />
      <path d="M12 17h.01" />
    </>
  ),
  star: <path d="m12 3 2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.6-4.1 6.1-.6Z" />,
  clipboard: (
    <>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
      <path d="M9 11h6M9 15h6" />
    </>
  ),
  chat: <path d="M4 5h16v11H8l-4 4V5Z" />,
  trash: (
    <>
      <path d="M4 7h16" />
      <path d="M10 11v6M14 11v6" />
      <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
      <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11A8 8 0 0 0 6.3 6.3L4 8.6" />
      <path d="M4 4v4.6h4.6" />
      <path d="M4 13a8 8 0 0 0 13.7 4.7L20 15.4" />
      <path d="M20 20v-4.6h-4.6" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2a4 4 0 0 0 4-4c0-4.4-4-7.4-9-7.4Z" />
      <circle cx="7.5" cy="10.5" r="1.1" />
      <circle cx="11" cy="7.5" r="1.1" />
      <circle cx="15" cy="8.5" r="1.1" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l9-9" />
      <path d="M17 6l3 3" />
      <path d="M14 9l2.5 2.5" />
    </>
  ),
  brain: (
    <>
      <path d="M9 4a3 3 0 0 0-3 3v1a3 3 0 0 0-2 2.8V12a3 3 0 0 0 2 2.8V15a3 3 0 0 0 3 3" />
      <path d="M15 4a3 3 0 0 1 3 3v1a3 3 0 0 1 2 2.8V12a3 3 0 0 1-2 2.8V15a3 3 0 0 1-3 3" />
      <path d="M9 4a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3" />
      <path d="M15 4a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3" />
    </>
  ),
  edit: (
    <>
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </>
  ),
  send: (
    <>
      <path d="M4 12 20 4 13 20l-2-7-7-1Z" />
    </>
  ),
  "person-add": (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.6 2.7-6.5 6-6.5s6 2.9 6 6.5" />
      <path d="M18 9v6M15 12h6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h10M18 7h2" />
      <circle cx="16" cy="7" r="2.2" />
      <path d="M4 12h2M10 12h10" />
      <circle cx="8" cy="12" r="2.2" />
      <path d="M4 17h10M18 17h2" />
      <circle cx="16" cy="17" r="2.2" />
    </>
  ),
  play: <path d="M7 4.5v15l12-7.5Z" />,
  pause: (
    <>
      <rect x="6" y="4.5" width="4.5" height="15" rx="1" />
      <rect x="13.5" y="4.5" width="4.5" height="15" rx="1" />
    </>
  ),
  stop: <rect x="5.5" y="5.5" width="13" height="13" rx="2" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  pin: (
    <>
      <path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" />
      <circle cx="12" cy="10.5" r="2.3" />
    </>
  ),
  flame: (
    <path d="M12 2.5c1 3 .5 4.5-1 6-2 2-3 3.5-3 5.8a4.5 4.5 0 0 0 9 0c0-1.2-.4-2-1-2.8.1 1.8-.6 2.8-1.5 3.3.6-2.3-.2-3.8-1.5-5-1 2-2 2.6-2.3 3.8-.6-.9-.8-1.9-.5-3 .6-2.2 2.3-3.4 1.8-8.1Z" />
  ),
};

/** Schlichte Linien-Icons, inline mit Text nutzbar (statt Emoji). */
export default function Glyph({ name, size = 18, className }: { name: GlyphName; size?: number; className?: string }) {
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
      className={className}
      style={{ flexShrink: 0, verticalAlign: "-3px" }}
    >
      {PFADE[name]}
    </svg>
  );
}
