/* GIO-Trainer – animierte Übungsanleitungen (eigene Strichfigur, läuft offline) */
"use strict";

// Segmentlängen der Figur
const SEG = { torso: 50, ua: 27, fa: 25, th: 40, sh: 38, foot: 13, neck: 15, head: 10 };
const FLOOR = 187;

/*
 * Pose: hip [x,y], t = Richtung Hüfte→Schulter (Grad, 0 = rechts, 90 = unten),
 *       w = Handgelenk-Ziel [x,y] (oder wr = [entlang Rumpf, quer] relativ zur Schulter),
 *       a = Knöchel-Ziel [x,y], fd = Fußrichtung (Grad)
 * eb / kb = Beugerichtung von Ellbogen / Knie (+1 / −1)
 * view "front" = Ansicht von vorne (beide Seiten gespiegelt)
 * hold: plate (Langhantel), db (Kurzhantel), handle (Griff), none
 * eq: Geräte als SVG, cable: Kabelanker [x,y]
 */
const BAR = '<line x1="70" y1="14" x2="180" y2="14" class="eq-line" stroke-width="5"/>';
const SEAT = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="7" rx="3" class="eq"/><line x1="${x + w / 2}" y1="${y + 7}" x2="${x + w / 2}" y2="${FLOOR}" class="eq-line" stroke-width="4"/>`;
const BENCH = (x1, x2, y) => `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="7" rx="3" class="eq"/><line x1="${x1 + 10}" y1="${y + 7}" x2="${x1 + 10}" y2="${FLOOR}" class="eq-line" stroke-width="4"/><line x1="${x2 - 10}" y1="${y + 7}" x2="${x2 - 10}" y2="${FLOOR}" class="eq-line" stroke-width="4"/>`;
const PAD = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="eq-line" stroke-width="9" stroke-linecap="round"/>`;

const BENCH_PRESS = {
  eb: 1, kb: -1, hold: "plate", eq: BENCH(62, 166, 151),
  A: { hip: [150, 144], t: 180, w: [113, 131], a: [194, 183] },
  B: { hip: [150, 144], t: 180, w: [104, 95], a: [194, 183] },
};
const CURL = {
  eb: 1, kb: -1,
  A: { hip: [120, 105], t: -90, w: [128, 106], a: [121, 183] },
  B: { hip: [120, 105], t: -90, w: [139, 64], a: [121, 183] },
};

