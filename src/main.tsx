import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./styles/global.css";
import App from "./App.tsx";
import { SettingsProvider } from "./lib/SettingsContext.tsx";
import { VerseDetailProvider } from "./lib/VerseDetailContext.tsx";
import { ConfirmProvider } from "./lib/ConfirmContext.tsx";
import UpdatePrompt from "./components/UpdatePrompt.tsx";

// iOS (Standalone-PWA) schrumpft beim Einblenden der Bildschirmtastatur nur
// den sichtbaren Viewport, nicht den Layout-Viewport, auf den "position:
// fixed" (z.B. Bottom-Sheet-Modals) sich bezieht - darum rutschen Modals mit
// Texteingabe hinter die Tastatur und wirken "unsichtbar/verbuggt". --app-vh
// haelt die tatsaechlich sichtbare Hoehe nach, .modal-overlay nutzt sie statt
// der vollen (ungeschrumpften) Seitenhoehe.
function aktualisiereSichtbareHoehe() {
  const hoehe = window.visualViewport?.height ?? window.innerHeight;
  document.documentElement.style.setProperty("--app-vh", `${hoehe}px`);
}
aktualisiereSichtbareHoehe();
window.visualViewport?.addEventListener("resize", aktualisiereSichtbareHoehe);
window.addEventListener("resize", aktualisiereSichtbareHoehe);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <SettingsProvider>
        <ConfirmProvider>
          <VerseDetailProvider>
            <App />
            <UpdatePrompt />
          </VerseDetailProvider>
        </ConfirmProvider>
      </SettingsProvider>
    </HashRouter>
  </StrictMode>
);
