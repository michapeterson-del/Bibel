/** Kurzinfos zu biblischen Personen fuer "Wer ist das?" im Lesebildschirm.
 * `varianten` deckt die Schreibweisen von Luther 1912, Schlachter 1951 und
 * Menge 1939 ab; `testament` grenzt mehrdeutige Namen ein (z. B. Joseph im
 * AT = Sohn Jakobs, im NT = Mann der Maria). Vorsichtig formuliert, wo die
 * Ueberlieferung unsicher ist. */
export interface Person {
  id: string;
  name: string;
  varianten: string[];
  testament?: "AT" | "NT";
  rolle: string;
  info: string;
  stellen?: string;
}

export const PERSONEN: Person[] = [
  // ---------- Altes Testament ----------
  { id: "adam", name: "Adam", varianten: ["Adam"], testament: "AT", rolle: "Der erste Mensch", info: "Von Gott aus Erde geformt und in den Garten Eden gesetzt. Mit Eva übertritt er Gottes Gebot – der „Sündenfall“.", stellen: "1. Mose 1–5" },
  { id: "eva", name: "Eva", varianten: ["Eva", "Heva"], testament: "AT", rolle: "Die erste Frau", info: "Ihr Name bedeutet „Leben“ – sie ist „die Mutter aller Lebendigen“. Sie lässt sich von der Schlange verführen.", stellen: "1. Mose 2–4" },
  { id: "kain", name: "Kain", varianten: ["Kain"], testament: "AT", rolle: "Erster Sohn Adams und Evas", info: "Aus Neid erschlägt er seinen Bruder Abel – der erste Mord der Bibel. Trotzdem schützt Gott ihn mit einem Zeichen.", stellen: "1. Mose 4" },
  { id: "abel", name: "Abel", varianten: ["Abel"], testament: "AT", rolle: "Zweiter Sohn Adams und Evas", info: "Ein Hirte, dessen Opfer Gott gefällt. Er wird von seinem Bruder Kain ermordet; Hebräer 11 nennt ihn ein Vorbild des Glaubens.", stellen: "1. Mose 4" },
  { id: "henoch", name: "Henoch", varianten: ["Henoch"], testament: "AT", rolle: "Mann, der „mit Gott wandelte“", info: "Von ihm heißt es, dass er nicht starb, sondern dass Gott ihn zu sich nahm.", stellen: "1. Mose 5,21–24" },
  { id: "methusalah", name: "Methusalah", varianten: ["Methusalah", "Methuschelach", "Metuschelach"], testament: "AT", rolle: "Großvater Noahs", info: "Mit 969 Jahren der älteste Mensch, der in der Bibel genannt wird.", stellen: "1. Mose 5" },
  { id: "noah", name: "Noah", varianten: ["Noah", "Noa", "Noe"], testament: "AT", rolle: "Erbauer der Arche", info: "Gott rettet ihn, seine Familie und die Tiere vor der Sintflut. Danach schließt Gott einen Bund – Zeichen ist der Regenbogen.", stellen: "1. Mose 6–9" },
  { id: "sem", name: "Sem", varianten: ["Sem"], testament: "AT", rolle: "Sohn Noahs", info: "Stammvater vieler Völker im Nahen Osten – von ihm leitet sich das Wort „semitisch“ ab. Abraham stammt aus seiner Linie.", stellen: "1. Mose 9–11" },
  { id: "abraham", name: "Abraham", varianten: ["Abraham", "Abram"], testament: "AT", rolle: "Stammvater Israels – „Vater des Glaubens“", info: "Zieht im Vertrauen auf Gott aus Ur und Haran nach Kanaan. Gott verspricht ihm Nachkommen wie die Sterne und Segen für alle Völker. Bis Kapitel 17 heißt er Abram.", stellen: "1. Mose 12–25" },
  { id: "sara", name: "Sara", varianten: ["Sara", "Sarai", "Sarah"], testament: "AT", rolle: "Frau Abrahams", info: "Bekommt im hohen Alter ihren Sohn Isaak – sie lacht zuerst darüber, daher sein Name („er lacht“). Bis Kapitel 17 heißt sie Sarai.", stellen: "1. Mose 12–23" },
  { id: "hagar", name: "Hagar", varianten: ["Hagar"], testament: "AT", rolle: "Magd Saras, Mutter Ismaels", info: "In der Wüste begegnet ihr Gott – sie nennt ihn „du bist ein Gott, der mich sieht“.", stellen: "1. Mose 16; 21" },
  { id: "ismael", name: "Ismael", varianten: ["Ismael", "Ismaël"], testament: "AT", rolle: "Erster Sohn Abrahams", info: "Sohn Abrahams und Hagars. Gott verspricht auch ihm ein großes Volk.", stellen: "1. Mose 16–25" },
  { id: "lot", name: "Lot", varianten: ["Lot"], testament: "AT", rolle: "Neffe Abrahams", info: "Wählt das fruchtbare Land bei Sodom und wird vor dessen Untergang gerettet; seine Frau schaut zurück und erstarrt zur Salzsäule.", stellen: "1. Mose 13–19" },
  { id: "melchisedek", name: "Melchisedek", varianten: ["Melchisedek", "Melchisedech", "Melchizedek"], rolle: "König von Salem und Priester", info: "Segnet Abraham mit Brot und Wein. Der Hebräerbrief sieht in ihm ein Vorbild für Jesus als ewigen Priester.", stellen: "1. Mose 14; Psalm 110; Hebräer 7" },
  { id: "isaak", name: "Isaak", varianten: ["Isaak"], testament: "AT", rolle: "Sohn Abrahams und Saras", info: "Der lange verheißene Sohn. Abraham soll ihn opfern – Gott hält ihn zurück. Vater von Esau und Jakob.", stellen: "1. Mose 21–35" },
  { id: "rebekka", name: "Rebekka", varianten: ["Rebekka"], testament: "AT", rolle: "Frau Isaaks", info: "Mutter der Zwillinge Esau und Jakob; sie hilft Jakob, den Segen des Erstgeborenen zu bekommen.", stellen: "1. Mose 24–27" },
  { id: "esau", name: "Esau", varianten: ["Esau"], testament: "AT", rolle: "Zwillingsbruder Jakobs", info: "Verkauft sein Erstgeburtsrecht für ein Linsengericht. Stammvater der Edomiter – später versöhnt er sich mit Jakob.", stellen: "1. Mose 25–36" },
  { id: "jakob", name: "Jakob", varianten: ["Jakob"], testament: "AT", rolle: "Stammvater der zwölf Stämme Israels", info: "Erschleicht sich den Segen, flieht nach Haran, ringt am Jabbok mit Gott und bekommt den Namen Israel. Seine zwölf Söhne werden zu den Stämmen Israels.", stellen: "1. Mose 25–50" },
  { id: "laban", name: "Laban", varianten: ["Laban"], testament: "AT", rolle: "Onkel und Schwiegervater Jakobs", info: "Lebte in Haran. Er lässt Jakob sieben Jahre für Rahel arbeiten – und gibt ihm dann zuerst Lea.", stellen: "1. Mose 29–31" },
  { id: "lea", name: "Lea", varianten: ["Lea"], testament: "AT", rolle: "Erste Frau Jakobs", info: "Mutter von sechs der zwölf Stammväter, darunter Levi und Juda.", stellen: "1. Mose 29–30" },
  { id: "rahel", name: "Rahel", varianten: ["Rahel"], testament: "AT", rolle: "Lieblingsfrau Jakobs", info: "Mutter von Joseph und Benjamin; sie stirbt bei Benjamins Geburt bei Bethlehem.", stellen: "1. Mose 29–35" },
  { id: "ruben", name: "Ruben", varianten: ["Ruben"], testament: "AT", rolle: "Ältester Sohn Jakobs", info: "Will seinen Bruder Joseph vor den anderen retten. Stammvater des Stammes Ruben.", stellen: "1. Mose 37" },
  { id: "dina", name: "Dina", varianten: ["Dina"], testament: "AT", rolle: "Tochter Jakobs und Leas", info: "Ihre Vergewaltigung in Sichem löst eine blutige Rache ihrer Brüder aus.", stellen: "1. Mose 34" },
  { id: "tamar", name: "Tamar", varianten: ["Thamar", "Tamar"], testament: "AT", rolle: "Name mehrerer Frauen", info: "Am bekanntesten: die Schwiegertochter Judas (1. Mose 38), die im Stammbaum Jesu steht, und eine Tochter Davids (2. Samuel 13)." },
  { id: "joseph-at", name: "Joseph", varianten: ["Joseph", "Josef"], testament: "AT", rolle: "Lieblingssohn Jakobs", info: "Von seinen Brüdern nach Ägypten verkauft, steigt er dort zum zweitmächtigsten Mann auf und rettet seine Familie vor der Hungersnot: „Ihr gedachtet es böse zu machen, Gott aber gedachte es gut zu machen.“", stellen: "1. Mose 37–50" },
  { id: "benjamin", name: "Benjamin", varianten: ["Benjamin"], testament: "AT", rolle: "Jüngster Sohn Jakobs", info: "Rahels zweiter Sohn. Später ein Stamm Israels – aus ihm kamen König Saul und auch der Apostel Paulus.", stellen: "1. Mose 35–45" },
  { id: "pharao", name: "Pharao", varianten: ["Pharao"], testament: "AT", rolle: "Titel der Könige Ägyptens", info: "Kein Name, sondern ein Titel („großes Haus“). In der Bibel tauchen verschiedene Pharaonen auf – bei Joseph, beim Auszug unter Mose und später zur Zeit der Könige." },
  { id: "mose", name: "Mose", varianten: ["Mose", "Moses"], rolle: "Befreier und Gesetzgeber Israels", info: "Als Baby im Schilfkörbchen gerettet, am Hof des Pharao aufgewachsen. Gott beruft ihn am brennenden Dornbusch, durch ihn führt er Israel aus Ägypten und gibt am Sinai die Zehn Gebote.", stellen: "2. bis 5. Mose" },
  { id: "aaron", name: "Aaron", varianten: ["Aaron"], testament: "AT", rolle: "Bruder des Mose, erster Hohepriester", info: "Spricht für Mose vor dem Pharao. Er baut aber auch das Goldene Kalb.", stellen: "2. Mose 4–32; 3. Mose 8–10" },
  { id: "mirjam", name: "Mirjam", varianten: ["Mirjam"], testament: "AT", rolle: "Schwester von Mose und Aaron", info: "Eine Prophetin – nach dem Durchzug durchs Schilfmeer singt und tanzt sie mit den Frauen.", stellen: "2. Mose 15; 4. Mose 12" },
  { id: "jethro", name: "Jethro", varianten: ["Jethro", "Jitro"], testament: "AT", rolle: "Schwiegervater des Mose", info: "Ein Priester in Midian, der Mose einen klugen Rat gibt: Verantwortung auf mehrere Schultern verteilen.", stellen: "2. Mose 3; 18" },
  { id: "zippora", name: "Zippora", varianten: ["Zippora"], testament: "AT", rolle: "Frau des Mose", info: "Tochter Jethros aus Midian.", stellen: "2. Mose 2; 4" },
  { id: "bileam", name: "Bileam", varianten: ["Bileam"], testament: "AT", rolle: "Seher aus Mesopotamien", info: "Soll Israel verfluchen, muss es aber segnen – bekannt ist seine sprechende Eselin.", stellen: "4. Mose 22–24" },
  { id: "josua", name: "Josua", varianten: ["Josua"], testament: "AT", rolle: "Nachfolger des Mose", info: "Führt Israel über den Jordan ins verheißene Land; die Mauern Jerichos fallen. „Ich aber und mein Haus wollen dem Herrn dienen.“", stellen: "Josua" },
  { id: "kaleb", name: "Kaleb", varianten: ["Kaleb"], testament: "AT", rolle: "Kundschafter", info: "Einer von nur zwei Kundschaftern, die Gott vertrauten; noch mit 85 Jahren erobert er Hebron.", stellen: "4. Mose 13–14; Josua 14" },
  { id: "rahab", name: "Rahab", varianten: ["Rahab"], testament: "AT", rolle: "Frau aus Jericho", info: "Versteckt die israelitischen Kundschafter und wird gerettet. Sie steht im Stammbaum Jesu.", stellen: "Josua 2; 6" },
  { id: "debora", name: "Debora", varianten: ["Debora"], testament: "AT", rolle: "Prophetin und Richterin", info: "Führt Israel in einer Zeit der Unterdrückung zum Sieg; ihr Siegeslied gehört zu den ältesten Texten der Bibel.", stellen: "Richter 4–5" },
  { id: "gideon", name: "Gideon", varianten: ["Gideon"], testament: "AT", rolle: "Richter Israels", info: "Ein ängstlicher Mann, den Gott beruft. Mit nur 300 Männern besiegt er die Midianiter.", stellen: "Richter 6–8" },
  { id: "simson", name: "Simson", varianten: ["Simson", "Samson"], testament: "AT", rolle: "Richter mit übermenschlicher Kraft", info: "Seine Kraft hängt an seinem Gelübde. Delila verrät ihn an die Philister.", stellen: "Richter 13–16" },
  { id: "delila", name: "Delila", varianten: ["Delila"], testament: "AT", rolle: "Frau, die Simson verriet", info: "Entlockt Simson sein Geheimnis und liefert ihn den Philistern aus.", stellen: "Richter 16" },
  { id: "ruth", name: "Ruth", varianten: ["Ruth", "Rut"], testament: "AT", rolle: "Moabiterin, Urgroßmutter Davids", info: "Bleibt nach dem Tod ihres Mannes bei ihrer Schwiegermutter: „Dein Volk ist mein Volk, und dein Gott ist mein Gott.“", stellen: "Ruth" },
  { id: "naemi", name: "Naemi", varianten: ["Naemi", "Noomi"], testament: "AT", rolle: "Schwiegermutter Ruths", info: "Verliert Mann und Söhne in Moab und kehrt verbittert nach Bethlehem zurück – am Ende hält sie ihren Enkel im Arm.", stellen: "Ruth" },
  { id: "boas", name: "Boas", varianten: ["Boas"], testament: "AT", rolle: "Gutsbesitzer in Bethlehem", info: "Heiratet Ruth als „Löser“ der Familie. Urgroßvater Davids.", stellen: "Ruth 2–4" },
  { id: "eli", name: "Eli", varianten: ["Eli"], testament: "AT", rolle: "Priester in Silo", info: "Erzieht den jungen Samuel; seine eigenen Söhne missbrauchen ihr Priesteramt.", stellen: "1. Samuel 1–4" },
  { id: "hanna", name: "Hanna", varianten: ["Hanna"], testament: "AT", rolle: "Mutter Samuels", info: "Betet unter Tränen um ein Kind und gibt ihren Sohn Samuel dann Gott zurück. (Im NT: eine alte Prophetin im Tempel, Lukas 2.)", stellen: "1. Samuel 1–2" },
  { id: "samuel", name: "Samuel", varianten: ["Samuel"], testament: "AT", rolle: "Prophet und letzter Richter", info: "Hört als Junge nachts Gottes Ruf: „Rede, denn dein Knecht hört.“ Er salbt Saul und später David zum König.", stellen: "1. Samuel 1–16" },
  { id: "saul", name: "Saul", varianten: ["Saul"], testament: "AT", rolle: "Erster König Israels", info: "Groß und beeindruckend, doch er gehorcht Gott nicht und wird eifersüchtig auf David. Er stirbt im Kampf gegen die Philister.", stellen: "1. Samuel 9–31" },
  { id: "jonathan", name: "Jonathan", varianten: ["Jonathan", "Jonatan"], testament: "AT", rolle: "Sohn Sauls, Freund Davids", info: "Ein Beispiel für tiefe Freundschaft: Er schützt David vor seinem eigenen Vater.", stellen: "1. Samuel 18–20" },
  { id: "isai", name: "Isai", varianten: ["Isai", "Jesse"], testament: "AT", rolle: "Vater Davids", info: "Ein Mann aus Bethlehem. Jesaja kündigt an: Aus dem „Stamm Isais“ wird ein Reis hervorgehen – ein Bild für den Messias.", stellen: "1. Samuel 16; Jesaja 11" },
  { id: "goliath", name: "Goliath", varianten: ["Goliath", "Goliat"], testament: "AT", rolle: "Riesiger Krieger der Philister", info: "Verspottet Israels Heer – und wird vom jungen Hirten David mit einer Schleuder besiegt.", stellen: "1. Samuel 17" },
  { id: "david", name: "David", varianten: ["David"], rolle: "Hirte, Psalmdichter und König", info: "Besiegt Goliath, wird König über ganz Israel und macht Jerusalem zur Hauptstadt. Er fällt tief (Bath-Seba), bereut aufrichtig. Gott verspricht ihm einen ewigen Nachkommen auf dem Thron – Jesus wird „Sohn Davids“ genannt.", stellen: "1. Samuel 16 – 1. Könige 2; viele Psalmen" },
  { id: "michal", name: "Michal", varianten: ["Michal"], testament: "AT", rolle: "Tochter Sauls, Frau Davids", info: "Rettet David vor Saul, verachtet ihn aber später, als er vor der Bundeslade tanzt.", stellen: "1. Samuel 18–19; 2. Samuel 6" },
  { id: "abigail", name: "Abigail", varianten: ["Abigail"], testament: "AT", rolle: "Kluge Frau, später Davids Frau", info: "Verhindert durch Mut und Klugheit ein Blutbad.", stellen: "1. Samuel 25" },
  { id: "joab", name: "Joab", varianten: ["Joab"], testament: "AT", rolle: "Heerführer Davids", info: "Treu, aber skrupellos – er tötet Absalom gegen Davids Befehl.", stellen: "2. Samuel" },
  { id: "bathseba", name: "Bath-Seba", varianten: ["Bath-Seba", "Bathseba", "Batseba"], testament: "AT", rolle: "Frau Urias, dann Davids", info: "David begeht mit ihr Ehebruch und lässt ihren Mann töten. Später wird sie Mutter Salomos.", stellen: "2. Samuel 11–12; 1. Könige 1" },
  { id: "uria", name: "Uria", varianten: ["Uria"], testament: "AT", rolle: "Soldat Davids", info: "Ein treuer Hethiter, den David in den Tod schicken lässt, um seinen Ehebruch zu vertuschen.", stellen: "2. Samuel 11" },
  { id: "nathan", name: "Nathan", varianten: ["Nathan"], testament: "AT", rolle: "Prophet am Hof Davids", info: "Konfrontiert David mit einer Geschichte über ein Lamm: „Du bist der Mann!“", stellen: "2. Samuel 7; 12" },
  { id: "absalom", name: "Absalom", varianten: ["Absalom"], testament: "AT", rolle: "Sohn Davids", info: "Rebelliert gegen seinen Vater und stirbt, als er mit den Haaren in einem Baum hängen bleibt. David trauert: „Absalom, mein Sohn!“", stellen: "2. Samuel 13–18" },
  { id: "salomo", name: "Salomo", varianten: ["Salomo", "Salomon"], rolle: "König, berühmt für seine Weisheit", info: "Sohn Davids und Bath-Sebas. Er bittet Gott um Weisheit statt Reichtum und baut den Tempel in Jerusalem. Im Alter wenden ihn seine vielen Frauen von Gott ab.", stellen: "1. Könige 1–11; Sprüche" },
  { id: "rehabeam", name: "Rehabeam", varianten: ["Rehabeam"], testament: "AT", rolle: "Sohn Salomos, König von Juda", info: "Hört auf schlechten Rat – daraufhin zerbricht das Reich in Israel (Nord) und Juda (Süd).", stellen: "1. Könige 12" },
  { id: "jerobeam", name: "Jerobeam", varianten: ["Jerobeam"], testament: "AT", rolle: "Erster König des Nordreichs Israel", info: "Stellt goldene Kälber in Bethel und Dan auf, damit sein Volk nicht nach Jerusalem pilgert.", stellen: "1. Könige 11–14" },
  { id: "ahab", name: "Ahab", varianten: ["Ahab"], testament: "AT", rolle: "König von Israel", info: "Mit seiner Frau Isebel fördert er den Baalskult und ist der große Gegenspieler des Propheten Elia.", stellen: "1. Könige 16–22" },
  { id: "isebel", name: "Isebel", varianten: ["Isebel"], testament: "AT", rolle: "Königin, Frau Ahabs", info: "Eine Prinzessin aus Sidon, die Baal-Propheten fördert und Elia nach dem Leben trachtet.", stellen: "1. Könige 16–21; 2. Könige 9" },
  { id: "elia", name: "Elia", varianten: ["Elia", "Elias", "Elija"], rolle: "Prophet", info: "Fordert auf dem Karmel die Baalspropheten heraus, erlebt Gott im „stillen, sanften Sausen“ und fährt im feurigen Wagen zum Himmel. Im NT erscheint er bei der Verklärung Jesu.", stellen: "1. Könige 17 – 2. Könige 2" },
  { id: "elisa", name: "Elisa", varianten: ["Elisa", "Elisäus"], testament: "AT", rolle: "Prophet, Nachfolger Elias", info: "Bittet um den doppelten Anteil von Elias Geist; viele Wunder, etwa die Heilung des Syrers Naeman.", stellen: "2. Könige 2–13" },
  { id: "hiskia", name: "Hiskia", varianten: ["Hiskia"], testament: "AT", rolle: "König von Juda", info: "Ein gottesfürchtiger König; als die Assyrer Jerusalem belagern, betet er – und die Stadt wird gerettet (um 701 v. Chr.).", stellen: "2. Könige 18–20; Jesaja 36–39" },
  { id: "josia", name: "Josia", varianten: ["Josia"], testament: "AT", rolle: "König von Juda, Reformer", info: "Wird schon mit acht Jahren König. Im Tempel wird das Gesetzbuch wiederentdeckt – daraufhin erneuert er den Glauben im ganzen Land.", stellen: "2. Könige 22–23" },
  { id: "jesaja", name: "Jesaja", varianten: ["Jesaja"], testament: "AT", rolle: "Prophet in Jerusalem", info: "Sieht Gott im Tempel („Hier bin ich, sende mich!“) und kündigt den Messias an.", stellen: "Jesaja" },
  { id: "jeremia", name: "Jeremia", varianten: ["Jeremia", "Jeremias"], testament: "AT", rolle: "Prophet", info: "Warnt jahrzehntelang vor dem Untergang Jerusalems, wird verfolgt und ins Gefängnis geworfen – und verheißt einen neuen Bund.", stellen: "Jeremia" },
  { id: "nebukadnezar", name: "Nebukadnezar", varianten: ["Nebukadnezar"], testament: "AT", rolle: "König von Babylon", info: "Erobert 587 v. Chr. Jerusalem und zerstört den Tempel. Im Danielbuch erkennt er schließlich Gottes Macht an.", stellen: "2. Könige 24–25; Daniel 1–4" },
  { id: "daniel", name: "Daniel", varianten: ["Daniel"], testament: "AT", rolle: "Prophet am Hof in Babylon", info: "Bleibt seinem Glauben treu, auch als es lebensgefährlich wird – Gott rettet ihn aus der Löwengrube.", stellen: "Daniel" },
  { id: "sadrach", name: "Sadrach, Mesach, Abed-Nego", varianten: ["Sadrach", "Mesach", "Abed-Nego"], testament: "AT", rolle: "Freunde Daniels", info: "Weigern sich, ein goldenes Standbild anzubeten, und werden in den Feuerofen geworfen – aber nicht verbrannt.", stellen: "Daniel 3" },
  { id: "belsazar", name: "Belsazar", varianten: ["Belsazer", "Belsazar"], testament: "AT", rolle: "Herrscher in Babylon", info: "Bei seinem Festmahl schreibt eine Hand an die Wand – noch in derselben Nacht fällt Babylon an die Perser.", stellen: "Daniel 5" },
  { id: "kyrus", name: "Kyrus", varianten: ["Kores", "Kyrus", "Cyrus"], testament: "AT", rolle: "König von Persien", info: "Erlaubt 538 v. Chr. den Juden die Rückkehr nach Jerusalem und den Wiederaufbau des Tempels.", stellen: "Esra 1; Jesaja 45" },
  { id: "darius", name: "Darius", varianten: ["Darius"], testament: "AT", rolle: "Perserkönig", info: "Unter einem König Darius wird Daniel in die Löwengrube geworfen; unter Darius I. wird der Tempel 515 v. Chr. fertig.", stellen: "Daniel 6; Esra 6" },
  { id: "ahasveros", name: "Ahasveros", varianten: ["Ahasveros", "Ahasverus", "Xerxes"], testament: "AT", rolle: "Perserkönig (Xerxes I.)", info: "Macht Esther zu seiner Königin.", stellen: "Esther" },
  { id: "esther", name: "Esther", varianten: ["Esther", "Ester"], testament: "AT", rolle: "Jüdische Königin in Persien", info: "Riskiert ihr Leben, um ihr Volk vor der Vernichtung zu retten: „Wer weiß, ob du nicht gerade für eine Zeit wie diese Königin geworden bist?“", stellen: "Esther" },
  { id: "mardochai", name: "Mardochai", varianten: ["Mardochai", "Mordechai"], testament: "AT", rolle: "Pflegevater Esthers", info: "Weigert sich, vor Haman niederzufallen, und wird am Ende zweiter Mann im Reich.", stellen: "Esther" },
  { id: "haman", name: "Haman", varianten: ["Haman"], testament: "AT", rolle: "Feind der Juden am Perserhof", info: "Plant die Ausrottung aller Juden – und wird am Galgen gehängt, den er für Mardochai bauen ließ.", stellen: "Esther 3–7" },
  { id: "esra", name: "Esra", varianten: ["Esra"], testament: "AT", rolle: "Priester und Schriftgelehrter", info: "Kommt aus Babylon nach Jerusalem und lehrt das Volk wieder Gottes Gesetz.", stellen: "Esra 7–10; Nehemia 8" },
  { id: "nehemia", name: "Nehemia", varianten: ["Nehemia"], testament: "AT", rolle: "Statthalter in Jerusalem", info: "Mundschenk des Perserkönigs, der in 52 Tagen die Stadtmauer Jerusalems wieder aufbauen lässt.", stellen: "Nehemia" },
  { id: "serubabel", name: "Serubabel", varianten: ["Serubabel"], testament: "AT", rolle: "Statthalter nach dem Exil", info: "Leitet die erste Rückkehr und den Wiederaufbau des Tempels.", stellen: "Esra 3–6; Haggai" },
  { id: "hiob", name: "Hiob", varianten: ["Hiob", "Ijob"], testament: "AT", rolle: "Gerechter Mann, der alles verliert", info: "Verliert Besitz, Kinder und Gesundheit und ringt mit Gott – am Ende begegnet Gott ihm selbst.", stellen: "Hiob" },
  { id: "jona", name: "Jona", varianten: ["Jona", "Jonas"], rolle: "Prophet", info: "Flieht vor Gottes Auftrag, wird von einem großen Fisch verschluckt und predigt dann in Ninive. Jesus vergleicht seine drei Tage im Fisch mit seinem eigenen Tod und seiner Auferstehung.", stellen: "Jona; Matthäus 12" },
  { id: "hosea", name: "Hosea", varianten: ["Hosea"], testament: "AT", rolle: "Prophet im Nordreich Israel", info: "Seine Ehe mit einer untreuen Frau wird zum Bild für Gottes Liebe.", stellen: "Hosea" },
  { id: "amos", name: "Amos", varianten: ["Amos"], testament: "AT", rolle: "Prophet", info: "Ein Schafzüchter, der gegen soziale Ungerechtigkeit predigt.", stellen: "Amos" },

  // ---------- Neues Testament ----------
  { id: "jesus", name: "Jesus", varianten: ["Jesus", "Jesu", "Jesum"], testament: "NT", rolle: "Sohn Gottes, der Messias (Christus)", info: "Geboren in Bethlehem, aufgewachsen in Nazareth. Er lehrt, heilt und vergibt Sünden, wird um 30 n. Chr. in Jerusalem gekreuzigt und steht am dritten Tag von den Toten auf. Der Name bedeutet „Gott rettet“." },
  { id: "maria", name: "Maria", varianten: ["Maria", "Marias", "Mirjam"], testament: "NT", rolle: "Mehrere Frauen im NT", info: "Am häufigsten: Maria, die Mutter Jesu. Außerdem Maria Magdalena, die als Erste dem Auferstandenen begegnet, und Maria aus Bethanien, die Schwester von Martha und Lazarus." },
  { id: "joseph-nt", name: "Joseph", varianten: ["Joseph", "Josef"], testament: "NT", rolle: "Mann der Maria – oder Joseph von Arimathäa", info: "Joseph, ein Zimmermann aus Nazareth, nimmt Maria zur Frau und ist der Ziehvater Jesu. Ein anderer Joseph (aus Arimathäa) legt Jesus nach der Kreuzigung in sein eigenes Grab." },
  { id: "elisabeth", name: "Elisabeth", varianten: ["Elisabeth"], testament: "NT", rolle: "Mutter Johannes des Täufers", info: "Eine Verwandte Marias; sie bekommt im hohen Alter noch einen Sohn.", stellen: "Lukas 1" },
  { id: "zacharias", name: "Zacharias", varianten: ["Zacharias"], testament: "NT", rolle: "Priester, Vater Johannes des Täufers", info: "Glaubt dem Engel nicht und verstummt, bis sein Sohn geboren ist.", stellen: "Lukas 1" },
  { id: "simeon", name: "Simeon", varianten: ["Simeon"], testament: "NT", rolle: "Alter Mann im Tempel", info: "Nimmt das Jesuskind auf den Arm: „Meine Augen haben deinen Heiland gesehen.“ (Im AT: ein Sohn Jakobs.)", stellen: "Lukas 2" },
  { id: "johannes", name: "Johannes", varianten: ["Johannes"], testament: "NT", rolle: "Johannes der Täufer – oder der Apostel Johannes", info: "Johannes der Täufer bereitet Jesus den Weg und tauft ihn im Jordan. Der Apostel Johannes, Sohn des Zebedäus, gehört zu den engsten Jüngern; ihm werden das Johannesevangelium, drei Briefe und die Offenbarung zugeschrieben." },
  { id: "petrus", name: "Petrus", varianten: ["Petrus", "Kephas", "Simon Petrus"], testament: "NT", rolle: "Apostel, Sprecher der Jünger", info: "Ein Fischer vom See Genezareth, eigentlich Simon. Jesus nennt ihn „Fels“. Er verleugnet Jesus dreimal, wird vergeben und hält an Pfingsten die erste große Predigt.", stellen: "Evangelien; Apostelgeschichte 1–12" },
  { id: "simon", name: "Simon", varianten: ["Simon"], testament: "NT", rolle: "Häufiger Name im NT", info: "Meist ist Simon Petrus gemeint. Daneben gibt es Simon den Zeloten (ebenfalls Apostel), Simon von Kyrene, der Jesu Kreuz trägt, und den Zauberer Simon." },
  { id: "andreas", name: "Andreas", varianten: ["Andreas"], testament: "NT", rolle: "Apostel, Bruder des Petrus", info: "Bringt seinen Bruder zu Jesus und den Jungen mit den fünf Broten.", stellen: "Johannes 1; 6" },
  { id: "jakobus", name: "Jakobus", varianten: ["Jakobus"], testament: "NT", rolle: "Mehrere Männer im NT", info: "Jakobus, Sohn des Zebedäus und Bruder des Johannes, wird als erster Apostel hingerichtet (Apg 12). Jakobus, der Bruder Jesu, leitet später die Gemeinde in Jerusalem und schreibt den Jakobusbrief." },
  { id: "matthaeus", name: "Matthäus", varianten: ["Matthäus", "Levi"], testament: "NT", rolle: "Zöllner und Apostel", info: "Ein verachteter Zolleinnehmer, den Jesus direkt vom Zolltisch weg in seine Nachfolge ruft. Ihm wird das Matthäusevangelium zugeschrieben.", stellen: "Matthäus 9" },
  { id: "thomas", name: "Thomas", varianten: ["Thomas"], testament: "NT", rolle: "Apostel", info: "Will die Wunden des Auferstandenen erst sehen – und bekennt dann: „Mein Herr und mein Gott!“", stellen: "Johannes 20" },
  { id: "philippus", name: "Philippus", varianten: ["Philippus"], testament: "NT", rolle: "Apostel – oder Evangelist", info: "Der Apostel Philippus stammt aus Bethsaida. Ein anderer Philippus (Apg 8) erklärt einem äthiopischen Kämmerer das Evangelium." },
  { id: "nathanael", name: "Nathanael", varianten: ["Nathanael"], testament: "NT", rolle: "Jünger Jesu", info: "Zweifelt erst: „Was kann aus Nazareth Gutes kommen?“ Wahrscheinlich identisch mit dem Apostel Bartholomäus.", stellen: "Johannes 1" },
  { id: "judas", name: "Judas", varianten: ["Judas"], testament: "NT", rolle: "Meist: Judas Iskariot", info: "Judas Iskariot verrät Jesus für 30 Silberstücke. Daneben gibt es einen anderen Apostel Judas (Thaddäus) und Judas, den Bruder Jesu, der den Judasbrief schrieb." },
  { id: "martha", name: "Martha", varianten: ["Martha", "Marta"], testament: "NT", rolle: "Freundin Jesu in Bethanien", info: "Ist sehr beschäftigt, während ihre Schwester Maria Jesus zuhört.", stellen: "Lukas 10; Johannes 11" },
  { id: "lazarus", name: "Lazarus", varianten: ["Lazarus"], testament: "NT", rolle: "Freund Jesu", info: "Jesus erweckt ihn nach vier Tagen im Grab zum Leben. (Ein anderer Lazarus ist der arme Mann im Gleichnis, Lukas 16.)", stellen: "Johannes 11" },
  { id: "nikodemus", name: "Nikodemus", varianten: ["Nikodemus"], testament: "NT", rolle: "Pharisäer und Ratsherr", info: "Kommt nachts zu Jesus und hört: „Ihr müsst von neuem geboren werden.“", stellen: "Johannes 3; 19" },
  { id: "zachaeus", name: "Zachäus", varianten: ["Zachäus"], testament: "NT", rolle: "Oberzöllner in Jericho", info: "Klettert auf einen Baum, um Jesus zu sehen – und sein Leben ändert sich.", stellen: "Lukas 19" },
  { id: "jairus", name: "Jairus", varianten: ["Jairus"], testament: "NT", rolle: "Synagogenvorsteher", info: "Jesus erweckt seine zwölfjährige Tochter vom Tod.", stellen: "Markus 5" },
  { id: "bartimaeus", name: "Bartimäus", varianten: ["Bartimäus"], testament: "NT", rolle: "Blinder Bettler", info: "Ruft trotz allem: „Jesus, du Sohn Davids, erbarme dich meiner!“ und wird geheilt.", stellen: "Markus 10" },
  { id: "herodes", name: "Herodes", varianten: ["Herodes"], testament: "NT", rolle: "Mehrere Herrscher", info: "Herodes der Große lässt bei Jesu Geburt die Kinder in Bethlehem töten. Sein Sohn Herodes Antipas lässt Johannes den Täufer hinrichten. Herodes Agrippa I. verfolgt die ersten Christen." },
  { id: "herodias", name: "Herodias", varianten: ["Herodias"], testament: "NT", rolle: "Frau des Herodes Antipas", info: "Bringt ihre Tochter dazu, den Kopf Johannes des Täufers zu verlangen.", stellen: "Markus 6" },
  { id: "pilatus", name: "Pilatus", varianten: ["Pilatus"], testament: "NT", rolle: "Römischer Statthalter von Judäa", info: "Regierte 26–36 n. Chr. Er findet keine Schuld an Jesus, lässt ihn aber trotzdem kreuzigen.", stellen: "Passionsberichte" },
  { id: "kaiphas", name: "Kaiphas", varianten: ["Kaiphas", "Kajaphas"], testament: "NT", rolle: "Hohepriester", info: "Leitet das Verhör gegen Jesus. „Es ist besser, ein Mensch sterbe für das Volk.“", stellen: "Johannes 11; 18" },
  { id: "barabbas", name: "Barabbas", varianten: ["Barabbas"], testament: "NT", rolle: "Gefangener", info: "Ein Aufrührer, den das Volk statt Jesus freibittet.", stellen: "Matthäus 27" },
  { id: "stephanus", name: "Stephanus", varianten: ["Stephanus"], testament: "NT", rolle: "Erster christlicher Märtyrer", info: "Einer der sieben Diakone; er wird gesteinigt und betet für seine Mörder. Saulus ist dabei.", stellen: "Apostelgeschichte 6–7" },
  { id: "paulus", name: "Paulus", varianten: ["Paulus", "Saulus"], testament: "NT", rolle: "Apostel der Völker", info: "Ein strenger Pharisäer aus Tarsus (heute Türkei), der die Christen verfolgt – bis Jesus ihm vor Damaskus begegnet. Danach gründet er auf drei Reisen Gemeinden und schreibt 13 Briefe des NT.", stellen: "Apostelgeschichte 9–28; Paulusbriefe" },
  { id: "barnabas", name: "Barnabas", varianten: ["Barnabas"], testament: "NT", rolle: "Begleiter des Paulus", info: "Sein Name bedeutet „Sohn des Trostes“. Er setzt sich für Paulus ein, als ihm noch niemand traut.", stellen: "Apostelgeschichte 4; 9; 11–15" },
  { id: "silas", name: "Silas", varianten: ["Silas", "Silvanus"], testament: "NT", rolle: "Begleiter des Paulus", info: "Singt mit Paulus um Mitternacht Loblieder im Gefängnis von Philippi.", stellen: "Apostelgeschichte 15–17" },
  { id: "timotheus", name: "Timotheus", varianten: ["Timotheus"], testament: "NT", rolle: "Mitarbeiter des Paulus", info: "Aus Lystra (heute Türkei), Sohn einer jüdischen Mutter und eines griechischen Vaters. Später leitet er die Gemeinde in Ephesus.", stellen: "Apostelgeschichte 16; 1. und 2. Timotheus" },
  { id: "titus", name: "Titus", varianten: ["Titus"], testament: "NT", rolle: "Mitarbeiter des Paulus", info: "Ein Grieche, den Paulus nach Kreta schickt, um dort Gemeinden aufzubauen.", stellen: "Titus; 2. Korinther 7–8" },
  { id: "lukas", name: "Lukas", varianten: ["Lukas"], testament: "NT", rolle: "Arzt und Reisebegleiter des Paulus", info: "Ihm werden das Lukasevangelium und die Apostelgeschichte zugeschrieben.", stellen: "Kolosser 4,14" },
  { id: "markus", name: "Markus", varianten: ["Markus"], testament: "NT", rolle: "Begleiter von Paulus und Petrus", info: "Johannes Markus verlässt Paulus auf der ersten Reise, wird später aber wieder „nützlich“. Ihm wird das Markusevangelium zugeschrieben.", stellen: "Apostelgeschichte 12–15" },
  { id: "lydia", name: "Lydia", varianten: ["Lydia"], testament: "NT", rolle: "Purpurhändlerin in Philippi", info: "Die erste Christin Europas, stammt aus Thyatira (heute Akhisar, Türkei).", stellen: "Apostelgeschichte 16" },
  { id: "kornelius", name: "Kornelius", varianten: ["Kornelius", "Cornelius"], testament: "NT", rolle: "Römischer Hauptmann", info: "Der erste Nichtjude, der mit seinem ganzen Haus getauft wird.", stellen: "Apostelgeschichte 10" },
  { id: "priscilla", name: "Priscilla und Aquila", varianten: ["Priscilla", "Priszilla", "Priska", "Aquila"], testament: "NT", rolle: "Ehepaar, Zeltmacher", info: "Arbeiten mit Paulus in Korinth und Ephesus und erklären Apollos den Glauben genauer.", stellen: "Apostelgeschichte 18" },
  { id: "apollos", name: "Apollos", varianten: ["Apollos"], testament: "NT", rolle: "Prediger aus Alexandria", info: "Redegewandt und schriftkundig, wirkt in Ephesus und Korinth.", stellen: "Apostelgeschichte 18; 1. Korinther 3" },
  { id: "ananias", name: "Ananias", varianten: ["Ananias", "Hananias"], testament: "NT", rolle: "Zwei Männer dieses Namens", info: "Ananias in Damaskus nimmt den bekehrten Saulus auf und tauft ihn. Ein anderer Ananias belügt mit seiner Frau Saphira die erste Gemeinde." },
  { id: "philemon", name: "Philemon", varianten: ["Philemon"], testament: "NT", rolle: "Christ in Kolossä", info: "Empfänger des kürzesten Paulusbriefs – über seinen entlaufenen Sklaven Onesimus." },
  { id: "onesimus", name: "Onesimus", varianten: ["Onesimus"], testament: "NT", rolle: "Entlaufener Sklave", info: "Wird bei Paulus Christ; Paulus schickt ihn als „geliebten Bruder“ zu Philemon zurück.", stellen: "Philemon" },
  { id: "tabea", name: "Tabea", varianten: ["Tabea", "Tabitha", "Dorkas"], testament: "NT", rolle: "Christin in Joppe", info: "Bekannt für ihre guten Werke; Petrus erweckt sie vom Tod.", stellen: "Apostelgeschichte 9" },
  { id: "felix", name: "Felix", varianten: ["Felix"], testament: "NT", rolle: "Römischer Statthalter", info: "Hält Paulus zwei Jahre in Cäsarea gefangen.", stellen: "Apostelgeschichte 24" },
  { id: "festus", name: "Festus", varianten: ["Festus"], testament: "NT", rolle: "Römischer Statthalter", info: "Nachfolger des Felix; Paulus beruft sich vor ihm auf den Kaiser.", stellen: "Apostelgeschichte 25–26" },
  { id: "agrippa", name: "Agrippa", varianten: ["Agrippa"], testament: "NT", rolle: "König (Herodes Agrippa II.)", info: "Hört Paulus' Verteidigung: „Es fehlt nicht viel, so überredest du mich, dass ich ein Christ würde.“", stellen: "Apostelgeschichte 25–26" },
  { id: "gamaliel", name: "Gamaliel", varianten: ["Gamaliel"], testament: "NT", rolle: "Angesehener Gesetzeslehrer", info: "Lehrer des Paulus; er rät, die Apostel in Ruhe zu lassen: Ist es von Gott, kann man es nicht aufhalten.", stellen: "Apostelgeschichte 5; 22" },
];

