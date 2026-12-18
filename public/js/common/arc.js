// The night's arc (drop 3): act cards, catch-up powers and remix badges, shared by the TV and the phones.
// Every picture here is hand-drawn SVG in the arcade sticker style (thick dark outline, flat neon fill).
import { GAMES, ICON } from './meta.js';

const OUT = '#140a2e';
const svg = (inner, vb = '0 0 100 100') => `<svg viewBox="${vb}" fill="none" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;

// A sleepy-happy sun for the warm-up.
export const SUN_SVG = (c = '#FFE600') => svg(`${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M50 50 L50 8" transform="rotate(${a} 50 50)" stroke="${OUT}" stroke-width="13"/><path d="M50 50 L50 10" transform="rotate(${a} 50 50)" stroke="#FF8A00" stroke-width="7"/>`).join('')}
  <circle cx="50" cy="50" r="27" fill="${c}" stroke="${OUT}" stroke-width="5"/><path d="M37 47 Q41 43 45 47 M55 47 Q59 43 63 47" stroke="${OUT}" stroke-width="4"/><path d="M42 57 Q50 64 58 57" stroke="${OUT}" stroke-width="4"/><circle cx="36" cy="56" r="4" fill="#FF2E88" opacity=".7"/><circle cx="64" cy="56" r="4" fill="#FF2E88" opacity=".7"/>`);
// A big grinning star for the main event.
export const STAR_SVG = (c = '#FF2E88') => svg(`<path d="M50 6 L61 36 L94 37 L68 57 L78 90 L50 71 L22 90 L32 57 L6 37 L39 36 Z" fill="${c}" stroke="${OUT}" stroke-width="5"/><path d="M41 47 L41 52 M59 47 L59 52" stroke="${OUT}" stroke-width="5"/><path d="M42 60 Q50 67 58 60" stroke="${OUT}" stroke-width="4"/><path d="M30 30 L22 22 M70 30 L78 22" stroke="#fff" stroke-width="4" opacity=".8"/>`);
// A trophy with a little face for the finale.
export const TROPHY_SVG = (c = '#FFE600') => svg(`<path d="M27 22 Q8 22 12 40 Q16 54 32 54" stroke="${OUT}" stroke-width="11"/><path d="M27 22 Q8 22 12 40 Q16 54 32 54" stroke="${c}" stroke-width="5"/><path d="M73 22 Q92 22 88 40 Q84 54 68 54" stroke="${OUT}" stroke-width="11"/><path d="M73 22 Q92 22 88 40 Q84 54 68 54" stroke="${c}" stroke-width="5"/>
  <path d="M24 12 L76 12 L72 46 Q66 64 50 64 Q34 64 28 46 Z" fill="${c}" stroke="${OUT}" stroke-width="5"/><rect x="42" y="63" width="16" height="14" fill="#FF8A00" stroke="${OUT}" stroke-width="5"/><rect x="28" y="76" width="44" height="14" rx="4" fill="#A259FF" stroke="${OUT}" stroke-width="5"/>
  <path d="M40 32 L40 37 M60 32 L60 37" stroke="${OUT}" stroke-width="5"/><path d="M43 45 Q50 51 57 45" stroke="${OUT}" stroke-width="4"/><path d="M33 20 L36 40" stroke="#fff" stroke-width="4" opacity=".7"/>`);
// Catch-up powers.
export const ROCKET_SVG = (c = '#FF8A00') => svg(`<path d="M36 74 Q30 92 22 96 Q40 94 46 80" fill="#FFE600" stroke="${OUT}" stroke-width="4"/><path d="M64 74 Q70 92 78 96 Q60 94 54 80" fill="#FFE600" stroke="${OUT}" stroke-width="4"/>
  <path d="M42 80 Q50 102 58 80 Z" fill="#FF4D4D" stroke="${OUT}" stroke-width="4"><animate attributeName="d" values="M42 80 Q50 102 58 80 Z;M42 80 Q50 94 58 80 Z;M42 80 Q50 102 58 80 Z" dur=".3s" repeatCount="indefinite"/></path>
  <path d="M50 4 Q74 26 70 74 L30 74 Q26 26 50 4 Z" fill="${c}" stroke="${OUT}" stroke-width="5"/><path d="M30 52 L16 70 L30 70 Z M70 52 L84 70 L70 70 Z" fill="#A259FF" stroke="${OUT}" stroke-width="5"/>
  <circle cx="50" cy="38" r="11" fill="#7FD4FF" stroke="${OUT}" stroke-width="5"/><path d="M45 34 Q48 31 51 33" stroke="#fff" stroke-width="3"/><path d="M40 16 Q44 12 48 11" stroke="#fff" stroke-width="4" opacity=".7"/>`);
export const PICKPOCKET_SVG = (c = '#B6FF00') => svg(`<circle cx="68" cy="66" r="20" fill="#FFD400" stroke="${OUT}" stroke-width="5"/><path d="M68 56 L68 76 M62 60 Q68 56 73 60 Q74 66 68 66 Q62 66 63 72 Q68 76 74 72" stroke="${OUT}" stroke-width="3.5"/>
  <path d="M10 40 Q12 22 30 20 L46 18 Q56 18 58 26 Q60 34 50 36 L42 37 Q60 36 66 44 Q68 52 60 52 L40 54 Q22 58 14 52 Z" fill="${c}" stroke="${OUT}" stroke-width="5"/>
  <path d="M44 26 L52 26 M40 44 L56 44" stroke="${OUT}" stroke-width="3.5" opacity=".6"/><path d="M84 30 L92 22 M88 42 L98 40 M78 20 L80 10" stroke="#FFE600" stroke-width="4"/>`);
export const SNEAKER_SVG = (c = '#00E5FF') => svg(`<path d="M4 40 L22 40 M2 54 L18 54 M8 68 L22 68" stroke="#fff" stroke-width="5" opacity=".75"/>
  <path d="M28 30 Q40 30 46 40 L60 48 Q86 52 92 62 Q96 74 86 76 L32 76 Q24 76 24 68 Z" fill="${c}" stroke="${OUT}" stroke-width="5"/>
  <path d="M24 70 L94 70" stroke="${OUT}" stroke-width="5"/><path d="M26 76 L92 76 Q96 84 86 86 L32 86 Q24 86 26 76 Z" fill="#fff" stroke="${OUT}" stroke-width="5"/>
  <path d="M44 44 L50 38 M50 48 L56 42 M56 52 L62 46" stroke="#fff" stroke-width="4"/><circle cx="36" cy="52" r="5" fill="#FF2E88" stroke="${OUT}" stroke-width="3"/>`);
// A spinning record with a twist arrow, for remixes.
export const REMIX_SVG = (c = '#FF2E88') => svg(`<circle cx="50" cy="50" r="40" fill="#1d1238" stroke="${OUT}" stroke-width="5"/><circle cx="50" cy="50" r="31" stroke="#ffffff22" stroke-width="2"/><circle cx="50" cy="50" r="23" stroke="#ffffff22" stroke-width="2"/>
  <circle cx="50" cy="50" r="14" fill="${c}" stroke="${OUT}" stroke-width="4"/><circle cx="50" cy="50" r="3.5" fill="${OUT}"/>
  <path d="M20 24 Q50 2 82 22" stroke="${OUT}" stroke-width="10"/><path d="M20 24 Q50 2 82 22" stroke="#FFE600" stroke-width="5"/><path d="M76 10 L84 23 L70 27" stroke="${OUT}" stroke-width="10"/><path d="M76 10 L84 23 L70 27" stroke="#FFE600" stroke-width="5"/>`);
// A starburst sticker with the multiplier on it.
export const BURST_SVG = (text = 'x2', c = '#FFE600', ink = OUT) => {
  const pts = []; for (let i = 0; i < 24; i++) { const r = i % 2 ? 37 : 48, a = (i / 24) * Math.PI * 2; pts.push(`${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`); }
  return svg(`<polygon points="${pts.join(' ')}" fill="${c}" stroke="${OUT}" stroke-width="4"/><text x="50" y="${text.length > 2 ? 59 : 62}" text-anchor="middle" font-family="Bungee" font-size="${text.length > 2 ? 26 : 34}" fill="${ink}">${text}</text>`);
};

export const ACT = {
  warm: { n: 'ACT 1', name: 'WARM-UP', c1: '#00E5FF', c2: '#B6FF00', line: 'Stretch those thumbs. Normal points.', short: 'NORMAL POINTS', icon: SUN_SVG },
  main: { n: 'ACT 2', name: 'MAIN EVENT', c1: '#FF2E88', c2: '#FFE600', line: 'Every point counts DOUBLE.', short: 'DOUBLE POINTS', icon: STAR_SVG },
  finale: { n: 'ACT 3', name: 'FINALE', c1: '#FFE600', c2: '#FF8A00', line: 'One last game. Double points. Underdogs get powers.', short: 'DOUBLE POINTS · POWERS', icon: TROPHY_SVG },
};
export const POWER = {
  rocket: { name: 'ROCKET', c: '#FF8A00', icon: ROCKET_SVG, line: (r) => `Your finale points count x${r.rocket || 3}` },
  pickpocket: { name: 'PICKPOCKET', c: '#B6FF00', icon: PICKPOCKET_SVG, line: (r, leader) => `Beat ${leader || 'the leader'} in the finale and pinch ${r.pickpocket || 250} of their points` },
  headstart: { name: 'HEAD START', c: '#00E5FF', icon: SNEAKER_SVG, line: (r) => `+${r.headstart || 200} points, right now` },
};
// A small pictogram for a game (strip slots). New games without an entry fall back to their first "how" icon.
const GAME_ICON = { scribble: 'pen', tug: 'rope', zoomies: 'flag', boom: 'bomb' };
export function gameIcon(id, c) {
  const g = GAMES[id]; if (!g) return '';
  const k = GAME_ICON[id] || (g.how && g.how[0] && g.how[0][0]);
  return ICON[k] ? ICON[k](c || g.c1) : `<b>${(g.name || '?')[0]}</b>`;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