const ANIMS = {
  "Bankdrücken Langhantel": BENCH_PRESS,
  "Enges Bankdrücken": Object.assign({}, BENCH_PRESS, {
    A: Object.assign({}, BENCH_PRESS.A, { w: [116, 131] }), B: Object.assign({}, BENCH_PRESS.B, { w: [106, 95] }) }),
  "Schrägbankdrücken Kurzhanteln": {
    eb: 1, kb: -1, hold: "db", eq: PAD(160, 152, 100, 112) + SEAT(140, 154, 40),
    A: { hip: [150, 148], t: 215, w: [116, 110], a: [196, 183] },
    B: { hip: [150, 148], t: 215, w: [110, 70], a: [196, 183] },
  },
  "Brustpresse": {
    eb: 1, kb: -1, hold: "handle", eq: SEAT(86, 152, 48) + PAD(98, 148, 98, 88),
    A: { hip: [110, 147], t: -90, w: [127, 108], a: [152, 183] },
    B: { hip: [110, 147], t: -90, w: [160, 103], a: [152, 183] },
  },
  "Cable Flys": {
    view: "front", eb: 1, kb: -1, hold: "handle", cable: [232, 34],
    eq: '<rect x="226" y="20" width="12" height="167" rx="3" class="eq"/><rect x="2" y="20" width="12" height="167" rx="3" class="eq"/>',
    A: { hip: [120, 105], w: [190, 70], a: [128, 183] },
    B: { hip: [120, 105], w: [127, 92], a: [128, 183] },
  },
  "Liegestütze": {
    eb: 1, kb: -1, fd: 20,
    A: { hip: [117, 171], t: -8, w: [158, 183], a: [40, 182] },
    B: { hip: [111, 151], t: -24, w: [158, 183], a: [40, 182] },
  },
  "Latzug zur Brust": {
    eb: 1, kb: -1, hold: "bar", cable: [118, 0], eq: SEAT(96, 152, 44) + '<circle cx="150" cy="134" r="6" class="eq"/>',
    A: { hip: [120, 148], t: -100, w: [118, 50], a: [162, 183] },
    B: { hip: [120, 148], t: -100, w: [133, 104], a: [162, 183] },
  },
  "Klimmzüge": {
    eb: 1, kb: -1, noFloor: true, eq: BAR,
    A: { hip: [122, 118], t: -88, w: [128, 16], a: [100, 182] },
    B: { hip: [121, 88], t: -88, w: [128, 16], a: [100, 152] },
  },
  "Brustgestütztes Rudern": {
    eb: 1, kb: -1, hold: "handle", eq: SEAT(78, 154, 44) + PAD(132, 146, 152, 112) + '<line x1="152" y1="112" x2="170" y2="187" class="eq-line" stroke-width="4"/>',
    A: { hip: [100, 150], t: -58, w: [166, 146], a: [146, 183] },
    B: { hip: [100, 150], t: -58, w: [124, 126], a: [146, 183] },
  },
  "Kabelrudern": {
    eb: 1, kb: -1, hold: "handle", cable: [236, 128],
    eq: '<rect x="62" y="164" width="60" height="7" rx="3" class="eq"/><line x1="92" y1="171" x2="92" y2="187" class="eq-line" stroke-width="4"/><rect x="172" y="150" width="7" height="37" rx="2" class="eq"/>',
    A: { hip: [92, 160], t: -80, w: [148, 124], a: [168, 176] },
    B: { hip: [92, 160], t: -97, w: [112, 124], a: [168, 176] },
  },
  "Reverse Flys": {
    eb: 1, kb: -1, hold: "db",
    A: { hip: [110, 104], t: -20, w: [160, 140], a: [114, 183] },
    B: { hip: [110, 104], t: -20, w: [146, 86], a: [114, 183] },
  },
  "Rückenstrecker": {
    eb: 1, kb: 1, fd: -60,
    eq: PAD(98, 130, 122, 116) + '<circle cx="56" cy="162" r="6" class="eq"/><line x1="64" y1="187" x2="112" y2="128" class="eq-line" stroke-width="4"/>',
    A: { hip: [112, 118], t: 78, wr: [-14, 10], a: [52, 168] },
    B: { hip: [112, 118], t: -38, wr: [-14, 10], a: [52, 168] },
  },
  "Schulterdrücken": {
    eb: 1, kb: -1, hold: "db", eq: SEAT(96, 152, 44) + PAD(108, 148, 108, 70),
    A: { hip: [120, 147], t: -90, w: [129, 88], a: [162, 183] },
    B: { hip: [120, 147], t: -90, w: [124, 48], a: [162, 183] },
  },
  "Seitheben": {
    view: "front", eb: 1, kb: -1, hold: "db",
    A: { hip: [120, 105], w: [146, 104], a: [128, 183] },
    B: { hip: [120, 105], w: [190, 60], a: [128, 183] },
  },
  "Langhantelcurls": Object.assign({ hold: "plate" }, CURL),
  "Hammercurls": Object.assign({ hold: "db" }, CURL),
  "Schrägbank-Kurzhantelcurls": {
    eb: 1, kb: -1, hold: "db", eq: PAD(140, 152, 96, 84) + SEAT(120, 154, 44),
    A: { hip: [132, 148], t: 240, w: [104, 155], a: [182, 183] },
    B: { hip: [132, 148], t: 240, w: [124, 112], a: [182, 183] },
  },
  "Trizepsdrücken am Kabel": {
    eb: 1, kb: -1, hold: "handle", cable: [148, 0],
    A: { hip: [120, 105], t: -80, w: [150, 66], a: [120, 183] },
    B: { hip: [120, 105], t: -80, w: [134, 106], a: [120, 183] },
  },
  "Overhead-Trizepsstrecken": {
    eb: 1, kb: -1, hold: "db",
    A: { hip: [120, 105], t: -90, w: [106, 30], a: [121, 183] },
    B: { hip: [120, 105], t: -90, w: [123, 6], a: [121, 183] },
  },
  "Kniebeugen": {
    eb: 1, kb: -1, hold: "plateS", headFront: true, ecc: true,
    A: { hip: [120, 105], t: -88, wr: [2, -9], a: [121, 183] },
    B: { hip: [98, 150], t: -52, wr: [2, -9], a: [121, 183] },
  },
  "Beinpresse": {
    eb: 1, kb: -1, hold: "none", foot: "plate", eq: PAD(100, 158, 40, 124) + '<rect x="70" y="160" width="40" height="7" rx="3" class="eq"/>',
    A: { hip: [96, 152], t: 210, wr: [-42, 8], a: [140, 112] },
    B: { hip: [96, 152], t: 210, wr: [-42, 8], a: [156, 96] },
  },
  "Rumänisches Kreuzheben": {
    eb: 1, kb: -1, hold: "plate", ecc: true,
    A: { hip: [120, 105], t: -90, w: [124, 106], a: [122, 183] },
    B: { hip: [92, 112], t: -30, w: [129, 137], a: [122, 183] },
  },
  "Beinstrecker": {
    eb: 1, kb: -1, foot: "pad", eq: SEAT(92, 145, 46) + PAD(100, 140, 96, 84),
    A: { hip: [112, 140], t: -92, w: [112, 147], a: [152, 183] },
    B: { hip: [112, 140], t: -92, w: [112, 147], a: [188, 128] },
  },
  "Wadenheben": {
    eb: 1, kb: -1, hold: "db", eq: '<rect x="104" y="184" width="46" height="6" rx="2" class="eq"/>',
    A: { hip: [120, 103], t: -90, w: [124, 104], a: [120, 181], fd: 0 },
    B: { hip: [120, 92], t: -90, w: [124, 93], a: [120, 170], fd: 50 },
  },
  "Hip Thrust": {
    eb: 1, kb: -1, hold: "plate", eq: BENCH(14, 72, 136),
    A: { hip: [96, 166], t: 223, w: [98, 156], a: [152, 183] },
    B: { hip: [108, 128], t: 182, w: [110, 118], a: [152, 183] },
  },
  "Abduktorenmaschine": {
    view: "front", eb: 1, kb: 1, foot: "pad",
    A: { hip: [120, 105], w: [146, 104], a: [130, 183] },
    B: { hip: [120, 105], w: [146, 104], a: [168, 176] },
  },
  "Cable Crunches": {
    eb: 1, kb: -1, hold: "handle", cable: [150, 0], fd: 180,
    A: { hip: [110, 140], t: -95, wr: [-6, 9], a: [70, 182] },
    B: { hip: [112, 142], t: -12, wr: [-6, 9], a: [70, 182] },
  },
  "Hanging Knee Raises": {
    eb: 1, kb: -1, noFloor: true, eq: BAR,
    A: { hip: [122, 116], t: -89, w: [125, 16], a: [118, 192] },
    B: { hip: [124, 116], t: -86, w: [125, 16], a: [158, 120] },
  },
  "Plank": {
    eb: 1, kb: -1, fd: 20, hold: "none", isometric: true,
    A: { hip: [116, 164], t: -14, w: [192, 183], a: [40, 182] },
    B: { hip: [116, 160], t: -12, w: [192, 183], a: [40, 182] },
  },
};

