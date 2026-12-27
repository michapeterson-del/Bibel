import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./styles/global.css";
import "./styles/mikro.css";
import "./lib/mikro.js";
import App from "./App.tsx";
import { SettingsProvider } from "./lib/SettingsContext.tsx";
import { VerseDetailProvider } from "./lib/VerseDetailContext.tsx";
import { ConfirmProvider } from "./lib/ConfirmContext.tsx";
import { EntdeckenProvider } from "./lib/EntdeckenContext.tsx";
import UpdatePrompt from "./components/UpdatePrompt.tsx";

// iOS (Standalone-PWA) schrumpft beim Einblenden der Bildschirmtastatur nur
// den sichtbaren Viewport, nicht den Layout-Viewport, auf den "position:
// fixed" (z.B. Bottom-Sheet-Modals) sich bezieht - darum rutschen Modals mit
// Texteingabe hinter die Tastatur und wirken "unsichtbar/verbuggt". --app-vh
// haelt die tatsaechlich sichtbare Hoehe nach, .modal-overlay nutzt sie statt
// der vollen (ungeschrumpften) Seitenhoehe. Zusaetzlich schiebt iOS den
// sichtbaren Ausschnitt beim Fokussieren nach oben (offsetTop) - ohne
// --app-vv-top saesse das Overlay dann teils ueber dem Bildschirmrand und
// unten schaute die Seite zwischen Fenster und Tastatur durch.
function aktualisiereSichtbareHoehe() {
  const vv = window.visualViewport;
  document.documentElement.style.setProperty("--app-vh", `${vv?.height ?? window.innerHeight}px`);
  document.documentElement.style.setProperty("--app-vv-top", `${vv?.offsetTop ?? 0}px`);
}
aktualisiereSichtbareHoehe();
window.visualViewport?.addEventListener("resize", aktualisiereSichtbareHoehe);
window.visualViewport?.addEventListener("scroll", aktualisiereSichtbareHoehe);
window.addEventListener("resize", aktualisiereSichtbareHoehe);

// Kleine Animationen (Halten zum Loeschen, gleitende Chips, Fortschritt im Knopf ...)
window.Mikro?.start({
  toggle: "input[type=checkbox]",
  hold: "[data-halten]",
  tabs: [[".chip-row", ".chip.active"]],
  busy: "[data-fortschritt]",
  magnet: ".btn:not(.secondary)",
  tilt: ".tile",
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <SettingsProvider>
        <ConfirmProvider>
          <EntdeckenProvider>
            <VerseDetailProvider>
              <App />
              <UpdatePrompt />
            </VerseDetailProvider>
          </EntdeckenProvider>
        </ConfirmProvider>
      </SettingsProvider>
    </HashRouter>
  </StrictMode>
);
