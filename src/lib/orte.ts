/** Biblische Orte mit ungefaehren Koordinaten und heutiger Lage. Bei
 * Gegenden (Galilaea, Moab ...) liegt der Punkt grob in der Mitte; wo der
 * genaue Ort unsicher ist, steht das in `heute`. */
export interface Ort {
  id: string;
  name: string;
  varianten: string[];
  lat: number;
  lon: number;
  heute: string;
  gegend?: boolean;
}

const o = (id: string, name: string, varianten: string[], lat: number, lon: number, heute: string, gegend = false): Ort => ({
  id,
  name,
  varianten,
  lat,
  lon,
  heute,
  gegend,
});

export const ORTE: Ort[] = [
  // Israel / Palaestina
  o("jerusalem", "Jerusalem", ["Jerusalem"], 31.778, 35.235, "Jerusalem, Israel"),
  o("bethlehem", "Bethlehem", ["Bethlehem"], 31.705, 35.2, "Bethlehem, Westjordanland"),
  o("nazareth", "Nazareth", ["Nazareth", "Nazaret"], 32.699, 35.303, "Nazareth, Israel"),
  o("kapernaum", "Kapernaum", ["Kapernaum"], 32.881, 35.575, "Ausgrabungen am Nordufer des Sees Genezareth, Israel"),
  o("bethanien", "Bethanien", ["Bethanien"], 31.771, 35.261, "al-Eizariya bei Jerusalem"),
  o("bethphage", "Bethphage", ["Bethphage"], 31.776, 35.254, "Am Ölberg, Jerusalem"),
  o("oelberg", "Ölberg", ["Ölberg", "Ölberges", "Ölbergs"], 31.779, 35.244, "Östlich der Altstadt von Jerusalem"),
  o("gethsemane", "Gethsemane", ["Gethsemane", "Gethsemaneh"], 31.779, 35.24, "Am Fuß des Ölbergs, Jerusalem"),
  o("golgatha", "Golgatha", ["Golgatha"], 31.778, 35.229, "Vermutlich unter der Grabeskirche, Jerusalem"),
  o("emmaus", "Emmaus", ["Emmaus"], 31.84, 34.99, "Lage unsicher, westlich von Jerusalem"),
  o("jericho", "Jericho", ["Jericho"], 31.871, 35.444, "Jericho, Westjordanland – eine der ältesten Städte der Welt"),
  o("jordan", "Jordan", ["Jordan", "Jordans"], 31.837, 35.55, "Fluss zwischen Israel und Jordanien"),
  o("galilaea", "Galiläa", ["Galiläa", "Galiläas"], 32.8, 35.4, "Norden Israels", true),
  o("see", "See Genezareth", ["Genezareth", "Tiberias"], 32.82, 35.59, "See Genezareth, Israel"),
  o("kana", "Kana", ["Kana"], 32.75, 35.34, "Vermutlich Kafr Kanna, Israel"),
  o("nain", "Nain", ["Nain"], 32.63, 35.35, "Nein, Israel"),
  o("bethsaida", "Bethsaida", ["Bethsaida"], 32.91, 35.63, "Nordufer des Sees Genezareth, Israel"),
  o("samaria", "Samaria", ["Samaria", "Samarien"], 32.276, 35.197, "Sebastia, Westjordanland"),
  o("judaea", "Judäa", ["Judäa", "Judäas"], 31.6, 35.1, "Süden des Westjordanlands/Israels", true),
  o("caesarea", "Cäsarea", ["Cäsarea"], 32.5, 34.89, "Caesarea, Mittelmeerküste Israels"),
  o("joppe", "Joppe", ["Joppe", "Japho"], 32.054, 34.752, "Jaffa, Tel Aviv"),
  o("arimathia", "Arimathäa", ["Arimathia", "Arimathäa"], 32.03, 35.0, "Lage unsicher, nordwestlich von Jerusalem"),
  o("hebron", "Hebron", ["Hebron"], 31.53, 35.1, "Hebron, Westjordanland"),
  o("mamre", "Mamre", ["Mamre"], 31.56, 35.11, "Bei Hebron"),
  o("beerseba", "Beer-Seba", ["Beer-Seba", "Beerseba", "Berseba"], 31.25, 34.79, "Be'er Scheva, Israel"),
  o("sichem", "Sichem", ["Sichem"], 32.21, 35.28, "Bei Nablus, Westjordanland"),
  o("bethel", "Bethel", ["Beth-El", "Bethel"], 31.93, 35.22, "Vermutlich Beitin, Westjordanland"),
  o("silo", "Silo", ["Silo"], 32.05, 35.29, "Khirbet Seilun, Westjordanland"),
  o("gibeon", "Gibeon", ["Gibeon"], 31.85, 35.18, "al-Jib, nördlich von Jerusalem"),
  o("gilgal", "Gilgal", ["Gilgal"], 31.85, 35.5, "Lage unsicher, bei Jericho"),
  o("lachis", "Lachis", ["Lachis"], 31.56, 34.85, "Tel Lachisch, Israel"),
  o("megiddo", "Megiddo", ["Megiddo"], 32.585, 35.185, "Tel Megiddo, Israel"),
  o("jesreel", "Jesreel", ["Jesreel"], 32.56, 35.33, "Ebene Jesreel, Israel"),
  o("karmel", "Karmel", ["Karmel"], 32.73, 35.05, "Karmel-Gebirge bei Haifa, Israel"),
  o("tabor", "Tabor", ["Thabor", "Tabor"], 32.687, 35.39, "Berg Tabor, Israel"),
  o("hermon", "Hermon", ["Hermon"], 33.416, 35.857, "Grenzgebirge Israel/Libanon/Syrien"),
  o("gaza", "Gaza", ["Gaza"], 31.5, 34.47, "Gaza"),
  o("sodom", "Sodom", ["Sodom"], 31.1, 35.4, "Lage unsicher, am Toten Meer"),
  o("gomorra", "Gomorra", ["Gomorra"], 31.05, 35.42, "Lage unsicher, am Toten Meer"),
  o("zoar", "Zoar", ["Zoar"], 31.04, 35.5, "Südostende des Toten Meers"),
  o("kanaan", "Kanaan", ["Kanaan"], 31.9, 35.0, "Etwa Israel und Westjordanland", true),
  o("gilead", "Gilead", ["Gilead"], 32.3, 35.75, "Nordwest-Jordanien", true),
  o("nebo", "Berg Nebo", ["Nebo"], 31.768, 35.725, "Jordanien – von hier sah Mose das verheißene Land"),
  o("moab", "Moab", ["Moab"], 31.5, 35.8, "Jordanien, östlich des Toten Meers", true),
  o("edom", "Edom", ["Edom"], 30.7, 35.6, "Südjordanien", true),
  o("kades", "Kadesch", ["Kades", "Kadesch"], 30.68, 34.49, "Wüste Sinai/Negev"),
  o("tyrus", "Tyrus", ["Tyrus"], 33.27, 35.2, "Tyros (Sur), Libanon"),
  o("sidon", "Sidon", ["Sidon"], 33.56, 35.37, "Saida, Libanon"),
  o("sarepta", "Sarepta", ["Sarepta", "Zarpath"], 33.46, 35.3, "Sarafand, Libanon"),
  o("damaskus", "Damaskus", ["Damaskus"], 33.513, 36.292, "Damaskus, Syrien"),
  // Aegypten, Sinai, Mesopotamien, Persien
  o("aegypten", "Ägypten", ["Ägypten", "Ägyptenland", "Ägyptens"], 26.8, 30.8, "Ägypten", true),
  o("gosen", "Gosen", ["Gosen", "Goschen"], 30.8, 31.8, "Nildelta, Ägypten", true),
  o("sinai", "Sinai", ["Sinai"], 28.54, 33.97, "Traditionell der Dschebel Musa, Sinai-Halbinsel (Ägypten)"),
  o("midian", "Midian", ["Midian"], 28.0, 35.5, "Nordwest-Saudi-Arabien", true),
  o("babel", "Babylon", ["Babel", "Babylon"], 32.54, 44.42, "Ruinen bei Hilla, Irak"),
  o("ninive", "Ninive", ["Ninive"], 36.36, 43.15, "Bei Mossul, Irak"),
  o("ur", "Ur", ["Ur"], 30.96, 46.1, "Tell el-Muqayyar, Südirak"),
  o("haran", "Haran", ["Haran"], 36.86, 39.03, "Harran bei Şanlıurfa, Türkei"),
  o("chaldaea", "Chaldäa", ["Chaldäa"], 31.5, 46.0, "Südirak", true),
  o("assyrien", "Assyrien", ["Assyrien"], 36.0, 43.3, "Nordirak", true),
  o("susa", "Susa", ["Susan", "Susa", "Schuschan"], 32.19, 48.25, "Schusch, Iran"),
  o("persien", "Persien", ["Persien"], 30.0, 52.5, "Iran", true),
  // Heutige Tuerkei
  o("antiochien", "Antiochia (Syrien)", ["Antiochien", "Antiochia"], 36.202, 36.16, "Antakya, Türkei – hier hießen die Jünger zuerst „Christen“ (in Apg 13,14 ist ein anderes Antiochia in Pisidien gemeint)"),
  o("tarsus", "Tarsus", ["Tarsus"], 36.918, 34.892, "Tarsus, Türkei – Heimatstadt des Paulus"),
  o("kilikien", "Kilikien", ["Zilizien", "Kilikien", "Cilicien"], 37.0, 35.0, "Südküste der Türkei um Adana", true),
  o("galatien", "Galatien", ["Galatien"], 39.5, 32.5, "Zentralanatolien um Ankara, Türkei", true),
  o("ikonion", "Ikonion", ["Ikonion", "Ikonien", "Ikonium"], 37.87, 32.49, "Konya, Türkei"),
  o("lystra", "Lystra", ["Lystra"], 37.58, 32.45, "Bei Hatunsaray, Türkei – Heimat des Timotheus"),
  o("derbe", "Derbe", ["Derbe"], 37.35, 33.36, "Bei Karaman, Türkei"),
  o("perge", "Perge", ["Perge"], 36.96, 30.85, "Bei Antalya, Türkei"),
  o("pamphylien", "Pamphylien", ["Pamphylien"], 36.9, 31.0, "Küste um Antalya, Türkei", true),
  o("pisidien", "Pisidien", ["Pisidien"], 38.0, 31.0, "Südwest-Anatolien, Türkei", true),
  o("phrygien", "Phrygien", ["Phrygien"], 38.8, 30.5, "Westanatolien, Türkei", true),
  o("asien", "Asia (römische Provinz)", ["Asien"], 38.5, 28.0, "Westtürkei", true),
  o("troas", "Troas", ["Troas"], 39.75, 26.16, "Alexandria Troas, Westküste der Türkei"),
  o("assos", "Assos", ["Assos"], 39.49, 26.34, "Behramkale, Türkei"),
  o("ephesus", "Ephesus", ["Ephesus"], 37.941, 27.342, "Ruinen bei Selçuk, Türkei"),
  o("milet", "Milet", ["Milet"], 37.53, 27.28, "Ruinen bei Didim, Türkei"),
  o("smyrna", "Smyrna", ["Smyrna"], 38.42, 27.14, "İzmir, Türkei"),
  o("pergamon", "Pergamon", ["Pergamus", "Pergamon"], 39.13, 27.18, "Bergama, Türkei"),
  o("thyatira", "Thyatira", ["Thyatira"], 38.92, 27.84, "Akhisar, Türkei – Heimat der Lydia"),
  o("sardes", "Sardes", ["Sardes"], 38.488, 28.04, "Sart bei Salihli, Türkei"),
  o("philadelphia", "Philadelphia", ["Philadelphia"], 38.35, 28.52, "Alaşehir, Türkei"),
  o("laodizea", "Laodizea", ["Laodizea", "Laodicea", "Laodizäa"], 37.836, 29.107, "Ruinen bei Denizli, Türkei"),
  o("kolossae", "Kolossä", ["Kolossä", "Kolossae"], 37.79, 29.26, "Bei Honaz/Denizli, Türkei"),
  o("hierapolis", "Hierapolis", ["Hierapolis"], 37.925, 29.126, "Pamukkale, Türkei"),
  o("patara", "Patara", ["Patara"], 36.26, 29.31, "Südwestküste der Türkei"),
  o("myra", "Myra", ["Myra"], 36.26, 29.98, "Demre, Türkei"),
  o("kappadozien", "Kappadozien", ["Kappadozien", "Kappadocien"], 38.7, 34.8, "Zentraltürkei", true),
  o("pontus", "Pontus", ["Pontus"], 40.8, 36.5, "Schwarzmeerküste der Türkei", true),
  o("bithynien", "Bithynien", ["Bithynien"], 40.5, 30.5, "Nordwest-Türkei", true),
  // Mittelmeer, Griechenland, Italien, Afrika
  o("zypern", "Zypern", ["Zypern", "Cypern"], 35.1, 33.4, "Zypern"),
  o("salamis", "Salamis", ["Salamis"], 35.18, 33.9, "Bei Famagusta, Zypern"),
  o("paphos", "Paphos", ["Paphos"], 34.76, 32.42, "Paphos, Zypern"),
  o("patmos", "Patmos", ["Patmos"], 37.31, 26.55, "Insel Patmos, Griechenland"),
  o("rhodus", "Rhodos", ["Rhodus", "Rhodos"], 36.43, 28.22, "Rhodos, Griechenland"),
  o("kreta", "Kreta", ["Kreta"], 35.24, 24.9, "Kreta, Griechenland"),
  o("mazedonien", "Mazedonien", ["Mazedonien", "Macedonien"], 40.8, 22.5, "Nordgriechenland", true),
  o("philippi", "Philippi", ["Philippi"], 41.01, 24.29, "Ruinen bei Kavala, Griechenland – erste Gemeinde Europas"),
  o("neapolis", "Neapolis", ["Neapolis"], 40.94, 24.41, "Kavala, Griechenland"),
  o("amphipolis", "Amphipolis", ["Amphipolis"], 40.82, 23.85, "Nordgriechenland"),
  o("thessalonich", "Thessalonich", ["Thessalonich", "Thessalonike", "Thessalonika"], 40.64, 22.94, "Thessaloniki, Griechenland"),
  o("beroea", "Beröa", ["Beröa", "Beroea"], 40.52, 22.2, "Veria, Griechenland"),
  o("athen", "Athen", ["Athen"], 37.97, 23.72, "Athen, Griechenland"),
  o("korinth", "Korinth", ["Korinth"], 37.906, 22.88, "Alt-Korinth, Griechenland"),
  o("kenchreae", "Kenchreä", ["Kenchreä"], 37.88, 22.99, "Hafen von Korinth"),
  o("achaja", "Achaja", ["Achaja"], 37.9, 22.5, "Südgriechenland", true),
  o("malta", "Malta", ["Melite", "Malta"], 35.9, 14.4, "Malta – hier strandete Paulus"),
  o("syrakus", "Syrakus", ["Syrakus"], 37.07, 15.29, "Siracusa, Sizilien"),
  o("puteoli", "Puteoli", ["Puteoli"], 40.82, 14.12, "Pozzuoli bei Neapel, Italien"),
  o("rom", "Rom", ["Rom"], 41.9, 12.5, "Rom, Italien"),
  o("alexandrien", "Alexandria", ["Alexandrien", "Alexandria"], 31.2, 29.9, "Alexandria, Ägypten"),
  o("kyrene", "Kyrene", ["Kyrene"], 32.82, 21.86, "Bei Shahhat, Libyen"),
];

const BUCHSTABE = "[\\p{L}\\-]";
let muster: { regex: RegExp; nachVariante: Map<string, Ort> } | null = null;

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Alle bekannten Orte in einem Kapiteltext, in der Reihenfolge ihres ersten Vorkommens. */
export function orteImText(texte: string[]): Ort[] {
  if (!muster) {
    const nachVariante = new Map<string, Ort>();
    for (const ort of ORTE) for (const v of ort.varianten) nachVariante.set(v, ort);
    const alle = Array.from(nachVariante.keys()).sort((a, b) => b.length - a.length).map(escape);
    muster = { regex: new RegExp(`(?<!${BUCHSTABE})(${alle.join("|")})(?!${BUCHSTABE})`, "gu"), nachVariante };
  }
  const gefunden = new Map<string, Ort>();
  for (const text of texte) {
    for (const m of text.matchAll(muster.regex)) {
      const ort = muster.nachVariante.get(m[0]);
      if (ort && !gefunden.has(ort.id)) gefunden.set(ort.id, ort);
    }
  }
  return Array.from(gefunden.values());
}
