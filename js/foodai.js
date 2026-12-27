/* GIO-Trainer – Mahlzeit per Foto erkennen (Claude-API, direkt vom iPhone) */
"use strict";

const AI_KEY = "gio-trainer-ai";          // bleibt nur auf diesem Gerät, nicht im Backup
const AI_MODELS = [
  ["claude-haiku-5-5", "Schnell & günstig (Claude Haiku)"],
  ["claude-sonnet-5-5", "Genauer (Claude Sonnet)"],
];

// Adresse von Giorgis KI-Server (Cloudflare Worker) – wird nach der Einrichtung eingetragen
const GIO_AI_SERVER = "https://gio-ki.kandaschwili-giorgi.workers.dev";

function aiSettings() {
  const def = { key: "", model: AI_MODELS[0][0], code: "", server: "" };
  let s;
  try { s = Object.assign(def, JSON.parse(storageGet(AI_KEY) || "{}")); } catch (e) { s = def; }
  s.serverUrl = (s.server || GIO_AI_SERVER || "").replace(/\/+$/, "");
  return s;
}
/** KI nutzbar: eigener Schlüssel ODER Freundes-Code + Server */
function aiReady() { const s = aiSettings(); return !!(s.key || (s.code && s.serverUrl)); }
function aiSave(s) { storageSet(AI_KEY, JSON.stringify(s)); }
function aiMaskedKey(k) { return k ? `${k.slice(0, 7)}…${k.slice(-4)}` : ""; }

/** Foto verkleinern (max. 1024 px, JPEG) → {b64, thumb} */
function shrinkImage(file, max = 1024) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL("image/jpeg", 0.82);
      const t = document.createElement("canvas"), ts = 160 / Math.max(c.width, c.height);
      t.width = Math.round(c.width * ts); t.height = Math.round(c.height * ts);
      t.getContext("2d").drawImage(c, 0, 0, t.width, t.height);
      URL.revokeObjectURL(url);
      resolve({ b64: data.split(",")[1], thumb: t.toDataURL("image/jpeg", 0.7) });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(tr("Das Foto konnte nicht gelesen werden."))); };
    img.src = url;
  });
}

const AI_PROMPT = `Du bist Ernährungsexperte. Schätze die Nährwerte der Mahlzeit auf dem Foto so genau wie möglich.
Schätze die Portionsgröße anhand von Teller, Besteck und Verpackung. Berücksichtige versteckte Fette (Öl, Butter, Soßen).
Antworte NUR mit JSON in genau diesem Format, ohne weiteren Text:
{"name":"kurzer deutscher Name der Mahlzeit","items":[{"name":"Lebensmittel","grams":0,"kcal":0,"protein":0,"carbs":0,"fat":0}],"kcal":0,"protein":0,"carbs":0,"fat":0,"confidence":"hoch|mittel|niedrig","note":"ein kurzer Hinweis auf Deutsch, was unsicher ist"}
Alle Zahlen sind Schätzwerte für die gesamte sichtbare Portion (Gramm bzw. kcal). Wenn Essen auch nur teilweise sichtbar ist, benenne die wahrscheinlichsten Lebensmittel und schätze die Werte vorsichtig; gib nicht "Kein Essen erkannt" zurück, nur weil Gericht oder Zutaten unklar sind. Nutze "Kein Essen erkannt" ausschließlich, wenn eindeutig überhaupt kein Lebensmittel im Bild zu sehen ist.`;

/** Zusatz für den System-Prompt: Texte in der App-Sprache, feste Kennwörter bleiben */
function aiLangRule() {
  if (LANG === "de") return "";
  return `\nWICHTIG: Schreibe alle Texte für den Nutzer (Namen von Mahlzeit, Produkt und Lebensmitteln, Hinweise, Antworten) auf ${aiLangName()}. ` +
    `Die festen Kennwörter im JSON ("hoch", "mittel", "niedrig", "abgelesen", "geschätzt", "g", "ml") bleiben genau so.`;
}

