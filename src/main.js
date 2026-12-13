import './style.css';
const B = import.meta.env.BASE_URL, LS = 'fueltrack.v1';
const FUELS = [['95', '95', 'SP95-E10'], ['98', '98', 'SP98'], ['gazole', 'Gazole', 'Gazole']];
let S = { favs: null, fuel: '95', tank: 50, ...JSON.parse(localStorage.getItem(LS) || '{}') };
const save = () => localStorage.setItem(LS, JSON.stringify(S));
let D = null, H = {}, view = 'home', range = 30, q = '', pos = null, hs = null, err = '', busy = false, inst = null;
const $ = s => document.querySelector(s), esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const eur = v => v.toFixed(3).replace('.', ',');
const dt = s => s ? new Date(s.replace(' ', 'T')).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const hm = s => s ? new Date(s.replace(' ', 'T')).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
const km = (a, b, c, d) => { const r = x => x * Math.PI / 180, x = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const st = k => D?.stations.find(s => s.key === k);
const favs = () => S.favs ?? (D ? D.stations.filter(s => s.configured).map(s => s.key) : []);
const name = s => s.name || `Station ${s.city || ''}`.trim();
const price = s => s.prices?.[S.fuel];
const stale = () => D?.generatedAt && Date.now() - new Date(D.generatedAt) > 6 * 36e5;

async function load(manual) {
  busy = true; err = ''; render();
  try {
    const o = { cache: 'no-store' };
    const [p, h] = await Promise.all([fetch(B + 'data/prices.json', o), fetch(B + 'data/history.json', o)]);
    if (!p.ok) throw 0; D = await p.json(); H = h.ok ? await h.json() : {};
  } catch { err = D ? 'Actualisation impossible : données précédentes conservées.' : 'Données indisponibles (hors connexion ?).'; }
  busy = false; render();
}
const bar = () => `<header class="top"><img src="${B}icons/icon-192.png" alt="FuelTrack"><div><h1>Bonjour !</h1><p>Comparez. Roulez malin.</p></div>
<div class="upd"><small>Dernière récupération</small><b>${D?.generatedAt ? dt(D.generatedAt) : '—'}</b></div>
<button class="rf ${busy ? 'spin' : ''}" data-a="refresh" aria-label="Actualiser">⟳</button></header>
${!navigator.onLine ? '<div class="note warn">Hors connexion : les prix affichés peuvent être anciens.</div>' : ''}
${err ? `<div class="note warn">${esc(err)}</div>` : ''}
${stale() ? '<div class="note warn">Données anciennes (plus de 6 h) : le flux n\'a pas été mis à jour récemment.</div>' : ''}
${D?.placeholder ? '<div class="note">Aucun prix généré pour l\'instant : lancez le workflow GitHub Actions (voir README).</div>' : ''}`;
const tabs = () => `<div class="tabs">${FUELS.map(([k, l]) => `<button data-a="fuel" data-v="${k}" class="${S.fuel === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const star = k => `<button class="star ${favs().includes(k) ? 'on' : ''}" data-a="fav" data-v="${esc(k)}" aria-label="Favori">${favs().includes(k) ? '★' : '☆'}</button>`;
function row(s, best, extra = '') {
  const p = price(s);
  return `<div class="row ${best ? 'best' : ''}"><div class="info"><b>${esc(name(s))}</b><span>${esc(s.city)}${s.address ? ' · ' + esc(s.address) : ''}${extra}</span></div>
<div class="pr">${p ? `<b>${eur(p.v)} €<small>/L</small></b><span>MAJ : ${dt(p.maj)}</span>` : `<b class="na">${s.unresolved ? 'À identifier' : 'Non disponible'}</b>${s.unresolved ? '<span>voir README</span>' : ''}`}</div>${star(s.key)}</div>`;
}
function home() {
  const L = favs().map(st).filter(Boolean), av = L.filter(price).sort((a, b) => price(a).v - price(b).v);
  const rest = L.filter(s => !price(s)), mn = av[0], mx = av.at(-1);
  const gap = mn && mx ? price(mx).v - price(mn).v : 0;
  return `${bar()}${tabs()}
<section class="card"><h2>${FUELS.find(f => f[0] === S.fuel)[2]} · mes stations</h2>
${[...av, ...rest].map(s => row(s, s === mn && av.length > 1)).join('') || '<p class="empty">Aucune station favorite. Ajoutez-en dans l\'onglet Stations.</p>'}</section>
${av.length > 1 ? `<section class="card cmp"><h2>Comparaison</h2><div class="g4"><div><small>Moins cher</small><b class="gr">${eur(price(mn).v)} €</b><span>${esc(name(mn))}</span></div>
<div><small>Plus cher</small><b>${eur(price(mx).v)} €</b><span>${esc(name(mx))}</span></div>
<div><small>Écart</small><b>${eur(gap)} €/L</b></div><div><small>Économie / plein de ${S.tank} L</small><b class="gr">${(gap * S.tank).toFixed(2).replace('.', ',')} €</b></div></div></section>` : ''}`;
}
function stations() {
  let L = (D?.stations || []).slice(); const t = q.toLowerCase();
  if (t) L = L.filter(s => [name(s), s.city, s.address, s.cp, s.id].join(' ').toLowerCase().includes(t));
  if (pos) { L.forEach(s => s._d = s.lat ? km(pos[0], pos[1], s.lat, s.lon) : 1e9); L.sort((a, b) => a._d - b._d); }
  else L.sort((a, b) => (b.configured ? 1 : 0) - (a.configured ? 1 : 0) || (price(a)?.v ?? 9) - (price(b)?.v ?? 9));
  return `${bar()}${tabs()}<div class="srch"><input id="q" placeholder="Rechercher (ville, adresse, code postal)" value="${esc(q)}"><button data-a="near">${pos ? 'Proximité ✓' : 'À proximité'}</button></div>
<section class="card">${L.slice(0, 40).map(s => row(s, false, ` · ID ${esc(s.id ?? '?')}${s._d && pos ? ` · ${s._d.toFixed(1)} km` : ''}`)).join('') || '<p class="empty">Aucun résultat.</p>'}</section>`;
}
function history() {
  const fl = favs().map(st).filter(Boolean); if (!hs || !st(hs)) hs = fl[0]?.key;
  const s = st(hs), cut = Date.now() - range * 864e5, pts = (H[hs]?.[S.fuel] || []).filter(x => new Date(x[0].replace(' ', 'T')) >= cut);
  let ch = '<p class="empty">Historique insuffisant : il se construit au fil des collectes, aucune valeur n\'est inventée.</p>';
  if (pts.length > 1) {
    const t = pts.map(x => +new Date(x[0].replace(' ', 'T'))), v = pts.map(x => x[1]), t0 = Math.min(...t), t1 = Math.max(...t), lo = Math.min(...v) - .005, hi = Math.max(...v) + .005;
    const xy = pts.map((x, i) => `${(10 + 280 * (t[i] - t0) / ((t1 - t0) || 1)).toFixed(1)},${(110 - 100 * (v[i] - lo) / (hi - lo)).toFixed(1)}`).join(' ');
    ch = `<svg viewBox="0 0 300 120" class="chart"><polyline points="${xy}" fill="none" stroke="#22c55e" stroke-width="2.5"/><text x="2" y="12">${eur(hi)}</text><text x="2" y="118">${eur(lo)}</text></svg>`;
  }
  const cur = s && price(s), last = pts.at(-1), d = pts.length > 1 ? last[1] - pts[0][1] : null;
  return `${bar()}${tabs()}<select id="hs">${fl.map(f => `<option value="${esc(f.key)}" ${f.key === hs ? 'selected' : ''}>${esc(name(f))}</option>`).join('')}</select>
<div class="tabs sm">${[7, 30, 90].map(r => `<button data-a="range" data-v="${r}" class="${range === r ? 'on' : ''}">${r} j</button>`).join('')}</div>
<section class="card pad">${ch}<div class="g4"><div><small>Prix actuel</small><b>${cur ? eur(cur.v) + ' €' : 'Indisponible'}</b></div><div><small>Dernier relevé</small><b>${last ? dt(last[0]) : '—'}</b></div>
<div><small>Évolution (${range} j)</small><b class="${d > 0 ? 'rd' : 'gr'}">${d == null ? '—' : (d > 0 ? '+' : '') + d.toFixed(3).replace('.', ',') + ' €'}</b></div></div></section>`;
}
function settings() {
  return `${bar()}<section class="card pad"><h2>Paramètres</h2>
<label>Volume du réservoir (L)<input id="tank" type="number" min="1" max="200" value="${S.tank}"></label>
<label>Carburant par défaut<select id="df">${FUELS.map(([k, l]) => `<option value="${k}" ${S.fuel === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<p>Favoris : ${favs().length} station(s)</p><button class="btn" data-a="reset">Rétablir les 3 stations préconfigurées</button>
${inst ? '<button class="btn" data-a="install">Installer l\'application</button>' : ''}
<h2>Synchronisation</h2><p>Dernière récupération du flux : <b>${D?.generatedAt ? dt(D.generatedAt) : '—'}</b></p>
<p class="muted">Le bouton ⟳ relit le dernier fichier publié ; le flux officiel est collecté environ toutes les 15 min (non garanti). La date « MAJ » de chaque prix est celle du relevé en station, distincte de la récupération.</p>
<p class="muted">Source : prix-carburants.gouv.fr. Préférences stockées localement, sans compte.</p></section>`;
}
const NAV = [['home', 'Tableau de bord', '⌂'], ['stations', 'Stations', '⛽'], ['history', 'Historique', '📈'], ['settings', 'Paramètres', '⚙']];
function render() {
  const f = document.activeElement?.id, sel = document.activeElement?.selectionStart;
  $('#app').innerHTML = `<nav><div class="brand"><img src="${B}icons/icon-192.png" alt=""><b>Fuel<i>Track</i></b><small>Comparez. Roulez malin.</small></div>
${NAV.map(([k, l, i]) => `<button data-a="nav" data-v="${k}" class="${view === k ? 'on' : ''}"><span>${i}</span>${l}</button>`).join('')}</nav>
<main>${{ home, stations, history, settings }[view]()}</main>`;
  if (f === 'q') { const e = $('#q'); e.focus(); e.setSelectionRange(sel, sel); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const v = b.dataset.v;
  ({ nav: () => { view = v; render(); scrollTo(0, 0); }, fuel: () => { S.fuel = v; save(); render(); }, range: () => { range = +v; render(); }, refresh: () => load(true),
    fav: () => { const f = favs(); S.favs = f.includes(v) ? f.filter(x => x !== v) : [...f, v]; save(); render(); },
    reset: () => { S.favs = null; save(); render(); }, install: () => { inst.prompt(); inst = null; },
    near: () => { if (pos) { pos = null; return render(); } navigator.geolocation?.getCurrentPosition(p => { pos = [p.coords.latitude, p.coords.longitude]; render(); }, () => { err = 'Localisation refusée.'; render(); }); } })[b.dataset.a]();
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { q = e.target.value; render(); }
  if (e.target.id === 'tank') { S.tank = Math.max(1, +e.target.value || 50); save(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'hs') { hs = e.target.value; render(); }
  if (e.target.id === 'df') { S.fuel = e.target.value; save(); render(); }
});
addEventListener('online', render); addEventListener('offline', render);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register(B + 'service-worker.js'));
try { render(); } catch (e) { document.getElementById('app').innerHTML = '<pre style="padding:16px;color:#b91c1c">Erreur : ' + esc(e.message) + '</pre>'; }
load();
