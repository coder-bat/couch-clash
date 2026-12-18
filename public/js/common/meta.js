// Game catalogue + hand-drawn neon pictograms (no stock icon sets).
export const GAMES = {
  scribble: { name: 'SCRIBBLE SHOWDOWN', lines: ['SCRIBBLE', 'SHOWDOWN'], c1: '#FFE600', c2: '#FF2E88', music: 'scribble', tag: 'One artist draws. Thirteen detectives race to guess.',
    how: [['pen', 'The artist secretly gets a word and draws it on their phone'], ['eye', 'Shout your guess! The artist taps whoever says it first'], ['type', 'Final round: one of you is a Fake Artist. Spot them']] },
  tug: { name: 'TUG WARS', lines: ['TUG', 'WARS'], c1: '#00E5FF', c2: '#FF2E88', music: 'tug', tag: 'Team Volt vs Team Blaze. One glowing rope. Tap for your life.',
    how: [['team', 'You get split into two teams of seven'], ['tap', 'Hammer your button as fast as you can'], ['rope', 'Drag the rope over your line. Best of three']] },
  zoomies: { name: 'ZOOMIES', lines: ['ZOOMIES'], c1: '#B6FF00', c2: '#FF8A00', music: 'zoomies', tag: 'Fourteen pups. One track. Absolute chaos.',
    how: [['swipe', 'Tap to run. Swipe up (or hit JUMP) to clear hurdles and grab bones'], ['eye', 'Squirrel on the TV? Freeze! Tap and your dog runs after it'], ['flag', 'Three bones give you the zoomies. Two races, then the podium']] },
  boom: { name: 'TICK TICK BOOM', lines: ['TICK TICK', 'BOOM'], c1: '#FF4D4D', c2: '#FFB000', music: 'boom', tag: 'Name a thing to pass the bomb. Don’t be holding it.',
    how: [['bomb', 'Get the bomb? Shout out a thing that fits the category'], ['eye', 'A judge says YES and you throw it on (or type it)'], ['boom', 'Holding it when it blows? You’re out, so snip their fuses']] },
  quickdraw: { name: 'QUICK DRAW', lines: ['QUICK', 'DRAW'], c1: '#FFB000', c2: '#FF2E88', music: 'quickdraw', tag: 'Two critters. One sunset. Don’t blink.',
    how: [['holster', 'Your duel? Phone down by your side, thumb on the screen. That’s your holster'], ['draw', 'The TV yells DRAW: lift and slam the screen. Too early is a misfire'], ['chips', 'Not dueling? Bet chips on who wins, then scream for them']] },
  freeze: { name: 'FREEZE!', lines: ['FREEZE!'], c1: '#7FF3FF', c2: '#FF66F5', music: 'freeze', tag: 'Dance till the music dies. Then don’t move a muscle.',
    how: [['fzbeat', 'Music on: dance! Tap your phone to the beat'], ['fzhold', 'Music stops? Thumb down and hold dead still till it’s back'], ['fzice', 'Wobble or freeze too late and you’re ice. Then tempt the rest']] },
  hotseat: { name: 'HOT SEAT', lines: ['HOT', 'SEAT'], c1: '#FF5FA8', c2: '#FFB000', music: 'hotseat', tag: 'One of you spills. The rest of you guess.',
    how: [['chair', 'Someone takes the hot seat and secretly sets a dial about themselves'], ['talk', 'Grill them out loud! They can only answer with buttons'], ['dial', 'Lock your guess. Closest scores, dead on scores big']] },
};
export const ORDER = ['scribble', 'tug', 'zoomies', 'boom', 'quickdraw', 'freeze', 'hotseat'];

