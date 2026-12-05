/* GIO-Trainer – Gesundheit: Wasser, Schlaf, Schritte, Ruhepuls + Google Health (Fitbit) */
"use strict";

const G_KEY = "gio-trainer-google";   // Client-ID + kurzlebiges Token, nur auf diesem Gerät
const G_SCOPES = [
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly",
  "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
  "https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly",
];
const G_API = "https://health.googleapis.com/v4/users/me/dataTypes";

// ---------------- Tageswerte ----------------
function dayData(iso) { return (DB.daily && DB.daily[iso]) || {}; }
function setDay(iso, patch) {
  DB.daily = DB.daily || {};
  DB.daily[iso] = Object.assign({}, DB.daily[iso] || {}, patch);
}
function healthTargets() {
  const p = DB.profile;
  const water = parseInt(p.water_target, 10) || (p.weight ? Math.round(p.weight * 35 / 250) * 250 : 2500);
  return { water, steps: parseInt(p.steps_target, 10) || 8000, sleep: parseNum(p.sleep_target) || 8 };
}
function fmtSleep(min, short) {
  if (!min) return "–";
  const h = Math.floor(min / 60), m = String(Math.round(min % 60)).padStart(2, "0");
  return short ? tr("{h} h {m}", { h, m }) : tr("{h} h {m} min", { h, m });
}

// ---------------- Google Health ----------------
function gSettings() {
  try { return Object.assign({ clientId: "", token: "", exp: 0, lastSync: 0 }, JSON.parse(storageGet(G_KEY) || "{}")); }
  catch (e) { return { clientId: "", token: "", exp: 0, lastSync: 0 }; }
}
function gSave(s) { storageSet(G_KEY, JSON.stringify(s)); }
function gTokenValid() { const s = gSettings(); return !!(s.token && s.exp > Date.now() + 60000); }
function gRedirectUri() { return location.origin + location.pathname.replace(/index\.html$/, ""); }

function gConnect() {
  const s = gSettings();
  if (!s.clientId) { toast(tr("Bitte zuerst die Client-ID eintragen."), "error"); return; }
  const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
  storageSet("gio-trainer-gstate", state);
  const q = new URLSearchParams({ client_id: s.clientId, redirect_uri: gRedirectUri(), response_type: "token",
    scope: G_SCOPES.join(" "), state, include_granted_scopes: "false" });
  location.href = "https://accounts.google.com/o/oauth2/v2/auth?" + q.toString();
}

/** Nach der Rückkehr von Google: Token aus der Adresse lesen */
function gHandleRedirect() {
  if (!location.hash || !/access_token=|error=/.test(location.hash)) return null;
  const h = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, "", location.pathname + location.search);
  const expected = storageGet("gio-trainer-gstate"); storageRemove("gio-trainer-gstate");
  if (h.get("error")) return { error: h.get("error") === "access_denied" ? tr("Zugriff wurde abgelehnt.") : tr("Google-Anmeldung fehlgeschlagen: {e}", { e: h.get("error") }) };
  if (!expected || h.get("state") !== expected) return { error: tr("Google-Anmeldung konnte nicht bestätigt werden. Bitte nochmal verbinden.") };
  const s = gSettings();
  s.token = h.get("access_token"); s.exp = Date.now() + (parseInt(h.get("expires_in"), 10) || 3600) * 1000;
  gSave(s);
  return { ok: true };
}

async function gFetch(url, opts = {}) {
  const s = gSettings();
  let res;
  try {
    res = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: "Bearer " + s.token, Accept: "application/json" },
      opts.body ? { "Content-Type": "application/json" } : {}) }));
  } catch (e) {
    throw new Error(tr("Keine Verbindung zu Google Health (offline oder vom Browser blockiert)."));
  }
  let body = null; try { body = await res.json(); } catch (e) { /* leer */ }
  if (!res.ok) {
    const msg = (body && body.error && (body.error.message || body.error.status)) || "";
    const raw = JSON.stringify(body || {});
    const stop = text => { const e = new Error(text); e.stop = true; return e; };   // weitere Abfragen sinnlos
    if (res.status === 401) { s.token = ""; s.exp = 0; gSave(s); throw stop(tr("Google-Anmeldung abgelaufen – bitte neu verbinden.")); }
    if (/ACCOUNT_NOT_LINKED/.test(raw)) throw stop(tr("Dein Google-Konto ist noch nicht mit Google Health verknüpft. Öffne die Google-Health-/Fitbit-App und melde dich mit deinem Google-Konto an."));
    if (res.status === 403) throw new Error(tr("Kein Zugriff (403). Prüfe, ob die Google Health API aktiviert ist und alle Bereiche freigegeben sind.") + (msg ? " – " + msg : ""));
    const e = new Error(tr("Google Health Fehler {s}", { s: res.status }) + (msg ? ": " + msg : "")); e.status = res.status; throw e;
  }
  return body || {};
}

