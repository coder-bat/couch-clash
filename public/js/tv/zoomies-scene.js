// Zoomies Grand Prix: a broadcast-style race scene for the TV, drawn on one canvas.
// No DOM in here, so the same scene can be rendered headless for previews.
import { DOGS, drawDog } from '../common/meta.js';

const W = 1920, H = 1080, VX = 960;
const S0 = 0.6, S1 = 1.16, Y0 = 560, Y1 = 1062; // track perspective: depth scale at the back and front edge
const B = (Y1 - Y0) / (S1 - S0);
const yOfS = (s) => Y0 + (s - S0) * B;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const AIR = 0.62;
const FONT = 'Bungee', BODY = 'Rubik';

// Seeded random so the stands and skyline look the same every race.
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const RAINBOW = ['#FF4D4D', '#FF8A00', '#FFE600', '#B6FF00', '#00E5FF', '#A259FF'];
const CROWD_COLS = ['#FF2E88', '#00E5FF', '#B6FF00', '#FF8A00', '#A259FF', '#FFE600', '#FF4D4D', '#00FFA3', '#3D7BFF', '#FF66F5', '#FFB27A', '#7FD4FF'];

export class ZoomiesScene {
  // opts: P(id) -> player, col(player) -> colour, avatar(player) -> drawable image or null, now() -> server ms, perf() -> local ms
  constructor(opts) {
    this.o = opts;
    this.st = {}; this.cur = null; this.prev = null; this.tCur = 0; this.tPrev = 0;
    this.cam = { x: 60, span: 300 }; this.camInit = false;
    this.parts = []; this.calls = []; this.flash = 0; this.shake = 0; this.t = 0; this.hype = 0;
    this.finAt = new Map(); this.places = new Map(); this.rows = new Map(); this.lastSec = -1;
    this.hist = []; this.got = new Map(); this.sqv = null; this.sqSeen = new Set(); this.replay = null; this.firstFin = null; this.firstId = null; this.endT = 0; this.cheer = new Map();
    const r = seeded(7);
    this.sky = []; for (let i = 0; i < 46; i++) this.sky.push({ x: i * 62 + r() * 30, w: 40 + r() * 70, h: 60 + r() * 170, win: r() });
    this.stars = []; for (let i = 0; i < 90; i++) this.stars.push({ x: r() * W, y: r() * 330, s: r() * 2 + 0.5, p: r() * 6 });
    this.crowd = []; for (let i = 0; i < 260; i++) this.crowd.push({ x: r() * 1400, row: (r() * 6) | 0, c: CROWD_COLS[(r() * CROWD_COLS.length) | 0], p: r() * 6, arm: r() < 0.22 });
  }
  get n() { return (this.st.lanes || []).length || 1; }
  // depth scale of lane boundary k (0 = back edge, n = front edge), and of a dog's footline in lane i
  sB(k) { return S0 * Math.pow(S1 / S0, k / this.n); }
  sLane(i) { return this.sB(i + 0.64); }
  ppu() { return W / this.cam.span; }
  X(wx, s) { return VX + (wx - this.cam.x) * this.ppu() * s; }
  wxAt(sx, s) { return this.cam.x + (sx - VX) / (this.ppu() * s); }

  setState(st) {
    const was = this.st.sub, race = this.st.race;
    this.st = st || {};
    if (this.st.sub === 'ready' && (was !== 'ready' || race !== this.st.race)) {
      this.finAt.clear(); this.places.clear(); this.prev = this.cur = null; this.camInit = false; this.parts.length = 0; this.lastSec = -1;
      this.hist.length = 0; this.got.clear(); this.sqv = null; this.replay = null; this.firstFin = null; this.firstId = null; this.cheer.clear();
    }
    if (this.st.sub === 'raceEnd' && was !== 'raceEnd') { this.endT = 0; this.podiumPop = false; }
    (this.st.finished || []).forEach((id, i) => this.places.set(id, i + 1));
    // a TV that joins mid-squirrel picks the moment up from the state
    const q = this.st.sq;
    if (q && !this.sqSeen.has(q.n)) {
      const t0 = this.o.perf() - (this.o.now() - q.at), warn = (q.from - q.at) / 1000, dur = (q.until - q.from) / 1000;
      if (this.o.perf() - t0 < (warn + dur) * 1000) { this.sqSeen.add(q.n); this.sqv = { t0, warn, dur }; }
    }
  }
  frame(d) {
    this.prev = this.cur; this.tPrev = this.tCur; this.cur = d; this.tCur = this.o.perf();
    this.hist.push({ t: this.tCur, d }); while (!this.replay && this.hist.length > 2 && this.hist[0].t < this.tCur - 8000) this.hist.shift();
  }
  // where every dog is at local time vt (default now): [{id, i, x, air, stun, v, chase, zoom, mud, bones}]
  dogs(vt) {
    const g = this.st; if (!g.lanes) return [];
    const now = vt == null ? this.o.perf() : vt;
    let A = this.prev, Bf = this.cur, k = 1;
    if (vt != null && this.hist.length) {
      const h = this.hist; let j = h.length - 1; while (j > 0 && h[j].t > vt - 50) j--;
      const a = h[j], b = h[Math.min(h.length - 1, j + 1)];
      A = a.d; Bf = b.d; k = b === a ? 1 : clamp((vt - 50 - a.t) / Math.max(1, b.t - a.t), 0, 1);
    } else if (this.cur && this.prev) k = clamp((now - 50 - this.tPrev) / Math.max(1, this.tCur - this.tPrev), 0, 1.5);
    const len = g.len || 1000;
    return g.lanes.map((id, i) => {
      const d = Bf ? Bf[i] : null, p = A ? A[i] : null;
      let x = 0, air = 0, stun = 0, v = 0, f = 0;
      if (d) { x = p ? p[0] + (d[0] - p[0]) * k : d[0]; air = d[1]; stun = d[2]; v = d[3]; f = d[4] | 0; }
      if (x >= len - 0.01) {
        if (!this.finAt.has(id) && vt == null) this.finAt.set(id, now);
        const ts = this.finAt.has(id) ? Math.max(0, (now - this.finAt.get(id)) / 1000) : 0;
        x = len + 70 * (1 - Math.exp(-ts * 1.1)); v = 40 * Math.exp(-ts * 1.1);
      }
      return { id, i, x, air, stun, v, chase: f & 1, zoom: (f & 2) >> 1, mud: (f & 4) >> 2, bones: f >> 3 };
    });
  }
  // world text + confetti bits above a dog
  pop(d, text, col, n = 0, cols = null) {
    const s = this.sLane(d.i), pal = cols || [col, '#fff'];
    if (text) this.parts.push({ wx: d.x, s, h: 100, vx: 0, vh: 50, g: 0, life: 1.1, t: 0, text, col });
    for (let j = 0; j < n; j++) this.parts.push({ wx: d.x + (Math.random() - 0.5) * 10, s, h: 50, vx: (Math.random() - 0.5) * 60, vh: 60 + Math.random() * 160, g: 260, life: 0.8 + Math.random() * 0.4, t: 0, size: 4 + Math.random() * 5, col: pal[(Math.random() * pal.length) | 0], conf: 1, rot: Math.random() * 6 });
  }
  event(m) {
    const dogs = this.dogs(), d = dogs.find((q) => q.id === m.id);
    if (m.k === 'go') { this.call('GO!', '#B6FF00', 260); this.shake = 14; this.flash = 0.35; }
    else if (m.k === 'trip' && d) {
      const s = this.sLane(d.i);
      for (let j = 0; j < 18; j++) this.parts.push({ wx: d.x + Math.random() * 6, s, h: 6, vx: (Math.random() - 0.3) * 40, vh: 40 + Math.random() * 120, g: 320, life: 0.7 + Math.random() * 0.5, t: 0, size: 5 + Math.random() * 7, col: Math.random() < 0.5 ? '#6b4a2a' : '#a07a4c' });
      this.parts.push({ wx: d.x, s, h: 90, vx: 0, vh: 50, g: 0, life: 0.9, t: 0, text: 'OOF!', col: '#FF8A00' });
    } else if ((m.k === 'bone' || m.k === 'zoom') && d) {
      if (m.b >= 0) { if (!this.got.has(d.i)) this.got.set(d.i, new Set()); this.got.get(d.i).add(m.b); }
      if (m.k === 'zoom') {
        // several dogs can hit the zoomies on the same tick (good-dog treats): one shout, everyone's confetti
        const now = this.o.perf(), shout = now - (this.zoomShout || 0) > 400; if (shout) this.zoomShout = now;
        this.pop(d, shout ? 'ZOOMIES!' : '', '#FF66F5', 40, RAINBOW); this.shake = Math.max(this.shake, 6);
      }
      else {
        // the bone pops up off the dog with a few sparkles; the tag's pips show the count
        const s = this.sLane(d.i);
        this.parts.push({ wx: d.x, s, h: 70, vx: 10, vh: 220, g: 380, life: 0.75, t: 0, size: 16, col: '#fff', bone: 1, rot: 0 });
        for (let j = 0; j < 8; j++) this.parts.push({ wx: d.x, s, h: 70, vx: (Math.random() - 0.5) * 80, vh: 40 + Math.random() * 140, g: 200, life: 0.5, t: 0, size: 3 + Math.random() * 3, col: j % 2 ? '#FFE600' : '#fff' });
      }
    } else if (m.k === 'chase' && d) {
      const s = this.sLane(d.i);
      for (let j = 0; j < 10; j++) this.parts.push({ wx: d.x, s, h: 30, vx: (Math.random() - 0.5) * 70, vh: 60 + Math.random() * 120, g: 300, life: 0.6, t: 0, size: 4 + Math.random() * 4, col: j % 2 ? '#FF8A00' : '#c8692a' });
    } else if (m.k === 'mud' && d) {
      const s = this.sLane(d.i);
      for (let j = 0; j < 14; j++) this.parts.push({ wx: d.x + Math.random() * 6, s, h: 2, vx: (Math.random() - 0.2) * 50, vh: 60 + Math.random() * 120, g: 360, life: 0.6 + Math.random() * 0.4, t: 0, size: 4 + Math.random() * 6, col: Math.random() < 0.5 ? '#5a3a1e' : '#7a5230' });
    } else if (m.k === 'squirrel') {
      if (!this.sqSeen.has(m.n)) { this.sqSeen.add(m.n); this.sqv = { t0: this.o.perf(), warn: m.warn, dur: m.dur }; }
    } else if (m.k === 'goodDog') {
      const ids = m.ids || [];
      this.call(ids.length ? `${ids.length} GOOD DOG${ids.length === 1 ? '' : 'S'}!` : 'BAD DOGS!', ids.length ? '#B6FF00' : '#FF4D4D', 120, 1.4, 330);
      const now = this.o.perf(); for (const id of ids) this.cheer.set(id, now);
    } else if (m.k === 'jump' && d) {
      const s = this.sLane(d.i);
      for (let j = 0; j < 6; j++) this.parts.push({ wx: d.x - 4, s, h: 2, vx: -20 - Math.random() * 30, vh: 20 + Math.random() * 40, g: 200, life: 0.5, t: 0, size: 6 + Math.random() * 6, col: 'rgba(214,240,170,.55)', puff: 1 });
    } else if (m.k === 'finish') {
      this.places.set(m.id, m.place);
      const i = (this.st.lanes || []).indexOf(m.id), s = this.sLane(Math.max(0, i)), p = this.o.P(m.id), col = this.o.col(p);
      const cols = m.place === 1 ? [col, '#FFE600', '#fff', '#FF2E88'] : [col, '#fff'];
      for (let j = 0; j < (m.place === 1 ? 90 : 26); j++) this.parts.push({ wx: (this.st.len || 1000) + 6, s, h: 40, vx: 20 + Math.random() * 90, vh: 80 + Math.random() * 300, g: 240, life: 1.4 + Math.random(), t: 0, size: 6 + Math.random() * 8, col: cols[(Math.random() * cols.length) | 0], conf: 1, rot: Math.random() * 6 });
      if (m.place === 1) { this.call(`${(p && p.name) || ''} WINS!`, col, 120); this.flash = 0.5; this.shake = 18; this.firstFin = m.time; this.firstId = m.id; }
      // neck and neck for the win: play the last moment back in slow motion
      if (m.place === 2 && m.photo && this.firstFin != null && !this.replay && this.hist.length > 10) {
        const t2 = this.o.perf();
        // never cover a squirrel freeze that's still on: wait for it to end
        const q = this.sqv, sqEnd = q ? q.t0 + (q.warn + q.dur) * 1000 + 300 : 0;
        this.replay = { start: Math.max(t2 + 700, sqEnd), from: t2 - 1500, to: t2 + 300, rate: 0.3, ids: [this.firstId, m.id] };
      }
    }
  }
  call(text, col, size, life = 1.3, y = 400) { this.calls.push({ text, col, size, life, t: 0, y }); }

