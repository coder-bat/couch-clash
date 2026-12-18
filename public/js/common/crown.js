// Hand-drawn bits shared by the TV and phones: the leader's crown and the two Tug Wars team crests.
const INK = '#140a2e';

// The night's leader wears this. Gold, three gems, a little shine.
export const CROWN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><defs><linearGradient id="ccCrownGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6a8"/><stop offset=".45" stop-color="#ffd400"/><stop offset="1" stop-color="#ff9f1a"/></linearGradient></defs>
<path d="M14 76 L8 22 L36 46 L60 8 L84 46 L112 22 L106 76 Z" fill="url(#ccCrownGold)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<rect x="12" y="68" width="96" height="16" rx="6" fill="#ffb800" stroke="${INK}" stroke-width="6"/>
<circle cx="60" cy="56" r="9" fill="#ff2e88" stroke="${INK}" stroke-width="4"/><circle cx="32" cy="60" r="6" fill="#00e5ff" stroke="${INK}" stroke-width="4"/><circle cx="88" cy="60" r="6" fill="#b6ff00" stroke="${INK}" stroke-width="4"/>
<circle cx="8" cy="20" r="6" fill="#fff6a8" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="7" r="7" fill="#fff6a8" stroke="${INK}" stroke-width="4"/><circle cx="112" cy="20" r="6" fill="#fff6a8" stroke="${INK}" stroke-width="4"/>
<path d="M24 40 L28 62" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/></svg>`;

// Team crests: VOLT is a lightning bolt, BLAZE a flame. Same chunky outline style as the critters.
export const CREST = [
  (c = '#00E5FF') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140"><path d="M70 4 L18 80 L54 80 L40 136 L102 52 L64 52 L84 4 Z" fill="${c}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M66 18 L36 68" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/></svg>`,
  (c = '#FF2E88') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140"><path d="M60 4 C70 34 104 46 104 88 C104 118 84 136 60 136 C36 136 16 118 16 88 C16 64 30 54 36 36 C44 52 50 56 54 58 C54 38 52 22 60 4 Z" fill="${c}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M60 72 C68 88 80 92 80 108 C80 122 70 128 60 128 C50 128 40 122 40 108 C40 98 48 92 52 84 C54 92 58 94 60 72 Z" fill="#ffe600" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></svg>`,
];

const cache = new Map();
function img(key, svg) {
  if (cache.has(key)) return cache.get(key);
  const im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  cache.set(key, im);
  return im;
}
export const crownImage = () => img('crown', CROWN_SVG);
export const crestImage = (t, c) => img('crest' + t + c, CREST[t](c));

// Draw the crown sitting on a critter whose head top is at (x, y) and whose width is w.
export function drawCrown(x, cx, top, w, t = 0) {
  const im = crownImage(); if (!im.complete || !im.naturalWidth) return;
  const cw = w * 0.62, ch = cw * 0.75, bob = Math.sin(t * 3) * 3;
  x.save(); x.translate(cx, top - ch * 0.35 + bob); x.rotate(-0.12 + Math.sin(t * 2) * 0.04);
  x.shadowColor = '#ffe600'; x.shadowBlur = 22;
  x.drawImage(im, -cw / 2, -ch / 2, cw, ch);
  x.restore();
}
