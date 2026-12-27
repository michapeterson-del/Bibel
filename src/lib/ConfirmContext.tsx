import { createContext, useContext, useRef, useState, type ReactNode } from "react";

export interface ConfirmOptions {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Faerbt den Bestaetigen-Button in der Fehler-/Gefahren-Farbe statt Gold. */
  destructive?: boolean;
}

interface ConfirmAnfrage extends ConfirmOptions {
  message: string;
}

interface Ctx {
  anfrage: ConfirmAnfrage | null;
  bestaetigen: () => void;
  abbrechen: () => void;
  confirm: (message: string, options?: ConfirmOptions) => Promise<boolean>;
}

const ConfirmCtx = createContext<Ctx | null>(null);

/** Ersetzt das native, ungestylte confirm() fuer destruktive Aktionen
 * (Loeschen/Verlassen) durch ein Modal im App-Look - gleiches Prinzip wie
 * VerseDetailProvider: ein Provider haelt den Zustand, eine Komponente
 * (ConfirmModal) rendert ihn irgendwo einmal zentral in Layout.tsx. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [anfrage, setAnfrage] = useState<ConfirmAnfrage | null>(null);
  const resolveRef = useRef<((ergebnis: boolean) => void) | null>(null);

  function confirm(message: string, options?: ConfirmOptions): Promise<boolean> {
    // Der Knopf wurde bewusst gedrueckt gehalten (data-halten): keine Rueckfrage mehr
    if (options?.destructive && window.Mikro?.gehalten) return Promise.resolve(true);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setAnfrage({ message, ...options });
    });
  }

  function abschliessen(ergebnis: boolean) {
    resolveRef.current?.(ergebnis);
    resolveRef.current = null;
    setAnfrage(null);
  }

  return (
    <ConfirmCtx.Provider
      value={{
        anfrage,
        bestaetigen: () => abschliessen(true),
        abbrechen: () => abschliessen(false),
        confirm,
      }}
    >
      {children}
    </ConfirmCtx.Provider>
  );
}

export function useConfirmContext() {
  const ctx = useContext(ConfirmCtx);
  if (!ctx) throw new Error("useConfirmContext muss innerhalb von ConfirmProvider verwendet werden.");
  return ctx;
}

/** Zum Aufrufen in Event-Handlern: `if (!(await confirm("..."))) return;` statt
 * des nativen, nicht gestalteten confirm(). */
export function useConfirm() {
  return useConfirmContext().confirm;
}
