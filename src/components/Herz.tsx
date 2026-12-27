import { useId } from "react";

const FORM =
  "M12 20.5C5.5 15.6 2.8 12.4 2.8 8.7 2.8 5.9 5 3.8 7.6 3.8c1.8 0 3.4 1 4.4 2.6 1-1.6 2.6-2.6 4.4-2.6 2.6 0 4.8 2.1 4.8 4.9 0 3.7-2.7 6.9-9.2 11.8Z";

/** Herz, das sich beim Antippen von unten mit einer Welle fuellt (statt des
 * festen ❤️-Emojis, das keinen leeren Zustand kennt). Stil: mikro.css */
export default function Herz({ an }: { an: boolean }) {
  const id = `herz-${useId().replace(/\W/g, "")}`;
  return (
    <svg className={`mk-herz${an ? " an" : ""}`} viewBox="0 0 24 24" role="img" aria-label="Herz">
      <clipPath id={id}>
        <path d={FORM} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <path className="welle" d="M0 4q6-4 12 0t12 0 12 0 12 0V34H0Z" />
      </g>
      <path className="rand" d={FORM} />
    </svg>
  );
}
