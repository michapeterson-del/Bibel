import Header from "../components/Header";

const QUELLEN = [
  { inhalt: "Luther 1912", quelle: "wldeh/bible-api (Quelle: gemeinfreier Bibeltext)", lizenz: "Public Domain" },
  { inhalt: "Schlachter 1951", quelle: "scrollmapper/bible_databases (GerSch)", lizenz: "Nicht-kommerzielle freie Weitergabe (Copyright Genfer Bibelgesellschaft)" },
  { inhalt: "Menge 1939 (Hermann Menge)", quelle: "scrollmapper/bible_databases (GerMenge)", lizenz: "Public Domain" },
  { inhalt: "Bibelbuch-Struktur / OSIS-Zuordnung", quelle: "eigene Aufbereitung", lizenz: "–" },
  { inhalt: "Themen & Vers-des-Tages-Auswahl", quelle: "eigene Kuratierung (reine Referenzen)", lizenz: "–" },
  { inhalt: "Querverweise (Passende Stellen)", quelle: "OpenBible.info Cross References", lizenz: "CC BY" },
  { inhalt: "Karten", quelle: "© OpenStreetMap-Mitwirkende (über Leaflet)", lizenz: "ODbL" },
];

export default function AboutScreen() {
  return (
    <div>
      <Header title="Über Bibel" onBack />

      <div className="card" style={{ marginBottom: 16 }}>
        <p style={{ margin: 0 }}>Bibel Web – Version 0.1 (erste Ausbaustufe)</p>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <p style={{ margin: "0 0 8px", fontWeight: 600 }}>Glaubensgrundlage der KI-Antworten</p>
        <p style={{ margin: 0, fontSize: "0.9rem" }}>
          Der KI-Chat antwortet auf Basis eines evangelikalen Grundverständnisses und folgt zusätzlich dem
          Bekenntnis und der "Biblischen Grundlage des Gemeindelebens" der Bruderschaft der
          EvangeliumsChristen-Baptisten EBEN-EZER - u. a. zu Heiliger Schrift (Irrtumslosigkeit im
          Urtext), Bekehrung/Wiedergeburt, Gemeindeverständnis, -leitung und -zucht, Taufe (Gläubigentaufe
          durch Untertauchen), Abendmahl (Gedächtnismahl für getaufte Gemeindeglieder), Geistesgaben
          (Pfingsten als einmaliges Ereignis), Heiligung (fortschreitender Prozess), Absonderung von der
          Welt und Lebensführung (u. a. Kleidung/Äußeres, Medien und Musik) sowie Ehe und Familie
          (Unauflöslichkeit der Ehe, Rollenverständnis von Mann und Frau). Bei diesen Themen
          vertritt die KI diese Position klar statt beide Seiten neutral nebeneinanderzustellen. Bei
          anderen strittigen Themen (z. B. Erwählung, genauer Zeitpunkt der Entrückung, Frauen im
          Leitungsdienst) nennt sie weiterhin die Hauptpositionen verschiedener Christen.
        </p>
      </div>

      <h3>Quellen &amp; Lizenzen</h3>
      {QUELLEN.map((q) => (
        <div key={q.inhalt} className="card" style={{ marginBottom: 8 }}>
          <p style={{ margin: 0, fontWeight: 600 }}>{q.inhalt}</p>
          <p style={{ margin: "2px 0 0", fontSize: "0.85rem", color: "var(--text-muted)" }}>{q.quelle}</p>
          <p style={{ margin: "2px 0 0", fontSize: "0.85rem" }}>{q.lizenz}</p>
        </div>
      ))}

      <div className="card" style={{ marginTop: 16 }}>
        <p style={{ margin: "0 0 8px", fontWeight: 600 }}>Noch nicht enthalten</p>
        <p style={{ margin: 0, fontSize: "0.9rem" }}>
          Strong-Lexikon / Wort-für-Wort-Studium, Kommentare (Matthew Henry, Calvin, Bob Utley) und
          Leseplan-Import folgen in späteren Ausbaustufen. Das Bibelquiz enthält aktuell 339 (statt der
          finalen 478) gegen die Bibel-Datenbank geprüfte Fragen – eine Solo-Runde geht durch alle Fragen
          der gewählten Stufe, dein bester Lauf wird als Rekord gespeichert. Bibel Tabu hat 155 Karten,
          Heads Up! sechs Kategorien mit über 800 Begriffen (davon 205 allein in der Kategorie Bibel) und
          Der Spion unter uns acht eigene Wortlisten mit je 40 Begriffen sowie alle 66 Bibelbücher als
          Wortquelle – alle Spielmechaniken (Solo/Spielleiter, Teams, Abstimmung mit Stichwahl,
          Sonderregel) sind vollständig umgesetzt.
        </p>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <p style={{ margin: "0 0 8px", fontWeight: 600 }}>Datenschutz</p>
        <p style={{ margin: 0, fontSize: "0.9rem" }}>
          Alle Daten (Bibeltext, Lesezeichen, Notizen, Chats, Einstellungen) bleiben lokal auf diesem
          Gerät. Nur wenn du einen KI-Anbieter einrichtest, werden deine Fragen direkt an dessen API
          gesendet – niemals an einen Bibel-eigenen Server, denn es gibt keinen.
        </p>
      </div>
    </div>
  );
}