// Technik-Tipps
const TIPS = {
  "Bankdrücken Langhantel": ["Schulterblätter zusammen und nach unten ziehen, Füße fest am Boden.", "Stange kontrolliert zur unteren Brust senken, Ellbogen ca. 45° vom Körper.", "Kraftvoll nach oben drücken, Gesäß bleibt auf der Bank."],
  "Schrägbankdrücken Kurzhanteln": ["Bank auf 30–45° stellen, Rücken fest anlehnen.", "Hanteln seitlich der oberen Brust absenken, bis du eine Dehnung spürst.", "Über der Brust nach oben drücken, ohne die Hanteln oben zusammenzuschlagen."],
  "Brustpresse": ["Sitz so einstellen, dass die Griffe auf Brusthöhe sind.", "Schulterblätter bleiben hinten an der Lehne.", "Arme nicht ganz durchstrecken, langsam zurückführen."],
  "Cable Flys": ["Leicht gebeugte Ellbogen, der Winkel bleibt die ganze Bewegung gleich.", "Hände in einem Bogen vor der Brust zusammenführen.", "Langsam öffnen, bis du eine Dehnung in der Brust spürst."],
  "Liegestütze": ["Körper bildet eine Linie von Kopf bis Fuß, Bauch und Gesäß anspannen.", "Hände etwas breiter als schulterbreit, Ellbogen ca. 45° vom Körper.", "Brust bis knapp über den Boden senken, dann kraftvoll hochdrücken."],
  "Latzug zur Brust": ["Oberschenkel unter den Polstern fixieren, Oberkörper leicht nach hinten.", "Stange zur oberen Brust ziehen, Ellbogen nach unten führen.", "Kontrolliert nach oben lassen, bis die Arme fast gestreckt sind."],
  "Klimmzüge": ["Aus dem toten Hang starten, Schultern aktiv nach unten ziehen.", "Brust Richtung Stange ziehen, bis das Kinn darüber ist.", "Langsam absenken, nicht schwingen."],
  "Brustgestütztes Rudern": ["Brust fest auf dem Polster, Griffe vorne auf Schulterhöhe, Ellbogen leicht gebeugt.", "Arme in einem weiten Bogen nach außen führen, bis sie seitlich auf Schulterhöhe sind.", "Schulterblätter kurz zusammendrücken, dann langsam nach vorne zurück."],
  "Kabelrudern": ["Aufrecht sitzen, Knie leicht gebeugt.", "Griff zum Bauchnabel ziehen, Brust raus.", "Ohne Schwung aus dem Rücken nach vorne lassen."],
  "Reverse Flys": ["Oberkörper nach vorne beugen, Rücken gerade.", "Arme mit leicht gebeugten Ellbogen seitlich anheben.", "Mit der hinteren Schulter arbeiten, nicht mit Schwung."],
  "Rückenstrecker": ["Hüfte liegt knapp vor dem Polster, Hände vor der Brust.", "Mit geradem Rücken nach unten beugen.", "Nur bis zur Linie mit den Beinen hochkommen, nicht überstrecken."],
  "Schulterdrücken": ["Rücken an der Lehne, Bauch angespannt.", "Hanteln auf Schulterhöhe starten.", "Nach oben drücken, ohne ins Hohlkreuz zu gehen."],
  "Seitheben": ["Leicht gebeugte Ellbogen, Schultern unten lassen.", "Arme seitlich bis Schulterhöhe heben.", "Langsam absenken, kein Schwung aus dem Körper."],
  "Langhantelcurls": ["Ellbogen bleiben eng am Körper.", "Stange kontrolliert hochcurlen, Oberkörper bleibt ruhig.", "Unten die Arme fast ganz strecken."],
  "Schrägbank-Kurzhantelcurls": ["Auf der Schrägbank zurücklehnen, Arme hängen gerade.", "Hanteln hochcurlen, Oberarme bleiben senkrecht.", "Langsam ablassen und die Dehnung im Bizeps spüren."],
  "Hammercurls": ["Hanteln im neutralen Griff (Daumen zeigen nach oben).", "Ellbogen bleiben am Körper.", "Kontrolliert hoch und runter, ohne Schwung."],
  "Trizepsdrücken am Kabel": ["Ellbogen seitlich am Körper fixieren.", "Nur die Unterarme bewegen und nach unten durchstrecken.", "Langsam zurück bis ca. 90° im Ellbogen."],
  "Overhead-Trizepsstrecken": ["Hantel mit beiden Händen über den Kopf.", "Oberarme bleiben nah am Kopf, nur die Unterarme beugen.", "Hinter dem Kopf absenken, dann nach oben strecken."],
  "Enges Bankdrücken": ["Griff etwa schulterbreit, Ellbogen eng am Körper.", "Stange zur unteren Brust senken.", "Kraftvoll aus dem Trizeps nach oben drücken."],
  "Kniebeugen": ["Füße schulterbreit, Fußspitzen leicht nach außen.", "Hüfte nach hinten und unten, Knie folgen den Fußspitzen.", "Rücken gerade, mindestens bis die Oberschenkel waagrecht sind."],
  "Beinpresse": ["Füße schulterbreit auf der Platte, Rücken fest an der Lehne.", "Knie kontrolliert zur Brust führen.", "Hochdrücken, Knie oben nicht ganz durchstrecken."],
  "Rumänisches Kreuzheben": ["Knie leicht gebeugt, Rücken bleibt gerade.", "Hüfte nach hinten schieben, Stange nah an den Beinen führen.", "Aus der Hüfte aufrichten und das Gesäß anspannen."],
  "Beinstrecker": ["Knie auf Höhe des Drehpunkts der Maschine.", "Beine nach vorne strecken, oben kurz halten.", "Kontrolliert zurück, ohne die Gewichte abzulegen."],
  "Wadenheben": ["Fußballen auf der Kante, Fersen frei.", "So hoch wie möglich auf die Zehen drücken.", "Langsam tief absenken für volle Dehnung."],
  "Hip Thrust": ["Oberer Rücken auf der Bank, Füße hüftbreit.", "Hüfte nach oben drücken, bis der Körper eine Linie bildet.", "Oben Gesäß fest anspannen, Kinn zur Brust."],
  "Abduktorenmaschine": ["Aufrecht sitzen, Rücken an der Lehne.", "Beine kontrolliert nach außen drücken.", "Langsam zurückführen, ohne die Gewichte abzulegen."],
  "Cable Crunches": ["Kniend vor dem Kabelzug, Seil neben dem Kopf.", "Oberkörper rund einrollen, Ellbogen Richtung Knie.", "Hüfte bleibt ruhig, die Arbeit macht der Bauch."],
  "Hanging Knee Raises": ["Ruhig hängen, Schultern aktiv.", "Knie kontrolliert Richtung Brust ziehen.", "Langsam absenken, nicht schwingen."],
  "Plank": ["Unterarme unter den Schultern, Körper in einer Linie.", "Bauch und Gesäß fest anspannen.", "Ruhig weiteratmen, Hüfte nicht durchhängen lassen."],
};