/** Allgemeiner Aufruf der Claude-API direkt vom Gerät */
async function callClaude(system, content, maxTokens = 800, history) {
  const s = aiSettings();
  const viaServer = !s.key && s.code && s.serverUrl;
  system += aiLangRule();
  if (!s.key && !viaServer) throw new Error(tr("KI ist noch nicht eingerichtet: Trag deinen Freundes-Code ein (Mehr → Ernährungstagebuch → KI-Einstellungen)."));
  const payload = JSON.stringify({ model: s.model, max_tokens: maxTokens, system,
    messages: (history || []).concat([{ role: "user", content }]) });
  let res;
  try {
    res = viaServer
      ? await fetch(s.serverUrl + "/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-gio-code": s.code }, body: payload })
      : await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "content-type": "application/json", "x-api-key": s.key, "anthropic-version": "2023-06-01",
                     "anthropic-dangerous-direct-browser-access": "true" },
          body: payload,
        });
  } catch (e) {
    throw new Error(viaServer ? tr("Keine Verbindung zum GIO-KI-Server. Bist du online?") : tr("Keine Verbindung zum KI-Dienst. Bist du online?"));
  }
  let body = null;
  try { body = await res.json(); } catch (e) { /* leer */ }
  const msg = (body && body.error && body.error.message) || "";
  if (!res.ok) {
    if (body && body.error && body.error.type === "gio_server") throw new Error(msg);
    if (res.status === 401) throw new Error(viaServer ? tr("Freundes-Code ungültig.") : tr("API-Schlüssel ungültig. Bitte prüfen."));
    if (res.status === 429) throw new Error(tr("Zu viele Anfragen – bitte kurz warten."));
    if (/credit|balance/i.test(msg)) throw new Error(viaServer ? tr("Das KI-Guthaben ist gerade aufgebraucht. Sag Giorgi Bescheid.") : tr("Kein Guthaben mehr im Anthropic-Konto. Bitte aufladen."));
    if (res.status === 404 || /model/i.test(msg)) throw new Error(tr("Das gewählte KI-Modell ist nicht verfügbar. Wähle in den KI-Einstellungen ein anderes."));
    if (res.status >= 500 || res.status === 529) throw new Error(tr("Der KI-Dienst ist gerade überlastet. Bitte gleich nochmal versuchen."));
    throw new Error(tr("Fehler vom KI-Dienst ({s})", { s: res.status }) + (msg ? ": " + msg : ""));
  }
  const rem = res.headers.get("x-gio-remaining");
  if (viaServer && rem !== null && rem !== "") { const r = parseInt(rem, 10); ui.aiRemaining = r; }
  return ((body && body.content) || []).filter(b => b.type === "text").map(b => b.text).join("");
}

function parseJsonAnswer(text) {
  const raw = String(text || "").replace(/^\uFEFF/, "").trim();
  const clean = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
  const readObject = s => {
    const v = JSON.parse(s);
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("not an object");
    return v;
  };
  try { return readObject(clean); } catch (e) { /* Suche JSON zwischen zusätzlichem Text */ }
  let start = -1, depth = 0, quoted = false, escaped = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"' && depth > 0) { quoted = true; continue; }
    if (ch === "{") { if (depth === 0) start = i; depth++; }
    else if (ch === "}" && depth > 0) {
      depth--;
      if (depth === 0 && start >= 0) {
        try { return readObject(clean.slice(start, i + 1)); } catch (e) { start = -1; }
      }
    }
  }
  const err = new Error(tr("Die KI-Antwort war unverständlich. Bitte nochmal versuchen."));
  err.code = "AI_BAD_JSON";
  throw err;
}
const aiNum = v => Math.max(0, Math.round(parseNum(v) * 10) / 10);

