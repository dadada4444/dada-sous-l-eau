// Page « Données » : import du .zip DiveCloud, sauvegarde et effacement.
import { data, upsertDives, replaceAll, clearAll } from '../store.js';
import { unzip } from '../zip.js';
import { parseZxu } from '../zxu.js';
import { esc, alertBox, confirmBox, showModal } from '../ui.js';
import { allDives, dateFr } from './common.js';

export function render() {
  const dives = allDives();
  return `<section class="panel">
      <h2>📥 Importer mes plongées</h2>
      <ol class="steps">
        <li>Sur <strong>divecloud.net</strong>, sélectionne tes plongées puis clic droit → <strong>Download</strong>.</li>
        <li>Choisis ici le fichier <strong>.zip</strong> téléchargé (ou des fichiers <strong>.zxu</strong>).</li>
        <li>C'est tout ! Réimporte quand tu as de nouvelles plongées : les doublons sont gérés automatiquement.</li>
      </ol>
      <label class="btn primary block">📂 Choisir le fichier .zip
        <input type="file" accept=".zip,.zxu,application/zip" multiple data-change="import-files" hidden>
      </label>
      <p class="privacy">🔒 Tes plongées sont lues et enregistrées <strong>uniquement sur cet appareil</strong>. Elles ne sont envoyées nulle part.</p>
    </section>

    <section class="panel">
      <h3>Mes données</h3>
      ${
        dives.length
          ? `<p><strong>${dives.length}</strong> plongées, du ${dateFr(dives[0].date)} au ${dateFr(dives[dives.length - 1].date)}.</p>`
          : '<p class="muted">Aucune plongée importée pour l’instant.</p>'
      }
      <div class="row">
        <button type="button" class="btn" data-act="backup-export" ${dives.length ? '' : 'disabled'}>⬇️ Sauvegarder</button>
        <label class="btn">⬆️ Restaurer<input type="file" accept="application/json,.json" data-change="backup-import" hidden></label>
      </div>
      <p class="muted small">La sauvegarde contient aussi tes corrections (noms de sites, pays). Utile pour changer de téléphone.</p>
      ${dives.length ? '<button type="button" class="btn ghost danger block" data-act="clear-all">🗑 Tout effacer de cet appareil</button>' : ''}
    </section>`;
}

async function readFiles(fileList) {
  const parsed = [];
  const errors = [];
  for (const file of fileList) {
    const entries = /\.zip$/i.test(file.name)
      ? await unzip(await file.arrayBuffer())
      : [{ name: file.name, data: new Uint8Array(await file.arrayBuffer()) }];
    for (const e of entries) {
      if (!/\.zxu$/i.test(e.name)) continue;
      try {
        parsed.push(parseZxu(new TextDecoder().decode(e.data)));
      } catch (err) {
        errors.push(`${e.name} : ${err.message}`);
      }
    }
  }
  return { parsed, errors };
}

export const actions = {
  async 'import-files'(input) {
    const files = [...(input.files || [])];
    input.value = '';
    if (!files.length) return;
    const wait = showModal({ title: 'Import en cours…', body: '<p class="big-emoji">🫧</p><p>Lecture des plongées…</p>', buttons: [] });
    let result;
    try {
      result = await readFiles(files);
    } catch (e) {
      document.querySelector('.modal-wrap')?.remove();
      await alertBox(esc(e.message), 'Import impossible');
      return;
    }
    document.querySelector('.modal-wrap')?.remove();
    void wait;
    if (!result.parsed.length) {
      await alertBox('Aucune plongée trouvée. Vérifie que le fichier vient bien de DiveCloud (fichiers .zxu).', 'Import');
      return;
    }
    const { added, updated } = upsertDives(result.parsed);
    await alertBox(
      `✅ <strong>${added}</strong> nouvelle${added > 1 ? 's' : ''} plongée${added > 1 ? 's' : ''}${updated ? `, ${updated} déjà connue${updated > 1 ? 's' : ''} (mise${updated > 1 ? 's' : ''} à jour)` : ''}.` +
        (result.errors.length ? `<br><br>⚠️ ${result.errors.length} fichier(s) illisible(s) :<br><span class="small">${result.errors.slice(0, 5).map(esc).join('<br>')}</span>` : ''),
      'Import terminé',
    );
    location.hash = '#/stats';
  },
  'backup-export'() {
    const blob = new Blob([JSON.stringify({ app: 'dada-sous-l-eau', version: 1, ...data })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dada-sous-l-eau-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return false;
  },
  async 'backup-import'(input) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const obj = JSON.parse(await file.text());
      if (!obj || typeof obj.dives !== 'object') throw new Error('format');
      const n = Object.keys(obj.dives).length;
      if (!(await confirmBox(`Remplacer les données de cet appareil par la sauvegarde (${n} plongées) ?`, { ok: 'Remplacer', danger: true }))) return;
      replaceAll(obj);
      await alertBox('Sauvegarde restaurée ✅', 'Restauration');
    } catch {
      await alertBox('Ce fichier n’est pas une sauvegarde « Dada sous l’eau » valide.');
    }
  },
  async 'clear-all'() {
    if (!(await confirmBox('Effacer toutes les plongées et corrections de cet appareil ? Pense à sauvegarder avant.', { ok: 'Tout effacer', danger: true }))) return;
    clearAll();
  },
};
