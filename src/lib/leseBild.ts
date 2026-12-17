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

/** Zeichnet das Bild fuer den Freunde-Space zum gerade Gelesenen: eine
 * aufgeschlagene Bibel im App-Stil plus die gelesene Stelle. */
export async function erzeugeLeseBild(daten: LeseBildDaten): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`700 60px ${SCHRIFT_TITEL}`),
    document.fonts.load(`700 60px ${SCHRIFT_TEXT}`),
    document.fonts.load(`600 60px ${SCHRIFT_TEXT}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = BREITE;
  canvas.height = HOEHE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nicht verfügbar");

  const hintergrund = ctx.createLinearGradient(0, 0, BREITE * 0.4, HOEHE);
  hintergrund.addColorStop(0, BORDEAUX_HELL);
  hintergrund.addColorStop(0.55, BORDEAUX);
  hintergrund.addColorStop(1, BORDEAUX_DUNKEL);
  ctx.fillStyle = hintergrund;
  ctx.fillRect(0, 0, BREITE, HOEHE);

  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, BREITE - 96, HOEHE - 96);

  const mitte = BREITE / 2;
  ctx.textAlign = "center";

  ctx.fillStyle = GOLD;
  ctx.font = `700 58px ${SCHRIFT_TITEL}`;
  ctx.fillText("Bibel", mitte, 170);

  aufgeschlageneBibelZeichnen(ctx, mitte, 260);

  ctx.fillStyle = GOLD_HELL;
  ctx.font = `600 46px ${SCHRIFT_TEXT}`;
  ctx.fillText("Heute gelesen", mitte, 1050);

  const stelle = `${daten.bookName} ${daten.von}${daten.bis > daten.von ? `–${daten.bis}` : ""}`;
  ctx.fillStyle = CREME;
  let groesse = 110;
  ctx.font = `700 ${groesse}px ${SCHRIFT_TEXT}`;
  while (ctx.measureText(stelle).width > BREITE - 200 && groesse > 56) {
    groesse -= 4;
    ctx.font = `700 ${groesse}px ${SCHRIFT_TEXT}`;
  }
  ctx.fillText(stelle, mitte, 1180);

  ctx.fillStyle = GOLD_HELL;
  ctx.font = `600 40px ${SCHRIFT_TEXT}`;
  ctx.fillText(new Date().toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" }), mitte, 1290);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Bild konnte nicht erzeugt werden"))), "image/jpeg", 0.88)
  );
}