async function analyzeMeal(b64, hint) {
  const content = [
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } },
    { type: "text", text: hint ? `Zusatzinfo vom Nutzer: ${hint}` : "Bitte erkenne alle sichtbaren Speisen und schätze die Nährwerte." },
  ];
  let r = null, firstError = null;
  try { r = parseJsonAnswer(await callClaude(AI_PROMPT, content, 1400)); }
  catch (e) { if (e.code !== "AI_BAD_JSON") throw e; firstError = e; }
  const looksUnrecognized = !r || /kein essen erkannt|kein lebensmittel|nicht erkannt/i.test(String(r.name || "")) || !Array.isArray(r.items) || r.items.length === 0;
  if (looksUnrecognized) {
    const retryPrompt = AI_PROMPT + (firstError
      ? "\nWICHTIG: Antworte diesmal ausschließlich mit einem vollständigen, gültigen JSON-Objekt. Keine Markdown-Zeichen, keine Einleitung und kein Text nach dem Objekt. Erkenne das Essen auch dann, wenn Gericht oder Zutaten nicht ganz sicher sind."
      : "\nPrüfe das Foto ein zweites Mal besonders sorgfältig. Wenn ein Teller, eine Schüssel, Lebensmittel oder eine Mahlzeit sichtbar ist, nenne die wahrscheinlichste Speise auch bei Unsicherheit und schätze die Bestandteile. Nur ein eindeutig essensfreies Bild darf als kein Essen erkannt werden.");
    try { r = parseJsonAnswer(await callClaude(retryPrompt, content, 1400)); }
    catch (e) { if (e.code === "AI_BAD_JSON") throw new Error(tr("Die KI konnte die Antwort nicht richtig formatieren. Bitte tippe auf „Neues Foto“ und versuche es noch einmal.")); throw e; }
  }
  r.items = Array.isArray(r.items) ? r.items.map(i => ({ name: String(i.name || ""), grams: aiNum(i.grams), kcal: aiNum(i.kcal),
    protein: aiNum(i.protein), carbs: aiNum(i.carbs), fat: aiNum(i.fat) })) : [];
  const sum = k => r.items.reduce((n, i) => n + i[k], 0);
  for (const k of ["kcal", "protein", "carbs", "fat"]) r[k] = aiNum(r[k]) || Math.round(sum(k) * 10) / 10;
  r.name = String(r.name || tr("Mahlzeit")).slice(0, 80);
  return r;
}

const LABEL_PROMPT = `Du liest Nährwertangaben von Lebensmittelverpackungen ab.
Lies die Nährwerttabelle auf dem Foto ab (Werte pro 100 g bzw. 100 ml). Wenn keine Tabelle lesbar ist, schätze typische Werte für das erkennbare Produkt und setze "source" auf "geschätzt".
Antworte NUR mit JSON in genau diesem Format:
{"name":"Produktname (Marke + Produkt, deutsch)","unit":"g oder ml","per100":{"kcal":0,"protein":0,"carbs":0,"fat":0},"package":0,"portion":0,"source":"abgelesen|geschätzt","note":"kurzer Hinweis auf Deutsch"}
"package" = Füllmenge der Packung in g/ml (0 wenn unbekannt), "portion" = auf der Packung angegebene Portionsgröße in g/ml (0 wenn keine).`;

async function analyzeLabel(b64, hint) {
  const text = await callClaude(LABEL_PROMPT, [
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } },
    { type: "text", text: hint ? `Zusatzinfo vom Nutzer: ${hint}` : "Lies die Nährwerte ab." },
  ], 600);
  const r = parseJsonAnswer(text);
  const p = r.per100 || {};
  return { name: String(r.name || tr("Produkt")).slice(0, 80), unit: r.unit === "ml" ? "ml" : "g",
    per100: { kcal: aiNum(p.kcal), protein: aiNum(p.protein), carbs: aiNum(p.carbs), fat: aiNum(p.fat) },
    package: aiNum(r.package), portion: aiNum(r.portion), source: r.source === "geschätzt" ? "geschätzt" : "abgelesen",
    note: String(r.note || "") };
}

// ---------------- KI-Coach ----------------
const COACH_KEY = "gio-trainer-coach";
const COACH_PROMPT = `Du bist „GIO“, ein erfahrener, motivierender Personal Trainer und Ernährungscoach. Du sprichst den Nutzer persönlich an (auf Deutsch: duzen), bist direkt und konkret.
Du bekommst die echten Daten des Nutzers aus seiner Fitness-App (Profil, Wochenplan, Trainings mit Sätzen, Rekorde, Ernährung, Wasser, Schlaf, Schritte, Ruhepuls).
Regeln:
- Beziehe dich auf konkrete Zahlen aus den Daten (Übungen, Gewichte, Daten, kcal).
- Gib klare, umsetzbare Empfehlungen (Gewichte, Sätze, Wiederholungen, kcal, Protein).
- Kurz halten: max. ca. 200 Wörter, kurze Absätze oder Aufzählungen mit "- ", Wichtiges mit **fett**.
- Wenn Daten fehlen, sag kurz was fehlt, statt zu raten.
- Keine medizinischen Diagnosen; bei Schmerzen oder Beschwerden an Arzt/Physio verweisen.`;

function coachHistory() { try { return JSON.parse(storageGet(COACH_KEY) || "[]"); } catch (e) { return []; } }
function coachSave(h) { storageSet(COACH_KEY, JSON.stringify(h.slice(-20))); }

