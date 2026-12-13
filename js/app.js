import { CATS, PLACES, TOURS, SLANG, SHAPES } from './data.js';
import { artSVG } from './art.js';

/* ---------- Hilfsfunktionen ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const byId = Object.fromEntries(PLACES.map((p) => [p.id, p]));
const tourById = Object.fromEntries(TOURS.map((t) => [t.id, t]));
const num = (p) => String(PLACES.indexOf(p) + 1).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VIENNA = { lat: 48.2085, lng: 16.3725 };

function dist(a, b) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const toR = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * toR) * Math.cos(b.lat * toR);
  const x = Math.cos(a.lat * toR) * Math.sin(b.lat * toR) - Math.sin(a.lat * toR) * Math.cos(b.lat * toR) * Math.cos((b.lng - a.lng) * toR);
  return (Math.atan2(y, x) / toR + 360) % 360;
}
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`);
const walkMin = (m) => Math.max(1, Math.round(m / 75));
function tourLength(t) {
  let m = 0;
  for (let i = 1; i < t.stops.length; i++) m += dist(byId[t.stops[i - 1]], byId[t.stops[i]]);
  return m;
}

/* ---------- Speicher ---------- */
const store = {
  read(k, d) { try { return JSON.parse(localStorage.getItem('wien.' + k)) ?? d; } catch { return d; } },
  write(k, v) { localStorage.setItem('wien.' + k, JSON.stringify(v)); },
};
let visited = new Set(store.read('visited', []));
let doneTours = new Set(store.read('tours', []));
function stamp(id) {
  if (visited.has(id)) return false;
  visited.add(id);
  store.write('visited', [...visited]);
  return true;
}

/* ---------- Zustand ---------- */
const state = { pos: null, watch: null, heading: null, map: null, cleanup: [] };

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Kein GPS verfügbar'));
    navigator.geolocation.getCurrentPosition(
      (p) => { state.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; resolve(state.pos); },
      (e) => reject(e),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  });
}

/* ---------- Vorlesen ---------- */
function speak(text, btn) {
  if (!('speechSynthesis' in window)) return toast('Vorlesen wird hier nicht unterstützt');
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); btn?.classList.remove('on'); return; }
  const u = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices();
  u.voice = voices.find((v) => v.lang === 'de-AT') || voices.find((v) => v.lang?.startsWith('de')) || null;
  u.lang = u.voice?.lang || 'de-AT';
  u.rate = 1;
  u.onend = () => btn?.classList.remove('on');
  btn?.classList.add('on');
  speechSynthesis.speak(u);
}

