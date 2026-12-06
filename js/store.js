// Stockage local : les plongées restent UNIQUEMENT sur l'appareil (jamais envoyées ni publiées).
const KEY = 'dadasousleau:v1';

const blank = () => ({ dives: {}, edits: {} });

function load() {
  if (typeof localStorage === 'undefined') return blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') return { ...blank(), ...obj };
    }
  } catch (e) {
    console.warn('Lecture des données impossible', e);
  }
  return blank();
}

/** { dives: { id: plongée }, edits: { id: { site } } } */
export const data = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error(e);
    alert("Impossible d'enregistrer les données : l'espace de stockage du navigateur est peut-être plein.");
    return false;
  }
}

/** Ajoute ou met à jour des plongées. Retourne { added, updated }. */
export function upsertDives(list) {
  let added = 0;
  let updated = 0;
  for (const dive of list) {
    if (data.dives[dive.id]) updated++;
    else added++;
    data.dives[dive.id] = dive;
  }
  save();
  return { added, updated };
}

/** Corrige le site et/ou le pays d'une ou plusieurs plongées (valeur vide = revenir à l'original) */
export function setEdits(ids, fields) {
  for (const id of ids) {
    const e = { ...(data.edits[id] || {}) };
    for (const [k, v] of Object.entries(fields)) {
      const clean = String(v ?? '').trim();
      if (clean) e[k] = clean;
      else delete e[k];
    }
    if (Object.keys(e).length) data.edits[id] = e;
    else delete data.edits[id];
  }
  save();
}

export function replaceAll(obj) {
  data.dives = obj.dives || {};
  data.edits = obj.edits || {};
  save();
}

export function clearAll() {
  data.dives = {};
  data.edits = {};
  save();
}

try {
  navigator.storage?.persist?.().catch(() => {});
} catch { /* rien */ }
