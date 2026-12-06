// Calcul des statistiques (fonctions pures : aucune dépendance au navigateur).

export const DEPTH_BINS = [
  { label: '0 – 12 m', min: 0, max: 12 },
  { label: '12 – 20 m', min: 12, max: 20 },
  { label: '20 – 30 m', min: 20, max: 30 },
  { label: '30 – 40 m', min: 30, max: 40 },
  { label: '40 m et +', min: 40, max: Infinity },
];

/** Écart (en jours) au-delà duquel on considère qu'un nouveau séjour commence */
export const TRIP_GAP_DAYS = 4;

const dayOf = (iso) => iso.slice(0, 10);
const days = (a, b) => (new Date(b.slice(0, 10)) - new Date(a.slice(0, 10))) / 86400000;

/** Nom du site d'une plongée : nom saisi par l'utilisateur, sinon nom du lieu, sinon ville */
export const siteOf = (dive, edits = {}) => edits[dive.id]?.site || dive.locName || dive.city || 'Site inconnu';
export const countryOf = (dive) => dive.country || 'Pays non renseigné';

/** Liste triée (plus ancienne d'abord), avec numéro de plongée, site et corrections de l'utilisateur */
export function prepare(divesById, edits = {}) {
  return Object.values(divesById)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.dayNo || 0) - (b.dayNo || 0))
    .map((d, i) => ({ ...d, n: i + 1, site: siteOf(d, edits), country: edits[d.id]?.country || d.country }));
}