/* ---------- Tageszeit ---------- */
function viennaHour() {
  return Number(new Intl.DateTimeFormat('de-AT', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Vienna' }).format(new Date()));
}
function daypart() {
  const h = viennaHour();
  if (h >= 5 && h < 11) return ['morgen', 'Guten Morgen', 'Frühaufsteher'];
  if (h >= 11 && h < 17) return ['tag', 'Servus', 'Stadtstreuner'];
  if (h >= 17 && h < 22) return ['abend', 'Guten Abend', 'Flaneur'];
  return ['nacht', 'Gute Nacht', 'Nachtschwärmer'];
}
document.body.dataset.daypart = daypart()[0];

/* ---------- Bausteine ---------- */
function card(p, extra = '') {
  const c = CATS[p.cat];
  const d = state.pos ? `<span class="chip ghost">${fmtDist(dist(state.pos, p))}</span>` : '';
  return `<a class="card ${visited.has(p.id) ? 'is-visited' : ''}" href="#/ort/${p.id}" style="--c:${c.color}">
    <div class="card-art">${artSVG(p, { key: 'c' + extra })}</div>
    <div class="card-num">№ ${num(p)}</div>
    ${visited.has(p.id) ? '<div class="card-stamp">✓</div>' : ''}
    <div class="card-body">
      <span class="chip" style="--c:${c.color}">${c.short}</span>${d}
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.hook)}</p>
    </div>
  </a>`;
}

// Projektion lat/lng -> SVG-Koordinaten
function projector(bounds, w, h, pad = 30) {
  const k = Math.cos((48.2 * Math.PI) / 180);
  const sx = (bounds.e - bounds.w) * k, sy = bounds.n - bounds.s;
  const scale = Math.min((w - pad * 2) / sx, (h - pad * 2) / sy);
  const ox = (w - sx * scale) / 2, oy = (h - sy * scale) / 2;
  return (lat, lng) => [ox + (lng - bounds.w) * k * scale, oy + (bounds.n - lat) * scale];
}
const pathOf = (pts, P) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${P(a, b).map((v) => v.toFixed(1)).join(' ')}`).join('');

const VIEWS = {
  stadt: { n: 48.262, s: 48.145, w: 16.252, e: 16.515 },
  zentrum: { n: 48.2235, s: 48.1955, w: 16.3500, e: 16.3830 },
};

function starmap(mode) {
  const w = 1000, h = mode === 'stadt' ? 640 : 700;
  const P = projector(VIEWS[mode], w, h, mode === 'stadt' ? 40 : 60);
  let s = `<svg viewBox="0 0 ${w} ${h}" class="starmap-svg" role="img" aria-label="Sternkarte der Orte in Wien">
  <defs>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>`;
  // Hintergrund-Sterne
  const r = (() => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
  for (let i = 0; i < 140; i++) s += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(r() * 1.3).toFixed(2)}" fill="#fff" opacity="${(0.1 + r() * 0.4).toFixed(2)}" class="${i % 7 ? '' : 'twinkle'}" style="animation-delay:${(r() * 4).toFixed(1)}s"/>`;
  s += `<path d="${pathOf(SHAPES.donau, P)}" class="sm-river"/><path d="${pathOf(SHAPES.kanal, P)}" class="sm-river thin"/>`;
  if (mode === 'stadt') s += `<path d="${pathOf(SHAPES.guertel, P)}" class="sm-guertel"/>`;
  s += `<path d="${pathOf(SHAPES.ring, P)}" class="sm-ring"/>`;
  const [rx, ry] = P(48.2118, 16.3582);
  s += `<text x="${rx - 10}" y="${ry - 14}" class="sm-label" text-anchor="end">Ringstraße</text>`;
  const [dx, dy] = P(48.236, 16.402);
  if (mode === 'stadt') s += `<text x="${dx + 14}" y="${dy}" class="sm-label">Donau</text>`;
  // Sternbilder = Touren
  TOURS.forEach((t) => {
    const pts = t.stops.map((id) => [byId[id].lat, byId[id].lng]);
    s += `<path d="${pathOf(pts, P)}" class="sm-line" style="--c:${t.color}"/>`;
  });
  // Orte
  PLACES.forEach((p) => {
    const [x, y] = P(p.lat, p.lng);
    if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return;
    const c = CATS[p.cat].color;
    const big = visited.has(p.id);
    s += `<a href="#/ort/${p.id}" class="sm-star" style="--c:${c}" aria-label="${esc(p.name)}">
      <circle cx="${x}" cy="${y}" r="22" fill="url(#halo)" opacity=".18"/>
      <circle cx="${x}" cy="${y}" r="${big ? 7 : 5}" fill="${c}" filter="url(#glow)"/>
      <circle cx="${x}" cy="${y}" r="${big ? 13 : 10}" fill="none" stroke="${c}" stroke-opacity=".5" class="sm-orbit"/>
      <text x="${x + 14}" y="${y + 4}" class="sm-name">${esc(p.name.split(' & ')[0].split(' unter')[0])}</text>
    </a>`;
  });
  return s + '</svg>';
}

function routeSVG(t, w = 300, h = 160) {
  const pts = t.stops.map((id) => byId[id]);
  const b = { n: -90, s: 90, w: 180, e: -180 };
  pts.forEach((p) => { b.n = Math.max(b.n, p.lat); b.s = Math.min(b.s, p.lat); b.w = Math.min(b.w, p.lng); b.e = Math.max(b.e, p.lng); });
  const P = projector(b, w, h, 22);
  const d = pathOf(pts.map((p) => [p.lat, p.lng]), P);
  return `<svg viewBox="0 0 ${w} ${h}" class="route-svg" style="--c:${t.color}">
    <path d="${d}" class="rs-glow"/><path d="${d}" class="rs-line"/>
    ${pts.map((p, i) => { const [x, y] = P(p.lat, p.lng); return `<circle cx="${x}" cy="${y}" r="${visited.has(p.id) ? 7 : 5}" class="rs-dot ${visited.has(p.id) ? 'on' : ''}"/><text x="${x}" y="${y - 11}" text-anchor="middle" class="rs-n">${i + 1}</text>`; }).join('')}
  </svg>`;
}

/* ---------- Ansicht: Entdecken ---------- */
function dailyPick() {
  const d = new Date();
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  return PLACES[(n * 7) % PLACES.length];
}

function renderHome() {
  const [, greet, who] = daypart();
  const pick = dailyPick();
  const order = Object.keys(CATS);
  const sorted = state.pos ? [...PLACES].sort((a, b) => dist(state.pos, a) - dist(state.pos, b)) : null;
  $('#view').innerHTML = `
  <header class="top">
    <div class="brand"><span class="logo">W</span><span>Wien<em>anders</em></span></div>
    <div class="clock" id="clock"></div>
  </header>

  <section class="stories" aria-label="Geschichten nach Thema">
    ${order.map((k) => `<a href="#/story/${k}" class="story-bubble" style="--c:${CATS[k].color}">
      <span class="ring"><span class="inner">${artSVG(PLACES.find((p) => p.cat === k), { key: 'b' })}</span></span>
      <small>${CATS[k].short}</small></a>`).join('')}
  </section>

  <section class="hero">
    <div><p class="eyebrow">${greet}, ${who}.</p>
    <h1>Wien,<br><em>aber anders.</em></h1></div>
    <p class="lede">${PLACES.length} Orte, die in keinem Standard-Reiseführer stehen. Grüfte und Bunker, Sagen und Kuriositäten – jede Tour ist ein Sternbild am Wiener Himmel.</p>
  </section>

  <section class="starmap">
    <div class="seg" role="tablist">
      <button class="on" data-sm="zentrum">Innenstadt</button><button data-sm="stadt">Ganz Wien</button>
    </div>
    <div class="starmap-wrap" id="sm">${starmap('zentrum')}</div>
    <div class="legend">${TOURS.map((t) => `<a href="#/tour/${t.id}" style="--c:${t.color}"><i></i>${t.name}</a>`).join('')}</div>
  </section>

  <section class="daily">
    <div class="section-head"><h2>Kuriosität <em>des Tages</em></h2><span class="chip ghost">${new Date().toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })}</span></div>
    <a class="daily-card" href="#/ort/${pick.id}" style="--c:${CATS[pick.cat].color}">
      <div class="daily-art">${artSVG(pick, { key: 'd' })}</div>
      <div class="daily-text"><span class="chip" style="--c:${CATS[pick.cat].color}">${CATS[pick.cat].name}</span><h3>${esc(pick.name)}</h3><p>${esc(pick.hook)}</p><span class="link">Geschichte lesen →</span></div>
    </a>
  </section>

  <section class="near">
    ${sorted ? `<div class="section-head"><h2>In deiner <em>Nähe</em></h2></div><div class="rail">${sorted.slice(0, 8).map((p) => card(p, 'n')).join('')}</div>`
      : `<button class="btn glow wide" id="nearBtn"><span class="pulse-dot"></span> Was ist in meiner Nähe?</button>`}
  </section>

  ${order.map((k) => {
    const list = PLACES.filter((p) => p.cat === k);
    return `<section class="cat" style="--c:${CATS[k].color}">
      <div class="section-head"><h2><span class="glyph">${CATS[k].glyph}</span> ${CATS[k].name}</h2><span class="count">${list.length}</span></div>
      <div class="rail">${list.map((p) => card(p)).join('')}</div>
    </section>`;
  }).join('')}

  <section class="slang">
    <div class="section-head"><h2>Sprichst du <em>Wienerisch?</em></h2><span class="count">antippen</span></div>
    <div class="slang-grid">${SLANG.map(([w, m], i) => `<button class="flip" style="--i:${i}"><span class="front">${w}</span><span class="back">${m}</span></button>`).join('')}</div>
  </section>

  <footer class="foot">
    <p>Wien Anders · Kartendaten © OpenStreetMap-Mitwirkende, Kacheln © CARTO</p>
    <p>Öffnungszeiten ändern sich – bitte vor dem Besuch prüfen.</p>
  </footer>`;

  const tick = () => { const el = $('#clock'); if (el) el.textContent = new Intl.DateTimeFormat('de-AT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' }).format(new Date()) + ' Wien'; };
  tick();
  const iv = setInterval(tick, 20000);
  state.cleanup.push(() => clearInterval(iv));

  $$('.seg button').forEach((b) => b.addEventListener('click', () => {
    $$('.seg button').forEach((x) => x.classList.toggle('on', x === b));
    $('#sm').innerHTML = starmap(b.dataset.sm);
  }));
  $$('.flip').forEach((b) => b.addEventListener('click', () => b.classList.toggle('flipped')));
  $('#nearBtn')?.addEventListener('click', async (e) => {
    e.currentTarget.textContent = 'Suche Standort …';
    try { await locate(); renderHome(); $('.near').scrollIntoView({ behavior: 'smooth' }); }
    catch { toast('Standort nicht verfügbar'); e.currentTarget.textContent = 'Was ist in meiner Nähe?'; }
  });
}

