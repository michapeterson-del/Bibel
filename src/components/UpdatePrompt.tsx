import { useRegisterSW } from "virtual:pwa-register/react";

export default function UpdatePrompt() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="update-toast" role="status">
      <span>Neue Version verfügbar</span>
      <button type="button" className="update-toast-btn" onClick={() => updateServiceWorker(true)}>
        Aktualisieren
      </button>
    </div>
  );
}
