// Outils partagés entre les pages.
import { data } from '../store.js';
import { prepare } from '../stats.js';
import { fmt } from '../charts.js';

/** Toutes les plongées, triées, avec corrections appliquées */
export const allDives = () => prepare(data.dives, data.edits);

export const hours = (min) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min - h * 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
};

export const dateFr = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso.length > 10 ? iso : `${iso}T12:00`).toLocaleDateString('fr-FR', opts);

export const timeFr = (iso) => iso.slice(11, 16).replace(':', 'h');

export const monthFr = (key) => new Date(`${key}-15T12:00`).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });

export const gasLabel = (fo2) => (fo2 > 21 ? `Nitrox ${fmt(fo2)} %` : 'Air');

export const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);

export const emptyState = () => `<section class="panel empty-state">
  <p class="big-emoji" aria-hidden="true">🤿</p>
  <h2>Bienvenue !</h2>
  <p>Importe le fichier <strong>.zip</strong> téléchargé depuis DiveCloud pour voir tes statistiques.</p>
  <a class="btn primary block" href="#/donnees">📥 Importer mes plongées</a>
</section>`;
