/* GIO-Trainer 2.0 – iPhone-App (Oberfläche) */
"use strict";

const $ = s => document.querySelector(s);
const esc = s => String(s === null || s === undefined ? "" : s)
  .replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const opt = (value, label, sel) => `<option value="${esc(value)}"${sel ? " selected" : ""}>${esc(label === undefined ? value : label)}</option>`;
const isStandalone = () => window.navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

const ui = {
  page: "dashboard",
  create: null,              // {day, level, duration, groups, free, preview}
  trackId: null,
  progress: { tab: "ex", exercise: null, logId: null },
  atlas: { tab: "atlas", exercise: "Latzug zur Brust", filter: [] },
};

const PAGES = {
  dashboard: { title: "GIO-Trainer", tab: "dashboard", render: pageDashboard },
  plan:      { title: "Mein Wochenplan", tab: "plan", render: pagePlan },
  create:    { title: "Workout erstellen", tab: "plan", back: "plan", render: pageCreate },
  track:     { title: "Training tracken", tab: "track", render: pageTrack },
  progress:  { title: "Dein Fortschritt", tab: "progress", render: pageProgress },
  more:      { title: "Profil & Mehr", tab: "more", render: pageMore },
  atlas:     { title: "Übungen & Muskelatlas", tab: "more", back: "more", render: pageAtlas },
  profile:   { title: "Profil & Ziele", tab: "more", back: "more", render: pageProfile },
  data:      { title: "Daten & Backup", tab: "more", back: "more", render: pageData },
  food:      { title: "Ernährung", tab: "more", back: "more", render: pageFood },
  welcome:   { title: "Willkommen", tab: "dashboard", render: pageWelcome },
  health:    { title: "Gesundheit", tab: "more", back: "more", render: pageHealth },
  coach:     { title: "KI-Coach", tab: "more", back: "more", render: pageCoach },
  templates: { title: "Plan-Vorlagen", tab: "plan", back: "plan", render: pageTemplates },
};

let LIB, MUSCLE_MAP, CUSTOMS;

function go(page) {
  ui.page = PAGES[page] ? page : "dashboard";
  try { sessionStorage.setItem("gio-page", ui.page); } catch (e) { /* egal */ }
  render();
  window.scrollTo(0, 0);
}

function render() {
  ({ lib: LIB, mmap: MUSCLE_MAP, customs: CUSTOMS } = loadLibrary());
  applyStatic();
  const p = PAGES[ui.page];
  if (ui.page === "dashboard") $("#pageTitle").innerHTML = '<img src="icons/icon-192.png" alt="" class="tlogo">GIO-Trainer';
  else $("#pageTitle").textContent = tr(p.title);
  const back = $("#backBtn");
  back.hidden = !p.back;
  document.querySelectorAll(".tabbar button").forEach(b => b.classList.toggle("active", b.dataset.page === p.tab));
  const main = $("#main");
  main.innerHTML = p.render();
  bindCharts(main);
  if (ui.page === "track") bindTrack();
  syncAnims(main);
  bindExerciseVideos(main);
}

// ---------------- Toast ----------------
let toastTimer;
function toast(msg, kind) {
  const t = $("#toast");
  t.textContent = msg; t.className = "toast" + (kind === "error" ? " error" : ""); t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, kind === "error" ? 6000 : 3200);
}

// ======================================================================
// Dashboard
// ======================================================================
/** Sätze pro Muskelgruppe der letzten 7 Tage (Hauptmuskel = 1, unterstützend = ½) */
function weekMuscleCounts() {
  const from = shiftDay(todayISO(), -6), counts = {};
  GROUPS.forEach(g => { counts[g] = 0; });
  for (const s of allSets()) {
    if ((s.performed_on || "") < from) continue;
    const m = MUSCLE_MAP[s.exercise] || BASE_MAP[s.exercise]; if (!m) continue;
    m[0].forEach(g => { if (g in counts) counts[g] += 1; });
    m[1].forEach(g => { if (g in counts) counts[g] += 0.5; });
  }
  return counts;
}
function exerciseMeta(e) {
  const prog = progression(e.name, e.reps, parseInt(e.sets, 10) || 1);
  const w = prog.sets && prog.sets.length ? Math.max(...prog.sets.map(x => x[0] || 0)) : 0;
  return `${tr("{s} Sätze · {r} Wdh.", { s: e.sets, r: esc(tn(e.reps)) })}${w ? ` · ${fmtKg(w)} kg` : ""}`;
}
function weekStripHtml(workouts, selDay) {
  const now = new Date(), mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekdayIndex(now));
  const doneDays = new Set(DB.logs.map(l => l.performed_on));
  return `<div class="week-strip">${DAYS.map((d, i) => {
    const dt = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), iso = toISO(dt);
    const planned = workouts.some(w => w.day === d), done = doneDays.has(iso);
    return `<button class="ws-day${d === selDay ? " sel" : ""}${iso === todayISO() ? " today" : ""}${planned ? " planned" : ""}" data-act="dash-day" data-day="${d}">
      <span class="ws-name">${dayShort(d)}</span><span class="ws-num">${dt.getDate()}</span><span class="ws-dot">${done ? "✓" : planned ? "●" : ""}</span></button>`;
  }).join("")}</div>`;
}

function pageDashboard() {
  const p = DB.profile;
  const workouts = getWorkouts();
  const now = new Date();
  const weekStart = toISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekdayIndex(now)));
  const weekLogs = DB.logs.filter(l => (l.performed_on || "") >= weekStart);
  const target = parseInt(p.weekly_target, 10) || 3;
  const today = todayName();
  if (!ui.dashDay) ui.dashDay = today;
  const selW = workouts.find(w => w.day === ui.dashDay);
  const streak = weekStreak();

  let h = `<div class="lang-top"><span aria-hidden="true">🌐</span>${langPickerHtml()}</div>
    <div class="greet"><div><div class="kicker">${tn(DAYS[weekdayIndex(now)])}, ${fmtDate(todayISO()).slice(0, 6)}</div>
      <div class="greet-title">${p.name ? tr("Hallo, {n}", { n: esc(p.name) }) : tr("Los geht's")}</div></div>
      <div class="streak-chip" title="${tr("Wochen in Folge")}">🔥 ${streak}</div></div>`;

  if (!isStandalone() && !DB.meta.hide_install) {
    h += `<div class="alert info">${tr("<b>Als App installieren:</b> In Safari unten auf <b>Teilen</b> {icon} tippen, dann <b>„Zum Home-Bildschirm“</b>.", { icon: '<span aria-hidden="true">⬆︎</span>' })}
      <div style="margin-top:8px"><button class="btn sm" data-act="hide-install">${tr("Ausblenden")}</button></div></div>`;
  }
  const lastBackup = DB.meta.last_backup;
  if (DB.logs.length >= 3 && (!lastBackup || (Date.now() - new Date(lastBackup).getTime()) > 14 * 864e5)) {
    h += `<div class="alert warn">${lastBackup ? tr("💾 Dein letztes Backup ist über 2 Wochen alt.") : tr("💾 Du hast noch kein Backup erstellt.")}
      <div style="margin-top:8px"><button class="btn sm" data-act="backup-json">${tr("Jetzt sichern")}</button></div></div>`;
  }

  // ---- Mein Plan ----
  h += `<div class="sec-head"><span class="sec-title">${tr("Mein Plan")}</span><button class="linkbtn" data-act="nav" data-page="plan">${tr("Bearbeiten")} ›</button></div>`;
  h += weekStripHtml(workouts, ui.dashDay);
  if (!workouts.length) {
    h += `<div class="card plan-card"><div class="empty" style="padding:14px 0">${tr("Noch kein Plan.")}<div class="btn-row" style="margin-bottom:0">
      <button class="btn primary" data-act="nav" data-page="templates">📋 ${tr("Vorlage wählen")}</button><button class="btn" data-act="new-workout">➕ ${tr("Selbst erstellen")}</button></div></div></div>`;
  } else if (!selW) {
    const next = workouts.find(w => DAYS.indexOf(w.day) > DAYS.indexOf(ui.dashDay)) || workouts[0];
    h += `<div class="card plan-card rest-day"><div style="font-size:34px">💤</div><b>${tr("Ruhetag")}</b>
      <div class="small">${tr("Erholung gehört zum Training. Nächstes Training: <b>{day}</b> · {label}", { day: esc(tn(next.day)), label: esc(tnLabel(workoutLabel(next))) })}</div>
      <button class="btn sm" data-act="dash-day" data-day="${next.day}" style="margin-top:10px">${tr("{day} ansehen", { day: esc(tn(next.day)) })}</button></div>`;
  } else {
    const mins = { "45–60 Minuten": "45–60", "60–75 Minuten": "60–75", "90 Minuten": "90" }[selW.duration] || "60";
    h += `<div class="card plan-card"><div class="pc-head"><div><div class="pc-title">${esc(tnLabel(workoutLabel(selW)))}</div>
        <div class="small">${tr("{n} Übungen", { n: selW.exercises.length })} · ~${mins} ${tr("Min")}${selW.day === today ? ` · <b style="color:var(--green)">${tr("HEUTE")}</b>` : ""}</div></div></div>
      <div class="ex-list">${selW.exercises.map(e => `<div class="ex-row">${exThumb(e.name)}<div class="ex-info"><b>${esc(tn(e.name))}</b>
        <span class="small">${exerciseMeta(e)}</span></div></div>`).join("")}</div>
      <button class="btn start-btn" data-act="start-workout" data-id="${selW.id}">▶ ${tr("Training starten")}</button></div>`;
  }

  // ---- Diese Woche ----
  const counts = weekMuscleCounts();
  const weekSets = weekLogs.reduce((n, l) => n + l.sets.length, 0);
  const weekVol = weekLogs.reduce((n, l) => n + l.sets.reduce((m, s) => m + s.weight * s.reps, 0), 0);
  h += `<div class="sec-head"><span class="sec-title">${tr("Diese Woche")}</span><button class="linkbtn" data-act="nav" data-page="progress">${tr("Fortschritt")} ›</button></div>
    <div class="card"><div class="wk-stats">
      <div><span class="wk-v">${weekLogs.length}<small>/${target}</small></span><span class="small">${tr("Trainings")}</span></div>
      <div><span class="wk-v">${weekSets}</span><span class="small">${tr("Sätze")}</span></div>
      <div><span class="wk-v">${fmtNum(weekVol / 1000, 1)}<small> t</small></span><span class="small">${tr("Volumen")}</span></div></div>
      <div class="progress"><div style="width:${Math.min(100, weekLogs.length / Math.max(1, target) * 100)}%"></div></div>
      <div class="heat"><figure>${muscleHeatSvg("front", counts)}<figcaption>${tr("Vorne")}</figcaption></figure>
        <figure>${muscleHeatSvg("back", counts)}<figcaption>${tr("Hinten")}</figcaption></figure></div>
      <div class="heat-legend"><span><i class="mh-0"></i>0</span><span><i class="mh-1"></i>1–5</span><span><i class="mh-2"></i>6–9</span><span><i class="mh-3"></i>${tr("10+ Sätze")}</span></div></div>`;

  // ---- Heute ----
  const nt = nutritionTargets(p), today0 = dayTotals(todayISO());
  const ht = healthTargets(), td = dayData(todayISO());
  h += `<div class="sec-head"><span class="sec-title">${tr("Heute")}</span><button class="linkbtn" data-act="nav" data-page="health">${tr("Gesundheit")} ›</button></div>
    <div class="tiles">
      <div class="tile tap" data-act="nav" data-page="food"><span class="tile-ic">🍽️</span><span class="tile-v">${fmtNum(today0.kcal)}</span>
        <span class="small">${nt ? tr("von {x}", { x: fmtNum(nt.kcal) + " kcal" }) : "kcal"}</span>${nt ? `<div class="progress"><div style="width:${Math.min(100, today0.kcal / nt.kcal * 100)}%"></div></div>` : ""}</div>
      <div class="tile"><span class="tile-ic">💧</span><span class="tile-v">${fmtNum((td.water || 0) / 1000, 2)} l</span><span class="small">${tr("von {x}", { x: fmtNum(ht.water / 1000, 1) + " l" })}</span>
        <button class="btn sm" data-act="water" data-ml="250" style="margin-top:6px">${tr("+ Glas")}</button></div>
      <div class="tile tap" data-act="nav" data-page="health"><span class="tile-ic">👣</span><span class="tile-v">${td.steps ? fmtNum(td.steps) : "–"}</span><span class="small">${tr("Schritte")}</span></div>
      <div class="tile tap" data-act="nav" data-page="health"><span class="tile-ic">😴</span><span class="tile-v">${td.sleepMin ? fmtSleep(td.sleepMin, true) : "–"}</span><span class="small">${tr("Schlaf")}</span></div>
    </div>`;
  if (aiReady()) h += `<div class="card tap coach-teaser" data-act="nav" data-page="coach"><span style="font-size:26px">🤖</span><div><b>${tr("KI-Coach fragen")}</b>
    <div class="small">${tr("Wochenauswertung, nächstes Training, Ernährungstipps")}</div></div><span class="chev">›</span></div>`;

  const recent = sortedLogsDesc().slice(0, 3);
  if (recent.length) {
    h += `<div class="sec-head"><span class="sec-title">${tr("Letzte Workouts")}</span></div><div class="card">${recent.map(r => {
      const vol = r.sets.reduce((n, s) => n + s.weight * s.reps, 0);
      return `<div class="list-row"><div class="grow"><b>${esc(r.workout_day ? tnLabel(r.workout_day) : tr("Training"))}</b><div class="small">${fmtDate(r.performed_on)} · ${tr("{n} Sätze", { n: r.sets.length })} · ${fmtNum(vol)} kg${r.duration_min ? ` · ${r.duration_min} ${tr("Min")}` : ""}</div></div></div>`;
    }).join("")}</div>`;
  }
  return h;
}

function metric(label, value, small, delta) {
  return `<div class="metric"><div class="m-label">${label}</div><div class="m-value${small ? " sm" : ""}">${value}</div>${delta ? `<div class="m-delta">${delta}</div>` : ""}</div>`;
}

// ======================================================================
// Workout erstellen
// ======================================================================
function pageCreate() {
  const c = ui.create || { day: todayName(), level: LEVELS.includes(DB.profile.level) ? DB.profile.level : "Fortgeschritten",
                           duration: DURATIONS[1], groups: [], free: "", preview: null };
  ui.create = c;
  let h = `<p class="muted" style="margin-top:0">${tr("Wähle Tag und Muskelgruppen – GIO schlägt passende Übungen vor. Du kannst die Auswahl anpassen.")}</p>
  <form data-form="create-suggest" class="card">
    <label class="field"><span>${tr("Trainingstag")}</span><select name="day">${DAYS.map(d => opt(d, tn(d), d === c.day)).join("")}</select></label>
    <div class="field"><span class="small" style="font-weight:650;display:block;margin-bottom:6px">${tr("Muskelgruppen")}</span>
      <div class="chips">${Object.keys(LIB).map(g => `<label class="chip"><input type="checkbox" name="groups" value="${esc(g)}"${c.groups.includes(g) ? " checked" : ""}><span>${esc(tn(g))}</span></label>`).join("")}</div></div>
    <label class="field"><span>${tr("…oder frei eingeben")}</span><input type="text" name="free" value="${esc(c.free)}" placeholder="${tr("z. B. Push, Beine und Bauch")}" autocomplete="off"></label>
    <div class="grid2">
      <label class="field"><span>${tr("Trainingslevel")}</span><select name="level">${LEVELS.map(l => opt(l, tn(l), l === c.level)).join("")}</select></label>
      <label class="field"><span>${tr("Trainingsdauer")}</span><select name="duration">${DURATIONS.map(d => opt(d, tn(d.replace(" Minuten", " Min.")), d === c.duration)).join("")}</select></label>
    </div>
    <button class="btn primary block" type="submit">✨ ${tr("Übungen vorschlagen")}</button>
  </form>`;
  const pv = c.preview;
  if (pv) {
    h += `<h2>${esc(tn(pv.day))} · ${esc(pv.groups.map(g => tn(g)).join(" + "))}</h2>
      <div class="small" style="margin:-4px 0 10px">${esc(tn(pv.level))} · ${esc(tn(pv.duration))} · ${tr("Häkchen = kommt in den Plan")}</div>`;
    if (DB.workouts.some(w => w.day === pv.day))
      h += `<div class="alert warn">${tr("Für {day} gibt es schon ein Workout – es wird beim Speichern ersetzt.", { day: esc(tn(pv.day)) })}</div>`;
    h += `<form data-form="create-save" class="card">`;
    let current = null;
    pv.items.forEach((it, i) => {
      if (it.muscle !== current) {
        current = it.muscle;
        h += `<div class="kicker" style="margin-top:${i ? 14 : 0}px">${esc(tn(current))}</div>`;
      }
      h += `<label class="check-row"><input type="checkbox" name="item" value="${i}"${it.def ? " checked" : ""}>
        <div><b>${esc(tn(it.name))}</b><div class="small">${tr("{s} Sätze × {r}", { s: it.sets, r: esc(tn(it.reps)) })} · ${esc(tn(it.tag))}</div></div></label>`;
    });
    h += `<button class="btn primary block" type="submit" style="margin-top:12px">💾 ${tr("In meinen Wochenplan speichern")}</button></form>`;
  }
  return h;
}

