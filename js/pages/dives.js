// Pages « Carnet » (liste par séjour) et « Plongée » (fiche détaillée avec profil).
import { setEdits } from '../store.js';
import { esc, showModal } from '../ui.js';
import { fmt, profileChart } from '../charts.js';
import { trips } from '../stats.js';
import { FAST_ASCENT } from '../zxu.js';
import { allDives, hours, dateFr, timeFr, gasLabel, emptyState } from './common.js';

let query = '';

const matches = (d, q) =>
  !q || [d.site, d.city, d.country, d.locName, d.memo, d.date.slice(0, 10), `n°${d.n}`].some((v) => v && String(v).toLowerCase().includes(q));

function diveRow(d) {
  return `<li><a class="dive-row" href="#/plongee/${encodeURIComponent(d.id)}">
    <span class="dr-n">n°${d.n}</span>
    <span class="dr-main">
      <strong>${esc(d.site)}</strong>
      <span class="muted small">${dateFr(d.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeFr(d.date)}${d.memo ? ' · 📝' : ''}</span>
    </span>
    <span class="dr-stats">
      <strong>${fmt(d.maxDepth, 1)} m</strong>
      <span class="muted small">${fmt(d.duration)} min</span>
    </span>
    <span class="dr-badges">${d.gas > 21 ? `<span class="badge">EAN${fmt(d.gas)}</span>` : ''}${d.deco ? '<span class="badge warn">⚠️ Déco</span>' : ''}</span>
  </a></li>`;
}

function renderList() {
  const q = query.trim().toLowerCase();
  const groups = trips(allDives()).reverse();
  let shown = 0;
  const html = groups
    .map((t, gi) => {
      const list = t.dives.filter((d) => matches(d, q)).reverse();
      if (!list.length) return '';
      shown += list.length;
      return `<section class="panel trip-block">
        <header class="trip-head">
          <div>
            <h3>${esc(t.place)}${t.country ? ` <span class="muted">· ${esc(t.country)}</span>` : ''}</h3>
            <p class="muted small">${dateFr(t.start)}${t.start.slice(0, 10) !== t.end.slice(0, 10) ? ` → ${dateFr(t.end)}` : ''} · ${t.count} plongée${t.count > 1 ? 's' : ''} · ${hours(t.minutes)}</p>
          </div>
          <button type="button" class="icon-btn" data-act="trip-edit" data-start="${esc(t.start)}" aria-label="Corriger le site ou le pays de ce séjour">✏️</button>
        </header>
        <ul class="dive-list">${list.map(diveRow).join('')}</ul>
      </section>`;
    })
    .join('');
  return shown ? html : '<section class="panel"><p class="empty">Aucune plongée ne correspond à la recherche.</p></section>';
}

export function renderCarnet() {
  if (!allDives().length) return emptyState();
  return `<section class="panel search-panel">
      <label class="sr-only" for="q">Rechercher</label>
      <input id="q" type="search" placeholder="🔎 Site, pays, note, date (2024-08)…" value="${esc(query)}" data-input="carnet-search" autocomplete="off">
    </section>
    <div data-out="carnet-list">${renderList()}</div>`;
}

const tile = (label, value, sub = '', cls = '') =>
  `<div class="tile ${cls}"><span class="t-label">${label}</span><span class="t-value">${value}</span>${sub ? `<span class="t-sub">${sub}</span>` : ''}</div>`;

