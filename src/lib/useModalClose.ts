import { useState } from "react";

const DAUER_MS = 220;

/** Spielt die Schliessen-Animation (.modal-overlay--schliesst/
 * .modal-sheet--schliesst, siehe global.css) ab, bevor das Modal tatsaechlich
 * unmountet wird - sonst verschwinden Modals abrupt statt sanft wie sie
 * eingeblendet werden. */
export function useModalClose(onClose: () => void) {
  const [schliesst, setSchliesst] = useState(false);

  function requestClose() {
    if (schliesst) return;
    setSchliesst(true);
    const reduziert = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setTimeout(onClose, reduziert ? 0 : DAUER_MS);
  }

  return { schliesst, requestClose };
}