// ======================================================================
// Wochenplan
// ======================================================================
function pagePlan() {
  const workouts = getWorkouts();
  let h = `<div class="btn-row" style="margin-top:0"><button class="btn primary" data-act="new-workout">➕ ${tr("Workout erstellen")}</button>
    <button class="btn" data-act="nav" data-page="templates">📋 ${tr("Vorlage wählen")}</button></div>`;
  if (!workouts.length) return h + `<div class="empty"><div class="big">📅</div>${tr("Noch keine Workouts geplant.")}</div>`;
  const allNames = uniq(Object.values(LIB).flatMap(v => v.map(x => x[0]))).sort((a, b) => tn(a).localeCompare(tn(b), LOCALE));
  for (const w of workouts) {
    h += `<div class="card"><div class="card-head"><div><div class="kicker">${esc(tn(w.day))}${w.day === todayName() ? ` <span class="badge">${tr("HEUTE")}</span>` : ""}</div>
      <h3 style="margin-top:3px">${esc(tnLabel(workoutLabel(w)))}</h3></div>
      <button class="btn sm" data-act="start-workout" data-id="${w.id}">▶︎ ${tr("Start")}</button></div>
      <div class="small" style="margin:2px 0 6px">${esc(tn(w.level))} · ${esc(tn(w.duration))}</div>`;
    if (!w.exercises.length) h += `<div class="small">${tr("Noch keine Übungen.")}</div>`;
    for (const e of w.exercises) {
      h += `<div class="list-row"><div class="grow"><b>${esc(tn(e.name))}</b><div class="small">${esc(tn(e.muscle))} · ${tr("{s} Sätze × {r}", { s: e.sets, r: esc(tn(e.reps)) })}</div></div>
        <button class="icon-btn" data-act="remove-ex" data-wid="${w.id}" data-id="${e.id}" aria-label="${tr("{n} entfernen", { n: esc(tn(e.name)) })}">✕</button></div>`;
    }
    h += `<details class="fold"><summary>${tr("Übung hinzufügen")}</summary>
      <form data-form="add-ex" data-wid="${w.id}" style="margin-top:8px">
        <label class="field"><span>${tr("Aus Bibliothek")}</span><select name="lib">${opt("", tr("– eigene eingeben –"))}${allNames.map(n => opt(n, tn(n))).join("")}</select></label>
        <label class="field"><span>${tr("…oder eigener Name")}</span><input type="text" name="own" autocomplete="off"></label>
        <label class="field"><span>${tr("Muskelgruppe (bei eigenem Namen)")}</span><select name="muscle">${Object.keys(LIB).map(g => opt(g, tn(g))).join("")}</select></label>
        <div class="grid2">
          <label class="field"><span>${tr("Sätze")}</span><input type="number" name="sets" min="1" max="10" value="3" inputmode="numeric"></label>
          <label class="field"><span>${tr("Wdh. / Dauer")}</span><input type="text" name="reps" value="8–12"></label>
        </div>
        <button class="btn primary block" type="submit">${tr("Hinzufügen")}</button>
      </form></details>
      <details class="fold"><summary>${tr("Tag löschen")}</summary>
        <button class="btn danger block" data-act="delete-day" data-id="${w.id}" style="margin-top:8px">🗑 ${tr("{day} komplett entfernen", { day: esc(tn(w.day)) })}</button>
      </details></div>`;
  }
  return h;
}

// ======================================================================
// Training tracken (+ Pausen-Timer)
// ======================================================================
/** Übungen der aktuellen Einheit – mit getauschten Übungen */
function sessionExercises(w) {
  const sw = ui.trackSwaps || {};
  return w.exercises.map((e, idx) => sw[idx] ? Object.assign({}, e, sw[idx], { orig: e.name, swapped: true }) : e);
}
function alternativesFor(e, w) {
  const { lib, mmap } = loadLibrary();
  const cur = e.name, origName = e.orig || e.name;
  const prim = (mmap[origName] || [[e.muscle]])[0];
  const used = new Set(sessionExercises(w).map(x => x.name));
  const names = [];
  const add = n => { if (n && n !== cur && !names.includes(n) && !used.has(n)) names.push(n); };
  (ALTERNATIVES[origName] || []).forEach(add);
  if (e.orig) add(e.orig);
  prim.forEach(g => (lib[g] || []).forEach(x => add(x[0])));
  (lib[e.muscle] || []).forEach(x => add(x[0]));
  return names.slice(0, 7).map(n => {
    const le = Object.values(lib).flat().find(x => x[0] === n) || [n, 3, "8–12", ""];
    const m = (mmap[n] || [[e.muscle]])[0][0] || e.muscle;
    return { name: n, muscle: m, reps: le[2], equip: EQUIP[n] || (le[3] === "Eigene Übung" ? "eigene Übung" : ""), back: n === e.orig };
  });
}
const setCount = (e, idx) => (parseInt(e.sets, 10) || 1) + (((ui.trackExtra || {})[idx]) || 0);

function pageTrack() {
  const workouts = getWorkouts();
  if (!workouts.length) return `<div class="empty"><div class="big">🏋️</div>${tr("Erstelle zuerst ein Workout im Wochenplan.")}
    <div style="margin-top:14px"><button class="btn primary" data-act="nav" data-page="templates">📋 ${tr("Vorlage wählen")}</button></div></div>`;
  const draft = loadDraft();
  if (!workouts.some(w => w.id === ui.trackId)) {
    ui.trackId = draft && workouts.some(w => w.id === draft.workoutId) ? draft.workoutId
      : (workouts.find(w => w.day === todayName()) || workouts[0]).id;
  }
  const w = workouts.find(x => x.id === ui.trackId);
  const d = draft && draft.workoutId === w.id ? draft : null;
  if (ui.trackSwapsFor !== w.id) {
    ui.trackSwaps = (d && d.swaps) || {}; ui.trackExtra = (d && d.extra) || {}; ui.trackStart = (d && d.startedAt) || 0;
    ui.trackSwapsFor = w.id;
  }
  const rest = DB.meta.rest_seconds || 90;

  let h = `<div class="session-head">
    <select class="session-select" data-change="track-workout" aria-label="${tr("Workout auswählen")}">${workouts.map(x =>
      opt(x.id, `${tn(x.day)} · ${tnLabel(workoutLabel(x))}`, x.id === w.id)).join("")}</select>
    <div class="session-stats">
      <div><span class="ss-v" id="sDur">0:00</span><span class="ss-l">${tr("Dauer")}</span></div>
      <div><span class="ss-v" id="sKcal">0</span><span class="ss-l">kcal</span></div>
      <div><span class="ss-v" id="sVol">0</span><span class="ss-l">${tr("Volumen kg")}</span></div>
      <div><span class="ss-v" id="sSets">0/0</span><span class="ss-l">${tr("Sätze")}</span></div>
    </div>
    ${ui.trackStart ? "" : `<button class="btn start-btn" data-act="session-start" style="margin-top:10px">▶ ${tr("Training starten")}</button>`}
  </div>`;
  if (!w.exercises.length) return h + `<div class="alert warn">${tr("Dieses Workout hat keine Übungen. Füge im Wochenplan welche hinzu.")}</div>`;
  if (d && !ui.trackStart) h += `<div class="alert info">${tr("Entwurf wiederhergestellt – deine Eingaben von vorhin sind noch da.")}</div>`;
  h += `<div class="rest-presets"><span class="small">${tr("Pause:")}</span>${[60, 90, 120, 180].map(s =>
    `<button class="chip${s === rest ? " on" : ""}" data-act="rest-preset" data-s="${s}">${s} s</button>`).join("")}</div>
    <form data-form="track-save" id="trackForm">`;
  const exs = sessionExercises(w);
  if (!ui.howtoOpen) ui.howtoOpen = new Set();
  exs.forEach((e, idx) => {
    const [prim, sec] = MUSCLE_MAP[e.name] || [[e.muscle].filter(m => GROUPS.includes(m)), []];
    const prog = progression(e.name, e.reps, parseInt(e.sets, 10) || 1);
    const n = setCount(e, idx);
    h += `<div class="card ex-card" data-ex="${idx}"><div class="ex-head2">${exThumb(e.name, true)}
        <div class="ex-info"><div class="ex-num">${idx + 1}/${exs.length}${EQUIP[e.name] ? " · " + esc(tn(EQUIP[e.name])) : ""}</div><b class="ex-name">${esc(tn(e.name))}</b>
          <span class="small">${tr("Ziel {s} × {r}", { s: e.sets, r: esc(tn(e.reps)) })}${prog.last ? ` · ${tr("zuletzt {x}", { x: esc(prog.last) })}` : ""}</span></div>
        <button type="button" class="icon-btn swap-ic${ui.swapOpen === idx ? " on" : ""}" data-act="swap-open" data-idx="${idx}" aria-label="${tr("Übung tauschen")}">⇄</button></div>
      ${e.swapped ? `<div class="swap-note">${tr("Heute statt <b>{x}</b>", { x: esc(tn(e.orig)) })} ·
        <button type="button" class="linkbtn" data-act="swap-undo" data-idx="${idx}">↩ ${tr("zurück")}</button> ·
        <button type="button" class="linkbtn" data-act="swap-keep" data-idx="${idx}">📌 ${tr("dauerhaft im Plan")}</button></div>` : ""}
      ${ui.swapOpen === idx ? `<div class="swap-list"><div class="small" style="font-weight:700;margin-bottom:4px">${tr("Gerät besetzt oder nicht da? Wähle eine Alternative:")}</div>
        ${alternativesFor(e, w).map(a => `<button type="button" class="swap-item" data-act="swap-to" data-idx="${idx}" data-name="${esc(a.name)}" data-muscle="${esc(a.muscle)}" data-reps="${esc(a.reps)}">
          ${exThumb(a.name)}<span class="grow"><b>${esc(tn(a.name))}</b>${a.back ? ` <span class="badge">${tr("ORIGINAL")}</span>` : ""}<span class="small">${esc(tn(a.muscle))}${a.equip ? " · " + esc(tn(a.equip)) : ""} · ${esc(tn(a.reps))} ${tr("Wdh.")}</span></span><span class="swap-go">⇄</span></button>`).join("") || `<p class="small">${tr("Keine passende Alternative in der Bibliothek.")}</p>`}
      </div>` : ""}
      ${prog.tip ? `<div class="prog-tip">💡 ${esc(prog.tip)}</div>` : ""}
      <details class="fold howto-fold" data-howto="${esc(e.name)}"${ui.howtoOpen.has(e.name) ? " open" : ""}>
        <summary>${tr("So geht's")}</summary>${howtoHtml(e.name, prim, sec)}</details>
      <div class="set-head"><span>${tr("Satz")}</span><span>kg</span><span>${tr("Wdh.")}</span><span></span></div>`;
    for (let sn = 1; sn <= n; sn++) {
      const key = `${idx}_${sn}`;
      const [sw, sr] = prog.sets[sn - 1] || prog.sets[prog.sets.length - 1] || [0, 0];
      const v = d && d.values[key] ? d.values[key] : ["", "", false];
      h += `<div class="set-row2${v[2] ? " done" : ""}" data-key="${key}">
        <div class="set-no">${sn}</div>
        <div class="stepper"><button type="button" class="st" data-act="step" data-f="w" data-d="-2.5" aria-label="${tr("weniger Gewicht")}">−</button>
          <input type="text" inputmode="decimal" name="w_${key}" value="${esc(v[0])}" placeholder="${esc(fmtKg(sw))}" autocomplete="off" aria-label="${tr("Satz {n} kg", { n: sn })}">
          <button type="button" class="st" data-act="step" data-f="w" data-d="2.5" aria-label="${tr("mehr Gewicht")}">+</button></div>
        <div class="stepper"><button type="button" class="st" data-act="step" data-f="r" data-d="-1" aria-label="${tr("weniger Wiederholungen")}">−</button>
          <input type="text" inputmode="numeric" pattern="[0-9]*" name="r_${key}" value="${esc(v[1])}" placeholder="${sr || ""}" autocomplete="off" aria-label="${tr("Satz {n} Wiederholungen", { n: sn })}">
          <button type="button" class="st" data-act="step" data-f="r" data-d="1" aria-label="${tr("mehr Wiederholungen")}">+</button></div>
        <input type="hidden" name="d_${key}" value="${v[2] ? 1 : ""}">
        <button type="button" class="check" data-act="set-done" aria-label="${tr("Satz {n} erledigt", { n: sn })}">✓</button></div>`;
    }
    h += `<div class="set-actions"><button type="button" class="btn sm" data-act="add-set" data-idx="${idx}">＋ ${tr("Satz")}</button>
      ${n > (parseInt(e.sets, 10) || 1) ? `<button type="button" class="btn sm" data-act="remove-set" data-idx="${idx}">− ${tr("Satz")}</button>` : ""}
      <button type="button" class="btn sm" data-act="mark-all" data-idx="${idx}">✓ ${tr("Alle abhaken")}</button></div></div>`;
  });
  h += `<details class="fold card"><summary>${tr("Datum & Notizen")}</summary>
      <label class="field" style="margin-top:8px"><span>${tr("Trainingsdatum")}</span><input type="date" name="date" value="${esc(d ? d.date : todayISO())}" max="2100-12-31"></label>
      <label class="field"><span>${tr("Notizen (optional)")}</span><textarea name="notes" placeholder="${tr("z. B. Energie, Technik, Bestleistung …")}">${esc(d ? d.notes : "")}</textarea></label>
      ${d ? `<button class="btn block" type="button" data-act="discard-draft">${tr("Entwurf verwerfen")}</button>` : ""}</details>
    <div class="finish-bar"><button class="btn start-btn" type="submit">✓ ${tr("Training beenden")}</button></div>
    </form>`;
  return h;
}

/** Dauer, kcal, Volumen und Satz-Zähler oben live aktualisieren */
function updateSessionStats() {
  const form = $("#trackForm"); if (!form || ui.page !== "track") return;
  let vol = 0, done = 0, total = 0;
  form.querySelectorAll("[data-key]").forEach(row => {
    total++;
    if (!row.classList.contains("done")) return;
    done++;
    const k = row.dataset.key, wi = form.elements["w_" + k], ri = form.elements["r_" + k];
    vol += parseNum(wi.value || wi.placeholder) * (parseInt(parseNum(ri.value || ri.placeholder), 10) || 0);
  });
  const mins = ui.trackStart ? (Date.now() - ui.trackStart) / 60000 : 0;
  const kg = Number(DB.profile.weight) || 75;
  const kcal = Math.round(mins * 5 * 3.5 * kg / 200); // Krafttraining ≈ 5 MET
  const sec = Math.floor(mins * 60);
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set("sDur", sec >= 3600 ? `${Math.floor(sec / 3600)}:${String(Math.floor(sec % 3600 / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`);
  set("sKcal", fmtNum(kcal)); set("sVol", fmtNum(vol)); set("sSets", `${done}/${total}`);
}
function startSession() {
  if (ui.trackStart) return;
  ui.trackStart = Date.now();
  const btn = document.querySelector('[data-act="session-start"]'); if (btn) btn.remove();
  saveTrackDraft();
}
setInterval(updateSessionStats, 1000);

/** Letzte Einheit einer Übung + Steigerungsvorschlag */
function progression(name, repsText, plannedSets) {
  const log = sortedLogsDesc().find(l => l.sets.some(s => s.exercise === name));
  const nums = String(repsText || "").match(/\d+/g) || [];
  const lo = nums.length ? parseInt(nums[0], 10) : 0, hi = nums.length ? parseInt(nums[nums.length - 1], 10) : 0;
  const timeBased = /sek|min/i.test(repsText || "");
  if (!log) return { sets: Array.from({ length: plannedSets }, () => [0, lo || 0]) };
  const sets = log.sets.filter(s => s.exercise === name).sort((a, b) => a.set_no - b.set_no);
  const out = { lastDate: log.performed_on, sets: sets.map(s => [s.weight, s.reps]) };
  const sameW = sets.every(s => s.weight === sets[0].weight);
  out.last = sameW && sets[0].weight > 0
    ? `${fmtKg(sets[0].weight)} kg × ${sets.map(s => s.reps).join(", ")}`
    : sets.map(s => (s.weight > 0 ? `${fmtKg(s.weight)}×${s.reps}` : `${s.reps} ${tr("Wdh.")}`)).join(" · ");
  if (!hi || timeBased) return out;
  const allTop = sets.length >= Math.min(plannedSets, sets.length) && sets.every(s => s.reps >= hi);
  const anyLow = sets.some(s => s.reps < lo);
  const maxW = Math.max(...sets.map(s => s.weight));
  if (allTop && maxW > 0) {
    const inc = maxW < 12 ? 1 : 2.5, next = Math.round((maxW + inc) * 10) / 10;
    out.sets = sets.map(() => [next, lo]);
    out.tip = tr("Steigerung: Diesmal {w} kg – letztes Mal hast du alle Sätze mit {hi}+ Wdh. geschafft.", { w: fmtKg(next), hi });
  } else if (allTop) {
    out.sets = sets.map(s => [0, s.reps + 1]);
    out.tip = tr("Steigerung: Versuch diesmal 1 Wiederholung mehr pro Satz.");
  } else if (anyLow && maxW > 0) {
    out.tip = tr("Gewicht halten: Ziel ist {lo}–{hi} Wdh. in jedem Satz, dann geht's hoch.", { lo, hi });
  }
  return out;
}

function readTrackForm(form) {
  const w = DB.workouts.find(x => x.id === ui.trackId);
  const fd = new FormData(form);
  const values = {}, entries = [];
  sessionExercises(w).forEach((e, idx) => {
    for (let sn = 1; sn <= setCount(e, idx); sn++) {
      const key = `${idx}_${sn}`;
      const wIn = form.elements["w_" + key], rIn = form.elements["r_" + key];
      if (!wIn || !rIn) continue;
      const wRaw = (fd.get("w_" + key) || "").trim(), rRaw = (fd.get("r_" + key) || "").trim();
      const done = fd.get("d_" + key) === "1";
      values[key] = [wRaw, rRaw, done];
      const wt = Math.max(0, parseNum(wRaw || (done ? wIn.placeholder : "")));
      const rp = Math.max(0, parseInt(parseNum(rRaw || (done ? rIn.placeholder : "")), 10) || 0);
      if (done || rRaw) entries.push({ exercise: e.name, set_no: sn, weight: wt, reps: rp });
    }
  });
  return { w, date: fd.get("date") || todayISO(), notes: fd.get("notes") || "", values, entries };
}

function saveTrackDraft() {
  const form = $("#trackForm"); if (!form) return;
  const r = readTrackForm(form);
  saveDraft({ workoutId: r.w.id, date: r.date, notes: r.notes, values: r.values, swaps: ui.trackSwaps || {},
              extra: ui.trackExtra || {}, startedAt: ui.trackStart || 0, saved_at: Date.now() });
}

function bindTrack() {
  const form = $("#trackForm"); if (!form) return;
  let t;
  form.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { saveTrackDraft(); updateSessionStats(); }, 300); });
  updateSessionStats();
  form.querySelectorAll('input[inputmode]').forEach(inp => inp.addEventListener("focus", () => inp.select()));
}

