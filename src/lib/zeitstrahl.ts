/** Stationen der biblischen Geschichte - Jahreszahlen sind Naeherungen; wo
 * die Forschung stark auseinandergeht (z. B. Auszug), stehen beide Angaben. */
export interface Abschnitt {
  osis: string;
  von?: number;
  bis?: number;
}

export interface Station {
  id: string;
  zeit: string;
  titel: string;
  text: string;
  abschnitte: Abschnitt[];
  epoche: "AT" | "zwischen" | "NT";
}

const b = (osis: string, von?: number, bis?: number): Abschnitt => ({ osis, von, bis });

export const STATIONEN: Station[] = [
  { id: "anfang", zeit: "Am Anfang", titel: "Schöpfung bis Babel", epoche: "AT", text: "Gott erschafft die Welt, der Mensch wendet sich ab, die Sintflut und der Turmbau zu Babel.", abschnitte: [b("GEN", 1, 11)] },
  { id: "abraham", zeit: "ca. 2000 v. Chr.", titel: "Abraham", epoche: "AT", text: "Gott ruft Abraham aus Ur und Haran nach Kanaan und verspricht ihm Land, Nachkommen und Segen für alle Völker.", abschnitte: [b("GEN", 12, 25)] },
  { id: "jakob", zeit: "ca. 1900 v. Chr.", titel: "Isaak und Jakob", epoche: "AT", text: "Die Verheißung geht weiter: Isaak, dann Jakob, der den Namen Israel bekommt – Vater der zwölf Stämme.", abschnitte: [b("GEN", 25, 36)] },
  { id: "joseph", zeit: "ca. 1800 v. Chr.", titel: "Joseph in Ägypten", epoche: "AT", text: "Von den Brüdern verkauft, in Ägypten aufgestiegen – die ganze Familie zieht nach Ägypten.", abschnitte: [b("GEN", 37, 50)] },
  { id: "auszug", zeit: "ca. 1450 oder 1250 v. Chr.", titel: "Auszug aus Ägypten", epoche: "AT", text: "Israel ist versklavt. Gott beruft Mose, schickt die Plagen und führt sein Volk durch das Schilfmeer.", abschnitte: [b("EXO", 1, 18)] },
  { id: "sinai", zeit: "kurz danach", titel: "Am Berg Sinai", epoche: "AT", text: "Die Zehn Gebote, der Bund mit Gott, die Stiftshütte und die Ordnungen für Opfer und Priester.", abschnitte: [b("EXO", 19, 40), b("LEV"), b("NUM", 1, 10)] },
  { id: "wueste", zeit: "40 Jahre", titel: "In der Wüste", epoche: "AT", text: "Wegen ihres Unglaubens wandert die Generation 40 Jahre durch die Wüste. Am Ende hält Mose seine Abschiedsreden.", abschnitte: [b("NUM", 11, 36), b("DEU")] },
  { id: "landnahme", zeit: "ca. 1400 oder 1200 v. Chr.", titel: "Einzug ins Land", epoche: "AT", text: "Unter Josua zieht Israel über den Jordan, Jericho fällt, das Land wird verteilt.", abschnitte: [b("JOS")] },
  { id: "richter", zeit: "ca. 1200–1050 v. Chr.", titel: "Zeit der Richter", epoche: "AT", text: "Kein König – immer wieder Abfall, Not und Rettung durch Richter wie Debora, Gideon und Simson. Dazwischen die Geschichte von Ruth.", abschnitte: [b("JDG"), b("RUT")] },
  { id: "saul", zeit: "ca. 1050–1010 v. Chr.", titel: "Samuel und Saul", epoche: "AT", text: "Das Volk will einen König. Samuel salbt Saul – und später heimlich den jungen David.", abschnitte: [b("1SA")] },
  { id: "david", zeit: "ca. 1010–970 v. Chr.", titel: "König David", epoche: "AT", text: "David vereint das Reich und macht Jerusalem zur Hauptstadt. Gott verspricht ihm ein ewiges Königtum. Viele Psalmen stammen von ihm.", abschnitte: [b("2SA"), b("1CH", 10, 29)] },
  { id: "salomo", zeit: "ca. 970–930 v. Chr.", titel: "Salomo und der Tempel", epoche: "AT", text: "Die Blütezeit: Salomo baut den Tempel in Jerusalem. Weisheitsliteratur entsteht.", abschnitte: [b("1KI", 1, 11), b("2CH", 1, 9), b("PRO"), b("ECC"), b("SNG")] },
  { id: "teilung", zeit: "ca. 930 v. Chr.", titel: "Das Reich zerbricht", epoche: "AT", text: "Nach Salomos Tod spaltet sich das Reich: Israel im Norden, Juda mit Jerusalem im Süden.", abschnitte: [b("1KI", 12, 16), b("2CH", 10, 16)] },
  { id: "elia", zeit: "ca. 870–800 v. Chr.", titel: "Elia und Elisa", epoche: "AT", text: "Im Nordreich kämpfen die Propheten Elia und Elisa gegen den Baalskult von Ahab und Isebel.", abschnitte: [b("1KI", 17, 22), b("2KI", 1, 13)] },
  { id: "nordpropheten", zeit: "ca. 790–722 v. Chr.", titel: "Propheten warnen", epoche: "AT", text: "Jona geht nach Ninive, Amos und Hosea rufen das Nordreich zur Umkehr.", abschnitte: [b("JON"), b("AMO"), b("HOS"), b("JOL")] },
  { id: "722", zeit: "722 v. Chr.", titel: "Untergang des Nordreichs", epoche: "AT", text: "Die Assyrer erobern Samaria; die zehn Stämme des Nordens werden verschleppt.", abschnitte: [b("2KI", 14, 17)] },
  { id: "hiskia", zeit: "ca. 740–700 v. Chr.", titel: "Jesaja und König Hiskia", epoche: "AT", text: "In Juda wirkt Jesaja. Als die Assyrer Jerusalem belagern, wird die Stadt gerettet.", abschnitte: [b("2KI", 18, 21), b("2CH", 17, 33), b("ISA"), b("MIC")] },
  { id: "josia", zeit: "ca. 640–609 v. Chr.", titel: "Josias Reform", epoche: "AT", text: "Das Gesetzbuch wird im Tempel wiederentdeckt – ein letzter Aufbruch vor dem Ende.", abschnitte: [b("2KI", 22, 23), b("2CH", 34, 35), b("ZEP"), b("NAM")] },
  { id: "587", zeit: "587 v. Chr.", titel: "Jerusalem fällt", epoche: "AT", text: "Babylon zerstört Jerusalem und den Tempel. Jeremia hat es lange angekündigt.", abschnitte: [b("2KI", 24, 25), b("2CH", 36, 36), b("JER"), b("LAM"), b("HAB"), b("OBA")] },
  { id: "exil", zeit: "587–538 v. Chr.", titel: "Im Exil in Babylon", epoche: "AT", text: "Fern der Heimat: Hesekiel hat Visionen, Daniel bleibt am Königshof treu.", abschnitte: [b("EZK"), b("DAN"), b("PSA", 137, 137)] },
  { id: "rueckkehr", zeit: "538–515 v. Chr.", titel: "Rückkehr und neuer Tempel", epoche: "AT", text: "Der Perserkönig Kyrus lässt die Juden heimkehren. Haggai und Sacharja treiben den Tempelbau an.", abschnitte: [b("EZR", 1, 6), b("HAG"), b("ZEC")] },
  { id: "esther", zeit: "ca. 480 v. Chr.", titel: "Esther in Persien", epoche: "AT", text: "In Susa rettet Königin Esther ihr Volk vor der Vernichtung.", abschnitte: [b("EST")] },
  { id: "nehemia", zeit: "ca. 458–430 v. Chr.", titel: "Esra und Nehemia", epoche: "AT", text: "Esra lehrt das Gesetz, Nehemia baut die Mauer. Maleachi ist der letzte Prophet des AT.", abschnitte: [b("EZR", 7, 10), b("NEH"), b("MAL")] },
  { id: "zwischenzeit", zeit: "ca. 430 v. Chr. – Christi Geburt", titel: "Zwischen den Testamenten", epoche: "zwischen", text: "Rund 400 Jahre ohne neues biblisches Buch: Alexander der Große, griechische Herrscher, der Makkabäer-Aufstand und ab 63 v. Chr. die Römer.", abschnitte: [] },
  { id: "geburt", zeit: "ca. 6–4 v. Chr.", titel: "Geburt Jesu", epoche: "NT", text: "Jesus wird in Bethlehem geboren und wächst in Nazareth auf.", abschnitte: [b("MAT", 1, 2), b("LUK", 1, 2)] },
  { id: "wirken", zeit: "ca. 27–30 n. Chr.", titel: "Jesus lehrt und heilt", epoche: "NT", text: "Taufe im Jordan, Bergpredigt, Gleichnisse, Wunder – vor allem in Galiläa rund um den See Genezareth.", abschnitte: [b("MAT", 3, 20), b("MRK", 1, 10), b("LUK", 3, 19), b("JHN", 1, 11)] },
  { id: "kreuz", zeit: "ca. 30 n. Chr.", titel: "Kreuz und Auferstehung", epoche: "NT", text: "Einzug in Jerusalem, Abendmahl, Kreuzigung – und am dritten Tag das leere Grab.", abschnitte: [b("MAT", 21, 28), b("MRK", 11, 16), b("LUK", 19, 24), b("JHN", 12, 21)] },
  { id: "pfingsten", zeit: "ca. 30–35 n. Chr.", titel: "Pfingsten und erste Gemeinde", epoche: "NT", text: "Der Heilige Geist kommt, Petrus predigt, die Gemeinde in Jerusalem wächst. Stephanus stirbt als erster Märtyrer.", abschnitte: [b("ACT", 1, 8)] },
  { id: "damaskus", zeit: "ca. 33–35 n. Chr.", titel: "Saulus wird Paulus", epoche: "NT", text: "Der Christenverfolger begegnet Jesus vor Damaskus. Petrus tauft den Römer Kornelius.", abschnitte: [b("ACT", 9, 12)] },
  { id: "reisen", zeit: "ca. 46–57 n. Chr.", titel: "Die Missionsreisen", epoche: "NT", text: "Paulus zieht durch die heutige Türkei und Griechenland und gründet Gemeinden. Dabei entstehen seine ersten Briefe.", abschnitte: [b("ACT", 13, 20), b("GAL"), b("1TH"), b("2TH"), b("1CO"), b("2CO"), b("ROM")] },
  { id: "rom", zeit: "ca. 57–62 n. Chr.", titel: "Paulus als Gefangener", epoche: "NT", text: "Verhaftet in Jerusalem, Prozess in Cäsarea, Schiffbruch vor Malta, Hausarrest in Rom – und die Gefängnisbriefe.", abschnitte: [b("ACT", 21, 28), b("EPH"), b("PHP"), b("COL"), b("PHM")] },
  { id: "spaete", zeit: "ca. 62–68 n. Chr.", titel: "Späte Briefe", epoche: "NT", text: "Briefe an Timotheus und Titus, die Petrusbriefe, Jakobus, Judas und der Hebräerbrief. Paulus und Petrus sterben vermutlich unter Kaiser Nero in Rom.", abschnitte: [b("1TI"), b("2TI"), b("TIT"), b("1PE"), b("2PE"), b("HEB"), b("JAS"), b("JUD")] },
  { id: "70", zeit: "70 n. Chr.", titel: "Der Tempel wird zerstört", epoche: "NT", text: "Die Römer zerstören Jerusalem und den Tempel – wie Jesus es angekündigt hatte.", abschnitte: [b("MAT", 24, 24)] },
  { id: "patmos", zeit: "ca. 90–95 n. Chr.", titel: "Johannes und die Offenbarung", epoche: "NT", text: "Der alte Johannes schreibt seine Briefe und auf der Insel Patmos die Offenbarung – mit dem Ausblick auf den neuen Himmel und die neue Erde.", abschnitte: [b("1JN"), b("2JN"), b("3JN"), b("REV")] },
];
