import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, CircleMarker } from "leaflet";
import type { Ort } from "../lib/orte";
import { useModalClose } from "../lib/useModalClose";
import Glyph from "./Glyphs";

export default function OrteKarteModal({
  titel,
  orte,
  onClose,
}: {
  titel: string;
  orte: Ort[];
  onClose: () => void;
}) {
  const { schliesst, requestClose } = useModalClose(onClose);
  const kartenRef = useRef<HTMLDivElement>(null);
  const karteRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Map<string, CircleMarker>>(new Map());
  const [fehler, setFehler] = useState("");

  useEffect(() => {
    let abgebrochen = false;
    (async () => {
      try {
        // Erst beim Oeffnen laden - die Kartenbibliothek braucht sonst niemand
        const [{ default: L }] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
        if (abgebrochen || !kartenRef.current) return;
        const karte = L.map(kartenRef.current, { zoomControl: true, attributionControl: true });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 12,
          attribution: "© OpenStreetMap",
        }).addTo(karte);
        for (const ort of orte) {
          const marker = L.circleMarker([ort.lat, ort.lon], {
            radius: ort.gegend ? 11 : 8,
            color: "#5B1A2B",
            weight: 2,
            fillColor: "#C9A227",
            fillOpacity: ort.gegend ? 0.45 : 0.95,
          })
            .addTo(karte)
            .bindPopup(`<strong>${ort.name}</strong><br>${ort.heute}`);
          markerRef.current.set(ort.id, marker);
        }
        const grenzen = L.latLngBounds(orte.map((ort) => [ort.lat, ort.lon] as [number, number]));
        karte.fitBounds(grenzen, { padding: [30, 30], maxZoom: 9 });
        karteRef.current = karte;
      } catch {
        setFehler("Die Karte konnte nicht geladen werden – bist du offline?");
      }
    })();
    return () => {
      abgebrochen = true;
      karteRef.current?.remove();
      karteRef.current = null;
      markerRef.current.clear();
    };
  }, [orte]);

  function zeigeOrt(ort: Ort) {
    const karte = karteRef.current;
    if (!karte) return;
    karte.flyTo([ort.lat, ort.lon], Math.max(karte.getZoom(), ort.gegend ? 7 : 9), { duration: 0.6 });
    markerRef.current.get(ort.id)?.openPopup();
  }

  return (
    <div className={`modal-overlay${schliesst ? " modal-overlay--schliesst" : ""}`} onClick={requestClose}>
      <div className={`modal-sheet card${schliesst ? " modal-sheet--schliesst" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)" }}>Orte in diesem Kapitel</p>
            <h3 style={{ margin: "2px 0 0" }}>{titel}</h3>
          </div>
          <button className="icon-btn" onClick={requestClose} aria-label="Schließen">
            <Glyph name="close" size={18} />
          </button>
        </div>
        <div ref={kartenRef} className="orte-karte" />
        {fehler && <p style={{ color: "var(--fehler-fg)" }}>{fehler}</p>}
        <div style={{ marginTop: 10 }}>
          {orte.map((ort) => (
            <button key={ort.id} className="orte-zeile" onClick={() => zeigeOrt(ort)}>
              <span style={{ fontWeight: 700 }}>{ort.name}</span>
              <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>heute: {ort.heute}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
