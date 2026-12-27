export {};

declare global {
  interface Window {
    /** Kleine Animationen, siehe mikro.js */
    Mikro?: {
      /** true, solange ein gehaltener Loeschen-Knopf seinen Klick ausloest */
      readonly gehalten: boolean;
      start(konfig: {
        toggle?: string;
        knopf?: string;
        hold?: string;
        magnet?: string;
        tabs?: [kasten: string, aktiv: string][];
        busy?: string;
        menu?: string;
        tilt?: string;
      }): void;
    };
  }
}
