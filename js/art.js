// Erzeugt für jeden Ort eine eigene, abstrakte SVG-Grafik – keine Fotos nötig.

function rng(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 400, H = 500;

const MOTIFS = {
  rings(r, c) {
    const cx = 200 + (r() - 0.5) * 80, cy = 240 + (r() - 0.5) * 80;
    let s = `<g class="spin" style="transform-origin:${cx}px ${cy}px">`;
    for (let i = 1; i <= 11; i++) {
      const rad = i * 22;
      s += `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="${c}" stroke-opacity="${(1 - i / 13).toFixed(2)}" stroke-width="${i % 3 === 0 ? 3 : 1.2}" stroke-dasharray="${i % 2 ? '' : `${4 + i} ${6 + i}`}"/>`;
    }
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      s += `<rect x="${cx + Math.cos(a) * 132 - 4}" y="${cy + Math.sin(a) * 132 - 6}" width="8" height="12" rx="2" fill="${c}" fill-opacity=".55" transform="rotate(${(a * 180) / Math.PI + 90} ${cx + Math.cos(a) * 132} ${cy + Math.sin(a) * 132})"/>`;
    }
    return s + '</g>';
  },
  arches(r, c) {
    let s = '';
    const cols = 5;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < cols; i++) {
        const w = W / cols, x = i * w, y = 120 + row * 130, h = 120;
        const op = (0.25 + r() * 0.6).toFixed(2);
        s += `<path d="M${x + 10} ${y + h} V${y + 50} Q${x + w / 2} ${y - 20} ${x + w - 10} ${y + 50} V${y + h}" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="2"/>`;
        s += `<path d="M${x + 24} ${y + h} V${y + 60} Q${x + w / 2} ${y + 10} ${x + w - 24} ${y + 60} V${y + h}" fill="${c}" fill-opacity="${(op * 0.18).toFixed(2)}"/>`;
      }
    }
    s += `<circle class="pulse" cx="200" cy="170" r="6" fill="${c}"/>`;
    return s;
  },
  blocks(r, c) {
    let s = '';
    let y = 470;
    while (y > 90) {
      let x = 20 + r() * 40;
      const h = 22 + r() * 46;
      while (x < 380) {
        const w = 30 + r() * 90;
        if (r() > 0.2) s += `<rect x="${x}" y="${y - h}" width="${Math.min(w, 380 - x)}" height="${h - 6}" fill="${c}" fill-opacity="${(0.08 + r() * 0.5).toFixed(2)}" stroke="${c}" stroke-opacity=".6"/>`;
        x += w + 6;
      }
      y -= h;
    }
    return s;
  },
  rays(r, c) {
    const cx = 200, cy = 300;
    let s = `<g class="spin slow" style="transform-origin:${cx}px ${cy}px">`;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, len = 140 + (i % 2) * 90 + r() * 30;
      s += `<line x1="${cx + Math.cos(a) * 60}" y1="${cy + Math.sin(a) * 60}" x2="${cx + Math.cos(a) * len}" y2="${cy + Math.sin(a) * len}" stroke="${c}" stroke-opacity="${i % 2 ? 0.35 : 0.8}" stroke-width="${i % 4 === 0 ? 3 : 1.2}"/>`;
    }
    s += '</g>';
    s += `<circle cx="${cx}" cy="${cy}" r="54" fill="${c}" fill-opacity=".9"/><circle cx="${cx}" cy="${cy}" r="40" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="2"/>`;
    return s;
  },
  waves(r, c) {
    let s = '<g class="drift">';
    for (let i = 0; i < 16; i++) {
      const y = 110 + i * 24, amp = 8 + r() * 18, ph = r() * 6;
      let d = `M-20 ${y}`;
      for (let x = -20; x <= 440; x += 20) d += ` L${x} ${(y + Math.sin(x / 38 + ph) * amp).toFixed(1)}`;
      s += `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${(0.15 + (i / 16) * 0.75).toFixed(2)}" stroke-width="${1 + (i % 3)}"/>`;
    }
    return s + '</g>';
  },
  spiral(r, c) {
    const cx = 200, cy = 250;
    let d = `M${cx} ${cy}`;
    for (let t = 0; t < 34; t += 0.12) d += ` L${(cx + Math.cos(t) * t * 5.2).toFixed(1)} ${(cy + Math.sin(t) * t * 5.2).toFixed(1)}`;
    return `<g class="spin slow" style="transform-origin:${cx}px ${cy}px"><path d="${d}" fill="none" stroke="${c}" stroke-width="2.4" stroke-opacity=".85"/></g><circle cx="${cx}" cy="${cy}" r="18" fill="${c}"/><circle cx="${cx}" cy="${cy}" r="7" fill="#000"/>`;
  },
  hearts(r, c) {
    let s = '';
    for (let i = 0; i < 18; i++) {
      const x = 40 + r() * 320, y = 90 + r() * 360, k = 0.5 + r() * 1.6;
      s += `<path transform="translate(${x} ${y}) scale(${k.toFixed(2)})" d="M0 8 C-14 -6 -26 6 -14 18 L0 30 L14 18 C26 6 14 -6 0 8Z" fill="${r() > 0.5 ? c : 'none'}" fill-opacity="${(0.2 + r() * 0.6).toFixed(2)}" stroke="${c}" stroke-width="1.4"/>`;
    }
    return s;
  },
  drops(r, c) {
    let s = '';
    for (let i = 0; i < 40; i++) {
      const x = r() * 400, y = 80 + r() * 400, k = 0.4 + r();
      s += `<path transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})" d="M0 -18 C8 -4 12 2 12 8 A12 12 0 0 1 -12 8 C-12 2 -8 -4 0 -18Z" fill="${c}" fill-opacity="${(0.15 + r() * 0.7).toFixed(2)}"/>`;
    }
    return s;
  },
  clock(r, c) {
    const cx = 200, cy = 260;
    let s = `<circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="${c}" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="132" fill="${c}" fill-opacity=".06" stroke="${c}" stroke-opacity=".4"/>`;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, l = i % 5 === 0 ? 22 : 8;
      s += `<line x1="${cx + Math.cos(a) * 140}" y1="${cy + Math.sin(a) * 140}" x2="${cx + Math.cos(a) * (140 - l)}" y2="${cy + Math.sin(a) * (140 - l)}" stroke="${c}" stroke-width="${i % 5 === 0 ? 3 : 1}"/>`;
    }
    s += `<g class="spin" style="transform-origin:${cx}px ${cy}px"><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - 115}" stroke="${c}" stroke-width="3" stroke-linecap="round"/></g>`;
    s += `<g class="spin slow" style="transform-origin:${cx}px ${cy}px"><line x1="${cx}" y1="${cy}" x2="${cx + 70}" y2="${cy}" stroke="${c}" stroke-width="6" stroke-linecap="round"/></g><circle cx="${cx}" cy="${cy}" r="8" fill="${c}"/>`;
    return s;
  },
  globe(r, c) {
    const cx = 200, cy = 260, R = 140;
    let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${c}" fill-opacity=".08" stroke="${c}" stroke-width="2.5"/>`;
    for (let i = -3; i <= 3; i++) {
      const y = cy + (i * R) / 4, w = Math.sqrt(R * R - ((i * R) / 4) ** 2);
      s += `<ellipse cx="${cx}" cy="${y}" rx="${w}" ry="${(w * 0.12).toFixed(1)}" fill="none" stroke="${c}" stroke-opacity=".5"/>`;
    }
    s += `<g class="squash">`;
    for (let i = 1; i <= 4; i++) s += `<ellipse cx="${cx}" cy="${cy}" rx="${(R * i) / 4.4}" ry="${R}" fill="none" stroke="${c}" stroke-opacity=".7"/>`;
    s += '</g>';
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${R + 34}" ry="28" fill="none" stroke="${c}" stroke-width="2" transform="rotate(-22 ${cx} ${cy})"/>`;
    return s;
  },
  nails(r, c) {
    let s = `<path d="M150 470 Q140 260 170 100 L230 100 Q260 260 250 470Z" fill="${c}" fill-opacity=".12" stroke="${c}" stroke-opacity=".5"/>`;
    for (let i = 0; i < 160; i++) {
      const y = 110 + r() * 350, spread = 30 + (y - 100) / 12;
      const x = 200 + (r() - 0.5) * 2 * spread;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.5 + r() * 3).toFixed(1)}" fill="${c}" fill-opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
    }
    return s;
  },
  petals(r, c) {
    let s = '';
    for (let k = 0; k < 7; k++) {
      const cx = 50 + r() * 300, cy = 110 + r() * 340, sc = 0.5 + r() * 0.9;
      s += `<g transform="translate(${cx.toFixed(0)} ${cy.toFixed(0)}) scale(${sc.toFixed(2)})">`;
      for (let i = 0; i < 4; i++) s += `<ellipse cx="0" cy="-16" rx="9" ry="16" fill="${c}" fill-opacity=".55" transform="rotate(${i * 90})"/>`;
      s += `<circle r="5" fill="#fff" fill-opacity=".8"/></g>`;
    }
    return s + MOTIFS.arches(r, c).replace(/stroke-opacity="[\d.]+"/g, 'stroke-opacity=".18"');
  },
  bells(r, c) {
    let s = '';
    for (let i = 0; i < 3; i++) {
      const x = 90 + i * 110, y = 200 + (i % 2) * 60;
      s += `<g class="swing" style="transform-origin:${x}px ${y - 70}px"><line x1="${x}" y1="80" x2="${x}" y2="${y - 50}" stroke="${c}" stroke-opacity=".5"/><path d="M${x - 40} ${y + 40} Q${x - 36} ${y - 50} ${x} ${y - 50} Q${x + 36} ${y - 50} ${x + 40} ${y + 40}Z" fill="${c}" fill-opacity=".25" stroke="${c}" stroke-width="2"/><circle cx="${x}" cy="${y + 50}" r="8" fill="${c}"/></g>`;
    }
    return s;
  },
  steam(r, c) {
    let s = '';
    for (let i = 0; i < 5; i++) {
      const x = 130 + i * 35;
      s += `<path class="rise" style="animation-delay:${i * 0.6}s" d="M${x} 300 C${x - 25} 250 ${x + 25} 210 ${x} 160 C${x - 25} 120 ${x + 20} 90 ${x} 60" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-opacity=".7"/>`;
    }
    s += `<path d="M100 320 H300 V380 Q300 450 200 450 Q100 450 100 380Z" fill="${c}" fill-opacity=".3" stroke="${c}" stroke-width="3"/><path d="M300 340 Q350 340 350 375 Q350 410 300 405" fill="none" stroke="${c}" stroke-width="3"/><ellipse cx="200" cy="470" rx="150" ry="14" fill="${c}" fill-opacity=".2"/>`;
    return s;
  },
  snow(r, c) {
    let s = `<circle cx="200" cy="250" r="150" fill="${c}" fill-opacity=".08" stroke="${c}" stroke-width="2.5"/><path d="M90 380 Q200 420 310 380 L300 440 H100Z" fill="${c}" fill-opacity=".4"/>`;
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 140;
      s += `<circle class="flake" style="animation-delay:-${(r() * 6).toFixed(1)}s" cx="${(200 + Math.cos(a) * d).toFixed(1)}" cy="${(250 + Math.sin(a) * d).toFixed(1)}" r="${(1 + r() * 2.5).toFixed(1)}" fill="#fff" fill-opacity=".85"/>`;
    }
    return s;
  },
  fountain(r, c) {
    let s = '';
    for (let i = 0; i < 26; i++) {
      const spread = (i - 13) * 11, h = 200 + r() * 160;
      s += `<path d="M200 430 Q${200 + spread * 0.4} ${430 - h} ${200 + spread} 430" fill="none" stroke="${c}" stroke-opacity="${(0.25 + r() * 0.6).toFixed(2)}" stroke-width="${(1 + r() * 2).toFixed(1)}"/>`;
    }
    return s + `<ellipse cx="200" cy="440" rx="180" ry="22" fill="${c}" fill-opacity=".3" stroke="${c}"/>`;
  },
  layers(r, c) {
    let s = '';
    const cols = ['#3b1d10', c, '#2a120a', '#ff9f43', '#3b1d10'];
    let y = 180;
    cols.forEach((col, i) => {
      const h = i === 3 ? 12 : 44;
      s += `<rect x="70" y="${y}" width="260" height="${h}" rx="4" fill="${col}" fill-opacity=".95"/>`;
      y += h + 2;
    });
    s += `<path d="M70 180 Q200 130 330 180" fill="#2a120a"/><text x="200" y="168" text-anchor="middle" font-family="Fraunces, serif" font-style="italic" font-size="34" fill="${c}">Sacher</text>`;
    return s;
  },
};

export function artSVG(place, opts = {}) {
  const { motif, c1, c2 } = place.art;
  const r = rng(place.id);
  const id = `g-${place.id}-${opts.key || 'a'}`;
  const inner = (MOTIFS[motif] || MOTIFS.rings)(r, c1);
  return `<svg class="art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <radialGradient id="${id}" cx="${30 + r() * 40}%" cy="${20 + r() * 30}%" r="90%">
      <stop offset="0" stop-color="${c1}" stop-opacity=".55"/>
      <stop offset=".45" stop-color="${c2}"/>
      <stop offset="1" stop-color="#05040a"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#${id})"/>
  ${inner}
</svg>`;
}
