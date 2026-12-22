const BREITE = 1080;
const HOEHE = 1440;
const BORDEAUX_HELL = "#7A2B3E";
const BORDEAUX = "#5B1A2B";
const BORDEAUX_DUNKEL = "#2E0D16";
const GOLD = "#C9A227";
const GOLD_HELL = "#E8D8B0";
const CREME = "#FAF6EE";
const PAPIER_1 = "#FBF2DD";
const PAPIER_2 = "#EFDCAE";
const TINTE = "rgba(59, 43, 20, 0.28)";
const SCHRIFT_TITEL = '"Cinzel Decorative", Georgia, serif';
const SCHRIFT_TEXT = '"Cormorant Garamond", Georgia, serif';

export interface LeseBildDaten {
  bookName: string;
  von: number;
  bis: number;
  abzeichen?: string;
}

/** Eine Seite der aufgeschlagenen Bibel: oben leicht zur Mitte hin gewoelbt,
 * mit angedeuteten Textzeilen. `seite` -1 = links, 1 = rechts. */
function seiteZeichnen(ctx: CanvasRenderingContext2D, mitteX: number, oben: number, unten: number, breite: number, seite: -1 | 1) {
  const aussen = mitteX + seite * breite;
  const form = new Path2D();
  form.moveTo(mitteX, oben + 26);
  form.quadraticCurveTo(mitteX + seite * breite * 0.5, oben - 22, aussen, oben + 8);
  form.lineTo(aussen, unten - 8);
  form.quadraticCurveTo(mitteX + seite * breite * 0.5, unten - 36, mitteX, unten);
  form.closePath();

  const papier = ctx.createLinearGradient(aussen, 0, mitteX, 0);
  papier.addColorStop(0, PAPIER_1);
  papier.addColorStop(0.75, PAPIER_2);
  papier.addColorStop(1, "#D9C08A");
  ctx.fillStyle = papier;
  ctx.fill(form);
  ctx.strokeStyle = "rgba(108, 66, 10, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke(form);

  // Textzeilen: feste "Zufalls"-Laengen, damit jedes Bild gleich aussieht
  const laengen = [0.92, 0.86, 0.95, 0.7, 0.9, 0.94, 0.82, 0.6, 0.93, 0.88, 0.91, 0.75, 0.89, 0.94, 0.55];
  const innen = 44;
  const nutzbar = breite - innen - 52;
  ctx.strokeStyle = TINTE;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  laengen.forEach((anteil, i) => {
    const y = oben + 70 + i * 34;
    if (y > unten - 60) return;
    const start = seite === 1 ? mitteX + innen : mitteX - innen;
    ctx.beginPath();
    ctx.moveTo(start, y);
    ctx.lineTo(start + seite * nutzbar * anteil, y);
    ctx.stroke();
  });
}

function aufgeschlageneBibelZeichnen(ctx: CanvasRenderingContext2D, mitteX: number, oben: number) {
  const seitenBreite = 400;
  const seitenHoehe = 560;
  const unten = oben + seitenHoehe;

  // Einband unter den Seiten
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  const einband = new Path2D();
  einband.roundRect(mitteX - seitenBreite - 26, oben + 4, (seitenBreite + 26) * 2, seitenHoehe + 34, 18);
  ctx.fillStyle = BORDEAUX_DUNKEL;
  ctx.fill(einband);
  ctx.restore();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(mitteX - seitenBreite - 26, oben + 4, (seitenBreite + 26) * 2, seitenHoehe + 34, 18);
  ctx.stroke();

  // Seitenstapel angedeutet
  for (let i = 3; i >= 1; i--) {
    ctx.fillStyle = i % 2 ? "#E6D0A0" : "#F3E4C0";
    ctx.beginPath();
    ctx.roundRect(mitteX - seitenBreite - 4 - i * 3, oben + 14 + i * 4, (seitenBreite + 4 + i * 3) * 2, seitenHoehe - 4, 6);
    ctx.fill();
  }

  seiteZeichnen(ctx, mitteX, oben, unten, seitenBreite, -1);
  seiteZeichnen(ctx, mitteX, oben, unten, seitenBreite, 1);

  // Falz in der Mitte
  const falz = ctx.createLinearGradient(mitteX - 40, 0, mitteX + 40, 0);
  falz.addColorStop(0, "rgba(0, 0, 0, 0)");
  falz.addColorStop(0.5, "rgba(60, 35, 5, 0.35)");
  falz.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = falz;
  ctx.fillRect(mitteX - 40, oben + 20, 80, seitenHoehe - 20);

  // Lesebaendchen
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(mitteX + 6, oben + 30);
  ctx.lineTo(mitteX + 30, oben + 30);
  ctx.lineTo(mitteX + 30, unten + 110);
  ctx.lineTo(mitteX + 18, unten + 92);
  ctx.lineTo(mitteX + 6, unten + 110);
  ctx.closePath();
  ctx.fill();
}