const BUCHSTABE = "[\\p{L}\\-]";

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface NamensTreffer {
  text: string;
  person?: Person;
}

const cache = new Map<string, { regex: RegExp; nachVariante: Map<string, Person> }>();

function muster(testament: "AT" | "NT") {
  const vorhanden = cache.get(testament);
  if (vorhanden) return vorhanden;
  const nachVariante = new Map<string, Person>();
  for (const p of PERSONEN) {
    if (p.testament && p.testament !== testament) continue;
    for (const v of p.varianten) if (!nachVariante.has(v)) nachVariante.set(v, p);
  }
  // Laengere Varianten zuerst, damit "Simon Petrus" vor "Simon" greift
  const alle = Array.from(nachVariante.keys()).sort((a, b) => b.length - a.length).map(escape);
  const regex = new RegExp(`(?<!${BUCHSTABE})(${alle.join("|")})(?!${BUCHSTABE})`, "gu");
  const ergebnis = { regex, nachVariante };
  cache.set(testament, ergebnis);
  return ergebnis;
}

/** Zerlegt einen Verstext in normale Stuecke und erkannte Personennamen. */
export function nameZerlegen(text: string, testament: "AT" | "NT"): NamensTreffer[] {
  const { regex, nachVariante } = muster(testament);
  const teile: NamensTreffer[] = [];
  let letzte = 0;
  for (const m of text.matchAll(regex)) {
    const start = m.index ?? 0;
    if (start > letzte) teile.push({ text: text.slice(letzte, start) });
    teile.push({ text: m[0], person: nachVariante.get(m[0]) });
    letzte = start + m[0].length;
  }
  if (letzte < text.length) teile.push({ text: text.slice(letzte) });
  return teile;
}
