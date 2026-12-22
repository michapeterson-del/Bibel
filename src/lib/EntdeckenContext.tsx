import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { alsGesehenMarkieren, entdeckungenAktualisieren, type Funktion, type FunktionId } from "./entdecken";

interface EntdeckenWert {
  /** Ist die Funktion schon freigeschaltet? (bis zum Laden: nein) */
  hat: (id: FunktionId) => boolean;
  neu: Funktion | null;
  gesehen: (id: FunktionId) => void;
  /** Nach dem Lesen neu pruefen, ob heute etwas freigeschaltet wird */
  pruefen: () => void;
}

const EntdeckenContext = createContext<EntdeckenWert | null>(null);

export function EntdeckenProvider({ children }: { children: ReactNode }) {
  const [entdeckt, setEntdeckt] = useState<Set<FunktionId>>(new Set());
  const [neu, setNeu] = useState<Funktion | null>(null);

  const pruefen = useCallback(() => {
    entdeckungenAktualisieren().then((s) => {
      setEntdeckt(s.entdeckt);
      setNeu(s.neu);
    });
  }, []);

  useEffect(pruefen, [pruefen]);

  const gesehen = useCallback((id: FunktionId) => {
    setNeu(null);
    alsGesehenMarkieren(id);
  }, []);

  return (
    <EntdeckenContext.Provider value={{ hat: (id) => entdeckt.has(id), neu, gesehen, pruefen }}>
      {children}
    </EntdeckenContext.Provider>
  );
}

export function useEntdecken(): EntdeckenWert {
  const wert = useContext(EntdeckenContext);
  if (!wert) throw new Error("useEntdecken ausserhalb von EntdeckenProvider");
  return wert;
}