// Pausen-Timer
const rest = { end: 0, timer: null, audio: null };
function audioInit() {
  try {
    // iOS 17+: "transient" = kurzer Signalton, damit Musik nur kurz leiser wird
    if (navigator.audioSession) navigator.audioSession.type = "transient";
  } catch (e) { /* egal */ }
  try {
    rest.audio = rest.audio || new (window.AudioContext || window.webkitAudioContext)();
    if (rest.audio.state === "suspended") rest.audio.resume();
  } catch (e) { rest.audio = null; }
}
function restStart(seconds) {
  audioInit();
  rest.end = Date.now() + seconds * 1000;
  rest.alarmed = false;
  $("#restTimer").hidden = false;
  $("#restTimer").classList.remove("done");
  clearInterval(rest.timer);
  rest.timer = setInterval(restTick, 250);
  restTick();
}
function restTick() {
  const left = Math.max(0, Math.round((rest.end - Date.now()) / 1000));
  $("#restTime").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  if (left <= 0 && !rest.alarmed) {
    rest.alarmed = true;
    clearInterval(rest.timer);
    $("#restTimer").classList.add("done");
    $("#restTime").textContent = tr("Los geht's!");
    alarm();
    showAlarmFlash();
    if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 250]);
    setTimeout(() => { if (Date.now() >= rest.end) $("#restTimer").hidden = true; }, 5000);
  }
}
/** Drei kurze Alarm-Signale (je zwei schnelle, helle Töne) */
function alarm() {
  const ctx = rest.audio; if (!ctx) return;
  try {
    if (ctx.state === "suspended") ctx.resume();
    const out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    for (let burst = 0; burst < 3; burst++) {
      for (let n = 0; n < 2; n++) {
        const t0 = ctx.currentTime + 0.05 + burst * 0.75 + n * 0.2;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "square";
        o.frequency.setValueAtTime(n ? 1320 : 990, t0);
        o.connect(g); g.connect(out);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.55, t0 + 0.015);
        g.gain.setValueAtTime(0.55, t0 + 0.13);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.17);
        o.start(t0); o.stop(t0 + 0.18);
      }
    }
  } catch (e) { /* ohne Ton */ }
}
function showAlarmFlash() {
  const old = document.querySelector(".alarm-flash"); if (old) old.remove();
  const el = document.createElement("div");
  el.className = "alarm-flash"; el.setAttribute("role", "alert");
  el.innerHTML = `<div style="font-size:64px">💪</div><div class="af-big">${tr("Pause vorbei!")}</div><div class="af-sub">${tr("Nächster Satz – tippen zum Schließen")}</div>`;
  el.addEventListener("click", () => el.remove());
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

// Bildschirm anlassen, solange die App offen ist
const AWAKE_VIDEO = "data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAANybW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAApx0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAEAAAABAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAIUbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAUABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABv21pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAX9zdGJsAAAAt3N0c2QAAAAAAAAAAQAAAKdhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAEAAQABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAALWF2Y0MBQsAK/+EAFmdCwAraEJsBEAAAAwAQAAADAUDxImoBAARozjyAAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAADcQAAA3EAAAAGHN0dHMAAAAAAAAAAQAAABQAAAQAAAAAFHN0c3MAAAAAAAAAAQAAAAEAAAAcc3RzYwAAAAAAAAABAAAAAQAAABQAAAABAAAAZHN0c3oAAAAAAAAAAAAAABQAAAKgAAAACwAAAAsAAAALAAAACwAAAAsAAAALAAAACwAAAAsAAAALAAAACwAAAAsAAAALAAAACwAAAAsAAAALAAAACwAAAAsAAAALAAAACwAAABRzdGNvAAAAAAAAAAEAAAOiAAAAYnVkdGEAAABabWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAbWRpcmFwcGwAAAAAAAAAAAAAAAAtaWxzdAAAACWpdG9vAAAAHWRhdGEAAAABAAAAAExhdmY2MC4xNi4xMDAAAAAIZnJlZQAAA3ltZGF0AAACfQYF//953EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NCByMzEwOCAzMWUxOWY5IC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMyAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTAgcmVmPTEgZGVibG9jaz0xOi0zOi0zIGFuYWx5c2U9MHgxOjB4MSBtZT1oZXggc3VibWU9MiBwc3k9MSBwc3lfcmQ9Mi4wMDowLjcwIG1peGVkX3JlZj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9MiBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgc3RpdGNoYWJsZT0xIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtleWludF9taW49MTAgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD0xMCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjIwAIAAAAAbZYiEBXOf//8PRQABL78nJyddddddddddddeAAAAAB0GaIBXOcIwAAAAHQZpAFc5wjAAAAAdBmmAVznCMAAAAB0GagBXOcIwAAAAHQZqgFc5wjAAAAAdBmsAVznCMAAAAB0Ga4BXOcIwAAAAHQZsAFc5wjAAAAAdBmyAVznCMAAAAB0GbQBXOcIwAAAAHQZtgFc5wjAAAAAdBm4AVznCMAAAAB0GboBXOcIwAAAAHQZvAFc5wjAAAAAdBm+AVznCMAAAAB0GaABXOcIwAAAAHQZogFc5wjAAAAAdBmkAUznCMAAAAB0GaYBPOcIw=";
const awake = { lock: null, video: null };
const keepAwakeOn = () => DB.meta.keep_awake !== false;
async function keepAwake() {
  if (!keepAwakeOn() || document.hidden) return;
  if ("wakeLock" in navigator) {
    try {
      if (!awake.lock) {
        awake.lock = await navigator.wakeLock.request("screen");
        awake.lock.addEventListener("release", () => { awake.lock = null; });
      }
      return;
    } catch (e) { /* ältere iOS-Version → Ersatzlösung */ }
  }
  try {
    if (!awake.video) {
      const v = document.createElement("video");
      v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.muted = true; v.loop = true;
      v.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;bottom:0;left:0";
      v.src = AWAKE_VIDEO; document.body.appendChild(v); awake.video = v;
    }
    await awake.video.play();
  } catch (e) { /* braucht evtl. einen Tipp */ }
}
function releaseAwake() {
  if (awake.lock) { awake.lock.release().catch(() => {}); awake.lock = null; }
  if (awake.video) awake.video.pause();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) keepAwake(); });
document.addEventListener("click", () => { keepAwake(); audioInit(); }, { capture: true });

// ======================================================================
// Fortschritt
// ======================================================================
function pageProgress() {
  const logs = sortedLogsDesc();
  if (!logs.length) return `<div class="empty"><div class="big">📈</div>${tr("Noch keine Trainingsdaten. Protokolliere dein erstes Workout, um Fortschritte zu sehen.")}
    <div style="margin-top:14px"><button class="btn primary" data-act="nav" data-page="track">🏋️ ${tr("Training tracken")}</button></div></div>`
    + bodyweightBlock();
  const sets = allSets();
  const volume = sets.reduce((n, s) => n + s.weight * s.reps, 0);
  const tab = ui.progress.tab;
  let h = `<div class="metrics three">${metric(tr("Einheiten"), logs.length)}${metric(tr("Sätze"), sets.length)}${metric(tr("Volumen"), fmtNum(volume) + " kg", true)}</div>
    <div class="seg">${[["ex", "Übung"], ["stats", "Statistik"], ["pr", "Rekorde"], ["bw", "Gewicht"], ["edit", "Bearbeiten"]].map(([k, l]) =>
      `<button class="${tab === k ? "on" : ""}" data-act="progress-tab" data-tab="${k}">${tr(l)}</button>`).join("")}</div>`;

  if (tab === "ex") {
    if (!sets.length) return h + `<div class="small">${tr("Noch keine Sätze vorhanden.")}</div>`;
    const choices = uniq(sets.map(s => s.exercise)).sort((a, b) => tn(a).localeCompare(tn(b), LOCALE));
    if (!choices.includes(ui.progress.exercise)) ui.progress.exercise = choices[0];
    const ex = ui.progress.exercise;
    const sub = sets.filter(s => s.exercise === ex);
    const byDate = {};
    for (const s of sub) {
      const e1 = s.weight * (1 + s.reps / 30);
      const b = byDate[s.performed_on] = byDate[s.performed_on] || { w: 0, e: 0 };
      b.w = Math.max(b.w, s.weight); b.e = Math.max(b.e, e1);
    }
    const dates = Object.keys(byDate).sort();
    h += `<label class="field"><span>${tr("Übung auswählen")}</span><select data-change="progress-ex">${choices.map(c => opt(c, tn(c), c === ex)).join("")}</select></label>
      <div class="card">${lineChart("ex", [
        { name: tr("Max. Gewicht"), color: "var(--s1)", points: dates.map(x => ({ x, y: byDate[x].w })) },
        { name: tr("Geschätztes 1RM"), color: "var(--s2)", dash: true, points: dates.map(x => ({ x, y: Math.round(byDate[x].e * 10) / 10 })) },
      ], { unit: "kg", width: chartWidth(), label: tr("Verlauf {x}", { x: tn(ex) }) })}</div>
      <div class="card"><table class="simple"><thead><tr><th>${tr("Datum")}</th><th class="num">${tr("Satz")}</th><th class="num">kg</th><th class="num">${tr("Wdh.")}</th></tr></thead><tbody>
      ${sub.slice().reverse().map(s => `<tr><td>${fmtDate(s.performed_on)}</td><td class="num">${s.set_no}</td><td class="num">${fmtKg(s.weight)}</td><td class="num">${s.reps}</td></tr>`).join("")}
      </tbody></table></div>`;
  } else if (tab === "stats") {
    h += statsHtml();
  } else if (tab === "pr") {
    const byEx = {};
    for (const s of sets) (byEx[s.exercise] = byEx[s.exercise] || []).push(s);
    const names = Object.keys(byEx).sort((a, b) => tn(a).localeCompare(tn(b), LOCALE));
    for (const n of names) {
      const g = byEx[n], weighted = g.filter(s => s.weight > 0);
      if (!weighted.length) {
        const best = g.reduce((a, b) => (b.reps > a.reps ? b : a));
        h += prCard(n, tn("Körpergewicht"), `${best.reps} ${tr("Wdh.")}`, best.performed_on, null);
        continue;
      }
      const best = weighted.reduce((a, b) => (b.weight > a.weight ? b : a));
      const e1 = Math.max(...weighted.map(s => s.weight * (1 + s.reps / 30)));
      h += prCard(n, `${fmtKg(best.weight)} kg`, `× ${best.reps}`, best.performed_on, e1);
    }
    h += `<p class="small">${tr("Geschätztes 1RM nach Epley-Formel – nur eine Näherung.")}</p>`;
  } else if (tab === "bw") {
    h += bodyweightBlock();
  } else if (tab === "edit") {
    if (!logs.some(l => l.id === ui.progress.logId)) ui.progress.logId = logs[0].id;
    const log = logs.find(l => l.id === ui.progress.logId);
    h += `<label class="field"><span>${tr("Einheit auswählen")}</span><select data-change="progress-log">${logs.map(l =>
      opt(l.id, `${fmtDate(l.performed_on)} · ${l.workout_day ? tnLabel(l.workout_day) : tr("Training")}`, l.id === log.id)).join("")}</select></label>
      <form data-form="edit-log" class="card">
        <label class="field"><span>${tr("Datum")}</span><input type="date" name="date" value="${esc(log.performed_on)}"></label>
        <label class="field"><span>${tr("Notizen")}</span><textarea name="notes">${esc(log.notes)}</textarea></label>
        ${log.sets.map(s => `<div class="set-row" style="grid-template-columns:1fr 80px 70px">
          <div class="small" style="padding-bottom:12px"><b style="color:var(--ink)">${esc(tn(s.exercise))}</b><br>${tr("Satz {n}", { n: s.set_no })}</div>
          <label><span>kg</span><input type="text" inputmode="decimal" name="w_${s.id}" value="${esc(fmtKg(s.weight))}"></label>
          <label><span>${tr("Wdh.")}</span><input type="text" inputmode="numeric" pattern="[0-9]*" name="r_${s.id}" value="${s.reps}"></label></div>`).join("")}
        <p class="small">${tr("Tipp: Wdh. auf 0 setzen löscht den Satz.")}</p>
        <button class="btn primary block" type="submit">${tr("Änderungen speichern")}</button>
      </form>
      <button class="btn danger block" data-act="delete-log" data-id="${log.id}">🗑 ${tr("Diese Trainingseinheit löschen")}</button>`;
  }
  return h;
}

function prCard(name, main, extra, dateIso, e1) {
  return `<div class="card"><div class="card-head"><b>${esc(tn(name))}</b><span class="small">${fmtDate(dateIso)}</span></div>
    <div style="margin-top:4px"><span style="font-size:22px;font-weight:800">${main}</span> <span class="muted">${extra}</span></div>
    ${e1 ? `<div class="small">${tr("Geschätztes 1RM: {x} kg", { x: fmtNum(e1, 1) })}</div>` : ""}</div>`;
}

function bodyweightBlock() {
  const p = DB.profile, bw = DB.bodyweight;
  let h = `<form data-form="bw" class="card"><div class="grid2">
    <label class="field"><span>${tr("Datum")}</span><input type="date" name="date" value="${todayISO()}"></label>
    <label class="field"><span>${tr("Gewicht (kg)")}</span><input type="text" inputmode="decimal" name="weight" value="${esc(fmtKg(p.weight || 75))}"></label></div>
    <button class="btn primary block" type="submit">${tr("Gewicht eintragen")}</button></form>`;
  if (bw.length) {
    h += `<div class="card"><b>${tn("Körpergewicht")}</b>${lineChart("bw", [{ name: tn("Körpergewicht"), color: "var(--s1)",
      points: bw.map(b => ({ x: b.date, y: b.weight })) }], { unit: "kg", width: chartWidth(), label: tr("Verlauf Körpergewicht") })}</div>`;
    if (bw.length > 1) {
      const diff = bw[bw.length - 1].weight - bw[0].weight;
      const good = p.goal.startsWith("Fettabbau") ? diff <= 0 : diff >= 0;
      h += `<div class="metrics">${metric(tr("Aktuell"), fmtNum(bw[bw.length - 1].weight, 1) + " kg")}
        ${metric(tr("Seit erstem Eintrag"), `<span style="color:${good ? "var(--green)" : "var(--danger)"}">${diff > 0 ? "+" : ""}${fmtNum(diff, 1)} kg</span>`)}</div>`;
    }
    h += `<details class="fold"><summary>${tr("Einträge anzeigen")}</summary><table class="simple" style="margin-top:6px"><tbody>
      ${bw.slice().reverse().map(b => `<tr><td>${fmtDate(b.date)}</td><td class="num">${fmtNum(b.weight, 1)} kg</td>
        <td class="num" style="width:44px"><button class="icon-btn" data-act="delete-bw" data-date="${esc(b.date)}" aria-label="${tr("Eintrag löschen")}">✕</button></td></tr>`).join("")}
      </tbody></table></details>`;
  } else {
    h += `<p class="small">${tr("Trage dein Gewicht regelmäßig ein (z. B. 1× pro Woche morgens), um den Verlauf zu sehen.")}</p>`;
  }
  return h;
}

function chartWidth() { return Math.max(280, Math.min(660, ($("#main").clientWidth || 360) - 62)); }

