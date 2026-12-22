// Amibel-Server fuer Coolify (Hetzner): liefert den Vite-Produktionsbuild aus
// `dist/` aus und uebernimmt zugleich den Proxy unter "/api", der vorher ein
// separater Cloudflare Worker war (siehe fruehere cloudflare-worker/README.md
// in der Git-Historie). Zwei Aufgaben:
//
// 1. POST /api             - KI-Chat-Proxy: versteckt den echten
//    ANTHROPIC_API_KEY vor dem Browser (fuer den "Gemeinsam"-KI-Modus).
// 2. POST /api/elevenlabs-tts, POST /api/elevenlabs-voices - Vorlese-Proxy:
//    ElevenLabs erlaubt keine direkten Audio-Anfragen aus dem Browser (CORS).
//    Eigener Schluessel des Nutzers hat Vorrang; ohne eigenen Schluessel wird
//    auf den hier als Umgebungsvariable hinterlegten ELEVENLABS_API_KEY
//    zurueckgegriffen (gemeinsamer Zugang fuer alle Besucher).
// 3. /api/freunde/* - Freunde-Space (Postgres, DATABASE_URL): Konto per
//    Name+Einladungscode, Lesefortschritt, bewusst geteilte Fotos/Notizen und
//    Web-Push-Benachrichtigungen (VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY) unter
//    Freunden. Siehe Kommentar vor stelleSchemaSicher() weiter unten.
//
// Schluessel/Verbindungsdaten kommen ausschliesslich aus Umgebungsvariablen
// (in Coolify gepflegt), niemals aus dem Code oder einer .env-Datei im Repo.
//
// Läuft hinter einem Reverse-Proxy (Traefik) mit HTTPS - dieser Server selbst
// spricht nur HTTP auf process.env.PORT.

import http from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import pg from "pg";
import webpush from "web-push";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, "dist");
const PORT = process.env.PORT || 3000;

// Nur Anfragen von diesen Ursprüngen bekommen eine lesbare CORS-Antwort -
// verhindert, dass andere Webseiten den gemeinsamen Zugang über ihre eigene
// Browser-JS fremdnutzen. Ersetzt KEINE echte Absicherung (ein curl-Aufruf
// kann den Origin-Header faelschen), haelt aber beilaeufigen Missbrauch ab.
const ERLAUBTE_URSPRUENGE = [
  "https://bibel.micha-apps.de",
  "http://localhost:5173",
];

const ERLAUBTE_MODELLE = ["claude-sonnet-5"];
const MAX_TOKENS = 2400;
const MAX_NACHRICHTEN = 40;
const MAX_ZEICHEN = 60000;

// Einfaches Tempolimit pro IP (pro Serverprozess). Eigene "Eimer" pro Bereich,
// damit das enge Limit fuer die teuren KI/Vorlese-Aufrufe nicht auch die
// guenstigen Freunde-Space-Datenbankabfragen ausbremst (z.B. zwei Freunde im
// selben WLAN, die beide gleichzeitig die App nutzen).
const LIMIT_PRO_MINUTE = 10;
const LIMIT_FREUNDE_PRO_MINUTE = 60;
const anfragen = new Map();
function zuVieleAnfragen(ip, eimer = "ki", limit = LIMIT_PRO_MINUTE) {
  const schluessel = `${eimer}:${ip}`;
  const jetzt = Date.now();
  const liste = (anfragen.get(schluessel) || []).filter((t) => jetzt - t < 60000);
  liste.push(jetzt);
  anfragen.set(schluessel, liste);
  if (anfragen.size > 5000) anfragen.clear();
  return liste.length > limit;
}

// ---------- Freunde-Space: eigene Postgres-Datenbank (Coolify) ----------
// Konten ohne Passwort: wer sich ein Konto anlegt, bekommt eine (lokal auf
// dem Geraet gespeicherte) Nutzer-ID und einen kurzen Einladungscode zum
// Teilen. Wer diesen Code eingibt, wird Freund - sieht dann NUR, welche
// Kapitel dieser Freund gelesen hat und die Notizen, die er bewusst dafuer
// geschrieben hat (eigene Tabelle). Die privaten Stille-Zeit-Eintraege
// (Gebet, Suenden, Sorgen usw.) bleiben komplett lokal auf dem Geraet und
// beruehren diese Datenbank nie.
const { Pool } = pg;
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

// Web-Push (VAPID): fuer "Freund hat ein Foto geteilt"-Benachrichtigungen.
// Schluessel einmalig per `node -e "console.log(require('web-push').generateVAPIDKeys())"`
// erzeugen und als Coolify-Umgebungsvariablen hinterlegen - ohne sie bleibt
// das Abonnieren/Senden einfach deaktiviert (kein Fehler fuer den Rest der App).
const VAPID_OEFFENTLICH = process.env.VAPID_PUBLIC_KEY || "";
const VAPID_PRIVAT = process.env.VAPID_PRIVATE_KEY || "";
const pushAktiv = Boolean(VAPID_OEFFENTLICH && VAPID_PRIVAT);
if (pushAktiv) {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://bibel.micha-apps.de", VAPID_OEFFENTLICH, VAPID_PRIVAT);
}

let schemaBereit = null;
function stelleSchemaSicher() {
  if (!pool) return Promise.reject(new Error("Keine Datenbank verbunden (DATABASE_URL fehlt)."));
  if (!schemaBereit) {
    schemaBereit = pool
      .query(`
        CREATE TABLE IF NOT EXISTS freunde_nutzer (
          id UUID PRIMARY KEY,
          name TEXT NOT NULL,
          einladungscode TEXT UNIQUE NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE freunde_nutzer ADD COLUMN IF NOT EXISTS streak_tage INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE freunde_nutzer ADD COLUMN IF NOT EXISTS streak_sichtbar BOOLEAN NOT NULL DEFAULT true;
        ALTER TABLE freunde_nutzer ADD COLUMN IF NOT EXISTS erinnerung_zeit TEXT;
        ALTER TABLE freunde_nutzer ADD COLUMN IF NOT EXISTS erinnerung_zeitzone TEXT;
        ALTER TABLE freunde_nutzer ADD COLUMN IF NOT EXISTS erinnerung_gesendet_datum TEXT;
        ALTER TABLE freunde_nutzer ADD COLUMN IF NOT EXISTS zuletzt_gelesen_am TIMESTAMPTZ;
        CREATE TABLE IF NOT EXISTS freunde_freundschaften (
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          freund_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (nutzer_id, freund_id)
        );
        CREATE TABLE IF NOT EXISTS freunde_fotos (
          id UUID PRIMARY KEY,
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          osis TEXT NOT NULL,
          kapitel INTEGER NOT NULL,
          bild BYTEA NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS freunde_gelesen (
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          osis TEXT NOT NULL,
          kapitel INTEGER NOT NULL,
          foto_id UUID REFERENCES freunde_fotos(id) ON DELETE SET NULL,
          gelesen_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (nutzer_id, osis, kapitel)
        );
        CREATE TABLE IF NOT EXISTS freunde_notizen (
          id UUID PRIMARY KEY,
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          osis TEXT NOT NULL,
          kapitel INTEGER NOT NULL,
          text TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE freunde_gelesen ADD COLUMN IF NOT EXISTS foto_id UUID REFERENCES freunde_fotos(id) ON DELETE SET NULL;
        CREATE TABLE IF NOT EXISTS freunde_push_abos (
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          endpoint TEXT NOT NULL,
          p256dh TEXT NOT NULL,
          auth TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (nutzer_id, endpoint)
        );
        CREATE TABLE IF NOT EXISTS freunde_anfragen (
          von_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          an_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (von_nutzer_id, an_nutzer_id)
        );
        CREATE TABLE IF NOT EXISTS freunde_foto_empfaenger (
          foto_id UUID NOT NULL REFERENCES freunde_fotos(id) ON DELETE CASCADE,
          empfaenger_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          PRIMARY KEY (foto_id, empfaenger_id)
        );
        CREATE TABLE IF NOT EXISTS freunde_foto_ansichten (
          foto_id UUID NOT NULL REFERENCES freunde_fotos(id) ON DELETE CASCADE,
          betrachter_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          gesehen_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (foto_id, betrachter_id)
        );
        CREATE TABLE IF NOT EXISTS freunde_foto_reaktionen (
          foto_id UUID NOT NULL REFERENCES freunde_fotos(id) ON DELETE CASCADE,
          von_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          emoji TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (foto_id, von_nutzer_id)
        );
        CREATE TABLE IF NOT EXISTS freunde_lesegruppen (
          id UUID PRIMARY KEY,
          name TEXT NOT NULL,
          ersteller_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS freunde_lesegruppen_mitglieder (
          gruppe_id UUID NOT NULL REFERENCES freunde_lesegruppen(id) ON DELETE CASCADE,
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          beigetreten_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (gruppe_id, nutzer_id)
        );
        ALTER TABLE freunde_lesegruppen ADD COLUMN IF NOT EXISTS plan_id TEXT;
        ALTER TABLE freunde_lesegruppen ADD COLUMN IF NOT EXISTS plan_start TEXT;
        ALTER TABLE freunde_lesegruppen ADD COLUMN IF NOT EXISTS vers_osis TEXT;
        ALTER TABLE freunde_lesegruppen ADD COLUMN IF NOT EXISTS vers_kapitel INTEGER;
        ALTER TABLE freunde_lesegruppen ADD COLUMN IF NOT EXISTS vers_von INTEGER;
        ALTER TABLE freunde_lesegruppen ADD COLUMN IF NOT EXISTS vers_bis INTEGER;
        ALTER TABLE freunde_lesegruppen ADD COLUMN IF NOT EXISTS vers_seit TEXT;
        CREATE TABLE IF NOT EXISTS freunde_gruppen_gebete (
          id UUID PRIMARY KEY,
          gruppe_id UUID NOT NULL REFERENCES freunde_lesegruppen(id) ON DELETE CASCADE,
          von_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          text TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          erhoert_am TIMESTAMPTZ
        );
        CREATE TABLE IF NOT EXISTS freunde_gruppen_beter (
          gebet_id UUID NOT NULL REFERENCES freunde_gruppen_gebete(id) ON DELETE CASCADE,
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          PRIMARY KEY (gebet_id, nutzer_id)
        );
        CREATE TABLE IF NOT EXISTS freunde_gruppen_fragen (
          id UUID PRIMARY KEY,
          gruppe_id UUID NOT NULL REFERENCES freunde_lesegruppen(id) ON DELETE CASCADE,
          von_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          text TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS freunde_gruppen_antworten (
          id UUID PRIMARY KEY,
          frage_id UUID NOT NULL REFERENCES freunde_gruppen_fragen(id) ON DELETE CASCADE,
          von_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          text TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS freunde_gruppen_vers_gelernt (
          gruppe_id UUID NOT NULL REFERENCES freunde_lesegruppen(id) ON DELETE CASCADE,
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          seit TEXT NOT NULL,
          PRIMARY KEY (gruppe_id, nutzer_id, seit)
        );
        CREATE TABLE IF NOT EXISTS freunde_lesetage (
          nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          datum TEXT NOT NULL,
          PRIMARY KEY (nutzer_id, datum)
        );
        INSERT INTO freunde_lesetage (nutzer_id, datum)
          SELECT DISTINCT nutzer_id, to_char(gelesen_am AT TIME ZONE 'Europe/Berlin', 'YYYY-MM-DD') FROM freunde_gelesen
          ON CONFLICT DO NOTHING;
        CREATE TABLE IF NOT EXISTS freunde_notiz_reaktionen (
          notiz_id UUID NOT NULL REFERENCES freunde_notizen(id) ON DELETE CASCADE,
          von_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          emoji TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (notiz_id, von_nutzer_id)
        );
        CREATE TABLE IF NOT EXISTS freunde_notiz_kommentare (
          id UUID PRIMARY KEY,
          notiz_id UUID NOT NULL REFERENCES freunde_notizen(id) ON DELETE CASCADE,
          von_nutzer_id UUID NOT NULL REFERENCES freunde_nutzer(id) ON DELETE CASCADE,
          text TEXT NOT NULL,
          erstellt_am TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `)
      .catch((err) => {
        schemaBereit = null;
        throw err;
      });
  }
  return schemaBereit;
}

