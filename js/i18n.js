/* GIO-Trainer – Sprachen: Deutsch (Original), Englisch, Georgisch
 *
 * Gespeicherte Daten bleiben immer auf Deutsch (Übungsnamen, Tage, Muskelgruppen …),
 * übersetzt wird nur die Anzeige. So passen alte Backups und Trainings weiter.
 *   tr("Deutscher Text", {x: 1})  → Oberflächentext in der gewählten Sprache
 *   tn("Beinpresse")              → Begriff aus den Stammdaten (unbekannt = unverändert)
 */
"use strict";

const LANGS = [["de", "Deutsch"], ["en", "English"], ["ka", "ქართული"]];
const LANG_KEY = "gio-trainer-lang";
const LOCALES = { de: "de-DE", en: "en-GB", ka: "ka-GE" };

let LANG = (function () {
  try {
    const s = localStorage.getItem(LANG_KEY);
    if (s && LOCALES[s]) return s;
    if (localStorage.getItem("gio-trainer-data")) return "de";      // bisherige Nutzer: bleibt Deutsch
  } catch (e) { /* kein Speicher */ }
  const l = String((navigator.languages && navigator.languages[0]) || navigator.language || "de").toLowerCase();
  return l.startsWith("ka") ? "ka" : l.startsWith("de") ? "de" : "en";
})();
let LOCALE = LOCALES[LANG];

function setLang(l) {
  if (!LOCALES[l]) return;
  LANG = l; LOCALE = LOCALES[l];
  try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* egal */ }
}

const langIdx = () => (LANG === "en" ? 0 : 1);
function fill(s, v) {
  return v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s;
}
/** Oberflächentext übersetzen.
 *  "Pause|Satzpause": gleiches deutsches Wort, aber eigener Schlüssel (Deutsch zeigt nur den Teil vor "|") */
function tr(s, v) {
  if (LANG !== "de") {
    const e = I18N[s];
    if (e) return fill(e[langIdx()], v);
    if (typeof console !== "undefined") console.warn("[i18n] fehlt:", s);
  }
  return fill(s.split("|")[0], v);
}
/** Begriff aus den Stammdaten übersetzen (Übung, Muskelgruppe, Tag, Ziel …) */
function tn(s) {
  if (LANG === "de" || s === null || s === undefined) return s;
  const e = TERMS[s];
  return e ? e[langIdx()] : s;
}
/** Zusammengesetzte Beschriftung wie "Montag · Brust + Rücken" */
function tnLabel(s) {
  return String(s || "").split(/( · | \+ |, )/).map(x => tn(x)).join("");
}
const DAY_SHORT = {
  de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  ka: ["ორშ", "სამ", "ოთხ", "ხუთ", "პარ", "შაბ", "კვი"],
};
function dayShort(day) { const i = DAYS.indexOf(day); return i < 0 ? String(day).slice(0, 2) : DAY_SHORT[LANG][i]; }

/** Feste Texte in index.html (data-t / data-ta) */
function applyStatic() {
  document.documentElement.lang = LANG;
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = tr(el.dataset.t); });
  document.querySelectorAll("[data-ta]").forEach(el => { el.setAttribute("aria-label", tr(el.dataset.ta)); });
}

/** Sprachauswahl (Profil & Willkommen) */
function langPickerHtml() {
  return `<div class="chips lang-chips">${LANGS.map(([k, l]) =>
    `<button type="button" class="chip${k === LANG ? " on" : ""}" data-act="set-lang" data-lang="${k}" lang="${k}">${l}</button>`).join("")}</div>`;
}

/** Sprache für KI-Antworten */
function aiLangName() { return { de: "Deutsch", en: "Englisch (English)", ka: "Georgisch (ქართული)" }[LANG]; }