function mostCommon(values) {
  const m = new Map();
  values.filter(Boolean).forEach((v) => m.set(v, (m.get(v) || 0) + 1));
  return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

const maxBy = (arr, f) => arr.reduce((best, x) => (f(x) != null && (best == null || f(x) > f(best)) ? x : best), null);
const minBy = (arr, f) => arr.reduce((best, x) => (f(x) != null && (best == null || f(x) < f(best)) ? x : best), null);

export function summary(dives, today = new Date()) {
  const n = dives.length;
  if (!n) return { count: 0 };
  const totalMin = dives.reduce((s, d) => s + (d.duration || 0), 0);
  const perDay = new Map();
  dives.forEach((d) => perDay.set(dayOf(d.date), (perDay.get(dayOf(d.date)) || 0) + 1));
  const busiest = [...perDay].sort((a, b) => b[1] - a[1])[0];
  const withTemp = dives.filter((d) => d.minTemp != null);
  const deepish = dives.filter((d) => d.maxDepth >= 10 && d.profile?.d?.length > 1);
  const last = dives[n - 1];
  return {
    count: n,
    totalMin,
    avgDuration: totalMin / n,
    avgMaxDepth: dives.reduce((s, d) => s + (d.maxDepth || 0), 0) / n,
    deepest: maxBy(dives, (d) => d.maxDepth),
    longest: maxBy(dives, (d) => d.duration),
    coldest: minBy(withTemp, (d) => d.minTemp),
    warmest: maxBy(withTemp, (d) => d.minTemp),
    avgTemp: withTemp.length ? withTemp.reduce((s, d) => s + d.minTemp, 0) / withTemp.length : null,
    diveDays: perDay.size,
    busiestDay: busiest ? { date: busiest[0], count: busiest[1] } : null,
    countries: new Set(dives.map((d) => d.country).filter(Boolean)).size,
    sites: new Set(dives.map((d) => d.site)).size,
    nitrox: dives.filter((d) => d.gas > 21).length,
    deco: dives.filter((d) => d.deco).length,
    multiGas: dives.filter((d) => (d.gases || []).length > 1).length,
    withStop: deepish.filter((d) => d.stopMin >= 3).length,
    deepishCount: deepish.length,
    fastAscentDives: dives.filter((d) => d.fastAscents > 0).length,
    first: dives[0],
    last,
    daysSinceLast: Math.max(0, Math.floor((today - new Date(last.date)) / 86400000)),
    trips: trips(dives).length,
  };
}

/** Plongées par mois, de la première à la dernière (mois vides inclus) */
export function byMonth(dives) {
  if (!dives.length) return [];
  const counts = new Map();
  dives.forEach((d) => {
    const k = d.date.slice(0, 7);
    const c = counts.get(k) || { count: 0, minutes: 0 };
    c.count++;
    c.minutes += d.duration || 0;
    counts.set(k, c);
  });
  const out = [];
  let [y, m] = dives[0].date.slice(0, 7).split('-').map(Number);
  const [ly, lm] = dives[dives.length - 1].date.slice(0, 7).split('-').map(Number);
  while (y < ly || (y === ly && m <= lm)) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    out.push({ key, ...(counts.get(key) || { count: 0, minutes: 0 }) });
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

export function depthBins(dives) {
  return DEPTH_BINS.map((b) => ({ ...b, count: dives.filter((d) => d.maxDepth >= b.min && d.maxDepth < b.max).length }));
}

/** Regroupe des plongées par une clé ; retourne des statistiques par groupe, triées par nombre de plongées */
export function groupStats(dives, keyFn) {
  const groups = new Map();
  dives.forEach((d) => {
    const k = keyFn(d);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d);
  });
  return [...groups]
    .map(([key, list]) => ({
      key,
      count: list.length,
      minutes: list.reduce((s, d) => s + (d.duration || 0), 0),
      maxDepth: Math.max(...list.map((d) => d.maxDepth || 0)),
      avgTemp: (() => {
        const t = list.filter((d) => d.minTemp != null);
        return t.length ? t.reduce((s, d) => s + d.minTemp, 0) / t.length : null;
      })(),
      first: list[0].date,
      last: list[list.length - 1].date,
      dives: list,
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

/** Séjours : plongées séparées de moins de TRIP_GAP_DAYS jours, dans le même pays */
export function trips(dives) {
  const out = [];
  dives.forEach((d) => {
    const cur = out[out.length - 1];
    const prev = cur?.dives[cur.dives.length - 1];
    // on compare au dernier pays connu du séjour (certaines plongées n'ont pas de pays)
    const sameCountry = !cur?.lastCountry || !d.country || cur.lastCountry === d.country;
    if (cur && days(prev.date, d.date) <= TRIP_GAP_DAYS && sameCountry) cur.dives.push(d);
    else out.push({ dives: [d] });
    if (d.country) out[out.length - 1].lastCountry = d.country;
  });
  return out.map((t) => {
    const place = mostCommon(t.dives.map((d) => d.city || d.locName)) || mostCommon(t.dives.map((d) => d.site));
    const country = mostCommon(t.dives.map((d) => d.country));
    return {
      ...t,
      start: t.dives[0].date,
      end: t.dives[t.dives.length - 1].date,
      place: place || 'Séjour',
      country,
      count: t.dives.length,
      minutes: t.dives.reduce((s, d) => s + (d.duration || 0), 0),
      maxDepth: Math.max(...t.dives.map((d) => d.maxDepth || 0)),
    };
  });
}

/** Points pour la carte : plongées regroupées par position (arrondie à ~1 km) */
export function mapPoints(dives) {
  const groups = new Map();
  dives
    .filter((d) => d.gps)
    .forEach((d) => {
      const k = `${d.gps[0].toFixed(2)},${d.gps[1].toFixed(2)}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(d);
    });
  return [...groups.values()]
    .map((list) => ({
      lat: list.reduce((s, d) => s + d.gps[0], 0) / list.length,
      lon: list.reduce((s, d) => s + d.gps[1], 0) / list.length,
      label: mostCommon(list.map((d) => d.site)) || 'Site',
      place: [mostCommon(list.map((d) => d.city)), mostCommon(list.map((d) => d.country))].filter(Boolean).join(', '),
      count: list.length,
      maxDepth: Math.max(...list.map((d) => d.maxDepth || 0)),
      dives: list,
    }))
    .sort((a, b) => b.count - a.count);
}

export function years(dives) {
  return [...new Set(dives.map((d) => d.date.slice(0, 4)))].sort().reverse();
}