/* ---------- Ansicht: Karte ---------- */
function tiles(map) {
  return L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd', maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · © <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(map);
}
function pinIcon(p, n) {
  const c = CATS[p.cat].color;
  return L.divIcon({
    className: 'pin-wrap',
    html: `<div class="pin ${visited.has(p.id) ? 'on' : ''}" style="--c:${c}"><span>${n ?? CATS[p.cat].glyph}</span></div>`,
    iconSize: [40, 40], iconAnchor: [20, 20],
  });
}
const meIcon = () => L.divIcon({ className: 'pin-wrap', html: '<div class="me"><i></i></div>', iconSize: [24, 24], iconAnchor: [12, 12] });

function renderMap() {
  let filter = 'all';
  $('#view').innerHTML = `
  <div class="map-page">
    <div id="map"></div>
    <div class="map-top">
      <div class="chips">${['all', ...Object.keys(CATS)].map((k) => `<button class="chip big ${k === 'all' ? 'on' : ''}" data-f="${k}" style="--c:${k === 'all' ? '#fff' : CATS[k].color}">${k === 'all' ? 'Alle' : CATS[k].short}</button>`).join('')}</div>
    </div>
    <button class="fab" id="locBtn" aria-label="Mein Standort"><svg viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 3h-2.1A7 7 0 0 0 13 5.1V3h-2v2.1A7 7 0 0 0 5.1 11H3v2h2.1a7 7 0 0 0 5.9 5.9V21h2v-2.1a7 7 0 0 0 5.9-5.9H21z"/></svg></button>
    <div class="peek" id="peek"></div>
  </div>`;
  const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([VIENNA.lat, VIENNA.lng], 14);
  state.map = map;
  tiles(map);
  const layer = L.layerGroup().addTo(map);
  let me;
  const draw = () => {
    layer.clearLayers();
    PLACES.filter((p) => filter === 'all' || p.cat === filter).forEach((p) => {
      L.marker([p.lat, p.lng], { icon: pinIcon(p), title: p.name }).addTo(layer).on('click', () => peek(p));
    });
  };
  const peek = (p) => {
    const c = CATS[p.cat];
    const el = $('#peek');
    el.innerHTML = `<a href="#/ort/${p.id}" class="peek-card" style="--c:${c.color}">
      <div class="peek-art">${artSVG(p, { key: 'p' })}</div>
      <div><span class="chip" style="--c:${c.color}">${c.short}</span>${state.pos ? ` <span class="chip ghost">${fmtDist(dist(state.pos, p))}</span>` : ''}<h3>${esc(p.name)}</h3><p>${esc(p.hook)}</p></div>
    </a><button class="peek-x" aria-label="Schließen">×</button>`;
    el.classList.add('show');
    $('.peek-x', el).onclick = () => el.classList.remove('show');
    map.flyTo([p.lat, p.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
  };
  draw();
  $$('.map-top .chip').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.f;
    $$('.map-top .chip').forEach((x) => x.classList.toggle('on', x === b));
    draw();
    const pts = PLACES.filter((p) => filter === 'all' || p.cat === filter).map((p) => [p.lat, p.lng]);
    map.flyToBounds(pts, { padding: [60, 60], maxZoom: 15, duration: 0.8 });
  }));
  $('#locBtn').addEventListener('click', async () => {
    try {
      const pos = await locate();
      if (me) me.setLatLng([pos.lat, pos.lng]); else me = L.marker([pos.lat, pos.lng], { icon: meIcon(), zIndexOffset: 1000 }).addTo(map);
      map.flyTo([pos.lat, pos.lng], 16);
    } catch { toast('Standort nicht verfügbar'); }
  });
  map.on('click', () => $('#peek').classList.remove('show'));
}