// ======================================================================
// Begriffe aus den Stammdaten  —  "Deutsch": ["English", "ქართული"]
// ======================================================================
const TERMS = {
  // Muskelgruppen
  "Brust": ["Chest", "მკერდი"],
  "Rücken": ["Back", "ზურგი"],
  "Schulter": ["Shoulders", "მხრები"],
  "Bizeps": ["Biceps", "ბიცეფსი"],
  "Trizeps": ["Triceps", "ტრიცეფსი"],
  "Beine": ["Legs", "ფეხები"],
  "Gesäß": ["Glutes", "დუნდულები"],
  "Bauch": ["Abs", "მუცელი"],
  "Sonstiges": ["Other", "სხვა"],
  "Unterarm": ["Forearm", "წინამხარი"],

  // Übungen
  "Bankdrücken Langhantel": ["Barbell Bench Press", "შტანგის აწევა წოლით"],
  "Schrägbankdrücken Kurzhanteln": ["Incline Dumbbell Press", "ჰანტელების აწევა დახრილ სკამზე"],
  "Brustpresse": ["Machine Chest Press", "მკერდის პრესი ტრენაჟორზე"],
  "Cable Flys": ["Cable Flyes", "ხელების შეყრა ბლოკზე"],
  "Liegestütze": ["Push-ups", "იატაკზე აზიდვები"],
  "Latzug zur Brust": ["Lat Pulldown", "ზედა ბლოკის წევა მკერდისკენ"],
  "Klimmzüge": ["Pull-ups", "ტურნიკზე მიზიდვები"],
  "Brustgestütztes Rudern": ["Chest-Supported Row", "წევა მკერდის საყრდენით"],
  "Kabelrudern": ["Seated Cable Row", "ქვედა ბლოკის წევა მჯდომარე"],
  "Reverse Flys": ["Reverse Flyes", "ხელების გაშლა დახრილად"],
  "Rückenstrecker": ["Back Extension", "ჰიპერექსტენზია"],
  "Schulterdrücken": ["Dumbbell Shoulder Press", "ჰანტელების აწევა თავს ზემოთ"],
  "Seitheben": ["Lateral Raises", "ჰანტელების აწევა გვერდებზე"],
  "Langhantelcurls": ["Barbell Curls", "შტანგის მოხრა ბიცეფსზე"],
  "Schrägbank-Kurzhantelcurls": ["Incline Dumbbell Curls", "ჰანტელების მოხრა დახრილ სკამზე"],
  "Hammercurls": ["Hammer Curls", "„ჩაქუჩი“ ჰანტელებით"],
  "Trizepsdrücken am Kabel": ["Cable Triceps Pushdown", "ტრიცეფსის დაწევა ბლოკზე"],
  "Overhead-Trizepsstrecken": ["Overhead Triceps Extension", "ტრიცეფსის გაშლა თავს ზემოთ"],
  "Enges Bankdrücken": ["Close-Grip Bench Press", "შტანგის აწევა წოლით ვიწრო ჭიდით"],
  "Kniebeugen": ["Barbell Squats", "ჩაჯდომები შტანგით"],
  "Beinpresse": ["Leg Press", "ფეხის პრესი"],
  "Rumänisches Kreuzheben": ["Romanian Deadlift", "რუმინული სტანოვაია"],
  "Beinstrecker": ["Leg Extension", "ფეხების გაშლა ტრენაჟორზე"],
  "Wadenheben": ["Calf Raises", "ფეხის თითებზე აწევა"],
  "Hip Thrust": ["Hip Thrust", "მენჯის აწევა (ჰიპ-თრასტი)"],
  "Abduktorenmaschine": ["Hip Abduction Machine", "აბდუქციის ტრენაჟორი"],
  "Cable Crunches": ["Cable Crunches", "მუცლის მოხრა ბლოკზე"],
  "Hanging Knee Raises": ["Hanging Knee Raises", "მუხლების აწევა კიდებაში"],
  "Plank": ["Plank", "პლანკა"],

  // Bibliothek: Hinweise & Wiederholungen
  "Grundübung": ["Compound", "ძირითადი სავარჯიშო"],
  "Obere Brust": ["Upper chest", "მკერდის ზედა ნაწილი"],
  "Maschine": ["Machine", "ტრენაჟორი"],
  "Isolation": ["Isolation", "იზოლაცია"],
  "Körpergewicht": ["Bodyweight", "საკუთარი წონა"],
  "Vertikaler Zug": ["Vertical pull", "ვერტიკალური წევა"],
  "Horizontaler Zug": ["Horizontal pull", "ჰორიზონტალური წევა"],
  "Rudern": ["Row", "ნიჩბოსნური წევა"],
  "Hintere Schulter": ["Rear delts", "მხრის უკანა ნაწილი"],
  "Unterer Rücken": ["Lower back", "წელი"],
  "Seitliche Schulter": ["Side delts", "მხრის გვერდითი ნაწილი"],
  "Langer Kopf": ["Long head", "გრძელი თავი"],
  "Brachialis": ["Brachialis", "მხრის კუნთი (ბრაქიალისი)"],
  "Mehrgelenksübung": ["Multi-joint", "მრავალსახსროვანი"],
  "Quadrizeps": ["Quads", "ოთხთავა კუნთი"],
  "Beinbeuger/Gesäß": ["Hamstrings/glutes", "ბარძაყის უკანა/დუნდულები"],
  "Gesäß/Beinbeuger": ["Glutes/hamstrings", "დუნდულები/ბარძაყის უკანა"],
  "Waden": ["Calves", "წვივები"],
  "Seitliches Gesäß": ["Side glutes", "დუნდულის გვერდითი ნაწილი"],
  "Unterer Bauch": ["Lower abs", "მუცლის ქვედა ნაწილი"],
  "Core": ["Core", "კორი"],
  "Eigene Übung": ["Custom exercise", "საკუთარი სავარჯიშო"],
  "eigene Übung": ["custom exercise", "საკუთარი სავარჯიშო"],
  "nahe ans Limit": ["close to failure", "ზღვრამდე"],
  "30–60 Sek.": ["30–60 sec", "30–60 წმ"],

  // Geräte
  "Langhantel + Bank": ["Barbell + bench", "შტანგა + სკამი"],
  "Kurzhanteln + Schrägbank": ["Dumbbells + incline bench", "ჰანტელები + დახრილი სკამი"],
  "Kabelzug": ["Cable machine", "ბლოკური ტრენაჟორი"],
  "ohne Gerät": ["no equipment", "ინვენტარის გარეშე"],
  "Klimmzugstange": ["Pull-up bar", "ტურნიკი"],
  "Maschine / Kurzhanteln": ["Machine / dumbbells", "ტრენაჟორი / ჰანტელები"],
  "Kurzhanteln": ["Dumbbells", "ჰანტელები"],
  "Hyperextension-Bank": ["Hyperextension bench", "ჰიპერექსტენზიის სკამი"],
  "Langhantel": ["Barbell", "შტანგა"],
  "Kurzhantel": ["Dumbbell", "ჰანტელი"],
  "Langhantel + Rack": ["Barbell + rack", "შტანგა + სადგამი"],
  "Kurzhanteln / Maschine": ["Dumbbells / machine", "ჰანტელები / ტრენაჟორი"],

  // Tage
  "Montag": ["Monday", "ორშაბათი"],
  "Dienstag": ["Tuesday", "სამშაბათი"],
  "Mittwoch": ["Wednesday", "ოთხშაბათი"],
  "Donnerstag": ["Thursday", "ხუთშაბათი"],
  "Freitag": ["Friday", "პარასკევი"],
  "Samstag": ["Saturday", "შაბათი"],
  "Sonntag": ["Sunday", "კვირა"],

  // Profil
  "Anfänger": ["Beginner", "დამწყები"],
  "Fortgeschritten": ["Intermediate", "საშუალო დონე"],
  "Sehr erfahren": ["Advanced", "გამოცდილი"],
  "45–60 Minuten": ["45–60 minutes", "45–60 წუთი"],
  "60–75 Minuten": ["60–75 minutes", "60–75 წუთი"],
  "90 Minuten": ["90 minutes", "90 წუთი"],
  "45–60 Min.": ["45–60 min", "45–60 წთ"],
  "60–75 Min.": ["60–75 min", "60–75 წთ"],
  "90 Min.": ["90 min", "90 წთ"],
  "Fettabbau und Muskelerhalt": ["Fat loss & keep muscle", "ცხიმის წვა და კუნთის შენარჩუნება"],
  "Muskelaufbau": ["Muscle gain", "კუნთის მატება"],
  "Kraftsteigerung": ["Strength gain", "ძალის გაზრდა"],
  "Allgemeine Fitness": ["General fitness", "ზოგადი ფიტნესი"],
  "Wenig aktiv (Bürojob)": ["Lightly active (office job)", "ნაკლებად აქტიური (ოფისი)"],
  "Aktiv": ["Active", "აქტიური"],
  "Sehr aktiv (körperliche Arbeit)": ["Very active (physical work)", "ძალიან აქტიური (ფიზიკური შრომა)"],
  "Männlich": ["Male", "კაცი"],
  "Weiblich": ["Female", "ქალი"],

  // Plan-Vorlagen
  "Ganzkörper": ["Full body", "მთელი სხეული"],
  "3× pro Woche · ideal zum Starten und für Fettabbau": ["3× per week · ideal to start and for fat loss", "კვირაში 3× · იდეალურია დასაწყებად და ცხიმის წვისთვის"],
  "Push / Pull / Beine": ["Push / Pull / Legs", "Push / Pull / ფეხები"],
  "3× pro Woche · Fortgeschrittene, Muskelaufbau": ["3× per week · intermediate, muscle gain", "კვირაში 3× · საშუალო დონე, კუნთის მატება"],
  "Ober- / Unterkörper": ["Upper / Lower body", "ზედა / ქვედა ტანი"],
  "4× pro Woche · mehr Volumen pro Muskel": ["4× per week · more volume per muscle", "კვირაში 4× · მეტი მოცულობა თითო კუნთზე"],
  "Einsteiger an Geräten": ["Machines for beginners", "დამწყებთათვის ტრენაჟორებზე"],
  "2× pro Woche · einfach und sicher": ["2× per week · simple and safe", "კვირაში 2× · მარტივი და უსაფრთხო"],

  // KI
  "hoch": ["high", "მაღალი"],
  "mittel": ["medium", "საშუალო"],
  "niedrig": ["low", "დაბალი"],
};