/** Kompakte Zusammenfassung aller Daten für die KI */
function coachContext() {
  const p = DB.profile, today = todayISO(), from14 = shiftDay(today, -13), from7 = shiftDay(today, -6);
  const lines = [`Heute: ${today} (${todayName()})`];
  lines.push(`Profil: ${p.name || "–"}, ${p.sex}, ${p.age || "?"} J., ${p.height || "?"} cm, ${p.weight || "?"} kg, Ziel: ${p.goal}, Level: ${p.level}, Aktivität: ${p.activity}, Trainingsziel ${p.weekly_target}×/Woche`);
  const nt = nutritionTargets(p);
  if (nt) lines.push(`Ernährungsziele: ${Math.round(nt.kcal)} kcal, ${Math.round(nt.protein)} g Protein, ${Math.round(nt.carbs)} g KH, ${Math.round(nt.fat)} g Fett`);
  lines.push("Wochenplan:");
  for (const w of getWorkouts()) lines.push(`- ${w.day}: ${w.exercises.map(e => `${e.name} ${e.sets}×${e.reps}`).join("; ")}`);
  lines.push(`Trainings gesamt: ${DB.logs.length}. Letzte 14 Tage:`);
  for (const l of sortedLogsDesc().filter(l => l.performed_on >= from14)) {
    const byEx = {};
    for (const s of l.sets) (byEx[s.exercise] = byEx[s.exercise] || []).push(s.weight > 0 ? `${s.weight}×${s.reps}` : `${s.reps}`);
    lines.push(`- ${l.performed_on} ${l.workout_day}: ${Object.entries(byEx).map(([e, v]) => `${e} ${v.join(",")}`).join(" | ")}${l.notes ? ` (Notiz: ${l.notes})` : ""}`);
  }
  const best = bestByExercise();
  lines.push("Bestleistungen: " + Object.entries(best).map(([e, b]) => `${e} ${b.w ? b.w + " kg, 1RM≈" + Math.round(b.e) : b.r + " Wdh."}`).join("; "));
  const bw = DB.bodyweight.slice(-8);
  if (bw.length) lines.push("Körpergewicht: " + bw.map(b => `${b.date} ${b.weight}`).join(", "));
  lines.push("Ernährung letzte 7 Tage (kcal/Protein g):");
  for (let i = 6; i >= 0; i--) { const d = shiftDay(today, -i), t = dayTotals(d); if (t.kcal) lines.push(`- ${d}: ${Math.round(t.kcal)} / ${Math.round(t.p)}`); }
  lines.push("Gesundheit letzte 7 Tage:");
  for (let i = 6; i >= 0; i--) {
    const d = shiftDay(today, -i), x = dayData(d);
    const parts = [x.steps ? `${x.steps} Schritte` : "", x.sleepMin ? `Schlaf ${(x.sleepMin / 60).toFixed(1)} h (Tief ${x.deep || 0}, REM ${x.rem || 0} min)` : "", x.rhr ? `Ruhepuls ${x.rhr}` : "", x.water ? `Wasser ${x.water} ml` : ""].filter(Boolean);
    if (parts.length) lines.push(`- ${d}: ${parts.join(", ")}`);
  }
  return lines.join("\n").slice(0, 12000);
}

async function coachAsk(question) {
  const hist = coachHistory();
  const msgs = hist.slice(-8).map(m => ({ role: m.role, content: m.text }));
  const content = `Meine aktuellen Daten:\n${coachContext()}\n\nMeine Frage: ${question}`;
  const answer = await callClaude(COACH_PROMPT, content, 900, msgs);
  hist.push({ role: "user", text: question, at: Date.now() }, { role: "assistant", text: answer.trim(), at: Date.now() });
  coachSave(hist);
  return answer;
}

/** Sehr einfache Formatierung der KI-Antwort (sicher, da vorher escaped) */
function coachFormat(text) {
  const out = []; let list = false;
  for (const raw of esc(text).split("\n")) {
    const line = raw.trim().replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    if (/^[-•*] /.test(line)) { if (!list) { out.push("<ul>"); list = true; } out.push(`<li>${line.replace(/^[-•*] /, "")}</li>`); continue; }
    if (list) { out.push("</ul>"); list = false; }
    if (/^#{1,4} /.test(line)) out.push(`<p><b>${line.replace(/^#+ /, "")}</b></p>`);
    else if (line) out.push(`<p>${line}</p>`);
  }
  if (list) out.push("</ul>");
  return out.join("");
}
