// FREEZE! on the TV: a disco dance floor, a penguin DJ, every critter bopping to the beat. When the music
// cuts, the lights die, FREEZE! slams in, a spotlight sweeps the floor and wobblers get zapped into ice
// cubes that float up to the DJ crew balcony, where they drop distractions on whoever is left.
import { avatarImage, COLORS } from '../common/avatars.js';
import { drawCrown } from '../common/crown.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const W = 1920, H = 1080, CX = 960;
const FLOOR_Y = 440; // top edge of the dance floor
const ICE = '#7FF3FF', PINK = '#FF66F5';
const WHY = { late: 'TOO LATE!', slow: 'SLOWEST!', wobble: 'WOBBLED!', slide: 'SLID!', shake: 'SHOOK!', fooled: 'FOOLED!', snooze: 'SNOOZED!', gone: 'WANDERED OFF' };
const DISCO = ['#FF2E88', '#00E5FF', '#FFE600', '#B6FF00', '#A259FF', '#FF8A00', '#7FF3FF', '#FF66F5'];
const ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
const lerp = (a, b, k) => a + (b - a) * k;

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
  let el, x, st = {}, t = 0, lastSub = '', lastSec = -1;
  let spots = [], pos = new Map(); // dancer id -> {x, y, sz, row, k}
  let bpm = 112, beat0 = 0, music = false, cutB = 0, lightsOff = 0, flicker = 0, fakeT = 9, flash = 0;
  let setB = new Map(); // id -> beat they froze on (their pose)
  let renderT = 0;
  const zaps = [], tempts = [], hypes = new Map(), notes = [], labels = [];
  let crewIds = [], crewPos = new Map(), groove = {};
  let spot = { x: CX, y: 760, tx: CX, ty: 760, lock: null }, holdT = 0, doneIds = null, winT = 0;
  const period = () => 60000 / bpm;
  const beatNow = () => (music ? (ctx.now() - beat0) / period() : cutB);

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
    groove = g.gr || {};
    if (!music && g.music && g.sub !== 'cut' && g.sub !== 'hold') startMusic(g.bpm, g.beat0, false); // joined mid-song
    bpm = g.bpm || bpm;
    const left = g.alive.length;
    el.querySelector('.top').innerHTML = `<span class="t">FREEZE!</span><span class="r">${g.round ? `ROUND ${g.round} · ` : ''}<b>${left}</b> DANCING${g.winN > 1 ? ` · TOP ${g.winN} WIN` : ''}</span>`;
    if (g.sub !== lastSub) {
      lastSub = g.sub;
      if (g.sub === 'ready') {
        ctx.banner(`FREEZE!<small>TAP TO THE BEAT · MUSIC STOPS? THUMB DOWN, HOLD STILL</small>`, ICE, { size: 170, top: 330 });
        ctx.sound.play('whoosh');
      }
    }
  }
  function startMusic(b, at, resume) {
    bpm = b || bpm; beat0 = at || ctx.now(); music = true; lightsOff = 0;
    const delay = Math.max(0, (beat0 - ctx.now()) / 1000);
    ctx.sound.groove('freeze', { bpm, at: delay });
    if (resume) ctx.sound.play('crash');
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
      x.fillStyle = '#140834cc'; x.strokeStyle = PINK; x.lineWidth = 4; x.shadowColor = PINK; x.shadowBlur = 14;
      x.beginPath(); x.roundRect(cx - 220, 380, 440, 26, 12); x.fill(); x.stroke(); x.shadowBlur = 0;
      x.font = '26px Bungee'; x.textAlign = 'center'; x.fillStyle = crewIds.length ? PINK : '#ff66f566';
      x.fillText('DJ CREW', cx, 186);
      x.strokeStyle = '#ff66f544'; x.lineWidth = 2; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(cx - 200, 200); x.lineTo(cx + 200, 200); x.stroke(); x.setLineDash([]);
    }
    if (!crewIds.length) { x.font = '22px Bungee'; x.fillStyle = '#c9b8ff66'; x.fillText('ZAPPED PLAYERS', 270, 330); x.fillText('JOIN UP HERE', 1650, 330); }
    for (const id of crewIds) {
      const p = ctx.P(id), cp = crewPos.get(id); if (!p || !cp) continue;
      if (zaps.some((z) => z.id === id && z.t < z.dur)) continue; // still flying up in its ice cube
      const img = avatarImage(p.avatar, COLORS[p.color % 16]);
      const h = hypes.get(id) || 0, hk = Math.max(0, 1 - (t - h) / 0.45);
      const hop = music ? Math.abs(Math.sin(Math.PI * (b + cp.x * 0.003))) * 8 : 0;
      const y = cp.y - hop - Math.sin(hk * Math.PI) * 30, sz = cp.sz * (1 + hk * 0.15);
      if (hk > 0) { x.fillStyle = COLORS[p.color % 16] + '44'; x.beginPath(); x.arc(cp.x, y, sz * 0.62, 0, 7); x.fill(); }
      if (img.complete && img.naturalWidth) x.drawImage(img, cp.x - sz / 2, y - sz / 2 - 18, sz, sz);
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
    const list = spots.filter((id) => (st.alive || []).includes(id) && !zapped.has(id) && pos.has(id)).sort((a, c) => pos.get(a).y - pos.get(c).y);
    const tags = [];
    for (const id of list) {
      const p = ctx.P(id), d = pos.get(id); if (!p) continue;
      const frozen = !music && setB.has(id);
      const pb = frozen ? setB.get(id) : b;
      const ps = pose(d, pb + d.k * 0.13, frozen), sz = d.sz;
      const gl = groove[id] || 0, col = COLORS[p.color % 16];
      // shadow + groove aura
      x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(d.x, d.y + sz * 0.42, sz * 0.36 * (1 + ps.dy / 200), 12, 0, 0, 7); x.fill();
      if (gl && music) {
        x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = col + (gl >= 3 ? '66' : gl === 2 ? '44' : '26');
        x.beginPath(); x.arc(d.x + ps.dx, d.y + ps.dy, sz * (0.55 + 0.05 * Math.sin(t * 8)), 0, 7); x.fill(); x.restore();
        if (gl >= 2) for (let i = 0; i < gl + 1; i++) { const a = t * 3 + i * (Math.PI * 2 / (gl + 1)); x.fillStyle = i % 2 ? '#fff' : col; star(x, d.x + ps.dx + Math.cos(a) * sz * 0.6, d.y + ps.dy + Math.sin(a) * sz * 0.3 - sz * 0.25, 9, a); }
      }
      x.save(); x.translate(d.x + ps.dx, d.y + ps.dy + sz * 0.42); x.rotate(ps.rot); x.scale(ps.sx, ps.sy);
      const img = frozen ? frosted(p) || avatarImage(p.avatar, col) : avatarImage(p.avatar, col);
      if (img && (img.width || img.naturalWidth) && (img.complete !== false)) x.drawImage(img, -sz / 2, -sz * 0.92, sz, sz);
      if (p.crown) drawCrown(x, 0, -sz * 0.92 + 6, sz * 0.5, t);
      x.restore();
      if (frozen) { x.strokeStyle = '#ffffffcc'; x.lineWidth = 3; snowflake(x, d.x + sz * 0.38, d.y - sz * 0.5, 13, t * 0.3); }
      tags.push([p.name.slice(0, 10), d.x, d.y + sz * 0.62, Math.round(sz * 0.13), frozen ? '#dff9ff' : col]);
    }
    // name tags last, so the row in front never hides the row behind's names
    x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#0b0620';
    for (const [nm, tx, ty, fs, c] of tags) { x.font = `${fs}px Bungee`; x.strokeText(nm, tx, ty); x.fillStyle = c; x.fillText(nm, tx, ty); }
  }
  function drawSpotlight(dt) {
    if (music || st.sub === 'ready') return;
    holdT += dt;
    if (spot.lock && t - spot.lock.at < 0.9) { const d = pos.get(spot.lock.id); if (d) { spot.tx = d.x; spot.ty = d.y + d.sz * 0.3; } }
    else { spot.tx = CX + Math.sin(holdT * 0.9) * 620; spot.ty = 780 + Math.sin(holdT * 1.7) * 140; }
    spot.x += (spot.tx - spot.x) * Math.min(1, dt * 5); spot.y += (spot.ty - spot.y) * Math.min(1, dt * 5);
    x.fillStyle = 'rgba(4,8,30,.5)'; x.fillRect(0, FLOOR_Y - 10, W, H - FLOOR_Y + 10); // the room goes dark
    x.save(); x.globalCompositeOperation = 'lighter';
    const g = x.createLinearGradient(CX, 100, spot.x, spot.y); g.addColorStop(0, 'rgba(230,250,255,.45)'); g.addColorStop(1, 'rgba(180,240,255,.12)');
    x.fillStyle = g; x.beginPath(); x.moveTo(CX - 16, 140); x.lineTo(CX + 16, 140); x.lineTo(spot.x + 150, spot.y); x.lineTo(spot.x - 150, spot.y); x.closePath(); x.fill();
    const rg = x.createRadialGradient(spot.x, spot.y, 10, spot.x, spot.y, 170); rg.addColorStop(0, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = rg; x.beginPath(); x.ellipse(spot.x, spot.y, 170, 60, 0, 0, 7); x.fill();
    x.restore();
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
  function drawTempts(dt) {
    for (let i = tempts.length - 1; i >= 0; i--) {
      const m = tempts[i]; m.t += dt;
      const d = pos.get(m.to), from = crewPos.get(m.from) || { x: m.fx, y: 360 };
      if (!d || m.t > 2.6) { tempts.splice(i, 1); continue; }
      const fly = ease(m.t / 0.55), hx = d.x, hy = d.y - d.sz * 0.75;
      let px = lerp(from.x, hx, fly), py = lerp(from.y, hy, fly) - Math.sin(fly * Math.PI) * 160;
      if (m.t > 0.55) { const k = m.t - 0.55; px = hx + Math.cos(k * 7) * d.sz * 0.45; py = hy + Math.sin(k * 11) * 26; }
      if (!m.sounded && m.t > 0.5) { m.sounded = true; ctx.sound.play(m.kind); }
      const a = m.t > 2.3 ? (2.6 - m.t) / 0.3 : 1;
      x.save(); x.globalAlpha = Math.max(0, a); x.translate(px, py);
      if (m.kind === 'bee') {
        x.rotate(Math.sin(m.t * 12) * 0.3);
        x.fillStyle = '#ffffffcc'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 6, -18 + Math.sin(m.t * 60) * 3, 10, 16, s * 0.5, 0, 7); x.fill(); }
        x.fillStyle = '#FFE600'; x.strokeStyle = '#140a2e'; x.lineWidth = 4; x.beginPath(); x.ellipse(0, 0, 26, 19, 0, 0, 7); x.fill(); x.stroke();
        x.fillStyle = '#140a2e'; x.fillRect(-8, -18, 7, 36); x.fillRect(6, -17, 7, 34);
        x.beginPath(); x.arc(20, -4, 3, 0, 7); x.fill();
      } else if (m.kind === 'horn') {
        x.rotate(-0.3 + Math.sin(m.t * 20) * 0.08);
        x.fillStyle = '#FF2E88'; x.strokeStyle = '#140a2e'; x.lineWidth = 4;
        x.beginPath(); x.roundRect(-30, -10, 26, 32, 8); x.fill(); x.stroke();
        x.fillStyle = '#FFE600'; x.beginPath(); x.moveTo(-6, -4); x.lineTo(30, -24); x.lineTo(30, 22); x.lineTo(-6, 10); x.closePath(); x.fill(); x.stroke();
        if (m.t > 0.55) { x.strokeStyle = '#fff'; x.lineWidth = 4; for (let k = 0; k < 3; k++) { const r = 14 + ((m.t * 90 + k * 14) % 42); x.globalAlpha = Math.max(0, a * (1 - r / 56)); x.beginPath(); x.arc(30, 0, r, -0.7, 0.7); x.stroke(); } }
      } else {
        const bump = m.t > 0.55 ? Math.abs(Math.sin((m.t - 0.55) * Math.PI / 0.27)) * -14 : 0;
        x.translate(0, bump);
        x.fillStyle = '#A259FF'; x.strokeStyle = '#140a2e'; x.lineWidth = 4;
        x.beginPath(); x.ellipse(0, 10, 28, 10, 0, 0, 7); x.fill(); x.stroke(); x.fillRect(-28, -10, 56, 20); x.strokeRect(-28, -10, 56, 20);
        x.fillStyle = '#E8F4FF'; x.beginPath(); x.ellipse(0, -10, 28, 10, 0, 0, 7); x.fill(); x.stroke();
        if (m.t > 0.55) { x.font = '22px Bungee'; x.textAlign = 'center'; x.fillStyle = '#FFE600'; x.fillText('BOOM BOOM', 0, -32); }
      }
      x.restore();
      // whose idea it was: their critter face trails the sticker
      const fp = ctx.P(m.from);
      if (fp && m.t < 2.3) { const img = avatarImage(fp.avatar, COLORS[fp.color % 16]); if (img.complete && img.naturalWidth) { x.globalAlpha = 0.9; x.drawImage(img, px - 64, py - 4, 40, 40); x.globalAlpha = 1; } }
    }
  }
  function drawNotes(dt) {
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i]; n.t += dt; if (n.t > 1.4) { notes.splice(i, 1); continue; }
      x.globalAlpha = 1 - n.t / 1.4; x.fillStyle = n.c; x.strokeStyle = n.c; x.lineWidth = 4;
      const nx = n.x + Math.sin(n.t * 6) * 12, ny = n.y - n.t * 90;
      x.beginPath(); x.ellipse(nx, ny, 9, 7, -0.4, 0, 7); x.fill(); x.beginPath(); x.moveTo(nx + 8, ny); x.lineTo(nx + 8, ny - 28); x.lineTo(nx + 20, ny - 22); x.stroke();
      x.globalAlpha = 1;
    }
  }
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
  function draw(dt) {
    t += dt; flash = Math.max(0, flash - dt * 2.2); lightsOff = Math.max(0, lightsOff - dt); fakeT += dt;
    const g = st; if (!g.alive) return;
    const b = beatNow();
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.shadowBlur = 0; x.globalCompositeOperation = 'source-over';
    drawRoom(b, dt);
    drawSpecks(b);
    drawBooth(b);
    drawCrew(b);
    drawFloor(b);
    drawSpotlight(dt);
    drawWinners(dt);
    drawDancers(b);
    drawZaps(dt);
    drawTempts(dt);
    drawNotes(dt);
    drawLabels(dt);
    if (lightsOff > 0) { x.fillStyle = `rgba(2,4,16,${Math.min(0.75, lightsOff * 3)})`; x.fillRect(0, 0, W, H); }
    if (flash > 0) { x.fillStyle = `rgba(220,250,255,${flash * 0.75})`; x.fillRect(0, 0, W, H); }
    if (fakeT < 0.42 && Math.random() < 0.5) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 0, W, H); }
    // music notes float off good dancers on the beat
    if (music && Math.floor(b) !== drawNotes.lastBeat) {
      drawNotes.lastBeat = Math.floor(b);
      for (const id of g.alive) if ((groove[id] || 0) >= 1 && Math.random() < 0.6) { const d = pos.get(id), p = ctx.P(id); if (d && p) notes.push({ x: d.x + (Math.random() - 0.5) * d.sz * 0.6, y: d.y - d.sz * 0.7, t: 0, c: COLORS[p.color % 16] }); }
    }
    if (g.sub === 'ready' && g.ends) { const sec = Math.ceil((g.ends - ctx.now()) / 1000); if (sec !== lastSec && sec > 0 && sec <= 3) { lastSec = sec; ctx.sound.play('beep'); ctx.fx.text(String(sec), CX, 640, { color: ICE, size: 160, life: 0.9 }); } } else lastSec = -1;
  }
  function freezeBanner() {
    const b = ctx.banner(`FREEZE!`, ICE, { size: 230, top: 300 });
    b.classList.add('fzban');
    for (let i = 0; i < 6; i++) ctx.fx.burst(300 + i * 264, 420, { n: 16, colors: [ICE, '#fff'], speed: 700, shape: 'spark', size: 7, gravity: 400 });
  }
  return {
    enter(root, s) {
      ctx.bg.on = false;
      el = document.createElement('div'); el.className = 'fz';
      el.innerHTML = `<canvas class="gcv" width="${W}" height="${H}"></canvas><div class="top"></div>`;
      root.appendChild(el); x = el.querySelector('canvas').getContext('2d');
      const g = s.game || {};
      if (g.music) { bpm = g.bpm; beat0 = g.beat0; music = false; } else { ctx.sound.cut(); music = false; cutB = 0; }
      hud(s);
      if (g.sub === 'cut' || g.sub === 'hold') for (const id of g.alive || []) setB.set(id, 0);
    },
    update(s) { hud(s); },
    exit() { ctx.bg.on = true; },
    event(m) {
      if (m.k === 'music') { startMusic(m.bpm, m.beat0, false); ctx.banner('DANCE!', PINK, { size: 190, top: 330 }); ctx.sound.play('go'); }
      else if (m.k === 'resume') {
        setB.clear(); spot.lock = null; holdT = 0;
        for (const m2 of tempts) m2.t = Math.max(m2.t, 2.3); // the tricks fade as the music comes back
        startMusic(m.bpm, m.beat0, true);
        flash = 0.5;
        for (const id of st.alive || []) { const d = pos.get(id); if (d) ctx.fx.burst(d.x, d.y - d.sz * 0.3, { n: 14, colors: [PINK, ICE, '#FFE600'], speed: 420, size: 9 }); }
        if (m.speedUp) setTimeout(() => ctx.banner(`SPEED UP!<small>${m.bpm} BEATS A MINUTE</small>`, '#FFE600', { size: 150, top: 330 }), 250);
        else ctx.banner('DANCE!', PINK, { size: 150, top: 360 });
      } else if (m.k === 'cut') {
        cutMusic(); ctx.sound.play('scratch');
        setB.clear(); for (const id of m.set || []) setB.set(id, cutB);
        flash = 1; lightsOff = 0.18; ctx.fx.shake(18, 0.35); holdT = 0;
        freezeBanner();
      } else if (m.k === 'fzSet') {
        if (!setB.has(m.id)) { setB.set(m.id, beatNow()); const d = pos.get(m.id); if (d) { ctx.fx.burst(d.x, d.y - d.sz * 0.4, { n: 10, colors: [ICE, '#fff'], speed: 260, size: 5, shape: 'spark' }); } ctx.sound.play('tick', { hi: Math.random() < 0.5 }); }
      } else if (m.k === 'lock') {
        for (const id of st.alive || []) if (!setB.has(id)) setB.set(id, cutB);
      } else if (m.k === 'fake') {
        ctx.sound.play('scratch'); ctx.sound.skip(420); fakeT = 0; lightsOff = 0.42;
        setTimeout(() => { const b = ctx.banner('JUST KIDDING!', PINK, { size: 140, top: 340 }); b.classList.add('fzwink'); }, 430);
      } else if (m.k === 'zap') {
        const d = pos.get(m.id); if (!d) return;
        zaps.push({ id: m.id, x: d.x, y: d.y, sz: d.sz, t: 0, dur: 2.1, label: WHY[m.why] || 'OUT!' });
        spot.lock = { id: m.id, at: t };
        ctx.sound.play('zap'); setTimeout(() => ctx.sound.play('crack'), 260);
        ctx.fx.shake(14, 0.3); ctx.fx.ring(d.x, d.y - d.sz * 0.3, ICE, 260, 0.5, 12);
        ctx.fx.burst(d.x, d.y - d.sz * 0.3, { n: 50, colors: [ICE, '#fff', '#9fd8ff'], speed: 800, shape: 'spark', size: 10, gravity: 500 });
        for (const by of m.by || []) { const cp = crewPos.get(by), bp = ctx.P(by); if (cp && bp) labels.push({ text: 'GOT ’EM!', x: cp.x, y: cp.y - 80, c: COLORS[bp.color % 16], t: 0, life: 1.6, size: 26 }); }
        if (m.left === 2 || m.left === 1) setTimeout(() => ctx.banner(m.left === 1 ? 'ONE LEFT!' : 'FINAL TWO!', '#FFE600', { size: 120, top: 360 }), 900);
      } else if (m.k === 'nobody') {
        ctx.banner('NOBODY FROZE?!<small>IS THE SOUND ON? EVERYONE’S SAFE THIS TIME</small>', '#FFE600', { size: 110, top: 330 });
      } else if (m.k === 'tempt') {
        const cp = crewPos.get(m.from);
        tempts.push({ from: m.from, to: m.to, kind: m.kind, t: 0, fx: cp ? cp.x : CX });
        hypes.set(m.from, t);
      } else if (m.k === 'hype') {
        hypes.set(m.id, t);
        const cp = crewPos.get(m.id), p = ctx.P(m.id);
        if (cp && p && Math.random() < 0.5) ctx.fx.burst(cp.x, cp.y - 40, { n: 6, colors: [COLORS[p.color % 16], '#fff', '#FFE600'], speed: 380, size: 7 });
        if (Math.random() < 0.3) ctx.sound.play('pop');
      } else if (m.k === 'groove') {
        const d = pos.get(m.id), p = ctx.P(m.id);
        if (d && p && m.lvl >= 2) labels.push({ text: m.lvl >= 3 ? 'ON FIRE!' : 'GROOVY!', x: d.x, y: d.y - d.sz * 0.95, c: COLORS[p.color % 16], t: 0, life: 1.2, size: 28 });
      } else if (m.k === 'done') {
        setB.clear(); doneIds = m.ids || []; winT = 0;
        for (const m2 of tempts) m2.t = Math.max(m2.t, 2.3);
        startMusic(m.bpm, m.beat0, true);
        ctx.sound.play('win'); ctx.fx.confetti(220);
        const names = doneIds.map((id) => esc(ctx.P(id)?.name || '')).filter(Boolean);
        // sits in the strip of floor between the DJ desk and the back row, so the booth and the winners stay in view
        // (with three rows on the floor the back row stands right under it, so the names stay on the critters)
        ctx.banner(`${doneIds.length > 1 ? 'LAST ONES STANDING' : 'LAST ONE STANDING'}${spots.length > 11 ? '' : `<small>${names.join(' · ')}</small>`}`, '#FFE600', { size: 78, top: 436, stay: true })?.classList.add('fzdone');
      }
    },
    // own clock: the shell caps dt at 50ms, which would stretch every zap and flash on a slow TV
    render(dt, tt) { if (!x) return; const real = tt != null && renderT ? Math.min(0.25, Math.max(0, tt - renderT)) : dt; renderT = tt; draw(real || dt); },
  };
}
