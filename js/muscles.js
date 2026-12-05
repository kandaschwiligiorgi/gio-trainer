/* GIO-Trainer – moderner Muskelatlas (schattierte Muskeln, aktive Muskeln rot leuchtend) */
"use strict";

// Rechte Körperhälfte (x > 100); die linke wird gespiegelt. [Muskelgruppe | null, Pfad]
const MAP_FRONT = [
  ["Rücken", "M104 52 C112 58 124 62 137 66 L130 71 C120 69 110 67 104 64 Z"],
  ["Schulter", "M137 66 C151 66 159 79 158 97 C156 105 152 110 148 113 C146 99 140 85 129 75 Z"],
  ["Brust", "M102 73 C116 70 130 73 140 83 C146 93 146 105 140 113 C128 119 112 119 102 115 Z"],
  ["Bizeps", "M147 110 C155 114 159 126 158 141 C157 150 152 155 148 155 C144 143 142 127 144 113 Z"],
  [null, "M148 158 C156 160 162 172 164 188 C165 202 166 212 166 218 L158 220 C154 206 150 190 146 174 Z"],
  ["Bauch", "M102 121 L116 120 C118 126 118 133 117 138 L102 139 Z"],
  ["Bauch", "M102 142 L117 141 C118 147 118 153 117 158 L102 159 Z"],
  ["Bauch", "M102 162 L117 161 C118 167 118 173 117 178 L102 179 Z"],
  ["Bauch", "M102 182 L117 181 C117 192 112 204 102 212 Z"],
  ["Bauch", "M120 118 C130 122 137 134 137 151 C137 168 134 182 128 194 L120 197 C122 178 122 150 120 118 Z"],
  ["Beine", "M106 212 C112 205 128 201 137 207 C143 227 141 257 133 281 C125 289 115 289 109 283 C105 263 103 237 106 212 Z"],
  ["Beine", "M102 214 C105 220 106 236 105 254 C103 246 102 230 102 214 Z"],
  ["Beine", "M111 301 C117 299 124 301 128 307 C126 337 122 361 118 378 L112 378 C110 352 109 326 111 301 Z"],
  ["Beine", "M129 307 C137 315 139 335 133 357 C129 367 125 371 122 373 C124 351 128 331 129 307 Z"],
];
const MAP_BACK = [
  ["Rücken", "M100 50 L108 52 C120 60 133 64 142 68 C130 77 117 86 109 104 L100 112 Z"],
  ["Schulter", "M142 68 C153 68 160 80 158 97 C156 105 152 110 148 113 C146 99 141 86 132 77 Z"],
  ["Rücken", "M109 107 C119 91 133 83 145 87 C147 107 143 131 135 151 C127 165 117 172 104 176 L103 151 Z"],
  ["Rücken", "M101 142 C106 142 110 152 112 171 C112 183 108 192 101 197 Z"],
  ["Trizeps", "M147 110 C157 114 161 127 160 143 C158 153 154 157 148 157 C144 141 142 125 144 112 Z"],
  [null, "M148 160 C156 162 162 174 164 190 C165 204 166 213 166 218 L158 220 C154 206 150 191 146 176 Z"],
  ["Gesäß", "M101 199 C112 194 132 194 140 206 C146 222 140 240 126 246 C114 248 104 242 101 234 Z"],
  ["Beine", "M104 249 C114 251 128 251 137 247 C141 265 137 284 129 295 C121 299 111 297 107 291 C103 276 102 261 104 249 Z"],
  ["Beine", "M109 303 C119 299 130 303 132 317 C134 335 128 351 120 361 C114 359 108 349 106 335 C104 321 105 309 109 303 Z"],
];
const SILHOUETTE_R = "M100 44 L108 44 L110 58 C124 62 140 63 151 67 C163 74 165 92 163 108 C165 124 165 146 163 157 C169 177 171 200 171 220 L173 246 C171 250 159 250 157 246 L158 222 C152 205 146 188 144 172 L141 152 C140 170 138 186 141 200 C147 222 145 258 137 290 C135 302 133 314 133 331 C133 353 127 372 125 381 C131 392 139 399 137 406 L106 406 L109 381 C107 361 105 331 107 301 L104 291 C102 271 102 241 102 219 L100 217 Z";

function muscleMapSvg(view, primary, secondary, classFor) {
  const parts = view === "front" ? MAP_FRONT : MAP_BACK;
  const cls = classFor || (g => g && primary.includes(g) ? "mm-hot" : g && secondary.includes(g) ? "mm-warm" : "mm-off");
  const half = parts.map(([g, d]) => {
    const c = cls(g);
    const glow = c === "mm-hot" ? `<path d="${d}" class="mm-glow"/>` : "";
    const fib = c !== "mm-off" && c !== "mh-0" ? `<path d="${d}" fill="url(#mmFibers)"/>` : "";
    return `${glow}<path d="${d}" class="${c}"><title>${tn(g || "Unterarm")}</title></path>${fib}`;
  }).join("");
  const head = view === "front"
    ? '<ellipse cx="100" cy="27" rx="15" ry="19" class="mm-skin"/><path d="M92 40 C95 47 105 47 108 40 L108 50 L92 50 Z" class="mm-skin"/>'
    : '<ellipse cx="100" cy="27" rx="15" ry="19" class="mm-skin"/>';
  const hands = '<ellipse cx="165" cy="233" rx="7" ry="13" class="mm-skin"/><path d="M111 381 L124 381 C129 392 137 398 136 405 L109 406 Z" class="mm-skin"/>';
  return `<svg viewBox="0 0 200 412" xmlns="http://www.w3.org/2000/svg" class="mm-svg">
    <rect width="200" height="412" rx="16" class="mm-bg"/>
    <path d="${SILHOUETTE_R}" class="mm-base"/><path d="${SILHOUETTE_R}" class="mm-base" transform="translate(200 0) scale(-1 1)"/>
    ${head}
    <g>${hands}${half}</g><g transform="translate(200 0) scale(-1 1)">${hands}${half}</g>
  </svg>`;
}

// Ersetzt den alten Atlas überall in der App
function bodySvg(parts, primary, secondary) {
  return muscleMapSvg(parts === FRONT ? "front" : "back", primary, secondary);
}

// Gemeinsame Verläufe/Filter (einmal pro Seite)
(function injectDefs() {
  const d = document.createElement("div");
  d.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="mmSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--mm-skin1)"/><stop offset="1" style="stop-color:var(--mm-skin2)"/></linearGradient>
    <linearGradient id="mmHot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b4a"/><stop offset="1" stop-color="#c8161b"/></linearGradient>
    <linearGradient id="mmWarm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fa2ff"/><stop offset="1" stop-color="#3f6fe0"/></linearGradient>
    <pattern id="mmFibers" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(70)">
      <line x1="0" y1="0" x2="0" y2="4" stroke="rgba(110,0,0,.28)" stroke-width="1"/></pattern>
    <filter id="mmGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="figGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter>
    <radialGradient id="animBg" cx="50%" cy="40%" r="75%"><stop offset="0" style="stop-color:var(--anim-bg1)"/><stop offset="1" style="stop-color:var(--anim-bg2)"/></radialGradient>
  </defs></svg>`;
  document.body.prepend(d.firstElementChild);
})();

/** Wochen-Heatmap: Sätze pro Muskelgruppe → Farbstufe */
function muscleHeatSvg(view, counts) {
  const lvl = g => { const n = (g && counts[g]) || 0; return n === 0 ? "mh-0" : n < 6 ? "mh-1" : n < 10 ? "mh-2" : "mh-3"; };
  return muscleMapSvg(view, [], [], lvl);
}
