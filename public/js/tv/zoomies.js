// Zoomies on the TV: fourteen lanes, fourteen pups, one checkered finish line.
import { avatarImage, COLORS } from '../common/avatars.js';
import { DOGS, drawDog } from '../common/meta.js';
import { THEMES } from './shell.js';

const W = 1920, H = 1080, X0 = 300, X1 = 1800, TOP = 140, BOT = 1050;
export default function zoomies(ctx) {
  let el, cv, x, st = {}, prev = null, cur = null, tPrev = 0, tCur = 0, lastSub = '', lastSec = -1, t = 0, places = new Map(), lastJumpSnd = 0, puffs = [];
  const ln = () => (st.lanes || []).length || 1;
  const laneH = () => Math.min(120, (BOT - TOP) / ln());
  const laneY = (i) => TOP + laneH() * (i + 1) - 10;
  const xOf = (d) => X0 + (d / (st.len || 1000)) * (X1 - X0);
  function hud(s) {
    st = s.game || {};
    el.querySelector('.top').innerHTML = `<span>RACE ${st.race} / ${st.races}</span><span class="t">ZOOMIES</span><span>${(st.finished || []).length} / ${ln()} HOME</span>`;
    if (st.sub !== lastSub) {
      lastSub = st.sub;
      if (st.sub === 'ready') { places.clear(); prev = cur = null; ctx.banner(`RACE ${st.race}`, '#b6ff00', { size: 130, top: 360 }); ctx.sound.play('whoosh'); ctx.sound.play('bark'); }
      if (st.sub === 'raceEnd') {
        const top3 = (st.finished || []).slice(0, 3).map((id, i) => `${['1ST', '2ND', '3RD'][i]} ${ctx.P(id)?.name || ''}`).join('  ·  ');
        ctx.banner(`RACE ${st.race} DONE<small>${top3 || 'Nobody made it!'}</small>`, '#b6ff00', { size: 110, top: 380 });
      }
    }
    (st.finished || []).forEach((id, i) => places.set(id, i + 1));
  }
  function draw(dt) {
    t += dt; const g = st; if (!g.lanes) return;
    x.setTransform(1, 0, 0, 1, 0, 0); x.shadowBlur = 0; x.globalAlpha = 1; x.clearRect(0, 0, W, H);
    const lh = laneH();
    // track
    x.fillStyle = 'rgba(6,20,10,.88)'; x.fillRect(0, TOP - 8, W, lh * ln() + 16);
    // interpolated dog states
    const now = performance.now();
    const k = cur && prev ? Math.min(1.5, (now - 50 - tPrev) / Math.max(1, tCur - tPrev)) : 1;
    g.lanes.forEach((id, i) => {
      const pl = ctx.P(id), col = pl ? COLORS[pl.color % 16] : '#fff', y = laneY(i);
      x.fillStyle = i % 2 ? 'rgba(182,255,0,.05)' : 'rgba(182,255,0,.1)'; x.fillRect(0, y - lh + 10, W, lh);
      x.fillStyle = col; x.globalAlpha = 0.9; x.fillRect(0, y - lh + 10, 6, lh); x.globalAlpha = 1;
      x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2; x.beginPath(); x.moveTo(X0 - 20, y + 10); x.lineTo(W, y + 10); x.stroke();
      if (pl) {
        const img = avatarImage(pl.avatar, col); const as = Math.min(54, lh - 6);
        if (img.complete && img.naturalWidth) x.drawImage(img, 16, y - as + 6, as, as);
        x.font = `${Math.min(24, lh * 0.38)}px Bungee`; x.fillStyle = col; x.textAlign = 'left'; x.fillText(pl.name.slice(0, 10), 24 + as, y - lh * 0.22);
        x.font = `600 ${Math.min(16, lh * 0.26)}px Rubik`; x.fillStyle = '#9fd08a'; x.fillText(DOGS[g.breed[id]][0], 24 + as, y - lh * 0.22 + Math.min(20, lh * 0.32));
      }
      // obstacles in this lane
      for (const o of g.obstacles) {
        const ox = xOf(o.x), s = Math.min(1, lh / 70);
        x.save(); x.translate(ox, y + 6); x.scale(s, s);
        if (o.k === 0) { x.strokeStyle = '#ff8a00'; x.lineWidth = 5; x.shadowColor = '#ff8a00'; x.shadowBlur = 12; x.beginPath(); x.moveTo(-10, 0); x.lineTo(-10, -30); x.moveTo(10, 0); x.lineTo(10, -30); x.moveTo(-16, -26); x.lineTo(16, -26); x.stroke(); }
        else if (o.k === 1) { x.fillStyle = '#7a4a26'; x.strokeStyle = '#ffb27a'; x.lineWidth = 3; x.beginPath(); x.roundRect(-18, -18, 36, 16, 8); x.fill(); x.stroke(); x.fillStyle = '#ffb27a'; x.beginPath(); x.arc(14, -10, 4, 0, 7); x.fill(); }
        else { x.fillStyle = '#ff4d4d'; x.shadowColor = '#ff4d4d'; x.shadowBlur = 10; x.beginPath(); x.moveTo(-11, 0); x.lineTo(0, -30); x.lineTo(11, 0); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(-6, -14, 12, 4); }
        x.restore();
      }
      // dog
      let d = cur ? cur[i] : null; const pd = prev ? prev[i] : null;
      let dx = 0, air = 0, stun = 0, v = 0;
      if (d) { dx = pd ? pd[0] + (d[0] - pd[0]) * k : d[0]; air = d[1]; stun = d[2]; v = d[3]; }
      const px = xOf(dx), jumpH = air > 0 ? Math.sin(Math.PI * (1 - air / 0.62)) * lh * 0.75 : 0;
      const s = Math.min(1.25, lh / 60);
      if (v > 20 && !stun) { x.strokeStyle = col + '88'; x.lineWidth = 3; for (let j = 0; j < 3; j++) { const yy = y - 10 - j * 9 - jumpH; x.beginPath(); x.moveTo(px - 40 - j * 8, yy); x.lineTo(px - 40 - j * 8 - v * 1.4, yy); x.stroke(); } }
      x.save(); x.translate(px, y + 6 - jumpH); x.scale(s, s);
      if (stun) x.rotate(Math.sin(t * 30) * 0.25);
      drawDog(x, DOGS[g.breed[id]], dx * 0.22, { glow: col, still: v < 2 && !air, tongue: v > 30 });
      x.restore();
      if (stun) { x.fillStyle = '#ffe600'; x.font = `${20 * s}px Bungee`; x.textAlign = 'center'; for (let j = 0; j < 3; j++) { const a = t * 6 + j * 2.1; x.fillText('✦', px + 26 * s + Math.cos(a) * 18, y - 44 * s + Math.sin(a) * 6); } }
      const pc = places.get(id);
      if (pc) { const mc = pc === 1 ? '#ffe600' : pc === 2 ? '#d8e4ff' : pc === 3 ? '#ffb27a' : '#b6ff00'; x.fillStyle = mc; x.shadowColor = mc; x.shadowBlur = 16; x.font = `${Math.min(30, lh * 0.5)}px Bungee`; x.textAlign = 'right'; x.fillText(pc === 1 ? '1ST' : pc === 2 ? '2ND' : pc === 3 ? '3RD' : pc + 'TH', W - 20, y - lh * 0.2); x.shadowBlur = 0; }
    });
    // start + finish lines
    x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(X0 - 2, TOP - 8, 4, lh * ln() + 16);
    const cs = 14;
    for (let yy = TOP - 8, r = 0; yy < TOP + lh * ln() + 8; yy += cs, r++) for (let c = 0; c < 3; c++) { x.fillStyle = (r + c) % 2 ? '#fff' : '#111'; x.fillRect(X1 + c * cs, yy, cs, cs); }
    x.shadowColor = '#fff'; x.shadowBlur = 20; x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(X1, TOP - 8, cs * 3, lh * ln() + 16); x.shadowBlur = 0;
    if (g.sub === 'ready' && g.ends) { const sec = Math.ceil((g.ends - ctx.now()) / 1000); if (sec !== lastSec && sec > 0 && sec <= 3) { lastSec = sec; ctx.sound.play('beep'); ctx.banner(String(sec), '#ffe600', { size: 220, top: 340 }); } }
    else if (g.sub !== 'ready') lastSec = -1;
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(THEMES.zoomies); ctx.bg.speed = 1.6;
      el = document.createElement('div'); el.className = 'zm';
      el.innerHTML = `<canvas class="gcv" width="${W}" height="${H}"></canvas><div class="top"></div>`;
      root.appendChild(el); cv = el.querySelector('canvas'); x = cv.getContext('2d');
      hud(s);
    },
    update(s) { hud(s); },
    frame(m) { if (m.k === 'f') { prev = cur; tPrev = tCur; cur = m.d; tCur = performance.now(); } },
    event(m) {
      const i = (st.lanes || []).indexOf(m.id);
      const cx = cur && i >= 0 ? xOf(cur[i][0]) : 0, cy = i >= 0 ? laneY(i) : 0;
      if (m.k === 'go') { ctx.sound.play('go'); ctx.banner('GO!', '#b6ff00', { size: 220, top: 340 }); }
      else if (m.k === 'trip') { ctx.sound.play('trip'); ctx.fx.text('OOF', cx + 20, cy - 40, { color: '#ff8a00', size: 30, life: 0.9 }); ctx.fx.burst(cx, cy, { n: 10, colors: ['#9a7b4f', '#c8a878'], speed: 160, size: 8, gravity: 300, shape: 'dot' }); }
      else if (m.k === 'jump') { const now = performance.now(); if (now - lastJumpSnd > 120) { lastJumpSnd = now; ctx.sound.play('jump'); } }
      else if (m.k === 'finish') {
        places.set(m.id, m.place);
        const col = ctx.col(ctx.P(m.id));
        if (m.place === 1) { ctx.sound.play('fanfare'); ctx.sound.play('bark'); ctx.fx.burst(X1, cy, { n: 120, colors: [col, '#ffe600', '#fff'], speed: 900 }); ctx.fx.ring(X1, cy, col, 300, 0.6, 12); ctx.banner(`${ctx.P(m.id)?.name || ''} WINS!`, col, { size: 110, top: 420 }); }
        else { ctx.sound.play('finish'); ctx.fx.burst(X1, cy, { n: 30, colors: [col, '#fff'], speed: 400 }); }
      }
    },
    render(dt) { if (x) draw(dt); },
    exit() { ctx.bg.speed = 1; },
  };
}
