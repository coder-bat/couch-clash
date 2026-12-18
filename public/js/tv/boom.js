// Tick Tick Boom on the TV: a ring of players, live bombs hopping between them.
import { avatarImage, COLORS } from '../common/avatars.js';
import { REACTS } from '../common/meta.js';
import { THEMES } from './shell.js';
import { drawCrown } from '../common/crown.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const W = 1920, H = 1080, CX = 960, CY = 600, RX = 720, RY = 330;
// Drop 2: the judge's gavel badge (inline SVG drawn onto the canvas) and one colour per live bomb, so
// with two bombs you can tell which judge belongs to which.
const GAVEL_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="80" width="50" height="13" rx="6" fill="#A259FF" stroke="#140a2e" stroke-width="5"/><g transform="rotate(-38 50 46)"><rect x="45" y="44" width="11" height="48" rx="5" fill="#C8874A" stroke="#140a2e" stroke-width="5"/><rect x="20" y="20" width="60" height="28" rx="9" fill="#FFB000" stroke="#140a2e" stroke-width="5"/><rect x="13" y="15" width="13" height="38" rx="6" fill="#FFE08A" stroke="#140a2e" stroke-width="5"/><rect x="74" y="15" width="13" height="38" rx="6" fill="#FFE08A" stroke="#140a2e" stroke-width="5"/><path d="M32 27 L58 27" stroke="#ffffff66" stroke-width="5" stroke-linecap="round"/></g></svg>';
const GAVEL = new Image(); GAVEL.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(GAVEL_SVG);
const BCOL = ['#FFB000', '#00E5FF', '#FF2E88']; // a third for the THREE BOMBS remix
// Scissors drawn with canvas paths so the blades can actually open and close.
function drawScissors(x, cx, cy, rot, open, sc) {
  x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(sc, sc); x.lineCap = 'round';
  for (const sgn of [-1, 1]) {
    x.save(); x.rotate(sgn * open);
    x.strokeStyle = '#140a2e'; x.lineWidth = 14; x.beginPath(); x.moveTo(0, 0); x.lineTo(46, 0); x.stroke();
    x.strokeStyle = '#E8F4FF'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 0); x.lineTo(46, 0); x.stroke();
    x.strokeStyle = '#FF2E88'; x.lineWidth = 8; x.beginPath(); x.moveTo(0, 0); x.lineTo(-16, 0); x.stroke();
    x.beginPath(); x.arc(-28, 0, 12, 0, 7); x.stroke();
    x.restore();
  }
  x.fillStyle = '#FFE600'; x.beginPath(); x.arc(0, 0, 5, 0, 7); x.fill();
  x.restore();
}
export default function boom(ctx) {
  let el, x, st = {}, seats = [], bombs = new Map(), bubbles = [], t = 0, lastSub = '', lastSec = -1, tickT = 0, deadAt = new Map(), flash = 0;
  const snips = [], boos = new Map(), slams = new Map(); // snip animations, boo tallies over judges, gavel slams
  function seatOf(id) { return seats.find((s) => s.id === id); }
  function layout(g) {
    const ids = (g.seats || ctx.S.players.map((p) => p.id)).filter((id) => g.alive.includes(id) || g.out.includes(id));
    if (ids.length === seats.length && ids.every((id, i) => seats[i].id === id)) return;
    const n = ids.length;
    seats = ids.map((id, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return { id, x: CX + Math.cos(a) * RX, y: CY + Math.sin(a) * RY, a }; });
  }
  function hud(s) {
    const g = s.game || {}; st = g; if (!g.alive) return;
    layout(g);
    el.querySelector('.top').innerHTML = `<span>ROUND ${g.round}</span><span class="t">TICK TICK BOOM</span><span>${g.alive.length} LEFT</span>`;
    for (const b of g.bombs || []) {
      let o = bombs.get(b.id); const s2 = seatOf(b.holder); if (!s2) continue;
      if (!o) { o = { id: b.id, x: CX, y: CY, fx: CX, fy: CY, tx: s2.x, ty: s2.y, k: 0 }; bombs.set(b.id, o); }
      if (o.holder !== b.holder) { o.fx = o.x; o.fy = o.y; o.tx = s2.x; o.ty = s2.y; o.k = 0; o.holder = b.holder; }
      o.label = b.label; o.danger = b.danger; o.aim = b.aim || 0; o.from = b.from; o.house = !!b.house;
      const jid = b.judge ? b.judge.id : null;
      if (jid !== o.judge) { o.judge = jid; o.jpop = 0; }
      o.jwait = !!(b.judge && (b.judge.shout || b.judge.text)); o.jtext = b.judge ? b.judge.text : null;
      o.col = BCOL[(b.id % 10 + BCOL.length - 1) % BCOL.length];
    }
    for (const id of [...bombs.keys()]) if (!(g.bombs || []).some((b) => b.id === id)) bombs.delete(id);
    if (g.sub !== lastSub) {
      lastSub = g.sub;
      if (g.sub === 'ready') { ctx.banner(`ROUND ${g.round}<small>${(g.bombs || []).length} BOMB${(g.bombs || []).length > 1 ? 'S' : ''} · ${g.alive.length} PLAYERS</small>`, '#ffb000', { size: 120, top: 360 }); ctx.sound.play('whoosh'); }
      if (g.sub === 'roundEnd' && g.alive.length > 1) ctx.banner(`${g.alive.length} LEFT`, '#fff', { size: 110, top: 420 });
    }
  }
  // Who judges which bomb: a gavel badge on their critter, a dotted tether to the holder in that bomb's
  // colour, a JUDGE pill under the name, and a JUDGE SAYS… bubble while a shout or typed answer waits.
  function drawJudges(dt) {
    const g = st;
    for (const b of bombs.values()) {
      if (!b.judge || g.sub !== 'live' || b.aim) continue;
      const js = seatOf(b.judge), hs = seatOf(b.holder); if (!js) continue;
      b.jpop = Math.min(1, (b.jpop || 0) + dt * 3);
      const pop = b.jpop < 1 ? 1 + Math.sin(b.jpop * Math.PI) * 0.6 : 1;
      if (hs && b.k >= 1) {
        x.save(); x.setLineDash([3, 14]); x.lineDashOffset = -t * 40; x.lineCap = 'round';
        x.strokeStyle = b.col; x.globalAlpha = b.jwait ? 0.55 + 0.35 * Math.sin(t * 10) : 0.28; x.lineWidth = b.jwait ? 7 : 5;
        x.beginPath(); x.moveTo(js.x, js.y); x.quadraticCurveTo((js.x + hs.x) / 2 + (CX - (js.x + hs.x) / 2) * 0.5, (js.y + hs.y) / 2 + 60, hs.x, hs.y); x.stroke();
        x.restore();
      }
      const bx = js.x + 46, by = js.y - 52, r = 32 * pop;
      x.save(); x.translate(bx, by);
      x.fillStyle = '#140a2e'; x.strokeStyle = b.col; x.lineWidth = 5; x.shadowColor = b.col; x.shadowBlur = b.jwait ? 30 : 14;
      x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.stroke(); x.shadowBlur = 0;
      const sl = slams.get(b.judge); const st2 = sl ? (performance.now() - sl.at) / 1000 : 9;
      const tap = st2 < 0.5 ? -0.9 * Math.sin(Math.min(1, st2 / 0.5) * Math.PI) : b.jwait ? Math.max(0, Math.sin(t * 9)) * -0.45 : Math.sin(t * 2 + js.a) * 0.05;
      x.rotate(tap); if (GAVEL.complete && GAVEL.naturalWidth) x.drawImage(GAVEL, -r * 0.8, -r * 0.85, r * 1.6, r * 1.6);
      x.restore();
      const pl = ctx.P(b.judge), dead = g.out.includes(b.judge);
      x.font = '16px Bungee'; x.textAlign = 'center'; const tw = x.measureText('JUDGE').width + 18;
      x.fillStyle = b.col; x.beginPath(); x.roundRect(js.x - tw / 2, js.y + 86, tw, 24, 12); x.fill();
      x.fillStyle = '#140a2e'; x.fillText('JUDGE', js.x, js.y + 104);
      if (dead && pl) { // a knocked-out judge is faded like the other ghosts, so give them a halo
        x.save(); x.strokeStyle = b.col; x.lineWidth = 4; x.globalAlpha = 0.5 + 0.3 * Math.sin(t * 4); x.shadowColor = b.col; x.shadowBlur = 20;
        x.beginPath(); x.arc(js.x, js.y, 64, 0, 7); x.stroke(); x.restore();
      }
      // boo tally hangs over a booed judge for a few seconds
      const bo = boos.get(b.judge);
      if (bo && performance.now() - bo.at < 3500) { x.font = '26px Bungee'; x.fillStyle = '#ff8a00'; x.shadowColor = '#ff4d4d'; x.shadowBlur = 14; x.fillText(`BOO ×${bo.n}`, bx + 10, by - 44 + Math.sin(t * 14) * 3); x.shadowBlur = 0; }
      if (b.jwait) {
        const dots = '.'.repeat(1 + (Math.floor(t * 3) % 3));
        x.save(); x.translate(js.x, js.y - 120 + Math.sin(t * 6) * 4);
        x.font = '30px Bungee'; const w = x.measureText('JUDGE SAYS...').width + 40;
        x.fillStyle = '#fff'; x.shadowColor = b.col; x.shadowBlur = 24; x.beginPath(); x.roundRect(-w / 2, -30, w, 52, 20); x.fill(); x.shadowBlur = 0;
        x.beginPath(); x.moveTo(-12, 20); x.lineTo(0, 40); x.lineTo(12, 20); x.fill();
        x.fillStyle = '#140a2e'; x.textAlign = 'left'; x.fillText('JUDGE SAYS' + dots, -w / 2 + 20, 7); x.restore(); x.textAlign = 'center';
        if (b.jtext && hs) {
          x.save(); x.translate(hs.x, hs.y - 175); x.font = '34px Bungee'; const q = `“${b.jtext.toUpperCase()}”`, qw = x.measureText(q).width + 44;
          x.fillStyle = '#0d0420'; x.strokeStyle = '#ff66f5'; x.lineWidth = 4; x.shadowColor = '#ff66f5'; x.shadowBlur = 18;
          x.beginPath(); x.roundRect(-qw / 2, -32, qw, 58, 20); x.fill(); x.stroke(); x.shadowBlur = 0;
          x.fillStyle = '#fff'; x.fillText(q, 0, 10); x.restore();
        }
      }
    }
  }
  // Big verdict stamps, slammed down over the holder.
  function stamp(text, col, sub, id) {
    if (!el) return;
    const s = seatOf(id);
    const px = Math.max(330, Math.min(W - 330, s ? s.x : CX)), py = Math.max(250, Math.min(760, s ? s.y - 210 : CY - 200));
    const d = document.createElement('div'); d.className = 'bmstamp'; d.style.setProperty('--sc', col);
    d.style.left = px + 'px'; d.style.top = py + 'px';
    d.innerHTML = `${sub ? `<small>${sub}</small>` : ''}${text}`;
    el.appendChild(d);
    d.animate([{ transform: 'translate(-50%,-50%) scale(3.2) rotate(-16deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.9) rotate(-7deg)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-7deg)', opacity: 1, offset: 0.85 }, { transform: 'translate(-50%,-50%) scale(1.15) rotate(-7deg)', opacity: 0 }], { duration: 1700, easing: 'cubic-bezier(.2,.9,.3,1.2)' }).onfinish = () => d.remove();
    ctx.fx.ring(px, py, col, 420, 0.5, 14);
  }
  function bubble(id, text, col, life = 1.8) { const s = seatOf(id); if (!s) return; bubbles.push({ x: s.x, y: s.y - 120, text, col, t: 0, life }); }
  function draw(dt) {
    t += dt; flash = Math.max(0, flash - dt * 2.5);
    const g = st; if (!g.alive) return;
    x.setTransform(1, 0, 0, 1, 0, 0); x.shadowBlur = 0; x.globalAlpha = 1; x.clearRect(0, 0, W, H);
    // arena disc
    const rg = x.createRadialGradient(CX, CY, 50, CX, CY, RX + 140);
    rg.addColorStop(0, 'rgba(60,8,14,.85)'); rg.addColorStop(0.7, 'rgba(25,4,8,.75)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = rg; x.beginPath(); x.ellipse(CX, CY + 40, RX + 140, RY + 120, 0, 0, 7); x.fill();
    x.strokeStyle = '#ff4d4d55'; x.lineWidth = 3; x.setLineDash([10, 14]); x.lineDashOffset = -t * 30;
    x.beginPath(); x.ellipse(CX, CY + 40, RX, RY, 0, 0, 7); x.stroke(); x.setLineDash([]);
    // center sign
    const anyDanger = [...bombs.values()].some((b) => b.danger);
    x.textAlign = 'center'; x.font = '64px Bungee'; x.fillStyle = anyDanger ? `rgba(255,77,77,${0.5 + 0.5 * Math.sin(t * 20)})` : '#ffb00088';
    if (g.sub === 'live') x.fillText(anyDanger ? 'IT’S GONNA BLOW' : 'SHOUT IT OUT', CX, CY + 30);
    // seats (back row first)
    const ordered = [...seats].sort((a, b) => a.y - b.y);
    for (const s of ordered) {
      const pl = ctx.P(s.id); if (!pl) continue; const dead = g.out.includes(s.id), col = COLORS[pl.color % 16];
      const img = avatarImage(pl.avatar, col, { dead });
      const holding = [...bombs.values()].some((b) => b.holder === s.id && b.k >= 1);
      const sz = 118 * (0.85 + 0.15 * ((s.y - (CY - RY)) / (2 * RY)));
      const shake = holding ? Math.sin(t * 50) * 4 : 0, bob = dead ? 0 : Math.sin(t * 2.5 + s.a * 3) * 4;
      x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(s.x, s.y + sz * 0.45, sz * 0.4, 10, 0, 0, 7); x.fill();
      if (holding) { x.fillStyle = '#ff4d4d33'; x.beginPath(); x.arc(s.x, s.y, sz * 0.75 + Math.sin(t * 12) * 6, 0, 7); x.fill(); }
      x.globalAlpha = dead ? 0.45 : 1;
      if (img.complete && img.naturalWidth) x.drawImage(img, s.x - sz / 2 + shake, s.y - sz / 2 + bob, sz, sz);
      if (pl.crown && !dead) drawCrown(x, s.x + shake, s.y - sz / 2 + bob - 4, sz * 0.62, t + s.a);
      x.globalAlpha = 1;
      x.font = '22px Bungee'; x.fillStyle = dead ? '#776' : col; x.fillText(pl.name.slice(0, 10), s.x, s.y + sz * 0.62);
      if (dead) { const da = (performance.now() - (deadAt.get(s.id) || 0)) / 1000; x.fillStyle = `rgba(160,160,160,${Math.max(0, 0.5 - (da % 2) * 0.25)})`; x.beginPath(); x.arc(s.x + Math.sin(da * 2) * 10, s.y - sz * 0.6 - (da % 2) * 40, 12 + (da % 2) * 10, 0, 7); x.fill(); }
    }
    drawJudges(dt);
    // aiming: dashed sight lines from the holder to everyone they could throw at
    for (const b of bombs.values()) {
      if (!b.aim || b.k < 1 || g.sub !== 'live') continue;
      const hs = seatOf(b.holder); if (!hs) continue;
      const left = Math.max(0, (b.aim - ctx.now()) / 1000);
      x.save(); x.setLineDash([16, 14]); x.lineDashOffset = -t * 80; x.lineCap = 'round';
      for (const s of seats) {
        if (s.id === b.holder || !g.alive.includes(s.id) || [...bombs.values()].some((o) => o !== b && o.holder === s.id)) continue;
        const back = s.id === b.from, wob = Math.sin(t * 9 + s.a * 4) * 0.5 + 0.5;
        x.strokeStyle = back ? `rgba(255,60,120,${0.55 + wob * 0.4})` : `rgba(255,200,60,${0.18 + wob * 0.25})`; x.lineWidth = back ? 6 : 4;
        x.beginPath(); x.moveTo(hs.x, hs.y); x.quadraticCurveTo((hs.x + s.x) / 2 + (CX - (hs.x + s.x) / 2) * 0.4, (hs.y + s.y) / 2 - 90, s.x, s.y); x.stroke();
        // crosshair on each target
        x.setLineDash([]); x.lineWidth = 4; const rr = 54 + Math.sin(t * 8 + s.a) * 5;
        x.beginPath(); x.arc(s.x, s.y, rr, 0, 7); x.stroke();
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + t; x.beginPath(); x.moveTo(s.x + Math.cos(a) * (rr - 14), s.y + Math.sin(a) * (rr - 14)); x.lineTo(s.x + Math.cos(a) * (rr + 14), s.y + Math.sin(a) * (rr + 14)); x.stroke(); }
        if (back) { x.font = '22px Bungee'; x.fillStyle = '#ff3c78'; x.textAlign = 'center'; x.fillText('REVENGE?', s.x, s.y - 80); }
        x.setLineDash([16, 14]);
      }
      x.restore();
      x.textAlign = 'center'; x.font = '40px Bungee'; x.fillStyle = '#ffe600'; x.shadowColor = '#ff8a00'; x.shadowBlur = 20;
      x.fillText(`AIMING… ${Math.ceil(left)}`, hs.x, hs.y - 120); x.shadowBlur = 0;
    }
    // bombs
    for (const b of bombs.values()) {
      b.k = Math.min(1, b.k + dt * 2.6);
      const e = 1 - Math.pow(1 - b.k, 3);
      const tx = b.tx + (CX - b.tx) * 0.2, ty = b.ty + (CY - b.ty) * 0.2 - 10;
      b.x = b.fx + (tx - b.fx) * e; b.y = b.fy + (ty - b.fy) * e - Math.sin(Math.PI * b.k) * 220;
      const pulse = b.danger ? 1 + Math.sin(t * 28) * 0.12 : 1 + Math.sin(t * 8) * 0.04, r = 44 * pulse;
      x.save(); x.translate(b.x, b.y); x.rotate(Math.sin(t * 6) * 0.15 + (b.k < 1 ? b.k * 6.28 : 0));
      const bg = x.createRadialGradient(-12, -14, 4, 0, 0, r);
      bg.addColorStop(0, b.danger ? '#ff7a7a' : '#5a5a6e'); bg.addColorStop(1, b.danger ? '#5a0000' : '#101018');
      x.fillStyle = bg; x.shadowColor = b.danger ? '#ff2020' : '#ffb000'; x.shadowBlur = b.danger ? 50 : 24;
      x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.shadowBlur = 0;
      x.fillStyle = '#2a2a36'; x.fillRect(-12, -r - 10, 24, 14);
      x.strokeStyle = '#c8a878'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -r - 10); x.quadraticCurveTo(14, -r - 30, 26, -r - 26); x.stroke();
      x.restore();
      ctx.fx.burst(b.x + 26, b.y - r - 26, { n: 2, colors: ['#ffe600', '#ff8a00', '#fff'], speed: 160, size: 6, shape: 'spark', life: 0.35, gravity: -100 });
      if (b.k >= 1 && b.label && g.sub === 'live') {
        x.font = '28px Bungee'; const txt = b.label.toUpperCase(), w = x.measureText(txt).width + 36;
        x.fillStyle = b.danger ? '#ff2020' : '#ffb000'; x.beginPath(); x.roundRect(b.x - w / 2, b.y + 56, w, 46, 23); x.fill();
        x.fillStyle = '#140303'; x.fillText(txt, b.x, b.y + 89);
        if (b.house) {
          x.save(); x.translate(b.x - w / 2 + 34, b.y + 54); x.rotate(-0.12);
          x.font = '18px Bungee'; const hw = x.measureText('HOUSE').width + 20;
          const hg = x.createLinearGradient(-hw / 2, 0, hw / 2, 0); hg.addColorStop(0, '#ff66f5'); hg.addColorStop(1, '#a259ff');
          x.fillStyle = hg; x.shadowColor = '#ff66f5'; x.shadowBlur = 16; x.beginPath(); x.roundRect(-hw / 2, -16, hw, 28, 8); x.fill(); x.shadowBlur = 0;
          x.fillStyle = '#0b0620'; x.fillText('HOUSE', 0, 5); x.restore();
        }
      }
    }
    // snips: scissors close on the fuse twice, a bit of fuse flies off
    for (let i = snips.length - 1; i >= 0; i--) {
      const sn = snips[i]; sn.t += dt; const b = bombs.get(sn.bomb);
      if (sn.t > 0.9 || !b) { snips.splice(i, 1); continue; }
      const fx0 = b.x + 30, fy0 = b.y - 44 - 30, ph = sn.t / 0.9;
      const open = Math.abs(Math.sin(ph * Math.PI * 2)) * 0.55;
      const sc = 1.5 * Math.min(1, sn.t * 8) * (ph > 0.8 ? (1 - ph) / 0.2 : 1);
      drawScissors(x, fx0 + 50, fy0 - 20, Math.PI - 0.38, open, sc);
      if (!sn.cut && ph > 0.25) { sn.cut = true; ctx.fx.burst(fx0, fy0, { n: 26, colors: ['#c8a878', '#ffe600', '#fff'], speed: 520, size: 7, shape: 'spark', life: 0.5, gravity: 600 }); }
    }
    // word bubbles
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const u = bubbles[i]; u.t += dt; if (u.t > u.life) { bubbles.splice(i, 1); continue; }
      const sc = Math.min(1, u.t * 6) * (u.t > u.life - 0.3 ? (u.life - u.t) / 0.3 : 1), y = u.y - u.t * 30;
      x.save(); x.translate(u.x, y); x.scale(sc, sc);
      x.font = '34px Bungee'; const w = x.measureText(u.text).width + 40;
      x.fillStyle = '#0d0420'; x.strokeStyle = u.col; x.lineWidth = 4; x.shadowColor = u.col; x.shadowBlur = 18;
      x.beginPath(); x.roundRect(-w / 2, -30, w, 56, 18); x.fill(); x.stroke(); x.shadowBlur = 0;
      x.fillStyle = u.col; x.fillText(u.text, 0, 12); x.restore();
    }
    if (flash > 0) { x.fillStyle = `rgba(255,240,220,${flash * 0.8})`; x.fillRect(0, 0, W, H); }
    // tick-tock
    if (g.sub === 'live' && bombs.size) { tickT -= dt; if (tickT <= 0) { tickT = anyDanger ? 0.22 : 0.5; ctx.sound.play('tick'); } }
    if (g.sub === 'ready' && g.ends) { const sec = Math.ceil((g.ends - ctx.now()) / 1000); if (sec !== lastSec && sec > 0 && sec <= 3) { lastSec = sec; ctx.sound.play('beep'); } } else if (g.sub !== 'ready') lastSec = -1;
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(THEMES.boom);
      el = document.createElement('div'); el.className = 'bm';
      el.innerHTML = `<canvas class="gcv" width="${W}" height="${H}"></canvas><div class="top"></div>`;
      root.appendChild(el); x = el.querySelector('canvas').getContext('2d');
      hud(s);
    },
    update(s) { hud(s); },
    event(m) {
      if (m.k === 'go') { ctx.sound.play('fuse'); ctx.banner('LIGHT IT!', '#ffb000', { top: 380 }); }
      else if (m.k === 'pass') {
        const p = ctx.P(m.from); bubble(m.from, (m.answer || '').toUpperCase() + '!', ctx.col(p));
        ctx.sound.play('pass');
      } else if (m.k === 'aim') { ctx.sound.play('creak'); }
      else if (m.k === 'throw') {
        const p = ctx.P(m.from), q = ctx.P(m.to);
        ctx.sound.play('whoosh');
        if (m.revenge) {
          bubble(m.from, 'RIGHT BACK AT YOU!', '#ff3c78', 1.6);
          ctx.banner(`REVENGE!<small>${esc((p?.name || '').toUpperCase())} → ${esc((q?.name || '').toUpperCase())}</small>`, '#ff3c78', { size: 130, top: 330 });
          ctx.fx.shake(14, 0.3); setTimeout(() => ctx.sound.play('crowd'), 250);
        } else bubble(m.from, `→ ${(q?.name || '').toUpperCase().slice(0, 10)}`, ctx.col(p), 1.1);
      } else if (m.k === 'nope') { bubble(m.id, '✗', '#ff4d4d', 0.7); }
      else if (m.k === 'swap') { bubble(m.id, 'SWAP', '#00e5ff', 0.9); ctx.sound.play('whoosh'); }
      else if (m.k === 'shout') {
        const p = ctx.P(m.id);
        bubble(m.id, m.text ? 'TYPED IT!' : 'I SAID IT!', ctx.col(p), 1.3);
        ctx.sound.play('drumroll');
      } else if (m.k === 'verdict') {
        const j = ctx.P(m.judge), h = ctx.P(m.holder);
        slams.set(m.judge, { at: performance.now() });
        const js = seatOf(m.judge);
        if (js) ctx.fx.burst(js.x + 46, js.y - 52, { n: 30, colors: [m.yes ? '#b6ff00' : '#ff4d4d', '#fff', '#ffb000'], speed: 500, shape: 'spark', size: 8 });
        ctx.sound.play('stamp');
        if (m.yes) {
          stamp('YES!', '#b6ff00', `${esc((j?.name || 'THE JUDGE').toUpperCase())} SAYS`, m.holder);
          setTimeout(() => ctx.sound.play('ding'), 120);
        } else {
          stamp('OVERRULED!', '#ff4d4d', `${esc((j?.name || 'THE JUDGE').toUpperCase())} SAYS NO`, m.holder);
          ctx.fx.shake(16, 0.35); setTimeout(() => ctx.sound.play('nope'), 100); setTimeout(() => ctx.sound.play('crowd'), 300);
          bubble(m.holder, 'NOOO!', ctx.col(h), 1.0);
        }
      } else if (m.k === 'judge') {
        const b = bombs.get(m.bomb); if (b) b.jpop = 0;
      } else if (m.k === 'snip') {
        const p = ctx.P(m.from), b = bombs.get(m.bomb);
        snips.push({ bomb: m.bomb, t: 0 });
        if (b) bubbles.push({ x: b.x, y: b.y - 150, text: `SNIP! from ${(p?.name || '').toUpperCase().slice(0, 10)}`, col: '#ff66f5', t: 0, life: 1.5 });
        ctx.sound.play('trip'); setTimeout(() => ctx.sound.play('tick'), 90);
        bubble(m.from, 'SNIP!', ctx.col(p), 0.9);
      } else if (m.k === 'boo') {
        const bo = boos.get(m.judge) || { n: 0, seq: m.seq };
        if (bo.seq !== m.seq) { bo.n = 0; bo.seq = m.seq; }
        bo.n++; bo.at = performance.now(); boos.set(m.judge, bo);
        bubble(m.id, 'BOO!', '#ff8a00', 1.0);
        ctx.sound.play('pop', { pitch: -6 });
      }
      else if (m.k === 'react') { const [w, c] = REACTS[m.r] || REACTS[0]; bubble(m.id, w, c, 1.4); ctx.sound.play('pop'); }
      else if (m.k === 'boom') {
        const s = seatOf(m.id); const b = bombs.get(m.bomb); const px = s ? s.x : CX, py = s ? s.y : CY;
        bombs.delete(m.bomb); deadAt.set(m.id, performance.now());
        ctx.sound.play('boom'); flash = 1; ctx.fx.shake(40, 0.8);
        ctx.fx.burst(px, py, { n: 200, colors: ['#fff', '#ffe600', '#ff8a00', '#ff2020'], speed: 1300, shape: 'spark', size: 16, gravity: 300 });
        ctx.fx.burst(px, py, { n: 28, colors: ['#2a2238', '#3a3050', '#4a3a5a'], speed: 260, shape: 'dot', size: 18, gravity: -60, life: 1.2 });
        ctx.fx.ring(px, py, '#ffb000', 700, 0.7, 24); ctx.fx.ring(px, py, '#fff', 400, 0.4, 10);
        ctx.banner(`${ctx.P(m.id)?.name || ''}<small>IS OUT</small>`, '#ff4d4d', { size: 120, top: 380 });
        setTimeout(() => ctx.sound.play('crowd'), 500);
        void b;
      }
    },
    render(dt) { if (x) draw(dt); },
  };
}