/* ---------- Ansicht: Touren ---------- */
function renderTours() {
  $('#view').innerHTML = `
  <header class="page-head">
    <p class="eyebrow">Geführte Touren</p>
    <h1>Folge den <em>Sternbildern.</em></h1>
    <p class="lede">Die App führt dich Station für Station – mit Kompass, Entfernung und Geschichten zum Anhören. Kommst du an, gibt's einen Stempel.</p>
  </header>
  <div class="tour-list">
    ${TOURS.map((t, i) => {
      const len = tourLength(t), seen = t.stops.filter((s) => visited.has(s)).length;
      return `<a class="tour-card" href="#/tour/${t.id}" style="--c:${t.color};--i:${i}">
        <div class="tour-map">${routeSVG(t)}</div>
        <div class="tour-info">
          <div class="tour-meta"><span>${t.stops.length} Stationen</span><span>${fmtDist(len)}</span><span>${t.mode}</span></div>
          <h2>${t.name}</h2><p>${t.sub}</p>
          <div class="bar"><i style="width:${(seen / t.stops.length) * 100}%"></i></div>
          ${doneTours.has(t.id) ? '<span class="badge-done">Abgeschlossen ★</span>' : ''}
        </div>
      </a>`;
    }).join('')}
  </div>`;
}

function renderTour(id) {
  const t = tourById[id];
  if (!t) return go('#/touren');
  const len = tourLength(t);
  const mins = t.mode === 'zu Fuß' ? walkMin(len) + t.stops.length * 12 : null;
  $('#view').innerHTML = `
  <div class="tour-page" style="--c:${t.color}">
    <a href="#/touren" class="back">← Touren</a>
    <div class="tour-hero">${routeSVG(t, 400, 240)}</div>
    <p class="eyebrow">${t.mode} · ${fmtDist(len)}${mins ? ` · ca. ${Math.round(mins / 15) * 15} Min.` : ''}</p>
    <h1>${t.name}</h1>
    <p class="lede">${t.intro}</p>
    <a class="btn glow wide" href="#/guide/${t.id}">Tour starten ▸</a>
    <ol class="timeline">
      ${t.stops.map((sid, i) => {
        const p = byId[sid];
        const leg = i ? dist(byId[t.stops[i - 1]], p) : 0;
        return `${i ? `<li class="leg">${fmtDist(leg)} · ${walkMin(leg)} Min. zu Fuß</li>` : ''}
        <li class="stop ${visited.has(sid) ? 'on' : ''}"><a href="#/ort/${sid}">
          <span class="node">${visited.has(sid) ? '✓' : i + 1}</span>
          <span class="thumb">${artSVG(p, { key: 't' })}</span>
          <span class="txt"><b>${esc(p.name)}</b><small>${esc(p.hook)}</small></span>
        </a></li>`;
      }).join('')}
    </ol>
  </div>`;
}

