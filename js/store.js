/* GIO-Trainer – Datenspeicher & Logik (läuft komplett auf dem iPhone) */
"use strict";

const STORE_KEY = "gio-trainer-data";
const DRAFT_KEY = "gio-trainer-draft";
const SAFETY_KEY = "gio-trainer-vor-restore";

function emptyData() {
  return {
    app: "GIO-Trainer", schema: 1,
    profile: { name: "", goal: "Fettabbau und Muskelerhalt", level: "Fortgeschritten", sex: "Männlich",
               age: null, height: null, weight: null, activity: "Aktiv", weekly_target: 3 },
    workouts: [],   // {id, day, focus, level, duration, created_at, exercises:[{id, muscle, name, sets, reps}]}
    logs: [],       // {id, workout_day, performed_on, notes, sets:[{id, exercise, set_no, weight, reps}]}
    custom: [],     // {id, name, muscle, sets, reps, primary:[], secondary:[]}
    bodyweight: [], // {date, weight}
    food: [],       // {id, date, name, kcal, p, c, f}
    daily: {},      // "YYYY-MM-DD": {water, steps, sleepMin, deep, rem, rhr, …}
    meta: {},
    nextId: 1,
  };
}

function normalize(d) {
  const base = emptyData();
  if (!d || typeof d !== "object") return base;
  const out = Object.assign(base, d);
  out.profile = Object.assign(emptyData().profile, d.profile || {});
  for (const k of ["workouts", "logs", "custom", "bodyweight", "food"]) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.meta || typeof out.meta !== "object") out.meta = {};
  if (!out.daily || typeof out.daily !== "object" || Array.isArray(out.daily)) out.daily = {};
  out.workouts.forEach(w => { if (!Array.isArray(w.exercises)) w.exercises = []; });
  out.logs.forEach(l => { if (!Array.isArray(l.sets)) l.sets = []; });
  out.custom.forEach(c => { c.primary = c.primary || []; c.secondary = c.secondary || []; });
  // nextId muss größer als jede vergebene ID sein
  let max = 0;
  const bump = x => { if (typeof x.id === "number" && x.id > max) max = x.id; };
  out.workouts.forEach(w => { bump(w); w.exercises.forEach(bump); });
  out.logs.forEach(l => { bump(l); l.sets.forEach(bump); });
  out.custom.forEach(bump);
  out.food.forEach(bump);
  out.nextId = Math.max(out.nextId || 1, max + 1);
  return out;
}

let memoryFallback = null;
function storageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return memoryFallback && memoryFallback[key] || null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch (e) { memoryFallback = memoryFallback || {}; memoryFallback[key] = value; return false; }
}
function storageRemove(key) {
  try { localStorage.removeItem(key); } catch (e) { if (memoryFallback) delete memoryFallback[key]; }
}

function loadData() {
  try { const raw = storageGet(STORE_KEY); if (raw) return normalize(JSON.parse(raw)); } catch (e) { /* defekt */ }
  return emptyData();
}

let DB = loadData();

function saveData() {
  const ok = storageSet(STORE_KEY, JSON.stringify(DB));
  if (!ok) toast(tr("Achtung: Speichern auf dem iPhone fehlgeschlagen – bitte Backup erstellen."), "error");
  return ok;
}
function newId() { return DB.nextId++; }

