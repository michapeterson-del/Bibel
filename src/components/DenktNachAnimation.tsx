/** Lade-Animation waehrend die KI antwortet: ein kleines Buch, das
 * kontinuierlich durch seine Seiten blaettert - passend zum Bibel-Thema
 * statt eines generischen Spinners. Rein CSS/GPU-animiert (nur transform/
 * opacity), siehe global.css ".ai-denkt-*". */
export default function DenktNachAnimation({ text = "Amibel denkt nach" }: { text?: string }) {
  return (
    <div className="ai-denkt" role="status" aria-label={text}>
      <div className="ai-denkt-buch">
        <div className="ai-denkt-deckel ai-denkt-deckel-hinten" />
        <div className="ai-denkt-seite ai-denkt-seite-3" />
        <div className="ai-denkt-seite ai-denkt-seite-2" />
        <div className="ai-denkt-seite ai-denkt-seite-1" />
        <div className="ai-denkt-ruecken" />
        <div className="ai-denkt-deckel ai-denkt-deckel-vorne" />
      </div>
      <div className="ai-denkt-schatten" />
      <span className="ai-denkt-text">
        {text}
        <span className="ai-denkt-punkte">
          <span>.</span><span>.</span><span>.</span>
        </span>
      </span>
    </div>
  );
}
