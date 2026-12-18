// Room court and the house-words jar: hand-drawn SVG bits shared by the TV and phones.
const INK = '#140a2e';

// A chunky wooden gavel with gold bands. Drawn head-up, pivot near the end of the handle (100,180).
export const GAVEL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>
<linearGradient id="ccGavWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0995a"/><stop offset=".5" stop-color="#b8662e"/><stop offset="1" stop-color="#7a3d17"/></linearGradient>
<linearGradient id="ccGavGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffb800"/><stop offset=".45" stop-color="#fff6a8"/><stop offset="1" stop-color="#ff9f1a"/></linearGradient></defs>
<rect x="88" y="66" width="24" height="122" rx="12" fill="url(#ccGavWood)" stroke="${INK}" stroke-width="6"/>
<rect x="84" y="170" width="32" height="20" rx="8" fill="url(#ccGavGold)" stroke="${INK}" stroke-width="5"/>
<rect x="34" y="18" width="132" height="58" rx="22" fill="url(#ccGavWood)" stroke="${INK}" stroke-width="6"/>
<rect x="48" y="14" width="18" height="66" rx="6" fill="url(#ccGavGold)" stroke="${INK}" stroke-width="5"/>
<rect x="134" y="14" width="18" height="66" rx="6" fill="url(#ccGavGold)" stroke="${INK}" stroke-width="5"/>
<path d="M76 32 L120 32" stroke="#ffe2bf" stroke-width="7" stroke-linecap="round" opacity=".75"/>
<path d="M96 96 L96 150" stroke="#ffe2bf" stroke-width="5" stroke-linecap="round" opacity=".55"/></svg>`;

// The little round block the gavel bangs on.
export const BLOCK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 60"><ellipse cx="80" cy="40" rx="74" ry="18" fill="#5a2a10" stroke="${INK}" stroke-width="6"/><rect x="6" y="22" width="148" height="18" fill="#8a4a20"/><ellipse cx="80" cy="22" rx="74" ry="18" fill="#c27a3e" stroke="${INK}" stroke-width="6"/><ellipse cx="62" cy="18" rx="30" ry="6" fill="#ffd9a8" opacity=".5"/></svg>`;

// Scales of justice, for the front of the judge's bench.
const SCALES = `<g stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
<path d="M0 -58 L0 50" fill="none" stroke="#ffd400" stroke-width="9"/><path d="M0 -58 L0 50" fill="none"/>
<path d="M-62 -40 L62 -40" fill="none" stroke="#ffd400" stroke-width="9"/><path d="M-62 -40 L62 -40" fill="none"/>
<path d="M-62 -40 L-84 8 M-62 -40 L-40 8 M62 -40 L40 8 M62 -40 L84 8" fill="none" stroke="#ffe9a8" stroke-width="3"/>
<path d="M-90 8 Q-62 34 -34 8 Z M34 8 Q62 34 90 8 Z" fill="#ffd400"/>
<rect x="-34" y="46" width="68" height="16" rx="6" fill="#ffd400"/><circle cx="0" cy="-62" r="10" fill="#ff2e88"/></g>`;

// The judge's bench: warm wood, neon trim, scales of justice and a nameplate.
export const BENCH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 300"><defs>
<linearGradient id="ccBenchWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3a1c"/><stop offset=".55" stop-color="#4a1f10"/><stop offset="1" stop-color="#22090a"/></linearGradient>
<linearGradient id="ccBenchTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e09a5a"/><stop offset="1" stop-color="#9a4f22"/></linearGradient>
<linearGradient id="ccBenchPanel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e2814"/><stop offset="1" stop-color="#341208"/></linearGradient></defs>
<path d="M40 44 L1200 44 L1220 300 L20 300 Z" fill="url(#ccBenchWood)" stroke="${INK}" stroke-width="8"/>
<rect x="10" y="18" width="1220" height="40" rx="14" fill="url(#ccBenchTop)" stroke="${INK}" stroke-width="8"/>
<path d="M30 28 L1210 28" stroke="#ffe0b8" stroke-width="5" stroke-linecap="round" opacity=".55"/>
<rect x="90" y="86" width="300" height="190" rx="16" fill="url(#ccBenchPanel)" stroke="#ffb00055" stroke-width="5"/>
<rect x="850" y="86" width="300" height="190" rx="16" fill="url(#ccBenchPanel)" stroke="#ffb00055" stroke-width="5"/>
<circle cx="620" cy="158" r="98" fill="#2a0c16" stroke="#ffd400" stroke-width="8"/><circle cx="620" cy="158" r="84" fill="none" stroke="#ff2e88" stroke-width="4" stroke-dasharray="10 12"/>
<g transform="translate(620 164) scale(.86)">${SCALES}</g>
<rect x="150" y="150" width="180" height="56" rx="12" fill="#ffd400" stroke="${INK}" stroke-width="6"/>
<rect x="910" y="150" width="180" height="56" rx="12" fill="#ffd400" stroke="${INK}" stroke-width="6"/>
<text x="240" y="189" text-anchor="middle" font-family="Bungee, sans-serif" font-size="30" fill="${INK}">ORDER</text>
<text x="1000" y="189" text-anchor="middle" font-family="Bungee, sans-serif" font-size="30" fill="${INK}">ORDER</text>
<path d="M20 296 L1220 296" stroke="#ff2e88" stroke-width="6" opacity=".9"/></svg>`;

// A mason jar of folded paper slips; n slips show (up to 16). Bright, a bit wonky, the label carries the count.
const SLIP_COLS = ['#FF2E88', '#00E5FF', '#FFE600', '#B6FF00', '#A259FF', '#FF8A00', '#FF66F5', '#00FFA3'];
export function jarSVG(n) {
  const shown = Math.min(16, n);
  let slips = '';
  for (let i = 0; i < shown; i++) {
    const row = Math.floor(i / 4), col = i % 4, x = 34 + col * 19 + (row % 2) * 8, y = 176 - row * 15, rot = ((i * 47) % 50) - 25;
    slips += `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-12" y="-7" width="24" height="14" rx="3" fill="${SLIP_COLS[i % SLIP_COLS.length]}" stroke="${INK}" stroke-width="3"/><path d="M-6 0 L6 0" stroke="${INK}" stroke-width="2" opacity=".5"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 200">
<path d="M26 52 Q20 60 20 76 L20 170 Q20 192 44 192 L96 192 Q120 192 120 170 L120 76 Q120 60 114 52 Z" fill="#bff6ff18" stroke="${INK}" stroke-width="9"/>
<g class="slips">${slips}</g>
<path d="M26 52 Q20 60 20 76 L20 170 Q20 192 44 192 L96 192 Q120 192 120 170 L120 76 Q120 60 114 52 Z" fill="none" stroke="#7ff3ff" stroke-width="4"/>
<path d="M32 78 L32 160" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".45"/><path d="M42 70 L42 92" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/>
<rect x="22" y="30" width="96" height="26" rx="9" fill="#FF2E88" stroke="${INK}" stroke-width="7"/>
<rect x="28" y="16" width="84" height="20" rx="8" fill="#ff7ab8" stroke="${INK}" stroke-width="7"/>
<path d="M36 24 L104 24" stroke="#fff" stroke-width="3" stroke-dasharray="6 6" opacity=".7"/></svg>`;
}

// A folded paper slip (the one that flies into the jar).
export const SLIP_SVG = (c = '#FFE600') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><path d="M6 8 L54 4 L56 32 L8 36 Z" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M14 18 L44 16 M14 26 L36 25" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".55"/></svg>`;