// ---------------- Hilfsfunktionen ----------------
const todayISO = () => toISO(new Date());
function toISO(d) {
  const z = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function fmtDate(iso) {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return d && m && y ? `${d}.${m}.${y}` : String(iso);
}
function weekdayIndex(d = new Date()) { return (d.getDay() + 6) % 7; } // Mo=0
function todayName() { return DAYS[weekdayIndex()]; }
function fmtNum(x, digits = 0) {
  return Number(x || 0).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
/** Zahl für Eingabefelder: ohne Tausenderpunkt, damit parseNum sie wieder richtig liest */
function fmtIn(x, digits = 0) {
  return Number(x || 0).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
}
function fmtKg(x) {
  const n = Number(x || 0);
  return n.toLocaleString(LOCALE, { maximumFractionDigits: 2, useGrouping: false });
}
function parseNum(v) {
  if (v === null || v === undefined) return 0;
  const n = parseFloat(String(v).replace(",", ".").trim());
  return isFinite(n) ? n : 0;
}
// Pythons round() rundet .5 auf die gerade Zahl – für identische Vorschläge wie in 1.0
function pyRound(x) {
  const f = Math.floor(x), diff = x - f;
  if (Math.abs(diff - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}
const uniq = arr => [...new Set(arr)];

// ---------------- Bibliothek ----------------
function loadLibrary() {
  const lib = {};
  for (const g of Object.keys(BASE_LIBRARY)) lib[g] = BASE_LIBRARY[g].map(x => x.slice());
  const mmap = Object.assign({}, BASE_MAP);
  const customs = DB.custom.slice().sort((a, b) =>
    a.muscle.localeCompare(b.muscle, "de") || a.name.localeCompare(b.name, "de"));
  for (const c of customs) {
    (lib[c.muscle] = lib[c.muscle] || []).push([c.name, Number(c.sets) || 3, c.reps || "8–12", "Eigene Übung"]);
    const prim = c.primary && c.primary.length ? c.primary : (GROUPS.includes(c.muscle) ? [c.muscle] : []);
    mmap[c.name] = [prim, c.secondary || []];
  }
  return { lib, mmap, customs };
}

function findGroups(text) {
  const tokens = (text || "").toLowerCase().split(/[^\p{L}\p{N}_]+/u).filter(Boolean);
  const found = [];
  for (const [alias, group] of ALIASES) if (tokens.includes(alias) && !found.includes(group)) found.push(group);
  return found;
}

function suggestExercises(lib, groups, level, duration) {
  const slots = DURATION_SLOTS[duration] || 8;
  const perGroup = Math.max(2, pyRound(slots / Math.max(1, groups.length)));
  const result = [], seen = new Set();
  for (const g of groups) {
    let taken = 0;
    for (let [name, sets, reps, tag] of (lib[g] || [])) {
      if (seen.has(name)) continue;
      if (level === "Anfänger") sets = Math.max(2, sets - 1);
      result.push({ muscle: g, name, sets, reps, tag, def: taken < perGroup });
      seen.add(name);
      taken++;
    }
  }
  return result;
}

// ---------------- Workouts ----------------
function getWorkouts() {
  return DB.workouts.slice().sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day));
}
function workoutLabel(w) {
  const groups = uniq(w.exercises.map(e => e.muscle).filter(Boolean));
  return (groups.length ? groups : [w.focus]).filter(Boolean).join(" + ");
}
function saveWorkout(day, focus, level, duration, exercises) {
  DB.workouts = DB.workouts.filter(w => w.day !== day);
  DB.workouts.push({
    id: newId(), day, focus, level, duration, created_at: new Date().toISOString().slice(0, 19),
    exercises: exercises.map(e => ({ id: newId(), muscle: e.muscle || "", name: e.name,
                                     sets: parseInt(e.sets, 10) || 1, reps: String(e.reps) })),
  });
}
function deleteWorkout(id) { DB.workouts = DB.workouts.filter(w => w.id !== id); }

function sortedLogsDesc() {
  return DB.logs.slice().sort((a, b) =>
    (b.performed_on || "").localeCompare(a.performed_on || "") || b.id - a.id);
}
function lastSetValues(exercise, setNo) {
  for (const l of sortedLogsDesc()) {
    const s = l.sets.find(x => x.exercise === exercise && x.set_no === setNo);
    if (s) return [Number(s.weight) || 0, parseInt(s.reps, 10) || 0];
  }
  return [0, 0];
}
function allSets() {
  const rows = [];
  for (const l of DB.logs) for (const s of l.sets)
    rows.push(Object.assign({}, s, { log_id: l.id, performed_on: l.performed_on, workout_day: l.workout_day }));
  rows.sort((a, b) => (a.performed_on || "").localeCompare(b.performed_on || "") || a.id - b.id);
  return rows;
}

// ---------------- Profil & Körpergewicht ----------------
function logBodyweight(weight, when) {
  if (!weight) return;
  const d = when || todayISO();
  const ex = DB.bodyweight.find(b => b.date === d);
  if (ex) ex.weight = Number(weight); else DB.bodyweight.push({ date: d, weight: Number(weight) });
  DB.bodyweight.sort((a, b) => a.date.localeCompare(b.date));
}

function nutritionTargets(p) {
  if (!(p.weight && p.height && p.age)) return null;
  const w = Number(p.weight), h = Number(p.height), a = parseInt(p.age, 10);
  const bmr = 10 * w + 6.25 * h - 5 * a + (p.sex !== "Weiblich" ? 5 : -161);
  const factor = (ACTIVITY.find(x => x[0] === p.activity) || [0, 1.55])[1];
  const tdee = bmr * factor;
  const adjust = { "Fettabbau und Muskelerhalt": -400, "Muskelaufbau": 250 }[p.goal] || 0;
  const proteinPerKg = ["Fettabbau und Muskelerhalt", "Muskelaufbau"].includes(p.goal) ? 2.0 : 1.6;
  const kcal = tdee + adjust, protein = w * proteinPerKg, fat = w * 0.8;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  return { bmr, tdee, kcal, protein, fat, carbs, proteinPerKg };
}

// ---------------- Import V0.4 (JSON) ----------------
function importV04(data) {
  const stats = { plan: 0, logs: 0, sets: 0, custom: 0 };
  for (const c of (data.custom_exercises || [])) {
    if (!c || !c.name || DB.custom.some(x => x.name === c.name)) continue;
    DB.custom.push({ id: newId(), name: c.name, muscle: c.group || "Sonstiges", sets: parseInt(c.sets || 3, 10),
                     reps: c.reps || "8–12", primary: [], secondary: [] });
    stats.custom++;
  }
  for (const [day, w] of Object.entries(data.weekly_plan || {})) {
    if (!DAYS.includes(day) || !w) continue;
    const ex = (w.exercises || []).map(e => ({ muscle: e.muscle || "", name: e.name,
      sets: parseInt(e.sets || 3, 10), reps: e.reps || "8–12" }));
    saveWorkout(day, (w.groups || []).join(", "), w.level || "Fortgeschritten", w.duration || DURATIONS[0], ex);
    stats.plan++;
  }
  for (const log of (data.workout_log || [])) {
    const valid = [];
    for (const entry of (log.entries || [])) {
      (entry.sets || []).forEach((s, i) => {
        if ((parseInt(s.reps, 10) || 0) > 0)
          valid.push({ id: newId(), exercise: entry.exercise, set_no: i + 1,
                       weight: parseNum(s.weight), reps: parseInt(s.reps, 10) });
      });
    }
    if (!valid.length) continue;
    DB.logs.push({ id: newId(), workout_day: log.day || "", performed_on: log.date || todayISO(),
                   notes: log.notes || "", sets: valid });
    stats.logs++;
    stats.sets += valid.length;
  }
  const p = data.profile || {};
  if (["name", "age", "height", "weight"].some(k => p[k])) {
    const cur = DB.profile;
    const goal = GOAL_MAP_V04[p.goal] || p.goal;
    Object.assign(cur, {
      name: p.name || cur.name, goal: GOALS.includes(goal) ? goal : cur.goal, level: p.level || cur.level,
      age: p.age || cur.age, height: p.height || cur.height, weight: p.weight || cur.weight,
    });
  }
  DB.meta.v04_imported = new Date().toISOString().slice(0, 19);
  return stats;
}

// ---------------- Wiederherstellen ----------------
function backupBeforeRestore() {
  storageSet(SAFETY_KEY, JSON.stringify({ saved_at: new Date().toISOString(), data: DB }));
}
function restoreFromBackup(obj) {
  backupBeforeRestore();
  DB = normalize(obj.data);
  saveData();
}

// ---------------- Export ----------------
function backupJSON() {
  return JSON.stringify({ app: "GIO-Trainer", schema: 1, version: APP_VERSION,
                          exported_at: new Date().toISOString(), data: DB }, null, 1);
}
function trainingCSV() {
  const esc = v => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [["Datum", "Training", "Notizen", "Übung", "Satz", "Gewicht kg", "Wiederholungen"].map(h => tr(h)).join(";")];
  const dec = LANG === "en" ? "." : ",";
  for (const l of sortedLogsDesc()) {
    const sets = l.sets.slice().sort((a, b) => a.set_no - b.set_no);
    if (!sets.length) lines.push([l.performed_on, tnLabel(l.workout_day), l.notes, "", "", "", ""].map(esc).join(";"));
    for (const s of sets)
      lines.push([l.performed_on, tnLabel(l.workout_day), l.notes, tn(s.exercise), s.set_no,
                  String(s.weight).replace(".", dec), s.reps].map(esc).join(";"));
  }
  return "﻿" + lines.join("\r\n");
}

// ---------------- Trainings-Entwurf (falls iOS die App schließt) ----------------
function loadDraft() { try { return JSON.parse(storageGet(DRAFT_KEY) || "null"); } catch (e) { return null; } }
function saveDraft(d) { storageSet(DRAFT_KEY, JSON.stringify(d)); }
function clearDraft() { storageRemove(DRAFT_KEY); }