// ---------------- Geometrie ----------------
const rad = d => d * Math.PI / 180;
const dir = (deg, len) => [Math.cos(rad(deg)) * len, Math.sin(rad(deg)) * len];
const add = (p, v) => [p[0] + v[0], p[1] + v[1]];

/** Zwei-Glieder-Kinematik: Gelenk zwischen Start s und Ziel e */
function ik(s, e, a, b, sign) {
  const dx = e[0] - s[0], dy = e[1] - s[1];
  let d = Math.hypot(dx, dy);
  d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, d));
  const base = Math.atan2(dy, dx) * 180 / Math.PI;
  const alpha = Math.acos((a * a + d * d - b * b) / (2 * a * d)) * 180 / Math.PI;
  const joint = add(s, dir(base + sign * alpha, a));
  const endDir = Math.atan2(e[1] - joint[1], e[0] - joint[0]) * 180 / Math.PI;
  return [joint, add(joint, dir(endDir, b))];
}

const lerp = (a, b, k) => a + (b - a) * k;
const lerpP = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
function lerpAngle(a, b, k) {
  let d = ((b - a) % 360 + 540) % 360 - 180;
  return a + d * k;
}
function poseAt(def, k) { return lerpPose(def.A, def.B, k); }
function lerpPose(A, B, k) {
  const o = { hip: lerpP(A.hip, B.hip, k), t: lerpAngle(A.t === undefined ? -90 : A.t, B.t === undefined ? -90 : B.t, k), a: lerpP(A.a, B.a, k),
              fd: lerp(A.fd || 0, B.fd || 0, k) };
  if (A.w) o.w = lerpP(A.w, B.w, k); else o.wr = lerpP(A.wr, B.wr, k);
  return o;
}