// Ohne 0/O/1/I/L - weniger Verwechslungen beim Abtippen eines Einladungscodes.
const CODE_ZEICHEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function erzeugeEinladungscode() {
  let code = "";
  for (let i = 0; i < 6; i++) code += CODE_ZEICHEN[Math.floor(Math.random() * CODE_ZEICHEN.length)];
  return code;
}

async function pruefeNutzerExistiert(nutzerId) {
  const r = await pool.query("SELECT 1 FROM freunde_nutzer WHERE id = $1", [nutzerId]);
  return r.rowCount > 0;
}

async function pruefeFreundschaft(nutzerId, freundId) {
  const r = await pool.query(
    "SELECT 1 FROM freunde_freundschaften WHERE nutzer_id = $1 AND freund_id = $2",
    [nutzerId, freundId]
  );
  return r.rowCount > 0;
}

/** Zwei Nutzer muessen fuer Foto-Zugriff nicht zwingend direkte Freunde
 * sein - Mitglieder derselben Lesegruppe duerfen sich gegenseitig auch
 * dann sehen, wenn sie nur ueber ein gemeinsames Gruppenmitglied verbunden
 * sind (z.B. beide von derselben Person zur Gruppe hinzugefuegt). */
async function pruefeGemeinsameGruppe(nutzerIdA, nutzerIdB) {
  const r = await pool.query(
    `SELECT 1 FROM freunde_lesegruppen_mitglieder a
     JOIN freunde_lesegruppen_mitglieder b ON a.gruppe_id = b.gruppe_id
     WHERE a.nutzer_id = $1 AND b.nutzer_id = $2
     LIMIT 1`,
    [nutzerIdA, nutzerIdB]
  );
  return r.rowCount > 0;
}

async function kontoErstellen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const name = String(eingang?.name ?? "").trim();
  if (!name || name.length > 40) {
    res.writeHead(400, corsHeaders(origin));
    res.end("Name fehlt oder ist zu lang (max. 40 Zeichen).");
    return;
  }
  await stelleSchemaSicher();
  for (let versuch = 0; versuch < 5; versuch++) {
    const id = randomUUID();
    const code = erzeugeEinladungscode();
    try {
      await pool.query("INSERT INTO freunde_nutzer (id, name, einladungscode) VALUES ($1, $2, $3)", [id, name, code]);
      sendeJson(res, 200, corsHeaders(origin), { id, name, einladungscode: code });
      return;
    } catch (err) {
      if (err?.code === "23505") continue; // Code-Kollision (sehr selten) - nochmal versuchen
      throw err;
    }
  }
  sendeJson(res, 500, corsHeaders(origin), { error: "Konnte keinen eindeutigen Einladungscode erzeugen - bitte nochmal versuchen." });
}

async function mitFreundVerbinden(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const code = String(eingang?.code ?? "").trim().toUpperCase();
  if (!nutzerId || !code) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und code sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer - bitte zuerst ein Konto erstellen.");
    return;
  }
  const freundResult = await pool.query("SELECT id, name FROM freunde_nutzer WHERE einladungscode = $1", [code]);
  if (freundResult.rowCount === 0) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Einladungscode nicht gefunden.");
    return;
  }
  const freund = freundResult.rows[0];
  if (freund.id === nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("Das ist dein eigener Code.");
    return;
  }
  await pool.query(
    "INSERT INTO freunde_freundschaften (nutzer_id, freund_id) VALUES ($1, $2), ($2, $1) ON CONFLICT DO NOTHING",
    [nutzerId, freund.id]
  );
  sendeJson(res, 200, corsHeaders(origin), { id: freund.id, name: freund.name });
}

// ---------- Freunde finden ueber Namenssuche + Anfragen ----------
// Zusaetzlich zum Einladungscode: man kann auch nach Namen suchen und eine
// Anfrage schicken, die die Gegenseite erst annehmen muss (sonst koennte
// jeder, der deinen Namen kennt, sich sofort als Freund eintragen und deine
// geteilten Fotos/Notizen sehen).
async function freundeSuchen(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const suche = String(query.get("q") ?? "").trim();
  if (!nutzerId || !suche) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und q sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    `SELECT n.id, n.name
     FROM freunde_nutzer n
     WHERE n.name ILIKE $2
       AND n.id != $1
       AND NOT EXISTS (SELECT 1 FROM freunde_freundschaften f WHERE f.nutzer_id = $1 AND f.freund_id = n.id)
       AND NOT EXISTS (SELECT 1 FROM freunde_anfragen a WHERE a.von_nutzer_id = $1 AND a.an_nutzer_id = n.id)
     ORDER BY n.name
     LIMIT 20`,
    [nutzerId, `%${suche}%`]
  );
  sendeJson(res, 200, corsHeaders(origin), { ergebnisse: r.rows });
}