// ======================================================================
// Ernährungstagebuch
// ======================================================================
function shiftDay(iso, n) {
  const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return toISO(d);
}
function dayTotals(iso) {
  return DB.food.filter(e => e.date === iso).reduce((t, e) =>
    ({ kcal: t.kcal + (e.kcal || 0), p: t.p + (e.p || 0), c: t.c + (e.c || 0), f: t.f + (e.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
}
function recentFoods() {
  const seen = new Map();
  for (const e of DB.food.slice().reverse()) {
    const k = e.name;
    if (!seen.has(k)) seen.set(k, Object.assign({ n: 0 }, e));
    seen.get(k).n++;
  }
  return [...seen.values()].sort((a, b) => b.n - a.n).slice(0, 10);
}
function macroBar(label, val, target, unit) {
  const pct = target ? Math.min(100, val / target * 100) : 0, over = target && val > target * 1.05;
  return `<div class="macro"><div class="macro-top"><span>${label}</span><span><b>${fmtNum(val)}</b>${target ? ` / ${fmtNum(target)}` : ""} ${unit}</span></div>
    <div class="progress"><div style="width:${pct}%${over ? ";background:var(--warn)" : ""}"></div></div></div>`;
}
function pageFood() {
  const day = ui.foodDate || todayISO();
  const t = nutritionTargets(DB.profile), tot = dayTotals(day);
  const entries = DB.food.filter(e => e.date === day);
  const label = day === todayISO() ? tr("Heute") : day === shiftDay(todayISO(), -1) ? tr("Gestern") : tn(DAYS[weekdayIndex(new Date(day + "T12:00:00"))]);
  let h = `<div class="day-nav"><button class="icon-btn" data-act="food-day" data-d="-1" aria-label="${tr("Vortag")}">‹</button>
    <button class="day-label" data-act="food-today"><b>${label}</b><span class="small">${fmtDate(day)}</span></button>
    <button class="icon-btn" data-act="food-day" data-d="1" aria-label="${tr("Nächster Tag")}"${day >= todayISO() ? " disabled" : ""}>›</button></div>`;
  if (!t) h += `<div class="alert info">${tr("Trag unter <b>Profil & Ziele</b> Alter, Größe und Gewicht ein – dann siehst du hier deine Tagesziele.")}</div>`;
  const left = t ? Math.round(t.kcal - tot.kcal) : null;
  h += `<div class="card"><div class="kcal-head"><div><div class="small">${tr("Kalorien")}</div><div class="kcal-big">${fmtNum(tot.kcal)}<span class="small"> ${t ? "/ " + fmtNum(t.kcal) : ""} kcal</span></div></div>
      ${t ? `<div class="kcal-left ${left < 0 ? "over" : ""}">${left >= 0 ? tr("noch {x}", { x: fmtNum(left) }) : tr("{x} drüber", { x: fmtNum(-left) })}</div>` : ""}</div>
      ${t ? `<div class="progress big"><div style="width:${Math.min(100, tot.kcal / t.kcal * 100)}%${left < 0 ? ";background:var(--warn)" : ""}"></div></div>` : ""}
      ${macroBar(tr("Eiweiß"), tot.p, t && t.protein, "g")}${macroBar(tr("Kohlenhydrate"), tot.c, t && t.carbs, "g")}${macroBar(tr("Fett"), tot.f, t && t.fat, "g")}</div>`;
  // ---- Foto-Erkennung ----
  const ai = ui.foodAI || {}, aiCfg = aiSettings(), mode = ui.aiMode || "meal";
  const photo = ai.thumb ? `<img src="${ai.thumb}" alt="${tr("Dein Foto")}" class="ai-thumb">` : "";
  h += `<div class="card ai-card"><input type="file" id="mealPhoto" accept="image/*" hidden>
    <div class="card-head"><b>📷 ${tr("Foto statt Tippen")}</b><span class="small">${tr("KI erkennt die Nährwerte")}</span></div>
    <div class="seg" style="margin:10px 0 4px"><button class="${mode === "meal" ? "on" : ""}" data-act="ai-mode" data-m="meal">🍽️ ${tr("Teller")}</button>
      <button class="${mode === "label" ? "on" : ""}" data-act="ai-mode" data-m="label">🏷️ ${tr("Verpackung")}</button></div>`;
  if (!aiReady()) {
    h += `<p class="small" style="margin:6px 0 10px">${tr("Einmalig einrichten: Trag unten bei „KI-Einstellungen“ deinen Freundes-Code ein.")}</p>
      <button class="btn block" data-act="ai-setup">${tr("Jetzt einrichten")}</button>`;
  } else if (ai.status === "loading") {
    h += `<div class="ai-row">${photo}
      <div class="ai-loading"><span class="spinner"></span> ${ai.mode === "label" ? tr("Lese die Nährwerttabelle …") : tr("Analysiere dein Essen …")}</div></div>`;
  } else if (ai.status === "done" && ai.label) {
    const L = ai.label, amt = ai.amount || L.portion || 100, u = L.unit;
    h += `<div class="ai-row">${photo}
      <div><b>${esc(L.name)}</b><div class="small">${tr("pro 100 {u}:", { u })} ${macroLine(L.per100.kcal, L.per100.protein, L.per100.carbs, L.per100.fat)}</div>
      <div class="small">${L.source === "abgelesen" ? tr("✓ von der Verpackung abgelesen") : tr("⚠️ geschätzt – Tabelle nicht lesbar")}</div></div></div>
      ${L.note ? `<p class="small" style="margin:8px 0 0">ℹ️ ${esc(L.note)}</p>` : ""}
      <label class="field" style="margin:12px 0 8px"><span>${tr("Wie viel hast du gegessen? ({u})", { u })}</span>
        <input type="text" inputmode="decimal" id="labelAmount" value="${esc(fmtIn(amt))}"></label>
      <div class="chips">${[[100, `100 ${u}`]].concat(L.portion ? [[L.portion, tr("1 Portion ({x} {u})", { x: fmtNum(L.portion), u })]] : [])
        .concat(L.package ? [[L.package / 2, tr("½ Packung")], [L.package, tr("Packung ({x} {u})", { x: fmtNum(L.package), u })]] : [])
        .map(([v, l]) => `<button class="chip${v === amt ? " on" : ""}" data-act="label-amount" data-v="${v}">${esc(l)}</button>`).join("")}</div>
      <div class="prog-tip" id="labelCalc">${labelCalcText(L, amt)}</div>
      <div class="btn-row"><button class="btn primary" data-act="label-add">✓ ${tr("Eintragen")}</button><button class="btn" data-act="ai-photo">${tr("Neues Foto")}</button></div>`;
  } else if (ai.status === "done" && ai.result) {
    const r = ai.result, items = mealItems(), T = mealTotals(items), k = ai.factor || 1;
    h += `<div class="ai-row">${photo}
      <div><b>${esc(r.name)}</b><div class="small">${tr("Sicherheit: {c} · Mengen unten anpassbar", { c: esc(tn(r.confidence || "mittel")) })}</div></div></div>
      ${r.note ? `<p class="small" style="margin:8px 0 0">ℹ️ ${esc(r.note)}</p>` : ""}
      <div class="fi-list" style="margin-top:8px">${items.map((it, i) => fiRowHtml(it, i)).join("")}</div>
      <button class="btn sm" data-act="fi-new" style="margin-top:6px">＋ ${tr("Lebensmittel hinzufügen")}</button>
      <div class="fi-total"><span class="small">${tr("Summe")}</span><span id="fiTotal">${fiTotalText(T)}</span></div>
      <div class="small" style="font-weight:650;margin:12px 0 6px">${tr("Alles auf einmal anpassen")}</div>
      <div class="chips">${[0.5, 0.75, 1, 1.25, 1.5].map(f => `<button class="chip${f === k ? " on" : ""}" data-act="ai-factor" data-f="${f}">${fmtNum(f * 100)} %</button>`).join("")}</div>
      <div class="btn-row"><button class="btn primary" data-act="ai-add">✓ ${tr("Eintragen")}</button><button class="btn" data-act="ai-photo">${tr("Neues Foto")}</button></div>
      <p class="small" style="margin:0">${tr("Tipp: Gramm ändern rechnet die Werte automatisch um. Unter „Werte ändern“ kannst du kcal, Eiweiß, KH und Fett auch direkt eintragen.")}</p>`;
  } else {
    if (ai.status === "error") h += `<div class="alert error" style="margin:8px 0">${esc(ai.error)}</div>`;
    h += mode === "label"
      ? `<p class="small" style="margin:8px 0">${tr("Fotografiere die <b>Nährwerttabelle</b> auf der Rückseite (am besten gerade und scharf). Danach gibst du nur noch die Menge ein.")}</p>
        <button class="btn primary block" data-act="ai-photo">🏷️ ${tr("Verpackung fotografieren")}</button>`
      : `<label class="field" style="margin-top:8px"><span>${tr("Zusatzinfo (optional)")}</span><input type="text" id="aiHint" value="${esc(ai.hint || "")}" placeholder="${tr("z. B. 200 g Reis, mit Olivenöl gebraten")}" autocomplete="off"></label>
        <button class="btn primary block" data-act="ai-photo">📷 ${tr("Foto aufnehmen oder auswählen")}</button>`;
  }
  h += `</div>`;
  const quick = recentFoods();
  if (quick.length) h += `<div class="small" style="font-weight:650;margin:4px 0 6px">${tr("Schnell eintragen")}</div>
    <div class="chips">${quick.map(q => `<button class="chip" data-act="food-quick" data-name="${esc(q.name)}">＋ ${esc(q.name)} <span class="small">${fmtNum(q.kcal)}</span></button>`).join("")}</div>`;
  let pre = ai.status === "done" && ai.result ? Object.assign({ name: ai.result.name }, mealTotals(mealItems())) : null, kf = 1;
  if (ai.status === "done" && ai.label) {
    const v = labelValues(ai.label, ai.amount || 100);
    pre = { name: `${ai.label.name} (${fmtNum(ai.amount || 100)} ${ai.label.unit})`, kcal: v.kcal, protein: v.p, carbs: v.c, fat: v.f }; kf = 1;
  }
  const pv = v => pre ? esc(fmtIn(v * kf, 1)) : "";
  h += `<details class="fold card" style="margin-top:0"${quick.length && !pre ? "" : " open"}><summary>${tr("Neue Mahlzeit eintragen")}</summary>
    <form data-form="food" style="margin-top:8px">
      <label class="field"><span>${tr("Was?")}</span><input type="text" name="name" placeholder="${tr("z. B. Haferflocken mit Milch")}" autocomplete="off" value="${pre ? esc(pre.name) : ""}"></label>
      <div class="grid2">
        <label class="field"><span>${tr("Kalorien (kcal)")}</span><input type="text" inputmode="decimal" name="kcal" placeholder="450" value="${pre ? esc(fmtIn(pre.kcal * kf)) : ""}"></label>
        <label class="field"><span>${tr("Eiweiß (g)")}</span><input type="text" inputmode="decimal" name="p" placeholder="25" value="${pv(pre && pre.protein)}"></label>
        <label class="field"><span>${tr("Kohlenhydrate (g)")}</span><input type="text" inputmode="decimal" name="c" placeholder="${tr("optional")}" value="${pv(pre && pre.carbs)}"></label>
        <label class="field"><span>${tr("Fett (g)")}</span><input type="text" inputmode="decimal" name="f" placeholder="${tr("optional")}" value="${pv(pre && pre.fat)}"></label>
      </div>
      <button class="btn primary block" type="submit">${tr("Eintragen")}</button></form></details>`;
  h += `<h2>${tr("Mahlzeiten")}</h2>`;
  h += entries.length ? `<div class="card">${entries.map(e => `<div class="list-row"><div class="grow"><b>${esc(e.name)}</b>
      <div class="small">${fmtNum(e.kcal)} kcal · ${fmtNum(e.p)} g ${tr("Eiweiß")}${e.c ? ` · ${fmtNum(e.c)} g ${tr("KH")}` : ""}${e.f ? ` · ${fmtNum(e.f)} g ${tr("Fett")}` : ""}</div>
      ${e.items && e.items.length > 1 ? `<div class="small" style="opacity:.8">${e.items.map(x => `${esc(x.name)}${x.grams ? " " + fmtNum(x.grams) + " g" : ""}`).join(" · ")}</div>` : ""}</div>
      <button class="icon-btn" data-act="food-del" data-id="${e.id}" aria-label="${tr("{n} löschen", { n: esc(e.name) })}">✕</button></div>`).join("")}</div>`
    : `<p class="small">${tr("Noch nichts eingetragen.")}</p>`;
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = shiftDay(todayISO(), -i);
    week.push({ l: `${dayShort(DAYS[weekdayIndex(new Date(d + "T12:00:00"))])} ${fmtDate(d).slice(0, 6)}`, v: dayTotals(d).kcal });
  }
  const logged = week.filter(w => w.v > 0);
  h += `<h2>${tr("Letzte 7 Tage")}</h2><div class="card">${barsHtml(week, { ref: t ? Math.round(t.kcal) : 0 })}
    <p class="small" style="margin:8px 0 0">${logged.length ? tr("Ø {x} kcal an {n} eingetragenen Tagen", { x: fmtNum(logged.reduce((n, w) => n + w.v, 0) / logged.length), n: logged.length }) : tr("Noch keine Einträge diese Woche.")}${t ? " · " + tr("Strich = Ziel {x} kcal", { x: fmtNum(t.kcal) }) : ""}</p></div>`;
  const usingCode = !aiCfg.key && aiCfg.code && aiCfg.serverUrl;
  h += `<details class="fold card" id="aiSettings"${ui.aiSetupOpen ? " open" : ""}><summary>⚙️ ${tr("KI-Einstellungen")}${aiReady() ? " · " + tr("eingerichtet ✓") : ""}</summary>
    <form data-form="ai-settings" style="margin-top:8px">
      <h3 style="margin:4px 0 6px">${tr("Freundes-Code")}</h3>
      <p class="small" style="margin-top:0">${tr("Du hast von Giorgi einen Code bekommen? Einfach eintragen – dann funktionieren Foto-Erkennung und KI-Coach ohne eigenes Konto.")}</p>
      <label class="field"><span>${tr("Freundes-Code")}${aiCfg.code ? ` (${tr("gespeichert")})` : ""}</span>
        <input type="text" name="code" value="${esc(aiCfg.code)}" placeholder="${tr("z. B. lena-Q9XA")}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      ${usingCode && typeof ui.aiRemaining === "number" ? `<p class="small">${tr("Heute noch <b>{n}</b> KI-Anfragen frei.", { n: ui.aiRemaining })}</p>` : ""}
      <details class="fold"><summary>${tr("Erweitert")}</summary>
        <label class="field" style="margin-top:8px"><span>${tr("Server-Adresse")}${GIO_AI_SERVER ? ` (${tr("Standard: Giorgis Server")})` : ""}</span>
          <input type="text" name="server" value="${esc(aiCfg.server)}" placeholder="${esc(GIO_AI_SERVER || "https://gio-ki.….workers.dev")}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <h3 style="margin:10px 0 6px">${tr("Oder: eigener API-Schlüssel")}</h3>
        <p class="small" style="margin-top:0">${tr("Nur wenn du ein eigenes Konto auf platform.claude.com hast. Ein eigener Schlüssel hat Vorrang vor dem Freundes-Code. Er bleibt nur auf diesem Gerät und kommt nicht ins Backup.")}</p>
        <label class="field"><span>${tr("API-Schlüssel")}${aiCfg.key ? ` (${tr("gespeichert")}: ${esc(aiMaskedKey(aiCfg.key))})` : ""}</span>
          <input type="password" name="key" placeholder="${aiCfg.key ? tr("neuen Schlüssel einfügen, um zu ersetzen") : "sk-ant-…"}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        ${aiCfg.key ? `<button class="btn danger block" type="button" data-act="ai-remove" style="margin-bottom:10px">${tr("Eigenen Schlüssel von diesem Gerät löschen")}</button>` : ""}
      </details>
      <label class="field" style="margin-top:10px"><span>${tr("KI-Modell")}</span><select name="model">${AI_MODELS.map(([v, l]) => opt(v, tr(l), v === aiCfg.model)).join("")}</select></label>
      <button class="btn primary block" type="submit">${tr("Speichern")}</button>
    </form></details>`;
  return h;
}

// ---- Einzelne Lebensmittel einer erkannten Mahlzeit ----
const FI_KEYS = ["kcal", "protein", "carbs", "fat"];
function mealItems() {
  const a = ui.foodAI; if (!a || !a.result) return [];
  if (!a.items) {
    const src = a.result.items.length ? a.result.items
      : [{ name: a.result.name, grams: 0, kcal: a.result.kcal, protein: a.result.protein, carbs: a.result.carbs, fat: a.result.fat }];
    a.items = src.map(i => {
      const it = { name: i.name, grams: i.grams || 0, orig: i.grams || 0 };
      FI_KEYS.forEach(k => { it[k] = i[k] || 0; });
      it.per = it.grams > 0 ? Object.fromEntries(FI_KEYS.map(k => [k, it[k] / it.grams])) : null;
      return it;
    });
  }
  return a.items;
}
function mealTotals(items) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const it of items) FI_KEYS.forEach(k => { t[k] += Number(it[k]) || 0; });
  return t;
}
/** "450 kcal · 25 g Eiweiß · 40 g KH · 12 g Fett" in der gewählten Sprache */
function macroLine(kcal, p, c, f, boldKcal) {
  const k = `${fmtNum(kcal)} kcal`;
  return `${boldKcal ? `<b>${k}</b>` : k} · ${fmtNum(p, 1)} g ${tr("Eiweiß")} · ${fmtNum(c, 1)} g ${tr("KH")} · ${fmtNum(f, 1)} g ${tr("Fett")}`;
}
const fiTotalText = T => macroLine(T.kcal, T.protein, T.carbs, T.fat, true);
const fiValsText = it => macroLine(it.kcal, it.protein, it.carbs, it.fat);
function fiRowHtml(it, i) {
  return `<div class="fi-row" data-fi-row="${i}"><div class="fi-top">
      <div class="fi-name">${esc(it.name)}</div>
      <div class="fi-grams"><button type="button" class="st" data-act="fi-step" data-i="${i}" data-d="-10" aria-label="${tr("10 g weniger")}">−</button>
        <input type="text" inputmode="decimal" data-fi="${i}" data-k="grams" value="${it.grams ? esc(fmtIn(it.grams)) : ""}" placeholder="g" aria-label="${tr("{n} Gramm", { n: esc(it.name) })}">
        <button type="button" class="st" data-act="fi-step" data-i="${i}" data-d="10" aria-label="${tr("10 g mehr")}">+</button></div>
      <button type="button" class="icon-btn" data-act="fi-del" data-i="${i}" aria-label="${tr("{n} entfernen", { n: esc(it.name) })}">✕</button></div>
    <div class="fi-vals" id="fiVals${i}">${fiValsText(it)}</div>
    <details class="fold"${it.open ? " open" : ""} data-fi-open="${i}"><summary>${tr("Werte ändern")}</summary>
      <label class="field" style="margin:8px 0 0"><span>${tr("Name")}</span><input type="text" data-fi="${i}" data-k="name" value="${esc(it.name)}"></label>
      <div class="fi-edit">${[["kcal", "kcal"], ["protein", tr("Eiweiß") + " g"], ["carbs", tr("KH") + " g"], ["fat", tr("Fett") + " g"]].map(([k, l]) =>
        `<label><span>${l}</span><input type="text" inputmode="decimal" data-fi="${i}" data-k="${k}" value="${esc(fmtIn(it[k], k === "kcal" ? 0 : 1))}"></label>`).join("")}</div>
    </details></div>`;
}
/** Wert eines Lebensmittels ändern, Rest automatisch nachziehen (ohne neu zu zeichnen) */
function fiApply(i, k, raw, srcEl) {
  const items = mealItems(), it = items[i]; if (!it) return;
  if (k === "name") { it.name = String(raw).trim() || it.name; const n = document.querySelector(`[data-fi-row="${i}"] .fi-name`); if (n) n.textContent = it.name; return; }
  const v = Math.max(0, parseNum(raw));
  if (k === "grams") {
    it.grams = v;
    if (it.per) FI_KEYS.forEach(x => { it[x] = Math.round(it.per[x] * v * 10) / 10; });
  } else {
    it[k] = v;
    if (it.grams > 0) { it.per = it.per || {}; FI_KEYS.forEach(x => { it.per[x] = it[x] / it.grams; }); }
  }
  const row = document.querySelector(`[data-fi-row="${i}"]`);
  if (row) {
    row.querySelectorAll("input[data-k]").forEach(inp => {
      if (inp === srcEl || inp.dataset.k === "name") return;
      const kk = inp.dataset.k;
      inp.value = kk === "grams" ? (it.grams ? fmtIn(it.grams) : "") : fmtIn(it[kk], kk === "kcal" ? 0 : 1);
    });
    const vals = document.getElementById("fiVals" + i); if (vals) vals.textContent = fiValsText(it);
  }
  const tot = document.getElementById("fiTotal"); if (tot) tot.innerHTML = fiTotalText(mealTotals(items));
}

function labelValues(L, amt) {
  const k = amt / 100, r1 = v => Math.round(v * k * 10) / 10;
  return { kcal: Math.round(L.per100.kcal * k), p: r1(L.per100.protein), c: r1(L.per100.carbs), f: r1(L.per100.fat) };
}
function labelCalcText(L, amt) {
  const v = labelValues(L, amt);
  return `${fmtNum(amt)} ${L.unit} = ${macroLine(v.kcal, v.p, v.c, v.f, true)}`;
}

async function runMealAnalysis(file) {
  const hint = (ui.foodAI && ui.foodAI.hint) || "", mode = ui.aiMode || "meal";
  try {
    const img = await shrinkImage(file, mode === "label" ? 1400 : 1024);
    ui.foodAI = { status: "loading", thumb: img.thumb, hint, mode };
    if (ui.page === "food") render();
    if (mode === "label") {
      const label = await analyzeLabel(img.b64, hint);
      ui.foodAI = { status: "done", thumb: img.thumb, hint, mode, label, amount: label.portion || 100 };
    } else {
      const result = await analyzeMeal(img.b64, hint);
      ui.foodAI = { status: "done", thumb: img.thumb, hint, mode, result, factor: 1 };
    }
  } catch (e) {
    ui.foodAI = { status: "error", hint, error: e && e.message ? e.message : String(e) };
  }
  if (ui.page === "food") render();
}

// ======================================================================
// KI-Coach
// ======================================================================
const COACH_QUICK = [
  ["📊 Wochenauswertung", "Mach eine kurze Auswertung meiner letzten 7 Tage: Training, Ernährung, Schlaf/Schritte. Was lief gut, was soll ich nächste Woche ändern? Gib 3 konkrete Ziele."],
  ["🏋️ Nächstes Training", "Was genau soll ich in meinem nächsten Training machen? Nenne für jede Übung Gewicht und Wiederholungen auf Basis meiner letzten Einheiten."],
  ["📈 Warum stagniere ich?", "Wo stagniere ich gerade und warum? Was soll ich konkret ändern?"],
  ["🍽️ Ernährungstipps", "Wie passt meine Ernährung zu meinem Ziel? Gib mir konkrete Tipps und 3 einfache Mahlzeit-Ideen mit viel Eiweiß."],
  ["📋 Plan verbessern", "Bewerte meinen Wochenplan für mein Ziel und Level. Was würdest du ändern (Übungen, Sätze, Verteilung)?"],
];
function pageCoach() {
  const cfg = aiSettings(), hist = coachHistory();
  let h = `<div class="hero"><div class="kicker">🤖 ${tr("Dein KI-Coach")}</div><div class="hero-title" style="font-size:22px">${tr("Frag GIO")}</div>
    <div class="sub">${tr("GIO kennt deine Trainings, Rekorde, Ernährung, Schlaf und Schritte und gibt dir persönliche Tipps.")}</div></div>`;
  if (!aiReady()) return h + `<div class="alert info">${tr("Der Coach braucht einen Freundes-Code (oder eigenen API-Schlüssel). Richte ihn unter <b>Ernährungstagebuch → KI-Einstellungen</b> ein.")}</div>
    <button class="btn primary block" data-act="nav" data-page="food">${tr("Zur Einrichtung")}</button>`;
  h += `<div class="chips">${COACH_QUICK.map(([l], i) => `<button class="chip" data-act="coach-quick" data-i="${i}"${ui.coachBusy ? " disabled" : ""}>${tr(l)}</button>`).join("")}</div>
    <form data-form="coach" class="coach-ask"><input type="text" name="q" placeholder="${tr("Eigene Frage, z. B. Wie schaffe ich 100 kg Bankdrücken?")}" autocomplete="off"${ui.coachBusy ? " disabled" : ""}>
      <button class="btn primary" type="submit"${ui.coachBusy ? " disabled" : ""} aria-label="${tr("Frage senden")}">➤</button></form>`;
  if (ui.coachError) h += `<div class="alert error">${esc(ui.coachError)}</div>`;
  if (ui.coachBusy) h += `<div class="card"><div class="ai-loading"><span class="spinner"></span> ${tr("GIO denkt nach …")}</div><p class="small" style="margin:6px 0 0">${esc(ui.coachBusy)}</p></div>`;
  const pairs = [];
  for (let i = hist.length - 1; i >= 1; i -= 2) if (hist[i].role === "assistant") pairs.push([hist[i - 1], hist[i]]);
  for (const [q, a] of pairs) {
    h += `<div class="card coach-msg"><div class="coach-q">${esc(q.text.length > 140 ? q.text.slice(0, 140) + " …" : q.text)}</div>
      <div class="coach-a">${coachFormat(a.text)}</div><div class="small">${new Date(a.at).toLocaleString(LOCALE, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</div></div>`;
  }
  if (pairs.length) h += `<button class="btn block" data-act="coach-clear">${tr("Verlauf löschen")}</button>`;
  h += `<p class="small" style="margin-top:12px">${tr("Hinweis: Für die Antwort werden deine App-Daten an die Claude-API gesendet. KI-Tipps ersetzen keine ärztliche Beratung.")}</p>`;
  return h;
}
async function runCoach(q) {
  if (ui.coachBusy) return;
  ui.coachBusy = q; ui.coachError = null; render();
  try { await coachAsk(q); } catch (e) { ui.coachError = e.message; }
  ui.coachBusy = null;
  if (ui.page === "coach") { render(); window.scrollTo(0, 0); }
}

// ======================================================================
// Gesundheit & Gewohnheiten
// ======================================================================
function pageHealth() {
  const day = ui.healthDate || todayISO(), d = dayData(day), t = healthTargets(), g = gSettings();
  const label = day === todayISO() ? tr("Heute") : day === shiftDay(todayISO(), -1) ? tr("Gestern") : tn(DAYS[weekdayIndex(new Date(day + "T12:00:00"))]);
  let h = `<div class="day-nav"><button class="icon-btn" data-act="health-day" data-d="-1" aria-label="${tr("Vortag")}">‹</button>
    <button class="day-label" data-act="health-today"><b>${label}</b><span class="small">${fmtDate(day)}</span></button>
    <button class="icon-btn" data-act="health-day" data-d="1" aria-label="${tr("Nächster Tag")}"${day >= todayISO() ? " disabled" : ""}>›</button></div>`;
  // Wasser
  const w = d.water || 0;
  h += `<div class="card"><div class="card-head"><b>💧 ${tr("Wasser")}</b><span class="small">${tr("Ziel {x}", { x: fmtNum(t.water / 1000, 1) + " l" })}</span></div>
    <div class="kcal-big" style="margin-top:6px">${fmtNum(w / 1000, 2)} <span class="small">l</span></div>
    <div class="glasses">${Array.from({ length: Math.ceil(t.water / 250) }, (_, i) => `<span class="glass${i < Math.round(w / 250) ? " full" : ""}"></span>`).join("")}</div>
    <div class="btn-row" style="grid-template-columns:1fr 1fr 64px"><button class="btn primary" data-act="water" data-ml="250">+ 250 ml</button>
      <button class="btn" data-act="water" data-ml="500">+ 500 ml</button><button class="btn" data-act="water" data-ml="-250" aria-label="${tr("250 ml weniger")}">−</button></div></div>`;
  // Werte
  const fit = src => (src === "google" ? " · Fitbit" : "");
  h += `<div class="metrics">
    ${metric("👣 " + tr("Schritte"), d.steps ? fmtNum(d.steps) : "–", false, tr("Ziel {x}", { x: fmtNum(t.steps) }) + fit(d.stepsSrc))}
    ${metric("😴 " + tr("Schlaf"), d.sleepMin ? fmtSleep(d.sleepMin) : "–", true, d.sleepMin ? tr("Tief {d} · REM {r} min", { d: d.deep || 0, r: d.rem || 0 }) + fit(d.sleepSrc) : tr("Ziel {x}", { x: fmtNum(t.sleep, 1) + " h" }))}
    ${metric("❤️ " + tr("Ruhepuls"), d.rhr ? d.rhr + " bpm" : "–")}
    ${metric("⚖️ " + tr("Gewicht"), (DB.bodyweight.find(b => b.date === day) || {}).weight ? fmtNum(DB.bodyweight.find(b => b.date === day).weight, 1) + " kg" : "–")}
  </div>`;
  if (d.sleepMin && (d.deep || d.rem || d.light)) {
    const tot = (d.deep || 0) + (d.rem || 0) + (d.light || 0) + (d.awake || 0) || 1;
    const stages = [["deep", tr("Tief"), "#3b2a8c"], ["light", tr("Leicht"), "#8a7ae0"], ["rem", "REM", "#2f8fd8"], ["awake", tr("Wach"), "#f0a35e"]];
    h += `<div class="card"><b>${tr("Schlafphasen")}</b><div class="stages">
      ${stages.map(([k, l, c]) => d[k] ? `<span style="flex:${d[k]};background:${c}" title="${l}: ${d[k]} min"></span>` : "").join("")}</div>
      <div class="legend">${stages.map(([k, l, c]) =>
        `<span><i style="background:${c}"></i>${l} ${d[k] || 0} min (${Math.round((d[k] || 0) / tot * 100)} %)</span>`).join("")}</div>
      <p class="small" style="margin:4px 0 0">${tr("Richtwerte Erwachsene: Tiefschlaf ca. 13–23 %, REM ca. 20–25 % der Nacht.")}</p></div>`;
  }
  // Google Health
  const connected = gTokenValid();
  h += `<div class="card g-card"><div class="card-head"><b>⌚ Fitbit / Google Health</b><span class="small">${g.lastSync ? tr("zuletzt {x}", { x: new Date(g.lastSync).toLocaleString(LOCALE, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) }) : tr("noch nie synchronisiert")}</span></div>`;
  if (ui.gStatus) h += `<div class="alert ${ui.gStatus.errors.length ? (ui.gStatus.ok.length ? "warn" : "error") : "ok"}" style="margin:8px 0 0">${ui.gStatus.ok.map(esc).join("<br>")}${ui.gStatus.ok.length && ui.gStatus.errors.length ? "<br>" : ""}${ui.gStatus.errors.map(esc).join("<br>")}</div>`;
  if (!g.clientId) h += `<p class="small" style="margin:8px 0">${tr("Hol dir Schritte, Schlaf und Ruhepuls automatisch von deinem Fitbit. Einmalig einrichten – Anleitung unten.")}</p>
      <button class="btn block" data-act="g-setup">${tr("Einrichten")}</button>`;
  else if (ui.gBusy) h += `<div class="ai-loading" style="margin-top:10px"><span class="spinner"></span> ${tr("Hole Daten von Google Health …")}</div>`;
  else h += `<button class="btn primary block" data-act="${connected ? "g-sync" : "g-connect"}" style="margin-top:10px">${connected ? "🔄 " + tr("Jetzt synchronisieren") : "🔗 " + tr("Mit Google verbinden & synchronisieren")}</button>
      <p class="small" style="margin:6px 0 0">${tr("Google meldet dich aus Sicherheitsgründen nach 1 Stunde ab – danach einfach wieder auf „Verbinden“ tippen.")}</p>`;
  h += `</div>`;
  // manuell
  h += `<details class="fold card"><summary>${tr("Werte von Hand eintragen")}</summary>
    <form data-form="health-manual" style="margin-top:8px"><div class="grid2">
      <label class="field"><span>${tr("Schritte")}</span><input type="text" inputmode="numeric" name="steps" value="${d.steps || ""}"></label>
      <label class="field"><span>${tr("Schlaf (Stunden)")}</span><input type="text" inputmode="decimal" name="sleep" value="${d.sleepMin ? fmtIn(d.sleepMin / 60, 1) : ""}" placeholder="${fmtIn(7.5, 1)}"></label>
      <label class="field"><span>${tr("Ruhepuls (bpm)")}</span><input type="text" inputmode="numeric" name="rhr" value="${d.rhr || ""}"></label>
      <label class="field"><span>${tr("Wasser (ml)")}</span><input type="text" inputmode="numeric" name="water" value="${d.water || ""}"></label>
    </div><button class="btn primary block" type="submit">${tr("Speichern")}</button></form></details>`;
  // 7 Tage
  const days7 = Array.from({ length: 7 }, (_, i) => shiftDay(todayISO(), i - 6));
  const lab = x => `${dayShort(DAYS[weekdayIndex(new Date(x + "T12:00:00"))])} ${fmtDate(x).slice(0, 6)}`;
  h += `<h2>${tr("Letzte 7 Tage")}</h2>
    <div class="card"><b>👣 ${tr("Schritte")}</b><div style="margin-top:8px">${barsHtml(days7.map(x => ({ l: lab(x), v: dayData(x).steps || 0 })), { ref: t.steps })}</div></div>
    <div class="card"><b>😴 ${tr("Schlaf (Stunden)")}</b><div style="margin-top:8px">${barsHtml(days7.map(x => ({ l: lab(x), v: (dayData(x).sleepMin || 0) / 60 })), { ref: t.sleep, digits: 1 })}</div></div>
    <div class="card"><b>💧 ${tr("Wasser (Liter)")}</b><div style="margin-top:8px">${barsHtml(days7.map(x => ({ l: lab(x), v: (dayData(x).water || 0) / 1000 })), { ref: t.water / 1000, digits: 1 })}</div></div>`;
  // Ziele
  h += `<details class="fold card"><summary>🎯 ${tr("Tagesziele ändern")}</summary><form data-form="health-goals" style="margin-top:8px"><div class="grid2">
      <label class="field"><span>${tr("Wasser (ml)")}</span><input type="text" inputmode="numeric" name="water" value="${t.water}"></label>
      <label class="field"><span>${tr("Schritte")}</span><input type="text" inputmode="numeric" name="steps" value="${t.steps}"></label>
      <label class="field"><span>${tr("Schlaf (h)")}</span><input type="text" inputmode="decimal" name="sleep" value="${fmtIn(t.sleep, 1)}"></label></div>
      <button class="btn primary block" type="submit">${tr("Ziele speichern")}</button></form></details>`;
  // Einrichtung Google
  const origin = location.origin, redirect = gRedirectUri();
  h += `<details class="fold card" id="gSetup"${ui.gSetupOpen ? " open" : ""}><summary>⚙️ ${tr("Fitbit / Google Health einrichten")}${g.clientId ? " · " + tr("Client-ID gespeichert ✓") : ""}</summary>
    <div class="small" style="margin-top:8px">${tr("Einmalig am PC (ca. 15 Minuten). Fitbit-Daten laufen seit November 2026 über die <b>Google Health API</b>.")}</div>
    <ol class="small setup-steps">
      <li>${tr("In der <b>Google-Health-/Fitbit-App</b> mit deinem Google-Konto angemeldet sein.")}</li>
      <li>${tr("<b>console.cloud.google.com</b> öffnen → oben „Projekt auswählen“ → <b>Neues Projekt</b> „GIO-Trainer“.")}</li>
      <li>${tr("Suche oben: <b>Google Health API</b> → <b>Aktivieren</b>.")}</li>
      <li>${tr("<b>Google Auth Platform</b> (OAuth-Zustimmungsbildschirm) → Erste Schritte: App-Name „GIO-Trainer“, deine E-Mail, Zielgruppe <b>Extern</b>.")}</li>
      <li>${tr("<b>Zielgruppe → Testnutzer → Nutzer hinzufügen</b>: deine Google-E-Mail.")}</li>
      <li>${tr("<b>Datenzugriff → Bereiche hinzufügen</b>: nach „googlehealth“ suchen und diese 3 anhaken: {scopes} → Aktualisieren → Speichern.", { scopes: "<i>activity_and_fitness.readonly</i>, <i>sleep.readonly</i>, <i>health_metrics_and_measurements.readonly</i>" })}</li>
      <li>${tr("<b>Clients → Client erstellen</b> → Typ <b>Webanwendung</b>.")}<br>
        ${tr("Autorisierte JavaScript-Quellen:")} <code class="copy">${esc(origin)}</code><br>
        ${tr("Autorisierte Weiterleitungs-URIs:")} <code class="copy">${esc(redirect)}</code></li>
      <li>${tr("Die <b>Client-ID</b> (endet auf {end}) kopieren und hier einfügen. Das Client-Secret brauchst du <b>nicht</b>.", { end: "<i>.apps.googleusercontent.com</i>" })}</li>
    </ol>
    <form data-form="g-settings">
      <label class="field"><span>Client-ID</span><input type="text" name="clientId" value="${esc(g.clientId)}" placeholder="123-abc.apps.googleusercontent.com" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <button class="btn primary block" type="submit">${tr("Speichern")}</button>
      ${g.clientId ? `<button class="btn danger block" type="button" data-act="g-remove" style="margin-top:10px">${tr("Verbindung entfernen")}</button>` : ""}
    </form>
    <p class="small">${tr("Beim ersten Verbinden zeigt Google „Diese App wurde nicht überprüft“ – das ist bei privaten Apps normal: <b>Fortfahren</b> tippen. Die Daten gehen direkt von Google auf dein Handy.")}</p>
  </details>`;
  return h;
}

async function runGoogleSync() {
  if (ui.gBusy) return;
  ui.gBusy = true; ui.gStatus = null; if (ui.page === "health") render();
  try { ui.gStatus = await gSync(7); }
  catch (e) { ui.gStatus = { ok: [], errors: [e.message] }; }
  ui.gBusy = false;
  render();
}

// ======================================================================
// Vorlagen & Begrüßung
// ======================================================================
function libEntry(name) {
  for (const [g, list] of Object.entries(BASE_LIBRARY)) {
    const e = list.find(x => x[0] === name);
    if (e) return { muscle: g, name, sets: e[1], reps: e[2] };
  }
  return { muscle: "", name, sets: 3, reps: "8–12" };
}
function applyTemplate(id, level) {
  const t = TEMPLATES.find(x => x.id === id); if (!t) return 0;
  DB.workouts = [];
  for (const [day, names] of t.days) {
    const ex = names.map(libEntry).map(e => Object.assign(e, { sets: level === "Anfänger" ? Math.max(2, e.sets - 1) : e.sets }));
    const groups = uniq(ex.map(e => e.muscle));
    saveWorkout(day, groups.join(", "), level, DURATIONS[1], ex);
  }
  DB.profile.weekly_target = t.days.length;
  return t.days.length;
}
function templateCards(name, checked) {
  return TEMPLATES.map(tp => `<label class="tpl"><input type="radio" name="${name}" value="${tp.id}"${checked === tp.id ? " checked" : ""}>
    <span><b>${esc(tn(tp.name))}</b><span class="small">${esc(tn(tp.sub))}</span>
    <span class="small tpl-days">${tp.days.map(([d, n]) => `${dayShort(d)}: ${tr("{n} Übungen", { n: n.length })}`).join(" · ")}</span></span></label>`).join("");
}
function needsWelcome() {
  return !DB.meta.onboarded && !DB.workouts.length && !DB.logs.length && !DB.profile.age;
}
function pageWelcome() {
  const p = DB.profile;
  return `${langPickerHtml()}
    <div class="hero"><div class="kicker">${tr("Willkommen beim GIO-Trainer 💪")}</div>
    <div class="hero-title">${tr("In 1 Minute startklar")}</div>
    <div class="sub">${tr("Ein paar Angaben – dann bekommst du deinen Trainingsplan und deine Ernährungsziele. Alles bleibt nur auf deinem Handy.")}</div></div>
    <form data-form="welcome">
      <div class="card"><h3 style="margin-bottom:10px">${tr("1. Über dich")}</h3>
        <label class="field"><span>${tr("Vorname")}</span><input type="text" name="name" autocomplete="given-name" value="${esc(p.name)}"></label>
        <label class="field"><span>${tr("Dein Ziel")}</span><select name="goal">${GOALS.map(g => opt(g, tn(g), g === p.goal)).join("")}</select></label>
        <div class="grid2">
          <label class="field"><span>${tr("Erfahrung")}</span><select name="level">${LEVELS.map(l => opt(l, tn(l), l === "Anfänger")).join("")}</select></label>
          <label class="field"><span>${tr("Geschlecht")}</span><select name="sex">${["Männlich", "Weiblich"].map(x => opt(x, tn(x), x === p.sex)).join("")}</select></label>
          <label class="field"><span>${tr("Alter")}</span><input type="number" name="age" inputmode="numeric" min="14" max="100" placeholder="25"></label>
          <label class="field"><span>${tr("Größe (cm)")}</span><input type="text" name="height" inputmode="decimal" placeholder="178"></label>
          <label class="field"><span>${tr("Gewicht (kg)")}</span><input type="text" name="weight" inputmode="decimal" placeholder="75"></label>
          <label class="field"><span>${tr("Alltag")}</span><select name="activity">${ACTIVITY.map(([a]) => opt(a, tn(a).replace(/ \(.*\)/, ""), a === "Aktiv")).join("")}</select></label>
        </div></div>
      <div class="card"><h3 style="margin-bottom:10px">${tr("2. Dein Trainingsplan")}</h3>
        ${templateCards("tpl", "full3")}
        <label class="tpl"><input type="radio" name="tpl" value=""><span><b>${tr("Selbst zusammenstellen")}</b><span class="small">${tr("Ich erstelle meine Workouts selbst")}</span></span></label></div>
      <button class="btn primary block" type="submit">${tr("Los geht's 🚀")}</button>
    </form>
    <div class="btn-row" style="margin-top:12px"><button class="btn" data-act="welcome-import">${tr("Backup importieren")}</button><button class="btn" data-act="welcome-skip">${tr("Überspringen")}</button></div>`;
}
function pageTemplates() {
  return `<p class="muted" style="margin-top:0">${tr("Wähle einen fertigen Plan. Du kannst danach jede Übung anpassen. <b>Dein aktueller Wochenplan wird ersetzt</b> – deine Trainingshistorie bleibt erhalten.")}</p>
    <form data-form="template" class="card">${templateCards("tpl", "")}
      <label class="field" style="margin-top:10px"><span>${tr("Erfahrung")}</span><select name="level">${LEVELS.map(l => opt(l, tn(l), l === DB.profile.level)).join("")}</select></label>
      <button class="btn primary block" type="submit">${tr("Plan übernehmen")}</button></form>`;
}
async function shareApp() {
  const url = location.origin + location.pathname.replace(/index\.html$/, "");
  const data = { title: "GIO-Trainer", text: tr("Mein Fitness-Trainer als App – kostenlos, ohne Konto. In Safari öffnen → Teilen → „Zum Home-Bildschirm“:"), url };
  try {
    if (navigator.share) { await navigator.share(data); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); toast(tr("Link kopiert – jetzt z. B. in WhatsApp einfügen.")); }
  catch (e) { prompt(tr("Link zum Kopieren:"), url); }
}

// ======================================================================
// Mehr
// ======================================================================
function pageMore() {
  const item = (page, icon, label, sub) => `<div class="list-row" data-act="nav" data-page="${page}">
    <span class="mi">${icon}</span><div class="grow">${tr(label)}<div class="small" style="font-weight:400">${tr(sub)}</div></div><span class="chev">›</span></div>`;
  return `<div class="card menu">
    ${item("coach", "🤖", "KI-Coach", "Wochenauswertung, Fragen, Tipps")}
    ${item("create", "➕", "Workout erstellen", "Übungen vorschlagen lassen")}
    ${item("atlas", "🫀", "Übungen & Muskelatlas", "Bibliothek, eigene Übungen")}
    ${item("food", "🍽️", "Ernährungstagebuch", "Kalorien & Eiweiß pro Tag")}
    ${item("health", "💧", "Gesundheit & Gewohnheiten", "Wasser, Schlaf, Schritte · Fitbit")}
    ${item("profile", "👤", "Profil & Ziele", "Kalorien- und Makro-Richtwerte")}
    ${item("data", "💾", "Daten & Backup", "Sichern, Import vom PC")}
  </div>
  <div class="card"><b>🌐 ${tr("Sprache")}</b>${langPickerHtml()}</div>
  <div class="card"><label class="switch-row"><span><b>📱 ${tr("Bildschirm anlassen")}</b><span class="small" style="display:block">${tr("Display bleibt an, solange die App offen ist – so siehst du die Pause.")}</span></span>
    <span class="switch"><input type="checkbox" data-change="keep-awake"${keepAwakeOn() ? " checked" : ""}><span></span></span></label>
    <button class="btn sm" data-act="test-alarm" style="margin-top:10px">🔔 ${tr("Alarm-Ton testen")}</button></div>
  <button class="btn primary block" data-act="share-app" style="margin-bottom:10px">📤 ${tr("App mit Freunden teilen")}</button>
  <button class="btn block" data-act="force-update" style="margin-bottom:10px">🔄 ${tr("Nach Update suchen")}</button>
  <p class="small" style="text-align:center">GIO-Trainer ${APP_VERSION} · ${tr("läuft auf deinem iPhone")} · ${isStandalone() ? tr("als App installiert") : tr("im Browser")}</p>`;
}

// ======================================================================
// Übungen & Muskelatlas
// ======================================================================

function pageAtlas() {
  const a = ui.atlas;
  let h = `<div class="seg">${[["atlas", "Muskelatlas"], ["lib", "Bibliothek"], ["own", "Eigene"]].map(([k, l]) =>
    `<button class="${a.tab === k ? "on" : ""}" data-act="atlas-tab" data-tab="${k}">${tr(l)}</button>`).join("")}</div>`;
  const groupList = arr => esc(arr.map(g => tn(g)).join(", ") || "–");
  if (a.tab === "atlas") {
    const names = uniq(Object.values(LIB).flatMap(v => v.map(x => x[0])));
    if (!names.includes(a.exercise)) a.exercise = names[0];
    const [primary, secondary] = MUSCLE_MAP[a.exercise] || [[], []];
    h += `<label class="field"><span>${tr("Übung auswählen")}</span><select data-change="atlas-ex">${names.map(n => opt(n, tn(n), n === a.exercise)).join("")}</select></label>
      <div class="card"><h3>${esc(tn(a.exercise))}</h3>
      <div class="legend"><span><i style="background:#d92727"></i>${tr("Hauptmuskel")}</span><span><i style="background:#3f6fe0"></i>${tr("Unterstützend")}</span></div>
      <div class="atlas"><figure><figcaption>${tr("Vorderansicht")}</figcaption>${bodySvg(FRONT, primary, secondary)}</figure>
        <figure><figcaption>${tr("Rückansicht")}</figcaption>${bodySvg(BACK, primary, secondary)}</figure></div>
      <p style="margin:12px 0 4px"><b>${tr("Hauptmuskeln:")}</b> ${groupList(primary)}</p>
      <p style="margin:0"><b>${tr("Unterstützende Muskeln:")}</b> ${groupList(secondary)}</p></div>
      <div class="card"><h3 style="margin-bottom:8px">${tr("So geht's")}</h3>${howtoHtml(a.exercise, primary, secondary, { noAtlas: true })}</div>
      <p class="small">${tr("Schematische Darstellung – kein medizinisch exaktes Anatomiemodell.")}</p>`;
  } else if (a.tab === "lib") {
    h += `<div class="chips">${Object.keys(LIB).map(g =>
      `<button class="chip${a.filter.includes(g) ? " on" : ""}" data-act="lib-filter" data-g="${esc(g)}">${esc(tn(g))}</button>`).join("")}</div>`;
    let count = 0;
    for (const [g, list] of Object.entries(LIB)) {
      if (a.filter.length && !a.filter.includes(g)) continue;
      count += list.length;
      h += `<div class="card"><div class="kicker">${esc(tn(g))}</div>${list.map(([n, s, r, tag]) =>
        `<div class="list-row"><div class="grow"><b>${esc(tn(n))}</b><div class="small">${tr("{s} Sätze × {r}", { s, r: esc(tn(r)) })} · ${esc(tn(tag))}</div></div></div>`).join("")}</div>`;
    }
    h += `<p class="small">${tr("{n} Übungen", { n: count })}</p>`;
  } else {
    h += `<p class="small" style="margin-top:0">${tr("Eigene Übungen erscheinen danach in Workout-Vorschlägen, im Wochenplan und im Muskelatlas.")}</p>
      <form data-form="custom" class="card">
        <label class="field"><span>${tr("Übungsname")}</span><input type="text" name="name" placeholder="${tr("z. B. Brustpresse Hammer Strength")}" autocomplete="off"></label>
        <label class="field"><span>${tr("Muskelgruppe")}</span><select name="muscle">${GROUPS.concat(["Sonstiges"]).map(g => opt(g, tn(g))).join("")}</select></label>
        <div class="grid2">
          <label class="field"><span>${tr("Standardsätze")}</span><input type="number" name="sets" min="1" max="10" value="3" inputmode="numeric"></label>
          <label class="field"><span>${tr("Wiederholungsziel")}</span><input type="text" name="reps" value="8–12"></label>
        </div>
        <span class="small" style="font-weight:650;display:block;margin-bottom:6px">${tr("Unterstützende Muskeln (optional)")}</span>
        <div class="chips">${GROUPS.map(g => `<label class="chip"><input type="checkbox" name="sec" value="${esc(g)}"><span>${esc(tn(g))}</span></label>`).join("")}</div>
        <button class="btn primary block" type="submit">${tr("Eigene Übung speichern")}</button>
      </form>
      <h2>${tr("Deine eigenen Übungen")}</h2>`;
    h += CUSTOMS.length ? `<div class="card">${CUSTOMS.map(c => `<div class="list-row"><div class="grow"><b>${esc(c.name)}</b>
        <div class="small">${esc(tn(c.muscle))} · ${c.sets} × ${esc(c.reps)}</div></div>
        <button class="btn sm danger" data-act="remove-custom" data-id="${c.id}">${tr("Entfernen")}</button></div>`).join("")}</div>`
      : `<p class="small">${tr("Noch keine eigenen Übungen.")}</p>`;
  }
  return h;
}

// ======================================================================
// Profil & Ziele
// ======================================================================
function pageProfile() {
  const p = DB.profile;
  let h = `<form data-form="profile" class="card">
    <label class="field"><span>${tr("Name")}</span><input type="text" name="name" value="${esc(p.name)}" autocomplete="given-name"></label>
    <label class="field"><span>${tr("Trainingsziel")}</span><select name="goal">${GOALS.map(g => opt(g, tn(g), g === p.goal)).join("")}</select></label>
    <div class="grid2">
      <label class="field"><span>${tr("Trainingslevel")}</span><select name="level">${LEVELS.map(l => opt(l, tn(l), l === p.level)).join("")}</select></label>
      <label class="field"><span>${tr("Geschlecht")}</span><select name="sex">${["Männlich", "Weiblich"].map(s => opt(s, tn(s), s === p.sex)).join("")}</select></label>
      <label class="field"><span>${tr("Alter")}</span><input type="number" name="age" min="14" max="100" inputmode="numeric" value="${esc(p.age || 30)}"></label>
      <label class="field"><span>${tr("Größe (cm)")}</span><input type="text" name="height" inputmode="decimal" value="${esc(fmtKg(p.height || 178))}"></label>
      <label class="field"><span>${tr("Gewicht (kg)")}</span><input type="text" name="weight" inputmode="decimal" value="${esc(fmtKg(p.weight || 75))}"></label>
      <label class="field"><span>${tr("Trainings / Woche")}</span><input type="number" name="weekly_target" min="1" max="7" inputmode="numeric" value="${esc(p.weekly_target || 3)}"></label>
    </div>
    <label class="field"><span>${tr("Alltagsaktivität")}</span><select name="activity">${ACTIVITY.map(([a]) => opt(a, tn(a), a === p.activity)).join("")}</select></label>
    <button class="btn primary block" type="submit">${tr("Profil speichern")}</button></form>
    <h2>🍽️ ${tr("Ernährung – deine Richtwerte")}</h2>`;
  const t = nutritionTargets(p);
  if (!t) return h + `<div class="alert info">${tr("Speichere Alter, Größe und Gewicht, dann berechnet GIO deine Kalorien- und Makroziele.")}</div>`;
  h += `<div class="metrics">${metric(tr("Kalorien / Tag"), fmtNum(t.kcal) + " kcal", true)}
    ${metric(tr("Protein"), fmtNum(t.protein) + " g", false, fmtNum(t.proteinPerKg, 1) + " g/kg")}
    ${metric(tr("Fett"), fmtNum(t.fat) + " g")}${metric(tr("Kohlenhydrate"), fmtNum(t.carbs) + " g")}</div>
    <p class="small">${tr("Grundumsatz ≈ {bmr} kcal · Gesamtumsatz ≈ {tdee} kcal (Mifflin-St-Jeor × Aktivität). Ziel „{goal}“ ist eingerechnet. Das sind Schätzwerte – beobachte 2–3 Wochen dein Gewicht und passe dann um ±150–200 kcal an.",
      { bmr: fmtNum(t.bmr), tdee: fmtNum(t.tdee), goal: esc(tn(p.goal)) })}</p>`;
  return h;
}

// ======================================================================
// Daten & Backup
// ======================================================================
function pageData() {
  const lb = DB.meta.last_backup;
  let safety = null;
  try { safety = JSON.parse(storageGet(SAFETY_KEY) || "null"); } catch (e) { safety = null; }
  return `<div class="alert info">${tr("Deine Daten liegen nur auf diesem iPhone – kein Konto, keine Cloud. Sichere regelmäßig ein Backup (z. B. in iCloud Drive), denn beim Löschen der App sind die Daten weg.")}</div>
    <div class="card"><h3>${tr("Sichern")}</h3>
      <p class="small">${lb ? tr("Letztes Backup: {d}", { d: fmtDate(lb.slice(0, 10)) }) : tr("Noch kein Backup erstellt.")}</p>
      <button class="btn primary block" data-act="backup-json">💾 ${tr("Komplett-Backup sichern")}</button>
      <button class="btn block" data-act="export-csv" style="margin-top:10px">📄 ${tr("Trainingshistorie als CSV (Excel)")}</button>
      <p class="small">${tr("Tipp: Im Teilen-Menü „In Dateien sichern“ → iCloud Drive wählen.")}</p></div>
    <div class="card"><h3>${tr("Wiederherstellen / Importieren")}</h3>
      <p class="small">${tr("Unterstützt: GIO-Backup vom iPhone (.json), PC-Version 1.0 (über <b>Export_fuers_iPhone.bat</b>) und V0.4 (<b>gio_trainer_data.json</b>).")}</p>
      <input type="file" id="importFile" hidden>
      <button class="btn primary block" data-act="pick-file">📥 ${tr("Datei auswählen")}</button>
      ${safety ? `<button class="btn block" data-act="undo-restore" style="margin-top:10px">↩︎ ${tr("Stand vor der letzten Wiederherstellung zurückholen")}</button>
        <p class="small">${tr("Gesichert am {d}", { d: fmtDate(String(safety.saved_at).slice(0, 10)) })}</p>` : ""}
    </div>
    <div class="card"><h3>${tr("So holst du die Daten vom PC")}</h3>
      <ol class="small" style="padding-left:18px;margin:6px 0 0">
        <li>${tr("Am PC die Datei {file} nehmen – oder in {folder} doppelt auf {bat} klicken (erzeugt eine .json mit allen Daten aus Version 1.0).",
          { file: "<b>GIO-Trainer-V0.4\\data\\gio_trainer_data.json</b>", folder: "<b>GIO-Trainer-V0.5</b>", bat: "<b>Export_fuers_iPhone.bat</b>" })}</li>
        <li>${tr("Die Datei per iCloud Drive, OneDrive oder Mail an dich selbst aufs iPhone bringen.")}</li>
        <li>${tr("Hier auf „Datei auswählen“ tippen und die Datei in der Dateien-App öffnen.")}</li>
      </ol></div>
    <div class="alert warn">${tr("Bewahre Backups an einem sicheren Ort auf. Sie enthalten deine persönlichen Daten.")}</div>`;
}

async function shareOrDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  try {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return true;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return false;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

async function handleImport(file) {
  const name = (file.name || "").toLowerCase();
  try {
    const buf = await file.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 16));
    const isSqlite = String.fromCharCode(...head).startsWith("SQLite format 3");
    if (isSqlite || name.endsWith(".db")) {
      throw new Error(tr("Die .db-Datei der PC-Version kann das iPhone nicht direkt lesen. Starte am PC „Export_fuers_iPhone.bat“ im Ordner GIO-Trainer-V0.5 und importiere die erzeugte .json-Datei."));
    } else {
      const data = JSON.parse(new TextDecoder("utf-8").decode(buf));
      if (data && data.app === "GIO-Trainer" && data.data) {
        if (!confirm(tr("Backup vom {d} wiederherstellen?\n\nAlle aktuellen Daten werden ersetzt. Der bisherige Stand wird vorher gesichert.", { d: fmtDate(String(data.exported_at || "").slice(0, 10)) }))) return;
        restoreFromBackup(data);
        toast(tr("Backup wiederhergestellt."));
      } else if (data && typeof data === "object" && "weekly_plan" in data) {
        const s = importV04(data);
        saveData();
        toast(tr("Übernommen: {plan} Trainingstage, {logs} Einheiten ({sets} Sätze), {custom} eigene Übungen.", s));
      } else {
        throw new Error(tr("Keine GIO-Trainer-Datei."));
      }
    }
    ui.create = null; ui.trackId = null;
    render();
  } catch (e) {
    toast(tr("Import fehlgeschlagen: {e}", { e: e && e.message ? e.message : e }), "error");
  }
}