function holdSvg(type, p) {
  const [x, y] = p;
  if (type === "plate") return `<circle cx="${x}" cy="${y}" r="15" class="eq-plate"/><circle cx="${x}" cy="${y}" r="3.5" class="eq-hub"/>`;
  if (type === "plateS") return `<circle cx="${x}" cy="${y}" r="12" class="eq-plate"/><circle cx="${x}" cy="${y}" r="3" class="eq-hub"/>`;
  if (type === "db") return `<circle cx="${x}" cy="${y}" r="8" class="eq-plate"/><circle cx="${x}" cy="${y}" r="2.5" class="eq-hub"/>`;
  if (type === "handle") return `<rect x="${x - 5}" y="${y - 3}" width="10" height="6" rx="2" class="eq-plate"/>`;
  if (type === "bar") return `<line x1="${x - 20}" y1="${y}" x2="${x + 20}" y2="${y}" class="eq-line" stroke-width="5" stroke-linecap="round"/>`;
  return "";
}

function limb(points, cls) {
  const pts = points.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  if (cls === "fig-far") return `<polyline points="${pts}" class="fig-far"/>`;
  return `<polyline points="${pts}" class="fig-line"/><polyline points="${pts}" class="${cls}"/>`;
}

// Aktive Muskeln an der Figur (rot = Haupt, rosa = unterstützend)
function mClass(g, M) {
  if (!M) return null;
  return M.primary.includes(g) ? "hot" : M.secondary.includes(g) ? "warm" : null;
}
const MUSKEL_DICKE = 1.35;   // Muskel-Markierungen passend zur kräftigeren Figur
function seg(p, q, f0, f1, n, off, w, c) {
  w = +(w * MUSKEL_DICKE).toFixed(1);
  n = [n[0] * MUSKEL_DICKE, n[1] * MUSKEL_DICKE];
  const a = add(add(p, [(q[0] - p[0]) * f0, (q[1] - p[1]) * f0]), n);
  const b = add(add(p, [(q[0] - p[0]) * f1, (q[1] - p[1]) * f1]), n);
  const pts = `x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"`;
  return (c === "hot" ? `<line ${pts} class="m-glow" stroke-width="${w + 6}"/>` : "") + `<line ${pts} class="m-${c}" stroke-width="${w}"/>`;
}
function blob(p, r, c) {
  r = +(r * MUSKEL_DICKE).toFixed(1);
  return (c === "hot" ? `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r + 3}" class="m-glow-f"/>` : "") +
    `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" class="m-${c}-f"/>`;
}
const angleOf = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI;
function muscleOverlay(M, J) {
  if (!M) return "";
  const { hip, sh, el, kn, an, t } = J;
  let o = "";
  const tf = dir(t + 90, 1), tb = dir(t - 90, 1);
  const sc = (v, k) => [v[0] * k, v[1] * k];
  let c;
  if ((c = mClass("Bauch", M))) o += seg(hip, sh, 0.12, 0.55, sc(tf, 3.5), 0, 6, c);
  if ((c = mClass("Brust", M))) o += seg(hip, sh, 0.62, 0.9, sc(tf, 3.5), 0, 8, c);
  if ((c = mClass("Rücken", M))) o += seg(hip, sh, 0.3, 0.92, sc(tb, 3.5), 0, 8, c);
  if ((c = mClass("Gesäß", M))) o += blob(add(hip, sc(tb, 4)), 6.5, c);
  if ((c = mClass("Beine", M))) {
    const th = angleOf(hip, kn), shn = angleOf(kn, an);
    o += seg(hip, kn, 0.15, 0.85, dir(th - 90, 3), 0, 6, c);
    o += seg(hip, kn, 0.2, 0.8, dir(th + 90, 3), 0, 5, c);
    o += seg(kn, an, 0.15, 0.6, dir(shn + 90, 2.5), 0, 5, c);
  }
  return o;
}
function muscleOverlayFront(M, cx, shY, hipY, sides) {
  if (!M) return "";
  let o = "", c;
  if ((c = mClass("Brust", M))) [-8, 8].forEach(dx => { o += blob([cx + dx, shY + 12], 7, c); });
  if ((c = mClass("Bauch", M))) o += seg([cx, hipY - 4], [cx, shY + 22], 0, 1, [0, 0], 0, 9, c);
  if ((c = mClass("Rücken", M))) [-1, 1].forEach(s => { o += seg([cx + 10 * s, hipY - 12], [cx + 15 * s, shY + 8], 0, 1, [0, 0], 0, 5, c); });
  for (const q of sides) {
    if ((c = mClass("Schulter", M))) o += blob(q.sh, 6, c);
    if ((c = mClass("Bizeps", M)) || (c = mClass("Trizeps", M))) o += seg(q.sh, q.el, 0.25, 0.85, [0, 0], 0, 5, c);
    if ((c = mClass("Gesäß", M))) o += blob([q.hp[0] + 5 * q.s, q.hp[1] + 2], 6, c);
    if ((c = mClass("Beine", M))) o += seg(q.hp, q.kn, 0.15, 0.85, [0, 0], 0, 6, c);
  }
  return o;
}

