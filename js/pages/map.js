// Page « Carte » : sites de plongée sur une carte OpenStreetMap (bibliothèque Leaflet).
import { esc } from '../ui.js';
import { fmt, barList } from '../charts.js';
import { mapPoints } from '../stats.js';
import { allDives, emptyState } from './common.js';

const LEAFLET_JS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
const LEAFLET_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';

let leafletPromise = null;
let map = null;

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET_CSS;
      document.head.appendChild(css);
      const s = document.createElement('script');
      s.src = LEAFLET_JS;
      s.onload = () => resolve(window.L);
      s.onerror = () => {
        leafletPromise = null;
        reject(new Error('Carte indisponible (pas de connexion ?)'));
      };
      document.head.appendChild(s);
    });
  }
  return leafletPromise;
}

export function render() {
  const dives = allDives();
  if (!dives.length) return emptyState();
  const points = mapPoints(dives);
  const noGps = dives.filter((d) => !d.gps).length;
  return `<section class="panel map-panel">
      <div id="map" role="region" aria-label="Carte des sites de plongée"><p class="muted center">Chargement de la carte…</p></div>
    </section>
    <section class="panel">
      <h3>📍 Lieux (${points.length})</h3>
      ${barList(
        points.map((p) => ({
          label: p.place && p.place !== p.label ? `${p.label} — ${p.place}` : p.label,
          value: p.count,
          tip: `${p.label} : ${p.count} plongée${p.count > 1 ? 's' : ''} · max ${fmt(p.maxDepth, 1)} m`,
        })),
      )}
      ${noGps ? `<p class="muted small">${noGps} plongée${noGps > 1 ? 's n’ont' : ' n’a'} pas de position GPS et n'apparai${noGps > 1 ? 'ssent' : 't'} pas sur la carte.</p>` : ''}
      <p class="muted small">La position est celle enregistrée par DiverLog (souvent le club ou le point de départ), pas forcément le site exact.</p>
    </section>`;
}

export async function mount(root) {
  const el = root.querySelector('#map');
  if (!el) return;
  if (map) {
    map.remove();
    map = null;
  }
  let L;
  try {
    L = await loadLeaflet();
  } catch (e) {
    el.innerHTML = `<p class="muted center">${esc(e.message)}</p>`;
    return;
  }
  if (!el.isConnected) return;
  el.innerHTML = '';
  const points = mapPoints(allDives());
  map = L.map(el, { scrollWheelZoom: false });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  const maxCount = Math.max(...points.map((p) => p.count), 1);
  points.forEach((p) => {
    L.circleMarker([p.lat, p.lon], {
      radius: 7 + 13 * Math.sqrt(p.count / maxCount),
      color: '#ffffff',
      weight: 2,
      fillColor: '#257de0',
      fillOpacity: 0.85,
    })
      .addTo(map)
      .bindPopup(
        `<strong>${esc(p.label)}</strong><br>${esc(p.place)}<br>${p.count} plongée${p.count > 1 ? 's' : ''} · max ${fmt(p.maxDepth, 1)} m`,
      );
  });
  if (points.length === 1) map.setView([points[0].lat, points[0].lon], 12);
  else if (points.length) map.fitBounds(points.map((p) => [p.lat, p.lon]), { padding: [30, 30], maxZoom: 12 });
  else map.setView([20, 0], 2);
}
