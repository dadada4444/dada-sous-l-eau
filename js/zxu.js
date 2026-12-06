// Lecture des fichiers .ZXU (format DAN DL7 utilisé par DiverLog / DiveCloud).
// Un fichier = une plongée : en-tête XML (<DIVESTATS>, <LOCATION>, <TANK>…) + profil ZDP{ … }.

const num = (v) => {
  const x = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(x) ? x : null;
};

/** "20240708111200" → "2024-07-08T11:12" (heure locale de la plongée) */
const toIso = (s) =>
  /^\d{12}/.test(s || '') ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}` : null;

/** "004100" (hhmmss) → minutes */
const hmsToMin = (s) => (/^\d{6}$/.test(s || '') ? Number(s.slice(0, 2)) * 60 + Number(s.slice(2, 4)) + Number(s.slice(4, 6)) / 60 : null);

/** "A=1,B=[x,y],C=z" → { A: '1', B: 'x,y', C: 'z' } */
export function keyValues(str) {
  const out = {};
  const re = /([A-Z0-9_/ ]+)=(\[[^\]]*\]|[^,]*)/g;
  let m;
  while ((m = re.exec(str || ''))) out[m[1].trim()] = m[2].startsWith('[') ? m[2].slice(1, -1) : m[2];
  return out;
}

/** DiverLog encode certains caractères sous la forme (U0027) */
const decodeText = (s) => String(s || '').replace(/\(U([0-9A-Fa-f]{4})\)/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

const round = (x, d = 1) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);

/** Vitesse de remontée considérée comme rapide (m/min) */
export const FAST_ASCENT = 10;
const MAX_PLAUSIBLE_RATE = 40;

/** Analyse le profil : remontées rapides, palier de sécurité, profondeur moyenne */
export function analyseProfile(t, d) {
  let fast = 0;
  let maxAscent = 0;
  for (let i = 1; i < d.length; i++) {
    const dt = t[i] - t[i - 1];
    if (dt <= 0) continue;
    // On ignore l'arrivée en surface (souvent un saut de mesure) et les valeurs impossibles
    if (d[i] < 1.5) continue;
    const rate = (d[i - 1] - d[i]) / dt;
    if (rate > MAX_PLAUSIBLE_RATE) continue;
    if (rate > maxAscent) maxAscent = rate;
    if (rate > FAST_ASCENT && d[i - 1] > 3) fast++;
  }
  // Palier de sécurité : plus longue période entre 2,5 et 6,5 m après le point le plus profond
  let deepest = 0;
  d.forEach((v, i) => (v > d[deepest] ? (deepest = i) : 0));
  let best = 0;
  let runStart = null;
  for (let i = deepest; i < d.length; i++) {
    if (d[i] >= 2.5 && d[i] <= 6.5) {
      if (runStart === null) runStart = i;
      best = Math.max(best, t[i] - t[runStart] + (t[1] - t[0] || 0.5));
    } else runStart = null;
  }
  // Profondeur moyenne (moyenne pondérée par le temps)
  let area = 0;
  for (let i = 1; i < d.length; i++) area += ((d[i] + d[i - 1]) / 2) * (t[i] - t[i - 1]);
  const span = t.length > 1 ? t[t.length - 1] - t[0] : 0;
  return { fastAscents: fast, maxAscent: round(maxAscent), stopMin: round(best), avgDepth: span > 0 ? round(area / span) : null };
}

/** Transforme le texte d'un fichier .zxu en objet « plongée ». Lève une erreur si le fichier n'est pas valide. */
export function parseZxu(text) {
  const tag = (name) => (text.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)) || [])[1] ?? '';
  const id = tag('DUID').trim();
  const date = toIso(tag('DIVE_DT').trim());
  if (!id || !date) throw new Error('Fichier ZXU invalide (identifiant ou date manquant)');

  const loc = keyValues(tag('LOCATION'));
  const st = keyValues(tag('DIVESTATS'));
  const tanks = [...text.matchAll(/<TANK>([\s\S]*?)<\/TANK>/g)].map((m) => keyValues(m[1]));

  // Profil : |temps(min)|profondeur(m)||pO2||||température|||
  const t = [];
  const d = [];
  const temp = [];
  const block = (text.match(/ZDP\{([\s\S]*?)ZDP\}/) || [])[1] || '';
  for (const line of block.split(/\r?\n/)) {
    const p = line.split('|');
    if (p.length < 9) continue;
    const ti = num(p[1]);
    const de = num(p[2]);
    if (ti == null || de == null) continue;
    t.push(round(ti, 2));
    d.push(round(de, 2));
    temp.push(round(num(p[8])));
  }

  let gps = null;
  if (loc.GPS) {
    const [lat, lon] = loc.GPS.split(',').map(num);
    if (lat != null && lon != null && !(lat === 0 && lon === 0) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) gps = [lat, lon];
  }

  const gases = [...new Set(tanks.map((tk) => num(tk.FO2)).filter((x) => x != null && x >= 21 && x <= 100))];
  const mainGas = num(tanks[0]?.FO2) >= 21 ? num(tanks[0].FO2) : 21;
  const prof = d.length > 1 ? analyseProfile(t, d) : { fastAscents: 0, maxAscent: null, stopMin: 0, avgDepth: null };
  const temps = temp.filter((x) => x != null && x > 0);
  const statsTemp = num(st.MINTEMP);
  const ztd = (text.match(/^ZDT\|[^|]*\|[^|]*\|([^|]*)\|/m) || [])[1];

  const duration =
    num(tanks[0]?.DIVETIME) || hmsToMin(st.EDT) || (t.length ? t[t.length - 1] : null) || 0;
  const maxDepth = num(st.MAXDEPTH) || (d.length ? Math.max(...d) : null) || num(ztd) || 0;

  return {
    id,
    date,
    model: tag('PDC_MODEL').trim() || null,
    manual: st.MANUALDIVE === '1',
    dayNo: num(st.DIVENO),
    surfaceInterval: round(hmsToMin(st.SI), 0),
    duration: round(duration),
    maxDepth: round(maxDepth),
    avgDepth: round(num(tanks[0]?.AVGDEPTH)) || prof.avgDepth,
    minTemp: statsTemp && statsTemp > 0 ? round(statsTemp) : temps.length ? Math.min(...temps) : null,
    maxTemp: temps.length ? Math.max(...temps) : null,
    gas: mainGas,
    gases: gases.length ? gases : [21],
    deco: st.DECO === 'Y',
    violation: st.VIOL === 'Y',
    gps,
    locName: decodeText(loc.LOCNAME || '').trim() || null,
    city: decodeText(loc.CITY || '').trim() || null,
    region: decodeText(loc['STATE/PROVINCE'] || '').trim() || null,
    country: decodeText(loc.COUNTRY || '').trim() || null,
    memo: decodeText(tag('DIVEMEMO')).trim() || null,
    fastAscents: prof.fastAscents,
    maxAscent: prof.maxAscent,
    stopMin: prof.stopMin,
    profile: { t, d, temp },
  };
}