/** Zeichnet die Figur für eine Pose (inkl. Gerät) */
function figureSvg(def, P, M) {
  const fd = "fd" in def.A ? P.fd : (def.fd || 0);
  let back = "", body = "", front = "";
  const footTip = ankle => add(ankle, dir(fd, SEG.foot));
  if (def.view === "front") {
    const cx = P.hip[0], hipY = P.hip[1], shY = hipY - SEG.torso;
    const mir = q => [2 * cx - q[0], q[1]];
    const sides = [1, -1].map(s => {
      const sh = [cx + 20 * s, shY + 2], hp = [cx + 10 * s, hipY];
      const w = s === 1 ? P.w : mir(P.w), a = s === 1 ? P.a : mir(P.a);
      const [el, wr] = ik(sh, w, SEG.ua, SEG.fa, def.eb * s);
      const [kn, an] = ik(hp, a, SEG.th, SEG.sh, def.kb * s);
      return { sh, hp, el, wr, kn, an, s };
    });
    for (const q of sides) {
      if (def.cable) {
        const anc = q.s === 1 ? def.cable : mir(def.cable);
        back += `<line x1="${anc[0]}" y1="${anc[1]}" x2="${q.wr[0]}" y2="${q.wr[1]}" class="cable"/>`;
      }
      body += limb([q.hp, q.kn, q.an, [q.an[0] + 7 * q.s, q.an[1] + 3]], "fig");
      body += limb([q.sh, q.el, q.wr], "fig");
      if (def.foot === "pad") front += `<circle cx="${q.an[0]}" cy="${q.an[1] - 6}" r="6" class="eq-plate"/>`;
      front += holdSvg(def.hold, q.wr);
    }
    body = `<polygon points="${cx - 20},${shY + 2} ${cx + 20},${shY + 2} ${cx + 10},${hipY} ${cx - 10},${hipY}" class="fig-torso"/>` + body;
    body += `<line x1="${cx}" y1="${shY}" x2="${cx}" y2="${shY - 6}" class="fig"/><circle cx="${cx}" cy="${shY - SEG.neck}" r="${SEG.head}" class="fig-head"/>`;
    return back + body + muscleOverlayFront(M, cx, shY, hipY, sides) + front;
  }
  const hip = P.hip, sh = add(hip, dir(P.t, SEG.torso));
  const head = add(sh, dir(P.t, SEG.neck));
  const w = P.w || add(add(sh, dir(P.t, P.wr[0])), dir(P.t + 90, P.wr[1]));
  const [el, wr] = ik(sh, w, SEG.ua, SEG.fa, def.eb);
  const [kn, an] = ik(hip, P.a, SEG.th, SEG.sh, def.kb);
  if (def.cable) back += `<line x1="${def.cable[0]}" y1="${def.cable[1]}" x2="${wr[0]}" y2="${wr[1]}" class="cable"/>`;
  // hintere Gliedmaßen leicht versetzt und heller
  const off = [3, -2];
  back += limb([add(hip, off), add(kn, off), add(an, off), add(footTip(an), off)], "fig-far");
  back += limb([add(sh, off), add(el, off), add(wr, off)], "fig-far");
  body += limb([hip, kn, an, footTip(an)], "fig");
  body += `<line x1="${hip[0]}" y1="${hip[1]}" x2="${sh[0]}" y2="${sh[1]}" class="fig-line fig-thick-line"/><line x1="${hip[0]}" y1="${hip[1]}" x2="${sh[0]}" y2="${sh[1]}" class="fig fig-thick"/>`;
  body += `<circle cx="${head[0]}" cy="${head[1]}" r="${SEG.head}" class="fig-head"/>`;
  const ov = muscleOverlay(M, { hip, sh, el, kn, an, t: P.t });
  front += limb([sh, el, wr], "fig");
  const ua = angleOf(sh, el);
  const armOv = M ? ((mClass("Bizeps", M) ? seg(sh, el, 0.25, 0.85, dir(ua - 90, 2.5), 0, 5, mClass("Bizeps", M)) : "") +
    (mClass("Trizeps", M) ? seg(sh, el, 0.2, 0.85, dir(ua + 90, 2.5), 0, 5, mClass("Trizeps", M)) : "") +
    (mClass("Schulter", M) ? blob(sh, 6, mClass("Schulter", M)) : "")) : "";
  body += ov;
  front += armOv;
  if (def.foot === "pad") front += `<circle cx="${an[0]}" cy="${an[1]}" r="6" class="eq-plate"/>`;
  if (def.foot === "plate") {
    const pd = P.t + 90 - 180;
    const p1 = add(an, dir(pd, -16)), p2 = add(an, dir(pd, 16));
    front += `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" class="eq-line" stroke-width="6" stroke-linecap="round"/>`;
  }
  front += holdSvg(def.hold, wr);
  if (def.headFront) front += `<circle cx="${head[0]}" cy="${head[1]}" r="${SEG.head}" class="fig-head"/>`;
  return back + body + front;
}