/* ---------- Ansicht: Guide ---------- */
function renderGuide(id) {
  const t = tourById[id];
  if (!t) return go('#/touren');
  const stops = t.stops.map((s) => byId[s]);
  let step = Math.max(0, stops.findIndex((p) => !visited.has(p.id)));
  if (stops.every((p) => visited.has(p.id))) step = 0;
  let pos = null, demo = null, arrived = false;

  document.body.classList.add('guiding');
  $('#view').innerHTML = `
  <div class="guide" style="--c:${t.color}">
    <div id="gmap"></div>
    <div class="guide-top">
      <a href="#/tour/${t.id}" class="round" aria-label="Tour beenden">×</a>
      <div class="dots">${stops.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div>
      <button class="round" id="voice" aria-label="Vorlesen">♪</button>
    </div>
    <div class="guide-panel">
      <div class="compass" id="compass">
        <div class="compass-ring"><span>N</span></div>
        <svg class="arrow" id="arrow" viewBox="0 0 100 100"><path d="M50 6 L78 86 L50 70 L22 86Z"/></svg>
      </div>
      <div class="guide-info">
        <p class="eyebrow" id="gStep"></p>
        <h2 id="gName"></h2>
        <p class="g-hook" id="gHook"></p>
        <div class="g-stats"><div><b id="gDist">–</b><small>Entfernung</small></div><div><b id="gEta">–</b><small>zu Fuß</small></div></div>
      </div>
      <p class="g-hint" id="gHint"></p>
      <div class="g-actions">
        <button class="btn ghost" id="demoBtn">Demo-Spaziergang</button>
        <button class="btn glow" id="hereBtn">Ich bin da ✓</button>
      </div>
    </div>
  </div>`;

  const map = L.map('gmap', { zoomControl: false, attributionControl: true });
  state.map = map;
  tiles(map);
  const line = stops.map((p) => [p.lat, p.lng]);
  L.polyline(line, { color: t.color, weight: 10, opacity: 0.18 }).addTo(map);
  L.polyline(line, { color: t.color, weight: 3, dashArray: '2 10', lineCap: 'round' }).addTo(map);
  const markers = stops.map((p, i) => L.marker([p.lat, p.lng], { icon: pinIcon(p, i + 1) }).addTo(map));
  const me = L.marker(line[0], { icon: meIcon(), zIndexOffset: 1000, opacity: 0 }).addTo(map);
  map.fitBounds(line, { padding: [50, 50] });

  const update = () => {
    const target = stops[step];
    $('#gStep').textContent = `Station ${step + 1} von ${stops.length}`;
    $('#gName').textContent = target.name;
    $('#gHook').textContent = target.hook;
    $$('.dots i').forEach((d, i) => { d.className = visited.has(stops[i].id) ? 'done' : i === step ? 'now' : ''; });
    markers.forEach((m, i) => m.setIcon(pinIcon(stops[i], i === step ? '★' : i + 1)));
    if (!pos) {
      $('#gDist').textContent = '–'; $('#gEta').textContent = '–';
      $('#gHint').textContent = 'Erlaube den Standort, oder starte den Demo-Spaziergang, wenn du gerade nicht in Wien bist.';
      return;
    }
    const d = dist(pos, target);
    $('#gDist').textContent = fmtDist(d);
    $('#gEta').textContent = `${walkMin(d)} Min.`;
    const b = bearing(pos, target);
    const rot = state.heading != null ? b - state.heading : b;
    $('#arrow').style.transform = `rotate(${rot}deg)`;
    $('.compass-ring').style.transform = `rotate(${state.heading != null ? -state.heading : 0}deg)`;
    const far = dist(pos, VIENNA) > 25000;
    $('#gHint').textContent = far ? 'Du bist weit weg von Wien – probier den Demo-Spaziergang.' : d < 120 ? 'Fast da! Schau dich um …' : state.heading == null ? 'Pfeil zeigt relativ zu Norden. Auf dem Handy dreht er sich mit.' : 'Folge dem Pfeil.';
    if (d < 35 && !arrived) arrive();
  };

  const arrive = () => {
    arrived = true;
    const p = stops[step];
    const fresh = stamp(p.id);
    const last = step === stops.length - 1;
    if (last) { doneTours.add(t.id); store.write('tours', [...doneTours]); }
    if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
    const o = document.createElement('div');
    o.className = 'arrive';
    o.style.setProperty('--c', CATS[p.cat].color);
    o.innerHTML = `<div class="arrive-card">
      <div class="arrive-art">${artSVG(p, { key: 'ar' })}<div class="stamp-big ${fresh ? 'fresh' : ''}"><span>WIEN<br>ANDERS</span><b>№ ${num(p)}</b><small>${new Date().toLocaleDateString('de-AT')}</small></div></div>
      <div class="arrive-body">
        <p class="eyebrow">Angekommen · Station ${step + 1}</p>
        <h2>${esc(p.name)}</h2>
        <p>${esc(p.story)}</p>
        <ul class="facts">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        <div class="row"><button class="btn ghost" id="aSpeak">♪ Vorlesen</button>
        <button class="btn glow" id="aNext">${last ? 'Tour abschließen ★' : 'Weiter zur nächsten Station →'}</button></div>
      </div></div>`;
    document.body.appendChild(o);
    requestAnimationFrame(() => o.classList.add('show'));
    $('#aSpeak', o).onclick = (e) => speak(`${p.name}. ${p.story}`, e.currentTarget);
    $('#aNext', o).onclick = () => {
      speechSynthesis?.cancel?.();
      o.remove();
      if (last) return finish();
      step++;
      arrived = false;
      if (demo) { stopDemo(); startDemo(); }
      update();
    };
    state.cleanup.push(() => o.remove());
  };

  const finish = () => {
    const o = document.createElement('div');
    o.className = 'arrive finish show';
    o.style.setProperty('--c', t.color);
    o.innerHTML = `<div class="confetti">${Array.from({ length: 60 }, (_, i) => `<i style="--x:${Math.random() * 100}%;--d:${Math.random() * 1.5}s;--h:${(i * 37) % 360}"></i>`).join('')}</div>
    <div class="finish-card"><div class="medal">★</div><p class="eyebrow">Tour abgeschlossen</p><h2>${t.name}</h2><p>Leiwand! Du hast alle ${stops.length} Stationen gesammelt. Dein Stempelpass wartet.</p>
    <div class="row"><a class="btn ghost" href="#/touren">Weitere Touren</a><a class="btn glow" href="#/pass">Zum Pass</a></div></div>`;
    document.body.appendChild(o);
    state.cleanup.push(() => o.remove());
  };

  const setPos = (p) => { pos = p; me.setLatLng([p.lat, p.lng]).setOpacity(1); update(); };

  // Echter Standort
  if (navigator.geolocation) {
    state.watch = navigator.geolocation.watchPosition(
      (p) => { if (!demo) setPos({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      () => update(), { enableHighAccuracy: true, maximumAge: 5000 }
    );
  }
  // Kompass
  const onOrient = (e) => {
    const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
    if (h != null) { state.heading = h; if (pos) update(); }
  };
  const enableCompass = async () => {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
        if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return;
      }
      window.addEventListener('deviceorientationabsolute', onOrient);
      window.addEventListener('deviceorientation', onOrient);
    } catch { /* kein Kompass */ }
  };
  $('#compass').addEventListener('click', enableCompass);
  enableCompass();

  // Demo-Spaziergang: simuliert die Bewegung zur nächsten Station
  const startDemo = () => {
    const target = stops[step];
    let from = pos && dist(pos, VIENNA) < 25000 ? pos : step ? stops[step - 1] : { lat: target.lat - 0.0025, lng: target.lng - 0.003 };
    const total = dist(from, target);
    const frames = Math.min(120, Math.max(40, total / 12));
    let f = 0;
    $('#demoBtn').textContent = 'Demo stoppen';
    demo = setInterval(() => {
      f++;
      const k = Math.min(1, f / frames);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setPos({ lat: from.lat + (target.lat - from.lat) * e, lng: from.lng + (target.lng - from.lng) * e });
      map.panTo([pos.lat, pos.lng], { animate: true, duration: 0.25 });
      if (k >= 1) stopDemo(true);
    }, 80);
  };
  const stopDemo = (keep) => { clearInterval(demo); if (!keep) demo = null; $('#demoBtn').textContent = 'Demo-Spaziergang'; };
  $('#demoBtn').addEventListener('click', () => {
    if (demo) return stopDemo();
    if (map.getZoom() < 15) map.setZoom(16);
    startDemo();
  });
  $('#hereBtn').addEventListener('click', () => { if (!arrived) arrive(); });
  $('#voice').addEventListener('click', (e) => { const p = stops[step]; speak(`Nächste Station: ${p.name}. ${p.hook}`, e.currentTarget); });

  state.cleanup.push(() => {
    clearInterval(demo);
    if (state.watch != null) navigator.geolocation.clearWatch(state.watch);
    state.watch = null;
    window.removeEventListener('deviceorientationabsolute', onOrient);
    window.removeEventListener('deviceorientation', onOrient);
    document.body.classList.remove('guiding');
    speechSynthesis?.cancel?.();
  });
  update();
}

/* ---------- Ansicht: Pass ---------- */
function renderPass() {
  const n = visited.size, total = PLACES.length;
  const R = 54, C = 2 * Math.PI * R;
  const title = n === 0 ? 'Zuagraster' : n < 5 ? 'Grätzl-Entdecker' : n < 12 ? 'Stadtstreuner' : n < 20 ? 'Echter Hawara' : n < total ? 'Wiener Original' : 'Ehrenbürger der Unterwelt';
  $('#view').innerHTML = `
  <header class="page-head pass-head">
    <div class="ring-stat">
      <svg viewBox="0 0 128 128"><circle cx="64" cy="64" r="${R}" class="rs-bg"/><circle cx="64" cy="64" r="${R}" class="rs-fg" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - n / total)}"/></svg>
      <div><b>${n}</b><small>von ${total}</small></div>
    </div>
    <div>
      <p class="eyebrow">Dein Stempelpass</p>
      <h1>${title}</h1>
      <p class="lede">${doneTours.size} von ${TOURS.length} Touren abgeschlossen. Stempel bekommst du automatisch, wenn du bei einer Station ankommst – oder du stempelst selbst auf der Seite des Ortes.</p>
    </div>
  </header>
  <section class="badges">${TOURS.map((t) => `<a href="#/tour/${t.id}" class="badge ${doneTours.has(t.id) ? 'on' : ''}" style="--c:${t.color}"><span>★</span><small>${t.name}</small></a>`).join('')}</section>
  <section class="stamps">
    ${PLACES.map((p, i) => `<a href="#/ort/${p.id}" class="stamp ${visited.has(p.id) ? 'on' : ''}" style="--c:${CATS[p.cat].color};--r:${((i * 47) % 17) - 8}deg">
      <div class="stamp-art">${artSVG(p, { key: 's' })}</div><span class="stamp-num">№ ${num(p)}</span><small>${esc(p.name)}</small>
    </a>`).join('')}
  </section>
  <p class="center"><button class="btn ghost small" id="resetBtn">Pass zurücksetzen</button></p>`;
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Alle Stempel und Tour-Abzeichen löschen?')) return;
    visited = new Set(); doneTours = new Set();
    store.write('visited', []); store.write('tours', []);
    renderPass();
  });
}