  updateCamera(dogs, dt) {
    const g = this.st, len = g.len || 1000;
    const live = dogs.filter((d) => d.x < len);
    const pool = live.length ? live : dogs;
    if (!pool.length) return;
    const xs = pool.map((d) => d.x).sort((a, b) => b - a);
    const lead = xs[0], tail = xs[Math.min(xs.length - 1, Math.floor(xs.length * 0.85))];
    const span = clamp(lead - tail + 150, 230, 520);
    let cx = lead - span * 0.2;
    cx = clamp(cx, span * 0.26, len - span * 0.12);
    if (!this.camInit) { this.cam.x = cx; this.cam.span = span; this.camInit = true; return; }
    const k = 1 - Math.exp(-dt * 2.2);
    this.cam.x = lerp(this.cam.x, cx, k); this.cam.span = lerp(this.cam.span, span, 1 - Math.exp(-dt * 1.2));
  }

  render(x, dt) {
    const g = this.st; if (!g.lanes) { this.t += dt; return; }
    const pnow = this.o.perf(), len0 = g.len || 1000;
    let vt = null, rp = this.replay;
    if (rp && pnow >= rp.start) { vt = rp.from + (pnow - rp.start) * rp.rate; if (vt > rp.to) { this.replay = rp = null; vt = null; } }
    const replaying = vt != null;
    this.t += dt * (replaying ? 0.3 : 1);
    const dogs = this.dogs(replaying ? vt : undefined);
    if (replaying) { const k = 1 - Math.exp(-dt * 4); this.cam.x = lerp(this.cam.x, len0 - 40, k); this.cam.span = lerp(this.cam.span, 190, k); }
    else this.updateCamera(dogs, dt);
    this.replaying = replaying;
    const lead = dogs.reduce((m, d) => Math.max(m, d.x), 0), len = g.len || 1000;
    // order with a little hysteresis so the tower doesn't flicker when two dogs are neck and neck
    const prevRank = this.rank || new Map();
    const sorted = dogs.slice().sort((a, b) => (Math.abs(a.x - b.x) < 1.2 && prevRank.has(a.id) && prevRank.has(b.id) ? prevRank.get(a.id) - prevRank.get(b.id) : b.x - a.x));
    this.rank = new Map(sorted.map((d, r) => [d.id, r]));
    const close = sorted.length > 1 && lead > len * 0.75 && lead < len && sorted[0].x - sorted[1].x < 12;
    this.hype = lerp(this.hype, close ? 1 : g.sub === 'race' ? 0.35 : 0.1, 1 - Math.exp(-dt * 3));

    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.shadowBlur = 0;
    if (this.shake > 0.2) { x.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); this.shake *= Math.exp(-dt * 7); }
    this.drawSky(x); this.drawStands(x); this.drawTrack(x, g);
    this.drawLanes(x, g, dogs);
    this.drawParts(x, replaying ? dt * 0.3 : dt);
    if (!replaying) this.drawOffscreen(x, dogs, sorted);
    x.restore();
    if (replaying) this.drawReplay(x, g, rp, vt);
    else {
      this.drawHud(x, g, dogs, sorted, dt);
      this.drawSquirrelMoment(x, dogs);
    }
    this.drawCalls(x, dt, g);
    if (g.sub === 'raceEnd' && g.results && !this.replay) this.drawPodium(x, g, dt);
    if (this.flash > 0) { x.fillStyle = `rgba(255,255,255,${this.flash * 0.5})`; x.fillRect(0, 0, W, H); this.flash = Math.max(0, this.flash - dt * 1.6); }
    // vignette
    const v = x.createRadialGradient(VX, 560, 500, VX, 560, 1150); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
    x.fillStyle = v; x.fillRect(0, 0, W, H);
  }

  // ------------------------------------------------------------ backdrop
  drawSky(x) {
    const ppu = this.ppu(), cx = this.cam.x;
    const sk = x.createLinearGradient(0, 0, 0, 470); sk.addColorStop(0, '#02080a'); sk.addColorStop(0.55, '#06281a'); sk.addColorStop(1, '#1d5a2c');
    x.fillStyle = sk; x.fillRect(0, 0, W, 480);
    for (const s of this.stars) { x.globalAlpha = 0.35 + 0.35 * Math.sin(this.t * 2 + s.p); x.fillStyle = '#e8ffd6'; x.fillRect(s.x, s.y, s.s, s.s); }
    x.globalAlpha = 1;
    // neon sun with scan-line cuts
    const sx = 1380 - cx * ppu * 0.01, sy = 300, R = 190;
    const sg = x.createLinearGradient(0, sy - R, 0, sy + R); sg.addColorStop(0, '#fff36b'); sg.addColorStop(0.6, '#ff8a00'); sg.addColorStop(1, '#ff2e88');
    x.save(); x.shadowColor = '#ff8a00'; x.shadowBlur = 80; x.fillStyle = sg; x.beginPath(); x.arc(sx, sy, R, 0, Math.PI * 2); x.fill(); x.restore();
    x.fillStyle = '#06281a'; for (let i = 0; i < 7; i++) { const yy = sy + 10 + i * 22, hh = 3 + i * 2.2; x.fillRect(sx - R, yy, R * 2, hh); }
    // skyline, slow parallax
    const off = (cx * ppu * 0.06) % 2900;
    x.fillStyle = '#041a10';
    for (let rep = -1; rep < 2; rep++) for (const b of this.sky) {
      const bx = b.x + rep * 2900 - off; if (bx > W || bx + b.w < 0) continue;
      x.fillRect(bx, 470 - b.h, b.w, b.h);
    }
    for (let rep = -1; rep < 2; rep++) for (const b of this.sky) {
      const bx = b.x + rep * 2900 - off; if (bx > W || bx + b.w < 0) continue;
      for (let wy = 480 - b.h + 12; wy < 450; wy += 18) for (let wx = bx + 8; wx < bx + b.w - 10; wx += 16) {
        const on = Math.sin(wx * 12.9898 + wy * 78.233) * 43758.5453 % 1;
        if (Math.abs(on) < 0.25 * b.win) { x.fillStyle = Math.abs(on) < 0.06 ? '#b6ff00' : '#ffe9a8'; x.globalAlpha = 0.55; x.fillRect(wx, wy, 6, 8); }
      }
    }
    x.globalAlpha = 1;
  }
  drawStands(x) {
    const ppu = this.ppu(), MOD = 1400;
    const off = ((this.cam.x * ppu * 0.38) % MOD + MOD) % MOD;
    const top = 352, bot = 538;
    // stand body
    const sg = x.createLinearGradient(0, top, 0, bot); sg.addColorStop(0, '#10101e'); sg.addColorStop(1, '#1b1730');
    x.fillStyle = sg; x.fillRect(0, top, W, bot - top);
    // roof with neon underglow
    x.fillStyle = '#0a0a14'; x.beginPath(); x.moveTo(0, top - 26); x.lineTo(W, top - 26); x.lineTo(W, top + 6); x.lineTo(0, top + 6); x.fill();
    x.save(); x.shadowColor = '#B6FF00'; x.shadowBlur = 24; x.fillStyle = '#B6FF00'; x.fillRect(0, top + 4, W, 3); x.restore();
    // tier lines
    x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2;
    for (let r = 0; r < 6; r++) { const yy = top + 22 + r * 25; x.beginPath(); x.moveTo(0, yy + 8); x.lineTo(W, yy + 8); x.stroke(); }
    // crowd: heads bob harder when the race is close
    const amp = 2 + this.hype * 7, spd = 7 + this.hype * 6;
    for (let rep = -1; rep < 2; rep++) for (const c of this.crowd) {
      const cxp = c.x + rep * MOD - off; if (cxp < -20 || cxp > W + 20) continue;
      const yy = top + 22 + c.row * 25 - Math.abs(Math.sin(this.t * spd + c.p)) * amp;
      x.fillStyle = c.c; x.globalAlpha = 0.55 + c.row * 0.07;
      x.beginPath(); x.arc(cxp, yy, 8, 0, Math.PI * 2); x.fill();
      x.fillRect(cxp - 9, yy + 6, 18, 10);
      if (c.arm) { x.strokeStyle = c.c; x.lineWidth = 3; x.beginPath(); x.moveTo(cxp + 7, yy + 6); x.lineTo(cxp + 14 + Math.sin(this.t * 10 + c.p) * 5, yy - 12); x.stroke(); }
    }
    x.globalAlpha = 1;
    // neon boards along the stand front
    const boards = [['ZOOMIES GRAND PRIX', '#B6FF00'], ['GOOD BOYS ONLY', '#FF2E88'], ['ZOOM ZOOM', '#00E5FF'], ['WHO LET THE DOGS OUT', '#FFE600']];
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let rep = -1; rep < 3; rep++) for (let b = 0; b < 2; b++) {
      const bx = rep * MOD + b * 700 + 260 - off; if (bx < -400 || bx > W + 400) continue;
      const [txt, col] = boards[((rep + 4) * 2 + b) % boards.length];
      x.fillStyle = '#07040f'; x.fillRect(bx - 230, bot - 40, 460, 34);
      x.save(); x.font = `24px ${FONT}`; x.shadowColor = col; x.shadowBlur = 18; x.fillStyle = col; x.fillText(txt, bx, bot - 22); x.restore();
      x.strokeStyle = col; x.globalAlpha = 0.5; x.lineWidth = 2; x.strokeRect(bx - 230, bot - 40, 460, 34); x.globalAlpha = 1;
    }
    // floodlight towers with light cones
    for (let rep = -1; rep < 2; rep++) {
      const lx = rep * MOD + 1080 - off; if (lx < -200 || lx > W + 200) continue;
      x.fillStyle = '#0a0a14'; x.fillRect(lx - 5, 150, 10, top - 150);
      x.fillStyle = '#fffbe6'; for (let j = 0; j < 4; j++) for (let q = 0; q < 2; q++) { x.fillRect(lx - 34 + j * 18, 134 + q * 16, 14, 12); }
      const cg = x.createLinearGradient(0, 150, 0, 700); cg.addColorStop(0, 'rgba(255,251,230,.16)'); cg.addColorStop(1, 'rgba(255,251,230,0)');
      x.fillStyle = cg; x.beginPath(); x.moveTo(lx - 40, 150); x.lineTo(lx + 40, 150); x.lineTo(lx + 420, 700); x.lineTo(lx - 420, 700); x.fill();
    }
  }
  // ------------------------------------------------------------ track
  drawTrack(x, g) {
    const len = g.len || 1000, sF = S1 + 0.06, yF = yOfS(sF);
    // turf base
    const tg = x.createLinearGradient(0, Y0, 0, H); tg.addColorStop(0, '#2b6b2b'); tg.addColorStop(1, '#17421c');
    x.fillStyle = tg; x.fillRect(0, Y0 - 4, W, H - Y0 + 4);
    // mowing stripes in perspective
    const a = Math.floor(this.wxAt(0, S0) / 20) * 20 - 20, b = this.wxAt(W, S0) + 20;
    x.fillStyle = 'rgba(190,255,120,.07)';
    for (let wx = a; wx < b; wx += 40) {
      x.beginPath(); x.moveTo(this.X(wx, S0), Y0); x.lineTo(this.X(wx + 20, S0), Y0); x.lineTo(this.X(wx + 20, sF), yF); x.lineTo(this.X(wx, sF), yF); x.fill();
    }
    // lane lines
    for (let k = 0; k <= this.n; k++) {
      const yy = yOfS(this.sB(k)); x.fillStyle = k === 0 || k === this.n ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.22)';
      x.fillRect(0, yy - 1, W, k === 0 || k === this.n ? 3 : 2);
    }
    // back rail with posts and distance boards
    x.fillStyle = '#e9f5e4'; x.fillRect(0, Y0 - 16, W, 4);
    for (let wx = Math.floor(this.wxAt(0, S0 * 0.96) / 25) * 25; wx < this.wxAt(W, S0 * 0.96) + 25; wx += 25) {
      const px = this.X(wx, S0 * 0.96); x.fillRect(px - 2, Y0 - 16, 4, 14);
      if (wx > 0 && wx < len && wx % 100 === 0) {
        x.fillStyle = '#d8e4d0'; x.fillRect(px - 2, Y0 - 104, 4, 90);
        x.fillStyle = '#0b1a0f'; rr(x, px - 32, Y0 - 136, 64, 34, 6); x.fill(); x.strokeStyle = '#B6FF00'; x.lineWidth = 2; x.stroke();
        x.font = `19px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#B6FF00'; x.fillText(String(len - wx), px, Y0 - 118);
        x.fillStyle = '#e9f5e4';
      }
    }
    // starting gates behind the line
    if (this.X(0, S0) > -50) {
      for (let i = 0; i < this.n; i++) {
        const sa = this.sB(i), sb = this.sB(i + 1), p = this.o.P(g.lanes[i]), col = this.o.col(p);
        x.fillStyle = col; x.globalAlpha = 0.28;
        x.beginPath(); x.moveTo(this.X(-26, sa), yOfS(sa)); x.lineTo(this.X(-2, sa), yOfS(sa)); x.lineTo(this.X(-2, sb), yOfS(sb)); x.lineTo(this.X(-26, sb), yOfS(sb)); x.fill();
        x.globalAlpha = 1; const sm = (sa + sb) / 2;
        x.font = `${Math.round(30 * sm)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.75)';
        x.fillText(String(i + 1), this.X(-14, sm), yOfS(sm));
      }
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(this.X(0, S0), Y0); x.lineTo(this.X(1.6, S0), Y0); x.lineTo(this.X(1.6, S1), Y1); x.lineTo(this.X(0, S1), Y1); x.fill();
    }
    // finish: checkered band and a neon gantry behind the track
    const fx0 = this.X(len, S0);
    if (fx0 < W + 400) {
      const rows = this.n * 2, cols = 3, cw = 3;
      for (let r = 0; r < rows; r++) {
        const sa = this.sB(r / 2), sb = this.sB((r + 1) / 2);
        for (let c = 0; c < cols; c++) {
          x.fillStyle = (r + c) % 2 ? '#f4f4f4' : '#111';
          const w0 = len + c * cw, w1 = w0 + cw;
          x.beginPath(); x.moveTo(this.X(w0, sa), yOfS(sa)); x.lineTo(this.X(w1, sa), yOfS(sa)); x.lineTo(this.X(w1, sb), yOfS(sb)); x.lineTo(this.X(w0, sb), yOfS(sb)); x.fill();
        }
      }
      const gx = this.X(len + 4, S0 * 0.95);
      x.fillStyle = '#0a0a14'; x.fillRect(gx - 210, Y0 - 210, 10, 196); x.fillRect(gx + 200, Y0 - 210, 10, 196);
      x.fillStyle = '#07040f'; x.fillRect(gx - 230, Y0 - 262, 460, 70);
      x.save(); x.strokeStyle = '#FFE600'; x.shadowColor = '#FFE600'; x.shadowBlur = 20; x.lineWidth = 4; x.strokeRect(gx - 230, Y0 - 262, 460, 70);
      x.font = `48px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#FFE600'; x.fillText('FINISH', gx, Y0 - 226); x.restore();
      for (let j = 0; j < 2; j++) { const fx = gx - 205 + j * 410, wave = Math.sin(this.t * 6 + j) * 6; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r + c) % 2 ? '#fff' : '#111'; x.fillRect(fx + (j ? 4 : -50) + c * 12, Y0 - 190 + r * 12 + (c * wave) / 4, 12, 12); } }
    }
    // front rail
    x.fillStyle = '#0d2412'; x.fillRect(0, Y1 + 2, W, H - Y1);
    x.fillStyle = '#e9f5e4'; x.fillRect(0, Y1 + 6, W, 5);
    for (let wx = Math.floor(this.wxAt(0, sF) / 10) * 10; wx < this.wxAt(W, sF) + 10; wx += 10) { const px = this.X(wx, sF); x.fillRect(px - 3, Y1 + 6, 6, 20); }
  }
  // ------------------------------------------------------------ dogs, back lane to front
  drawLanes(x, g, dogs) {
    const len = g.len || 1000;
    let leader = null; for (const d of dogs) if (!leader || d.x > leader.x) leader = d;
    const winner = (g.finished || [])[0] || (leader && leader.id);
    for (let i = 0; i < this.n; i++) {
      const s = this.sLane(i), gy = yOfS(s), k = s * 1.5;
      // hurdles in this lane
      for (const ob of g.obstacles || []) {
        if (ob.k === 3) { this.drawMud(x, ob, s, gy, k); continue; }
        const ox = this.X(ob.x, s); if (ox < -80 || ox > W + 80) continue;
        this.drawHurdle(x, ob.k, ox, gy, k);
      }
      const got = this.got.get(i);
      (g.bones || []).forEach((b, bi) => {
        if (got && got.has(bi)) return;
        const bx = this.X(b.x, s); if (bx < -60 || bx > W + 60) return;
        const by = gy - (46 + Math.sin(this.t * 3 + b.x) * 4) * k;
        x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(bx, gy + 1, 12 * k, 3 * k, 0, 0, Math.PI * 2); x.fill();
        bone(x, bx, by, 15 * k, Math.sin(this.t * 2 + bi) * 0.25, true);
      });
      const d = dogs[i]; if (!d) continue;
      const id = g.lanes[i], p = this.o.P(id), col = this.o.col(p), breed = DOGS[(g.breed || {})[id] || 0];
      const px = this.X(d.x, s); if (px < -160 || px > W + 160) continue;
      const jumpH = d.air > 0 ? Math.sin(Math.PI * clamp(1 - d.air / AIR, 0, 1)) * 70 * k : 0;
      const sink = d.mud && !d.air ? 5 * k : 0;
      // zoomies: a wavy rainbow streams out behind
      if (d.zoom && !d.chase) {
        const L = 260 * k, bh = 5 * k;
        RAINBOW.forEach((c, j) => {
          x.strokeStyle = c; x.lineWidth = bh; x.globalAlpha = 0.85; x.beginPath();
          for (let q = 0; q <= 20; q++) { const u = q / 20, xx = px - 30 * k - u * L, yy = gy - jumpH - (52 - j * bh / k) * k + Math.sin(this.t * 14 - u * 9) * 6 * k * u; q ? x.lineTo(xx, yy) : x.moveTo(xx, yy); }
          x.stroke();
        });
        x.globalAlpha = 1;
        if (Math.random() < 0.5) this.parts.push({ wx: d.x - 8, s, h: 30 + Math.random() * 40, vx: -30, vh: 10, g: 0, life: 0.5, t: 0, size: 3 + Math.random() * 3, col: RAINBOW[(Math.random() * 6) | 0], conf: 1, rot: 0 });
      }
      // shadow
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(px + 4 * k, gy + 2, 34 * k * (1 - jumpH / (140 * k) * 0.5), 6 * k, 0, 0, Math.PI * 2); x.fill();
      const isLead = id === winner && g.sub !== 'ready' && !this.replaying;
      if (isLead) { const rg = x.createRadialGradient(px, gy, 0, px, gy, 70 * k); rg.addColorStop(0, 'rgba(255,230,0,.45)'); rg.addColorStop(1, 'rgba(255,230,0,0)'); x.fillStyle = rg; x.beginPath(); x.ellipse(px, gy, 70 * k, 16 * k, 0, 0, Math.PI * 2); x.fill(); }
      // speed lines
      if (d.v > 22 && !d.stun && !d.zoom) {
        x.strokeStyle = col; x.lineCap = 'round';
        for (let j = 0; j < 3; j++) { const yy = gy - (14 + j * 12) * k - jumpH; const L = (d.v - 18) * 2.2 * k * (1 - j * 0.2); x.globalAlpha = 0.55 - j * 0.12; x.lineWidth = (4 - j) * k; x.beginPath(); x.moveTo(px - 40 * k - j * 6 * k, yy); x.lineTo(px - 40 * k - j * 6 * k - L, yy); x.stroke(); }
        x.globalAlpha = 1;
      }
      // dust from the paws
      if (d.v > 8 && !d.air && !d.stun && !this.replaying && d.x < len && Math.random() < dt60(d.v)) this.parts.push({ wx: d.x - 6, s, h: 2, vx: -10 - Math.random() * 20, vh: 10 + Math.random() * 30, g: 60, life: 0.55, t: 0, size: 4 + Math.random() * 5, col: 'rgba(200,230,150,.5)', puff: 1 });
      const phase = d.chase ? this.t * 26 : d.x * 0.5 + this.t * (d.v > 2 ? 2 : 0);
      // chasing: the dog turns round and scrabbles after a squirrel
      if (d.chase) drawSquirrel(x, px - 80 * k + Math.sin(this.t * 9) * 10 * k, gy, 0.42 * k, true, this.t);
      x.save(); x.translate(px, gy - jumpH + sink); x.scale(d.chase ? -k : k, k);
      if (d.stun) x.rotate(Math.sin(this.t * 30) * 0.22);
      else if (d.air) x.rotate(-0.18 * Math.cos(Math.PI * (1 - d.air / AIR)));
      if (d.zoom) { x.shadowColor = RAINBOW[((this.t * 12) | 0) % 6]; x.shadowBlur = 30; }
      drawDog(x, breed, phase, { glow: col, still: d.v < 2 && !d.air && !d.chase, tongue: d.v > 26 || d.zoom || d.chase });
      x.shadowBlur = 0;
      // the player's critter rides on top
      const img = this.o.avatar(p);
      const bob = d.v > 2 && !d.stun ? Math.abs(Math.sin(phase)) * 4 : 0;
      if (img) { const as = 46; x.drawImage(img, -as / 2 - 4, -26 - as - 4 - bob, as, as); }
      x.restore();
      // dizzy stars
      if (d.chase) { x.save(); x.font = `${Math.round(46 * k)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6 * k; x.strokeStyle = '#05030d'; const ey = gy - 120 * k - Math.abs(Math.sin(this.t * 8)) * 10 * k; x.strokeText('!', px, ey); x.fillStyle = '#FF8A00'; x.fillText('!', px, ey); x.restore(); }
      const ch = this.cheer.get(id); if (ch != null && this.o.perf() - ch < 1800) { const u = (this.o.perf() - ch) / 1800; x.globalAlpha = 1 - u; x.fillStyle = '#FF66F5'; heart(x, px + 30 * k, gy - (120 + u * 60) * k - jumpH, 12 * k); x.globalAlpha = 1; }
      if (d.stun) { x.fillStyle = '#FFE600'; for (let j = 0; j < 3; j++) { const a = this.t * 7 + j * 2.1; star(x, px + 10 * k + Math.cos(a) * 26 * k, gy - 96 * k - jumpH + Math.sin(a) * 7 * k, 7 * k); } }
      // name tag
      this.drawTag(x, p, col, px, gy - (96 + (img ? 0 : -20)) * k - jumpH - (d.stun ? 14 * k : 0), s, this.replaying ? 0 : this.places.get(id), isLead, d.x < len ? d.bones : 0);
    }
  }
  drawTag(x, p, col, cx, cy, s, place, lead, bones = 0) {
    if (!p) return;
    const fs = Math.round(lerp(13, 21, (s - S0) / (S1 - S0)));
    x.font = `${fs}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const name = (p.name || '').slice(0, 10), tw = x.measureText(name).width;
    const badge = place ? (place === 1 ? '1ST' : place === 2 ? '2ND' : place === 3 ? '3RD' : place + 'TH') : '';
    x.font = `${Math.round(fs * 0.8)}px ${FONT}`; const bw = badge ? x.measureText(badge).width + fs * 0.9 : 0;
    const w = tw + fs * 1.2 + bw, h = fs * 1.55, x0 = cx - w / 2;
    x.fillStyle = 'rgba(8,6,20,.82)'; rr(x, x0, cy - h / 2, w, h, h / 2); x.fill();
    x.strokeStyle = col; x.lineWidth = Math.max(1.5, fs * 0.12); x.stroke();
    if (badge) { const mc = place === 1 ? '#FFE600' : place === 2 ? '#d8e4ff' : place === 3 ? '#FFB27A' : '#B6FF00'; x.fillStyle = mc; rr(x, x0 + w - bw - 1, cy - h / 2 + 2, bw - 2, h - 4, (h - 4) / 2); x.fill(); x.fillStyle = '#0b0620'; x.fillText(badge, x0 + w - bw / 2 - 2, cy + 1); }
    x.font = `${fs}px ${FONT}`; x.fillStyle = col; x.fillText(name, x0 + (w - bw) / 2, cy + 1);
    x.beginPath(); x.moveTo(cx - fs * 0.35, cy + h / 2); x.lineTo(cx + fs * 0.35, cy + h / 2); x.lineTo(cx, cy + h / 2 + fs * 0.4); x.fillStyle = col; x.fill();
    if (lead) crown(x, cx, cy - h / 2 - fs * 0.55, fs * 1.4);
    // bones held towards the next zoomies
    if (bones > 0) for (let j = 0; j < 3; j++) { const bx = x0 + w + fs * 0.5 + j * fs * 0.95; x.globalAlpha = j < bones ? 1 : 0.28; bone(x, bx, cy, fs * 0.42, -0.5, j < bones); }
    x.globalAlpha = 1;
  }
  drawMud(x, ob, s, gy, k) {
    const x0 = this.X(ob.x, s), x1 = this.X(ob.x + ob.w, s); if (x1 < -40 || x0 > W + 40) return;
    const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 + 10 * k, ry = 12 * k, cy = gy - 2 * k;
    // a lumpy puddle: dark rim, wet middle, a shine and slow bubbles
    x.fillStyle = '#2e1c0d'; x.beginPath();
    for (let j = 0; j <= 16; j++) { const a = (j / 16) * Math.PI * 2, w = 1 + Math.sin(a * 3 + ob.x) * 0.08; x.lineTo(cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w); }
    x.fill();
    x.fillStyle = '#5a3a1e'; x.beginPath(); x.ellipse(cx, cy + ry * 0.05, rx * 0.88, ry * 0.72, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#6e4a28'; x.beginPath(); x.ellipse(cx + rx * 0.15, cy + ry * 0.15, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,235,210,.35)'; x.beginPath(); x.ellipse(cx - rx * 0.4, cy - ry * 0.3, rx * 0.2, ry * 0.18, -0.15, 0, Math.PI * 2); x.fill();
    for (let j = 0; j < 3; j++) { const bx = cx + Math.sin(j * 2.3 + ob.x) * rx * 0.55, bp = (this.t * 0.8 + j * 0.37) % 1; x.strokeStyle = `rgba(190,150,105,${(1 - bp) * 0.9})`; x.lineWidth = 1.6 * k; x.beginPath(); x.arc(bx, cy, (2 + bp * 4) * k, Math.PI, 0); x.stroke(); }
  }
  drawHurdle(x, kind, ox, gy, k) {
    x.save(); x.translate(ox, gy); x.scale(k, k);
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(4, 1, 22, 4, 0, 0, Math.PI * 2); x.fill();
    if (kind === 0) {
      x.fillStyle = '#dfe8ff'; x.fillRect(-15, -34, 4, 34); x.fillRect(11, -34, 4, 34);
      x.fillStyle = '#fff'; rr(x, -20, -38, 40, 9, 3); x.fill();
      x.fillStyle = '#FF2E88'; for (let j = 0; j < 4; j++) x.fillRect(-18 + j * 10, -38, 5, 9);
      x.shadowColor = '#FF2E88'; x.shadowBlur = 10; x.fillRect(-20, -30, 40, 1.5); x.shadowBlur = 0;
    } else if (kind === 1) {
      x.fillStyle = '#7a4a26'; rr(x, -22, -20, 44, 18, 9); x.fill();
      x.strokeStyle = '#4c2c14'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-14, -14); x.lineTo(8, -14); x.moveTo(-10, -8); x.lineTo(12, -8); x.stroke();
      x.fillStyle = '#e8b47e'; x.beginPath(); x.ellipse(18, -11, 5, 8, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#a0683a'; x.beginPath(); x.ellipse(18, -11, 2.5, 4.5, 0, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#5bd65b'; x.beginPath(); x.ellipse(-6, -21, 5, 2.5, -0.4, 0, Math.PI * 2); x.fill();
    } else {
      x.fillStyle = '#FF8A00'; x.beginPath(); x.moveTo(-13, 0); x.lineTo(-3, -32); x.lineTo(3, -32); x.lineTo(13, 0); x.closePath(); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-8.6, -14); x.lineTo(8.6, -14); x.lineTo(7, -19); x.lineTo(-7, -19); x.fill();
      x.fillStyle = '#c25e00'; x.fillRect(-16, -3, 32, 4);
    }
    x.restore();
  }
  drawParts(x, dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.t += dt; if (p.t > p.life) { this.parts.splice(i, 1); continue; }
      p.wx += p.vx * dt; p.vh -= p.g * dt; p.h = Math.max(0, p.h + p.vh * dt);
      const sx = this.X(p.wx, p.s), sy = yOfS(p.s) - p.h * p.s * 1.5, a = 1 - p.t / p.life;
      if (p.text) {
        const sc = p.t < 0.12 ? 0.5 + p.t / 0.12 * 0.7 : 1.2;
        x.save(); x.translate(sx, sy); x.scale(sc * p.s * 1.4, sc * p.s * 1.4); x.globalAlpha = Math.min(1, a * 2);
        x.font = `30px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.strokeStyle = '#0b0620'; x.strokeText(p.text, 0, 0);
        x.fillStyle = p.col; x.fillText(p.text, 0, 0); x.restore(); continue;
      }
      x.globalAlpha = p.puff ? a * 0.8 : a; x.fillStyle = p.col;
      const sz = p.size * p.s * (p.puff ? 1 + p.t * 2 : 1);
      if (p.bone) { p.rot += dt * 8; bone(x, sx, sy, sz, p.rot, true); }
      else if (p.conf) { p.rot += dt * 9; x.save(); x.translate(sx, sy); x.rotate(p.rot); x.fillRect(-sz / 2, -sz / 4, sz, sz / 2); x.restore(); }
      else { x.beginPath(); x.arc(sx, sy, sz, 0, Math.PI * 2); x.fill(); }
    }
    x.globalAlpha = 1;
  }
  // dogs that fell behind the camera get a chip on the left edge
  drawOffscreen(x, dogs, sorted) {
    const lead = sorted[0];
    for (const d of dogs) {
      const s = this.sLane(d.i), px = this.X(d.x, s); if (px > 30) continue;
      const p = this.o.P(d.id), col = this.o.col(p), gy = yOfS(s) - 26 * s * 1.5;
      const h = 22 + s * 14;
      x.fillStyle = 'rgba(8,6,20,.85)'; rr(x, 6, gy - h / 2, 76 + h, h, h / 2); x.fill(); x.strokeStyle = col; x.lineWidth = 2; x.stroke();
      x.fillStyle = col; x.beginPath(); x.moveTo(14, gy); x.lineTo(24, gy - 7); x.lineTo(24, gy + 7); x.fill();
      const img = this.o.avatar(p); if (img) x.drawImage(img, 28, gy - h / 2 + 1, h - 2, h - 2);
      x.font = `${Math.round(h * 0.5)}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
      x.fillText(`-${Math.round(lead.x - d.x)}M`, 30 + h, gy + 1);
    }
  }
  // ------------------------------------------------------------ broadcast graphics
  drawHud(x, g, dogs, sorted, dt) {
    const len = g.len || 1000;
    // top bar
    const tb = x.createLinearGradient(0, 0, 0, 96); tb.addColorStop(0, 'rgba(2,8,6,.92)'); tb.addColorStop(1, 'rgba(2,8,6,0)');
    x.fillStyle = tb; x.fillRect(0, 0, W, 110);
    x.textBaseline = 'middle';
    x.save(); x.font = `54px ${FONT}`; x.textAlign = 'center'; x.shadowColor = '#B6FF00'; x.shadowBlur = 26; x.fillStyle = '#B6FF00'; x.fillText('ZOOMIES', VX - 120, 50);
    x.shadowColor = '#FF8A00'; x.fillStyle = '#FF8A00'; x.font = `30px ${FONT}`; x.fillText('GRAND PRIX', VX + 150, 54); x.restore();
    // LIVE chip + race
    x.fillStyle = '#ff2b4a'; rr(x, 40, 30, 104, 40, 10); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(62, 50, 7 * (0.75 + 0.25 * Math.sin(this.t * 6)), 0, Math.PI * 2); x.fill();
    x.font = `22px ${FONT}`; x.textAlign = 'left'; x.fillText('LIVE', 76, 52);
    x.fillStyle = 'rgba(255,255,255,.9)'; x.font = `26px ${FONT}`; x.fillText(`RACE ${g.race || 1}/${g.races || 2}`, 164, 52);
    const secs = g.sub === 'race' && g.started ? (this.o.now() - g.started) / 1000 : 0;
    x.textAlign = 'right'; x.font = `30px ${FONT}`; x.fillStyle = '#fff';
    x.fillText(g.sub === 'ready' ? 'ON YOUR MARKS' : `${(g.finished || []).length}/${this.n} HOME`, W - 40, 52);
    // race progress strip
    const L0 = 560, L1 = 1500, ty = 116;
    x.fillStyle = 'rgba(8,6,20,.75)'; rr(x, L0 - 24, ty - 20, L1 - L0 + 70, 40, 20); x.fill();
    x.fillStyle = 'rgba(255,255,255,.18)'; rr(x, L0, ty - 3, L1 - L0, 6, 3); x.fill();
    const lp = clamp((sorted[0] ? sorted[0].x : 0) / len, 0, 1);
    const pg = x.createLinearGradient(L0, 0, L1, 0); pg.addColorStop(0, '#00E5FF'); pg.addColorStop(1, '#B6FF00');
    x.fillStyle = pg; rr(x, L0, ty - 3, (L1 - L0) * lp, 6, 3); x.fill();
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r + c) % 2 ? '#fff' : '#111'; x.fillRect(L1 + 14 + c * 7, ty - 7 + r * 7, 7, 7); }
    const back = sorted.slice().reverse();
    for (const d of back) {
      const p = this.o.P(d.id), col = this.o.col(p), px = L0 + (L1 - L0) * clamp(d.x / len, 0, 1), img = this.o.avatar(p);
      const off = d.i % 2 ? -10 : 10, sz = d === sorted[0] ? 34 : 26;
      x.fillStyle = col; x.beginPath(); x.arc(px, ty + off * 0.3, sz / 2 + 2, 0, Math.PI * 2); x.fill();
      if (img) x.drawImage(img, px - sz / 2, ty + off * 0.3 - sz / 2, sz, sz);
    }
    // position tower
    const rows = sorted.length, rh = Math.min(30, 390 / Math.max(1, rows)), tx = 24, ty0 = 162;
    x.fillStyle = 'rgba(8,6,20,.8)'; rr(x, tx, ty0 - 8, 300, rows * rh + 16, 14); x.fill();
    x.strokeStyle = 'rgba(182,255,0,.35)'; x.lineWidth = 2; x.stroke();
    const order = (g.finished || []).slice(); for (const d of sorted) if (!order.includes(d.id)) order.push(d.id);
    order.forEach((id, r) => {
      const target = ty0 + r * rh; const cur = this.rows.has(id) ? lerp(this.rows.get(id), target, 1 - Math.exp(-dt * 8)) : target; this.rows.set(id, cur);
      const p = this.o.P(id), col = this.o.col(p), d = dogs.find((q) => q.id === id), img = this.o.avatar(p), fin = this.places.get(id);
      const yy = cur + rh / 2;
      x.fillStyle = r === 0 ? '#FFE600' : r < 3 ? '#fff' : 'rgba(255,255,255,.65)'; x.font = `${Math.round(rh * 0.62)}px ${FONT}`; x.textAlign = 'right';
      x.fillText(String(r + 1), tx + 40, yy + 1);
      x.fillStyle = col; x.fillRect(tx + 48, cur + 3, 5, rh - 6);
      if (img) x.drawImage(img, tx + 58, cur + 1, rh - 2, rh - 2);
      x.textAlign = 'left'; x.fillStyle = col; x.font = `${Math.round(rh * 0.52)}px ${FONT}`; x.fillText((p && p.name || '').slice(0, 10), tx + 60 + rh, yy + 1);
      x.textAlign = 'right'; x.font = `600 ${Math.round(rh * 0.5)}px ${BODY}`;
      if (fin) { x.fillStyle = '#B6FF00'; x.fillText('HOME', tx + 288, yy + 1); }
      else if (r > 0 && d && sorted[0]) { x.fillStyle = 'rgba(255,255,255,.6)'; x.fillText(`+${Math.round(sorted[0].x - d.x)}m`, tx + 288, yy + 1); }
    });
  }
  // ------------------------------------------------------------ squirrel moment (screen space)
  drawSquirrelMoment(x, dogs) {
    const q = this.sqv; if (!q) return;
    const t = (this.o.perf() - q.t0) / 1000, end = q.warn + q.dur;
    if (t > end + 0.9) { this.sqv = null; return; }
    const freeze = t >= q.warn && t < end;
    if (freeze) { x.fillStyle = 'rgba(0,40,80,.22)'; x.fillRect(0, 140, W, H - 140); }
    let sx = 960, run = false;
    if (t < 0.55) { sx = lerp(2120, 960, ease(t / 0.55)); run = true; }
    else if (t >= end) { sx = lerp(960, -260, clamp((t - end) / 0.8, 0, 1)); run = true; }
    const sy = 1050;
    const sp = x.createRadialGradient(sx, sy - 90, 10, sx, sy - 90, 260); sp.addColorStop(0, 'rgba(255,200,120,.45)'); sp.addColorStop(1, 'rgba(255,200,120,0)');
    x.fillStyle = sp; x.beginPath(); x.arc(sx, sy - 90, 260, 0, Math.PI * 2); x.fill();
    drawSquirrel(x, sx, sy, 2.5, run, this.t);
    x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (t < q.warn) {
      const sc = 0.4 + ease(t / 0.25) * 0.8;
      x.translate(VX, 320); x.scale(sc, sc); x.font = `170px ${FONT}`; x.lineWidth = 20; x.strokeStyle = '#05030d'; x.strokeText('SQUIRREL!', 0, 0);
      x.shadowColor = '#FF8A00'; x.shadowBlur = 50; x.fillStyle = '#FF8A00'; x.fillText('SQUIRREL!', 0, 0);
    } else if (freeze) {
      const pulse = 1 + Math.sin(t * 12) * 0.03, left = clamp((end - t) / q.dur, 0, 1);
      x.translate(VX, 300); x.scale(pulse, pulse);
      x.font = `160px ${FONT}`; x.lineWidth = 20; x.strokeStyle = '#05030d'; x.strokeText('FREEZE!', 0, 0);
      x.shadowColor = '#00E5FF'; x.shadowBlur = 60; x.fillStyle = '#00E5FF'; x.fillText('FREEZE!', 0, 0); x.shadowBlur = 0;
      x.font = `40px ${FONT}`; x.lineWidth = 10; x.strokeText('HANDS OFF YOUR PHONE', 0, 104); x.fillStyle = '#fff'; x.fillText('HANDS OFF YOUR PHONE', 0, 104);
      x.fillStyle = 'rgba(8,6,20,.85)'; rr(x, -360, 150, 720, 26, 13); x.fill();
      const bg = x.createLinearGradient(-350, 0, 350, 0); bg.addColorStop(0, '#00E5FF'); bg.addColorStop(1, '#B6FF00');
      x.fillStyle = bg; rr(x, -354, 156, 708 * left, 14, 7); x.fill();
      const chasing = dogs.filter((d) => d.chase).length;
      if (chasing) {
        const txt = `${chasing} DOG${chasing === 1 ? '' : 'S'} GAVE CHASE`; x.font = `30px ${FONT}`; const tw = x.measureText(txt).width + 50;
        x.fillStyle = 'rgba(8,6,20,.9)'; rr(x, -tw / 2, 194, tw, 46, 23); x.fill(); x.strokeStyle = '#FF8A00'; x.lineWidth = 2.5; x.stroke();
        x.fillStyle = '#FF8A00'; x.fillText(txt, 0, 218);
      }
    }
    x.restore();
  }
  // ------------------------------------------------------------ slow-motion photo finish
  drawReplay(x, g, rp, vt) {
    const len = g.len || 1000, fx = this.X(len, S0), fx1 = this.X(len, S1);
    x.save(); x.shadowColor = '#FFE600'; x.shadowBlur = 30; x.strokeStyle = 'rgba(255,230,0,.85)'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(fx, Y0 - 30); x.lineTo(fx1, Y1 + 10); x.stroke(); x.restore();
    x.fillStyle = 'rgba(255,190,110,.07)'; x.fillRect(0, 0, W, H);
    // letterbox
    x.fillStyle = '#000'; x.fillRect(0, 0, W, 110); x.fillRect(0, H - 92, W, 92);
    x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillStyle = '#ff2b4a'; x.beginPath(); x.arc(70, 55, 12 * (0.7 + 0.3 * Math.sin(this.o.perf() / 120)), 0, Math.PI * 2); x.fill();
    x.font = `40px ${FONT}`; x.fillStyle = '#fff'; x.fillText('SLOW-MO REPLAY', 100, 57);
    x.textAlign = 'right'; x.font = `600 30px ${BODY}`; x.fillStyle = 'rgba(255,255,255,.7)';
    x.fillText(`×0.3   ${((vt - rp.from) / 1000).toFixed(2)}s`, W - 60, 57);
    const [a, b] = rp.ids.map((id) => this.o.P(id));
    if (a && b) {
      x.textAlign = 'center'; x.font = `48px ${FONT}`;
      const ca = this.o.col(a), cb = this.o.col(b);
      x.fillStyle = ca; x.fillText((a.name || '').slice(0, 10), VX - 220, H - 46);
      x.fillStyle = '#fff'; x.font = `34px ${FONT}`; x.fillText('VS', VX, H - 46);
      x.font = `48px ${FONT}`; x.fillStyle = cb; x.fillText((b.name || '').slice(0, 10), VX + 220, H - 46);
    }
  }
  // ------------------------------------------------------------ podium at the end of a race
  drawPodium(x, g, dt) {
    this.endT += dt; const t = this.endT, res = g.results || [];
    const fade = clamp(t / 0.4, 0, 1);
    x.fillStyle = `rgba(4,3,12,${0.78 * fade})`; x.fillRect(0, 0, W, H);
    if (t < 0.25) return;
    x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `76px ${FONT}`; x.shadowColor = '#B6FF00'; x.shadowBlur = 30; x.fillStyle = '#B6FF00';
    x.globalAlpha = clamp((t - 0.25) / 0.3, 0, 1); x.fillText(g.race >= (g.races || 2) ? 'FINAL RACE RESULTS' : `RACE ${g.race} RESULTS`, VX, 110); x.restore();
    // awards
    const award = (key, label, col) => { let best = null; for (const r of res) if ((r[key] || 0) > 0 && (!best || r[key] > best[key])) best = r; return best ? { label, col, p: this.o.P(best.id), n: best[key] } : null; };
    const aw = [award('zooms', 'ZOOMIEST', '#FF66F5'), award('chases', 'SQUIRREL MAGNET', '#FF8A00'), award('trips', 'CLUMSIEST', '#00E5FF')].filter(Boolean).slice(0, 3);
    x.save(); x.globalAlpha = clamp((t - 2.6) / 0.4, 0, 1);
    let ax = VX - (aw.length - 1) * 300;
    for (const a of aw) {
      x.font = `22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const txt = `${a.label} · ${((a.p && a.p.name) || '').slice(0, 10)}`, tw = x.measureText(txt).width + 56;
      x.fillStyle = 'rgba(8,6,20,.9)'; rr(x, ax - tw / 2, 168, tw, 44, 22); x.fill(); x.strokeStyle = a.col; x.lineWidth = 2.5; x.stroke();
      x.fillStyle = a.col; x.fillText(txt, ax, 191); ax += 600;
    }
    x.restore();
    // three steps rise in: third, second, then the winner
    const slots = [[1, VX, 300, 2.0, '#FFE600'], [2, VX - 330, 220, 1.2, '#d8e4ff'], [3, VX + 330, 160, 0.6, '#FFB27A']];
    const base = 930;
    for (const [place, cx, hgt, at, mc] of slots) {
      const r = res[place - 1]; if (!r) continue;
      const k = ease((t - at) / 0.55); if (k <= 0) continue;
      if (place === 1 && !this.podiumPop) { this.podiumPop = true; this.flash = 0.3; for (let j = 0; j < 120; j++) this.parts.push({ wx: this.wxAt(VX + (Math.random() - 0.5) * 900, S1), s: S1, h: 520 + Math.random() * 200, vx: (Math.random() - 0.5) * 60, vh: Math.random() * 200, g: 160, life: 2.5 + Math.random(), t: 0, size: 6 + Math.random() * 6, col: CROWD_COLS[(Math.random() * CROWD_COLS.length) | 0], conf: 1, rot: Math.random() * 6 }); }
      const p = this.o.P(r.id), col = this.o.col(p), top = base - hgt * k, wdt = 290;
      const bg = x.createLinearGradient(0, top, 0, base); bg.addColorStop(0, col); bg.addColorStop(1, '#120c26');
      x.fillStyle = bg; rr(x, cx - wdt / 2, top, wdt, base - top + 40, 18); x.fill();
      x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(cx - wdt / 2 + 12, top + 10, wdt - 24, 6);
      x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
      const room = base - 76 - top, ns = Math.min(120, room * 0.75);
      if (ns > 30) { x.font = `${Math.round(ns)}px ${FONT}`; x.fillStyle = 'rgba(5,3,13,.55)'; x.fillText(String(place), cx, top + room / 2 + 6); }
      x.restore();
      if (k < 1) continue;
      // the dog and its rider stand on top
      const breed = DOGS[(g.breed || {})[r.id] || 0], wob = Math.sin(this.t * 5 + place) * 3;
      x.save(); x.translate(cx, top + 2); x.scale(2.3, 2.3);
      drawDog(x, breed, this.t * 3, { glow: col, still: true, tongue: true });
      const img = this.o.avatar(p); if (img) x.drawImage(img, -27, -82 + wob / 2, 46, 46);
      x.restore();
      if (place === 1) crown(x, cx - 8, top - 205 + wob, 74);
      // name plate
      x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `40px ${FONT}`; const nm = ((p && p.name) || '').slice(0, 10), nw = Math.max(200, x.measureText(nm).width + 50);
      x.fillStyle = 'rgba(8,6,20,.92)'; rr(x, cx - nw / 2, base - 70, nw, 58, 29); x.fill(); x.strokeStyle = mc; x.lineWidth = 3; x.stroke();
      x.fillStyle = col; x.fillText(nm, cx, base - 40);
      x.font = `600 26px ${BODY}`; x.fillStyle = '#fff';
      x.fillText(`${r.time != null ? r.time.toFixed(1) + 's' : 'DNF'}   +${r.pts}`, cx, base + 14);
      x.restore();
    }
    // everyone else on one strip
    const rest = res.slice(3);
    if (rest.length && t > 2.8) {
      x.save(); x.globalAlpha = clamp((t - 2.8) / 0.4, 0, 1); x.textBaseline = 'middle';
      const cw = Math.min(170, (W - 80) / rest.length), x0 = VX - (cw * rest.length) / 2;
      rest.forEach((r, j) => {
        const p = this.o.P(r.id), col = this.o.col(p), cx = x0 + j * cw;
        x.fillStyle = 'rgba(8,6,20,.9)'; rr(x, cx + 4, 994, cw - 8, 50, 25); x.fill(); x.strokeStyle = col; x.lineWidth = 2; x.stroke();
        x.textAlign = 'left'; x.font = `20px ${FONT}`; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText(String(r.place), cx + 18, 1020);
        x.fillStyle = col; x.font = `${cw < 140 ? 15 : 18}px ${FONT}`; x.fillText(((p && p.name) || '').slice(0, 8), cx + 46, 1020);
      });
      x.restore();
    }
  }
  drawCalls(x, dt, g) {
    if (g.sub === 'ready' && g.ends) {
      const left = (g.ends - this.o.now()) / 1000, sec = Math.ceil(left);
      if (sec !== this.lastSec && sec > 0 && sec <= 3) { this.lastSec = sec; this.call(String(sec), '#FFE600', 240, 0.95); if (this.o.beep) this.o.beep(); }
      if (sec > 3) { x.save(); x.font = `56px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#B6FF00'; x.shadowBlur = 24; x.fillStyle = '#B6FF00'; x.fillText(`RACE ${g.race}`, VX, 300); x.restore(); }
    }
    for (let i = this.calls.length - 1; i >= 0; i--) {
      const c = this.calls[i]; c.t += dt; if (c.t > c.life) { this.calls.splice(i, 1); continue; }
      const k = c.t / c.life, sc = k < 0.18 ? 0.3 + ease(k / 0.18) * 0.9 : 1.2 - (k - 0.18) * 0.25;
      x.save(); x.translate(VX, c.y); x.scale(sc, sc); x.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      x.font = `${c.size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = c.size * 0.12; x.strokeStyle = '#05030d'; x.lineJoin = 'round'; x.strokeText(c.text, 0, 0);
      x.shadowColor = c.col; x.shadowBlur = 50; x.fillStyle = c.col; x.fillText(c.text, 0, 0); x.restore();
    }
  }
}

function bone(x, cx, cy, sz, rot, lit) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  if (lit) { x.shadowColor = '#fff3b0'; x.shadowBlur = sz * 1.4; }
  x.fillStyle = lit ? '#fffaf0' : 'rgba(255,255,255,.5)';
  const L = sz, r = sz * 0.36;
  x.beginPath(); x.rect(-L * 0.8, -r * 0.55, L * 1.6, r * 1.1); x.fill();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { x.beginPath(); x.arc(sx * L * 0.8, sy * r * 0.55, r, 0, Math.PI * 2); x.fill(); }
  x.shadowBlur = 0; x.restore();
}
function heart(x, cx, cy, r) { x.beginPath(); x.moveTo(cx, cy + r); x.bezierCurveTo(cx - r * 1.6, cy, cx - r * 0.9, cy - r * 1.3, cx, cy - r * 0.4); x.bezierCurveTo(cx + r * 0.9, cy - r * 1.3, cx + r * 1.6, cy, cx, cy + r); x.fill(); }
// A cute squirrel facing left, feet at (cx, cy), about 90 units tall before scaling.
export function drawSquirrel(x, cx, cy, sc, run, t) {
  x.save(); x.translate(cx, cy); x.scale(sc, sc);
  x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(4, 0, 30, 5, 0, 0, Math.PI * 2); x.fill();
  if (run) x.translate(0, -Math.abs(Math.sin(t * 14)) * 10);
  const tw = Math.sin(t * (run ? 12 : 4)) * 0.12;
  x.save(); x.translate(20, -20); x.rotate(tw);
  x.fillStyle = '#b8541f'; x.beginPath(); x.moveTo(-6, 0); x.bezierCurveTo(44, 12, 64, -34, 46, -66); x.bezierCurveTo(34, -92, 0, -88, 6, -62); x.bezierCurveTo(10, -44, 30, -48, 26, -30); x.bezierCurveTo(22, -16, 4, -12, -6, -8); x.closePath(); x.fill();
  x.strokeStyle = '#e8904c'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(8, -4); x.bezierCurveTo(40, 0, 52, -36, 38, -60); x.stroke();
  x.restore();
  x.fillStyle = '#a94c1a'; x.beginPath(); x.ellipse(-8, -3, 10, 4, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(14, -3, 10, 4, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#d4692a'; x.beginPath(); x.ellipse(4, -30, 23, 28, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffe2b8'; x.beginPath(); x.ellipse(-5, -26, 12, 19, 0, 0, Math.PI * 2); x.fill();
  // head and ears
  x.fillStyle = '#d4692a';
  x.beginPath(); x.moveTo(-22, -78); x.lineTo(-18, -98); x.lineTo(-8, -82); x.fill();
  x.beginPath(); x.moveTo(-4, -82); x.lineTo(2, -100); x.lineTo(8, -80); x.fill();
  x.fillStyle = '#ff9fb0'; x.beginPath(); x.moveTo(-19, -82); x.lineTo(-17, -92); x.lineTo(-12, -83); x.fill();
  x.fillStyle = '#d4692a'; x.beginPath(); x.arc(-10, -66, 21, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffe2b8'; x.beginPath(); x.ellipse(-21, -57, 12, 9, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#1a0d05'; x.beginPath(); x.arc(-16, -70, 6, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(-18, -72, 2.2, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#3a1a0a'; x.beginPath(); x.arc(-31, -61, 3, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(255,120,150,.6)'; x.beginPath(); x.ellipse(-8, -56, 5, 3, 0, 0, Math.PI * 2); x.fill();
  // acorn in its paws
  x.fillStyle = '#b57a3c'; x.beginPath(); x.ellipse(-24, -36, 8, 10, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#6b4423'; x.beginPath(); x.ellipse(-24, -45, 9.5, 5, 0, 0, Math.PI * 2); x.fill(); x.fillRect(-25, -53, 2, 5);
  x.fillStyle = '#c45f25'; x.beginPath(); x.ellipse(-16, -38, 6, 4, -0.4, 0, Math.PI * 2); x.fill();
  x.restore();
}
function dt60(v) { return Math.min(0.9, v / 70); }
function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } x.closePath(); x.fill(); }
function crown(x, cx, cy, w) {
  const h = w * 0.62; x.save(); x.translate(cx - w / 2, cy - h / 2); x.scale(w / 60, h / 40);
  x.shadowColor = '#FFE600'; x.shadowBlur = 16; x.fillStyle = '#FFE600'; x.strokeStyle = '#05030d'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(4, 36); x.lineTo(8, 8); x.lineTo(20, 22); x.lineTo(30, 4); x.lineTo(40, 22); x.lineTo(52, 8); x.lineTo(56, 36); x.closePath(); x.stroke(); x.fill(); x.restore();
}
