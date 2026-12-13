// Prüft die Inhalte der Wien-App, bevor veröffentlicht wird.
import { CATS, PLACES, TOURS, SLANG } from '../../js/data.js';

const errors = [];
const ids = new Set();
for (const p of PLACES) {
  if (ids.has(p.id)) errors.push(`Doppelte ID: ${p.id}`);
  ids.add(p.id);
  if (!CATS[p.cat]) errors.push(`${p.id}: unbekannte Kategorie ${p.cat}`);
  if (!(p.lat > 48.1 && p.lat < 48.33 && p.lng > 16.18 && p.lng < 16.58)) errors.push(`${p.id}: Koordinaten liegen nicht in Wien`);
  for (const k of ['name', 'hook', 'story', 'tip', 'address', 'district']) if (!p[k]) errors.push(`${p.id}: Feld ${k} fehlt`);
  if (!Array.isArray(p.facts) || p.facts.length < 1) errors.push(`${p.id}: keine Fakten`);
  if (!p.art?.motif) errors.push(`${p.id}: kein Grafik-Motiv`);
}
for (const t of TOURS) {
  if (t.stops.length < 2) errors.push(`Tour ${t.id}: zu wenige Stationen`);
  for (const s of t.stops) if (!ids.has(s)) errors.push(`Tour ${t.id}: Station ${s} existiert nicht`);
}
if (SLANG.length < 4) errors.push('Zu wenige Wienerisch-Vokabeln');

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK: ${PLACES.length} Orte, ${TOURS.length} Touren, ${SLANG.length} Vokabeln`);
