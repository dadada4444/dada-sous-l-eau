// Page « Stats » : chiffres clés, graphiques et records, filtrables par année et par pays.
import { esc } from '../ui.js';
import { fmt, columnChart, barList } from '../charts.js';
import { summary, byMonth, depthBins, groupStats, trips, years, countryOf } from '../stats.js';
import { allDives, hours, dateFr, monthFr, pct, emptyState } from './common.js';

const filter = { year: '', country: '' };

const tile = (label, value, sub = '', href = '') =>
  `<${href ? `a href="${href}"` : 'div'} class="tile${href ? ' link-tile' : ''}">
    <span class="t-label">${label}</span>
    <span class="t-value">${value}</span>
    ${sub ? `<span class="t-sub">${sub}</span>` : ''}
  </${href ? 'a' : 'div'}>`;

const diveRef = (d) => (d ? `n°${d.n} · ${esc(d.site)} · ${dateFr(d.date)}` : '');

export function render() {
  const all = allDives();
  if (!all.length) return emptyState();

  const dives = all.filter((d) => (!filter.year || d.date.startsWith(filter.year)) && (!filter.country || countryOf(d) === filter.country));
  const countries = groupStats(all, countryOf).map((g) => g.key);

  const filters = `<section class="panel filters-panel">
    <div class="filters">
      <label>Année
        <select data-change="dash-filter" data-key="year">
          <option value="">Toutes</option>
          ${years(all).map((y) => `<option ${filter.year === y ? 'selected' : ''}>${y}</option>`).join('')}
        </select>
      </label>
      <label>Pays
        <select data-change="dash-filter" data-key="country">
          <option value="">Tous</option>
          ${countries.map((c) => `<option value="${esc(c)}" ${filter.country === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
      </label>
    </div>
  </section>`;

  if (!dives.length) return `${filters}<section class="panel"><p class="empty">Aucune plongée pour ce filtre.</p></section>`;

  const s = summary(dives);
  const months = byMonth(dives);
  const bins = depthBins(dives);
  const byCountry = groupStats(dives, countryOf);
  const bySite = groupStats(dives, (d) => d.site).slice(0, 8);
  const tripList = trips(dives).reverse();

  const hero = `<section class="panel hero">
    <p class="hero-label">Plongées${filter.year || filter.country ? ' (filtre actif)' : ''}</p>
    <p class="hero-value">${fmt(s.count)}</p>
    <p class="hero-sub">${hours(s.totalMin)} sous l'eau · ${fmt(s.diveDays)} jours de plongée · ${fmt(s.trips)} séjour${s.trips > 1 ? 's' : ''}</p>
  </section>`;

  const tiles = `<section class="tiles">
    ${tile('Profondeur max', `${fmt(s.deepest.maxDepth, 1)} m`, diveRef(s.deepest), `#/plongee/${encodeURIComponent(s.deepest.id)}`)}
    ${tile('Plus longue plongée', `${fmt(s.longest.duration)} min`, diveRef(s.longest), `#/plongee/${encodeURIComponent(s.longest.id)}`)}
    ${tile('Profondeur max moyenne', `${fmt(s.avgMaxDepth, 1)} m`)}
    ${tile('Durée moyenne', `${fmt(s.avgDuration)} min`)}
    ${tile('Eau', s.avgTemp != null ? `${fmt(s.avgTemp, 1)} °C` : '–', s.coldest ? `de ${fmt(s.coldest.minTemp, 1)} à ${fmt(s.warmest.minTemp, 1)} °C` : '')}
    ${tile('Nitrox', `${pct(s.nitrox, s.count)} %`, `${fmt(s.nitrox)} plongées sur ${fmt(s.count)}`)}
    ${tile('Palier de sécurité', `${pct(s.withStop, s.deepishCount)} %`, `≥ 3 min entre 3 et 6 m · plongées de plus de 10 m`)}
    ${tile('Plongées avec déco', fmt(s.deco), s.multiGas ? `${fmt(s.multiGas)} avec gaz de déco` : '')}
    ${tile('Remontées rapides', fmt(s.fastAscentDives), 'plongées avec un passage à plus de 10 m/min')}
    ${tile('Record en une journée', `${fmt(s.busiestDay.count)} plongées`, dateFr(s.busiestDay.date))}
    ${tile('Destinations', `${fmt(s.countries)} pays`, `${fmt(s.sites)} sites`)}
    ${tile('Dernière plongée', s.daysSinceLast === 0 ? "aujourd'hui" : `il y a ${fmt(s.daysSinceLast)} j`, diveRef(s.last), `#/plongee/${encodeURIComponent(s.last.id)}`)}
  </section>`;

  const monthChart = `<section class="panel">
    <h3>Plongées par mois</h3>
    ${columnChart(
      months.map((m) => ({ label: monthFr(m.key), value: m.count, tip: `${monthFr(m.key)} : ${m.count} plongée${m.count > 1 ? 's' : ''}${m.count ? ` · ${hours(m.minutes)}` : ''}` })),
      { title: 'Nombre de plongées par mois' },
    )}
  </section>`;

  const depthChart = `<section class="panel">
    <h3>Profondeur maximale atteinte</h3>
    ${barList(bins.map((b) => ({ label: b.label, value: b.count, tip: `${b.label} : ${b.count} plongée${b.count > 1 ? 's' : ''} (${pct(b.count, s.count)} %)` })))}
  </section>`;

  const places = `<section class="panel">
    <h3>Par pays</h3>
    ${barList(byCountry.map((g) => ({ label: g.key, value: g.count, tip: `${g.key} : ${g.count} plongées · ${hours(g.minutes)} · max ${fmt(g.maxDepth, 1)} m` })))}
    <h3 class="mt">Sites les plus plongés</h3>
    ${barList(bySite.map((g) => ({ label: g.key, value: g.count, tip: `${g.key} : ${g.count} plongées · max ${fmt(g.maxDepth, 1)} m${g.avgTemp != null ? ` · ${fmt(g.avgTemp, 1)} °C` : ''}` })))}
    <p class="muted small">Astuce : corrige le nom des sites depuis le carnet pour affiner ce classement.</p>
  </section>`;

  const tripsHtml = `<section class="panel">
    <h3>Séjours</h3>
    <ul class="trips">${tripList
      .map(
        (t) => `<li>
          <div class="trip-top"><strong>${esc(t.place)}</strong>${t.country ? `<span class="muted"> · ${esc(t.country)}</span>` : ''}</div>
          <div class="muted small">${dateFr(t.start)}${t.start.slice(0, 10) !== t.end.slice(0, 10) ? ` → ${dateFr(t.end)}` : ''}</div>
          <div class="trip-stats"><span class="chip">${t.count} plongée${t.count > 1 ? 's' : ''}</span><span class="chip">${hours(t.minutes)}</span><span class="chip">max ${fmt(t.maxDepth, 1)} m</span></div>
        </li>`,
      )
      .join('')}</ul>
  </section>`;

  return filters + hero + tiles + monthChart + depthChart + places + tripsHtml;
}

export const actions = {
  'dash-filter'(el) {
    filter[el.dataset.key] = el.value;
  },
};
