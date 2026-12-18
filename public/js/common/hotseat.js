// Hot Seat shared art and words (TV and phone agree on these). Hand-drawn SVG, no emoji.
// The hot seat's only way to answer back while the room grills them.
export const HS_REACTS = [['NO COMMENT', '#00E5FF'], ['MAYBE…', '#FFE600'], ['PFFT', '#FF8A00'], ['OBVIOUSLY', '#B6FF00'], ['HOW DARE YOU', '#FF2E88'], ['NEXT QUESTION', '#A259FF']];
// What the rest of the room (and the gallery) can throw at the screen.
export const HS_HECKLES = [['SUS', '#FF8A00'], ['LIAR!', '#FF4D4D'], ['NO WAY', '#00E5FF'], ['TELL US', '#FFE600'], ['OOOH', '#FF66F5'], ['I KNEW IT', '#B6FF00']];

const INK = '#140a2e';
const DEFS = (id) => `<defs>
  <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5fa8"/><stop offset=".55" stop-color="#d81b6a"/><stop offset="1" stop-color="#7a0b3c"/></linearGradient>
  <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff86bf"/><stop offset="1" stop-color="#c0145c"/></linearGradient>
  <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset=".5" stop-color="#ffc21a"/><stop offset="1" stop-color="#b8740a"/></linearGradient>
  <radialGradient id="${id}s" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>`;
// The armchair in two layers so a critter can sit between them: the back and seat behind, the arms
// and skirt in front. viewBox 0 0 400 360.
export function chairBack(id = 'hsc') {
  const tufts = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - (r % 2); c++) {
    const x = 128 + c * 48 + (r % 2) * 24, y = 82 + r * 38;
    tufts.push(`<path d="M${x - 16} ${y} L${x} ${y - 14} L${x + 16} ${y} L${x} ${y + 14} Z" fill="none" stroke="#7a0b3c" stroke-width="3" opacity=".55"/><circle cx="${x}" cy="${y}" r="5.5" fill="url(#${id}g)" stroke="${INK}" stroke-width="2.5"/>`);
  }
  return `<svg viewBox="0 0 400 360" class="hs-chairb">${DEFS(id)}
    <path d="M70 236 Q52 46 200 30 Q348 46 330 236 Z" fill="url(#${id}v)" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M70 236 Q52 46 200 30 Q348 46 330 236" fill="none" stroke="#ff9ad0" stroke-width="4" opacity=".9"/>
    <path d="M104 64 Q150 40 200 40" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".35"/>
    ${tufts.join('')}
    <rect x="78" y="212" width="244" height="58" rx="28" fill="url(#${id}c)" stroke="${INK}" stroke-width="9"/>
    <path d="M104 226 Q200 212 296 226" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/></svg>`;
}
export function chairFront(id = 'hsc') {
  const k = id + 'f';
  const arm = (flip) => `<g${flip ? ' transform="translate(400 0) scale(-1 1)"' : ''}>
    <rect x="40" y="296" width="22" height="40" rx="6" fill="url(#${k}g)" stroke="${INK}" stroke-width="6"/>
    <path d="M26 196 Q20 156 60 152 Q102 150 104 192 L104 300 L36 300 Q24 300 26 286 Z" fill="url(#${k}v)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <ellipse cx="64" cy="176" rx="40" ry="26" fill="url(#${k}c)" stroke="${INK}" stroke-width="8"/>
    <path d="M40 168 Q60 156 84 164" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/>
    <circle cx="64" cy="178" r="8" fill="url(#${k}g)" stroke="${INK}" stroke-width="3"/></g>`;
  return `<svg viewBox="0 0 400 360" class="hs-chairf">${DEFS(k)}
    <rect x="58" y="256" width="284" height="56" rx="16" fill="url(#${k}v)" stroke="${INK}" stroke-width="9"/>
    <path d="M80 272 L320 272" stroke="#ffc21a" stroke-width="5" stroke-dasharray="2 14" stroke-linecap="round"/>
    ${arm(false)}${arm(true)}</svg>`;
}
// Little padlock for locked guesses.
export const PADLOCK = (c = '#FFE600') => `<svg viewBox="0 0 64 72"><path d="M16 32 V22 Q16 6 32 6 Q48 6 48 22 V32" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M16 32 V22 Q16 6 32 6 Q48 6 48 22 V32" fill="none" stroke="#e8f4ff" stroke-width="6" stroke-linecap="round"/><rect x="6" y="30" width="52" height="38" rx="10" fill="${c}" stroke="${INK}" stroke-width="5"/><circle cx="32" cy="46" r="5" fill="${INK}"/><path d="M32 48 L32 58" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></svg>`;
// A stage spotlight can, for the phone's "you're in the hot seat" moment.
export const LAMP = `<svg viewBox="0 0 120 120"><path d="M30 18 L90 18 L80 62 L40 62 Z" fill="#2b1a5e" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="60" cy="62" rx="22" ry="8" fill="#fff6c8" stroke="${INK}" stroke-width="5"/><path d="M60 6 L60 18" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M38 72 L14 114 M60 74 L60 116 M82 72 L106 114" stroke="#fff6c8" stroke-width="5" stroke-linecap="round" opacity=".8"/></svg>`;
// Megaphone for "grill them out loud".
export const HORN = (c = '#FF2E88') => `<svg viewBox="0 0 120 100"><path d="M14 38 L50 34 L96 10 L96 90 L50 66 L14 62 Z" fill="${c}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M26 64 L34 90 L50 90 L44 66" fill="${c}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M104 34 Q112 50 104 66" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M110 20 Q124 50 110 80" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/><path d="M58 30 L58 70" stroke="#fff" stroke-width="5" opacity=".4" stroke-linecap="round"/></svg>`;
// Loads the game's stylesheet once (kept out of the shared CSS files).
export function hsStyles() {
  if (document.getElementById('hs-css')) return;
  const l = document.createElement('link'); l.id = 'hs-css'; l.rel = 'stylesheet'; l.href = 'css/hotseat.css';
  document.head.appendChild(l);
}