/* ---------- Overlay: Ort ---------- */
function openPlace(id) {
  const p = byId[id];
  if (!p) return closeOverlay();
  const c = CATS[p.cat];
  const tours = TOURS.filter((t) => t.stops.includes(id));
  const ov = $('#overlay');
  ov.innerHTML = `<div class="sheet-bg"></div>
  <article class="sheet" style="--c:${c.color}" role="dialog" aria-label="${esc(p.name)}">
    <div class="sheet-hero">${artSVG(p, { key: 'h' })}
      <button class="round close" aria-label="Schließen">×</button>
      <div class="sheet-num">№ ${num(p)}</div>
    </div>
    <div class="sheet-body">
      <div class="chips-row"><span class="chip" style="--c:${c.color}">${c.name}</span><span class="chip ghost">${esc(p.district)}</span>${state.pos ? `<span class="chip ghost">${fmtDist(dist(state.pos, p))} entfernt</span>` : ''}</div>
      <h1>${esc(p.name)}</h1>
      <p class="hook">${esc(p.hook)}</p>
      <div class="actions">
        <button class="act" id="sSpeak"><span>♪</span>Vorlesen</button>
        <a class="act" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking"><span>➜</span>Route</a>
        <button class="act ${visited.has(id) ? 'on' : ''}" id="sStamp"><span>✓</span>${visited.has(id) ? 'Gestempelt' : 'Stempeln'}</button>
        <button class="act" id="sShare"><span>↗</span>Teilen</button>
      </div>
      <p class="story">${esc(p.story)}</p>
      <h4>Wusstest du?</h4>
      <ul class="facts">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="tip"><b>Tipp</b>${esc(p.tip)}</div>
      <p class="addr">📍 ${esc(p.address)}</p>
      ${tours.length ? `<h4>Teil dieser Touren</h4><div class="mini-tours">${tours.map((t) => `<a href="#/tour/${t.id}" style="--c:${t.color}"><i></i>${t.name}<small>${t.stops.length} Stationen</small></a>`).join('')}</div>` : ''}
      <h4>Mehr ${c.short}</h4>
      <div class="rail small">${PLACES.filter((x) => x.cat === p.cat && x.id !== id).map((x) => card(x, 'r')).join('')}</div>
    </div>
  </article>`;
  ov.classList.add('open');
  document.body.classList.add('locked');
  $('.sheet', ov).scrollTop = 0;
  $('.close', ov).onclick = closeOverlay;
  $('.sheet-bg', ov).onclick = closeOverlay;
  $('#sSpeak').onclick = (e) => speak(`${p.name}. ${p.story}`, e.currentTarget);
  $('#sStamp').onclick = (e) => {
    if (stamp(id)) { e.currentTarget.classList.add('on', 'pop'); e.currentTarget.lastChild.textContent = 'Gestempelt'; toast(`Stempel № ${num(p)} gesammelt!`); }
  };
  $('#sShare').onclick = async () => {
    const data = { title: `${p.name} – Wien Anders`, text: p.hook, url: location.href };
    if (navigator.share) { try { await navigator.share(data); } catch { /* abgebrochen */ } }
    else { await navigator.clipboard?.writeText(location.href); toast('Link kopiert'); }
  };
}