const S = (c, inner) => `<svg viewBox="0 0 100 100" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 6px ${c})">${inner}</svg>`;
export const ICON = {
  pen: (c) => S(c, `<path d="M20 80 L28 58 L66 20 L80 34 L42 72 Z"/><path d="M60 26 L74 40"/><path d="M20 80 L36 76"/><path d="M50 86 Q62 74 74 84 T92 80" stroke-dasharray="2 8"/>`),
  eye: (c) => S(c, `<path d="M8 50 Q50 10 92 50 Q50 90 8 50 Z"/><circle cx="50" cy="50" r="14"/><circle cx="56" cy="44" r="3" fill="${c}"/>`),
  type: (c) => S(c, `<rect x="10" y="26" width="80" height="48" rx="10"/><path d="M22 50 L40 50"/><path d="M48 40 L48 60"><animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite"/></path><path d="M60 62 L80 62"/>`),
  team: (c) => S(c, `<circle cx="30" cy="36" r="12"/><path d="M12 74 Q30 50 48 74"/><circle cx="70" cy="36" r="12" stroke="#FF2E88"/><path d="M52 74 Q70 50 88 74" stroke="#FF2E88"/><path d="M50 20 L50 86" stroke-dasharray="4 6" stroke="#fff"/>`),
  tap: (c) => S(c, `<path d="M42 84 L36 52 Q34 44 42 44 Q48 44 48 52 L48 30 Q48 22 56 22 Q62 22 62 30 L62 50 L74 52 Q84 54 82 64 L78 84"/><circle cx="55" cy="22" r="18" opacity=".5"><animate attributeName="r" values="10;24;10" dur="1.1s" repeatCount="indefinite"/></circle>`),
  rope: (c) => S(c, `<path d="M6 50 Q28 44 50 50 Q72 56 94 50"/><path d="M50 30 L50 70" stroke="#FFE600"/><circle cx="50" cy="50" r="6" fill="${c}"/><path d="M14 36 L6 50 L14 64 M86 36 L94 50 L86 64"/>`),
  swipe: (c) => S(c, `<path d="M50 86 L50 22"/><path d="M34 38 L50 22 L66 38"/><path d="M30 70 Q50 56 70 70" opacity=".6"/><path d="M20 86 L32 74 L44 80 L56 66 L68 72 L80 62" stroke="#FFB000"/>`),
  flag: (c) => S(c, `<path d="M26 90 L26 12"/><path d="M26 14 L80 14 L80 52 L26 52"/><path d="M26 14 h13.5 v9.5 h-13.5z M53 14 h13.5 v9.5 h-13.5z M39.5 23.5 h13.5 v9.5 h-13.5z M66.5 23.5 h13.5 v9.5 h-13.5z M26 33 h13.5 v9.5 h-13.5z M53 33 h13.5 v9.5 h-13.5z M39.5 42.5 h13.5 v9.5 h-13.5z M66.5 42.5 h13.5 v9.5 h-13.5z" fill="${c}" stroke-width="0"/>`),
  bomb: (c) => S(c, `<circle cx="44" cy="58" r="28"/><path d="M60 34 L68 26"/><path d="M68 26 Q76 14 86 18" stroke="#FFB000"/><circle cx="88" cy="16" r="4" fill="#FFE600" stroke="#FFE600"><animate attributeName="r" values="2;6;2" dur=".5s" repeatCount="indefinite"/></circle><path d="M32 46 Q36 40 42 40" stroke="#fff"/>`),
  boom: (c) => S(c, `<path d="M50 8 L58 34 L84 20 L68 44 L94 54 L66 62 L76 90 L52 72 L34 94 L36 66 L8 64 L30 48 L14 24 L40 34 Z"/><circle cx="50" cy="52" r="8" fill="${c}"/>`),
  // Quick Draw: a phone held low with a thumb on it, a toy gun popping its BANG flag, a stack of bet chips.
  holster: (c) => S(c, `<rect x="30" y="14" width="40" height="72" rx="9"/><path d="M42 22 L58 22" opacity=".6"/><circle cx="50" cy="58" r="11" stroke="#B6FF00"><animate attributeName="r" values="9;14;9" dur="1.2s" repeatCount="indefinite"/></circle><path d="M76 62 Q86 56 88 44 Q90 34 82 34 Q76 34 76 44 L76 52" stroke="#fff"/><path d="M14 92 L86 92" stroke-dasharray="3 7" opacity=".6"/>`),
  draw: (c) => S(c, `<path d="M12 40 L58 40 L58 54 L36 54 L30 74 L16 74 L20 54 L12 54 Z"/><path d="M58 44 L66 44" /><path d="M66 46 L74 30" stroke="#fff"/><rect x="70" y="10" width="26" height="22" rx="3" stroke="#FF4D4D"/><path d="M76 16 L76 26 M82 16 L82 26 M88 16 L88 26" stroke="#FF4D4D" stroke-width="3"/><path d="M36 54 Q40 62 46 60" opacity=".6"/><path d="M4 34 L10 38 M6 46 L12 46" stroke="#FFE600"/>`),
  chips: (c) => S(c, `<ellipse cx="44" cy="72" rx="28" ry="9"/><path d="M16 72 L16 62 M72 72 L72 62"/><ellipse cx="44" cy="62" rx="28" ry="9" stroke="#FF2E88"/><path d="M16 62 L16 52 M72 62 L72 52" stroke="#FF2E88"/><ellipse cx="44" cy="52" rx="28" ry="9" stroke="#00E5FF"/><ellipse cx="44" cy="52" rx="12" ry="4" stroke="#00E5FF" stroke-dasharray="3 5"/><circle cx="80" cy="26" r="12" stroke="#FFE600"><animate attributeName="cy" values="30;20;30" dur="1s" repeatCount="indefinite"/></circle><path d="M80 20 L80 32" stroke="#FFE600" stroke-width="3"><animate attributeName="d" values="M80 24 L80 36;M80 14 L80 26;M80 24 L80 36" dur="1s" repeatCount="indefinite"/></path>`),
  // FREEZE!: a bouncing note over a beat, a thumb pinned under a freeze ring, a critter in an ice cube
  fzbeat: (c) => S(c, `<path d="M38 70 L38 18 L78 10 L78 60"/><ellipse cx="29" cy="72" rx="11" ry="8" fill="${c}"/><ellipse cx="69" cy="62" rx="11" ry="8" fill="${c}"/><path d="M38 30 L78 22"/><path d="M10 92 L22 92 M36 92 L48 92 M62 92 L74 92" stroke="#FF66F5"><animate attributeName="opacity" values="1;.25;1" dur=".5s" repeatCount="indefinite"/></path>`),
  fzhold: (c) => S(c, `<rect x="22" y="40" width="56" height="54" rx="10" stroke-dasharray="6 7"/><path d="M36 64 L36 30 Q36 20 46 20 Q56 20 56 30 L56 52 L68 54 Q78 56 76 66 L72 84 L40 84 Z" fill="#140a2e"/><path d="M50 8 L50 0 M14 22 L8 16 M86 22 L92 16" stroke="#fff"/><circle cx="46" cy="22" r="6" stroke="#FF66F5"><animate attributeName="r" values="6;14;6" dur="1.6s" repeatCount="indefinite"/></circle>`),
  fzice: (c) => S(c, `<rect x="16" y="20" width="68" height="66" rx="14" fill="${c}" fill-opacity=".18"/><path d="M26 32 L40 28 M26 42 L32 40" stroke="#fff"/><circle cx="42" cy="56" r="5" fill="${c}"/><circle cx="60" cy="56" r="5" fill="${c}"/><path d="M42 72 Q51 66 60 72"/><path d="M84 30 L94 22 M84 44 L96 44 M10 70 L16 64" stroke="#FF66F5"/>`),
  chair: (c) => S(c, `<path d="M24 58 Q20 14 50 12 Q80 14 76 58"/><path d="M28 50 L72 50"/><path d="M14 54 Q14 44 22 44 Q30 44 30 54 L30 76 L14 76 Z M86 54 Q86 44 78 44 Q70 44 70 54 L70 76 L86 76 Z"/><path d="M30 68 L70 68"/><path d="M20 76 L20 88 M80 76 L80 88" stroke="#FFE600"/><path d="M50 -4 L50 6" stroke="#FFE600"/><path d="M36 30 L50 22 L64 30" opacity=".5"/>`),
  talk: (c) => S(c, `<path d="M10 16 H62 Q68 16 68 22 V46 Q68 52 62 52 H32 L20 64 L22 52 H16 Q10 52 10 46 Z"/><path d="M34 26 Q34 21 39 21 Q44 21 44 26 Q44 30 39 32 L39 36" stroke-width="4"/><circle cx="39" cy="44" r="2.5" fill="${c}"/><path d="M48 58 H84 Q90 58 90 64 V80 Q90 86 84 86 H80 L82 96 L70 86 H54 Q48 86 48 80 Z" stroke="#FFE600"/><path d="M60 72 H78" stroke="#FFE600"/>`),
  dial: (c) => S(c, `<path d="M14 72 A38 38 0 1 1 86 72"/><path d="M50 72 L72 38" stroke="#FFE600"/><circle cx="50" cy="72" r="7" fill="${c}"/><path d="M20 50 L27 53 M30 30 L36 35 M50 22 L50 30 M70 30 L64 35 M80 50 L73 53" stroke-width="4"/><path d="M30 90 L70 90" opacity=".5"/>`),
  crown: (c = '#FFE600') => `<svg viewBox="0 0 100 70"><path d="M8 60 L14 18 L34 40 L50 6 L66 40 L86 18 L92 60 Z" fill="${c}" stroke="#140a2e" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="44" r="7" fill="#FF2E88" stroke="#140a2e" stroke-width="3"/></svg>`,
};

