// Point d'entrée : navigation, actions et infobulles.
import { data } from './store.js';
import { bindProfile } from './charts.js';
import * as dashboard from './pages/dashboard.js';
import * as mapPage from './pages/map.js';
import * as dives from './pages/dives.js';
import * as dataPage from './pages/data.js';

const main = document.getElementById('app');
const tip = document.getElementById('tip');

const ROUTES = {
  stats: { tab: 'stats', render: dashboard.render },
  carte: { tab: 'carte', render: mapPage.render, mount: mapPage.mount },
  carnet: { tab: 'carnet', render: dives.renderCarnet },
  plongee: { tab: 'carnet', render: (id) => dives.renderDive(id), mount: mountProfile },
  donnees: { tab: 'donnees', render: dataPage.render },
};
const ACTIONS = { ...dashboard.actions, ...dives.actions, ...dataPage.actions };

function route() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  return ROUTES[name] ? { name, param: decodeURIComponent(rest.join('/')) } : { name: 'stats', param: '' };
}

function render() {
  hideTip();
  const r = route();
  const page = ROUTES[r.name];
  main.innerHTML = page.render(r.param);
  document.querySelectorAll('.tabbar a').forEach((a) => {
    if (a.dataset.tab === page.tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  page.mount?.(main, r.param);
}

// Mise à jour légère pendant la saisie (garde le focus dans le champ)
function refresh() {
  const r = route();
  const tmp = document.createElement('div');
  tmp.innerHTML = ROUTES[r.name].render(r.param);
  tmp.querySelectorAll('[data-out]').forEach((node) => {
    const target = main.querySelector(`[data-out="${node.dataset.out}"]`);
    if (target) target.innerHTML = node.innerHTML;
  });
}

function mountProfile(root, id) {
  const svg = root.querySelector('svg[data-profile]');
  const dive = data.dives[id];
  if (svg && dive) bindProfile(svg, dive, showTip, hideTip);
}

// ---------- Infobulle ----------
function showTip(html, x, y) {
  tip.innerHTML = html;
  tip.hidden = false;
  const w = tip.offsetWidth;
  const left = Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2));
  tip.style.left = `${left}px`;
  tip.style.top = `${Math.max(8, y - tip.offsetHeight - 10)}px`;
}
function hideTip() {
  tip.hidden = true;
}
const tipFor = (el) => {
  const r = el.getBoundingClientRect();
  showTip(el.dataset.tip.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])), r.left + r.width / 2, r.top);
};
main.addEventListener('pointerover', (e) => {
  const el = e.target.closest('[data-tip]');
  if (el) tipFor(el);
});
main.addEventListener('pointerout', (e) => {
  if (e.target.closest('[data-tip]') && !e.relatedTarget?.closest?.('[data-tip]')) hideTip();
});
main.addEventListener('focusin', (e) => {
  const el = e.target.closest('[data-tip]');
  if (el) tipFor(el);
});
main.addEventListener('focusout', hideTip);
window.addEventListener('scroll', hideTip, { passive: true });

// ---------- Actions ----------
const ctx = { render, refresh };
let busy = false;
async function run(fn, el) {
  if (busy) return;
  busy = true;
  try {
    if ((await fn(el, ctx)) !== false) render();
  } catch (err) {
    console.error(err);
    alert('Oups, une erreur : ' + err.message);
  } finally {
    busy = false;
  }
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !main.contains(el)) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  run(fn, el);
});
main.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  const fn = el && ACTIONS[el.dataset.input];
  if (fn) {
    fn(el, ctx);
    refresh();
  }
});
main.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  const fn = el && ACTIONS[el.dataset.change];
  if (fn) run(fn, el);
});
main.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  const fn = form && ACTIONS[form.dataset.form];
  if (!fn) return;
  e.preventDefault();
  run(fn, form);
});

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