export function renderDive(id) {
  const dives = allDives();
  const i = dives.findIndex((d) => d.id === id);
  if (i < 0) return `<section class="panel"><p class="empty">Plongée introuvable.</p><a class="btn block" href="#/carnet">← Retour au carnet</a></section>`;
  const d = dives[i];
  const prev = dives[i - 1];
  const next = dives[i + 1];
  const deep = d.maxDepth >= 10;
  const stopOk = d.stopMin >= 3;
  const extraGas = (d.gases || []).filter((g) => g !== d.gas);

  return `<section class="panel dive-head">
      <a class="link" href="#/carnet">← Carnet</a>
      <h2>n°${d.n} · ${esc(d.site)}</h2>
      <p class="muted">${dateFr(d.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} à ${timeFr(d.date)}${[d.city, d.country].filter(Boolean).length ? ` · ${esc([d.city, d.country].filter(Boolean).join(', '))}` : ''}</p>
    </section>

    <section class="tiles">
      ${tile('Profondeur max', `${fmt(d.maxDepth, 1)} m`)}
      ${tile('Durée', `${fmt(d.duration)} min`)}
      ${tile('Profondeur moyenne', d.avgDepth != null ? `${fmt(d.avgDepth, 1)} m` : '–')}
      ${tile('Température', d.minTemp != null ? `${fmt(d.minTemp, 1)} °C` : '–', d.maxTemp && d.maxTemp !== d.minTemp ? `jusqu'à ${fmt(d.maxTemp, 1)} °C` : '')}
      ${tile('Gaz', gasLabel(d.gas), extraGas.length ? `+ déco ${extraGas.map((g) => `${fmt(g)} %`).join(', ')}` : '')}
      ${tile('Intervalle surface', d.surfaceInterval > 0 && d.surfaceInterval < 48 * 60 ? hours(d.surfaceInterval) : '–', d.dayNo ? `plongée n°${fmt(d.dayNo)} de l'ordinateur` : '')}
      ${deep ? tile('Palier de sécurité', stopOk ? '✅ Oui' : '❌ Non', `${fmt(d.stopMin, 1)} min entre 3 et 6 m`, stopOk ? 'good' : 'bad') : ''}
      ${tile('Remontée la plus rapide', d.maxAscent != null ? `${fmt(d.maxAscent, 1)} m/min` : '–', d.fastAscents ? `⚠️ ${d.fastAscents} passage${d.fastAscents > 1 ? 's' : ''} à plus de ${FAST_ASCENT} m/min` : '✅ Toujours sous 10 m/min', d.fastAscents ? 'bad' : 'good')}
      ${d.deco ? tile('Décompression', '⚠️ Oui', 'paliers obligatoires', 'bad') : ''}
    </section>

    <section class="panel">
      <h3>Profil</h3>
      ${profileChart(d)}
      <p class="muted small">Touche ou survole le graphique pour lire la profondeur et la température à chaque instant.</p>
    </section>

    ${d.memo ? `<section class="panel"><h3>📝 Notes</h3><p class="memo">${esc(d.memo)}</p></section>` : ''}

    <section class="panel">
      <h3>✏️ Corriger</h3>
      <form data-form="dive-edit" data-id="${esc(d.id)}" class="edit-form">
        <label>Nom du site <input name="site" value="${esc(d.site === 'Site inconnu' ? '' : d.site)}" placeholder="${esc(d.locName || d.city || 'ex : Canyons')}" maxlength="60"></label>
        <label>Pays <input name="country" value="${esc(d.country || '')}" placeholder="ex : Philippines" maxlength="40"></label>
        <button class="btn primary" type="submit">Enregistrer</button>
      </form>
      <p class="muted small">Ordinateur : ${esc(d.model || 'inconnu')}${d.manual ? ' · plongée saisie à la main' : ''}</p>
    </section>

    <nav class="prevnext">
      ${prev ? `<a class="btn" href="#/plongee/${encodeURIComponent(prev.id)}">← n°${prev.n}</a>` : '<span></span>'}
      ${next ? `<a class="btn" href="#/plongee/${encodeURIComponent(next.id)}">n°${next.n} →</a>` : '<span></span>'}
    </nav>`;
}

export const actions = {
  'carnet-search'(el) {
    query = el.value;
  },
  'dive-edit'(form) {
    setEdits([form.dataset.id], { site: form.elements.site.value, country: form.elements.country.value });
  },
  async 'trip-edit'(el) {
    const t = trips(allDives()).find((x) => x.start === el.dataset.start);
    if (!t) return;
    const res = await showModal({
      title: `Corriger le séjour (${t.count} plongées)`,
      body: `<form class="edit-form" id="trip-form" onsubmit="return false">
          <label>Nom du site <input name="site" placeholder="laisser vide pour ne pas changer" maxlength="60"></label>
          <label>Pays <input name="country" value="${esc(t.country || '')}" placeholder="ex : Thaïlande" maxlength="40"></label>
        </form>
        <p class="muted small">S'applique à toutes les plongées du ${dateFr(t.start)} au ${dateFr(t.end)}.</p>`,
      buttons: [
        { label: 'Annuler', value: false },
        { label: 'Appliquer', value: true, primary: true },
      ],
      dismissValue: false,
      onOpen: (wrap) => {
        const f = wrap.querySelector('#trip-form');
        // On garde les valeurs saisies au moment de la fermeture
        wrap.addEventListener('click', () => {
          el._values = { site: f.elements.site.value, country: f.elements.country.value };
        }, true);
      },
    });
    if (!res || !el._values) return;
    const fields = { country: el._values.country };
    if (el._values.site.trim()) fields.site = el._values.site;
    setEdits(t.dives.map((d) => d.id), fields);
  },
};