// Shared drawing kit for Scribble Showdown (phone and TV must agree).
export const INK = ['#16131f', '#ff2e88', '#ff4d4d', '#ff8a00', '#ffd400', '#22c55e', '#00b8ff', '#7c3aed', '#8b5a2b', '#fbf7ea'];
export const PAPER = '#fbf7ea';
export const BRUSH = [0.006, 0.013, 0.026, 0.055];
export const BOARD_ASPECT = 4 / 3;
// Tick Tick Boom crowd reactions (drawn as neon word bubbles, no emoji).
export const REACTS = [['HAHA', '#FFE600'], ['OOF', '#FF8A00'], ['RIP', '#A259FF'], ['GULP', '#00E5FF'], ['CLAP', '#B6FF00'], ['NOOO', '#FF2E88']];
// Zoomies pups: [name, coat, accent, ear (0 floppy, 1 pointy), size, spots]
export const DOGS = [
  ['CORGI', '#f0a04b', '#fff3e0', 1, 0.9, 0], ['DALMATIAN', '#f4f4f4', '#1b1b1b', 0, 1.05, 1], ['POODLE', '#f7d6e6', '#ff66b3', 0, 1, 0], ['PUG', '#e8c99a', '#3b2a1e', 0, 0.85, 0],
  ['HUSKY', '#cfd8e3', '#4a5a70', 1, 1.1, 0], ['DACHSHUND', '#a0522d', '#5c2a12', 0, 0.9, 0], ['BEAGLE', '#d9a066', '#ffffff', 0, 0.95, 1], ['SHIBA', '#ff9a3c', '#fff1dd', 1, 0.95, 0],
  ['LAB', '#f3d27a', '#c99b2e', 0, 1.1, 0], ['COLLIE', '#2d2d3a', '#ffffff', 1, 1.05, 1], ['CAVOODLE', '#d99a6c', '#8a5532', 0, 0.9, 0], ['GREYHOUND', '#9aa3b5', '#e8ecf5', 0, 1.15, 0],
  ['FRENCHIE', '#7d7d8c', '#e0e0ea', 1, 0.85, 0], ['KELPIE', '#5a3826', '#d98c4a', 1, 1, 0],
];
// Draws one pup facing right at (0,0) = paws on the ground. phase drives the legs.
export function drawDog(x, d, phase, opts = {}) {
  const [, coat, acc, ear, size, spots] = d; const s = 26 * size;
  x.save(); x.scale(size, size);
  const run = opts.still ? 0 : 1, legA = Math.sin(phase) * 0.7 * run, legB = Math.sin(phase + Math.PI) * 0.7 * run;
  x.lineCap = 'round'; x.strokeStyle = acc === '#ffffff' || acc === '#fff3e0' ? coat : acc; x.lineWidth = 6;
  const leg = (lx, a) => { x.beginPath(); x.moveTo(lx, -16); x.lineTo(lx + Math.sin(a) * 12, -2); x.stroke(); };
  leg(-14, legB); leg(12, legA);
  // tail
  x.strokeStyle = coat; x.lineWidth = 6; x.beginPath(); x.moveTo(-22, -26); x.quadraticCurveTo(-34, -40 + Math.sin(phase * 2) * 6, -30, -48); x.stroke();
  // body
  x.fillStyle = coat; x.strokeStyle = opts.glow || '#000'; x.lineWidth = 3;
  x.beginPath(); x.ellipse(0, -26, 26, 13, 0, 0, 7); x.fill(); if (opts.glow) { x.shadowColor = opts.glow; x.shadowBlur = 14; x.stroke(); x.shadowBlur = 0; }
  if (spots) { x.fillStyle = acc; [[-10, -30, 4], [4, -22, 3.5], [12, -32, 3]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }); }
  x.strokeStyle = acc === '#ffffff' || acc === '#fff3e0' ? coat : acc; x.lineWidth = 6;
  leg(-8, legA); leg(18, legB);
  // head
  x.fillStyle = coat; x.beginPath(); x.arc(26, -38, 12, 0, 7); x.fill();
  x.fillStyle = acc; x.beginPath(); x.ellipse(36, -34, 7, 5, 0, 0, 7); x.fill();
  x.fillStyle = '#111'; x.beginPath(); x.arc(42, -35, 2.6, 0, 7); x.fill();
  x.beginPath(); x.arc(29, -41, 2.4, 0, 7); x.fill();
  x.fillStyle = acc === '#ffffff' ? '#c8c8c8' : acc;
  x.beginPath(); if (ear) { x.moveTo(19, -46); x.lineTo(22, -60); x.lineTo(28, -48); } else { x.ellipse(19, -38, 5, 10, 0.3, 0, 7); } x.fill();
  if (opts.tongue) { x.fillStyle = '#ff5a8a'; x.beginPath(); x.ellipse(37, -27, 3, 5, 0, 0, 7); x.fill(); }
  x.restore();
  return s;
}

// Emotes players fire from their phone between games; the TV pops a bubble over their critter.
export const EMOTES = [['HI!', '#00E5FF'], ['LET’S GO', '#B6FF00'], ['HAHA', '#FFE600'], ['BOO', '#FF8A00'], ['GG', '#A259FF'], ['WOW', '#FF66F5'], ['OOF', '#FF4D4D'], ['DANCE', '#00FFA3']];