function animSvg(name) {
  const def = ANIMS[name];
  if (!def) return "";
  const floor = def.noFloor ? "" : `<line x1="0" y1="${FLOOR + 1}" x2="240" y2="${FLOOR + 1}" class="floor"/>`;
  return `<svg viewBox="0 0 240 200" class="anim-svg" role="img" aria-label="${tr("Animation: {n}", { n: esc(tn(name)) })}">
    <rect width="240" height="200" fill="url(#animBg)"/>
    ${def.noFloor ? "" : `<ellipse cx="120" cy="${FLOOR + 2}" rx="70" ry="5" class="floor-shadow"/>`}
    ${floor}<g class="anim-eq">${def.eq || ""}</g>
    <g class="ghost">${def.isometric ? "" : figureSvg(def, poseAt(def, 1), null)}</g>
    <g data-fig>${figureSvg(def, poseAt(def, 0), musclesOf(name))}</g>
    <g class="phase-tag"><rect x="6" y="6" rx="9" width="118" height="20" class="pt-bg"/><text x="14" y="20" data-phase>${def.isometric ? tr("Position halten · ruhig atmen") : ""}</text></g></svg>`;
}

function musclesOf(name) {
  const m = (typeof MUSCLE_MAP !== "undefined" && MUSCLE_MAP && MUSCLE_MAP[name]) || BASE_MAP[name];
  return m ? { primary: m[0], secondary: m[1] } : null;
}

// ---------------- Abspielen ----------------
// Tempo wie im echten Training: Kraftphase zügig (~1 s), Rückweg kontrolliert (~2 s)
const CONC = 1000, ECC = 1900, HOLD_TOP = 450, HOLD_BOTTOM = 500;
const running = new Map();
const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Liefert {k, label}: k = 0..1 zwischen Pose A und B */
function phase(ms, def) {
  if (def.isometric) return { k: (Math.sin(ms / 900) + 1) / 2, label: tr("Position halten · ruhig atmen") };
  // ecc = Bewegung A→B ist die Absenkphase (z. B. Kniebeuge runter)
  const first = def.ecc ? ECC : CONC, second = def.ecc ? CONC : ECC;
  const total = first + HOLD_TOP + second + HOLD_BOTTOM;
  let t = ms % total;
  const up = tr("Kraftphase · ausatmen"), down = tr("Langsam zurück · einatmen");
  if (t < first) return { k: ease(t / first), label: def.ecc ? down : up };
  t -= first; if (t < HOLD_TOP) return { k: 1, label: def.ecc ? tr("Kurz halten") : tr("Kurz halten · anspannen") };
  t -= HOLD_TOP; if (t < second) return { k: 1 - ease(t / second), label: def.ecc ? up : down };
  return { k: 0, label: tr("Bereit") };
}

function startAnim(el) {
  const name = el.dataset.anim, def = ANIMS[name];
  if (!def || running.has(el)) return;
  const g = el.querySelector("[data-fig]"), tag = el.querySelector("[data-phase]"), bg = el.querySelector(".pt-bg");
  const M = musclesOf(name);
  let last = performance.now(), clock = 0, lastLabel = "";
  const step = now => {
    if (!el.isConnected) { running.delete(el); return; }
    const dt = now - last; last = now;
    if (!el.classList.contains("paused")) clock += dt * (el.classList.contains("slow") ? 0.4 : 1);
    let { k, label } = phase(clock, def);
    if (reduceMotion()) k = k > 0.5 ? 1 : 0;
    g.innerHTML = figureSvg(def, poseAt(def, k), M);
    if (label !== lastLabel && tag) {
      tag.textContent = label; lastLabel = label;
      try { bg.setAttribute("width", Math.ceil(tag.getComputedTextLength()) + 16); } catch (e) { /* egal */ }
    }
    running.set(el, requestAnimationFrame(step));
  };
  running.set(el, requestAnimationFrame(step));
}
function stopAnim(el) {
  const id = running.get(el);
  if (id) cancelAnimationFrame(id);
  running.delete(el);
}
function syncAnims(root) {
  (root || document).querySelectorAll("[data-anim]").forEach(el => {
    const det = el.closest("details");
    if (!det || det.open) startAnim(el); else stopAnim(el);
  });
}
document.addEventListener("toggle", ev => {
  if (ev.target.tagName === "DETAILS") syncAnims(ev.target);
}, true);

