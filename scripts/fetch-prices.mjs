// Télécharge le flux officiel, ne garde que SP95-E10 / SP98 / Gazole, génère public/data/*.json
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { XMLParser } from 'fast-xml-parser';
const FEED = process.env.FEED_URL || 'https://donnees.roulez-eco.fr/opendata/instantane';
const SITE = (process.env.PAGES_URL || '').replace(/\/$/, '');
const OUT = 'public/data', FUELS = { E10: '95', SP98: '98', Gazole: 'gazole' }, KEEP_DAYS = 90;
const cfg = JSON.parse(fs.readFileSync('config/stations.json', 'utf8'));
const rad = d => d * Math.PI / 180;
const dist = (a, b, c, d) => { const x = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const prev = async f => { if (!SITE) return null; try { const r = await fetch(`${SITE}/data/${f}`); return r.ok ? await r.json() : null; } catch { return null; } };

async function getXml() {
  if (process.env.FEED_FILE) return fs.readFileSync(process.env.FEED_FILE, 'latin1');
  const r = await fetch(FEED, { headers: { 'user-agent': 'FuelTrack/1.0' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  fs.writeFileSync('/tmp/feed.zip', Buffer.from(await r.arrayBuffer()));
  return execFileSync('unzip', ['-p', '/tmp/feed.zip'], { maxBuffer: 1 << 29 }).toString('latin1'); // flux en ISO-8859-1
}
async function main() {
  const xml = await getXml();
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '', isArray: n => n === 'pdv' || n === 'prix' }).parse(xml);
  const pdvs = doc?.pdv_liste?.pdv;
  if (!pdvs?.length) throw new Error('flux vide ou invalide');
  const near = [];
  for (const p of pdvs) {
    const lat = +p.latitude / 1e5, lon = +p.longitude / 1e5;
    const cp = String(p.cp).padStart(5, '0');
    if (!(cfg.departments || []).some(d => cp.startsWith(d)) && !cfg.anchors.some(a => dist(a.lat, a.lon, lat, lon) <= cfg.radiusKm)) continue;
    const prices = {};
    for (const x of p.prix || []) { const k = FUELS[x.nom]; const v = parseFloat(x.valeur); if (k && v > 0) prices[k] = { v, maj: x.maj }; }
    if (!Object.keys(prices).length) continue;
    near.push({ id: String(p.id), address: p.adresse || '', city: p.ville || '', cp, lat, lon, prices });
  }
  const byId = Object.fromEntries(near.map(s => [s.id, s]));
  const stations = [], used = new Set();
  for (const c of cfg.stations) {
    let s = c.id ? byId[String(c.id)] : null;
    if (!c.id) {
      const cand = near.filter(x => (!c.cp || x.cp === c.cp) && (!c.addr || x.address.toLowerCase().includes(c.addr.toLowerCase())));
      console.log(`Candidats pour ${c.name}:`, cand.map(x => `${x.id} ${x.address} ${x.city}`));
      if (c.addr && cand.length === 1) s = cand[0];
    } else if (!s) console.warn(`Station ${c.key} (id ${c.id}) absente du flux ou sans prix.`);
    if (s) used.add(s.id);
    stations.push({ key: c.key, name: c.name, configured: true, unresolved: !s, id: s?.id ?? c.id ?? null,
      address: s?.address ?? '', city: s?.city || c.city, cp: s?.cp ?? c.cp, lat: s?.lat, lon: s?.lon, prices: s?.prices ?? null });
  }
  for (const s of near) if (!used.has(s.id)) stations.push({ key: s.id, ...s });
  // historique : un point à chaque changement de prix réel (date maj du flux)
  const H = (await prev('history.json')) || (fs.existsSync(`${OUT}/history.json`) ? JSON.parse(fs.readFileSync(`${OUT}/history.json`)) : {});
  const cut = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  for (const s of stations) for (const [f, p] of Object.entries(s.prices || {})) {
    const arr = ((H[s.key] ||= {})[f] ||= []); const last = arr[arr.length - 1];
    if (!last || last[0] !== p.maj) arr.push([p.maj, p.v]);
  }
  for (const k in H) for (const f in H[k]) H[k][f] = H[k][f].filter(x => x[0].slice(0, 10) >= cut);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/prices.json`, JSON.stringify({ generatedAt: new Date().toISOString(), source: FEED, stations }));
  fs.writeFileSync(`${OUT}/history.json`, JSON.stringify(H));
  console.log(`OK : ${stations.length} stations, ${stations.filter(s => s.configured && !s.unresolved).length}/${cfg.stations.length} favorites identifiées`);
}
main().catch(async e => { // échec : on conserve le dernier JSON valide publié
  console.error('ÉCHEC :', e.message);
  const p = await prev('prices.json'), h = await prev('history.json');
  if (p) { fs.writeFileSync(`${OUT}/prices.json`, JSON.stringify(p)); if (h) fs.writeFileSync(`${OUT}/history.json`, JSON.stringify(h)); console.error('Dernier JSON valide conservé.'); }
});
