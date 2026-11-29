/* GIO-Trainer – Mahlzeit per Foto erkennen (Claude-API, direkt vom iPhone) */
"use strict";

const AI_KEY = "gio-trainer-ai";          // bleibt nur auf diesem Gerät, nicht im Backup
const AI_MODELS = [
  ["claude-haiku-5-5", "Schnell & günstig (Claude Haiku)"],
  ["claude-sonnet-5-5", "Genauer (Claude Sonnet)"],
];

function aiSettings() {
  try { return Object.assign({ key: "", model: AI_MODELS[0][0] }, JSON.parse(storageGet(AI_KEY) || "{}")); }
  catch (e) { return { key: "", model: AI_MODELS[0][0] }; }
}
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
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Das Foto konnte nicht gelesen werden.")); };
    img.src = url;
  });
}

const AI_PROMPT = `Du bist Ernährungsexperte. Schätze die Nährwerte der Mahlzeit auf dem Foto so genau wie möglich.
Schätze die Portionsgröße anhand von Teller, Besteck und Verpackung. Berücksichtige versteckte Fette (Öl, Butter, Soßen).
Antworte NUR mit JSON in genau diesem Format, ohne weiteren Text:
{"name":"kurzer deutscher Name der Mahlzeit","items":[{"name":"Lebensmittel","grams":0,"kcal":0,"protein":0,"carbs":0,"fat":0}],"kcal":0,"protein":0,"carbs":0,"fat":0,"confidence":"hoch|mittel|niedrig","note":"ein kurzer Hinweis auf Deutsch, was unsicher ist"}
Alle Zahlen sind Schätzwerte für die gesamte sichtbare Portion (Gramm bzw. kcal). Wenn kein Essen zu sehen ist, setze "name" auf "Kein Essen erkannt" und alle Werte auf 0.`;

async function analyzeMeal(b64, hint) {
  const s = aiSettings();
  if (!s.key) throw new Error("Bitte zuerst deinen API-Schlüssel eintragen (unten bei „KI-Foto-Erkennung“).");
  let res;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": s.key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: s.model, max_tokens: 800, system: AI_PROMPT,
        messages: [{ role: "user", content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } },
          { type: "text", text: hint ? `Zusatzinfo vom Nutzer: ${hint}` : "Was ist das und welche Nährwerte hat es?" },
        ] }],
      }),
    });
  } catch (e) {
    throw new Error("Keine Verbindung zum KI-Dienst. Bist du online?");
  }
  let body = null;
  try { body = await res.json(); } catch (e) { /* leer */ }
  if (!res.ok) {
    const msg = (body && body.error && body.error.message) || "";
    if (res.status === 401) throw new Error("API-Schlüssel ungültig. Bitte prüfen.");
    if (res.status === 429) throw new Error("Zu viele Anfragen – bitte kurz warten.");
    if (/credit|balance/i.test(msg)) throw new Error("Kein Guthaben mehr im Anthropic-Konto. Bitte aufladen.");
    if (res.status === 404 || /model/i.test(msg)) throw new Error("Das gewählte KI-Modell ist nicht verfügbar. Wähle unten ein anderes.");
    if (res.status >= 500 || res.status === 529) throw new Error("Der KI-Dienst ist gerade überlastet. Bitte gleich nochmal versuchen.");
    throw new Error(`Fehler vom KI-Dienst (${res.status})${msg ? ": " + msg : ""}`);
  }
  const text = ((body && body.content) || []).filter(b => b.type === "text").map(b => b.text).join("");
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Die KI-Antwort war unverständlich. Bitte nochmal versuchen.");
  let r;
  try { r = JSON.parse(m[0]); } catch (e) { throw new Error("Die KI-Antwort war unverständlich. Bitte nochmal versuchen."); }
  const num = v => Math.max(0, Math.round(parseNum(v) * 10) / 10);
  r.items = Array.isArray(r.items) ? r.items.map(i => ({ name: String(i.name || ""), grams: num(i.grams), kcal: num(i.kcal),
    protein: num(i.protein), carbs: num(i.carbs), fat: num(i.fat) })) : [];
  const sum = k => r.items.reduce((n, i) => n + i[k], 0);
  for (const k of ["kcal", "protein", "carbs", "fat"]) r[k] = num(r[k]) || Math.round(sum(k) * 10) / 10;
  r.name = String(r.name || "Mahlzeit").slice(0, 80);
  return r;
}