const civDate = x => {
  if (!x) return "";
  if (typeof x === "string") return x.slice(0, 10);
  const d = x.date || x;
  if (d && d.year) return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
  return "";
};
const isoLocal = t => { const d = new Date(t); return isNaN(d) ? "" : toISO(d); };
const ymd = iso => { const [y, m, d] = iso.split("-").map(Number); return { year: y, month: m, day: d }; };

async function gSyncSteps(from, to) {
  const body = { range: { start: { date: ymd(from), time: { hours: 0, minutes: 0, seconds: 0 } },
                          end: { date: ymd(shiftDay(to, 1)), time: { hours: 0, minutes: 0, seconds: 0 } } }, windowSizeDays: 1 };
  const r = await gFetch(`${G_API}/steps/dataPoints:dailyRollUp`, { method: "POST", body: JSON.stringify(body) });
  let n = 0;
  for (const p of r.rollupDataPoints || []) {
    const d = civDate(p.civilStartTime) || isoLocal(p.startTime);
    const v = parseInt((p.steps && (p.steps.countSum || p.steps.count)) || 0, 10);
    if (d) { setDay(d, { steps: v, stepsSrc: "google" }); n++; }
  }
  return n;
}

async function gSyncSleep(from) {
  const filter = encodeURIComponent(`sleep.interval.civil_end_time >= "${from}"`);
  let token = "", all = [];
  for (let i = 0; i < 4; i++) {
    const r = await gFetch(`${G_API}/sleep/dataPoints?pageSize=25&filter=${filter}${token ? "&pageToken=" + encodeURIComponent(token) : ""}`);
    all = all.concat(r.dataPoints || []);
    if (!r.nextPageToken) break; token = r.nextPageToken;
  }
  const byDay = {};
  for (const dp of all) {
    const s = dp.sleep || {}, iv = s.interval || {}, sum = s.summary || {};
    const d = civDate(iv.civilEndTime) || isoLocal(iv.endTime);
    if (!d) continue;
    const st = {};
    for (const x of sum.stagesSummary || []) st[x.type] = (st[x.type] || 0) + (parseInt(x.minutes, 10) || 0);
    const asleep = parseInt(sum.minutesAsleep, 10) || 0;
    const b = byDay[d] = byDay[d] || { min: 0, deep: 0, rem: 0, light: 0, awake: 0, main: false };
    const isMain = !!(s.metadata && s.metadata.main);
    if (isMain && !b.main) Object.assign(b, { min: 0, deep: 0, rem: 0, light: 0, awake: 0, main: true });
    if (isMain || !b.main) {
      b.min += asleep; b.deep += st.DEEP || 0; b.rem += st.REM || 0; b.light += st.LIGHT || 0; b.awake += st.AWAKE || (parseInt(sum.minutesAwake, 10) || 0);
    }
  }
  for (const [d, b] of Object.entries(byDay)) setDay(d, { sleepMin: b.min, deep: b.deep, rem: b.rem, light: b.light, awake: b.awake, sleepSrc: "google" });
  return Object.keys(byDay).length;
}

function findDeep(o, test, depth = 0) {
  if (!o || typeof o !== "object" || depth > 5) return undefined;
  for (const [k, v] of Object.entries(o)) {
    if (test(k, v)) return v;
    const r = findDeep(v, test, depth + 1);
    if (r !== undefined) return r;
  }
  return undefined;
}
async function gSyncRhr(from) {
  let r;
  try {
    r = await gFetch(`${G_API}/daily-resting-heart-rate/dataPoints?pageSize=31&filter=${encodeURIComponent(`daily_resting_heart_rate.date >= "${from}"`)}`);
  } catch (e) {
    if (e.status !== 400) throw e;
    r = await gFetch(`${G_API}/daily-resting-heart-rate/dataPoints?pageSize=31`);
  }
  let n = 0;
  for (const dp of r.dataPoints || []) {
    const dateV = findDeep(dp, (k, v) => /date$/i.test(k) && (typeof v === "string" || (v && v.year)));
    const bpm = findDeep(dp, (k, v) => /beats|bpm/i.test(k) && !isNaN(parseFloat(v)));
    const d = civDate(dateV);
    if (d && d >= from && bpm) { setDay(d, { rhr: Math.round(parseFloat(bpm)) }); n++; }
  }
  return n;
}

/** Holt die letzten Tage von Google Health. Gibt {ok:[...], errors:[...]} zurück. */
async function gSync(days = 7) {
  const to = todayISO(), from = shiftDay(to, -(days - 1));
  const out = { ok: [], errors: [] };
  for (const [label, fn] of [["Schritte", () => gSyncSteps(from, to)], ["Schlaf", () => gSyncSleep(from)], ["Ruhepuls", () => gSyncRhr(from)]]) {
    try { const n = await fn(); out.ok.push(tr("{l}: {n} Tage", { l: tr(label), n })); }
    catch (e) {
      out.errors.push(`${tr(label)}: ${e.message}`);
      if (e.stop) break;
    }
  }
  if (out.ok.length) { const s = gSettings(); s.lastSync = Date.now(); gSave(s); }
  saveData();
  return out;
}
