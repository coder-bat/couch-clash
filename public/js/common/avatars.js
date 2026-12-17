// The Couch Clash critters — 16 original characters, hand-built in SVG.
export const COLORS = ['#FF2E88', '#00E5FF', '#B6FF00', '#FF8A00', '#A259FF', '#FFE600', '#FF4D4D', '#00FFA3', '#3D7BFF', '#FF66F5', '#FFB27A', '#7FD4FF', '#FFD1F2', '#F2F2FF', '#D4A5FF', '#4DFFDF'];
export const COLOR_NAMES = ['HOT PINK', 'CYAN', 'LIME', 'TANGERINE', 'VIOLET', 'LEMON', 'CHERRY', 'MINT', 'COBALT', 'MAGENTA', 'PEACH', 'SKY', 'BLUSH', 'ICE', 'LILAC', 'AQUA'];
export const CRITTERS = ['BOLT', 'MOCHI', 'FANG', 'SPROUT', 'ZIGGY', 'BLOOP', 'IMPY', 'BUNBUN', 'CHOMP', 'HOOTS', 'FOXY', 'ROBO', 'DINO', 'STARRY', 'BRUNO', 'CYCLO'];

const INK = '#140a2e';
const BLOB = 'M60 18 C90 18 104 40 104 66 C104 94 85 106 60 106 C35 106 16 94 16 66 C16 40 30 18 60 18 Z';
function eyes(lx, rx, y, r = 9, look = 2) {
  return `<g><ellipse cx="${lx}" cy="${y}" rx="${r}" ry="${r * 1.12}" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="${lx + look}" cy="${y + 1.5}" r="${r * 0.52}" fill="${INK}"/><circle cx="${lx + look + r * 0.22}" cy="${y - r * 0.15}" r="${r * 0.18}" fill="#fff"/>
  <ellipse cx="${rx}" cy="${y}" rx="${r}" ry="${r * 1.12}" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="${rx + look}" cy="${y + 1.5}" r="${r * 0.52}" fill="${INK}"/><circle cx="${rx + look + r * 0.22}" cy="${y - r * 0.15}" r="${r * 0.18}" fill="#fff"/></g>`;
}
const smile = (y = 80, w = 14) => `<path d="M${60 - w} ${y} Q60 ${y + w * 0.9} ${60 + w} ${y}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
const grin = (y = 78) => `<path d="M44 ${y} Q60 ${y + 20} 76 ${y} Z" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M50 ${y + 7} Q60 ${y + 14} 70 ${y + 7}" fill="#ff5f8f"/>`;
const cheeks = (y = 80) => `<ellipse cx="35" cy="${y}" rx="7" ry="4.5" fill="#ff4f9a" opacity=".55"/><ellipse cx="85" cy="${y}" rx="7" ry="4.5" fill="#ff4f9a" opacity=".55"/>`;

