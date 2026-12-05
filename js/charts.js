/* GIO-Trainer – schlanke Liniendiagramme (SVG) mit Tipp-/Hover-Tooltip */
"use strict";

const CHARTS = {};

/**
 * series: [{name, color:"var(--s1)", dash:false, points:[{x:"YYYY-MM-DD", y:Number}]}]
 * Gibt HTML zurück; bindCharts() hängt danach die Interaktion an.
 */
function lineChart(id, series, opts = {}) {
  const W = opts.width || 340, H = opts.height || 200;
  const m = { l: 40, r: 12, t: 12, b: 26 };
  const xs = uniq(series.flatMap(s => s.points.map(p => p.x))).sort();
  if (!xs.length) return `<div class="small">${tr("Noch keine Daten.")}</div>`;
  const t = x => new Date(x + "T12:00:00").getTime();
  const tMin = t(xs[0]), tMax = t(xs[xs.length - 1]);
  const ys = series.flatMap(s => s.points.map(p => p.y));
  let yMin = Math.min(...ys), yMax = Math.max(...ys);
  if (opts.zeroBased) yMin = 0;
  if (yMax === yMin) { yMax += 1; yMin = Math.max(0, yMin - 1); }
  const ticks = niceTicks(yMin, yMax, 4);
  yMin = ticks[0]; yMax = ticks[ticks.length - 1];
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const X = x => xs.length === 1 ? m.l + pw / 2 : m.l + (t(x) - tMin) / (tMax - tMin) * pw;
  const Y = y => m.t + (1 - (y - yMin) / (yMax - yMin)) * ph;

  let g = '<g class="axis">';
  for (const v of ticks) {
    g += `<line class="${v === ticks[0] ? "baseline" : "gridline"}" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`;
    g += `<text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${fmtNum(v, Number.isInteger(v) ? 0 : 1)}</text>`;
  }
  // x-Beschriftung: erstes, letztes (und mittleres) Datum
  const lab = xs.length === 1 ? [xs[0]] : xs.length < 3 ? [xs[0], xs[xs.length - 1]] : [xs[0], xs[Math.floor(xs.length / 2)], xs[xs.length - 1]];
  lab.forEach((x, i) => {
    const anchor = lab.length === 1 ? "middle" : i === 0 ? "start" : i === lab.length - 1 ? "end" : "middle";
    g += `<text x="${X(x)}" y="${H - 6}" text-anchor="${anchor}">${fmtDate(x).slice(0, 6)}${fmtDate(x).slice(8)}</text>`;
  });
  g += "</g>";

  let marks = "";
  for (const s of series) {
    const pts = s.points.slice().sort((a, b) => a.x.localeCompare(b.x));
    if (pts.length > 1) {
      const d = pts.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(" ");
      marks += `<path d="${d}" fill="none" style="stroke:${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ' stroke-dasharray="6 4"' : ""}/>`;
    }
    if (pts.length <= 12) for (const p of pts)
      marks += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4" style="fill:${s.color};stroke:var(--card)" stroke-width="2"/>`;
  }
  CHARTS[id] = { series, xs, X, Y, W, H, m, unit: opts.unit || "" };
  const legend = series.length > 1
    ? '<div class="chart-legend">' + series.map(s =>
        `<span><i class="${s.dash ? "dash" : ""}" style="background:${s.color}"></i>${esc(s.name)}</span>`).join("") + "</div>"
    : "";
  return `${legend}<div class="chart" data-chart="${id}">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || tr("Diagramm"))}">${g}${marks}
      <line class="cross" data-cross x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>
      <g data-dots></g>
      <rect x="${m.l}" y="0" width="${pw}" height="${H}" fill="transparent" data-hit/></svg>
    <div class="chart-tip" hidden></div></div>`;
}

function niceTicks(min, max, count) {
  const span = max - min, raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= raw) || raw;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

function bindCharts(root) {
  root.querySelectorAll("[data-chart]").forEach(el => {
    const c = CHARTS[el.dataset.chart]; if (!c) return;
    const svg = el.querySelector("svg"), tip = el.querySelector(".chart-tip");
    const cross = svg.querySelector("[data-cross]"), dots = svg.querySelector("[data-dots]");
    const show = ev => {
      const r = svg.getBoundingClientRect();
      const px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * (c.W / r.width);
      let best = c.xs[0], bd = Infinity;
      for (const x of c.xs) { const d = Math.abs(c.X(x) - px); if (d < bd) { bd = d; best = x; } }
      const cx = c.X(best);
      cross.setAttribute("x1", cx); cross.setAttribute("x2", cx); cross.setAttribute("visibility", "visible");
      let rows = "", dd = "";
      for (const s of c.series) {
        const p = s.points.find(q => q.x === best); if (!p) continue;
        rows += `<div><i style="background:${s.color}"></i>${esc(s.name)}: <b>${fmtKg(p.y)} ${c.unit}</b></div>`;
        dd += `<circle cx="${cx}" cy="${c.Y(p.y)}" r="5" style="fill:${s.color};stroke:var(--card)" stroke-width="2"/>`;
      }
      dots.innerHTML = dd;
      tip.innerHTML = `<div class="small" style="color:inherit;opacity:.75">${fmtDate(best)}</div>${rows}`;
      tip.hidden = false;
      const left = cx / c.W * r.width;
      const half = tip.offsetWidth / 2;
      tip.style.left = Math.min(Math.max(left, half), r.width - half) + "px";
      tip.style.top = "-8px";
      tip.style.transform = "translate(-50%, -100%)";
    };
    const hide = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); dots.innerHTML = ""; };
    el.addEventListener("pointermove", show);
    el.addEventListener("pointerdown", show);
    el.addEventListener("pointerleave", hide);
    el.addEventListener("touchend", () => setTimeout(hide, 2500));
  });
}