// ======================================================================
// Motivation: Rekorde, Serie, Kalender, Statistik
// ======================================================================
function bestByExercise() {
  const best = {};
  for (const s of allSets()) {
    const b = best[s.exercise] = best[s.exercise] || { w: 0, e: 0, r: 0 };
    b.w = Math.max(b.w, s.weight); b.e = Math.max(b.e, s.weight * (1 + s.reps / 30)); b.r = Math.max(b.r, s.reps);
  }
  return best;
}

function celebrate(title, lines) {
  const ov = document.createElement("div");
  ov.className = "celebrate";
  const colors = ["#16845b", "#f2b705", "#d92727", "#5b5bd6", "#2fa874"];
  let conf = "";
  for (let i = 0; i < 40; i++) conf += `<i style="left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${(Math.random() * 0.6).toFixed(2)}s;animation-duration:${(1.6 + Math.random()).toFixed(2)}s"></i>`;
  ov.innerHTML = `<div class="confetti">${conf}</div><div class="celebrate-card" role="dialog" aria-label="${esc(title)}">
    <div style="font-size:52px;line-height:1">🏆</div><h2 style="margin:8px 0">${esc(title)}</h2>
    ${lines.map(l => `<p style="margin:4px 0">${esc(l)}</p>`).join("")}
    <button class="btn primary block" style="margin-top:14px">${tr("Weiter so!")}</button></div>`;
  ov.addEventListener("click", () => ov.remove());
  document.body.appendChild(ov);
  if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
}