function body(i, fill) {
  switch (i) {
    case 0: return `<path d="M66 -4 L46 24 L58 24 L50 42 L76 12 L63 12 L72 -4 Z" fill="#ffe600" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="${BLOB}" fill="${fill}"/>${eyes(45, 75, 60)}${grin(76)}`;
    case 1: return `<path d="M26 40 L28 14 L48 28 Z M94 40 L92 14 L72 28 Z" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="16" y="24" width="88" height="82" rx="38" fill="${fill}"/>${eyes(44, 76, 62, 8, 0)}<path d="M54 78 Q60 84 66 78" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>${cheeks(78)}<path d="M18 70 L4 66 M18 76 L4 78 M102 70 L116 66 M102 76 L116 78" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    case 2: return `<path d="M22 46 L8 12 L40 30 Z M98 46 L112 12 L80 30 Z" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="${BLOB}" fill="${fill}"/>${eyes(45, 75, 58, 8)}<path d="M42 78 Q60 90 78 78" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M48 81 L51 92 L55 83 M72 81 L69 92 L65 83" fill="#fff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case 3: return `<path d="M60 22 C60 10 54 4 46 2 C48 12 52 18 60 22 C62 10 72 4 82 6 C78 16 70 20 60 22" fill="#7dff6a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="${BLOB}" fill="${fill}"/>${eyes(46, 74, 62, 9, -1)}${smile(80, 11)}${cheeks(76)}`;
    case 4: return `<path d="M44 24 L34 4 M76 24 L86 4" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="34" cy="4" r="6" fill="#B6FF00" stroke="${INK}" stroke-width="3"/><circle cx="86" cy="4" r="6" fill="#B6FF00" stroke="${INK}" stroke-width="3"/><path d="M60 16 C96 16 106 44 100 70 C94 96 78 106 60 106 C42 106 26 96 20 70 C14 44 24 16 60 16 Z" fill="${fill}"/>${eyes(40, 80, 56, 8)}<ellipse cx="60" cy="44" rx="9" ry="10" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="62" cy="46" r="5" fill="${INK}"/><path d="M50 82 Q60 76 70 82" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
    case 5: return `<path d="M18 60 C18 32 36 16 60 16 C84 16 102 32 102 60 L102 104 L90 94 L78 106 L66 94 L54 106 L42 94 L30 106 L18 96 Z" stroke-linejoin="round" fill="${fill}"/>${eyes(46, 74, 54, 9, 0)}<ellipse cx="60" cy="76" rx="7" ry="9" fill="${INK}"/>`;
    case 6: return `<path d="M30 32 Q20 12 32 2 Q32 18 44 24 Z M90 32 Q100 12 88 2 Q88 18 76 24 Z" fill="#ff3b3b" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="${BLOB}" fill="${fill}"/><path d="M34 50 L52 56 M86 50 L68 56" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>${eyes(45, 75, 64, 8, 1)}<path d="M44 80 Q60 92 76 80" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M104 88 Q118 92 114 104 L108 98" fill="none" stroke="${INK}" stroke-width="3.5"/>`;
    case 7: return `<path d="M42 30 C30 -6 46 -8 52 24 Z M78 30 C90 -6 74 -8 68 24 Z" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M44 24 C40 6 44 4 48 22 M76 24 C80 6 76 4 72 22" stroke="#ff8fc0" stroke-width="4" stroke-linecap="round"/><path d="${BLOB}" fill="${fill}"/>${eyes(46, 74, 62, 8, 0)}<path d="M56 74 L64 74 L60 79 Z" fill="#ff4f9a" stroke="${INK}" stroke-width="2"/><path d="M60 79 Q54 86 50 82 M60 79 Q66 86 70 82" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><rect x="55" y="84" width="10" height="7" rx="2" fill="#fff" stroke="${INK}" stroke-width="2"/>${cheeks(80)}`;
    case 8: return `<path d="M16 50 C16 26 34 14 60 14 C86 14 104 26 104 50 L104 86 C104 100 94 108 60 108 C26 108 16 100 16 86 Z" fill="${fill}"/>${eyes(44, 76, 40, 9)}<rect x="24" y="58" width="72" height="38" rx="16" fill="${INK}"/><path d="M28 60 L36 72 L44 60 L52 72 L60 60 L68 72 L76 60 L84 72 L92 60 Z M30 94 L38 84 L46 94 L54 84 L62 94 L70 84 L78 94 L86 84 L92 94 Z" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
    case 9: return `<path d="M24 34 L16 8 L42 22 Z M96 34 L104 8 L78 22 Z" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="${BLOB}" fill="${fill}"/><path d="M60 50 C50 40 24 40 24 62 C24 80 50 82 60 66 C70 82 96 80 96 62 C96 40 70 40 60 50 Z" fill="#fff4d6" stroke="${INK}" stroke-width="3"/>${eyes(42, 78, 60, 11, 0)}<path d="M54 70 L66 70 L60 82 Z" fill="#FF8A00" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    case 10: return `<path d="M20 52 L14 8 L50 30 Z M100 52 L106 8 L70 30 Z" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M24 46 L20 18 L42 32 Z M96 46 L100 18 L78 32 Z" fill="#fff0e0"/><path d="${BLOB}" fill="${fill}"/><path d="M30 74 C36 96 50 106 60 106 C70 106 84 96 90 74 C76 82 66 70 60 70 C54 70 44 82 30 74 Z" fill="#fff4ea"/>${eyes(44, 76, 58, 8, 0)}<ellipse cx="60" cy="78" rx="7" ry="5" fill="${INK}"/><path d="M60 83 L60 89 M52 90 Q60 95 68 90" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    case 11: return `<path d="M60 22 L60 6" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="6" r="6" fill="#ff3b3b" stroke="${INK}" stroke-width="3"/><rect x="18" y="22" width="84" height="80" rx="16" fill="${fill}"/><rect x="8" y="52" width="10" height="24" rx="4" fill="#9aa3c7" stroke="${INK}" stroke-width="3"/><rect x="102" y="52" width="10" height="24" rx="4" fill="#9aa3c7" stroke="${INK}" stroke-width="3"/><rect x="28" y="40" width="64" height="30" rx="10" fill="${INK}"/><rect x="36" y="48" width="16" height="14" rx="4" fill="#00E5FF"/><rect x="68" y="48" width="16" height="14" rx="4" fill="#00E5FF"/><rect x="38" y="82" width="44" height="10" rx="3" fill="${INK}"/><path d="M46 82 L46 92 M54 82 L54 92 M62 82 L62 92 M70 82 L70 92" stroke="#fff" stroke-width="2.5"/>`;
    case 12: return `<path d="M30 30 L36 10 L46 22 L54 4 L62 20 L72 6 L78 24 L90 14 L90 34 Z" fill="#B6FF00" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M18 64 C18 34 36 20 60 20 C86 20 104 36 104 64 C104 90 86 106 60 106 C34 106 18 92 18 64 Z" fill="${fill}"/>${eyes(44, 76, 56, 8, 1)}<path d="M34 80 Q60 96 86 80" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M42 83 L46 90 L50 86 M70 86 L74 90 L78 83" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="52" cy="70" r="2" fill="${INK}"/><circle cx="68" cy="70" r="2" fill="${INK}"/>`;
    case 13: return `<path d="M60 4 L74 40 L112 42 L82 66 L92 104 L60 82 L28 104 L38 66 L8 42 L46 40 Z" stroke-linejoin="round" fill="${fill}"/>${eyes(48, 72, 56, 7, 0)}${smile(72, 9)}${cheeks(70)}`;
    case 14: return `<circle cx="28" cy="28" r="15" fill="${fill}" stroke="${INK}" stroke-width="4"/><circle cx="92" cy="28" r="15" fill="${fill}" stroke="${INK}" stroke-width="4"/><circle cx="28" cy="28" r="7" fill="#ff9ec7"/><circle cx="92" cy="28" r="7" fill="#ff9ec7"/><path d="${BLOB}" fill="${fill}"/><ellipse cx="60" cy="80" rx="20" ry="15" fill="#fff4ea" stroke="${INK}" stroke-width="3"/>${eyes(44, 76, 58, 7.5, 0)}<ellipse cx="60" cy="74" rx="7" ry="5" fill="${INK}"/><path d="M60 79 L60 85 M53 87 Q60 92 67 87" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    case 15: return `<path d="M52 22 L60 0 L68 22 Z" fill="#fff4d6" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="${BLOB}" fill="${fill}"/><circle cx="60" cy="58" r="21" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="63" cy="60" r="11" fill="${INK}"/><circle cx="67" cy="55" r="3.5" fill="#fff"/><path d="M38 86 Q60 98 82 86" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M46 89 L48 96 L52 91" fill="#fff" stroke="${INK}" stroke-width="2"/>`;
  }
  return '';
}