async function schriftenLaden() {
  await Promise.all([
    document.fonts.load(`700 60px ${SCHRIFT_TITEL}`),
    document.fonts.load(`700 60px ${SCHRIFT_TEXT}`),
    document.fonts.load(`600 60px ${SCHRIFT_TEXT}`),
  ]).catch(() => undefined);
}

function leinwand(breite = BREITE, hoehe = HOEHE): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = breite;
  canvas.height = hoehe;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nicht verfügbar");
  return { canvas, ctx };
}

function alsJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Bild konnte nicht erzeugt werden"))), "image/jpeg", 0.88)
  );
}

/** Bordeaux-Hintergrund, Goldrahmen und "Bibel"-Schriftzug wie das App-Cover */
function rahmenZeichnen(ctx: CanvasRenderingContext2D, breite = BREITE, hoehe = HOEHE, titelY = 170) {
  const hintergrund = ctx.createLinearGradient(0, 0, breite * 0.4, hoehe);
  hintergrund.addColorStop(0, BORDEAUX_HELL);
  hintergrund.addColorStop(0.55, BORDEAUX);
  hintergrund.addColorStop(1, BORDEAUX_DUNKEL);
  ctx.fillStyle = hintergrund;
  ctx.fillRect(0, 0, breite, hoehe);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, breite - 96, hoehe - 96);
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = `700 58px ${SCHRIFT_TITEL}`;
  ctx.fillText("Bibel", breite / 2, titelY);
}

function zeilenUmbrechen(ctx: CanvasRenderingContext2D, text: string, maxBreite: number): string[] {
  const zeilen: string[] = [];
  let aktuell = "";
  for (const wort of text.split(/\s+/).filter(Boolean)) {
    const probe = aktuell ? `${aktuell} ${wort}` : wort;
    if (ctx.measureText(probe).width <= maxBreite || !aktuell) aktuell = probe;
    else {
      zeilen.push(aktuell);
      aktuell = wort;
    }
  }
  if (aktuell) zeilen.push(aktuell);
  return zeilen;
}

/** Vers als Hochformat-Bild (9:16, z. B. fuer den Sperrbildschirm). Die
 * Schrift wird so lange verkleinert, bis der Vers in den mittleren Bereich
 * passt - oben bleibt Platz fuer die Uhrzeit des Sperrbildschirms. */
export async function erzeugeVersBild(d: { text: string; stelle: string }): Promise<Blob> {
  const B = 1080;
  const H = 1920;
  await schriftenLaden();
  const { canvas, ctx } = leinwand(B, H);
  rahmenZeichnen(ctx, B, H, H - 150);
  const mitte = B / 2;
  const maxBreite = B - 220;
  const bereichOben = 640;
  const bereichUnten = H - 380;
  let groesse = 76;
  let zeilen: string[] = [];
  for (; groesse >= 36; groesse -= 4) {
    ctx.font = `italic 400 ${groesse}px ${SCHRIFT_TEXT}`;
    zeilen = zeilenUmbrechen(ctx, `„${d.text}“`, maxBreite);
    if (zeilen.length * groesse * 1.32 <= bereichUnten - bereichOben) break;
  }
  const zeilenHoehe = groesse * 1.32;
  let y = bereichOben + (bereichUnten - bereichOben - zeilen.length * zeilenHoehe) / 2 + groesse;
  ctx.fillStyle = CREME;
  for (const z of zeilen) {
    ctx.fillText(z, mitte, y);
    y += zeilenHoehe;
  }
  ctx.fillStyle = GOLD;
  ctx.fillRect(mitte - 60, y + 10, 120, 3);
  ctx.fillStyle = GOLD_HELL;
  ctx.font = `600 52px ${SCHRIFT_TEXT}`;
  ctx.fillText(d.stelle, mitte, y + 90);
  return alsJpeg(canvas);
}