const weekStartISO = d => toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekdayIndex(d)));
function weekStreak() {
  const target = parseInt(DB.profile.weekly_target, 10) || 3;
  const perWeek = {};
  for (const l of DB.logs) {
    if (!l.performed_on) continue;
    const k = weekStartISO(new Date(l.performed_on + "T12:00:00"));
    perWeek[k] = (perWeek[k] || 0) + 1;
  }
  let d = new Date(), streak = 0;
  if ((perWeek[weekStartISO(d)] || 0) >= target) streak++;
  for (let i = 0; i < 520; i++) {
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7);
    if ((perWeek[weekStartISO(d)] || 0) >= target) streak++; else break;
  }
  return streak;
}

function calendarHtml(weeks = 12) {
  const perDay = {};
  for (const l of DB.logs) if (l.performed_on) perDay[l.performed_on] = (perDay[l.performed_on] || 0) + l.sets.length;
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - weekdayIndex(today) - (weeks - 1) * 7);
  let cells = "", count = 0;
  for (let wk = 0; wk < weeks; wk++) for (let dd = 0; dd < 7; dd++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + wk * 7 + dd);
    const iso = toISO(day), n = perDay[iso] || 0, future = day > today;
    if (n && iso >= toISO(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 27))) count++;
    const lvl = future ? "f" : !n ? 0 : n < 8 ? 1 : n < 16 ? 2 : 3;
    cells += `<span class="cal c${lvl}${iso === toISO(today) ? " today" : ""}" style="grid-column:${wk + 2};grid-row:${dd + 1}" title="${fmtDate(iso)}${n ? ` · ${tr("{n} Sätze", { n })}` : ""}"></span>`;
  }
  const labels = DAYS.map((d, i) => `<span class="cal-l" style="grid-row:${i + 1}">${i % 2 ? "" : dayShort(d)}</span>`).join("");
  return `<div class="calendar" style="grid-template-columns:${LANG === "ka" ? 30 : 22}px repeat(${weeks},1fr)" role="img" aria-label="${tr("Trainingskalender der letzten {n} Wochen", { n: weeks })}">${labels}${cells}</div>
    <div class="small" style="display:flex;justify-content:space-between;margin-top:6px"><span>${tr("{n} Trainingstage in den letzten 4 Wochen", { n: count })}</span>
    <span class="cal-legend">${tr("weniger")} <span class="cal c1"></span><span class="cal c2"></span><span class="cal c3"></span> ${tr("mehr")}</span></div>`;
}

