/* GIO-Trainer – Stammdaten (1:1 aus Version 1.0 übernommen) */
"use strict";

const APP_VERSION = "3.3.2";

const GROUPS = ["Brust", "Rücken", "Schulter", "Bizeps", "Trizeps", "Beine", "Gesäß", "Bauch"];

// [Name, Sätze, Wiederholungen, Info]
const BASE_LIBRARY = {
  "Brust": [
    ["Bankdrücken Langhantel", 3, "6–10", "Grundübung"],
    ["Schrägbankdrücken Kurzhanteln", 3, "8–12", "Obere Brust"],
    ["Brustpresse", 2, "10–12", "Maschine"],
    ["Cable Flys", 2, "12–15", "Isolation"],
    ["Liegestütze", 2, "nahe ans Limit", "Körpergewicht"],
  ],
  "Rücken": [
    ["Latzug zur Brust", 3, "8–12", "Vertikaler Zug"],
    ["Klimmzüge", 3, "6–10", "Vertikaler Zug"],
    ["Brustgestütztes Rudern", 3, "8–12", "Horizontaler Zug"],
    ["Kabelrudern", 2, "10–12", "Rudern"],
    ["Reverse Flys", 2, "12–15", "Hintere Schulter"],
    ["Rückenstrecker", 2, "10–15", "Unterer Rücken"],
  ],
  "Schulter": [
    ["Schulterdrücken", 3, "6–10", "Grundübung"],
    ["Seitheben", 3, "12–15", "Seitliche Schulter"],
    ["Reverse Flys", 2, "12–15", "Hintere Schulter"],
  ],
  "Bizeps": [
    ["Langhantelcurls", 3, "8–12", "Bizeps"],
    ["Schrägbank-Kurzhantelcurls", 2, "10–12", "Langer Kopf"],
    ["Hammercurls", 2, "10–12", "Brachialis"],
  ],
  "Trizeps": [
    ["Trizepsdrücken am Kabel", 3, "10–12", "Trizeps"],
    ["Overhead-Trizepsstrecken", 2, "10–15", "Langer Kopf"],
    ["Enges Bankdrücken", 2, "8–10", "Mehrgelenksübung"],
  ],
  "Beine": [
    ["Kniebeugen", 3, "6–10", "Quadrizeps"],
    ["Beinpresse", 3, "10–12", "Quadrizeps"],
    ["Rumänisches Kreuzheben", 3, "8–10", "Beinbeuger/Gesäß"],
    ["Beinstrecker", 2, "12–15", "Quadrizeps"],
    ["Wadenheben", 3, "12–20", "Waden"],
  ],
  "Gesäß": [
    ["Hip Thrust", 3, "8–12", "Gesäß"],
    ["Rumänisches Kreuzheben", 3, "8–10", "Gesäß/Beinbeuger"],
    ["Abduktorenmaschine", 2, "12–15", "Seitliches Gesäß"],
  ],
  "Bauch": [
    ["Cable Crunches", 3, "12–15", "Bauch"],
    ["Hanging Knee Raises", 3, "10–15", "Unterer Bauch"],
    ["Plank", 3, "30–60 Sek.", "Core"],
  ],
};

// Hauptmuskel / unterstützende Muskeln je Übung
const BASE_MAP = {
  "Bankdrücken Langhantel": [["Brust"], ["Schulter", "Trizeps"]],
  "Schrägbankdrücken Kurzhanteln": [["Brust"], ["Schulter", "Trizeps"]],
  "Brustpresse": [["Brust"], ["Schulter", "Trizeps"]],
  "Cable Flys": [["Brust"], ["Schulter"]],
  "Liegestütze": [["Brust"], ["Schulter", "Trizeps", "Bauch"]],
  "Latzug zur Brust": [["Rücken"], ["Bizeps", "Schulter"]],
  "Klimmzüge": [["Rücken"], ["Bizeps", "Schulter"]],
  "Brustgestütztes Rudern": [["Rücken"], ["Bizeps", "Schulter"]],
  "Kabelrudern": [["Rücken"], ["Bizeps", "Schulter"]],
  "Rückenstrecker": [["Rücken"], ["Gesäß", "Beine"]],
  "Schulterdrücken": [["Schulter"], ["Trizeps"]],
  "Seitheben": [["Schulter"], []],
  "Reverse Flys": [["Schulter"], ["Rücken"]],
  "Langhantelcurls": [["Bizeps"], []],
  "Schrägbank-Kurzhantelcurls": [["Bizeps"], []],
  "Hammercurls": [["Bizeps"], []],
  "Trizepsdrücken am Kabel": [["Trizeps"], []],
  "Overhead-Trizepsstrecken": [["Trizeps"], ["Schulter"]],
  "Enges Bankdrücken": [["Trizeps"], ["Brust", "Schulter"]],
  "Kniebeugen": [["Beine", "Gesäß"], ["Bauch"]],
  "Beinpresse": [["Beine"], ["Gesäß"]],
  "Rumänisches Kreuzheben": [["Beine", "Gesäß"], ["Rücken"]],
  "Beinstrecker": [["Beine"], []],
  "Wadenheben": [["Beine"], []],
  "Hip Thrust": [["Gesäß"], ["Beine"]],
  "Abduktorenmaschine": [["Gesäß"], []],
  "Cable Crunches": [["Bauch"], []],
  "Hanging Knee Raises": [["Bauch"], ["Schulter"]],
  "Plank": [["Bauch"], ["Schulter", "Gesäß"]],
};