/** Dateiname für eigene DaVinci-Videos: "Bankdrücken Langhantel" → "bankdruecken-langhantel" */
function exerciseSlug(name) {
  return String(name).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
/** Eigenes Video anzeigen, sobald es geladen ist – sonst bleibt die Animation */
function bindExerciseVideos(root) {
  (root || document).querySelectorAll("video[data-exvideo]").forEach(v => {
    if (v.dataset.bound) return;
    v.dataset.bound = "1";
    const box = v.closest(".anim");
    v.addEventListener("loadeddata", () => { box.classList.add("has-video"); v.play().catch(() => {}); });
    v.addEventListener("error", () => v.remove());
    const src = v.querySelector("source"); if (src) src.addEventListener("error", () => v.remove());
    v.load();
  });
}

/** Komplette Anleitung: Animation, Muskeln, Tipps, Video-Link */
function howtoHtml(name, primary, secondary, opts = {}) {
  const tips = (LANG !== "de" && TIPS_I18N[LANG] && TIPS_I18N[LANG][name]) || TIPS[name];
  const q = LANG === "de" ? name + " richtige Ausführung" : (TERMS[name] ? TERMS[name][0] : name) + " proper form";
  const yt = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
  const groups = arr => esc(arr.map(g => tn(g)).join(", ") || "–");
  return `<div class="howto">
    ${ANIMS[name] ? `<div class="anim" data-anim="${esc(name)}"><video data-exvideo muted loop playsinline preload="metadata" class="ex-video"><source src="videos/${exerciseSlug(name)}.mp4?v=${APP_VERSION}" type="video/mp4"></video>${animSvg(name)}
        <div class="anim-ctl"><button type="button" class="chip" data-act="anim-pause">⏸ ${tr("Pause")}</button>
        <button type="button" class="chip" data-act="anim-slow">🐢 ${tr("Zeitlupe")}</button>
        <span class="small">${tr("Blass = Endposition")}</span></div></div>`
      : `<div class="alert info" style="margin:0 0 10px">${tr("Für diese Übung gibt es noch keine Animation – schau dir das Video an.")}</div>`}
    ${opts.noAtlas ? "" : `<div class="legend"><span><i style="background:#d92727"></i>${tr("Hauptmuskel")}</span><span><i style="background:#3f6fe0"></i>${tr("Unterstützend")}</span></div>
    <div class="atlas atlas-sm"><figure><figcaption>${tr("Vorne")}</figcaption>${bodySvg(FRONT, primary, secondary)}</figure>
      <figure><figcaption>${tr("Hinten")}</figcaption>${bodySvg(BACK, primary, secondary)}</figure></div>
    <p class="small" style="margin:8px 0 0"><b style="color:var(--ink)">${tr("Hauptmuskeln:")}</b> ${groups(primary)} ·
      <b style="color:var(--ink)">${tr("Unterstützend:")}</b> ${groups(secondary)}</p>`}
    ${tips ? `<ol class="tips">${tips.map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
    <a class="btn sm" href="${yt}" target="_blank" rel="noopener">▶ ${tr("Video auf YouTube ansehen")}</a>
  </div>`;
}

// ---------------- Kleine Übungsbilder (Thumbnails) ----------------
const THUMB_CACHE = {};
function thumbSvg(name) {
  if (THUMB_CACHE[name]) return THUMB_CACHE[name];
  const def = ANIMS[name];
  let out;
  if (!def) {
    out = `<svg viewBox="0 0 48 48" class="thumb-svg"><g fill="currentColor"><rect x="6" y="18" width="5" height="12" rx="2"/><rect x="11" y="14" width="6" height="20" rx="2"/>
      <rect x="17" y="22" width="14" height="4" rx="2"/><rect x="31" y="14" width="6" height="20" rx="2"/><rect x="37" y="18" width="5" height="12" rx="2"/></g></svg>`;
  } else {
    const fig = figureSvg(def, poseAt(def, def.isometric ? 0 : 0.85), musclesOf(name));
    // Ausschnitt einmal messen und merken
    let vb = "0 -20 240 240";
    try {
      const tmp = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      tmp.setAttribute("class", "anim-svg"); tmp.style.cssText = "position:absolute;left:-9999px;width:240px;height:200px";
      tmp.innerHTML = `<g>${def.eq || ""}${fig}</g>`;
      document.body.appendChild(tmp);
      const bb = tmp.firstChild.getBBox(); tmp.remove();
      const size = Math.max(bb.width, bb.height) * 1.12, cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
      if (size > 10) vb = `${(cx - size / 2).toFixed(1)} ${(cy - size / 2).toFixed(1)} ${size.toFixed(1)} ${size.toFixed(1)}`;
    } catch (e) { /* Standard-Ausschnitt */ }
    out = `<svg viewBox="${vb}" class="anim-svg thumb-svg" aria-hidden="true"><g>${def.eq || ""}</g>${fig}</svg>`;
  }
  THUMB_CACHE[name] = out;
  return out;
}
function exThumb(name, big) { return `<div class="thumb${big ? " big" : ""}">${thumbSvg(name)}</div>`; }
