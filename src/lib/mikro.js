/* Mikro-Animationen ohne Abhängigkeiten. Aufruf: Mikro.start({ ... }) mit CSS-Selektoren, siehe unten.
   Arbeitet nur mit Ereignissen am Dokument, deshalb überlebt es neu gezeichnetes HTML und React.
   Bewegungen fallen bei „Bewegung reduzieren“ weg, die Funktionen bleiben. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.Mikro) return;

  // Feder ohne Überschwingen (0,5 s) und mit leichtem Überschwingen (Bounce 0,3); berechnet aus der Federgleichung
  const feder = (bounce) => {
    const w = 4 * Math.PI, d = 1 - bounce, p = [];
    for (let i = 0; i <= 30; i++) {
      const t = (i / 30) * 0.75, wd = w * Math.sqrt(1 - d * d);
      p.push(i === 30 ? 1 : +(1 - Math.exp(-d * w * t) * (bounce ? Math.cos(wd * t) + ((d * w) / wd) * Math.sin(wd * t) : 1 + w * t)).toFixed(3));
    }
    return `linear(${p.join(',')})`;
  };
  const WEICH = feder(0), FEDERND = feder(0.3), DAUER = 750;
  const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const maus = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

  function bewege(el, bilder, opt) {
    if (!el || !el.animate) return null;
    try { return el.animate(bilder, opt); }
    catch { // Browser ohne linear()
      try { return el.animate(bilder, { ...opt, easing: 'cubic-bezier(.25,.1,.25,1)' }); } catch { return null; }
    }
  }
  const treffer = (ziel, sel) => (sel && ziel && ziel.closest ? ziel.closest(sel) : null);
  const sichtbar = (el) => el.getClientRects().length > 0;
  /** Prüft bis zu n Bilder lang, bis fn() true liefert. Das erste Mal noch vor dem nächsten Zeichnen. */
  const warteBis = (fn, n) => { const los = () => { if (!fn() && --n > 0) requestAnimationFrame(los); }; requestAnimationFrame(los); };

  const M = window.Mikro = { gehalten: false, start, uebergabe, skelett, herz };
  const HALTEN = 900;
  let K = null;

  /* K: toggle   Kontrollkästchen          knopf    Schalter, deren Knubbel ::after ist
        hold     Löschen-Knöpfe            magnet   wichtigste Knöpfe (nur Maus)
        tabs     [[Kasten, aktiver Tab]]   busy     Knöpfe, die beim Arbeiten disabled werden
        menu     Menüs, Fenster            tilt     Karten */
  function start(konfig) {
    if (K) { K = konfig; return; } // zweiter Aufruf (React StrictMode, HMR): nur Selektoren tauschen
    K = konfig;
    document.addEventListener('change', umschalten);
    document.addEventListener('click', klick, true);
    document.addEventListener('submit', (e) => arbeiten(treffer(e.submitter, K.busy)), true);
    haltenStarten();
    zeigerStarten();
    // Skeleton handoff: verschwindet ein Platzhalter, blendet sein Nachfolger weich ein
    new MutationObserver((l) => {
      for (const m of l) for (const n of m.removedNodes) if (n.nodeType === 1 && n.classList.contains('mk-skel')) uebergabe(m.target);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  // ---------- 1 Toggle squash ----------
  function umschalten(e) {
    if (ruhig()) return;
    const el = e.target;
    if (K.knopf && el.matches(K.knopf)) {
      // eigener Schalter: der Knubbel liegt am Kästchen selbst oder am Element dahinter
      const v = getComputedStyle(el, '::after').content !== 'none' ? el : el.nextElementSibling;
      bewege(v, [{ scale: '1 1' }, { scale: '1.4 .78', offset: 0.35 }, { scale: '.94 1.06', offset: 0.7 }, { scale: '1 1' }], { duration: 350, pseudoElement: '::after' });
    } else if (K.toggle && el.matches(K.toggle)) {
      bewege(el, [{ scale: '1 1' }, { scale: '1.25 .75', offset: 0.3 }, { scale: '.92 1.1', offset: 0.65 }, { scale: '1 1' }], { duration: 350 });
    }
  }

  // ---------- 2 Hold to confirm ----------
  // Kurz tippen oder Tastatur: wie bisher mit Rückfrage. Halten: löst direkt aus, solange Mikro.gehalten true ist, fragt die App nicht nach.
  let druck = null, schlucken = false;
  function haltenStarten() {
    const weg = () => { if (!druck) return; clearTimeout(druck.t); druck.el.removeAttribute('data-mk-hold'); druck = null; };
    document.addEventListener('pointerdown', (e) => {
      weg(); schlucken = false;
      const el = treffer(e.target, K.hold);
      if (!el || el.disabled || e.button !== 0 || !e.isPrimary) return;
      if (!el.title) el.title = 'Gedrückt halten: sofort, ohne Rückfrage';
      el.style.setProperty('--mk-halten', HALTEN + 'ms');
      el.setAttribute('data-mk-hold', '');
      druck = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => {
        weg();
        if (!el.isConnected || el.disabled) return;
        schlucken = true; // der Klick beim Loslassen zählt nicht noch einmal
        M.gehalten = true;
        try { el.click(); } finally { M.gehalten = false; }
      }, HALTEN) };
    }, true);
    document.addEventListener('pointermove', (e) => { if (druck && Math.hypot(e.clientX - druck.x, e.clientY - druck.y) > 10) weg(); }, true);
    for (const t of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(t, weg, true);
    window.addEventListener('blur', weg);
    document.addEventListener('contextmenu', (e) => { if (druck || schlucken) e.preventDefault(); }, true);
    document.addEventListener('pointerup', () => { if (schlucken) setTimeout(() => { schlucken = false; }, 80); }, true);
  }

  function klick(e) {
    if (schlucken && e.isTrusted) { schlucken = false; e.preventDefault(); e.stopImmediatePropagation(); return; }
    tabs(e.target);
    menue(e.target);
    arbeiten(treffer(e.target, K.busy));
  }

  // ---------- 4 Tab pill glide ----------
  function tabs(ziel) {
    if (ruhig()) return;
    for (const [kasten, aktiv] of K.tabs || []) {
      const box = treffer(ziel, kasten), alt = box && box.querySelector(aktiv);
      if (!alt) continue;
      const nr = [...document.querySelectorAll(kasten)].indexOf(box);
      const platz = (a) => [...a.parentElement.children].indexOf(a);
      const altNr = platz(alt), von = { x: alt.offsetLeft, y: alt.offsetTop, w: alt.offsetWidth, h: alt.offsetHeight };
      const geklickt = [...alt.parentElement.children].find((c) => c.contains(ziel));
      const farbe = geklickt && getComputedStyle(geklickt).color;
      warteBis(() => {
        const b = document.querySelectorAll(kasten)[nr], neu = b && b.querySelector(aktiv);
        if (!neu || platz(neu) === altNr) return false;
        gleiten(b, neu, von, farbe);
        return true;
      }, 20);
      return;
    }
  }
  function gleiten(box, el, von, farbe) {
    if (el.hasAttribute('data-mk-glide')) return;
    const altStil = el.style.transition;
    el.style.transition = 'none'; // sonst liefert getComputedStyle den Zwischenstand
    const c = getComputedStyle(el), w = el.offsetWidth, h = el.offsetHeight;
    const werte = {
      '--mk-w': w + 'px', '--mk-h': h + 'px', '--mk-bl': c.borderLeftWidth, '--mk-bt': c.borderTopWidth,
      '--mk-bg': `${c.backgroundImage === 'none' ? '' : c.backgroundImage} ${c.backgroundColor}`.trim(),
      '--mk-schatten': c.boxShadow, '--mk-radius': c.borderRadius, '--mk-bw': c.borderWidth, '--mk-bc': c.borderColor,
    };
    const ziel = c.color;
    for (const k in werte) el.style.setProperty(k, werte[k]);
    box.setAttribute('data-mk-tabs', ''); el.setAttribute('data-mk-glide', '');
    const a = bewege(el, [
      { translate: `${von.x - el.offsetLeft}px ${von.y - el.offsetTop}px`, width: von.w + 'px', height: von.h + 'px' },
      { translate: '0px 0px', width: w + 'px', height: h + 'px' },
    ], { duration: DAUER, easing: WEICH, pseudoElement: '::before' });
    if (farbe && farbe !== ziel) bewege(el, [{ color: farbe }, { color: ziel }], { duration: 200 });
    const fertig = () => {
      el.removeAttribute('data-mk-glide');
      for (const k in werte) el.style.removeProperty(k);
      if (!box.querySelector('[data-mk-glide]')) box.removeAttribute('data-mk-tabs');
      void el.offsetWidth; el.style.transition = altStil;
    };
    if (!a) return fertig();
    a.onfinish = a.oncancel = fertig;
    // wird schon der nächste Tab gewählt, sofort aufräumen
    const b = new MutationObserver(() => { if (a.playState === 'running') { b.disconnect(); a.cancel(); } });
    b.observe(el, { attributes: true, attributeFilter: ['class', 'aria-selected', 'aria-pressed', 'aria-current'] });
    a.finished.catch(() => {}).then(() => b.disconnect());
  }

  // ---------- 5 Skeleton handoff ----------
  function uebergabe(el) {
    if (el && el.isConnected && el.childElementCount) bewege(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' });
  }
  function skelett(n) { return `<div class="mk-skel" role="status" aria-label="Lädt …"><i class="kurz"></i>${'<i></i>'.repeat(n || 3)}</div>`; }

  // ---------- 6 Button to progress ----------
  // Startet nur, wenn die App den Knopf nach dem Klick wirklich sperrt, und endet, wenn sie ihn freigibt.
  function arbeiten(el) {
    if (!el || el.disabled || el.dataset.mkBusy !== undefined) return;
    warteBis(() => {
      if (!el.isConnected || el.dataset.mkBusy !== undefined) return true;
      if (!el.disabled) return false;
      el.setAttribute('data-mk-busy', '');
      const b = new MutationObserver(() => {
        if (el.disabled) return;
        b.disconnect();
        el.setAttribute('data-mk-busy', 'fertig');
        setTimeout(() => el.removeAttribute('data-mk-busy'), 350);
      });
      b.observe(el, { attributes: true, attributeFilter: ['disabled'] });
      // Bleibt der Knopf aus einem anderen Grund gesperrt, soll der Balken nicht ewig stehen
      setTimeout(() => { if (el.getAttribute('data-mk-busy') === '') { b.disconnect(); el.removeAttribute('data-mk-busy'); } }, 25000);
      return true;
    }, 12);
  }

  // ---------- 7 Origin-aware menu ----------
  function menue(ziel) {
    if (!K.menu || ruhig() || !ziel || !ziel.getBoundingClientRect) return;
    const offen = () => [...document.querySelectorAll(K.menu)].filter(sichtbar);
    const vorher = offen(), r = (ziel.closest('button,a,summary,label') || ziel).getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    warteBis(() => {
      const jetzt = offen();
      let neu = jetzt.filter((m) => !vorher.includes(m));
      // Nur neu gezeichnet statt neu geöffnet: gleiche Klasse wie ein eben verschwundenes
      if (jetzt.length <= vorher.length) neu = neu.filter((m) => !vorher.some((v) => !v.isConnected && v.className === m.className));
      if (!neu.length) return false;
      for (const m of neu) {
        const b = m.getBoundingClientRect();
        const alt = m.style.transformOrigin;
        m.style.transformOrigin = `${x - b.left}px ${y - b.top}px`;
        const a = bewege(m, [{ scale: '.9', opacity: 0 }, { opacity: 1, offset: 0.35 }, { scale: '1', opacity: 1 }], { duration: 350, easing: WEICH });
        if (a) a.onfinish = a.oncancel = () => { m.style.transformOrigin = alt; };
      }
      return true;
    }, 12);
  }

  // ---------- 3 Magnetic button und 9 Velocity tilt ----------
  function zeigerStarten() {
    let mag = null, mx = 0, my = 0, tempo = 0, karten = [], laeuft = false;
    const loslassen = () => {
      if (!mag) return;
      bewege(mag, [{ translate: `${mx}px ${my}px` }, { translate: '0px 0px' }], { duration: DAUER, easing: FEDERND });
      mag.style.translate = ''; mag = null; mx = my = 0;
    };
    const bild = () => {
      tempo *= 0.88;
      const g = Math.max(-4, Math.min(4, tempo * 0.35)), aus = Math.abs(g) < 0.05;
      for (const k of karten) k.style.rotate = aus ? '' : g.toFixed(2) + 'deg';
      if (aus) { laeuft = false; karten = []; tempo = 0; } else requestAnimationFrame(bild);
    };
    const kippen = (neu, v) => {
      for (const k of karten) if (!neu.includes(k)) k.style.rotate = '';
      karten = neu; tempo += (v - tempo) * 0.25;
      if (!laeuft && neu.length) { laeuft = true; requestAnimationFrame(bild); }
    };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || ruhig() || !maus()) return;
      const m = treffer(e.target, K.magnet);
      if (m !== mag) loslassen();
      if (m && !m.disabled) {
        const r = m.getBoundingClientRect(), max = 8;
        const zug = (d) => Math.max(-max, Math.min(max, d * 0.22));
        const nx = zug(e.clientX - (r.left - mx + r.width / 2)), ny = zug(e.clientY - (r.top - my + r.height / 2));
        mag = m; mx = nx; my = ny; m.style.translate = `${nx}px ${ny}px`;
      }
      const k = treffer(e.target, K.tilt);
      if (k) kippen([k], e.movementX);
    }, { passive: true });
    document.addEventListener('pointerleave', loslassen);
    // Wischleisten am Handy: Karten kippen mit dem Schwung
    const letzte = new WeakMap();
    document.addEventListener('scroll', (e) => {
      const s = e.target;
      if (!K.tilt || !s.querySelectorAll || s === document || ruhig()) return;
      const v = s.scrollLeft - (letzte.get(s) ?? s.scrollLeft);
      letzte.set(s, s.scrollLeft);
      if (v) kippen([...s.querySelectorAll(K.tilt)], v);
    }, { capture: true, passive: true });
  }

  // ---------- 10 Liquid heart ----------
  let herzNr = 0;
  const HERZ = 'M12 20.5C5.5 15.6 2.8 12.4 2.8 8.7 2.8 5.9 5 3.8 7.6 3.8c1.8 0 3.4 1 4.4 2.6 1-1.6 2.6-2.6 4.4-2.6 2.6 0 4.8 2.1 4.8 4.9 0 3.7-2.7 6.9-9.2 11.8Z';
  function herz(an, neu) {
    const id = 'mk-herz-' + ++herzNr;
    return `<svg class="mk-herz${an ? ' an' : ''}${neu ? ' neu' : ''}" viewBox="0 0 24 24" aria-hidden="true"><clipPath id="${id}"><path d="${HERZ}"/></clipPath>` +
      `<g clip-path="url(#${id})"><path class="welle" d="M0 4q6-4 12 0t12 0 12 0 12 0V34H0Z"/></g><path class="rand" d="${HERZ}"/></svg>`;
  }
})();