const ALIASES = [
  ["brust", "Brust"], ["chest", "Brust"], ["push", "Brust"],
  ["rücken", "Rücken"], ["ruecken", "Rücken"], ["rucken", "Rücken"], ["back", "Rücken"], ["pull", "Rücken"],
  ["schulter", "Schulter"], ["schultern", "Schulter"], ["shoulder", "Schulter"], ["shoulders", "Schulter"],
  ["bizeps", "Bizeps"], ["biceps", "Bizeps"], ["arme", "Bizeps"],
  ["trizeps", "Trizeps"], ["triceps", "Trizeps"],
  ["beine", "Beine"], ["bein", "Beine"], ["legs", "Beine"], ["unterkörper", "Beine"],
  ["gesäß", "Gesäß"], ["gesaess", "Gesäß"], ["gesass", "Gesäß"], ["po", "Gesäß"], ["glutes", "Gesäß"],
  ["bauch", "Bauch"], ["abs", "Bauch"], ["core", "Bauch"],
  ["arms", "Bizeps"], ["leg", "Beine"], ["glute", "Gesäß"], ["butt", "Gesäß"], ["abdominals", "Bauch"],
  // Georgisch
  ["მკერდი", "Brust"], ["ზურგი", "Rücken"], ["მხრები", "Schulter"], ["მხარი", "Schulter"],
  ["ბიცეფსი", "Bizeps"], ["ხელები", "Bizeps"], ["ტრიცეფსი", "Trizeps"],
  ["ფეხები", "Beine"], ["ფეხი", "Beine"], ["დუნდულები", "Gesäß"], ["დუნდული", "Gesäß"],
  ["მუცელი", "Bauch"], ["პრესი", "Bauch"],
];

const DAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const LEVELS = ["Anfänger", "Fortgeschritten", "Sehr erfahren"];
const DURATIONS = ["45–60 Minuten", "60–75 Minuten", "90 Minuten"];
const DURATION_SLOTS = { "45–60 Minuten": 6, "60–75 Minuten": 8, "90 Minuten": 10 };
const GOALS = ["Fettabbau und Muskelerhalt", "Muskelaufbau", "Kraftsteigerung", "Allgemeine Fitness"];
const ACTIVITY = [["Wenig aktiv (Bürojob)", 1.4], ["Aktiv", 1.55], ["Sehr aktiv (körperliche Arbeit)", 1.75]];
const GOAL_MAP_V04 = { "Fettabbau": "Fettabbau und Muskelerhalt", "Fitness & Gesundheit": "Allgemeine Fitness" };

// ---------------- Muskelatlas (SVG-Pfade aus 1.0) ----------------
const BODY = '<ellipse cx="150" cy="26" rx="22" ry="25" fill="#eadbd0"/>' +
  '<path d="M128 53 Q110 55 108 77 L88 113 L101 166 L119 161 L132 111 L136 180 L125 250 L112 337 ' +
  'L139 345 L153 264 L165 345 L190 337 L177 250 L166 180 L170 111 L183 161 L201 166 L212 113 ' +
  'L192 77 Q190 55 172 53Z" fill="#eadbd0"/>';