/* ---------- Overlay: Stories ---------- */
function openStories(cat) {
  const list = PLACES.filter((p) => p.cat === cat);
  if (!list.length) return closeOverlay();
  let i = 0, timer = null, t0 = 0;
  const DUR = 6500;
  const ov = $('#overlay');
  ov.innerHTML = `<div class="stories-view" style="--c:${CATS[cat].color}">
    <div class="st-bars">${list.map(() => '<i><b></b></i>').join('')}</div>
    <div class="st-head"><span class="chip" style="--c:${CATS[cat].color}">${CATS[cat].name}</span><button class="round close" aria-label="Schließen">×</button></div>
    <div class="st-slide" id="stSlide"></div>
    <button class="st-nav prev" aria-label="Zurück"></button><button class="st-nav next" aria-label="Weiter"></button>
  </div>`;
  ov.classList.add('open');
  document.body.classList.add('locked');
  const show = () => {
    const p = list[i];
    $('#stSlide').innerHTML = `<div class="st-art">${artSVG(p, { key: 'st' + i })}</div>
      <div class="st-text"><span class="st-num">№ ${num(p)}</span><h2>${esc(p.name)}</h2><p>${esc(p.hook)}</p>
      <p class="st-fact">${esc(p.facts[0])}</p><a class="btn glow" href="#/ort/${p.id}">Ganze Geschichte</a></div>`;
    $$('.st-bars i', ov).forEach((b, k) => { b.className = k < i ? 'done' : ''; b.firstChild.style.width = k < i ? '100%' : '0%'; });
    t0 = performance.now();
  };
  const frame = (now) => {
    const k = Math.min(1, (now - t0) / DUR);
    const bar = $$('.st-bars i b', ov)[i];
    if (bar) bar.style.width = `${k * 100}%`;
    if (k >= 1) { if (i < list.length - 1) { i++; show(); } else return closeOverlay(); }
    timer = requestAnimationFrame(frame);
  };
  $('.prev', ov).onclick = () => { i = Math.max(0, i - 1); show(); };
  $('.next', ov).onclick = () => { if (i < list.length - 1) { i++; show(); } else closeOverlay(); };
  $('.close', ov).onclick = closeOverlay;
  show();
  timer = requestAnimationFrame(frame);
  overlayCleanup = () => cancelAnimationFrame(timer);
}

