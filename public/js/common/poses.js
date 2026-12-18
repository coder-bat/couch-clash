// FREEZE! poses: one little stick figure per pose, shared by the TV (canvas) and the phones (SVG).
// The ids match lib/games/freeze.js. A figure lives in a 100 x 130 box, facing out of the screen.
// Limb angles are in degrees: 0 points straight down, 90 to screen right, 180 straight up, -90 to screen left.
const SH = [50, 42]; // shoulders
const HIP = [50, 76];
const UP = 21, LOW = 19, THIGH = 25, SHIN = 25;
const STAND = { lleg: [-7, -3], rleg: [7, 3] };
const P = {
  hero: { larm: [-40, 40], rarm: [40, -40], lleg: [-13, -9], rleg: [13, 9], mouth: 'grin' },
  liberty: { larm: [-25, 40], rarm: [172, 176], torch: 'r' },
  flex: { larm: [-92, 178], rarm: [92, -178], lleg: [-13, -12], rleg: [13, 12], mouth: 'grin' },
  shock: { larm: [-120, 105], rarm: [120, -105], mouth: 'o' },
  robot: { larm: [-90, 0], rarm: [90, 180], mouth: 'flat' },
  star: { larm: [-125, -125], rarm: [125, 125], lleg: [-28, -28], rleg: [28, 28], mouth: 'grin' },
  disco: { larm: [-40, 40], rarm: [148, 150], lleg: [-6, -6], rleg: [28, -4] },
  teapot: { larm: [-40, 40], rarm: [100, 150] },
  dab: { larm: [150, 118], rarm: [124, 124], head: [6, 5] },
  surf: { larm: [-96, -84], rarm: [96, 84], lleg: [-32, 12], rleg: [32, -12], hip: 6 },
  flamingo: { larm: [-96, -96], rarm: [96, 96], lleg: [-3, -3], rleg: [62, -24] },
  plane: { larm: [-100, -100], rarm: [80, 80], lleg: [-4, -4], rleg: [74, 82], tilt: 8 },
  ballet: { larm: [-150, 150], rarm: [150, -150], lleg: [-4, -4], rleg: [42, -48] },
  karate: { larm: [-60, 165], rarm: [62, -160], lleg: [-6, -6], rleg: [104, 4] },
  tree: { larm: [-172, 176], rarm: [172, -176], lleg: [-3, -3], rleg: [66, -62] },
  runner: { larm: [-40, 150], rarm: [35, -25], lleg: [-5, -2], rleg: [72, 6] },
  free: { larm: [-128, -150], rarm: [118, 150], lleg: [-20, -24], rleg: [16, 4], mouth: 'grin', sparkle: true },
};
const dir = (a) => [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)];
// The figure's lines: [x1, y1, x2, y2] in the 100 x 130 box, plus its head and extras.
export function poseGeo(id) {
  const p = { ...STAND, ...(P[id] || P.free) };
  const hipY = HIP[1] + (p.hip || 0), tilt = p.tilt || 0;
  const sh = [SH[0] + tilt * 0.5, SH[1] + (p.hip || 0) * 0.5], hip = [HIP[0], hipY];
  const lsh = [sh[0] - 9, sh[1]], rsh = [sh[0] + 9, sh[1]], lhip = [hip[0] - 4, hip[1]], rhip = [hip[0] + 4, hip[1]];
  const segs = [[sh[0], sh[1] - 4, hip[0], hip[1]], [lsh[0], lsh[1], rsh[0], rsh[1]], [lhip[0], lhip[1], rhip[0], rhip[1]]];
  const limb = (o, a, l1, l2) => { const d1 = dir(a[0]), m = [o[0] + d1[0] * l1, o[1] + d1[1] * l1]; const d2 = dir(a[1]), e = [m[0] + d2[0] * l2, m[1] + d2[1] * l2]; segs.push([o[0], o[1], m[0], m[1]], [m[0], m[1], e[0], e[1]]); return e; };
  const hands = [limb(lsh, p.larm || [-15, -10], UP, LOW), limb(rsh, p.rarm || [15, 10], UP, LOW)];
  limb(lhip, p.lleg, THIGH, SHIN); limb(rhip, p.rleg, THIGH, SHIN);
  const hd = p.head || [0, 0];
  return { segs, head: [sh[0] + hd[0] + tilt * 0.4, 22 + hd[1] + (p.hip || 0) * 0.5, 13], hands, torch: p.torch ? hands[1] : null, mouth: p.mouth || 'smile', sparkle: !!p.sparkle };
}
// SVG markup, for the phone. c: line colour, ink: outline colour.
export function poseSVG(id, c = '#fff', ink = '#140a2e') {
  const g = poseGeo(id);
  const line = (w, col) => g.segs.map(([a, b, d, e]) => `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${d.toFixed(1)}" y2="${e.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
  const [hx, hy, hr] = g.head;
  const face = g.mouth === 'o' ? `<ellipse cx="${hx}" cy="${hy + 5}" rx="3" ry="4" fill="${ink}"/>` : g.mouth === 'flat' ? `<path d="M${hx - 5} ${hy + 5} L${hx + 5} ${hy + 5}" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>` : `<path d="M${hx - 5} ${hy + 3} Q${hx} ${hy + (g.mouth === 'grin' ? 10 : 8)} ${hx + 5} ${hy + 3}" stroke="${ink}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  const torch = g.torch ? `<path d="M${g.torch[0]} ${g.torch[1] - 18} Q${g.torch[0] + 7} ${g.torch[1] - 8} ${g.torch[0]} ${g.torch[1] - 2} Q${g.torch[0] - 7} ${g.torch[1] - 8} ${g.torch[0]} ${g.torch[1] - 18} Z" fill="#FFB000" stroke="${ink}" stroke-width="2.5"/>` : '';
  const spark = g.sparkle ? [[14, 18, 6], [88, 30, 5], [84, 104, 4], [16, 96, 5]].map(([x, y, r]) => `<path d="M${x} ${y - r * 2} L${x + r * 0.5} ${y - r * 0.5} L${x + r * 2} ${y} L${x + r * 0.5} ${y + r * 0.5} L${x} ${y + r * 2} L${x - r * 0.5} ${y + r * 0.5} L${x - r * 2} ${y} L${x - r * 0.5} ${y - r * 0.5} Z" fill="#FFE600"/>`).join('') : '';
  return `<svg viewBox="-8 -22 116 158" class="pose">${spark}${line(15, ink)}${line(9, c)}<circle cx="${hx}" cy="${hy}" r="${hr + 3}" fill="${ink}"/><circle cx="${hx}" cy="${hy}" r="${hr}" fill="${c}"/><circle cx="${hx - 4.5}" cy="${hy - 2}" r="2" fill="${ink}"/><circle cx="${hx + 4.5}" cy="${hy - 2}" r="2" fill="${ink}"/>${face}${torch}</svg>`;
}
// Canvas drawing, for the TV: the figure centred on (cx, cy), s pixels per unit.
export function drawPose(x, id, cx, cy, s, c = '#fff', ink = '#140a2e', glow = null) {
  const g = poseGeo(id);
  x.save(); x.translate(cx - 50 * s, cy - 65 * s); x.scale(s, s); x.lineCap = 'round'; x.lineJoin = 'round';
  if (g.sparkle) { x.fillStyle = '#FFE600'; for (const [px, py, r] of [[14, 18, 6], [88, 30, 5], [84, 104, 4], [16, 96, 5]]) { x.beginPath(); x.moveTo(px, py - r * 2); x.lineTo(px + r * 0.5, py - r * 0.5); x.lineTo(px + r * 2, py); x.lineTo(px + r * 0.5, py + r * 0.5); x.lineTo(px, py + r * 2); x.lineTo(px - r * 0.5, py + r * 0.5); x.lineTo(px - r * 2, py); x.lineTo(px - r * 0.5, py - r * 0.5); x.closePath(); x.fill(); } }
  const stroke = (w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (const [a, b, d, e] of g.segs) { x.moveTo(a, b); x.lineTo(d, e); } x.stroke(); };
  if (glow) { x.shadowColor = glow; x.shadowBlur = 24 / s; }
  stroke(15, ink); x.shadowBlur = 0; stroke(9, c);
  const [hx, hy, hr] = g.head;
  x.fillStyle = ink; x.beginPath(); x.arc(hx, hy, hr + 3, 0, 7); x.fill();
  x.fillStyle = c; x.beginPath(); x.arc(hx, hy, hr, 0, 7); x.fill();
  x.fillStyle = ink; x.beginPath(); x.arc(hx - 4.5, hy - 2, 2, 0, 7); x.arc(hx + 4.5, hy - 2, 2, 0, 7); x.fill();
  x.strokeStyle = ink; x.lineWidth = 2.5;
  if (g.mouth === 'o') { x.beginPath(); x.ellipse(hx, hy + 5, 3, 4, 0, 0, 7); x.fill(); }
  else if (g.mouth === 'flat') { x.beginPath(); x.moveTo(hx - 5, hy + 5); x.lineTo(hx + 5, hy + 5); x.stroke(); }
  else { x.beginPath(); x.moveTo(hx - 5, hy + 3); x.quadraticCurveTo(hx, hy + (g.mouth === 'grin' ? 10 : 8), hx + 5, hy + 3); x.stroke(); }
  if (g.torch) { const [tx, ty] = g.torch; x.fillStyle = '#FFB000'; x.beginPath(); x.moveTo(tx, ty - 18); x.quadraticCurveTo(tx + 7, ty - 8, tx, ty - 2); x.quadraticCurveTo(tx - 7, ty - 8, tx, ty - 18); x.closePath(); x.fill(); x.stroke(); }
  x.restore();
}
export const POSE_IDS = Object.keys(P);