const FRONT = [
  ["Brust", "M113 78 Q132 65 149 82 L146 119 Q127 125 113 103Z"],
  ["Brust", "M151 82 Q169 65 187 78 L187 103 Q173 125 154 119Z"],
  ["Schulter", "M106 72 L128 83 L117 119 L99 108Z"],
  ["Schulter", "M194 72 L172 83 L183 119 L201 108Z"],
  ["Bizeps", "M101 114 L118 115 L123 160 L108 164Z"],
  ["Bizeps", "M199 114 L182 115 L177 160 L192 164Z"],
  ["Bauch", "M135 128 Q150 120 165 128 L164 194 Q150 202 136 194Z"],
  ["Beine", "M132 204 L149 204 L145 270 L127 331 L112 327 L124 260Z"],
  ["Beine", "M151 204 L168 204 L176 260 L188 327 L173 331 L155 270Z"],
];
const BACK = [
  ["Rücken", "M112 77 Q132 61 149 83 L146 177 Q126 167 115 128Z"],
  ["Rücken", "M151 83 Q170 61 188 77 L185 128 Q174 167 154 177Z"],
  ["Schulter", "M105 72 L128 84 L117 119 L98 108Z"],
  ["Schulter", "M195 72 L172 84 L183 119 L202 108Z"],
  ["Trizeps", "M100 114 L117 117 L123 162 L108 165Z"],
  ["Trizeps", "M200 114 L183 117 L177 162 L192 165Z"],
  ["Gesäß", "M130 180 Q150 166 170 180 L174 217 Q150 235 126 217Z"],
  ["Beine", "M132 226 L149 226 L145 270 L127 331 L112 327 L124 260Z"],
  ["Beine", "M151 226 L168 226 L176 260 L188 327 L173 331 L155 270Z"],
];

// ---------------- Trainingsplan-Vorlagen ----------------
const TEMPLATES = [
  { id: "full3", name: "Ganzkörper", sub: "3× pro Woche · ideal zum Starten und für Fettabbau", days: [
    ["Montag", ["Kniebeugen", "Bankdrücken Langhantel", "Brustgestütztes Rudern", "Schulterdrücken", "Langhantelcurls", "Plank"]],
    ["Mittwoch", ["Rumänisches Kreuzheben", "Schrägbankdrücken Kurzhanteln", "Latzug zur Brust", "Seitheben", "Trizepsdrücken am Kabel", "Hanging Knee Raises"]],
    ["Freitag", ["Beinpresse", "Brustpresse", "Kabelrudern", "Hip Thrust", "Hammercurls", "Cable Crunches"]],
  ] },
  { id: "ppl3", name: "Push / Pull / Beine", sub: "3× pro Woche · Fortgeschrittene, Muskelaufbau", days: [
    ["Montag", ["Bankdrücken Langhantel", "Schrägbankdrücken Kurzhanteln", "Schulterdrücken", "Seitheben", "Trizepsdrücken am Kabel", "Overhead-Trizepsstrecken"]],
    ["Mittwoch", ["Klimmzüge", "Brustgestütztes Rudern", "Latzug zur Brust", "Reverse Flys", "Langhantelcurls", "Hammercurls"]],
    ["Freitag", ["Kniebeugen", "Rumänisches Kreuzheben", "Beinpresse", "Beinstrecker", "Wadenheben", "Hanging Knee Raises"]],
  ] },
  { id: "ul4", name: "Ober- / Unterkörper", sub: "4× pro Woche · mehr Volumen pro Muskel", days: [
    ["Montag", ["Bankdrücken Langhantel", "Brustgestütztes Rudern", "Schulterdrücken", "Latzug zur Brust", "Langhantelcurls", "Trizepsdrücken am Kabel"]],
    ["Dienstag", ["Kniebeugen", "Rumänisches Kreuzheben", "Beinstrecker", "Wadenheben", "Plank"]],
    ["Donnerstag", ["Schrägbankdrücken Kurzhanteln", "Klimmzüge", "Seitheben", "Kabelrudern", "Hammercurls", "Overhead-Trizepsstrecken"]],
    ["Freitag", ["Beinpresse", "Hip Thrust", "Rumänisches Kreuzheben", "Abduktorenmaschine", "Cable Crunches"]],
  ] },
  { id: "beg2", name: "Einsteiger an Geräten", sub: "2× pro Woche · einfach und sicher", days: [
    ["Dienstag", ["Beinpresse", "Brustpresse", "Latzug zur Brust", "Beinstrecker", "Seitheben", "Plank"]],
    ["Donnerstag", ["Beinstrecker", "Kabelrudern", "Schulterdrücken", "Hip Thrust", "Trizepsdrücken am Kabel", "Cable Crunches"]],
  ] },
];