async function anfrageSenden(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const zielId = String(eingang?.zielId ?? "").trim();
  if (!nutzerId || !zielId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und zielId sind erforderlich");
    return;
  }
  if (zielId === nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("Du kannst dir nicht selbst eine Anfrage schicken.");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId)) || !(await pruefeNutzerExistiert(zielId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  await pool.query(
    "INSERT INTO freunde_anfragen (von_nutzer_id, an_nutzer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [nutzerId, zielId]
  );
  const nameRow = await pool.query("SELECT name FROM freunde_nutzer WHERE id = $1", [nutzerId]);
  const name = nameRow.rows[0]?.name || "Jemand";
  benachrichtigeEinzelnenNutzer(zielId, "👋 Neue Freundschaftsanfrage", `${name} möchte mit dir gemeinsam lesen.`, "/#/freunde").catch(
    (err) => console.error("Benachrichtigung fehlgeschlagen:", err)
  );
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function anfrageListe(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  if (!nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId fehlt");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    `SELECT n.id, n.name
     FROM freunde_anfragen a
     JOIN freunde_nutzer n ON n.id = a.von_nutzer_id
     WHERE a.an_nutzer_id = $1
     ORDER BY a.erstellt_am DESC`,
    [nutzerId]
  );
  sendeJson(res, 200, corsHeaders(origin), { anfragen: r.rows });
}

async function anfrageEntscheiden(req, res, origin, annehmen) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const vonId = String(eingang?.vonId ?? "").trim();
  if (!nutzerId || !vonId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und vonId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const geloescht = await pool.query(
    "DELETE FROM freunde_anfragen WHERE von_nutzer_id = $1 AND an_nutzer_id = $2",
    [vonId, nutzerId]
  );
  if (geloescht.rowCount === 0) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Keine offene Anfrage gefunden.");
    return;
  }
  if (annehmen) {
    await pool.query(
      "INSERT INTO freunde_freundschaften (nutzer_id, freund_id) VALUES ($1, $2), ($2, $1) ON CONFLICT DO NOTHING",
      [nutzerId, vonId]
    );
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function freundeListe(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  if (!nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId fehlt");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    `SELECT n.id, n.name, n.streak_tage, n.streak_sichtbar, COUNT(g.osis) AS gelesen_anzahl
     FROM freunde_freundschaften f
     JOIN freunde_nutzer n ON n.id = f.freund_id
     LEFT JOIN freunde_gelesen g ON g.nutzer_id = n.id
     WHERE f.nutzer_id = $1
     GROUP BY n.id, n.name, n.streak_tage, n.streak_sichtbar
     ORDER BY n.name`,
    [nutzerId]
  );
  // Tage, an denen beide gelesen haben (letzte ~13 Monate) - daraus rechnet
  // der Client die gemeinsame Serie in seiner eigenen Zeitzone.
  const gemeinsam = await pool.query(
    `SELECT b.nutzer_id AS freund_id, array_agg(a.datum ORDER BY a.datum DESC) AS tage
     FROM freunde_lesetage a
     JOIN freunde_lesetage b ON b.datum = a.datum
     JOIN freunde_freundschaften f ON f.nutzer_id = a.nutzer_id AND f.freund_id = b.nutzer_id
     WHERE a.nutzer_id = $1 AND a.datum >= to_char(now() - interval '400 days', 'YYYY-MM-DD')
     GROUP BY b.nutzer_id`,
    [nutzerId]
  );
  const gemeinsamNach = new Map(gemeinsam.rows.map((row) => [row.freund_id, row.tage]));
  sendeJson(res, 200, corsHeaders(origin), {
    freunde: r.rows.map((row) => ({
      id: row.id,
      name: row.name,
      gelesenAnzahl: Number(row.gelesen_anzahl),
      streakTage: row.streak_sichtbar ? Number(row.streak_tage) : null,
      gemeinsameTage: gemeinsamNach.get(row.id) ?? [],
    })),
  });
}

async function streakMelden(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const streakTage = Number(eingang?.streakTage);
  const sichtbar = Boolean(eingang?.sichtbar);
  if (!nutzerId || !Number.isInteger(streakTage) || streakTage < 0) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und eine gueltige streakTage-Zahl sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    "UPDATE freunde_nutzer SET streak_tage = $2, streak_sichtbar = $3 WHERE id = $1",
    [nutzerId, streakTage, sichtbar]
  );
  if (r.rowCount === 0) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

/** Fotos verschwinden fuer einen Betrachter dauerhaft, sobald er sie einmal
 * geoeffnet hat (freunde_foto_ansichten, gesetzt von fotoAngesehenMelden) -
 * "einmal ansehen" wie bei Storys, aber pro Person statt fuer alle
 * gleichzeitig: wer es noch nicht gesehen hat, kann es weiterhin einmal
 * ansehen, der Eigentuemer behaelt es unveraendert in seiner eigenen Liste. */
async function freundFortschritt(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const freundId = query.get("freundId");
  if (!nutzerId || !freundId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und freundId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeFreundschaft(nutzerId, freundId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Keine Freundschaft - kein Zugriff.");
    return;
  }
  const r = await pool.query(
    `SELECT g.osis, g.kapitel, g.gelesen_am,
       CASE
         WHEN g.foto_id IS NULL THEN NULL
         WHEN EXISTS (SELECT 1 FROM freunde_foto_ansichten a WHERE a.foto_id = g.foto_id AND a.betrachter_id = $2) THEN NULL
         WHEN NOT EXISTS (SELECT 1 FROM freunde_foto_empfaenger e WHERE e.foto_id = g.foto_id) THEN g.foto_id
         WHEN EXISTS (SELECT 1 FROM freunde_foto_empfaenger e WHERE e.foto_id = g.foto_id AND e.empfaenger_id = $2) THEN g.foto_id
         ELSE NULL
       END AS foto_id
     FROM freunde_gelesen g
     WHERE g.nutzer_id = $1
     ORDER BY g.gelesen_am DESC`,
    [freundId, nutzerId]
  );
  sendeJson(res, 200, corsHeaders(origin), { gelesen: r.rows });
}

/** Zusammengefasster Foto-Feed ueber ALLE Freunde hinweg (statt einzeln pro
 * Freund nachsehen muessen) - gleiche Empfaenger-Sichtbarkeitsregel wie
 * freundFortschritt() pro Foto, nur eben fuer alle Freundschaften auf
 * einmal und auf Eintraege mit Foto beschraenkt. */
async function freundeFotosListe(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  if (!nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId ist erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    `WITH kandidaten AS (
       SELECT g.osis, g.kapitel, g.gelesen_am, g.nutzer_id AS owner_id, n.name AS owner_name,
         CASE
           WHEN EXISTS (SELECT 1 FROM freunde_foto_ansichten a WHERE a.foto_id = g.foto_id AND a.betrachter_id = $1) THEN NULL
           WHEN NOT EXISTS (SELECT 1 FROM freunde_foto_empfaenger e WHERE e.foto_id = g.foto_id) THEN g.foto_id
           WHEN EXISTS (SELECT 1 FROM freunde_foto_empfaenger e WHERE e.foto_id = g.foto_id AND e.empfaenger_id = $1) THEN g.foto_id
           ELSE NULL
         END AS foto_id
       FROM freunde_freundschaften f
       JOIN freunde_gelesen g ON g.nutzer_id = f.freund_id
       JOIN freunde_nutzer n ON n.id = f.freund_id
       WHERE f.nutzer_id = $1 AND g.foto_id IS NOT NULL
     )
     SELECT * FROM kandidaten WHERE foto_id IS NOT NULL
     ORDER BY gelesen_am DESC
     LIMIT 60`,
    [nutzerId]
  );
  sendeJson(res, 200, corsHeaders(origin), { fotos: r.rows });
}

// ---------- Lesegruppen: echter gemeinsamer Raum mit mehreren Freunden ----
// Im Unterschied zur rein lokalen "Gruppe" beim Foto-Teilen (nur eine
// gespeicherte Freundesauswahl auf dem eigenen Geraet) ist eine Lesegruppe
// ein serverseitiger Datensatz: alle Mitglieder sehen dieselbe
// Mitgliederliste und einen gemeinsamen Foto-Feed. Mitglied kann nur werden,
// wer bereits Freund eines bestehenden Mitglieds ist - es gibt keinen
// eigenen Einladungscode fuer Gruppen, das verhindert, dass Fremde ohne
// bestehende Freundschaft beitreten.

async function pruefeGruppenMitgliedschaft(nutzerId, gruppeId) {
  const r = await pool.query(
    "SELECT 1 FROM freunde_lesegruppen_mitglieder WHERE gruppe_id = $1 AND nutzer_id = $2",
    [gruppeId, nutzerId]
  );
  return r.rowCount > 0;
}

async function lesegruppeErstellen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const name = String(eingang?.name ?? "").trim();
  const mitgliederIdsEingang = Array.isArray(eingang?.mitgliederIds)
    ? eingang.mitgliederIds.map((x) => String(x).trim()).filter(Boolean)
    : [];
  if (!nutzerId || !name || name.length > 40) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und ein Name (max. 40 Zeichen) sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  const gueltig = await pool.query(
    "SELECT freund_id FROM freunde_freundschaften WHERE nutzer_id = $1 AND freund_id = ANY($2::uuid[])",
    [nutzerId, mitgliederIdsEingang]
  );
  const id = randomUUID();
  await pool.query("INSERT INTO freunde_lesegruppen (id, name, ersteller_id) VALUES ($1, $2, $3)", [id, name, nutzerId]);
  await pool.query("INSERT INTO freunde_lesegruppen_mitglieder (gruppe_id, nutzer_id) VALUES ($1, $2)", [id, nutzerId]);
  for (const row of gueltig.rows) {
    await pool.query(
      "INSERT INTO freunde_lesegruppen_mitglieder (gruppe_id, nutzer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [id, row.freund_id]
    );
  }
  sendeJson(res, 200, corsHeaders(origin), { id, name });
}

async function lesegruppenListe(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  if (!nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId ist erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    `SELECT g.id, g.name, COUNT(m.nutzer_id) AS mitglieder_anzahl
     FROM freunde_lesegruppen_mitglieder eigene
     JOIN freunde_lesegruppen g ON g.id = eigene.gruppe_id
     JOIN freunde_lesegruppen_mitglieder m ON m.gruppe_id = g.id
     WHERE eigene.nutzer_id = $1
     GROUP BY g.id, g.name
     ORDER BY g.name`,
    [nutzerId]
  );
  sendeJson(res, 200, corsHeaders(origin), {
    gruppen: r.rows.map((row) => ({ id: row.id, name: row.name, mitgliederAnzahl: Number(row.mitglieder_anzahl) })),
  });
}

async function lesegruppeDetails(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const gruppeId = query.get("gruppeId");
  if (!nutzerId || !gruppeId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und gruppeId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeGruppenMitgliedschaft(nutzerId, gruppeId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Mitglied dieser Gruppe");
    return;
  }
  const gruppe = await pool.query("SELECT id, name, ersteller_id, plan_id, plan_start FROM freunde_lesegruppen WHERE id = $1", [gruppeId]);
  if (gruppe.rowCount === 0) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Gruppe nicht gefunden");
    return;
  }
  const mitglieder = await pool.query(
    `SELECT n.id, n.name FROM freunde_lesegruppen_mitglieder m
     JOIN freunde_nutzer n ON n.id = m.nutzer_id
     WHERE m.gruppe_id = $1
     ORDER BY n.name`,
    [gruppeId]
  );
  const fotos = await pool.query(
    `WITH kandidaten AS (
       SELECT g.osis, g.kapitel, g.gelesen_am, g.nutzer_id AS owner_id, n.name AS owner_name,
         CASE
           WHEN g.nutzer_id = $1 THEN g.foto_id
           WHEN EXISTS (SELECT 1 FROM freunde_foto_ansichten a WHERE a.foto_id = g.foto_id AND a.betrachter_id = $1) THEN NULL
           WHEN NOT EXISTS (SELECT 1 FROM freunde_foto_empfaenger e WHERE e.foto_id = g.foto_id) THEN g.foto_id
           WHEN EXISTS (SELECT 1 FROM freunde_foto_empfaenger e WHERE e.foto_id = g.foto_id AND e.empfaenger_id = $1) THEN g.foto_id
           ELSE NULL
         END AS foto_id
       FROM freunde_lesegruppen_mitglieder m
       JOIN freunde_gelesen g ON g.nutzer_id = m.nutzer_id
       JOIN freunde_nutzer n ON n.id = m.nutzer_id
       WHERE m.gruppe_id = $2 AND g.foto_id IS NOT NULL
     )
     SELECT * FROM kandidaten WHERE foto_id IS NOT NULL
     ORDER BY gelesen_am DESC
     LIMIT 60`,
    [nutzerId, gruppeId]
  );
  const { plan_id: planId, plan_start: planStart } = gruppe.rows[0];
  const planGelesen = {};
  if (planId && planStart) {
    // Einen Tag Puffer, weil plan_start ein lokales Datum ohne Zeitzone ist
    const g = await pool.query(
      `SELECT g.nutzer_id, g.osis, g.kapitel FROM freunde_gelesen g
       JOIN freunde_lesegruppen_mitglieder m ON m.nutzer_id = g.nutzer_id AND m.gruppe_id = $1
       WHERE g.gelesen_am >= ($2::date - interval '1 day')`,
      [gruppeId, planStart]
    );
    for (const row of g.rows) (planGelesen[row.nutzer_id] ??= []).push(`${row.osis}:${row.kapitel}`);
  }
  sendeJson(res, 200, corsHeaders(origin), {
    id: gruppe.rows[0].id,
    name: gruppe.rows[0].name,
    erstellerId: gruppe.rows[0].ersteller_id,
    mitglieder: mitglieder.rows,
    fotos: fotos.rows,
    planId: planId ?? null,
    planStart: planStart ?? null,
    planGelesen,
  });
}

async function lesegruppeMitgliedHinzufuegen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const gruppeId = String(eingang?.gruppeId ?? "").trim();
  const mitgliedId = String(eingang?.mitgliedId ?? "").trim();
  if (!nutzerId || !gruppeId || !mitgliedId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, gruppeId und mitgliedId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeGruppenMitgliedschaft(nutzerId, gruppeId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Mitglied dieser Gruppe");
    return;
  }
  if (!(await pruefeFreundschaft(nutzerId, mitgliedId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Nur eigene Freunde koennen hinzugefuegt werden");
    return;
  }
  await pool.query(
    "INSERT INTO freunde_lesegruppen_mitglieder (gruppe_id, nutzer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [gruppeId, mitgliedId]
  );
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function lesegruppeVerlassen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const gruppeId = String(eingang?.gruppeId ?? "").trim();
  if (!nutzerId || !gruppeId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und gruppeId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  await pool.query("DELETE FROM freunde_lesegruppen_mitglieder WHERE gruppe_id = $1 AND nutzer_id = $2", [gruppeId, nutzerId]);
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

/** Eigene gelesene Kapitel inkl. eigener Fotos - im Unterschied zu
 * freundFortschritt() ohne Freundschaftspruefung und ohne die
 * Empfaenger-Einschraenkung (die regelt nur, wer ANDERE das Foto sehen,
 * nicht ob man sein eigenes Foto selbst wiederfinden darf). */
async function meinFortschritt(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  if (!nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId ist erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    `SELECT osis, kapitel, gelesen_am, foto_id
     FROM freunde_gelesen
     WHERE nutzer_id = $1
     ORDER BY gelesen_am DESC`,
    [nutzerId]
  );
  sendeJson(res, 200, corsHeaders(origin), { gelesen: r.rows });
}

async function meinFoto(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const fotoId = query.get("fotoId");
  if (!nutzerId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query("SELECT bild FROM freunde_fotos WHERE id = $1 AND nutzer_id = $2", [fotoId, nutzerId]);
  if (r.rowCount === 0) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Foto nicht gefunden.");
    return;
  }
  res.writeHead(200, {
    ...corsHeaders(origin),
    "Content-Type": "image/jpeg",
    "Cache-Control": "private, max-age=86400",
  });
  res.end(r.rows[0].bild);
}

async function freundFoto(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const freundId = query.get("freundId");
  const fotoId = query.get("fotoId");
  if (!nutzerId || !freundId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, freundId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeFreundschaft(nutzerId, freundId)) && !(await pruefeGemeinsameGruppe(nutzerId, freundId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Keine Freundschaft - kein Zugriff.");
    return;
  }
  const r = await pool.query("SELECT bild FROM freunde_fotos WHERE id = $1 AND nutzer_id = $2", [fotoId, freundId]);
  if (r.rowCount === 0) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Foto nicht gefunden.");
    return;
  }
  const empfaenger = await pool.query("SELECT 1 FROM freunde_foto_empfaenger WHERE foto_id = $1", [fotoId]);
  if (empfaenger.rowCount > 0) {
    const erlaubt = await pool.query(
      "SELECT 1 FROM freunde_foto_empfaenger WHERE foto_id = $1 AND empfaenger_id = $2",
      [fotoId, nutzerId]
    );
    if (erlaubt.rowCount === 0) {
      res.writeHead(403, corsHeaders(origin));
      res.end("Dieses Foto ist nicht fuer dich freigegeben.");
      return;
    }
  }
  res.writeHead(200, {
    ...corsHeaders(origin),
    "Content-Type": "image/jpeg",
    "Cache-Control": "private, max-age=86400",
  });
  res.end(r.rows[0].bild);
}

/** Gemeinsamer Zugriffscheck fuer "Gesehen von"/Reaktionen: liefert die
 * Besitzer-ID des Fotos zurueck, wenn nutzerId das Foto sehen darf (Besitzer
 * selbst, oder Freund ohne/mit erlaubter Empfaenger-Einschraenkung), sonst
 * null. Spiegelt die Pruefung aus freundFoto() oben. */
async function pruefeFotoZugriff(nutzerId, fotoId) {
  const foto = await pool.query("SELECT nutzer_id FROM freunde_fotos WHERE id = $1", [fotoId]);
  if (foto.rowCount === 0) return null;
  const ownerId = foto.rows[0].nutzer_id;
  if (ownerId === nutzerId) return ownerId;
  if (!(await pruefeFreundschaft(nutzerId, ownerId)) && !(await pruefeGemeinsameGruppe(nutzerId, ownerId))) return null;
  const empfaenger = await pool.query("SELECT 1 FROM freunde_foto_empfaenger WHERE foto_id = $1", [fotoId]);
  if (empfaenger.rowCount > 0) {
    const erlaubt = await pool.query(
      "SELECT 1 FROM freunde_foto_empfaenger WHERE foto_id = $1 AND empfaenger_id = $2",
      [fotoId, nutzerId]
    );
    if (erlaubt.rowCount === 0) return null;
  }
  return ownerId;
}

async function fotoAngesehenMelden(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const fotoId = String(eingang?.fotoId ?? "").trim();
  if (!nutzerId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const ownerId = await pruefeFotoZugriff(nutzerId, fotoId);
  if (!ownerId) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Zugriff auf dieses Foto.");
    return;
  }
  // Der Besitzer selbst zaehlt nicht als Betrachter.
  if (ownerId !== nutzerId) {
    await pool.query(
      "INSERT INTO freunde_foto_ansichten (foto_id, betrachter_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [fotoId, nutzerId]
    );
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function fotoAnsichtenListe(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const fotoId = query.get("fotoId");
  if (!nutzerId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const foto = await pool.query("SELECT nutzer_id FROM freunde_fotos WHERE id = $1", [fotoId]);
  if (foto.rowCount === 0 || foto.rows[0].nutzer_id !== nutzerId) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Nur der Besitzer des Fotos kann sehen, wer es angesehen hat.");
    return;
  }
  const r = await pool.query(
    `SELECT n.id, n.name, a.gesehen_am
     FROM freunde_foto_ansichten a JOIN freunde_nutzer n ON n.id = a.betrachter_id
     WHERE a.foto_id = $1 ORDER BY a.gesehen_am ASC`,
    [fotoId]
  );
  sendeJson(res, 200, corsHeaders(origin), { ansichten: r.rows });
}

async function fotoEmpfaengerListe(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const fotoId = query.get("fotoId");
  if (!nutzerId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const foto = await pool.query("SELECT nutzer_id FROM freunde_fotos WHERE id = $1", [fotoId]);
  if (foto.rowCount === 0 || foto.rows[0].nutzer_id !== nutzerId) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Nur der Besitzer des Fotos kann die Empfaenger sehen.");
    return;
  }
  const r = await pool.query(
    `SELECT n.id, n.name
     FROM freunde_foto_empfaenger e JOIN freunde_nutzer n ON n.id = e.empfaenger_id
     WHERE e.foto_id = $1 ORDER BY n.name ASC`,
    [fotoId]
  );
  sendeJson(res, 200, corsHeaders(origin), { alle: r.rowCount === 0, empfaenger: r.rows });
}

async function fotoReaktionSetzen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const fotoId = String(eingang?.fotoId ?? "").trim();
  const emoji = String(eingang?.emoji ?? "").trim();
  if (!nutzerId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const ownerId = await pruefeFotoZugriff(nutzerId, fotoId);
  if (!ownerId) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Zugriff auf dieses Foto.");
    return;
  }
  if (!emoji) {
    await pool.query("DELETE FROM freunde_foto_reaktionen WHERE foto_id = $1 AND von_nutzer_id = $2", [fotoId, nutzerId]);
    sendeJson(res, 200, corsHeaders(origin), { ok: true });
    return;
  }
  await pool.query(
    `INSERT INTO freunde_foto_reaktionen (foto_id, von_nutzer_id, emoji) VALUES ($1, $2, $3)
     ON CONFLICT (foto_id, von_nutzer_id) DO UPDATE SET emoji = $3, erstellt_am = now()`,
    [fotoId, nutzerId, emoji]
  );
  if (ownerId !== nutzerId) {
    const nameRow = await pool.query("SELECT name FROM freunde_nutzer WHERE id = $1", [nutzerId]);
    const name = nameRow.rows[0]?.name ?? "Ein Freund";
    await benachrichtigeEinzelnenNutzer(ownerId, "Neue Reaktion", `${name} hat mit ${emoji} auf dein Foto reagiert.`, "/freunde");
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function fotoReaktionenListe(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const fotoId = query.get("fotoId");
  if (!nutzerId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeFotoZugriff(nutzerId, fotoId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Zugriff auf dieses Foto.");
    return;
  }
  const r = await pool.query(
    `SELECT n.id, n.name, r.emoji
     FROM freunde_foto_reaktionen r JOIN freunde_nutzer n ON n.id = r.von_nutzer_id
     WHERE r.foto_id = $1 ORDER BY r.erstellt_am ASC`,
    [fotoId]
  );
  sendeJson(res, 200, corsHeaders(origin), { reaktionen: r.rows });
}

/** Loescht ein eigenes Foto unwiderruflich. freunde_gelesen.foto_id wird
 * per ON DELETE SET NULL automatisch geleert (das gelesene Kapitel bleibt
 * bestehen, nur das Foto dazu verschwindet); Empfaenger-Einschraenkung,
 * Ansichten und Reaktionen werden per ON DELETE CASCADE mitgeloescht. */
async function fotoLoeschen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const fotoId = String(eingang?.fotoId ?? "").trim();
  if (!nutzerId || !fotoId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und fotoId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query("DELETE FROM freunde_fotos WHERE id = $1 AND nutzer_id = $2", [fotoId, nutzerId]);
  if (r.rowCount === 0) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Foto nicht gefunden oder nicht dein eigenes.");
    return;
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function fotoHochladen(req, res, origin) {
  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength > 6_000_000) {
    res.writeHead(413, corsHeaders(origin));
    res.end("Foto zu gross (max. ca. 4 MB).");
    return;
  }
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const osis = String(eingang?.osis ?? "").trim();
  const kapitel = Number(eingang?.kapitel);
  const bildBase64 = String(eingang?.bildBase64 ?? "");
  const benachrichtigen = Boolean(eingang?.benachrichtigen);
  const empfaengerIdsEingang = Array.isArray(eingang?.empfaengerIds)
    ? eingang.empfaengerIds.map((x) => String(x).trim()).filter(Boolean)
    : [];
  if (!nutzerId || !osis || !Number.isInteger(kapitel) || kapitel < 1 || !bildBase64) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, osis, kapitel und bildBase64 sind erforderlich");
    return;
  }
  if (bildBase64.length > 6_000_000) {
    res.writeHead(413, corsHeaders(origin));
    res.end("Foto zu gross (max. ca. 4 MB).");
    return;
  }
  let bild;
  try {
    bild = Buffer.from(bildBase64, "base64");
  } catch {
    bild = Buffer.alloc(0);
  }
  if (!bild.length) {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges Bild");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  const id = randomUUID();
  await pool.query("INSERT INTO freunde_fotos (id, nutzer_id, osis, kapitel, bild) VALUES ($1, $2, $3, $4, $5)", [
    id,
    nutzerId,
    osis,
    kapitel,
    bild,
  ]);
  // Nur an eine Auswahl von Freunden teilen? Nur tatsaechliche Freunde
  // duerfen als Empfaenger eingetragen werden (verhindert Garbage-IDs).
  let empfaengerIds = [];
  if (empfaengerIdsEingang.length > 0) {
    const gueltig = await pool.query(
      "SELECT freund_id FROM freunde_freundschaften WHERE nutzer_id = $1 AND freund_id = ANY($2::uuid[])",
      [nutzerId, empfaengerIdsEingang]
    );
    empfaengerIds = gueltig.rows.map((r) => r.freund_id);
    for (const empfaengerId of empfaengerIds) {
      await pool.query(
        "INSERT INTO freunde_foto_empfaenger (foto_id, empfaenger_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [id, empfaengerId]
      );
    }
  }
  if (benachrichtigen) {
    const nameRow = await pool.query("SELECT name FROM freunde_nutzer WHERE id = $1", [nutzerId]);
    const name = nameRow.rows[0]?.name || "Jemand";
    const titel = "📸 Neues Foto";
    const text = `${name} hat ein Foto zu ${osis} ${kapitel} geteilt.`;
    if (empfaengerIds.length > 0) {
      for (const empfaengerId of empfaengerIds) {
        benachrichtigeEinzelnenNutzer(empfaengerId, titel, text, "/#/freunde").catch((err) =>
          console.error("Benachrichtigung fehlgeschlagen:", err)
        );
      }
    } else {
      benachrichtigeFreunde(nutzerId, titel, text, "/#/freunde").catch((err) =>
        console.error("Benachrichtigung fehlgeschlagen:", err)
      );
    }
  }
  sendeJson(res, 200, corsHeaders(origin), { id });
}

async function benachrichtigeFreunde(nutzerId, titel, text, url) {
  if (!pushAktiv) return;
  const r = await pool.query(
    `SELECT a.nutzer_id, a.endpoint, a.p256dh, a.auth
     FROM freunde_freundschaften f
     JOIN freunde_push_abos a ON a.nutzer_id = f.freund_id
     WHERE f.nutzer_id = $1`,
    [nutzerId]
  );
  const payload = JSON.stringify({ title: titel, body: text, url });
  await Promise.all(
    r.rows.map(async (row) => {
      try {
        await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, payload);
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await pool.query("DELETE FROM freunde_push_abos WHERE nutzer_id = $1 AND endpoint = $2", [row.nutzer_id, row.endpoint]);
        } else {
          console.error("Push-Fehler:", err?.message || err);
        }
      }
    })
  );
}

async function benachrichtigeEinzelnenNutzer(empfaengerId, titel, text, url) {
  if (!pushAktiv) return;
  const r = await pool.query("SELECT endpoint, p256dh, auth FROM freunde_push_abos WHERE nutzer_id = $1", [empfaengerId]);
  const payload = JSON.stringify({ title: titel, body: text, url });
  await Promise.all(
    r.rows.map(async (row) => {
      try {
        await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, payload);
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await pool.query("DELETE FROM freunde_push_abos WHERE nutzer_id = $1 AND endpoint = $2", [empfaengerId, row.endpoint]);
        } else {
          console.error("Push-Fehler:", err?.message || err);
        }
      }
    })
  );
}

const ZEIT_MUSTER = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATUM_MUSTER = /^\d{4}-\d{2}-\d{2}$/;
const NOTIZ_REAKTIONEN = ["🙏", "❤️", "💡", "🙌", "Amen"];

/** Haengt an geteilte Gedanken die Reaktionen (gezaehlt, mit "ich") und die
 * Kommentare an. */
async function notizenAnreichern(notizen, nutzerId) {
  if (notizen.length === 0) return [];
  const ids = notizen.map((n) => n.id);
  const [reaktionen, kommentare] = await Promise.all([
    pool.query(
      `SELECT notiz_id, emoji, COUNT(*)::int AS anzahl, bool_or(von_nutzer_id = $2) AS ich
       FROM freunde_notiz_reaktionen WHERE notiz_id = ANY($1::uuid[])
       GROUP BY notiz_id, emoji`,
      [ids, nutzerId]
    ),
    pool.query(
      `SELECT k.id, k.notiz_id, k.text, k.erstellt_am, k.von_nutzer_id AS von_id, n.name AS von_name
       FROM freunde_notiz_kommentare k JOIN freunde_nutzer n ON n.id = k.von_nutzer_id
       WHERE k.notiz_id = ANY($1::uuid[])
       ORDER BY k.erstellt_am`,
      [ids]
    ),
  ]);
  return notizen.map((n) => ({
    ...n,
    reaktionen: reaktionen.rows.filter((r) => r.notiz_id === n.id).map(({ emoji, anzahl, ich }) => ({ emoji, anzahl, ich })),
    kommentare: kommentare.rows.filter((k) => k.notiz_id === n.id).map(({ notiz_id: _, ...k }) => k),
  }));
}

/** Liefert die Besitzer-ID einer Notiz, wenn der Nutzer sie sehen darf
 * (eigene Notiz, Freund oder gemeinsame Lesegruppe) - sonst null. */
async function notizZugriff(nutzerId, notizId) {
  const r = await pool.query("SELECT nutzer_id, osis, kapitel FROM freunde_notizen WHERE id = $1", [notizId]);
  if (r.rowCount === 0) return null;
  const besitzer = r.rows[0].nutzer_id;
  if (besitzer === nutzerId || (await pruefeFreundschaft(nutzerId, besitzer)) || (await pruefeGemeinsameGruppe(nutzerId, besitzer))) {
    return r.rows[0];
  }
  return null;
}

async function meineNotizen(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  if (!nutzerId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId fehlt");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    "SELECT id, osis, kapitel, text, erstellt_am FROM freunde_notizen WHERE nutzer_id = $1 ORDER BY erstellt_am DESC LIMIT 20",
    [nutzerId]
  );
  sendeJson(res, 200, corsHeaders(origin), { notizen: await notizenAnreichern(r.rows, nutzerId) });
}

async function notizReaktionSetzen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const notizId = String(eingang?.notizId ?? "").trim();
  const emoji = eingang?.emoji === null ? null : String(eingang?.emoji ?? "");
  if (!nutzerId || !notizId || (emoji !== null && !NOTIZ_REAKTIONEN.includes(emoji))) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, notizId und eine erlaubte Reaktion (oder null) sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await notizZugriff(nutzerId, notizId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Zugriff auf diese Notiz");
    return;
  }
  if (emoji === null) {
    await pool.query("DELETE FROM freunde_notiz_reaktionen WHERE notiz_id = $1 AND von_nutzer_id = $2", [notizId, nutzerId]);
  } else {
    await pool.query(
      `INSERT INTO freunde_notiz_reaktionen (notiz_id, von_nutzer_id, emoji) VALUES ($1, $2, $3)
       ON CONFLICT (notiz_id, von_nutzer_id) DO UPDATE SET emoji = EXCLUDED.emoji, erstellt_am = now()`,
      [notizId, nutzerId, emoji]
    );
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function notizKommentieren(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const notizId = String(eingang?.notizId ?? "").trim();
  const text = String(eingang?.text ?? "").trim();
  if (!nutzerId || !notizId || !text || text.length > 500) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, notizId und text (max. 500 Zeichen) sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const notiz = await notizZugriff(nutzerId, notizId);
  if (!notiz) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Zugriff auf diese Notiz");
    return;
  }
  const id = randomUUID();
  await pool.query("INSERT INTO freunde_notiz_kommentare (id, notiz_id, von_nutzer_id, text) VALUES ($1, $2, $3, $4)", [
    id,
    notizId,
    nutzerId,
    text,
  ]);
  if (notiz.nutzer_id !== nutzerId) {
    const n = await pool.query("SELECT name FROM freunde_nutzer WHERE id = $1", [nutzerId]);
    benachrichtigeEinzelnenNutzer(
      notiz.nutzer_id,
      `${n.rows[0]?.name ?? "Jemand"} hat kommentiert`,
      text.length > 80 ? `${text.slice(0, 80)}…` : text,
      "/#/freunde"
    ).catch((err) => console.error("Benachrichtigung fehlgeschlagen:", err));
  }
  sendeJson(res, 200, corsHeaders(origin), { id });
}

/** Wochen-Challenge: Kapitel seit `seit` (Wochenbeginn in der Zeitzone des
 * Clients) fuer den Nutzer und alle seine Freunde. */
async function wochenRangliste(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const seit = new Date(query.get("seit") ?? "");
  if (!nutzerId || Number.isNaN(seit.getTime()) || Date.now() - seit.getTime() > 8 * 86400000) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und seit (Wochenbeginn, max. 8 Tage zurueck) sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  const r = await pool.query(
    `SELECT n.id, n.name, COUNT(g.osis)::int AS kapitel
     FROM freunde_nutzer n
     LEFT JOIN freunde_gelesen g ON g.nutzer_id = n.id AND g.gelesen_am >= $2
     WHERE n.id = $1 OR n.id IN (SELECT freund_id FROM freunde_freundschaften WHERE nutzer_id = $1)
     GROUP BY n.id, n.name
     ORDER BY kapitel DESC, n.name`,
    [nutzerId, seit.toISOString()]
  );
  sendeJson(res, 200, corsHeaders(origin), { rangliste: r.rows });
}

// ---------- Lesegruppe: Gebetsanliegen, Fragen, Vers der Woche ----------

async function gruppeAndereBenachrichtigen(gruppeId, nutzerId, titelFn, text) {
  const r = await pool.query(
    `SELECT g.name AS gruppe, n.name AS von FROM freunde_lesegruppen g, freunde_nutzer n WHERE g.id = $1 AND n.id = $2`,
    [gruppeId, nutzerId]
  );
  const { gruppe, von } = r.rows[0] ?? {};
  const andere = await pool.query("SELECT nutzer_id FROM freunde_lesegruppen_mitglieder WHERE gruppe_id = $1 AND nutzer_id <> $2", [
    gruppeId,
    nutzerId,
  ]);
  for (const row of andere.rows) {
    benachrichtigeEinzelnenNutzer(row.nutzer_id, titelFn(von ?? "Jemand", gruppe ?? "deiner Gruppe"), text, `/#/freunde/gruppen/${gruppeId}`).catch(
      (err) => console.error("Benachrichtigung fehlgeschlagen:", err)
    );
  }
}

/** Liest JSON und prueft Gruppenmitgliedschaft - liefert eingang oder null (Antwort schon gesendet). */
async function gruppenAnfrage(req, res, origin, gruppeIdAus) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return null;
  }
  await stelleSchemaSicher();
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const gruppeId = await gruppeIdAus(eingang);
  if (!nutzerId || !gruppeId || !(await pruefeGruppenMitgliedschaft(nutzerId, gruppeId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Mitglied dieser Gruppe");
    return null;
  }
  return { eingang, nutzerId, gruppeId };
}

function textOk(text, max = 500) {
  return typeof text === "string" && text.trim().length > 0 && text.trim().length <= max;
}

async function gruppeExtras(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const gruppeId = query.get("gruppeId");
  if (!nutzerId || !gruppeId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und gruppeId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeGruppenMitgliedschaft(nutzerId, gruppeId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Mitglied dieser Gruppe");
    return;
  }
  const [gebete, fragen, antworten, gruppe] = await Promise.all([
    pool.query(
      `SELECT g.id, g.von_nutzer_id AS von_id, n.name AS von_name, g.text, g.erstellt_am, g.erhoert_am,
         (SELECT COUNT(*)::int FROM freunde_gruppen_beter b WHERE b.gebet_id = g.id) AS beter_anzahl,
         EXISTS (SELECT 1 FROM freunde_gruppen_beter b WHERE b.gebet_id = g.id AND b.nutzer_id = $2) AS ich_bete
       FROM freunde_gruppen_gebete g JOIN freunde_nutzer n ON n.id = g.von_nutzer_id
       WHERE g.gruppe_id = $1 ORDER BY g.erhoert_am IS NOT NULL, g.erstellt_am DESC LIMIT 50`,
      [gruppeId, nutzerId]
    ),
    pool.query(
      `SELECT f.id, f.von_nutzer_id AS von_id, n.name AS von_name, f.text, f.erstellt_am
       FROM freunde_gruppen_fragen f JOIN freunde_nutzer n ON n.id = f.von_nutzer_id
       WHERE f.gruppe_id = $1 ORDER BY f.erstellt_am DESC LIMIT 30`,
      [gruppeId]
    ),
    pool.query(
      `SELECT a.id, a.frage_id, a.von_nutzer_id AS von_id, n.name AS von_name, a.text, a.erstellt_am
       FROM freunde_gruppen_antworten a JOIN freunde_nutzer n ON n.id = a.von_nutzer_id
       JOIN freunde_gruppen_fragen f ON f.id = a.frage_id
       WHERE f.gruppe_id = $1 ORDER BY a.erstellt_am`,
      [gruppeId]
    ),
    pool.query("SELECT vers_osis, vers_kapitel, vers_von, vers_bis, vers_seit FROM freunde_lesegruppen WHERE id = $1", [gruppeId]),
  ]);
  const v = gruppe.rows[0];
  let vers = null;
  if (v?.vers_osis) {
    const gelernt = await pool.query("SELECT nutzer_id FROM freunde_gruppen_vers_gelernt WHERE gruppe_id = $1 AND seit = $2", [
      gruppeId,
      v.vers_seit,
    ]);
    vers = {
      osis: v.vers_osis,
      kapitel: v.vers_kapitel,
      von: v.vers_von,
      bis: v.vers_bis,
      seit: v.vers_seit,
      gelernt: gelernt.rows.map((r) => r.nutzer_id),
    };
  }
  sendeJson(res, 200, corsHeaders(origin), {
    gebete: gebete.rows,
    fragen: fragen.rows.map((f) => ({
      ...f,
      antworten: antworten.rows.filter((a) => a.frage_id === f.id).map(({ frage_id: _, ...a }) => a),
    })),
    vers,
  });
}

async function gruppeGebetErstellen(req, res, origin) {
  const a = await gruppenAnfrage(req, res, origin, (e) => String(e?.gruppeId ?? "").trim());
  if (!a) return;
  if (!textOk(a.eingang?.text)) {
    res.writeHead(400, corsHeaders(origin));
    res.end("text (max. 500 Zeichen) ist erforderlich");
    return;
  }
  const id = randomUUID();
  const text = a.eingang.text.trim();
  await pool.query("INSERT INTO freunde_gruppen_gebete (id, gruppe_id, von_nutzer_id, text) VALUES ($1, $2, $3, $4)", [
    id,
    a.gruppeId,
    a.nutzerId,
    text,
  ]);
  gruppeAndereBenachrichtigen(a.gruppeId, a.nutzerId, (von) => `${von} bittet um Gebet`, text.length > 80 ? `${text.slice(0, 80)}…` : text);
  sendeJson(res, 200, corsHeaders(origin), { id });
}

async function gebetGruppe(gebetId) {
  const r = await pool.query("SELECT gruppe_id, von_nutzer_id FROM freunde_gruppen_gebete WHERE id = $1", [gebetId]);
  return r.rows[0] ?? null;
}

async function gruppeGebetBeten(req, res, origin) {
  let gebet = null;
  const a = await gruppenAnfrage(req, res, origin, async (e) => {
    gebet = await gebetGruppe(String(e?.gebetId ?? ""));
    return gebet?.gruppe_id ?? null;
  });
  if (!a) return;
  const gebetId = String(a.eingang.gebetId);
  if (a.eingang?.an === false) {
    await pool.query("DELETE FROM freunde_gruppen_beter WHERE gebet_id = $1 AND nutzer_id = $2", [gebetId, a.nutzerId]);
  } else {
    const r = await pool.query("INSERT INTO freunde_gruppen_beter (gebet_id, nutzer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [
      gebetId,
      a.nutzerId,
    ]);
    if (r.rowCount > 0 && gebet.von_nutzer_id !== a.nutzerId) {
      const n = await pool.query("SELECT name FROM freunde_nutzer WHERE id = $1", [a.nutzerId]);
      benachrichtigeEinzelnenNutzer(gebet.von_nutzer_id, `${n.rows[0]?.name ?? "Jemand"} betet für dich`, "Für dein Anliegen in der Lesegruppe.", `/#/freunde/gruppen/${a.gruppeId}`).catch(
        (err) => console.error("Benachrichtigung fehlgeschlagen:", err)
      );
    }
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function gruppeGebetErhoert(req, res, origin) {
  let gebet = null;
  const a = await gruppenAnfrage(req, res, origin, async (e) => {
    gebet = await gebetGruppe(String(e?.gebetId ?? ""));
    return gebet?.gruppe_id ?? null;
  });
  if (!a) return;
  if (gebet.von_nutzer_id !== a.nutzerId) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Nur wer das Anliegen geteilt hat, kann es als erhört markieren");
    return;
  }
  await pool.query("UPDATE freunde_gruppen_gebete SET erhoert_am = CASE WHEN erhoert_am IS NULL THEN now() ELSE NULL END WHERE id = $1", [
    String(a.eingang.gebetId),
  ]);
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function gruppeFrageErstellen(req, res, origin) {
  const a = await gruppenAnfrage(req, res, origin, (e) => String(e?.gruppeId ?? "").trim());
  if (!a) return;
  if (!textOk(a.eingang?.text)) {
    res.writeHead(400, corsHeaders(origin));
    res.end("text (max. 500 Zeichen) ist erforderlich");
    return;
  }
  const id = randomUUID();
  const text = a.eingang.text.trim();
  await pool.query("INSERT INTO freunde_gruppen_fragen (id, gruppe_id, von_nutzer_id, text) VALUES ($1, $2, $3, $4)", [
    id,
    a.gruppeId,
    a.nutzerId,
    text,
  ]);
  gruppeAndereBenachrichtigen(a.gruppeId, a.nutzerId, (von, gruppe) => `${von} fragt in „${gruppe}“`, text.length > 80 ? `${text.slice(0, 80)}…` : text);
  sendeJson(res, 200, corsHeaders(origin), { id });
}

async function gruppeAntworten(req, res, origin) {
  let frage = null;
  const a = await gruppenAnfrage(req, res, origin, async (e) => {
    const r = await pool.query("SELECT gruppe_id, von_nutzer_id FROM freunde_gruppen_fragen WHERE id = $1", [String(e?.frageId ?? "")]);
    frage = r.rows[0] ?? null;
    return frage?.gruppe_id ?? null;
  });
  if (!a) return;
  if (!textOk(a.eingang?.text)) {
    res.writeHead(400, corsHeaders(origin));
    res.end("text (max. 500 Zeichen) ist erforderlich");
    return;
  }
  const id = randomUUID();
  const text = a.eingang.text.trim();
  await pool.query("INSERT INTO freunde_gruppen_antworten (id, frage_id, von_nutzer_id, text) VALUES ($1, $2, $3, $4)", [
    id,
    String(a.eingang.frageId),
    a.nutzerId,
    text,
  ]);
  if (frage.von_nutzer_id !== a.nutzerId) {
    const n = await pool.query("SELECT name FROM freunde_nutzer WHERE id = $1", [a.nutzerId]);
    benachrichtigeEinzelnenNutzer(frage.von_nutzer_id, `${n.rows[0]?.name ?? "Jemand"} hat geantwortet`, text.length > 80 ? `${text.slice(0, 80)}…` : text, `/#/freunde/gruppen/${a.gruppeId}`).catch(
      (err) => console.error("Benachrichtigung fehlgeschlagen:", err)
    );
  }
  sendeJson(res, 200, corsHeaders(origin), { id });
}

async function gruppeEintragLoeschen(req, res, origin) {
  let besitzer = null;
  let tabelle = null;
  const a = await gruppenAnfrage(req, res, origin, async (e) => {
    tabelle = e?.typ === "gebet" ? "freunde_gruppen_gebete" : e?.typ === "frage" ? "freunde_gruppen_fragen" : null;
    if (!tabelle) return null;
    const r = await pool.query(`SELECT gruppe_id, von_nutzer_id FROM ${tabelle} WHERE id = $1`, [String(e?.id ?? "")]);
    besitzer = r.rows[0]?.von_nutzer_id ?? null;
    return r.rows[0]?.gruppe_id ?? null;
  });
  if (!a) return;
  if (besitzer !== a.nutzerId) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Nur eigene Einträge können gelöscht werden");
    return;
  }
  await pool.query(`DELETE FROM ${tabelle} WHERE id = $1`, [String(a.eingang.id)]);
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function gruppeVersSetzen(req, res, origin) {
  const a = await gruppenAnfrage(req, res, origin, (e) => String(e?.gruppeId ?? "").trim());
  if (!a) return;
  const { osis, kapitel, von, bis, seit, versText } = a.eingang ?? {};
  const zahl = (n) => Number.isInteger(n) && n > 0 && n < 200;
  if (!/^[0-9A-Z]{3}$/.test(String(osis)) || !zahl(kapitel) || !zahl(von) || !zahl(bis) || bis < von || !DATUM_MUSTER.test(String(seit))) {
    res.writeHead(400, corsHeaders(origin));
    res.end("osis, kapitel, von, bis und seit (YYYY-MM-DD) sind erforderlich");
    return;
  }
  await pool.query(
    "UPDATE freunde_lesegruppen SET vers_osis = $2, vers_kapitel = $3, vers_von = $4, vers_bis = $5, vers_seit = $6 WHERE id = $1",
    [a.gruppeId, osis, kapitel, von, bis, `${seit}-${randomUUID().slice(0, 8)}`]
  );
  const hinweis = typeof versText === "string" ? versText.slice(0, 80) : "";
  gruppeAndereBenachrichtigen(a.gruppeId, a.nutzerId, (_, gruppe) => `Neuer Vers der Woche in „${gruppe}“`, hinweis || "Lernt ihn gemeinsam!");
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function gruppeVersGelernt(req, res, origin) {
  const a = await gruppenAnfrage(req, res, origin, (e) => String(e?.gruppeId ?? "").trim());
  if (!a) return;
  const g = await pool.query("SELECT vers_seit FROM freunde_lesegruppen WHERE id = $1", [a.gruppeId]);
  const seit = g.rows[0]?.vers_seit;
  if (!seit) {
    res.writeHead(400, corsHeaders(origin));
    res.end("Diese Gruppe hat gerade keinen Vers der Woche");
    return;
  }
  if (a.eingang?.gelernt === false) {
    await pool.query("DELETE FROM freunde_gruppen_vers_gelernt WHERE gruppe_id = $1 AND nutzer_id = $2 AND seit = $3", [a.gruppeId, a.nutzerId, seit]);
  } else {
    await pool.query("INSERT INTO freunde_gruppen_vers_gelernt (gruppe_id, nutzer_id, seit) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [
      a.gruppeId,
      a.nutzerId,
      seit,
    ]);
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

/** Gemeinsamer Leseplan einer Lesegruppe (planId = id aus der App, null = beenden). */
async function lesegruppePlanSetzen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const gruppeId = String(eingang?.gruppeId ?? "").trim();
  const planId = eingang?.planId === null ? null : String(eingang?.planId ?? "").trim();
  const start = String(eingang?.start ?? "");
  const planTitel = String(eingang?.planTitel ?? "").slice(0, 80);
  if (!nutzerId || !gruppeId || (planId !== null && (!/^[a-z0-9-]{1,40}$/.test(planId) || !DATUM_MUSTER.test(start)))) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, gruppeId und planId (oder null) mit start (YYYY-MM-DD) sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeGruppenMitgliedschaft(nutzerId, gruppeId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Kein Mitglied dieser Gruppe");
    return;
  }
  await pool.query("UPDATE freunde_lesegruppen SET plan_id = $2, plan_start = $3 WHERE id = $1", [
    gruppeId,
    planId,
    planId === null ? null : start,
  ]);
  if (planId !== null) {
    const info = await pool.query(
      `SELECT g.name AS gruppe, n.name AS von FROM freunde_lesegruppen g, freunde_nutzer n WHERE g.id = $1 AND n.id = $2`,
      [gruppeId, nutzerId]
    );
    const andere = await pool.query("SELECT nutzer_id FROM freunde_lesegruppen_mitglieder WHERE gruppe_id = $1 AND nutzer_id <> $2", [
      gruppeId,
      nutzerId,
    ]);
    const { gruppe, von } = info.rows[0] ?? {};
    for (const row of andere.rows) {
      benachrichtigeEinzelnenNutzer(
        row.nutzer_id,
        `Neuer Leseplan in „${gruppe ?? "deiner Gruppe"}“`,
        `${von ?? "Jemand"} hat „${planTitel || "einen Leseplan"}“ gestartet – lest gemeinsam!`,
        `/#/freunde/gruppen/${gruppeId}`
      ).catch((err) => console.error("Benachrichtigung fehlgeschlagen:", err));
    }
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

function istGueltigeZeitzone(tz) {
  try {
    new Intl.DateTimeFormat("de-DE", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Taegliche Lese-Erinnerung: Uhrzeit (HH:MM, lokale Zeit des Nutzers) oder
 * null zum Abschalten. Liegt die Uhrzeit heute schon hinter uns, gilt der
 * heutige Tag als erledigt - sonst kaeme die Erinnerung direkt beim
 * Einschalten. */
async function erinnerungSetzen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const zeit = eingang?.zeit === null ? null : String(eingang?.zeit ?? "").trim();
  const zeitzone = String(eingang?.zeitzone ?? "").trim();
  if (!nutzerId || (zeit !== null && !ZEIT_MUSTER.test(zeit)) || (zeit !== null && !istGueltigeZeitzone(zeitzone))) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, zeit (HH:MM oder null) und eine gueltige zeitzone sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  if (zeit === null) {
    await pool.query("UPDATE freunde_nutzer SET erinnerung_zeit = NULL WHERE id = $1", [nutzerId]);
  } else {
    await pool.query(
      `UPDATE freunde_nutzer SET erinnerung_zeit = $2, erinnerung_zeitzone = $3,
         erinnerung_gesendet_datum = CASE
           WHEN to_char(now() AT TIME ZONE $3, 'HH24:MI') >= $2 THEN to_char(now() AT TIME ZONE $3, 'YYYY-MM-DD')
           ELSE NULL END
       WHERE id = $1`,
      [nutzerId, zeit, zeitzone]
    );
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

/** Laeuft jede Minute: wer seine Erinnerungszeit erreicht hat, heute noch
 * keine Erinnerung bekam und heute noch kein Kapitel abgehakt hat, bekommt
 * einen Push. Der Tag wird vor dem Senden markiert, damit es nie doppelt
 * kommt. */
async function erinnerungenPruefen() {
  if (!pool || !pushAktiv) return;
  await stelleSchemaSicher();
  const r = await pool.query(
    `UPDATE freunde_nutzer SET erinnerung_gesendet_datum = to_char(now() AT TIME ZONE erinnerung_zeitzone, 'YYYY-MM-DD')
     WHERE erinnerung_zeit IS NOT NULL
       AND to_char(now() AT TIME ZONE erinnerung_zeitzone, 'HH24:MI') >= erinnerung_zeit
       AND erinnerung_gesendet_datum IS DISTINCT FROM to_char(now() AT TIME ZONE erinnerung_zeitzone, 'YYYY-MM-DD')
       AND (zuletzt_gelesen_am IS NULL
            OR to_char(zuletzt_gelesen_am AT TIME ZONE erinnerung_zeitzone, 'YYYY-MM-DD')
               < to_char(now() AT TIME ZONE erinnerung_zeitzone, 'YYYY-MM-DD'))
     RETURNING id, streak_tage`
  );
  for (const row of r.rows) {
    const serie = Number(row.streak_tage);
    const text =
      serie > 0
        ? `Heute noch nicht gelesen – deine Serie: ${serie} ${serie === 1 ? "Tag" : "Tage"}. Bleib dran!`
        : "Heute noch nicht gelesen – nimm dir ein paar Minuten für Gottes Wort.";
    benachrichtigeEinzelnenNutzer(row.id, "Zeit für deine Bibel", text, "/#/lesen").catch((err) =>
      console.error("Erinnerung fehlgeschlagen:", err)
    );
  }
}

async function vapidPublicKeyAbrufen(res, origin) {
  sendeJson(res, 200, corsHeaders(origin), { key: VAPID_OEFFENTLICH, aktiv: pushAktiv });
}

async function pushAboSpeichern(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const sub = eingang?.subscription;
  const endpoint = String(sub?.endpoint ?? "").trim();
  const p256dh = String(sub?.keys?.p256dh ?? "").trim();
  const auth = String(sub?.keys?.auth ?? "").trim();
  if (!nutzerId || !endpoint || !p256dh || !auth) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und ein gueltiges subscription-Objekt sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  await pool.query(
    `INSERT INTO freunde_push_abos (nutzer_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)
     ON CONFLICT (nutzer_id, endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
    [nutzerId, endpoint, p256dh, auth]
  );
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function freundNotizen(res, origin, query) {
  const nutzerId = query.get("nutzerId");
  const freundId = query.get("freundId");
  if (!nutzerId || !freundId) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId und freundId sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeFreundschaft(nutzerId, freundId))) {
    res.writeHead(403, corsHeaders(origin));
    res.end("Keine Freundschaft - kein Zugriff.");
    return;
  }
  const r = await pool.query(
    "SELECT id, osis, kapitel, text, erstellt_am FROM freunde_notizen WHERE nutzer_id = $1 ORDER BY erstellt_am DESC LIMIT 200",
    [freundId]
  );
  sendeJson(res, 200, corsHeaders(origin), { notizen: await notizenAnreichern(r.rows, nutzerId) });
}

async function kapitelGelesenSetzen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const osis = String(eingang?.osis ?? "").trim();
  const kapitel = Number(eingang?.kapitel);
  const gelesen = Boolean(eingang?.gelesen);
  const fotoId = eingang?.fotoId ? String(eingang.fotoId).trim() : null;
  const datum = DATUM_MUSTER.test(String(eingang?.datum ?? "")) ? String(eingang.datum) : null;
  if (!nutzerId || !osis || !Number.isInteger(kapitel) || kapitel < 1) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, osis und kapitel sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  if (gelesen) {
    await pool.query(
      `INSERT INTO freunde_gelesen (nutzer_id, osis, kapitel, foto_id) VALUES ($1, $2, $3, $4)
       ON CONFLICT (nutzer_id, osis, kapitel) DO UPDATE SET foto_id = EXCLUDED.foto_id, gelesen_am = now()`,
      [nutzerId, osis, kapitel, fotoId]
    );
    await pool.query("UPDATE freunde_nutzer SET zuletzt_gelesen_am = now() WHERE id = $1", [nutzerId]);
    // Lokales Datum des Geraets - fuer gemeinsame Serien mit Freunden
    if (datum) {
      await pool.query("INSERT INTO freunde_lesetage (nutzer_id, datum) VALUES ($1, $2) ON CONFLICT DO NOTHING", [nutzerId, datum]);
    }
  } else {
    await pool.query("DELETE FROM freunde_gelesen WHERE nutzer_id = $1 AND osis = $2 AND kapitel = $3", [nutzerId, osis, kapitel]);
  }
  sendeJson(res, 200, corsHeaders(origin), { ok: true });
}

async function notizErstellen(req, res, origin) {
  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nutzerId = String(eingang?.nutzerId ?? "").trim();
  const osis = String(eingang?.osis ?? "").trim();
  const kapitel = Number(eingang?.kapitel);
  const text = String(eingang?.text ?? "").trim();
  if (!nutzerId || !osis || !Number.isInteger(kapitel) || kapitel < 1 || !text || text.length > 2000) {
    res.writeHead(400, corsHeaders(origin));
    res.end("nutzerId, osis, kapitel und text (max. 2000 Zeichen) sind erforderlich");
    return;
  }
  await stelleSchemaSicher();
  if (!(await pruefeNutzerExistiert(nutzerId))) {
    res.writeHead(404, corsHeaders(origin));
    res.end("Unbekannter Nutzer");
    return;
  }
  const id = randomUUID();
  await pool.query("INSERT INTO freunde_notizen (id, nutzer_id, osis, kapitel, text) VALUES ($1, $2, $3, $4, $5)", [
    id,
    nutzerId,
    osis,
    kapitel,
    text,
  ]);
  sendeJson(res, 200, corsHeaders(origin), { id });
}

async function freundeRouten(req, res, origin, pathname, query) {
  if (!pool) {
    sendeJson(res, 500, corsHeaders(origin), { error: "Keine Datenbank verbunden (DATABASE_URL-Umgebungsvariable fehlt in Coolify)." });
    return;
  }
  const unterpfad = pathname.slice("/api/freunde".length);
  if (unterpfad === "/konto" && req.method === "POST") return kontoErstellen(req, res, origin);
  if (unterpfad === "/verbinden" && req.method === "POST") return mitFreundVerbinden(req, res, origin);
  if (unterpfad === "/liste" && req.method === "GET") return freundeListe(res, origin, query);
  if (unterpfad === "/streak-melden" && req.method === "POST") return streakMelden(req, res, origin);
  if (unterpfad === "/lesegruppe-erstellen" && req.method === "POST") return lesegruppeErstellen(req, res, origin);
  if (unterpfad === "/lesegruppen" && req.method === "GET") return lesegruppenListe(res, origin, query);
  if (unterpfad === "/lesegruppe" && req.method === "GET") return lesegruppeDetails(res, origin, query);
  if (unterpfad === "/lesegruppe-mitglied" && req.method === "POST") return lesegruppeMitgliedHinzufuegen(req, res, origin);
  if (unterpfad === "/lesegruppe-verlassen" && req.method === "POST") return lesegruppeVerlassen(req, res, origin);
  if (unterpfad === "/fortschritt" && req.method === "GET") return freundFortschritt(res, origin, query);
  if (unterpfad === "/freunde-fotos" && req.method === "GET") return freundeFotosListe(res, origin, query);
  if (unterpfad === "/mein-fortschritt" && req.method === "GET") return meinFortschritt(res, origin, query);
  if (unterpfad === "/mein-foto" && req.method === "GET") return meinFoto(res, origin, query);
  if (unterpfad === "/notizen" && req.method === "GET") return freundNotizen(res, origin, query);
  if (unterpfad === "/kapitel-gelesen" && req.method === "POST") return kapitelGelesenSetzen(req, res, origin);
  if (unterpfad === "/notiz" && req.method === "POST") return notizErstellen(req, res, origin);
  if (unterpfad === "/foto" && req.method === "POST") return fotoHochladen(req, res, origin);
  if (unterpfad === "/foto" && req.method === "GET") return freundFoto(res, origin, query);
  if (unterpfad === "/foto-angesehen" && req.method === "POST") return fotoAngesehenMelden(req, res, origin);
  if (unterpfad === "/foto-ansichten" && req.method === "GET") return fotoAnsichtenListe(res, origin, query);
  if (unterpfad === "/foto-empfaenger-liste" && req.method === "GET") return fotoEmpfaengerListe(res, origin, query);
  if (unterpfad === "/foto-reaktion" && req.method === "POST") return fotoReaktionSetzen(req, res, origin);
  if (unterpfad === "/foto-reaktionen" && req.method === "GET") return fotoReaktionenListe(res, origin, query);
  if (unterpfad === "/foto-loeschen" && req.method === "POST") return fotoLoeschen(req, res, origin);
  if (unterpfad === "/vapid-public-key" && req.method === "GET") return vapidPublicKeyAbrufen(res, origin);
  if (unterpfad === "/push-abo" && req.method === "POST") return pushAboSpeichern(req, res, origin);
  if (unterpfad === "/erinnerung" && req.method === "POST") return erinnerungSetzen(req, res, origin);
  if (unterpfad === "/meine-notizen" && req.method === "GET") return meineNotizen(res, origin, query);
  if (unterpfad === "/notiz-reaktion" && req.method === "POST") return notizReaktionSetzen(req, res, origin);
  if (unterpfad === "/notiz-kommentar" && req.method === "POST") return notizKommentieren(req, res, origin);
  if (unterpfad === "/wochen-rangliste" && req.method === "GET") return wochenRangliste(res, origin, query);
  if (unterpfad === "/lesegruppe-plan" && req.method === "POST") return lesegruppePlanSetzen(req, res, origin);
  if (unterpfad === "/gruppe-extras" && req.method === "GET") return gruppeExtras(res, origin, query);
  if (unterpfad === "/gruppe-gebet" && req.method === "POST") return gruppeGebetErstellen(req, res, origin);
  if (unterpfad === "/gruppe-gebet-beten" && req.method === "POST") return gruppeGebetBeten(req, res, origin);
  if (unterpfad === "/gruppe-gebet-erhoert" && req.method === "POST") return gruppeGebetErhoert(req, res, origin);
  if (unterpfad === "/gruppe-frage" && req.method === "POST") return gruppeFrageErstellen(req, res, origin);
  if (unterpfad === "/gruppe-antwort" && req.method === "POST") return gruppeAntworten(req, res, origin);
  if (unterpfad === "/gruppe-eintrag-loeschen" && req.method === "POST") return gruppeEintragLoeschen(req, res, origin);
  if (unterpfad === "/gruppe-vers" && req.method === "POST") return gruppeVersSetzen(req, res, origin);
  if (unterpfad === "/gruppe-vers-gelernt" && req.method === "POST") return gruppeVersGelernt(req, res, origin);
  if (unterpfad === "/suche" && req.method === "GET") return freundeSuchen(res, origin, query);
  if (unterpfad === "/anfrage" && req.method === "POST") return anfrageSenden(req, res, origin);
  if (unterpfad === "/anfragen" && req.method === "GET") return anfrageListe(res, origin, query);
  if (unterpfad === "/anfrage-annehmen" && req.method === "POST") return anfrageEntscheiden(req, res, origin, true);
  if (unterpfad === "/anfrage-ablehnen" && req.method === "POST") return anfrageEntscheiden(req, res, origin, false);
  res.writeHead(404, corsHeaders(origin));
  res.end("Nicht gefunden");
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket.remoteAddress || "unbekannt";
}

function corsHeaders(origin) {
  const erlaubt = ERLAUBTE_URSPRUENGE.includes(origin);
  return {
    "Access-Control-Allow-Origin": erlaubt ? origin : "null",
    Vary: "Origin",
  };
}

async function leseJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function sendeJson(res, status, headers, daten) {
  res.writeHead(status, { ...headers, "Content-Type": "application/json" });
  res.end(JSON.stringify(daten));
}

async function anthropicProxy(req, res, origin) {
  if (!process.env.ANTHROPIC_API_KEY) {
    sendeJson(res, 500, corsHeaders(origin), { error: "Kein ANTHROPIC_API_KEY gesetzt (Coolify-Umgebungsvariable)." });
    return;
  }

  let eingang;
  try {
    eingang = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }
  const nachrichten = Array.isArray(eingang?.messages) ? eingang.messages : [];
  const textLaenge =
    String(eingang?.system ?? "").length +
    nachrichten.reduce((n, m) => n + (typeof m?.content === "string" ? m.content.length : 1e9), 0);
  if (
    !nachrichten.length ||
    nachrichten.length > MAX_NACHRICHTEN ||
    textLaenge > MAX_ZEICHEN ||
    nachrichten.some((m) => m?.role !== "user" && m?.role !== "assistant")
  ) {
    res.writeHead(400, corsHeaders(origin));
    res.end("Anfrage zu gross oder ungueltig");
    return;
  }

  const body = JSON.stringify({
    model: ERLAUBTE_MODELLE.includes(eingang.model) ? eingang.model : ERLAUBTE_MODELLE[0],
    max_tokens: Math.min(Number(eingang.max_tokens) || MAX_TOKENS, MAX_TOKENS),
    // Kein "temperature" mitschicken - Anthropic lehnt das fuer neuere Modelle
    // wie claude-sonnet-5 als "deprecated for this model" ab.
    system: String(eingang.system ?? ""),
    messages: nachrichten.map((m) => ({ role: m.role, content: m.content })),
  });

  const antwort = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body,
  });
  res.writeHead(antwort.status, {
    ...corsHeaders(origin),
    "Content-Type": antwort.headers.get("content-type") || "application/json",
  });
  res.end(Buffer.from(await antwort.arrayBuffer()));
}

async function elevenlabsProxy(req, res, origin) {
  let payload;
  try {
    payload = await leseJson(req);
  } catch {
    res.writeHead(400, corsHeaders(origin));
    res.end("Ungueltiges JSON");
    return;
  }

  const { voiceId, text, modelId, voiceSettings } = payload || {};
  // Eigener Schluessel des Nutzers hat Vorrang; ohne eigenen Schluessel auf
  // den gemeinsamen, hier als Umgebungsvariable hinterlegten Zugang zurueckfallen.
  const apiKey = payload?.apiKey || process.env.ELEVENLABS_API_KEY;
  if (!apiKey || !voiceId || !text) {
    res.writeHead(400, corsHeaders(origin));
    res.end("apiKey (oder gemeinsamer Zugang), voiceId und text sind erforderlich");
    return;
  }

  const antwort = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: modelId || "eleven_multilingual_v2",
      voice_settings: voiceSettings || { stability: 0.5, similarity_boost: 0.75 },
    }),
  });
  res.writeHead(antwort.status, {
    ...corsHeaders(origin),
    "Content-Type": antwort.headers.get("content-type") || "application/octet-stream",
  });
  res.end(Buffer.from(await antwort.arrayBuffer()));
}

async function elevenlabsVoicesProxy(req, res, origin) {
  if (!process.env.ELEVENLABS_API_KEY) {
    sendeJson(res, 500, corsHeaders(origin), { error: "Kein ELEVENLABS_API_KEY gesetzt (Coolify-Umgebungsvariable)." });
    return;
  }
  const antwort = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY },
  });
  res.writeHead(antwort.status, {
    ...corsHeaders(origin),
    "Content-Type": antwort.headers.get("content-type") || "application/json",
  });
  res.end(Buffer.from(await antwort.arrayBuffer()));
}

const MIME_TYPEN = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".db": "application/octet-stream",
};

async function sendeStatisch(req, res, pathname) {
  // HashRouter: nur "/" muss auf index.html fallen, alles andere ist ein
  // echter Dateipfad unter dist/ oder existiert nicht.
  const relativ = pathname === "/" ? "/index.html" : pathname;
  const dateipfad = path.normalize(path.join(DIST_DIR, relativ));
  if (!dateipfad.startsWith(DIST_DIR)) {
    res.writeHead(400);
    res.end("Ungueltiger Pfad");
    return;
  }
  try {
    const info = await stat(dateipfad);
    if (!info.isFile()) throw new Error("kein File");
    const ext = path.extname(dateipfad).toLowerCase();
    // Vite hasht nur Dateien unter /assets/ nach Inhalt (neuer Build = neuer
    // Dateiname), die duerfen also unbegrenzt gecacht werden. Alles andere
    // (allen voran index.html und der Service-Worker) behaelt bei jedem
    // Deploy denselben Dateinamen - ohne "no-cache" liefert eine installierte
    // PWA sonst nach einem Deploy ein gecachtes index.html mit Verweisen auf
    // bereits geloeschte alte Asset-Hashes aus, was zu einem leeren weissen
    // Bildschirm fuehrt.
    const cacheControl = relativ.startsWith("/assets/")
      ? "public, max-age=31536000, immutable"
      : "no-cache";
    res.writeHead(200, {
      "Content-Type": MIME_TYPEN[ext] || "application/octet-stream",
      "Content-Length": info.size,
      "Cache-Control": cacheControl,
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(dateipfad).pipe(res);
  } catch {
    res.writeHead(404);
    res.end("Nicht gefunden");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const { pathname } = url;
    const origin = req.headers.origin || "";

    if (pathname === "/api" || pathname.startsWith("/api/")) {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          ...corsHeaders(origin),
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        });
        res.end();
        return;
      }
      if (pathname.startsWith("/api/freunde/")) {
        if (zuVieleAnfragen(clientIp(req), "freunde", LIMIT_FREUNDE_PRO_MINUTE)) {
          res.writeHead(429, corsHeaders(origin));
          res.end("Zu viele Anfragen - bitte kurz warten");
          return;
        }
        try {
          return await freundeRouten(req, res, origin, pathname, url.searchParams);
        } catch (err) {
          console.error("Freunde-API-Fehler:", err);
          if (!res.headersSent) sendeJson(res, 500, corsHeaders(origin), { error: "Serverfehler bei der Freunde-Funktion." });
          return;
        }
      }

      if (zuVieleAnfragen(clientIp(req))) {
        res.writeHead(429, corsHeaders(origin));
        res.end("Zu viele Anfragen - bitte kurz warten");
        return;
      }

      if (req.method !== "POST") {
        res.writeHead(405, corsHeaders(origin));
        res.end("Nur POST erlaubt");
        return;
      }
      if (pathname === "/api/elevenlabs-tts") return await elevenlabsProxy(req, res, origin);
      if (pathname === "/api/elevenlabs-voices") return await elevenlabsVoicesProxy(req, res, origin);
      if (pathname === "/api") return await anthropicProxy(req, res, origin);
      res.writeHead(404, corsHeaders(origin));
      res.end("Nicht gefunden");
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405);
      res.end("Methode nicht erlaubt");
      return;
    }
    await sendeStatisch(req, res, pathname);
  } catch (err) {
    console.error("Serverfehler:", err);
    if (!res.headersSent) {
      res.writeHead(500);
      res.end("Serverfehler");
    }
  }
});

if (pool && pushAktiv) {
  setInterval(() => {
    erinnerungenPruefen().catch((err) => console.error("Erinnerungs-Pruefung fehlgeschlagen:", err));
  }, 60_000);
}

server.listen(PORT, () => {
  console.log(`Amibel-Server laeuft auf Port ${PORT}`);
});
