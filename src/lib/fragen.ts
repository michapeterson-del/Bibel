const FRAGEN = [
  "Was erfährst du in diesem Kapitel über Gott?",
  "Welcher Vers ist dir besonders hängen geblieben – und warum?",
  "Gibt es etwas, das du heute anders machen möchtest?",
  "Was hat dich überrascht oder irritiert?",
  "Wofür kannst du nach diesem Kapitel dankbar sein?",
  "Mit welcher Person aus dem Text kannst du dich am ehesten vergleichen?",
  "Was zeigt dir das Kapitel darüber, wie Gott mit Menschen umgeht?",
  "Gibt es ein Versprechen, an dem du dich festhalten kannst?",
  "Gibt es eine Warnung, die du ernst nehmen solltest?",
  "Welche Frage würdest du Gott zu diesem Text gern stellen?",
  "Wie würdest du das Kapitel einem Freund in einem Satz erklären?",
  "Wo begegnet dir das Thema dieses Kapitels in deinem Alltag?",
  "Was lernst du hier über Vertrauen?",
  "Wer könnte heute ein ermutigendes Wort aus diesem Text brauchen?",
  "Wo siehst du hier etwas von Gottes Gnade?",
  "Welches Bild oder welche Szene hast du beim Lesen vor Augen?",
  "Was tröstet dich an diesem Text?",
  "Was fordert dich heraus?",
  "Wofür möchtest du nach dem Lesen beten?",
  "Was würdest du gern noch genauer verstehen?",
];

/** Feste Frage je Kapitel - so bekommt man beim selben Kapitel immer dieselbe. */
export function frageFuerKapitel(osis: string, kapitel: number): string {
  let h = kapitel * 31;
  for (const c of osis) h = (h * 33 + c.charCodeAt(0)) % 100003;
  return FRAGEN[h % FRAGEN.length];
}