function barsHtml(rows, opts = {}) {
  const max = Math.max(opts.ref || 0, ...rows.map(r => r.v), 1);
  return `<div class="hbars">${rows.map(r => `<div class="hb-row"><span class="hb-l">${esc(r.l)}</span>
    <span class="hb-track">${opts.ref ? `<span class="hb-ref" style="left:${opts.ref / max * 100}%"></span>` : ""}<span class="hb-bar" style="width:${r.v / max * 100}%"></span></span>
    <span class="hb-v">${fmtNum(r.v, opts.digits || 0)}</span></div>`).join("")}</div>`;
}

function statsHtml() {
  const today = new Date(), from7 = toISO(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
  const perGroup = {};
  GROUPS.forEach(g => { perGroup[g] = 0; });
  for (const s of allSets()) {
    if ((s.performed_on || "") < from7) continue;
    const prim = (MUSCLE_MAP[s.exercise] || [[]])[0];
    prim.forEach(g => { if (g in perGroup) perGroup[g]++; });
  }
  const target = parseInt(DB.profile.weekly_target, 10) || 3;
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i * 7);
    const ws = weekStartISO(d), we = toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekdayIndex(d) + 6));
    weeks.push({ l: i === 0 ? tr("Diese Woche") : tr("ab {d}", { d: fmtDate(ws).slice(0, 6) }), v: DB.logs.filter(l => l.performed_on >= ws && l.performed_on <= we).length });
  }
  return `<div class="card"><b>${tr("Sätze pro Muskelgruppe – letzte 7 Tage")}</b>
      <p class="small" style="margin:2px 0 10px">${tr("Richtwert für Muskelaufbau: etwa 10–20 Sätze pro Woche (Strich = 10).")}</p>
      ${barsHtml(GROUPS.map(g => ({ l: tn(g), v: perGroup[g] })), { ref: 10 })}</div>
    <div class="card"><b>${tr("Trainings pro Woche")}</b>
      <p class="small" style="margin:2px 0 10px">${tr("Dein Ziel: {n} pro Woche (Strich).", { n: target })}</p>
      ${barsHtml(weeks, { ref: target })}</div>
    <div class="card"><b>${tr("Trainingskalender")}</b><div style="margin-top:10px">${calendarHtml(12)}</div></div>`;
}

// ======================================================================
// Aktionen (Klicks)
// ======================================================================
const ACTIONS = {
  nav: el => { if (el.dataset.page === "create") ui.create = null; go(el.dataset.page); },
  back: () => go(PAGES[ui.page].back || "dashboard"),
  "hide-install": () => { DB.meta.hide_install = true; saveData(); render(); },
  "new-workout": () => { ui.create = null; go("create"); },
  "start-workout": el => {
    const id = Number(el.dataset.id), dr = loadDraft();
    if (dr && dr.workoutId !== id) { if (!confirm(tr("Ein anderes Training ist noch offen. Verwerfen und dieses starten?"))) return; clearDraft(); }
    ui.trackId = id; ui.howtoOpen = null; ui.trackSwapsFor = null; go("track"); startSession(); updateSessionStats();
  },
  "remove-ex": el => {
    const w = DB.workouts.find(x => x.id === Number(el.dataset.wid)); if (!w) return;
    w.exercises = w.exercises.filter(e => e.id !== Number(el.dataset.id)); saveData(); render();
  },
  "delete-day": el => {
    const w = DB.workouts.find(x => x.id === Number(el.dataset.id)); if (!w) return;
    if (!confirm(tr("{day} komplett aus dem Wochenplan entfernen?", { day: tn(w.day) }))) return;
    deleteWorkout(w.id); saveData(); toast(tr("{day} entfernt.", { day: tn(w.day) })); render();
  },
  "rest-preset": el => { DB.meta.rest_seconds = Number(el.dataset.s); saveData();
    document.querySelectorAll('[data-act="rest-preset"]').forEach(b => b.classList.toggle("on", b === el)); },
  "rest-start": () => restStart(DB.meta.rest_seconds || 90),
  "swap-open": el => { const i = Number(el.dataset.idx); saveTrackDraft(); ui.swapOpen = ui.swapOpen === i ? null : i; render(); },
  "swap-to": el => {
    const i = Number(el.dataset.idx), w = DB.workouts.find(x => x.id === ui.trackId); if (!w) return;
    saveTrackDraft();
    const orig = w.exercises[i];
    ui.trackSwaps = Object.assign({}, ui.trackSwaps || {});
    if (el.dataset.name === orig.name) delete ui.trackSwaps[i];
    else ui.trackSwaps[i] = { name: el.dataset.name, muscle: el.dataset.muscle, reps: el.dataset.reps };
    const dr = loadDraft() || { workoutId: w.id, date: todayISO(), notes: "", values: {} };
    dr.workoutId = w.id; dr.swaps = ui.trackSwaps;
    for (const k of Object.keys(dr.values || {})) if (k.startsWith(i + "_")) delete dr.values[k];
    saveDraft(dr);
    ui.swapOpen = null; ui.howtoOpen = ui.howtoOpen || new Set(); ui.howtoOpen.add(el.dataset.name);
    toast(tr("Getauscht: {n}", { n: tn(el.dataset.name) })); render();
  },
  "swap-undo": el => {
    const i = Number(el.dataset.idx), w = DB.workouts.find(x => x.id === ui.trackId); if (!w) return;
    saveTrackDraft();
    ui.trackSwaps = Object.assign({}, ui.trackSwaps || {}); delete ui.trackSwaps[i];
    const dr = loadDraft(); if (dr) { dr.swaps = ui.trackSwaps; for (const k of Object.keys(dr.values || {})) if (k.startsWith(i + "_")) delete dr.values[k]; saveDraft(dr); }
    render();
  },
  "swap-keep": el => {
    const i = Number(el.dataset.idx), w = DB.workouts.find(x => x.id === ui.trackId), sw = (ui.trackSwaps || {})[i]; if (!w || !sw) return;
    if (!confirm(tr("„{a}“ im Wochenplan ({day}) dauerhaft durch „{b}“ ersetzen?", { a: tn(w.exercises[i].name), day: tn(w.day), b: tn(sw.name) }))) return;
    saveTrackDraft();
    Object.assign(w.exercises[i], { name: sw.name, muscle: sw.muscle, reps: sw.reps });
    ui.trackSwaps = Object.assign({}, ui.trackSwaps); delete ui.trackSwaps[i];
    const dr = loadDraft(); if (dr) { dr.swaps = ui.trackSwaps; saveDraft(dr); }
    saveData(); toast(tr("Im Wochenplan gespeichert.")); render();
  },
  step: el => {
    const row = el.closest("[data-key]"), key = row.dataset.key;
    const inp = row.querySelector(`[name="${el.dataset.f}_${key}"]`);
    const base = parseNum(inp.value || inp.placeholder);
    const val = Math.max(0, Math.round((base + Number(el.dataset.d)) * 10) / 10);
    inp.value = el.dataset.f === "w" ? fmtKg(val) : String(Math.round(val));
    saveTrackDraft(); updateSessionStats();
  },
  "session-start": () => { startSession(); updateSessionStats(); toast(tr("Los geht's! 💪")); },
  "add-set": el => { const i = Number(el.dataset.idx); saveTrackDraft(); ui.trackExtra = Object.assign({}, ui.trackExtra); ui.trackExtra[i] = (ui.trackExtra[i] || 0) + 1; saveTrackDraft(); render(); },
  "remove-set": el => { const i = Number(el.dataset.idx); saveTrackDraft(); ui.trackExtra = Object.assign({}, ui.trackExtra); ui.trackExtra[i] = Math.max(0, (ui.trackExtra[i] || 0) - 1); saveTrackDraft(); render(); },
  "mark-all": el => {
    startSession();
    document.querySelectorAll(`[data-ex="${el.dataset.idx}"] [data-key]`).forEach(row => {
      const k = row.dataset.key, flag = row.querySelector(`[name="d_${k}"]`);
      if (flag.value === "1") return;
      flag.value = "1"; row.classList.add("done");
      for (const f of ["w", "r"]) { const inp = row.querySelector(`[name="${f}_${k}"]`); if (!inp.value.trim()) inp.value = inp.placeholder || "0"; }
    });
    saveTrackDraft(); updateSessionStats();
  },
  "set-done": el => {
    startSession();
    const row = el.closest("[data-key]"), key = row.dataset.key;
    const flag = row.querySelector(`[name="d_${key}"]`);
    const nowDone = flag.value !== "1";
    flag.value = nowDone ? "1" : "";
    row.classList.toggle("done", nowDone);
    if (nowDone) {
      for (const f of ["w", "r"]) {
        const inp = row.querySelector(`[name="${f}_${key}"]`);
        if (!inp.value.trim()) inp.value = inp.placeholder || "0";
      }
      const rows = [...document.querySelectorAll("#trackForm [data-key]")];
      if (rows.some(r => !r.classList.contains("done"))) restStart(DB.meta.rest_seconds || 90);
      else { ACTIONS["rest-stop"](); toast(tr("Alle Sätze erledigt – jetzt speichern! 💪")); }
      if (navigator.vibrate) navigator.vibrate(30);
    }
    saveTrackDraft(); updateSessionStats();
  },
  "rest-plus": () => { rest.end = Math.max(rest.end, Date.now()) + 15000; clearInterval(rest.timer); $("#restTimer").classList.remove("done"); rest.timer = setInterval(restTick, 250); restTick(); },
  "rest-minus": () => { rest.end -= 15000; restTick(); },
  "rest-stop": () => { clearInterval(rest.timer); rest.end = 0; $("#restTimer").hidden = true; },
  "discard-draft": () => { if (confirm(tr("Eingaben verwerfen und mit den Werten vom letzten Mal neu starten?"))) { clearDraft(); ui.trackSwaps = {}; ui.trackExtra = {}; ui.trackStart = 0; ui.trackSwapsFor = null; render(); } },
  "ai-setup": () => { ui.aiSetupOpen = true; render(); setTimeout(() => { const d = $("#aiSettings"); if (d) d.scrollIntoView({ behavior: "smooth" }); }, 30); },
  "share-app": () => shareApp(),
  "dash-day": el => { ui.dashDay = el.dataset.day; render(); },
  "test-alarm": () => { audioInit(); alarm(); showAlarmFlash(); },
  "set-lang": el => {
    setLang(el.dataset.lang);
    ui.create = null;
    for (const k of Object.keys(THUMB_CACHE)) delete THUMB_CACHE[k];
    render();
    toast(tr("Sprache: Deutsch"));
  },
  "anim-pause": el => { const a = el.closest(".anim"); const on = a.classList.toggle("paused"); el.textContent = on ? "▶ " + tr("Weiter") : "⏸ " + tr("Pause");
    const v = a.querySelector("video"); if (v) { if (on) v.pause(); else v.play().catch(() => {}); } },
  "anim-slow": el => { const a = el.closest(".anim"); const on = a.classList.toggle("slow"); el.classList.toggle("on", on);
    const v = a.querySelector("video"); if (v) v.playbackRate = on ? 0.4 : 1; },
  "coach-quick": el => runCoach(tr(COACH_QUICK[Number(el.dataset.i)][1])),
  "coach-clear": () => { if (confirm(tr("Coach-Verlauf löschen?"))) { coachSave([]); render(); } },
  water: el => {
    const iso = ui.page === "health" ? (ui.healthDate || todayISO()) : todayISO();
    const cur = dayData(iso).water || 0, next = Math.max(0, cur + Number(el.dataset.ml));
    setDay(iso, { water: next }); saveData();
    const t = healthTargets();
    if (cur < t.water && next >= t.water) toast(tr("💧 Trinkziel erreicht – super!")); else if (Number(el.dataset.ml) > 0) toast(tr("+{ml} ml Wasser", { ml: el.dataset.ml }));
    render();
  },
  "health-day": el => { ui.healthDate = shiftDay(ui.healthDate || todayISO(), Number(el.dataset.d)); ui.gStatus = null; render(); },
  "health-today": () => { ui.healthDate = todayISO(); render(); },
  "g-setup": () => { ui.gSetupOpen = true; render(); setTimeout(() => { const d = $("#gSetup"); if (d) d.scrollIntoView({ behavior: "smooth" }); }, 30); },
  "g-connect": () => { sessionSet("gio-page", "health"); gConnect(); },
  "g-sync": () => runGoogleSync(),
  "g-remove": () => {
    if (!confirm(tr("Google-Verbindung von diesem Gerät entfernen? Bereits geholte Werte bleiben erhalten."))) return;
    gSave({ clientId: "", token: "", exp: 0, lastSync: 0 }); ui.gStatus = null; render();
  },
  "welcome-skip": () => { DB.meta.onboarded = true; saveData(); go("dashboard"); },
  "welcome-import": () => { DB.meta.onboarded = true; saveData(); go("data"); },
  "ai-mode": el => { ui.aiMode = el.dataset.m; if (ui.foodAI && ui.foodAI.status !== "loading") ui.foodAI = null; render(); },
  "label-amount": el => { ui.foodAI.amount = Number(el.dataset.v); render(); },
  "label-add": () => {
    const a = ui.foodAI; if (!a || !a.label) return;
    const inp = $("#labelAmount"), amt = inp ? parseNum(inp.value) : a.amount;
    if (!(amt > 0)) { toast(tr("Bitte eine Menge eingeben."), "error"); return; }
    const v = labelValues(a.label, amt);
    DB.food.push(Object.assign({ id: newId(), date: ui.foodDate || todayISO(), name: `${a.label.name} (${fmtNum(amt)} ${a.label.unit})` }, v));
    saveData(); ui.foodAI = null; toast(tr("{n} eingetragen.", { n: a.label.name })); render();
  },
  "ai-photo": () => { const h = $("#aiHint"); ui.foodAI = { hint: h ? h.value : (ui.foodAI && ui.foodAI.hint) || "" }; render(); $("#mealPhoto").click(); },
  "ai-factor": el => {
    const f = Number(el.dataset.f), items = mealItems();
    ui.foodAI.factor = f;
    items.forEach(it => {
      if (it.per && it.orig) { it.grams = Math.round(it.orig * f); FI_KEYS.forEach(x => { it[x] = Math.round(it.per[x] * it.grams * 10) / 10; }); }
      else { const base = it.base || (it.base = Object.fromEntries(FI_KEYS.map(x => [x, it[x]]))); FI_KEYS.forEach(x => { it[x] = Math.round(base[x] * f * 10) / 10; }); }
    });
    render();
  },
  "fi-step": el => {
    const i = Number(el.dataset.i), it = mealItems()[i]; if (!it) return;
    const inp = document.querySelector(`[data-fi-row="${i}"] input[data-k="grams"]`);
    const next = Math.max(0, (it.grams || 0) + Number(el.dataset.d));
    if (inp) inp.value = fmtIn(next);
    fiApply(i, "grams", next, inp);
  },
  "fi-del": el => {
    const i = Number(el.dataset.i), items = mealItems();
    if (items.length <= 1) { toast(tr("Mindestens ein Lebensmittel muss bleiben."), "error"); return; }
    items.splice(i, 1); render();
  },
  "fi-new": () => {
    const items = mealItems();
    items.push({ name: tr("Neues Lebensmittel"), grams: 0, orig: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, per: null, open: true });
    render();
    setTimeout(() => { const inp = document.querySelector(`[data-fi-row="${items.length - 1}"] input[data-k="name"]`); if (inp) { inp.focus(); inp.select(); } }, 50);
  },
  "ai-add": () => {
    const a = ui.foodAI; if (!a || !a.result) return;
    const items = mealItems(), T = mealTotals(items), r1 = v => Math.round(v * 10) / 10;
    if (T.kcal <= 0) { toast(tr("Die Mahlzeit hat 0 kcal – bitte Mengen prüfen."), "error"); return; }
    DB.food.push({ id: newId(), date: ui.foodDate || todayISO(), name: a.result.name, kcal: Math.round(T.kcal), p: r1(T.protein), c: r1(T.carbs), f: r1(T.fat),
                   items: items.map(it => ({ name: it.name, grams: it.grams, kcal: Math.round(it.kcal) })) });
    saveData(); ui.foodAI = null; toast(tr("{n} eingetragen.", { n: a.result.name })); render();
  },
  "ai-remove": () => {
    if (!confirm(tr("API-Schlüssel von diesem Gerät löschen?"))) return;
    const c = aiSettings(); aiSave({ key: "", code: c.code, server: c.server, model: c.model }); toast(tr("Schlüssel gelöscht.")); render();
  },
  "food-day": el => { ui.foodDate = shiftDay(ui.foodDate || todayISO(), Number(el.dataset.d)); render(); },
  "food-today": () => { ui.foodDate = todayISO(); render(); },
  "food-quick": el => {
    const q = recentFoods().find(f => f.name === el.dataset.name); if (!q) return;
    DB.food.push({ id: newId(), date: ui.foodDate || todayISO(), name: q.name, kcal: q.kcal, p: q.p, c: q.c, f: q.f });
    saveData(); toast(tr("{n} eingetragen.", { n: q.name })); render();
  },
  "food-del": el => {
    const e = DB.food.find(x => x.id === Number(el.dataset.id)); if (!e) return;
    if (!confirm(tr("„{n}“ löschen?", { n: e.name }))) return;
    DB.food = DB.food.filter(x => x.id !== e.id); saveData(); render();
  },
  "progress-tab": el => { ui.progress.tab = el.dataset.tab; render(); },
  "delete-log": el => {
    if (!confirm(tr("Diese Trainingseinheit wirklich löschen?"))) return;
    DB.logs = DB.logs.filter(l => l.id !== Number(el.dataset.id)); saveData(); toast(tr("Trainingseinheit gelöscht.")); render();
  },
  "delete-bw": el => {
    if (!confirm(tr("Gewichtseintrag vom {d} löschen?", { d: fmtDate(el.dataset.date) }))) return;
    DB.bodyweight = DB.bodyweight.filter(b => b.date !== el.dataset.date); saveData(); render();
  },
  "atlas-tab": el => { ui.atlas.tab = el.dataset.tab; render(); },
  "lib-filter": el => { const g = el.dataset.g, f = ui.atlas.filter;
    ui.atlas.filter = f.includes(g) ? f.filter(x => x !== g) : f.concat([g]); render(); },
  "remove-custom": el => {
    const c = DB.custom.find(x => x.id === Number(el.dataset.id)); if (!c) return;
    if (!confirm(tr("„{n}“ entfernen?", { n: c.name }))) return;
    DB.custom = DB.custom.filter(x => x.id !== c.id); saveData(); render();
  },
  "backup-json": async () => {
    const ok = await shareOrDownload(`gio_trainer_backup_${todayISO()}.json`, backupJSON(), "application/json");
    if (ok) { DB.meta.last_backup = new Date().toISOString(); saveData(); render(); toast(tr("Backup erstellt.")); }
  },
  "export-csv": () => shareOrDownload("gio_trainer_training.csv", trainingCSV(), "text/csv"),
  "pick-file": () => $("#importFile").click(),
  "force-update": async () => {
    toast(tr("Suche nach Update …"));
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
      }
      if (window.caches) { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); }
    } catch (e) { /* trotzdem neu laden */ }
    location.reload();
  },
  "undo-restore": () => {
    let s; try { s = JSON.parse(storageGet(SAFETY_KEY) || "null"); } catch (e) { s = null; }
    if (!s || !s.data) return;
    if (!confirm(tr("Den Stand vor der letzten Wiederherstellung zurückholen? Der aktuelle Stand wird ersetzt."))) return;
    DB = normalize(s.data); saveData(); storageRemove(SAFETY_KEY); toast(tr("Früherer Stand wiederhergestellt.")); render();
  },
};

