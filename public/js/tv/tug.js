// Tug Wars on the TV: two neon teams, one glowing rope, a crackling pit in the middle.
import { avatarImage, COLORS } from '../common/avatars.js';
import { THEMES } from './shell.js';

const W = 1920, H = 1080, CX = 960, RY = 640, SPAN = 560;
export default function tug(ctx) {
  let el, cv, x, st = {}, p = 0, pT = 0, v = 0, rate = [0, 0], t = 0, lastSec = -1, lastSub = '', embers = [];
  const lerp = (a, b, k) => a + (b - a) * k;
  function hud(s) {
    const g = s.game || {}; st = g;
    if (!g.teams) return;
    const pip = (n, col) => `<div class="pips" style="color:${col}">${[0, 1].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
    el.querySelector('.score').innerHTML = `<div class="team" style="color:${g.teams[0].color};text-shadow:0 0 16px ${g.teams[0].color}">${g.teams[0].name}${pip(g.wins[0], g.teams[0].color)}</div>
      <div class="mid">ROUND ${g.round}${ctx.ringHTML()}</div>
      <div class="team" style="color:${g.teams[1].color};text-shadow:0 0 16px ${g.teams[1].color}">${pip(g.wins[1], g.teams[1].color)}${g.teams[1].name}</div>`;
    if (g.sub !== lastSub) {
      lastSub = g.sub;
      if (g.sub === 'ready') { pT = 0; p = 0; v = 0; ctx.banner(`ROUND ${g.round}`, '#fff', { size: 120, top: 330 }); ctx.sound.play('whoosh'); }
    }
    if (g.pos != null) pT = g.pos;
  }
  function person(id, team, i, n, sway) {
    const pl = ctx.P(id); if (!pl) return;
    const img = avatarImage(pl.avatar, COLORS[pl.color % 16]);
    const dir = team === 0 ? -1 : 1;
    const off = p * SPAN;
    const baseX = Math.max(70, Math.min(W - 70, CX + dir * (250 + i * 96) + off * (0.55 + 0.05 * (6 - i))));
    const pull = Math.min(1, rate[team] / Math.max(1, n * 6));
    const bob = Math.abs(Math.sin(t * (8 + pull * 10) + i * 1.3)) * (4 + pull * 12);
    const lean = dir * (0.12 + pull * 0.22) + Math.sin(t * 3 + i) * 0.03;
    const y = RY - 30 - bob;
    x.save(); x.translate(baseX, y); x.rotate(lean);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 70 + bob, 46, 12, 0, 0, 7); x.fill();
    if (img.complete && img.naturalWidth) x.drawImage(img, -55, -75, 110, 110);
    x.restore();
    x.font = '700 18px Bungee'; x.textAlign = 'center'; x.fillStyle = COLORS[pl.color % 16];
    x.fillText(pl.name.slice(0, 9), baseX, RY + 80 + (i % 2) * 22);
    return baseX;
  }
  function draw(dt) {
    t += dt;
    p = lerp(p, pT, 1 - Math.exp(-dt * 12));
    const g = st; if (!g.teams) return;
    x.setTransform(1, 0, 0, 1, 0, 0); x.shadowBlur = 0; x.globalAlpha = 1; x.clearRect(0, 0, W, H);
    // arena floor
    const fl = x.createLinearGradient(0, RY - 40, 0, H);
    fl.addColorStop(0, 'rgba(10,4,30,.0)'); fl.addColorStop(0.25, 'rgba(10,4,30,.75)'); fl.addColorStop(1, 'rgba(5,2,16,.95)');
    x.fillStyle = fl; x.fillRect(0, RY - 40, W, H);
    for (const [side, col] of [[-1, g.teams[0].color], [1, g.teams[1].color]]) {
      const gx = x.createLinearGradient(CX, 0, CX + side * 900, 0); gx.addColorStop(0, col + '00'); gx.addColorStop(1, col + '30');
      x.fillStyle = gx; x.fillRect(side < 0 ? 0 : CX, RY - 40, 960, H);
      // win line
      const lx = CX + side * SPAN;
      x.strokeStyle = col; x.lineWidth = 6; x.shadowColor = col; x.shadowBlur = 24; x.setLineDash([22, 16]);
      x.beginPath(); x.moveTo(lx, RY - 150); x.lineTo(lx, H - 40); x.stroke(); x.setLineDash([]); x.shadowBlur = 0;
      x.font = '28px Bungee'; x.fillStyle = col; x.textAlign = 'center'; x.fillText(side < 0 ? g.teams[0].name + ' LINE' : g.teams[1].name + ' LINE', lx, RY - 166);
    }
    // the pit
    const pg = x.createLinearGradient(CX - 70, 0, CX + 70, 0);
    pg.addColorStop(0, 'rgba(0,0,0,0)'); pg.addColorStop(0.5, '#000'); pg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = pg; x.fillRect(CX - 70, RY - 40, 140, H);
    const glow = 0.6 + 0.4 * Math.sin(t * 6);
    x.strokeStyle = `rgba(255,230,0,${0.5 + glow * 0.5})`; x.lineWidth = 4; x.shadowColor = '#ffe600'; x.shadowBlur = 30;
    x.beginPath(); for (let yy = RY - 40; yy < H; yy += 12) x.lineTo(CX + Math.sin(yy * 0.08 + t * 14) * 10 * glow, yy); x.stroke(); x.shadowBlur = 0;
    if (Math.random() < 0.6) embers.push({ x: CX + (Math.random() - 0.5) * 100, y: H, vy: -150 - Math.random() * 250, life: 2 + Math.random() });
    for (let i = embers.length - 1; i >= 0; i--) { const e = embers[i]; e.life -= dt; e.y += e.vy * dt; e.x += Math.sin(t * 3 + i) * 0.6; if (e.life <= 0 || e.y < RY - 150) { embers.splice(i, 1); continue; } x.fillStyle = `rgba(255,${150 + (i % 100)},0,${Math.min(1, e.life)})`; x.fillRect(e.x, e.y, 3, 3); }
    // people
    const ends = [[], []];
    for (const team of [0, 1]) { const m = g.members[team]; m.forEach((id, i) => { const bx = person(id, team, i, m.length); if (bx != null) ends[team].push(bx); }); }
    // rope
    const lx = Math.min(...ends[0], CX - 300) - 60, rx = Math.max(...ends[1], CX + 300) + 60;
    const mid = CX + p * SPAN, sag = 14 + Math.sin(t * 5) * 4 - Math.min(10, Math.abs(v) * 40);
    const wob = Math.sin(t * 40) * Math.min(6, Math.abs(v) * 30);
    const rope = (o, col, w, blur) => { x.strokeStyle = col; x.lineWidth = w; x.shadowColor = '#ffe600'; x.shadowBlur = blur; x.beginPath(); x.moveTo(lx, RY - 4 + o); x.quadraticCurveTo((lx + mid) / 2, RY + sag + wob + o, mid, RY + 6 + o); x.quadraticCurveTo((mid + rx) / 2, RY + sag - wob + o, rx, RY - 4 + o); x.stroke(); };
    rope(0, '#ffcf3a', 16, 30); rope(0, '#fff3b0', 6, 0);
    x.shadowBlur = 0;
    // marker flag
    x.fillStyle = '#ffe600'; x.shadowColor = '#ffe600'; x.shadowBlur = 30;
    x.beginPath(); x.arc(mid, RY + 6, 20, 0, 7); x.fill();
    x.fillStyle = '#ff2e88'; x.beginPath(); x.moveTo(mid, RY + 6); x.lineTo(mid - 16, RY + 90); x.lineTo(mid + 16, RY + 90); x.closePath(); x.fill(); x.shadowBlur = 0;
    if (Math.abs(v) > 0.05 && Math.random() < 0.7) ctx.fx.burst(mid, RY + 6, { n: 2, colors: ['#ffe600', '#fff'], speed: 300, shape: 'spark', size: 8, life: 0.5, gravity: 600 });
    // tap meters
    for (const team of [0, 1]) {
      const m = el.querySelector(team ? '.m1' : '.m0'), n = g.members[team].length || 1, k = Math.min(1, rate[team] / (n * 9));
      m.firstChild.style.width = (k * 100) + '%';
      m.lastChild.textContent = `${g.teams[team].name} POWER ${rate[team]}`;
    }
    ctx.setRing(el.querySelector('.ring'), g.sub === 'pull' ? g.ends : 0, 30);
    if (g.sub === 'ready' && g.ends) { const sec = Math.ceil((g.ends - ctx.now()) / 1000); if (sec !== lastSec && sec > 0) { lastSec = sec; ctx.sound.play('beep'); ctx.banner(String(sec), '#ffe600', { size: 220, top: 340 }); } }
    else lastSec = -1;
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(THEMES.tug);
      el = document.createElement('div'); el.className = 'tw';
      el.innerHTML = `<canvas class="gcv" width="${W}" height="${H}"></canvas><div class="score"></div>
        <div class="meter m0" style="left:70px"><i style="left:0;background:linear-gradient(90deg,#00E5FF55,#00E5FF);box-shadow:0 0 20px #00E5FF"></i><b></b></div>
        <div class="meter m1" style="right:70px"><i style="right:0;background:linear-gradient(270deg,#FF2E8855,#FF2E88);box-shadow:0 0 20px #FF2E88"></i><b style="justify-content:flex-end"></b></div>`;
      root.appendChild(el); cv = el.querySelector('canvas'); x = cv.getContext('2d');
      hud(s);
    },
    update(s) { hud(s); },
    frame(m) { if (m.k === 'f') { pT = m.p; v = m.v; rate = m.r; } },
    event(m) {
      if (m.k === 'go') { ctx.sound.play('go'); ctx.banner('PULL!', '#fff', { top: 320 }); ctx.fx.shake(12, 0.3); }
      else if (m.k === 'overtime') { ctx.sound.play('buzz'); ctx.banner('OVERTIME!', '#ff4d4d', { size: 120, top: 330 }); }
      else if (m.k === 'round') {
        const tm = st.teams[m.team];
        ctx.sound.play('crowd'); ctx.sound.play('win');
        ctx.banner(`${tm.name}<small>TAKES ROUND ${st.round}</small>`, tm.color, { top: 300 });
        const sx = CX + (m.team ? 1 : -1) * SPAN;
        ctx.fx.burst(sx, RY, { n: 160, colors: [tm.color, '#fff', '#ffe600'], speed: 1100 }); ctx.fx.ring(sx, RY, tm.color, 600, 0.8, 18); ctx.fx.shake(22, 0.6);
      }
    },
    render(dt) { if (x) draw(dt); },
  };
}