// ---------------- Geräte & Alternativen (für „Übung tauschen“) ----------------
const EQUIP = {
  "Bankdrücken Langhantel": "Langhantel + Bank", "Schrägbankdrücken Kurzhanteln": "Kurzhanteln + Schrägbank",
  "Brustpresse": "Maschine", "Cable Flys": "Kabelzug", "Liegestütze": "ohne Gerät",
  "Latzug zur Brust": "Maschine", "Klimmzüge": "Klimmzugstange", "Brustgestütztes Rudern": "Maschine / Kurzhanteln",
  "Kabelrudern": "Kabelzug", "Reverse Flys": "Kurzhanteln", "Rückenstrecker": "Hyperextension-Bank",
  "Schulterdrücken": "Kurzhanteln", "Seitheben": "Kurzhanteln",
  "Langhantelcurls": "Langhantel", "Schrägbank-Kurzhantelcurls": "Kurzhanteln + Schrägbank", "Hammercurls": "Kurzhanteln",
  "Trizepsdrücken am Kabel": "Kabelzug", "Overhead-Trizepsstrecken": "Kurzhantel", "Enges Bankdrücken": "Langhantel + Bank",
  "Kniebeugen": "Langhantel + Rack", "Beinpresse": "Maschine", "Rumänisches Kreuzheben": "Langhantel",
  "Beinstrecker": "Maschine", "Wadenheben": "Kurzhanteln / Maschine",
  "Hip Thrust": "Langhantel + Bank", "Abduktorenmaschine": "Maschine",
  "Cable Crunches": "Kabelzug", "Hanging Knee Raises": "Klimmzugstange", "Plank": "ohne Gerät",
};
// Übungen mit gleichem Bewegungsmuster zuerst
const ALTERNATIVES = {
  "Bankdrücken Langhantel": ["Brustpresse", "Schrägbankdrücken Kurzhanteln", "Liegestütze", "Cable Flys"],
  "Schrägbankdrücken Kurzhanteln": ["Bankdrücken Langhantel", "Brustpresse", "Liegestütze", "Cable Flys"],
  "Brustpresse": ["Bankdrücken Langhantel", "Schrägbankdrücken Kurzhanteln", "Liegestütze", "Cable Flys"],
  "Cable Flys": ["Brustpresse", "Schrägbankdrücken Kurzhanteln", "Liegestütze"],
  "Liegestütze": ["Brustpresse", "Bankdrücken Langhantel", "Schrägbankdrücken Kurzhanteln"],
  "Latzug zur Brust": ["Klimmzüge", "Kabelrudern", "Brustgestütztes Rudern"],
  "Klimmzüge": ["Latzug zur Brust", "Kabelrudern", "Brustgestütztes Rudern"],
  "Brustgestütztes Rudern": ["Kabelrudern", "Latzug zur Brust", "Reverse Flys"],
  "Kabelrudern": ["Brustgestütztes Rudern", "Latzug zur Brust", "Klimmzüge"],
  "Reverse Flys": ["Brustgestütztes Rudern", "Kabelrudern", "Seitheben"],
  "Rückenstrecker": ["Rumänisches Kreuzheben", "Hip Thrust"],
  "Schulterdrücken": ["Seitheben", "Brustpresse", "Reverse Flys"],
  "Seitheben": ["Schulterdrücken", "Reverse Flys"],
  "Langhantelcurls": ["Hammercurls", "Schrägbank-Kurzhantelcurls"],
  "Schrägbank-Kurzhantelcurls": ["Langhantelcurls", "Hammercurls"],
  "Hammercurls": ["Langhantelcurls", "Schrägbank-Kurzhantelcurls"],
  "Trizepsdrücken am Kabel": ["Overhead-Trizepsstrecken", "Enges Bankdrücken", "Liegestütze"],
  "Overhead-Trizepsstrecken": ["Trizepsdrücken am Kabel", "Enges Bankdrücken"],
  "Enges Bankdrücken": ["Trizepsdrücken am Kabel", "Overhead-Trizepsstrecken", "Liegestütze"],
  "Kniebeugen": ["Beinpresse", "Beinstrecker", "Hip Thrust"],
  "Beinpresse": ["Kniebeugen", "Beinstrecker", "Hip Thrust"],
  "Rumänisches Kreuzheben": ["Hip Thrust", "Rückenstrecker"],
  "Beinstrecker": ["Beinpresse", "Kniebeugen"],
  "Wadenheben": ["Beinpresse"],
  "Hip Thrust": ["Rumänisches Kreuzheben", "Kniebeugen", "Abduktorenmaschine"],
  "Abduktorenmaschine": ["Hip Thrust", "Kniebeugen"],
  "Cable Crunches": ["Hanging Knee Raises", "Plank"],
  "Hanging Knee Raises": ["Cable Crunches", "Plank"],
  "Plank": ["Cable Crunches", "Hanging Knee Raises"],
};
