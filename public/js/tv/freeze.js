// FREEZE! on the TV: musical statues, for real. Everyone gets up and dances while the penguin DJ plays.
// The music cuts, a pose card slams onto the screen and the whole room has to hold it. Then every phone
// votes on who moved; the most-voted dancer is zapped into an ice cube and floats up to the ICE JUDGES
// balcony, where they keep voting. The last few strike their best statue in a pose-off for the crown.
import { avatarImage, COLORS } from '../common/avatars.js';
import { drawCrown } from '../common/crown.js';
import { drawPose } from '../common/poses.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const W = 1920, H = 1080, CX = 960;
const FLOOR_Y = 440; // top edge of the dance floor
const ICE = '#7FF3FF', PINK = '#FF66F5', GOLD = '#FFE600', INK = '#0b0620';
const DISCO = ['#FF2E88', '#00E5FF', '#FFE600', '#B6FF00', '#A259FF', '#FF8A00', '#7FF3FF', '#FF66F5'];
const ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
const back = (k) => { k = Math.max(0, Math.min(1, k)); const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const lerp = (a, b, k) => a + (b - a) * k;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 'S'}`;

// Critters frozen solid: the avatar tinted icy, with a few frost cracks. Cached per avatar.
// Critters frozen solid: the avatar tinted icy, with a few frost cracks. Cached per avatar.
const frostCache = new Map();
function frosted(p) {
  const key = p.avatar + ':' + p.color;
  if (frostCache.has(key)) return frostCache.get(key);
  const img = avatarImage(p.avatar, COLORS[p.color % 16]);
  if (!img.complete || !img.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.drawImage(img, 0, 0, 256, 256);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, 'rgba(235,252,255,.72)'); g.addColorStop(0.5, 'rgba(140,225,255,.42)'); g.addColorStop(1, 'rgba(70,140,255,.5)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.lineCap = 'round';
  for (const [a, b, d] of [[70, 60, 1], [180, 90, -1], [120, 190, 1]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(a + 22 * d, b + 14); x.lineTo(a + 10 * d, b + 34); x.moveTo(a + 22 * d, b + 14); x.lineTo(a + 40 * d, b + 8); x.stroke(); }
  x.globalCompositeOperation = 'source-over';
  frostCache.set(key, c);
  return c;
}
function star(x, cx, cy, r, rot = 0) {
  x.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fill();
}
function snowflake(x, cx, cy, r, rot = 0) {
  x.save(); x.translate(cx, cy); x.rotate(rot); x.lineCap = 'round';
  for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r); x.moveTo(0, -r * 0.55); x.lineTo(-r * 0.25, -r * 0.8); x.moveTo(0, -r * 0.55); x.lineTo(r * 0.25, -r * 0.8); x.stroke(); }
  x.restore();
}


export default function freeze(ctx) {
  let el, x, st = {}, t = 0, lastSub = '', lastSec = -1, lastKey = '';
  let spots = [], pos = new Map(); // dancer id -> {x, y, sz, row, k}
  let bpm = 112, beat0 = 0, music = false, cutB = 0, lightsOff = 0, flash = 0;
  let renderT = 0;
  const zaps = [], hypes = new Map(), labels = [], leaving = new Set(); // leaving: iced, waiting for their zap
  let crewIds = [], crewPos = new Map();
  let poseNow = null, cardT = 0, voteT = 0, revealT = 0, tally = null, champId = null, doneIds = null, winT = 0, readyT = 0;
  const period = () => 60000 / bpm;
  const beatNow = () => (music ? (ctx.now() - beat0) / period() : cutB);
  const stillSub = () => st.sub === 'freeze' || st.sub === 'vote' || st.sub === 'reveal';

  // ---------- layout ----------
  function layout(ids) {
    if (ids.length === spots.length && ids.every((id, i) => spots[i] === id)) return;
    spots = ids.slice(); pos.clear();
    const n = spots.length, rows = n <= 6 ? 1 : n <= 11 ? 2 : 3;
    const ys = rows === 1 ? [780] : rows === 2 ? [640, 858] : [588, 748, 902];
    const szs = rows === 1 ? [220] : rows === 2 ? [165, 195] : [132, 156, 180];
    const per = [];
    for (let r = 0; r < rows; r++) per.push(Math.floor(n / rows) + (r >= rows - (n % rows) ? 1 : 0));
    let i = 0;
    for (let r = 0; r < rows; r++) {
      const cnt = per[r], y = ys[r], halfW = lerp(560, 860, (y - FLOOR_Y) / (H - FLOOR_Y));
      for (let c = 0; c < cnt; c++, i++) {
        const fx = cnt === 1 ? 0 : (c / (cnt - 1)) * 2 - 1;
        pos.set(spots[i], { x: CX + fx * halfW * (cnt <= 2 ? 0.5 : 0.92) + (r % 2 ? 30 : -30) * (rows > 1 ? 1 : 0), y, sz: szs[r], row: r, k: i % 4, ph: Math.floor(i / 4) % 4 });
      }
    }
  }
  function crewLayout(ids) {
    crewIds = ids.slice();
    crewPos.clear();
    const L = [], R = [];
    ids.forEach((id, i) => (i % 2 ? R : L).push(id));
    const place = (arr, side) => arr.forEach((id, j) => {
      const two = arr.length > 5, row = two ? j % 2 : 0, col = two ? Math.floor(j / 2) : j, cols = two ? Math.ceil(arr.length / 2) : arr.length;
      const span = Math.min(330, Math.max(0, cols - 1) * 66), x0 = side < 0 ? 270 : 1650;
      crewPos.set(id, { x: x0 + (cols > 1 ? (col / (cols - 1) - 0.5) * span : 0) + (row ? 33 : 0) * side * -1, y: 368 - row * 46, sz: 82 - row * 10, row });
    });
    place(L, -1); place(R, 1);
  }
  function hud(s) {
    const g = s.game || {}; st = g; if (!g.alive) return;
    layout(g.spots || g.alive);
    const cr = (g.crew || []).filter((id) => ctx.P(id));
    if (cr.join() !== crewIds.join()) crewLayout(cr);
    if (!music && g.music && g.sub === 'dance') startMusic(g.bpm, g.beat0); // joined mid-song
    bpm = g.bpm || bpm;
    if (g.pose) poseNow = g.pose;
    if (g.tally) tally = g.tally;
    const left = g.alive.length;
    const r = g.poseoff ? `<b>POSE-OFF</b> · ${left} FINALISTS` : `${g.round ? `ROUND ${g.round} OF ${g.maxRounds} · ` : ''}<b>${left}</b> DANCING`;
    const key = r;
    if (key !== lastKey) { lastKey = key; el.querySelector('.top').innerHTML = `<span class="t">FREEZE!</span><span class="r">${r}</span>`; }
    if (g.sub !== lastSub) {
      lastSub = g.sub;
      if (g.sub === 'ready') { readyT = 0; ctx.sound.play('whoosh'); }
      if (g.sub === 'dance' || g.sub === 'ready' || g.sub === 'final') { tally = null; champId = null; }
    }
  }
  function startMusic(b, at) {
    bpm = b || bpm; beat0 = at || ctx.now(); music = true; lightsOff = 0;
    const delay = Math.max(0, (beat0 - ctx.now()) / 1000);
    ctx.sound.groove('freeze', { bpm, at: delay });
  }
  function cutMusic() { cutB = (ctx.now() - beat0) / period(); music = false; ctx.sound.cut(); }
  // ---------- drawing ----------
  function drawRoom(b, dt) {
    // back wall
    const g = x.createLinearGradient(0, 0, 0, FLOOR_Y + 40);
    g.addColorStop(0, '#07031a'); g.addColorStop(1, music ? '#2a0f52' : '#0c1238');
    x.fillStyle = g; x.fillRect(0, 0, W, FLOOR_Y + 40);
    // acoustic panels
    x.globalAlpha = 0.35;
    for (let i = 0; i < 14; i++) { const px = i * 140 + 10; x.fillStyle = i % 2 ? '#1a0b3d' : '#140834'; x.fillRect(px, 130, 120, FLOOR_Y - 150); }
    x.globalAlpha = 1;
    // light beams from the ceiling (music on only)
    if (music && lightsOff <= 0) {
      x.save(); x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const ox = 160 + i * 320, a = Math.sin(t * (0.6 + i * 0.13) + i) * 0.55, len = 1200, w = 0.09;
        const col = DISCO[(((i + Math.floor(b / 4)) % DISCO.length) + DISCO.length) % DISCO.length]; // b runs negative for a beat before the music starts
        const gr = x.createLinearGradient(ox, 0, ox + Math.sin(a) * len, Math.cos(a) * len);
        gr.addColorStop(0, col + '55'); gr.addColorStop(1, col + '00');
        x.fillStyle = gr; x.beginPath(); x.moveTo(ox, -10);
        x.lineTo(ox + Math.sin(a - w) * len, Math.cos(a - w) * len); x.lineTo(ox + Math.sin(a + w) * len, Math.cos(a + w) * len); x.closePath(); x.fill();
      }
      x.restore();
    }
  }
  function drawFloor(b) {
    const rows = 7, cols = 10;
    const pulse = music ? Math.exp(-((b % 1 + 1) % 1) * 5) : 0;
    for (let r = 0; r < rows; r++) {
      const y0 = FLOOR_Y + (H - FLOOR_Y) * Math.pow(r / rows, 1.25), y1 = FLOOR_Y + (H - FLOOR_Y) * Math.pow((r + 1) / rows, 1.25);
      const hw0 = lerp(660, 1060, (y0 - FLOOR_Y) / (H - FLOOR_Y)), hw1 = lerp(660, 1060, (y1 - FLOOR_Y) / (H - FLOOR_Y));
      for (let c = 0; c < cols; c++) {
        const a0 = c / cols * 2 - 1, a1 = (c + 1) / cols * 2 - 1;
        let col = '#120a2c', glow = 0;
        if (music && lightsOff <= 0) {
          const beat = Math.floor(b), pat = (beat >> 2) % 3;
          const on = pat === 0 ? (r + c + beat) % 2 === 0 : pat === 1 ? (Math.abs(c - 4.5) + r + beat) % 3 < 1 : ((c * 7 + r * 3 + beat * 5) % 5) < 2;
          if (on) { col = DISCO[(((c + r * 3 + beat) % DISCO.length) + DISCO.length) % DISCO.length]; glow = 0.35 + pulse * 0.55; }
        } else if (!music) { col = '#0a1a3a'; glow = 0.25; }
        x.globalAlpha = glow ? glow : 1;
        x.fillStyle = col;
        x.beginPath(); x.moveTo(CX + a0 * hw0 + 2, y0 + 2); x.lineTo(CX + a1 * hw0 - 2, y0 + 2); x.lineTo(CX + a1 * hw1 - 2, y1 - 2); x.lineTo(CX + a0 * hw1 + 2, y1 - 2); x.closePath(); x.fill();
        x.globalAlpha = 1;
      }
    }
    // floor edge glow
    x.strokeStyle = music ? PINK : ICE; x.lineWidth = 4; x.shadowColor = x.strokeStyle; x.shadowBlur = 20;
    x.beginPath(); x.moveTo(CX - 660, FLOOR_Y); x.lineTo(CX + 660, FLOOR_Y); x.stroke(); x.shadowBlur = 0;
    if (!music) { // the floor ices over
      const ig = x.createLinearGradient(0, FLOOR_Y, 0, H); ig.addColorStop(0, 'rgba(127,243,255,.10)'); ig.addColorStop(1, 'rgba(127,243,255,.22)');
      x.fillStyle = ig; x.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    }
  }
  function drawSpeaker(cx, b) {
    const pulse = music ? Math.exp(-((b % 1 + 1) % 1) * 6) : 0;
    x.fillStyle = '#120826'; x.strokeStyle = '#3b2370'; x.lineWidth = 4;
    x.beginPath(); x.roundRect(cx - 78, 170, 156, 250, 16); x.fill(); x.stroke();
    for (const [cy, r] of [[230, 34], [340, 54]]) {
      x.fillStyle = '#05020f'; x.beginPath(); x.arc(cx, cy, r + 6, 0, 7); x.fill();
      x.fillStyle = '#2a1850'; x.beginPath(); x.arc(cx, cy, r * (0.9 + pulse * 0.12), 0, 7); x.fill();
      x.fillStyle = music ? PINK : '#334'; x.shadowColor = PINK; x.shadowBlur = music ? 18 * pulse : 0;
      x.beginPath(); x.arc(cx, cy, r * 0.32 * (1 + pulse * 0.25), 0, 7); x.fill(); x.shadowBlur = 0;
    }
  }
  function drawBooth(b) {
    const pulse = music ? Math.exp(-((b % 1 + 1) % 1) * 6) : 0;
    drawSpeaker(560, b); drawSpeaker(1360, b);
    // DJ CHILL, the penguin
    const bob = music ? Math.abs(Math.sin(Math.PI * b)) * -10 : 0, px = CX, py = 300 + bob;
    x.save();
    // flippers
    x.fillStyle = '#1b1630'; x.strokeStyle = '#140a2e'; x.lineWidth = 5;
    const fl = music ? -0.5 - pulse * 0.5 : -2.4, fr = music ? 0.9 + Math.sin(Math.PI * b) * 0.3 : 2.4;
    for (const [sx, a] of [[-58, fl], [58, fr]]) { x.save(); x.translate(px + sx, py + 10); x.rotate(a); x.beginPath(); x.ellipse(0, 34, 16, 42, 0, 0, 7); x.fill(); x.stroke(); x.restore(); }
    x.beginPath(); x.ellipse(px, py + 10, 66, 84, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(px, py + 30, 44, 62, 0, 0, 7); x.fill();
    // eyes: dart around while the spotlight hunts
    const look = music ? 0 : Math.sin(t * 2.4) * 6;
    for (const ex of [-20, 20]) { x.fillStyle = '#fff'; x.beginPath(); x.arc(px + ex, py - 28, 13, 0, 7); x.fill(); x.fillStyle = '#140a2e'; x.beginPath(); x.arc(px + ex + look, py - 26, 6.5, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px + ex + look + 2, py - 29, 2, 0, 7); x.fill(); }
    x.fillStyle = '#FF8A00'; x.strokeStyle = '#140a2e'; x.lineWidth = 3; x.beginPath(); x.moveTo(px - 12, py - 10); x.lineTo(px + 12, py - 10); x.lineTo(px, py + 6); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#ff4f9a'; x.globalAlpha = 0.6; x.beginPath(); x.ellipse(px - 40, py - 6, 9, 5, 0, 0, 7); x.ellipse(px + 40, py - 6, 9, 5, 0, 0, 7); x.fill(); x.globalAlpha = 1;
    // headphones
    x.strokeStyle = '#140a2e'; x.lineWidth = 12; x.beginPath(); x.arc(px, py - 30, 70, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
    x.strokeStyle = PINK; x.lineWidth = 6; x.beginPath(); x.arc(px, py - 30, 70, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
    for (const s of [-1, 1]) { x.fillStyle = PINK; x.strokeStyle = '#140a2e'; x.lineWidth = 4; x.beginPath(); x.roundRect(px + s * 66 - 14, py - 46, 28, 44, 10); x.fill(); x.stroke(); }
    x.restore();
    // the desk
    x.fillStyle = '#1a0d3d'; x.strokeStyle = music ? ICE : '#3b5a8a'; x.lineWidth = 5; x.shadowColor = x.strokeStyle; x.shadowBlur = music ? 22 : 6;
    x.beginPath(); x.moveTo(640, 340); x.lineTo(1280, 340); x.lineTo(1250, 432); x.lineTo(670, 432); x.closePath(); x.fill(); x.stroke(); x.shadowBlur = 0;
    // equalizer bars on the front panel
    for (let i = 0; i < 22; i++) {
      const lv = music ? Math.max(0.1, (0.35 + 0.65 * Math.abs(Math.sin(t * (3 + (i % 5)) + i))) * (0.55 + pulse * 0.45)) : 0.04;
      const hgt = 64 * lv, bx = 690 + i * 25;
      x.fillStyle = DISCO[i % DISCO.length]; x.globalAlpha = music ? 0.9 : 0.3;
      x.fillRect(bx, 422 - hgt, 16, hgt);
    }
    x.globalAlpha = 1;
    // turntables
    for (const tx of [760, 1160]) {
      x.fillStyle = '#2a1850'; x.beginPath(); x.ellipse(tx, 342, 104, 26, 0, 0, 7); x.fill();
      x.fillStyle = '#0b0618'; x.beginPath(); x.ellipse(tx, 338, 86, 20, 0, 0, 7); x.fill();
      const rot = music ? b * Math.PI : cutB * Math.PI;
      x.strokeStyle = '#ffffff44'; x.lineWidth = 3; x.beginPath(); x.moveTo(tx, 338); x.lineTo(tx + Math.cos(rot) * 80, 338 + Math.sin(rot) * 18); x.stroke();
      x.fillStyle = tx < CX ? PINK : ICE; x.beginPath(); x.ellipse(tx, 338, 22, 6, 0, 0, 7); x.fill();
    }
    // disco ball
    const dy = 104 + Math.sin(t * 1.3) * 3;
    x.strokeStyle = '#ffffff55'; x.lineWidth = 3; x.beginPath(); x.moveTo(CX, 0); x.lineTo(CX, dy - 50); x.stroke();
    const spin = music ? t * 1.6 : 0;
    x.save(); x.beginPath(); x.arc(CX, dy, 50, 0, 7); x.clip();
    x.fillStyle = '#5b6a8f'; x.fillRect(CX - 50, dy - 50, 100, 100);
    for (let r = -5; r < 5; r++) for (let c = -6; c < 7; c++) {
      const fx = CX + c * 10 + ((spin * 20) % 10), fy = dy + r * 10;
      const lit = music ? (Math.sin(c * 1.7 + r * 2.3 + t * 6) > 0.4) : ((c + r) % 3 === 0);
      x.fillStyle = lit ? (music ? DISCO[(c + r + 20) % DISCO.length] : '#bfefff') : (r + c) % 2 ? '#8fa0c8' : '#6c7ca3';
      x.fillRect(fx - 4.5, fy - 4.5, 9, 9);
    }
    x.restore();
    x.strokeStyle = '#140a2e'; x.lineWidth = 4; x.beginPath(); x.arc(CX, dy, 50, 0, 7); x.stroke();
    if (music && lightsOff <= 0) for (let i = 0; i < 5; i++) { x.fillStyle = '#fff'; x.globalAlpha = 0.6 + 0.4 * Math.sin(t * 9 + i); star(x, CX + Math.cos(t * 2 + i * 1.3) * 46, dy + Math.sin(t * 2 + i * 1.3) * 46, 7, t * 3 + i); }
    x.globalAlpha = 1;
  }
  // light specks thrown by the disco ball, drifting across everything while the music plays
  function drawSpecks(b) {
    if (!music || lightsOff > 0) return;
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39 + t * 0.35, r = 280 + (i * 97) % 720;
      const sx = CX + Math.cos(a) * r * 1.15, sy = 120 + Math.abs(Math.sin(a)) * r * 0.85;
      x.fillStyle = DISCO[i % DISCO.length]; x.globalAlpha = 0.18 + 0.15 * Math.sin(t * 5 + i);
      x.beginPath(); x.ellipse(sx, sy, 10, 5, a, 0, 7); x.fill();
    }
    x.restore();
  }
  function drawCrew(b) {
    // the balcony rails
    for (const s of [-1, 1]) {
      const cx = s < 0 ? 270 : 1650;
      x.fillStyle = '#140834cc'; x.strokeStyle = ICE; x.lineWidth = 4; x.shadowColor = ICE; x.shadowBlur = 14;
      x.beginPath(); x.roundRect(cx - 220, 380, 440, 26, 12); x.fill(); x.stroke(); x.shadowBlur = 0;
      x.font = '26px Bungee'; x.textAlign = 'center'; x.fillStyle = crewIds.length ? ICE : '#7ff3ff66';
      x.fillText('ICE JUDGES', cx, 186);
      x.strokeStyle = '#7ff3ff44'; x.lineWidth = 2; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(cx - 200, 200); x.lineTo(cx + 200, 200); x.stroke(); x.setLineDash([]);
    }
    if (!crewIds.length) { x.font = '22px Bungee'; x.fillStyle = '#c9b8ff66'; x.fillText('ICED PLAYERS', 270, 330); x.fillText('JUDGE FROM HERE', 1650, 330); }
    for (const id of crewIds) {
      const p = ctx.P(id), cp = crewPos.get(id); if (!p || !cp) continue;
      if (leaving.has(id) || zaps.some((z) => z.id === id && z.t < z.dur)) continue; // still on the floor, or flying up in its ice cube
      const img = avatarImage(p.avatar, COLORS[p.color % 16]);
      const h = hypes.get(id) || 0, hk = Math.max(0, 1 - (t - h) / 0.45);
      const hop = music ? Math.abs(Math.sin(Math.PI * (b + cp.x * 0.003))) * 8 : 0;
      const y = cp.y - hop - Math.sin(hk * Math.PI) * 30, sz = cp.sz * (1 + hk * 0.15);
      if (hk > 0) { x.fillStyle = COLORS[p.color % 16] + '44'; x.beginPath(); x.arc(cp.x, y, sz * 0.62, 0, 7); x.fill(); }
      if (img.complete && img.naturalWidth) x.drawImage(img, cp.x - sz / 2, y - sz / 2 - 18, sz, sz);
      if (st.sub === 'vote' && (st.voted || []).includes(id)) tick(cp.x + sz * 0.36, y - sz * 0.52, 15);
    }
  }
  function pose(d, b, frozen) {
    const bp = ((b % 1) + 1) % 1, pulse = Math.exp(-bp * 6), half = Math.sin(Math.PI * b);
    let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1;
    if (d.k === 0) { dy = -Math.abs(half) * 30; sy = 1 - 0.16 * pulse; sx = 1 + 0.12 * pulse; }
    else if (d.k === 1) { rot = half * 0.26; dx = half * 18; dy = -pulse * 8; }
    else if (d.k === 2) { const sp = (((b + (d.ph || 0)) / 4) % 1 + 1) % 1, cs = sp < 0.25 ? Math.cos(sp * 8 * Math.PI) : 1; sx = Math.sign(cs || 1) * Math.max(0.28, Math.abs(cs)); dy = -pulse * 16; rot = Math.sin(2 * Math.PI * b) * 0.1; }
    else { rot = (Math.floor(b) % 2 ? 1 : -1) * 0.2 * (1 - pulse * 0.5); dy = -pulse * 12; dx = rot * 30; sy = 1 + 0.06 * pulse; }
    if (frozen) { sx = Math.max(0.55, Math.abs(sx)) * Math.sign(sx || 1); }
    return { dx, dy, rot, sx, sy };
  }
  function drawDancers(b) {
    const zapped = new Set(zaps.map((z) => z.id));
    const list = spots.filter((id) => ((st.alive || []).includes(id) || leaving.has(id)) && !zapped.has(id) && pos.has(id)).sort((a, c) => pos.get(a).y - pos.get(c).y);
    const voted = new Set(st.sub === 'vote' ? st.voted || [] : []);
    const still = !music && stillSub();
    const tags = [];
    for (const id of list) {
      const p = ctx.P(id), d = pos.get(id); if (!p) continue;
      const out = st.sub === 'reveal' && (st.iced || []).includes(id);
      const h = hypes.get(id) || 0, hk = Math.max(0, 1 - (t - h) / 0.45);
      const ps = still ? pose(d, cutB + d.k * 0.13, true) : pose(d, b + d.k * 0.13, false), sz = d.sz;
      const col = COLORS[p.color % 16];
      const lift = -Math.sin(hk * Math.PI) * 18;
      // shadow
      x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(d.x, d.y + sz * 0.42, sz * 0.36 * (1 + ps.dy / 200), 12, 0, 0, 7); x.fill();
      if (still) { // a cold halo while they hold the pose
        x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = out ? '#7ff3ff40' : '#7ff3ff1c';
        x.beginPath(); x.arc(d.x, d.y, sz * 0.58, 0, 7); x.fill(); x.restore();
      }
      x.save(); x.translate(d.x + ps.dx, d.y + ps.dy + sz * 0.42 + lift); x.rotate(ps.rot); x.scale(ps.sx, ps.sy);
      const img = out ? frosted(p) || avatarImage(p.avatar, col) : avatarImage(p.avatar, col);
      if (img && (img.width || img.naturalWidth) && (img.complete !== false)) x.drawImage(img, -sz / 2, -sz * 0.92, sz, sz);
      if (p.crown || id === champId) drawCrown(x, 0, -sz * 0.92 + 6, sz * (id === champId ? 0.62 : 0.5), t);
      x.restore();
      if (still && !out) { x.strokeStyle = '#ffffffcc'; x.lineWidth = 3; snowflake(x, d.x + sz * 0.38, d.y - sz * 0.5, 12, t * 0.3); }
      if (voted.has(id)) tick(d.x - sz * 0.4, d.y - sz * 0.55, sz * 0.12);
      tags.push([p.name.slice(0, 10), d.x, d.y + sz * 0.62, Math.round(sz * 0.13), still ? '#dff9ff' : col]);
    }
    // name tags last, so the row in front never hides the row behind's names
    x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = INK;
    for (const [nm, tx, ty, fs, c] of tags) { x.font = `${fs}px Bungee`; x.strokeText(nm, tx, ty); x.fillStyle = c; x.fillText(nm, tx, ty); }
    if (tally && st.sub === 'reveal') drawTally(list);
  }
  // a little round "voted" badge, so everyone can see who still has to vote (never who they voted for)
  function tick(cx, cy, r) {
    x.fillStyle = '#B6FF00'; x.strokeStyle = INK; x.lineWidth = 4;
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.stroke();
    x.strokeStyle = INK; x.lineWidth = Math.max(3, r * 0.28); x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(cx - r * 0.45, cy + r * 0.02); x.lineTo(cx - r * 0.1, cy + r * 0.38); x.lineTo(cx + r * 0.5, cy - r * 0.35); x.stroke();
  }
  // The votes each dancer got, popping in one by one after the reveal: the room sees the verdict build.
  function drawTally(list) {
    const order = list.slice().sort((a, c) => (tally[a] || 0) - (tally[c] || 0));
    order.forEach((id, i) => {
      const n = tally[id] || 0, d = pos.get(id); if (!d || !(id in tally) || !n) return; // zero votes: no badge, just the green sparkle
      const k = back((revealT - i * 0.12) / 0.35); if (k <= 0) return;
      const iced = (st.iced || []).includes(id), poseoff = st.poseoff;
      const cx = d.x + d.sz * 0.42, cy = d.y - d.sz * 0.5, r = 22 + Math.min(n, 8) * 2.5;
      const col = poseoff ? (id === champId ? GOLD : '#ffffff') : iced ? ICE : n ? PINK : '#B6FF00';
      x.save(); x.translate(cx, cy); x.scale(k, k);
      x.fillStyle = INK; x.beginPath(); x.arc(3, 5, r + 4, 0, 7); x.fill();
      x.fillStyle = col; x.strokeStyle = INK; x.lineWidth = 5; x.shadowColor = col; x.shadowBlur = iced || id === champId ? 26 : 8;
      x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.stroke(); x.shadowBlur = 0;
      x.fillStyle = INK; x.textAlign = 'center'; x.font = `${Math.round(r * 1.05)}px Bungee`; x.fillText(String(n), 0, r * 0.36);
      x.restore();
    });
  }
  function drawZaps(dt) {
    for (let i = zaps.length - 1; i >= 0; i--) {
      const z = zaps[i]; z.t += dt;
      const p = ctx.P(z.id); if (!p) { zaps.splice(i, 1); continue; }
      const cp = crewPos.get(z.id) || { x: z.x < CX ? 270 : 1650, y: 360, sz: 80 };
      // 0..0.25 lightning, 0.2..1.1 ice cube forms and shakes, 1.1..dur flies up to the crew balcony
      if (z.t < 0.32) {
        x.save(); x.strokeStyle = z.t % 0.08 < 0.04 ? '#fff' : ICE; x.lineWidth = 9; x.shadowColor = ICE; x.shadowBlur = 40; x.lineJoin = 'round';
        x.beginPath(); let lx = CX, ly = 110; x.moveTo(lx, ly);
        for (let k = 1; k <= 8; k++) { lx = lerp(CX, z.x, k / 8) + (k < 8 ? (Math.random() - 0.5) * 80 : 0); ly = lerp(110, z.y - z.sz * 0.3, k / 8); x.lineTo(lx, ly); }
        x.stroke(); x.restore();
      }
      const fly = Math.max(0, (z.t - 1.15) / (z.dur - 1.15)), e = ease(fly);
      const bx = lerp(z.x, cp.x, e), by = lerp(z.y - z.sz * 0.3, cp.y - 18, e) - Math.sin(e * Math.PI) * 220;
      const form = ease((z.t - 0.15) / 0.3), sz = lerp(z.sz, cp.sz, e) * (1 + (1 - form) * 0.4);
      const shake = z.t > 0.45 && z.t < 1.15 ? Math.sin(z.t * 70) * 5 : 0;
      x.save(); x.translate(bx + shake, by); x.rotate(e * Math.PI * 2 * (z.x < CX ? -1 : 1) * (1 - e) * 0.3);
      const fimg = frosted(p) || avatarImage(p.avatar, COLORS[p.color % 16]);
      if (fimg && (fimg.width || fimg.naturalWidth)) x.drawImage(fimg, -sz * 0.45, -sz * 0.45, sz * 0.9, sz * 0.9);
      if (form > 0) {
        const cs = sz * 0.62 * form;
        x.globalAlpha = 0.85; x.fillStyle = 'rgba(170,240,255,.35)'; x.strokeStyle = '#e8fbff'; x.lineWidth = 5; x.shadowColor = ICE; x.shadowBlur = 26;
        x.beginPath(); x.roundRect(-cs, -cs, cs * 2, cs * 2, cs * 0.3); x.fill(); x.stroke(); x.shadowBlur = 0;
        x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.roundRect(-cs * 0.75, -cs * 0.8, cs * 0.5, cs * 0.16, 6); x.fill(); x.beginPath(); x.roundRect(-cs * 0.8, -cs * 0.5, cs * 0.16, cs * 0.3, 6); x.fill();
        x.globalAlpha = 1;
      }
      x.restore();
      if (z.t > 0.25 && z.t < 1.7) { // the reason, stamped over their head
        const k = ease((z.t - 0.25) / 0.2), a = z.t > 1.45 ? (1.7 - z.t) / 0.25 : 1;
        x.save(); x.globalAlpha = Math.max(0, a); x.translate(z.x, z.y - z.sz * 1.05); x.rotate(-0.08); x.scale(k, k);
        x.font = '44px Bungee'; x.textAlign = 'center'; const tw = x.measureText(z.label).width + 40;
        x.fillStyle = '#0b0620ee'; x.strokeStyle = ICE; x.lineWidth = 5; x.shadowColor = ICE; x.shadowBlur = 24;
        x.beginPath(); x.roundRect(-tw / 2, -40, tw, 60, 18); x.fill(); x.stroke(); x.shadowBlur = 0;
        x.fillStyle = '#e8fbff'; x.fillText(z.label, 0, 6); x.restore();
      }
      if (!z.popped && z.t >= z.dur) { z.popped = true; ctx.fx.burst(cp.x, cp.y - 18, { n: 40, colors: [ICE, '#fff', PINK], speed: 520, shape: 'spark', size: 8 }); ctx.sound.play('pop'); hypes.set(z.id, t); }
      if (z.t > z.dur + 0.05) zaps.splice(i, 1);
    }
  }
  // Distractions the DJ crew drop on a dancer: a bee, an air horn or a fake drum beat, flying in from the balcony.
  function drawLabels(dt) {
    for (let i = labels.length - 1; i >= 0; i--) {
      const l = labels[i]; l.t += dt; if (l.t > l.life) { labels.splice(i, 1); continue; }
      const k = Math.min(1, l.t * 6), a = l.t > l.life - 0.3 ? (l.life - l.t) / 0.3 : 1;
      x.save(); x.globalAlpha = a; x.translate(l.x, l.y - l.t * 24); x.scale(k, k);
      x.font = `${l.size || 30}px Bungee`; x.textAlign = 'center'; x.lineWidth = 7; x.strokeStyle = '#0b0620'; x.strokeText(l.text, 0, 0);
      x.fillStyle = l.c; x.shadowColor = l.c; x.shadowBlur = 16; x.fillText(l.text, 0, 0); x.restore();
    }
  }
  function drawWinners(dt) {
    if (!doneIds) return;
    winT += dt;
    for (const id of doneIds) {
      const d = pos.get(id); if (!d) continue;
      x.save(); x.globalCompositeOperation = 'lighter';
      const g = x.createLinearGradient(d.x, 0, d.x, d.y); g.addColorStop(0, 'rgba(255,240,150,.05)'); g.addColorStop(1, 'rgba(255,240,150,.3)');
      x.fillStyle = g; x.beginPath(); x.moveTo(d.x - 30, 0); x.lineTo(d.x + 30, 0); x.lineTo(d.x + d.sz * 0.7, d.y + d.sz * 0.42); x.lineTo(d.x - d.sz * 0.7, d.y + d.sz * 0.42); x.closePath(); x.fill();
      x.restore();
    }
  }
  // ---------- the big cards over the DJ booth ----------
  function panel(px, py, pw, ph, edge, k = 1) {
    x.save(); x.translate(px + pw / 2, py + ph / 2); x.scale(k, k); x.translate(-pw / 2, -ph / 2);
    x.fillStyle = INK; x.beginPath(); x.roundRect(8, 12, pw, ph, 34); x.fill();
    const g = x.createLinearGradient(0, 0, 0, ph); g.addColorStop(0, '#1d1150'); g.addColorStop(1, '#0d0830');
    x.fillStyle = g; x.strokeStyle = edge; x.lineWidth = 7; x.shadowColor = edge; x.shadowBlur = 34;
    x.beginPath(); x.roundRect(0, 0, pw, ph, 34); x.fill(); x.stroke(); x.shadowBlur = 0;
    x.restore();
  }
  function ring(cx, cy, r, frac, col) {
    x.lineCap = 'round'; x.lineWidth = 14; x.strokeStyle = '#ffffff1f'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
    x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 14; x.beginPath(); x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, frac)); x.stroke(); x.shadowBlur = 0;
  }
  function secsLeft() { return st.ends ? Math.max(0, (st.ends - ctx.now()) / 1000) : 0; }
  function text(s, tx, ty, size, col, align = 'left', glow = 0) {
    x.font = `${size}px Bungee`; x.textAlign = align; x.lineWidth = Math.max(5, size * 0.14); x.strokeStyle = INK; x.lineJoin = 'round';
    x.strokeText(s, tx, ty); x.fillStyle = col; if (glow) { x.shadowColor = col; x.shadowBlur = glow; } x.fillText(s, tx, ty); x.shadowBlur = 0;
  }
  function fit(s, size, maxW) { x.font = `${size}px Bungee`; const w = x.measureText(s).width; return w > maxW ? Math.floor(size * maxW / w) : size; }
  // The pose to copy: a stick figure, its name and a tip, with the seconds left to get into it.
  function drawPoseCard(dt) {
    if (!poseNow || !(st.sub === 'freeze' || st.sub === 'vote' || st.sub === 'reveal')) return;
    cardT += dt;
    const big = st.sub === 'freeze';
    const k = big ? back(cardT / 0.4) : 1;
    if (big) {
      const pw = 980, ph = 400, px = CX - pw / 2, py = 58;
      const edge = st.poseoff ? GOLD : ICE;
      panel(px, py, pw, ph, edge, k);
      x.save(); x.translate(CX, py + ph / 2); x.scale(k, k); x.translate(-CX, -(py + ph / 2));
      // the figure on a glowing disc
      const fx = px + 200, fy = py + ph / 2 + 6;
      const rg = x.createRadialGradient(fx, fy, 20, fx, fy, 170); rg.addColorStop(0, edge + '55'); rg.addColorStop(1, edge + '00');
      x.fillStyle = rg; x.beginPath(); x.arc(fx, fy, 170, 0, 7); x.fill();
      const wob = Math.sin(cardT * 3) * 0.03;
      x.save(); x.translate(fx, fy); x.rotate(wob); drawPose(x, poseNow.id, 0, 0, 2.55, '#ffffff', INK, edge); x.restore();
      const tx = px + 400, maxW = pw - 420 - 150;
      text(st.poseoff ? 'POSE-OFF! STRIKE' : 'FREEZE LIKE A', tx, py + 92, 36, edge);
      const nm = poseNow.name, ns = fit(nm, 92, maxW);
      text(nm, tx, py + 92 + ns + 14, ns, '#ffffff', 'left', 18);
      x.font = '700 34px Rubik'; x.fillStyle = '#e7dcff'; x.textAlign = 'left'; x.fillText(poseNow.hint, tx, py + 92 + ns + 74);
      x.font = '800 26px Rubik'; x.fillStyle = edge; x.fillText('HOLD IT. EVERYONE IS WATCHING', tx, py + ph - 42);
      const left = secsLeft(), tot = 5;
      ring(px + pw - 92, py + 92, 52, left / tot, edge);
      text(String(Math.ceil(left)), px + pw - 92, py + 112, 54, '#ffffff', 'center');
      x.restore();
    } else {
      // small reminder card up in the left corner while the room votes
      const pw = 330, ph = 150, px = 46, py = 112;
      panel(px, py, pw, ph, st.poseoff ? GOLD : ICE);
      drawPose(x, poseNow.id, px + 70, py + ph / 2 + 4, 0.92, '#ffffff', INK, null);
      const nm = poseNow.name, ns = fit(nm, 30, pw - 150);
      text('THE POSE', px + 138, py + 52, 20, st.poseoff ? GOLD : ICE);
      text(nm, px + 138, py + 62 + ns, ns, '#ffffff');
    }
  }
  function drawVotePanel(dt) {
    if (st.sub !== 'vote') return;
    voteT += dt;
    const k = back(voteT / 0.35), pw = 900, ph = 300, px = CX - pw / 2, py = 96;
    const edge = st.poseoff ? GOLD : PINK;
    panel(px, py, pw, ph, edge, k);
    x.save(); x.translate(CX, py + ph / 2); x.scale(k, k); x.translate(-CX, -(py + ph / 2));
    const title = st.poseoff ? 'BEST STATUE?' : 'WHO MOVED?';
    text(title, CX, py + 120, 104, '#ffffff', 'center', 26);
    x.font = '800 32px Rubik'; x.fillStyle = '#e7dcff'; x.textAlign = 'center';
    x.fillText(st.poseoff ? 'Vote on your phone. You can’t pick yourself' : 'Snitch on your phone. Most votes turns to ice', CX, py + 176);
    // who has voted: a bar that fills, and the clock
    const n = st.votedN || 0, m = Math.max(1, st.voterN || 1), bw = 560, bx = CX - bw / 2 - 40, by = py + 214;
    x.fillStyle = '#ffffff1a'; x.beginPath(); x.roundRect(bx, by, bw, 40, 20); x.fill();
    x.fillStyle = '#B6FF00'; x.shadowColor = '#B6FF00'; x.shadowBlur = 14; x.beginPath(); x.roundRect(bx, by, Math.max(40, bw * n / m), 40, 20); x.fill(); x.shadowBlur = 0;
    text(`${n} / ${m} VOTED`, bx + bw / 2, by + 30, 26, '#ffffff', 'center');
    const left = secsLeft();
    ring(bx + bw + 90, by + 20, 34, left / 10, edge);
    text(String(Math.ceil(left)), bx + bw + 90, by + 34, 36, '#ffffff', 'center');
    x.restore();
  }
  // Before the first song: the three rules, big enough to read from the couch.
  function drawRules(dt) {
    if (st.sub !== 'ready') return;
    readyT += dt;
    const steps = [
      ['DANCE', 'Music on: get up and dance. Phones down', PINK, 'note'],
      ['FREEZE', 'Music stops: copy the pose on the TV', ICE, 'pose'],
      ['SNITCH', 'Vote on your phone for who moved', GOLD, 'eye'],
    ];
    const cw = 520, ch = 330, gap = 40, x0 = CX - (cw * 3 + gap * 2) / 2, y0 = 120;
    steps.forEach(([h, s, c, ic], i) => {
      const k = back((readyT - 0.2 - i * 0.22) / 0.4); if (k <= 0) return;
      const px = x0 + i * (cw + gap);
      panel(px, y0, cw, ch, c, k);
      x.save(); x.translate(px + cw / 2, y0 + ch / 2); x.scale(k, k); x.translate(-(px + cw / 2), -(y0 + ch / 2));
      text(String(i + 1), px + 46, y0 + 76, 56, c, 'center', 16);
      const ix = px + cw / 2, iy = y0 + 118;
      if (ic === 'pose') drawPose(x, 'hero', ix, iy, 1.05, '#ffffff', INK, c);
      else if (ic === 'note') { // a bouncing music note
        const bo = Math.abs(Math.sin(t * 5)) * -12; x.fillStyle = c; x.strokeStyle = c; x.lineWidth = 12; x.shadowColor = c; x.shadowBlur = 18;
        x.beginPath(); x.ellipse(ix - 34, iy + 40 + bo, 28, 21, -0.4, 0, 7); x.ellipse(ix + 40, iy + 24 + bo, 28, 21, -0.4, 0, 7); x.fill();
        x.beginPath(); x.moveTo(ix - 10, iy + 40 + bo); x.lineTo(ix - 10, iy - 50 + bo); x.lineTo(ix + 64, iy - 66 + bo); x.lineTo(ix + 64, iy + 24 + bo); x.stroke(); x.shadowBlur = 0;
      } else { // an eye that looks around
        x.fillStyle = '#ffffff'; x.strokeStyle = c; x.lineWidth = 9; x.shadowColor = c; x.shadowBlur = 18;
        x.beginPath(); x.moveTo(ix - 90, iy); x.quadraticCurveTo(ix, iy - 82, ix + 90, iy); x.quadraticCurveTo(ix, iy + 82, ix - 90, iy); x.closePath(); x.fill(); x.stroke(); x.shadowBlur = 0;
        const lx = Math.sin(t * 1.8) * 26; x.fillStyle = INK; x.beginPath(); x.arc(ix + lx, iy, 30, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ix + lx + 9, iy - 10, 8, 0, 7); x.fill();
      }
      text(h, px + cw / 2, y0 + 254, 58, c, 'center', 14);
      x.font = '700 26px Rubik'; x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.fillText(s, px + cw / 2, y0 + 298);
      x.restore();
    });
  }
  function draw(dt) {
    t += dt; flash = Math.max(0, flash - dt * 2.2); lightsOff = Math.max(0, lightsOff - dt); revealT += dt;
    const g = st; if (!g.alive) return;
    const b = beatNow();
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.shadowBlur = 0; x.globalCompositeOperation = 'source-over';
    drawRoom(b, dt);
    drawSpecks(b);
    drawBooth(b);
    drawCrew(b);
    drawFloor(b);
    if (!music && stillSub()) { x.fillStyle = 'rgba(4,8,30,.28)'; x.fillRect(0, FLOOR_Y - 10, W, H - FLOOR_Y + 10); } // the room goes cold
    drawWinners(dt);
    drawDancers(b);
    drawZaps(dt);
    drawRules(dt);
    drawPoseCard(dt);
    drawVotePanel(dt);
    drawLabels(dt);
    if (lightsOff > 0) { x.fillStyle = `rgba(2,4,16,${Math.min(0.75, lightsOff * 3)})`; x.fillRect(0, 0, W, H); }
    if (flash > 0) { x.fillStyle = `rgba(220,250,255,${flash * 0.75})`; x.fillRect(0, 0, W, H); }
    if (g.ends && (g.sub === 'ready' || g.sub === 'freeze' || g.sub === 'vote')) {
      const sec = Math.ceil((g.ends - ctx.now()) / 1000);
      if (sec !== lastSec && sec > 0 && sec <= 3) { lastSec = sec; ctx.sound.play(g.sub === 'vote' ? 'tick' : 'beep'); if (g.sub === 'ready') ctx.fx.text(String(sec), CX, 640, { color: ICE, size: 160, life: 0.9 }); }
    } else lastSec = -1;
  }
  return {
    enter(root, s) {
      ctx.bg.on = false;
      el = document.createElement('div'); el.className = 'fz';
      el.innerHTML = `<canvas class="gcv" width="${W}" height="${H}"></canvas><div class="top"></div>`;
      root.appendChild(el); x = el.querySelector('canvas').getContext('2d');
      const g = s.game || {};
      ctx.sound.cut(); music = false; cutB = 0;
      if (g.bpm) { bpm = g.bpm; beat0 = g.beat0 || 0; }
      hud(s);
      if (g.sub === 'done' && g.champ) { doneIds = [g.champ.id]; champId = g.champ.id; }
    },
    update(s) { hud(s); },
    exit() { ctx.bg.on = true; ctx.sound.cut(); },
    event(m) {
      if (m.k === 'music') {
        doneIds = null; tally = null; champId = null; poseNow = null; leaving.clear();
        startMusic(m.bpm, m.beat0);
        const first = m.round === 1;
        ctx.banner(m.poseoff ? 'POSE-OFF!<small>LAST DANCE. THEN YOUR BEST STATUE</small>' : first ? 'DANCE!<small>PHONES DOWN. EYES ON THE TV</small>' : m.bpm >= 130 ? `FASTER!<small>${m.bpm} BEATS A MINUTE</small>` : 'DANCE!', m.poseoff ? GOLD : PINK, { size: 170, top: 330 });
        ctx.sound.play('go');
      } else if (m.k === 'cut') {
        cutMusic(); ctx.sound.play('scratch');
        poseNow = m.pose; cardT = 0; flash = 1; lightsOff = 0.18; ctx.fx.shake(18, 0.35);
        setTimeout(() => ctx.sound.play('stamp'), 120);
        for (let i = 0; i < 6; i++) ctx.fx.burst(300 + i * 264, 470, { n: 14, colors: [ICE, '#fff'], speed: 700, shape: 'spark', size: 7, gravity: 400 });
      } else if (m.k === 'vote') {
        voteT = 0; ctx.sound.play('whoosh');
      } else if (m.k === 'voted') {
        hypes.set(m.id, t); ctx.sound.play('tick', { hi: Math.random() < 0.5 });
      } else if (m.k === 'reveal') {
        tally = m.tally || {}; revealT = 0;
        for (const id of m.iced || []) leaving.add(id);
        ctx.sound.play('drumroll');
        for (const id of Object.keys(tally)) if (!tally[id]) { const d = pos.get(id), p = ctx.P(id); if (d && p) setTimeout(() => ctx.fx.burst(d.x, d.y - d.sz * 0.5, { n: 10, colors: ['#B6FF00', '#fff'], speed: 300, size: 6 }), 300); }
      } else if (m.k === 'solid') {
        setTimeout(() => { ctx.banner('ROCK SOLID!<small>NOT ENOUGH VOTES. EVERYONE’S SAFE</small>', '#B6FF00', { size: 140, top: 150 }); ctx.sound.play('cheer'); }, 700);
      } else if (m.k === 'zap') {
        const d = pos.get(m.id); if (!d) return;
        setTimeout(() => {
          leaving.delete(m.id);
          zaps.push({ id: m.id, x: d.x, y: d.y, sz: d.sz, t: 0, dur: 2.1, label: `ICED · ${plural(m.votes || 0, 'VOTE')}` });
          ctx.sound.play('zap'); setTimeout(() => ctx.sound.play('crack'), 260);
          ctx.fx.shake(14, 0.3); ctx.fx.ring(d.x, d.y - d.sz * 0.3, ICE, 260, 0.5, 12);
          ctx.fx.burst(d.x, d.y - d.sz * 0.3, { n: 50, colors: [ICE, '#fff', '#9fd8ff'], speed: 800, shape: 'spark', size: 10, gravity: 500 });
          for (const by of m.by || []) {
            const cp = crewPos.get(by), bp = ctx.P(by); // the balcony cheers; the floor stays clean
            if (cp && bp) labels.push({ text: 'SPOTTED!', x: cp.x, y: cp.y - 80, c: COLORS[bp.color % 16], t: 0, life: 1.6, size: 24 });
          }
          if (m.left === 2) setTimeout(() => ctx.banner('FINAL TWO!', GOLD, { size: 120, top: 200 }), 1300);
        }, 900);
      } else if (m.k === 'final') {
        ctx.banner(`POSE-OFF!<small>${(m.ids || []).length} FINALISTS FIGHT FOR BEST STATUE</small>`, GOLD, { size: 160, top: 300 });
        ctx.sound.play('fanfare');
        for (const id of m.ids || []) { const d = pos.get(id); if (d) ctx.fx.burst(d.x, d.y - d.sz * 0.4, { n: 24, colors: [GOLD, '#fff', PINK], speed: 520, size: 8 }); }
      } else if (m.k === 'champ') {
        tally = m.tally || {}; revealT = 0;
        ctx.sound.play('drumroll');
        setTimeout(() => {
          champId = m.id || null; doneIds = m.id ? [m.id] : null; winT = 0;
          ctx.sound.play('win'); ctx.fx.confetti(240);
          const nm = esc(ctx.P(m.id)?.name || '');
          if (m.id) ctx.banner(`BEST STATUE!<small>${nm} · ${plural(m.votes || 0, 'VOTE')}</small>`, GOLD, { size: 140, top: 140 })?.classList.add('fzdone');
        }, 1200);
      } else if (m.k === 'done') {
        doneIds = m.ids || doneIds || []; champId = doneIds[0] || champId; winT = 0;
        startMusic(m.bpm, m.beat0);
        const names = doneIds.map((id) => esc(ctx.P(id)?.name || '')).filter(Boolean);
        ctx.banner(`BEST STATUE IN THE HOUSE${names.length ? `<small>${names.join(' · ')}</small>` : ''}`, GOLD, { size: 78, top: 436, stay: true })?.classList.add('fzdone');
      }
    },
    // own clock: the shell caps dt at 50ms, which would stretch every zap and flash on a slow TV
    render(dt, tt) { if (!x) return; const real = tt != null && renderT ? Math.min(0.25, Math.max(0, tt - renderT)) : dt; renderT = tt; draw(real || dt); },
  };
}