export function avatarSVG(i, color, opts = {}) {
  i = ((i | 0) % 16 + 16) % 16;
  const c = typeof color === 'number' ? COLORS[color % 16] : color;
  const id = 'g' + i + (c || '').replace('#', '') + (opts.dead ? 'd' : '');
  const fill = opts.dead ? '#3a3552' : `url(#${id})`;
  const glow = opts.flat ? '' : `<filter id="f${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feFlood flood-color="${c}" flood-opacity=".75"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  let inner = body(i, fill);
  // outline everything that is a body fill
  inner = inner.replace(/<([a-z]+)([^<>]*?) fill="([^"]*)"\/>/g, (m, tag, attrs, f) => f !== fill ? m
    : `<${tag}${attrs.replace(/ stroke(-width|-linejoin)?="[^"]*"/g, '')} fill="${f}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`);
  if (opts.dead) inner += `<path d="M36 50 L52 64 M52 50 L36 64 M68 50 L84 64 M84 50 L68 64" stroke="#ff4d4d" stroke-width="5" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -8 132 128"${opts.size ? ` width="${opts.size}" height="${opts.size}"` : ''}><defs><radialGradient id="${id}" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".18" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.35)}"/></radialGradient>${glow}</defs><g ${opts.flat ? '' : `filter="url(#f${id})"`}>${inner}</g></svg>`;
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}

const imgCache = new Map();
export function avatarImage(i, color, opts = {}) {
  const key = i + '|' + color + '|' + (opts.dead ? 1 : 0);
  if (imgCache.has(key)) return imgCache.get(key);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSVG(i, color, { ...opts, size: 256 }));
  imgCache.set(key, img);
  return img;
}