/** Zeichnet das Bild fuer den Freunde-Space zum gerade Gelesenen: eine
 * aufgeschlagene Bibel im App-Stil plus die gelesene Stelle. */
export async function erzeugeLeseBild(daten: LeseBildDaten): Promise<Blob> {
  await schriftenLaden();
  const { canvas, ctx } = leinwand();

  rahmenZeichnen(ctx);
  const mitte = BREITE / 2;

  aufgeschlageneBibelZeichnen(ctx, mitte, 260);

  ctx.fillStyle = GOLD_HELL;
  ctx.font = `600 46px ${SCHRIFT_TEXT}`;
  ctx.fillText("Heute gelesen", mitte, 1030);

  const stelle = `${daten.bookName} ${daten.von}${daten.bis > daten.von ? `–${daten.bis}` : ""}`;
  ctx.fillStyle = CREME;
  let groesse = 110;
  ctx.font = `700 ${groesse}px ${SCHRIFT_TEXT}`;
  while (ctx.measureText(stelle).width > BREITE - 200 && groesse > 56) {
    groesse -= 4;
    ctx.font = `700 ${groesse}px ${SCHRIFT_TEXT}`;
  }
  ctx.fillText(stelle, mitte, 1150);

  ctx.fillStyle = GOLD_HELL;
  ctx.font = `600 40px ${SCHRIFT_TEXT}`;
  ctx.fillText(new Date().toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" }), mitte, 1240);

  if (daten.abzeichen) {
    ctx.fillStyle = GOLD;
    ctx.font = `700 40px ${SCHRIFT_TEXT}`;
    const text = `Neues Abzeichen: ${daten.abzeichen}`;
    const breite = ctx.measureText(text).width;
    ctx.beginPath();
    ctx.arc(mitte - breite / 2 - 34, 1318, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(text, mitte + 22, 1332);
  }

  return alsJpeg(canvas);
}

export interface RueckblickBildDaten {
  jahr: number;
  kapitel: number;
  lesetage: number;
  laengsteSerie: number;
  buecher: number;
  buchDesJahres?: string;
}

/** Zusammenfassung "Mein Bibeljahr" im selben Stil wie das Lese-Bild */
export async function erzeugeRueckblickBild(d: RueckblickBildDaten): Promise<Blob> {
  await schriftenLaden();
  const { canvas, ctx } = leinwand();
  rahmenZeichnen(ctx);
  const mitte = BREITE / 2;

  ctx.fillStyle = GOLD_HELL;
  ctx.font = `600 50px ${SCHRIFT_TEXT}`;
  ctx.fillText("Mein Bibeljahr", mitte, 300);
  ctx.fillStyle = CREME;
  ctx.font = `700 150px ${SCHRIFT_TEXT}`;
  ctx.fillText(String(d.jahr), mitte, 450);

  const felder: [string, number][] = [
    ["Kapitel", d.kapitel],
    ["Lesetage", d.lesetage],
    ["Längste Serie", d.laengsteSerie],
    ["Bücher", d.buecher],
  ];
  felder.forEach(([label, wert], i) => {
    const x = i % 2 === 0 ? BREITE * 0.3 : BREITE * 0.7;
    const y = i < 2 ? 640 : 880;
    ctx.fillStyle = GOLD;
    ctx.font = `700 120px ${SCHRIFT_TEXT}`;
    ctx.fillText(String(wert), x, y);
    ctx.fillStyle = GOLD_HELL;
    ctx.font = `600 42px ${SCHRIFT_TEXT}`;
    ctx.fillText(label, x, y + 60);
  });

  if (d.buchDesJahres) {
    ctx.fillStyle = GOLD;
    ctx.fillRect(mitte - 60, 1040, 120, 3);
    ctx.fillStyle = GOLD_HELL;
    ctx.font = `600 44px ${SCHRIFT_TEXT}`;
    ctx.fillText("Buch des Jahres", mitte, 1130);
    ctx.fillStyle = CREME;
    ctx.font = `700 90px ${SCHRIFT_TEXT}`;
    ctx.fillText(d.buchDesJahres, mitte, 1240);
  }
  return alsJpeg(canvas);
}
