/** Platzhalter, solange Inhalte laden. Verschwindet er, blendet mikro.js den
 * echten Inhalt weich ein. */
export default function Skelett({ zeilen = 3 }: { zeilen?: number }) {
  return (
    <div className="mk-skel" role="status" aria-label="Lädt…">
      <i className="kurz" />
      {Array.from({ length: zeilen }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}