let overlayCleanup = null;
let baseRoute = null;
function closeOverlay() {
  overlayCleanup?.(); overlayCleanup = null;
  speechSynthesis?.cancel?.();
  const ov = $('#overlay');
  ov.classList.remove('open');
  ov.innerHTML = '';
  document.body.classList.remove('locked');
  if (/^#\/(ort|story)\//.test(location.hash)) history.replaceState(null, '', baseRoute || '#/');
}

/* ---------- Router ---------- */
function go(hash) { location.hash = hash; }

function route() {
  const h = location.hash || '#/';
  const [, name = '', arg] = h.match(/^#\/?([^/]*)\/?(.*)$/) || [];
  if (name === 'ort' || name === 'story') {
    if (!baseRoute) { baseRoute = '#/'; renderBase('', ''); }
    overlayCleanup?.(); overlayCleanup = null;
    return name === 'ort' ? openPlace(arg) : openStories(arg);
  }
  if ($('#overlay').classList.contains('open')) {
    overlayCleanup?.(); overlayCleanup = null;
    $('#overlay').classList.remove('open'); $('#overlay').innerHTML = ''; document.body.classList.remove('locked');
  }
  baseRoute = h;
  renderBase(name, arg);
}

function renderBase(name, arg) {
  state.cleanup.forEach((f) => f()); state.cleanup = [];
  if (state.map) { state.map.remove(); state.map = null; }
  const tab = { '': 'home', karte: 'karte', touren: 'touren', tour: 'touren', guide: 'touren', pass: 'pass' }[name] || 'home';
  $$('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  const view = $('#view');
  view.className = `view-${name || 'home'}`;
  ({ karte: renderMap, touren: renderTours, tour: () => renderTour(arg), guide: () => renderGuide(arg), pass: renderPass }[name] || renderHome)();
  window.scrollTo(0, 0);
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
}

window.addEventListener('hashchange', route);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#overlay').classList.contains('open')) closeOverlay(); });
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