// ======================================================================
// Formulare
// ======================================================================
const FORMS = {
  "create-suggest": f => {
    const fd = new FormData(f);
    const groups = fd.getAll("groups"), free = (fd.get("free") || "").trim();
    let chosen = uniq(groups.concat(findGroups(free)));
    if (free && free.toLowerCase().includes("push")) chosen = uniq(chosen.concat(["Brust", "Schulter", "Trizeps"]));
    if (free && free.toLowerCase().includes("pull")) chosen = uniq(chosen.concat(["Rücken", "Bizeps"]));
    const c = { day: fd.get("day"), level: fd.get("level"), duration: fd.get("duration"), groups, free, preview: null };
    if (!chosen.length) { ui.create = c; toast(tr("Bitte mindestens eine Muskelgruppe wählen (z. B. Brust, Rücken, Beine)."), "error"); return; }
    c.preview = { day: c.day, level: c.level, duration: c.duration, groups: chosen,
                  items: suggestExercises(LIB, chosen, c.level, c.duration) };
    ui.create = c;
    render();
    setTimeout(() => { const h = document.querySelector("#main h2"); if (h) h.scrollIntoView({ behavior: "smooth", block: "start" }); }, 30);
  },
  "create-save": f => {
    const pv = ui.create && ui.create.preview; if (!pv) return;
    const idx = new FormData(f).getAll("item").map(Number);
    const selected = idx.map(i => pv.items[i]);
    if (!selected.length) { toast(tr("Bitte mindestens eine Übung auswählen."), "error"); return; }
    saveWorkout(pv.day, pv.groups.join(", "), pv.level, pv.duration, selected);
    saveData();
    ui.create = null;
    toast(tr("Workout für {day} gespeichert ({n} Übungen).", { day: tn(pv.day), n: selected.length }));
    go("plan");
  },
  "add-ex": f => {
    const w = DB.workouts.find(x => x.id === Number(f.dataset.wid)); if (!w) return;
    const fd = new FormData(f);
    const own = (fd.get("own") || "").trim(), lib = fd.get("lib") || "", reps = (fd.get("reps") || "").trim();
    const name = own || lib;
    if (!name || !reps) { toast(tr("Bitte Übung wählen oder eingeben und Wiederholungsziel ausfüllen."), "error"); return; }
    let muscle = fd.get("muscle");
    if (!own && MUSCLE_MAP[name] && MUSCLE_MAP[name][0].length) muscle = MUSCLE_MAP[name][0][0];
    w.exercises.push({ id: newId(), muscle, name, sets: Math.min(10, Math.max(1, parseInt(fd.get("sets"), 10) || 3)), reps });
    saveData(); toast(tr("{n} hinzugefügt.", { n: tn(name) })); render();
  },
  "track-save": f => {
    const r = readTrackForm(f);
    const done = r.entries.filter(x => x.reps > 0);
    if (!done.length) { toast(tr("Hake mindestens einen Satz mit ✓ ab (oder trage Wiederholungen ein)."), "error"); return; }
    const before = bestByExercise();
    const durMin = ui.trackStart ? Math.max(1, Math.round((Date.now() - ui.trackStart) / 60000)) : 0;
    DB.logs.push({ id: newId(), workout_day: `${r.w.day} · ${workoutLabel(r.w)}`, performed_on: r.date, notes: r.notes,
                   duration_min: durMin || undefined, sets: done.map(x => Object.assign({ id: newId() }, x)) });
    if (saveData()) { clearDraft(); ui.trackSwaps = {}; ui.trackExtra = {}; ui.trackStart = 0; ui.trackSwapsFor = null; ui.swapOpen = null; }
    const vol = done.reduce((n, x) => n + x.weight * x.reps, 0);
    toast(tr("Training gespeichert: {n} Sätze · {v} kg Volumen. Stark! 💪", { n: done.length, v: fmtNum(vol) }));
    ACTIONS["rest-stop"]();
    go("dashboard");
    const after = bestByExercise(), prs = [];
    for (const ex of uniq(done.map(x => x.exercise))) {
      const b = before[ex], a = after[ex];
      if (!b || !a) continue;
      if (a.w > b.w) prs.push(tr("{ex}: {w} kg (vorher {b} kg)", { ex: tn(ex), w: fmtKg(a.w), b: fmtKg(b.w) }));
      else if (a.e > b.e + 0.05 && a.w > 0) prs.push(tr("{ex}: 1RM ≈ {w} kg (vorher {b} kg)", { ex: tn(ex), w: fmtNum(a.e, 1), b: fmtNum(b.e, 1) }));
      else if (a.w === 0 && b.w === 0 && a.r > b.r) prs.push(tr("{ex}: {r} Wdh. (vorher {b})", { ex: tn(ex), r: a.r, b: b.r }));
    }
    if (prs.length) celebrate(tr("Neuer Rekord!"), prs);
  },
  "edit-log": f => {
    const log = DB.logs.find(l => l.id === ui.progress.logId); if (!log) return;
    const fd = new FormData(f);
    log.performed_on = fd.get("date") || log.performed_on;
    log.notes = fd.get("notes") || "";
    log.sets = log.sets.filter(s => {
      const rp = parseInt(parseNum(fd.get("r_" + s.id)), 10) || 0;
      if (rp <= 0) return false;
      s.reps = rp; s.weight = Math.max(0, parseNum(fd.get("w_" + s.id)));
      return true;
    });
    saveData(); toast(tr("Trainingseinheit aktualisiert.")); render();
  },
  coach: f => {
    const q = (new FormData(f).get("q") || "").trim();
    if (!q) { toast(tr("Bitte eine Frage eingeben."), "error"); return; }
    runCoach(q);
  },
  "health-manual": f => {
    const fd = new FormData(f), iso = ui.healthDate || todayISO(), patch = {};
    const st = parseNum(fd.get("steps")), sl = parseNum(fd.get("sleep")), rh = parseNum(fd.get("rhr")), wa = parseNum(fd.get("water"));
    patch.steps = st ? Math.round(st) : undefined; if (st) patch.stepsSrc = "manual";
    patch.sleepMin = sl ? Math.round(sl * 60) : undefined; if (sl) patch.sleepSrc = "manual";
    patch.rhr = rh ? Math.round(rh) : undefined; patch.water = wa ? Math.round(wa) : undefined;
    setDay(iso, patch); saveData(); toast(tr("Gespeichert.")); render();
  },
  "health-goals": f => {
    const fd = new FormData(f), p = DB.profile;
    p.water_target = Math.round(parseNum(fd.get("water"))) || null;
    p.steps_target = Math.round(parseNum(fd.get("steps"))) || null;
    p.sleep_target = parseNum(fd.get("sleep")) || null;
    saveData(); toast(tr("Ziele gespeichert.")); render();
  },
  "g-settings": f => {
    const id = (new FormData(f).get("clientId") || "").trim();
    if (id && !/\.apps\.googleusercontent\.com$/.test(id)) { toast(tr("Die Client-ID endet normalerweise auf .apps.googleusercontent.com"), "error"); return; }
    const g = gSettings(); g.clientId = id; if (!id) { g.token = ""; g.exp = 0; } gSave(g);
    ui.gSetupOpen = false; toast(id ? tr("Client-ID gespeichert – jetzt verbinden.") : tr("Gespeichert.")); render(); window.scrollTo(0, 0);
  },
  welcome: f => {
    const fd = new FormData(f), p = DB.profile;
    const n = (v, lo, hi) => { const x = parseNum(v); return x ? Math.min(hi, Math.max(lo, x)) : null; };
    Object.assign(p, { name: (fd.get("name") || "").trim(), goal: fd.get("goal"), level: fd.get("level"), sex: fd.get("sex"),
      age: n(fd.get("age"), 14, 100) && Math.round(n(fd.get("age"), 14, 100)), height: n(fd.get("height"), 100, 230),
      weight: n(fd.get("weight"), 30, 300), activity: fd.get("activity") });
    if (p.weight) logBodyweight(p.weight);
    const tpl = fd.get("tpl");
    const days = tpl ? applyTemplate(tpl, p.level) : 0;
    DB.meta.onboarded = true; saveData();
    toast(days ? tr("Dein Plan mit {n} Trainingstagen ist fertig!", { n: days }) : tr("Profil gespeichert. Erstelle jetzt dein erstes Workout."));
    go(days ? "dashboard" : "create");
  },
  template: f => {
    const fd = new FormData(f), id = fd.get("tpl");
    if (!id) { toast(tr("Bitte eine Vorlage auswählen."), "error"); return; }
    if (DB.workouts.length && !confirm(tr("Deinen aktuellen Wochenplan durch die Vorlage ersetzen?"))) return;
    const days = applyTemplate(id, fd.get("level")); saveData();
    toast(tr("Vorlage übernommen: {n} Trainingstage.", { n: days })); go("plan");
  },
  "ai-settings": f => {
    const fd = new FormData(f), cur = aiSettings();
    const key = (fd.get("key") || "").trim(), code = (fd.get("code") || "").trim(), server = (fd.get("server") || "").trim();
    if (key && !/^sk-ant-/.test(key)) { toast(tr("Das sieht nicht wie ein Anthropic-Schlüssel aus (beginnt mit sk-ant-)."), "error"); return; }
    if (server && !/^https:\/\//.test(server)) { toast(tr("Die Server-Adresse muss mit https:// beginnen."), "error"); return; }
    aiSave({ key: key || cur.key, code, server, model: fd.get("model") || cur.model });
    ui.aiSetupOpen = false; toast(aiReady() ? tr("KI eingerichtet ✓") : tr("Gespeichert.")); render(); window.scrollTo(0, 0);
  },
  food: f => {
    const fd = new FormData(f);
    const name = (fd.get("name") || "").trim(), kcal = parseNum(fd.get("kcal"));
    if (!name || kcal <= 0) { toast(tr("Bitte Name und Kalorien eingeben."), "error"); return; }
    DB.food.push({ id: newId(), date: ui.foodDate || todayISO(), name, kcal: Math.round(kcal),
                   p: Math.round(parseNum(fd.get("p")) * 10) / 10, c: Math.round(parseNum(fd.get("c")) * 10) / 10,
                   f: Math.round(parseNum(fd.get("f")) * 10) / 10 });
    saveData(); toast(tr("{n} eingetragen.", { n: name })); render();
  },
  bw: f => {
    const fd = new FormData(f);
    const wt = parseNum(fd.get("weight"));
    if (wt < 30 || wt > 300) { toast(tr("Bitte ein Gewicht zwischen 30 und 300 kg eingeben."), "error"); return; }
    logBodyweight(wt, fd.get("date") || todayISO());
    DB.profile.weight = DB.bodyweight[DB.bodyweight.length - 1].weight;
    saveData(); toast(tr("Gewicht eingetragen.")); render();
  },
  custom: f => {
    const fd = new FormData(f);
    const name = (fd.get("name") || "").trim();
    const existing = new Set(Object.values(LIB).flatMap(v => v.flatMap(x => [x[0], tn(x[0])].map(s => s.toLocaleLowerCase(LOCALE)))));
    if (!name) { toast(tr("Bitte gib einen Übungsnamen ein."), "error"); return; }
    if (existing.has(name.toLocaleLowerCase(LOCALE))) { toast(tr("Diese Übung existiert bereits."), "error"); return; }
    const muscle = fd.get("muscle");
    DB.custom.push({ id: newId(), name, muscle, sets: Math.min(10, Math.max(1, parseInt(fd.get("sets"), 10) || 3)),
                     reps: (fd.get("reps") || "").trim() || "8–12", primary: GROUPS.includes(muscle) ? [muscle] : [],
                     secondary: fd.getAll("sec") });
    saveData(); toast(tr("„{n}“ gespeichert.", { n: name })); render();
  },
  profile: f => {
    const fd = new FormData(f), p = DB.profile;
    const oldWeight = Number(p.weight || 0);
    const clamp = (v, lo, hi, d) => { const n = parseNum(v); return n ? Math.min(hi, Math.max(lo, n)) : d; };
    Object.assign(p, {
      name: (fd.get("name") || "").trim(), goal: fd.get("goal"), level: fd.get("level"), sex: fd.get("sex"),
      age: Math.round(clamp(fd.get("age"), 14, 100, 30)), height: clamp(fd.get("height"), 100, 230, 178),
      weight: clamp(fd.get("weight"), 30, 300, 75), activity: fd.get("activity"),
      weekly_target: Math.round(clamp(fd.get("weekly_target"), 1, 7, 3)),
    });
    if (p.weight !== oldWeight) logBodyweight(p.weight);
    saveData(); toast(tr("Profil gespeichert.")); render();
  },
};

const CHANGES = {
  "track-workout": el => {
    const draft = loadDraft();
    if (draft && draft.workoutId !== Number(el.value) &&
        !confirm(tr("Du hast für das andere Workout schon Werte eingetragen. Verwerfen und wechseln?"))) {
      el.value = String(ui.trackId); return;
    }
    if (draft && draft.workoutId !== Number(el.value)) clearDraft();
    ui.trackId = Number(el.value); ui.howtoOpen = null; ui.trackSwapsFor = null; ui.swapOpen = null; render();
  },
  "keep-awake": el => { DB.meta.keep_awake = el.checked; saveData(); if (el.checked) keepAwake(); else releaseAwake();
    toast(el.checked ? tr("Bildschirm bleibt an.") : tr("Bildschirm darf wieder ausgehen.")); },
  "progress-ex": el => { ui.progress.exercise = el.value; render(); },
  "progress-log": el => { ui.progress.logId = Number(el.value); render(); },
  "atlas-ex": el => { ui.atlas.exercise = el.value; render(); },
};

document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-act]");
  if (!el || !ACTIONS[el.dataset.act]) return;
  if (el.tagName === "BUTTON" && el.type !== "submit") ev.preventDefault();
  ACTIONS[el.dataset.act](el, ev);
});
document.addEventListener("submit", ev => {
  const f = ev.target.closest("[data-form]");
  if (!f || !FORMS[f.dataset.form]) return;
  ev.preventDefault();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  FORMS[f.dataset.form](f);
});
document.addEventListener("input", ev => {
  const fi = ev.target.closest && ev.target.closest("[data-fi]");
  if (fi) { fiApply(Number(fi.dataset.fi), fi.dataset.k, fi.value, fi); return; }
  if (ev.target.id === "labelAmount" && ui.foodAI && ui.foodAI.label) {
    const amt = parseNum(ev.target.value);
    ui.foodAI.amount = amt;
    const c = $("#labelCalc"); if (c) c.innerHTML = labelCalcText(ui.foodAI.label, amt);
  }
});
document.addEventListener("toggle", ev => {
  const d = ev.target;
  if (d.tagName === "DETAILS" && d.dataset.fiOpen !== undefined) { const it = mealItems()[Number(d.dataset.fiOpen)]; if (it) it.open = d.open; return; }
  if (d.tagName !== "DETAILS" || !d.dataset.howto || !ui.howtoOpen) return;
  if (d.open) ui.howtoOpen.add(d.dataset.howto); else ui.howtoOpen.delete(d.dataset.howto);
}, true);
document.addEventListener("change", ev => {
  if (ev.target.id === "mealPhoto") {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (file) runMealAnalysis(file);
    return;
  }
  if (ev.target.id === "importFile") {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (file) handleImport(file);
    return;
  }
  const el = ev.target.closest("[data-change]");
  if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el);
});

function sessionSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* egal */ } }

// ---------------- Start ----------------
(function start() {
  let page = "dashboard";
  try { page = sessionStorage.getItem("gio-page") || page; } catch (e) { /* egal */ }
  ui.page = PAGES[page] ? page : "dashboard";
  if (needsWelcome()) ui.page = "welcome";
  const back = gHandleRedirect();
  if (back) {
    ui.page = "health";
    if (back.error) { ui.gStatus = { ok: [], errors: [back.error] }; render(); }
    else { render(); runGoogleSync(); }
  } else {
    render();
    const g = gSettings();
    if (gTokenValid() && Date.now() - (g.lastSync || 0) > 15 * 60000) runGoogleSync();
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  keepAwake();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
      reg.update().catch(() => {});
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    // Neue Version aktiv -> einmal neu laden, damit sie sofort sichtbar ist
    let reloaded = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloaded || ui.page === "track") return;
      reloaded = true; location.reload();
    });
  }
  let resizeT, lastW = innerWidth;
  addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => {
    if (innerWidth !== lastW && ui.page === "progress" && ui.progress.tab !== "edit") render();
    lastW = innerWidth; }, 250); });
})();
