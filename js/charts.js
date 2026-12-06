// Graphiques légers (HTML + SVG), une seule série chacun.
// Les infobulles utilisent l'attribut data-tip (gérées dans app.js).
import { esc } from './ui.js';

export const fmt = (x, d = 0) => (x == null ? '–' : Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 }));

function niceMax(v, steps = 4) {
  if (v <= 0) return steps;
  const raw = v / steps;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const nice = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) * mag;
  return nice * steps;
}

/**
 * Histogramme vertical. items: [{ label, tip, value }]
 * Seule la valeur la plus haute est écrite sur la colonne ; les autres sont dans l'infobulle.
 */
export function columnChart(items, { title, unit = '', height = 170 } = {}) {
  const max = niceMax(Math.max(...items.map((i) => i.value), 1));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const top = items.reduce((b, x, i) => (x.value > items[b].value ? i : b), 0);
  const every = Math.max(1, Math.ceil(items.length / 6));
  return `<figure class="cchart" style="--h:${height}px" aria-label="${esc(title)}">
    <div class="cc-plot">
      ${ticks.map((t) => `<div class="cc-grid" style="bottom:${(t / max) * 100}%"><span>${fmt(t)}</span></div>`).join('')}
      <div class="cc-cols">${items
        .map(
          (it, i) => `<div class="cc-col" tabindex="0" data-tip="${esc(it.tip)}" aria-label="${esc(it.tip)}">
            ${it.value > 0 ? `<div class="cc-bar" style="height:${(it.value / max) * 100}%">${i === top ? `<span class="cc-val">${fmt(it.value)}</span>` : ''}</div>` : ''}
          </div>`,
        )
        .join('')}</div>
    </div>
    <div class="cc-x">${items.map((it, i) => `<span>${i % every === 0 ? esc(it.label) : ''}</span>`).join('')}</div>
    ${unit ? `<figcaption class="muted small">${esc(unit)}</figcaption>` : ''}
  </figure>`;
}

/** Barres horizontales avec la valeur au bout. rows: [{ label, value, tip, href }] */
export function barList(rows, { valueFmt = (v) => fmt(v) } = {}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return `<ul class="hbars">${rows
    .map(
      (r) => `<li>
        <span class="hb-label">${r.href ? `<a href="${r.href}">${esc(r.label)}</a>` : esc(r.label)}</span>
        <span class="hb-track" tabindex="0" data-tip="${esc(r.tip || `${r.label} : ${valueFmt(r.value)}`)}">
          <span class="hb-bar" style="width:${Math.max(r.value ? 1.5 : 0, (r.value / max) * 100)}%"></span>
          <span class="hb-val">${valueFmt(r.value)}</span>
        </span>
      </li>`,
    )
    .join('')}</ul>`;
}

const W = 640;
const H = 260;
const M = { l: 58, r: 14, t: 14, b: 40 };

/** Profil de plongée : profondeur (vers le bas) en fonction du temps. */
export function profileChart(dive) {
  const { t, d } = dive.profile || {};
  if (!t || t.length < 2) return '<p class="muted">Pas de profil enregistré pour cette plongée.</p>';
  const tMax = t[t.length - 1];
  const dMax = niceMax(Math.max(...d), 4);
  const x = (v) => M.l + (v / tMax) * (W - M.l - M.r);
  const y = (v) => M.t + (v / dMax) * (H - M.t - M.b);
  const line = t.map((v, i) => `${i ? 'L' : 'M'}${x(v).toFixed(1)},${y(d[i]).toFixed(1)}`).join('');
  const area = `${line}L${x(tMax).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`;
  const dStep = dMax / 4;
  const tStep = tMax > 60 ? 15 : tMax > 30 ? 10 : 5;
  const tTicks = [];
  for (let v = 0; v <= tMax; v += tStep) tTicks.push(v);

  return `<figure class="profile" aria-label="Profil de la plongée : profondeur maximale ${fmt(dive.maxDepth, 1)} m, durée ${fmt(dive.duration)} min">
    <svg viewBox="0 0 ${W} ${H}" role="img" data-profile="${esc(dive.id)}">
      <g class="grid">
        ${[0, 1, 2, 3, 4].map((k) => `<line x1="${M.l}" x2="${W - M.r}" y1="${y(k * dStep)}" y2="${y(k * dStep)}"/><text x="${M.l - 8}" y="${y(k * dStep) + 6}" text-anchor="end">${fmt(k * dStep)} m</text>`).join('')}
        ${tTicks.map((v) => `<text x="${x(v)}" y="${H - 12}" text-anchor="middle">${v} min</text>`).join('')}
      </g>
      <path class="pf-area" d="${area}"/>
      <path class="pf-line" d="${line}"/>
      <g class="pf-cursor" visibility="hidden">
        <line class="pf-vline" y1="${M.t}" y2="${H - M.b}"/>
        <circle class="pf-dot" r="5"/>
      </g>
      <rect class="pf-hit" x="${M.l}" y="0" width="${W - M.l - M.r}" height="${H}"/>
    </svg>
  </figure>`;
}

/** Active le curseur + infobulle sur un profil (appelé après l'affichage). */
export function bindProfile(svg, dive, showTip, hideTip) {
  const { t, d, temp } = dive.profile;
  const tMax = t[t.length - 1];
  const dMax = niceMax(Math.max(...d), 4);
  const cursor = svg.querySelector('.pf-cursor');
  const vline = svg.querySelector('.pf-vline');
  const dot = svg.querySelector('.pf-dot');
  const hit = svg.querySelector('.pf-hit');
  const toX = (v) => M.l + (v / tMax) * (W - M.l - M.r);
  const toY = (v) => M.t + (v / dMax) * (H - M.t - M.b);

  const move = (ev) => {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    const tv = ((p.x - M.l) / (W - M.l - M.r)) * tMax;
    let i = 0;
    for (let k = 1; k < t.length; k++) if (Math.abs(t[k] - tv) < Math.abs(t[i] - tv)) i = k;
    vline.setAttribute('x1', toX(t[i]));
    vline.setAttribute('x2', toX(t[i]));
    dot.setAttribute('cx', toX(t[i]));
    dot.setAttribute('cy', toY(d[i]));
    cursor.setAttribute('visibility', 'visible');
    const r = dot.getBoundingClientRect();
    showTip(`${fmt(t[i], 1)} min · <strong>${fmt(d[i], 1)} m</strong>${temp?.[i] != null ? ` · ${fmt(temp[i], 1)} °C` : ''}`, r.left + r.width / 2, r.top);
  };
  const leave = () => {
    cursor.setAttribute('visibility', 'hidden');
    hideTip();
  };
  hit.addEventListener('pointermove', move);
  hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', leave);
}
