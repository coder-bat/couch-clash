// The Mole (Tug Wars): a shady little critter in a fedora, shades and a popped trench-coat collar.
// Hand-built SVG in the same chunky outline style as the critters. Shared by the TV and phones.
const INK = '#140a2e';

export function MOLE_SVG(band = '#FF2E88', fur = '#7a6a9e') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 132">
<defs><linearGradient id="mlLens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2a6a"/><stop offset=".5" stop-color="#140a2e"/><stop offset=".78" stop-color="#ff2e88"/><stop offset="1" stop-color="#00e5ff"/></linearGradient></defs>
<path d="M12 132 C14 106 30 94 60 94 C90 94 106 106 108 132 Z" fill="#c9a36a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M60 98 L48 132 M60 98 L72 132" stroke="${INK}" stroke-width="3"/>
<circle cx="60" cy="116" r="3.2" fill="${INK}"/><circle cx="60" cy="126" r="3.2" fill="${INK}"/>
<ellipse cx="60" cy="68" rx="38" ry="34" fill="${fur}" stroke="${INK}" stroke-width="4"/>
<path d="M26 108 L34 76 L54 100 Z" fill="#e2c387" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M94 108 L86 76 L66 100 Z" fill="#e2c387" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M30 84 Q60 104 90 84" fill="none" stroke="#ffffff22" stroke-width="6" stroke-linecap="round"/>
<path d="M40 82 L22 77 M40 87 L22 89 M80 82 L98 77 M80 87 L98 89" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
<ellipse cx="60" cy="82" rx="17" ry="12" fill="#ffb0cf" stroke="${INK}" stroke-width="3.5"/>
<ellipse cx="60" cy="76" rx="8.5" ry="6" fill="#ff4f9a" stroke="${INK}" stroke-width="3"/><ellipse cx="57" cy="74" rx="2.6" ry="1.6" fill="#fff" opacity=".8"/>
<path d="M54 89 h12 v8 h-12 Z M60 89 v8" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
<path d="M22 57 Q60 50 98 57 L96 63 Q60 58 24 63 Z" fill="${INK}"/>
<path d="M25 57 C24 75 52 76 55 59 Z" fill="url(#mlLens)" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M95 57 C96 75 68 76 65 59 Z" fill="url(#mlLens)" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M31 62 L41 61 M71 62 L81 61" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
<path d="M14 42 Q60 28 106 42 Q98 50 60 47 Q22 50 14 42 Z" fill="#2a1f44" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M33 42 C32 14 46 6 60 14 C74 6 88 14 87 42 Q60 38 33 42 Z" fill="#3d2e66" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M33.5 34 Q60 29 86.5 34 L87 41 Q60 37 33 41 Z" fill="${band}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M44 20 Q48 14 54 16" fill="none" stroke="#ffffff55" stroke-width="3" stroke-linecap="round"/>
</svg>`;
}

// Just the shades: the mole's tiny private marker on their pull pad, and the "THE MOLE" stamp on the TV.
export const SHADES_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 28"><path d="M2 6 Q40 0 78 6 L77 11 Q40 7 3 11 Z" fill="${INK}"/><path d="M4 6 C3 26 32 27 35 8 Z" fill="#2a1f50" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M76 6 C77 26 48 27 45 8 Z" fill="#2a1f50" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M10 11 L18 10 M51 11 L59 10" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/></svg>`;
