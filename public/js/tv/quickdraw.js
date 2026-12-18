// QUICK DRAW on the TV: a neon desert at sunset, two critters in cowboy hats, toy guns in holsters.
// The TV owns the timing: fake-outs (near-miss words, a tumbleweed, a crow) bait the flinchers, then DRAW.
// After the bang: a slow-mo replay with both reaction times, while the bet payout lands below.
import { avatarImage, COLORS } from '../common/avatars.js';
import { CROWN_SVG } from '../common/crown.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const W = 1920, H = 1080, HY = 690, FY = 790, SZ = 300;
const SPOT = [600, 1320]; // where the two duelists stand
const INK = '#140a2e';
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
const back = (k) => { k = Math.max(0, Math.min(1, k)); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

// ---------------------------------------------------------------- the desert, painted once
function paintDesert() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, HY);
  sky.addColorStop(0, '#12042c'); sky.addColorStop(0.35, '#3c0b52'); sky.addColorStop(0.62, '#9a1a5e'); sky.addColorStop(0.85, '#ff5a3c'); sky.addColorStop(1, '#ffb347');
  x.fillStyle = sky; x.fillRect(0, 0, W, HY);
  for (let i = 0; i < 120; i++) { x.globalAlpha = Math.random() * 0.7; x.fillStyle = '#fff'; const s = Math.random() * 2 + 0.5; x.fillRect(Math.random() * W, Math.random() * HY * 0.45, s, s); }
  x.globalAlpha = 1;
  // striped sun sinking behind the mesas
  const sx = W / 2, sy = HY - 20, r = 300;
  // (cut the stripes on a canvas of its own, so the gaps show the sky and not whatever sits under the TV)
  const sc = document.createElement('canvas'); sc.width = r * 2 + 240; sc.height = r + 140;
  const y = sc.getContext('2d'), ox = sx - r - 120, oy = sy - r - 120;
  y.translate(-ox, -oy);
  y.beginPath(); y.arc(sx, sy, r, Math.PI, 0); y.closePath();
  const sg = y.createLinearGradient(0, sy - r, 0, sy); sg.addColorStop(0, '#fff3a0'); sg.addColorStop(0.5, '#ffb000'); sg.addColorStop(1, '#ff2e88');
  y.fillStyle = sg; y.fill();
  y.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) y.fillRect(sx - r, sy - 16 - i * 30, r * 2, 3 + (6 - i) * 2.2);
  x.save(); x.shadowColor = '#ff8a00'; x.shadowBlur = 90; x.drawImage(sc, ox, oy); x.restore();
  // mesas: far layer, near layer, each with a neon rim
  const mesa = (pts, fill, rim, a) => {
    x.beginPath(); x.moveTo(0, HY); for (const [px, py] of pts) x.lineTo(px, py); x.lineTo(W, HY); x.closePath();
    x.fillStyle = fill; x.fill(); x.strokeStyle = rim; x.globalAlpha = a; x.lineWidth = 3; x.shadowColor = rim; x.shadowBlur = 14; x.stroke(); x.shadowBlur = 0; x.globalAlpha = 1;
  };
  mesa([[0, 560], [120, 560], [150, 520], [330, 520], [360, 590], [520, 600], [560, 640], [760, 640], [800, 610], [1080, 615], [1110, 585], [1180, 585], [1210, 630], [1400, 635], [1450, 540], [1610, 540], [1650, 600], [1800, 605], [1840, 575], [1920, 575]], '#3a0d4a', '#ff7ab8', 0.5);
  mesa([[0, 620], [60, 620], [90, 600], [240, 600], [280, 655], [600, 668], [1300, 668], [1560, 660], [1600, 610], [1760, 610], [1800, 650], [1920, 650]], '#220734', '#ff2e88', 0.7);
  // ground
  const gg = x.createLinearGradient(0, HY, 0, H); gg.addColorStop(0, '#5a1840'); gg.addColorStop(0.25, '#36103a'); gg.addColorStop(1, '#10041c');
  x.fillStyle = gg; x.fillRect(0, HY, W, H - HY);
  x.strokeStyle = '#ff8a00'; x.lineWidth = 2; x.globalAlpha = 0.18;
  x.beginPath();
  for (let i = -20; i <= 20; i++) { x.moveTo(W / 2 + i * 60, HY); x.lineTo(W / 2 + i * 300, H); }
  for (let i = 1; i < 10; i++) { const z = i / 10, yy = HY + (H - HY) * z * z; x.moveTo(0, yy); x.lineTo(W, yy); }
  x.stroke(); x.globalAlpha = 1;
  const hz = x.createLinearGradient(0, HY - 4, 0, HY + 40); hz.addColorStop(0, '#ffb000aa'); hz.addColorStop(1, '#ffb00000');
  x.fillStyle = hz; x.fillRect(0, HY - 4, W, 44);
  // cacti with neon outlines
  const cactus = (cx, by, s, col) => {
    x.save(); x.translate(cx, by); x.scale(s, s);
    x.beginPath();
    x.roundRect(-18, -200, 36, 200, 18); x.roundRect(-62, -130, 26, 70, 13); x.roundRect(-62, -78, 60, 22, 11); x.roundRect(36, -160, 26, 80, 13); x.roundRect(2, -98, 60, 22, 11);
    x.fillStyle = '#0e1f24'; x.fill(); x.strokeStyle = col; x.lineWidth = 4 / s; x.shadowColor = col; x.shadowBlur = 16; x.stroke();
    x.restore();
  };
  cactus(150, 900, 1.4, '#B6FF00'); cactus(1790, 930, 1.6, '#00FFA3'); cactus(330, 700, 0.5, '#B6FF00'); cactus(1580, 706, 0.6, '#00FFA3'); cactus(1010, 698, 0.32, '#B6FF00');
  // skull rock and a little fence
  x.strokeStyle = '#ffb000'; x.globalAlpha = 0.55; x.lineWidth = 5; x.beginPath();
  for (let i = 0; i < 4; i++) { x.moveTo(1640 + i * 48, 760); x.lineTo(1640 + i * 48, 700); }
  x.moveTo(1630, 716); x.lineTo(1800, 712); x.moveTo(1630, 740); x.lineTo(1800, 738); x.stroke(); x.globalAlpha = 1;
  return c;
}

// ---------------------------------------------------------------- props
function drawHat(x, w, col, tilt) {
  x.save(); x.rotate(tilt);
  x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = INK;
  x.beginPath(); x.moveTo(-w * 0.28, 0); x.bezierCurveTo(-w * 0.3, -w * 0.42, -w * 0.12, -w * 0.4, 0, -w * 0.3); x.bezierCurveTo(w * 0.12, -w * 0.4, w * 0.3, -w * 0.42, w * 0.28, 0); x.closePath();
  x.fillStyle = '#b5673a'; x.fill(); x.stroke();
  x.fillStyle = col; x.fillRect(-w * 0.28, -w * 0.11, w * 0.56, w * 0.08); x.strokeRect(-w * 0.28, -w * 0.11, w * 0.56, w * 0.08);
  x.beginPath(); x.ellipse(0, 0, w * 0.52, w * 0.1, 0, 0, Math.PI * 2); x.fillStyle = '#c8784a'; x.fill(); x.stroke();
  x.beginPath(); x.moveTo(-w * 0.44, -w * 0.02); x.quadraticCurveTo(0, w * 0.05, w * 0.44, -w * 0.02); x.strokeStyle = '#e8a070'; x.lineWidth = 4; x.stroke();
  x.restore();
}
// A toy cork gun, pointing along +x. flag: 0..1 how far the BANG flag has sprung out.
function drawGun(x, flag, text, flagCol = '#FF2E88') {
  x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = INK;
  if (flag > 0) {
    const L = 30 + 70 * flag;
    x.beginPath(); x.moveTo(92, 0); x.lineTo(92 + L, 0); x.strokeStyle = INK; x.lineWidth = 6; x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.stroke();
    x.save(); x.translate(92 + L, 0); x.rotate(Math.sin(flag * 18) * 0.12 * (1 - flag * 0.5));
    x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.roundRect(0, -46, 150, 52, 6); x.fill(); x.stroke();
    x.font = '34px Bungee'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = flagCol;
    { const m = x.getTransform(); if (m.a * m.d - m.b * m.c < 0) { x.save(); x.translate(75, -19); x.scale(-1, 1); x.fillText(text, 0, 0); x.restore(); } else x.fillText(text, 75, -19); } // read right way round on the mirrored side
    x.restore();
    x.lineWidth = 5; x.strokeStyle = INK;
  }
  x.beginPath(); x.roundRect(0, -17, 74, 30, 10); x.fillStyle = '#FFE600'; x.fill(); x.stroke();
  x.beginPath(); x.roundRect(70, -12, 26, 20, 5); x.fillStyle = '#FF8A00'; x.fill(); x.stroke();
  x.beginPath(); x.moveTo(8, 10); x.lineTo(32, 10); x.lineTo(24, 54); x.lineTo(2, 54); x.closePath(); x.fillStyle = '#FF2E88'; x.fill(); x.stroke();
  x.beginPath(); x.arc(40, 18, 10, 0, Math.PI); x.stroke();
  x.fillStyle = '#fff8'; x.fillRect(10, -11, 40, 5);
}
function drawWeed(x, r, rot, seed) {
  x.save(); x.rotate(rot); x.strokeStyle = '#d9a35c'; x.lineWidth = 4; x.shadowColor = '#ffb000'; x.shadowBlur = 8;
  for (let i = 0; i < 14; i++) {
    const a = seed * 7 + i * 2.4, rr = r * (0.5 + ((i * 37 + seed * 13) % 10) / 20);
    x.beginPath(); x.ellipse(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25, rr, rr * 0.55, a, 0, Math.PI * 1.7); x.stroke();
  }
  x.shadowBlur = 0; x.restore();
}
function drawCrow(x, flap) {
  x.fillStyle = '#0b0620'; x.strokeStyle = '#A259FF'; x.lineWidth = 3; x.shadowColor = '#A259FF'; x.shadowBlur = 10;
  x.beginPath(); x.ellipse(0, 0, 40, 18, 0, 0, Math.PI * 2); x.fill(); x.stroke();
  x.beginPath(); x.arc(-38, -8, 15, 0, Math.PI * 2); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(-50, -8); x.lineTo(-72, -2); x.lineTo(-50, 0); x.closePath(); x.fillStyle = '#FFB000'; x.fill();
  x.fillStyle = '#0b0620';
  const wy = -50 * flap;
  x.beginPath(); x.moveTo(-6, -6); x.quadraticCurveTo(10, wy - 10, 40, wy); x.quadraticCurveTo(22, -4, 18, 4); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(36, 0); x.lineTo(66, -12); x.lineTo(64, 10); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(-42, -12, 4, 0, Math.PI * 2); x.fill();
  x.shadowBlur = 0;
}

export default function quickdraw(ctx) {
  let el, cv, x, desert, st = {}, t = 0, timers = [];
  let duel = null; // { n, ids: [a, b], pose: { id: { p, t0 } }, walk: { id: t0 } }
  let wordEl, topEl, platesEl, replayEl, lbEl, flashEl, recEl;
  let weeds = [], bigWeed = null, crow = null, smoke = [], dust = [], stars = [];
  let replay = null, lastKey = '', lastSub = '', plateKey = '', topKey = '', heartAt = 0;
  const later = (ms, fn) => timers.push(setTimeout(fn, Math.max(0, ms)));
  const P = (id) => ctx.P(id);
  const col = (id) => ctx.col(P(id));
  const pose = (id, p) => { if (!duel || !duel.pose[id]) return; if (duel.pose[id].p !== p) duel.pose[id] = { p, t0: t }; };
  const sideOf = (id) => (duel ? duel.ids.indexOf(id) : -1);

  function newDuel(g, fresh) {
    const prev = duel;
    duel = { n: g.n, ids: [g.a, g.b], pose: {}, walk: {}, final: g.final };
    for (const id of duel.ids) {
      const stay = prev && prev.ids.includes(id) && prev.ids.indexOf(id) === duel.ids.indexOf(id) && fresh;
      duel.pose[id] = { p: g.hol?.[id] ? 'hol' : stay ? 'win' : 'walk', t0: t };
      if (!stay && fresh) duel.walk[id] = t;
      if (stay) later(900, () => pose(id, 'idle'));
    }
    replay = null; recEl.classList.remove('on'); cv.classList.remove('slomo'); replayEl.innerHTML = '';
    wordEl.className = 'qd-word'; wordEl.textContent = '';
    smoke = []; stars = [];
    plateKey = '';
  }

  // ---- HUD: duel counter, the hill (king + streak), who's next
  function top(s, g) {
    const k = JSON.stringify([g.n, g.of, g.king, g.streak, g.queue, g.final, g.best]);
    if (k === topKey) return; topKey = k;
    const kp = P(g.king);
    const face = (id, cls = '') => { const p = P(id); return p ? `<span class="qf ${cls}" style="--c:${ctx.col(p)}">${ctx.av(p)}</span>` : ''; };
    topEl.innerHTML = `<div class="qd-duel${g.final ? ' fin' : ''}"><small>${g.final ? 'FINAL SHOWDOWN' : 'DUEL'}</small><b>${g.n}<i>/${g.of}</i></b>${g.final ? '<em>DOUBLE POINTS</em>' : ''}</div>
      <div class="qd-hill">${kp ? `<span class="qcrown">${CROWN_SVG}</span>${face(g.king, 'big')}<div><small>KING OF THE HILL</small><b style="color:${ctx.col(kp)}">${esc(kp.name)}</b><span class="streak">${g.streak > 1 ? `${g.streak} IN A ROW` : 'NEW KING'}</span></div>` : '<div><small>KING OF THE HILL</small><b>UP FOR GRABS</b><span class="streak">win a duel to take it</span></div>'}</div>
      <div class="qd-next"><small>NEXT UP</small><div class="qrow">${(g.queue || []).slice(0, 6).map((id, i) => face(id, i ? '' : 'first')).join('') || '<span class="none">nobody</span>'}</div>${g.best ? `<span class="rec">FASTEST TONIGHT <b>${g.best.ms}MS</b> ${esc(P(g.best.id)?.name || '')}</span>` : ''}</div>`;
  }
  function plates(g) {
    const show = ['bets', 'holster', 'standoff', 'draw'].includes(g.sub);
    const k = JSON.stringify([g.n, g.sub, g.hol, show, g.king]);
    if (k === plateKey) return; plateKey = k;
    platesEl.classList.toggle('on', show);
    platesEl.innerHTML = [g.a, g.b].map((id, i) => {
      const p = P(id); if (!p) return '';
      const r = g.rec?.[id] || { w: 0, l: 0 };
      const hol = !!g.hol?.[id];
      const pill = g.sub === 'standoff' || g.sub === 'draw' ? (hol ? '<span class="hp ok">HOLSTERED</span>' : '<span class="hp cold">COLD HANDS</span>') : hol ? '<span class="hp ok">HOLSTERED</span>' : '<span class="hp wait">THUMB ON YOUR PHONE</span>';
      return `<div class="qd-plate s${i}" style="--c:${ctx.col(p)};left:${SPOT[i] - 210}px"><b>${g.king === id ? `<i class="pcrown">${CROWN_SVG}</i>` : ''}${esc(p.name)}</b><span class="rec">${r.w}W ${r.l}L${r.best != null ? ` · ${r.best}MS` : ''}</span>${pill}</div>`;
    }).join('');
  }
  function say(text, cls, ms = 0) {
    wordEl.className = 'qd-word'; void wordEl.offsetWidth;
    wordEl.textContent = text; wordEl.className = 'qd-word on ' + cls;
    if (ms) { const me = text; later(ms, () => { if (wordEl.textContent === me) wordEl.className = 'qd-word'; }); }
  }
  function flash(c = '#fff', ms = 500) { flashEl.style.background = c; flashEl.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }); }
  // the gun barrel tip of a duelist, in stage pixels (for bursts and smoke)
  const muzzle = (i) => [SPOT[i] + (i ? -1 : 1) * 210, FY - 150];

  function hud(s) {
    const g = s.game || {}; st = g;
    if (!g.a) return;
    if (!duel || duel.n !== g.n) newDuel(g, false);
    top(s, g); plates(g);
    if (g.sub !== lastSub) {
      const was = lastSub; lastSub = g.sub;
      el.classList.toggle('tense', g.sub === 'standoff' || g.sub === 'draw');
      lbEl.classList.toggle('on', ['standoff', 'draw', 'shot', 'replay'].includes(g.sub));
      if (g.sub === 'bets' || g.sub === 'holster') for (const id of duel.ids) if (!['walk', 'win'].includes(duel.pose[id].p)) pose(id, g.hol?.[id] ? 'hol' : 'idle');
      if (g.sub === 'standoff' || g.sub === 'draw') for (const id of duel.ids) if (!['hit', 'mis', 'draw'].includes(duel.pose[id].p)) pose(id, 'hol');
      if (g.sub === 'replay' && g.result) startReplay(g);
      if ((g.sub === 'shot' || g.sub === 'replay') && g.result && was === '') applyResult(g.result, true); // joined mid-shot (TV reload)
    }
  }
  function applyResult(r, quiet) {
    if (!duel) return;
    const [a, b] = duel.ids;
    if (r.how === 'draw') { pose(r.win, 'draw'); pose(r.lose, 'hit'); if (r.ms[r.lose] != null) later(quiet ? 0 : 250, () => { if (duel?.pose[r.lose]?.p === 'hit') duel.pose[r.lose].late = 1; }); }
    else if (r.how === 'misfire') { pose(r.lose, 'mis'); pose(r.win, 'win'); }
    else if (r.how === 'walkover') { pose(r.win, 'win'); }
    else { pose(a, 'tie'); pose(b, 'tie'); }
  }

  // ---- events from the server: the duel's beats
  function onQd(m) {
    const g = st;
    if (m.e === 'duel') {
      newDuel({ ...m, hol: {} }, true);
      sound('setMusic', 'quickdraw');
      ctx.sound.play('whoosh');
      const pa = P(m.a), pb = P(m.b);
      later(250, () => { ctx.sound.play('stamp'); ctx.fx.shake(10, 0.25); });
      if (m.final) { later(150, () => { ctx.banner('FINAL SHOWDOWN<small>DOUBLE POINTS · WINNER IS SHERIFF</small>', '#FFB000', { size: 120, top: 250 }); ctx.sound.play('fanfare'); }); }
      else say(`${pa?.name || '?'} VS ${pb?.name || '?'}`, 'vs', 2600);
      return;
    }
    if (!duel) return;
    if (m.e === 'hol') {
      const i = sideOf(m.id); if (i < 0) return;
      if (m.on) { pose(m.id, 'hol'); ctx.sound.play('click'); ctx.fx.ring(SPOT[i], FY + 10, '#B6FF00', 140, 0.4, 8); }
      else if (!['hit', 'mis', 'draw'].includes(duel.pose[m.id]?.p)) pose(m.id, 'idle');
      return;
    }
    if (m.e === 'holster') { const slow = duel.ids.filter((id) => !g.hol?.[id]).map((id) => P(id)?.name).filter(Boolean); say(slow.length ? `WAITING ON ${slow.join(' & ')}` : 'HOLSTER UP', 'small wait', 3200); return; }
    if (m.e === 'standoff') {
      sound('setMusic', null);
      say('STEADY…', 'small steady', 1400);
      ctx.sound.play('wind'); later(500, () => ctx.sound.play('whistle'));
      heartAt = t + 0.4;
      return;
    }
    if (m.e === 'fake') {
      if (m.kind === 'weed') { bigWeed = { t0: t, seed: Math.random() * 9 }; ctx.sound.play('wind'); say('', ''); return; }
      if (m.kind === 'crow') { crow = { t0: t }; later(500, () => { ctx.sound.play('caw'); }); say('CAW!', 'fake crowword', 800); return; }
      say(m.w, 'fake', 700); ctx.sound.play('stamp'); ctx.fx.shake(6, 0.15);
      return;
    }
    if (m.e === 'draw') {
      say('DRAW!', 'draw');
      flash('#fff', 600); ctx.sound.play('bell'); ctx.fx.shake(18, 0.35);
      ctx.fx.burst(960, 330, { n: 70, colors: ['#FFE600', '#FF2E88', '#fff'], speed: 1100, shape: 'spark' });
      return;
    }
    if (m.e === 'shot') {
      const r = m;
      applyResult(r);
      const wi = sideOf(r.win), li = sideOf(r.lose);
      if (r.how === 'draw') {
        ctx.sound.play('bang'); flash('#FFE600', 250);
        const [mx, my] = muzzle(wi);
        ctx.fx.burst(mx, my, { n: 60, colors: ['#FFE600', '#FF8A00', '#fff'], speed: 900, shape: 'spark' });
        ctx.fx.ring(mx, my, '#FFE600', 220, 0.5, 12); ctx.fx.shake(24, 0.45);
        for (let i = 0; i < 6; i++) smoke.push({ x: mx, y: my, vx: (wi ? -1 : 1) * (40 + Math.random() * 60), vy: -30 - Math.random() * 40, r: 16 + Math.random() * 18, t0: t + i * 0.05 });
        later(180, () => { ctx.sound.play('boing'); ctx.fx.burst(SPOT[li], FY - 160, { n: 40, colors: ['#fff', '#FFE600', col(r.lose)], speed: 600 }); });
        const w = P(r.win);
        later(300, () => ctx.banner(`${esc(w?.name || '')}<small>${r.ms[r.win]} MS · +${r.pts}${r.streak > 1 ? ` · ${r.streak} IN A ROW` : ''}</small>`, col(r.win), { size: 130, top: 250 }));
        if (r.rideOff) later(2300, () => { ctx.banner(`RIDES OFF INTO THE SUNSET<small>${esc(w?.name || '')} · LEGEND · +${r.rideOff} · THE HILL IS UP FOR GRABS</small>`, '#FFB000', { size: 84, top: 250 }); ctx.sound.play('whistle'); });
        later(400, () => ctx.sound.play('crowd'));
        wordEl.className = 'qd-word';
      } else if (r.how === 'misfire') {
        ctx.sound.play('boing'); later(120, () => ctx.sound.play('nope')); flash('#FF4D4D', 400); ctx.fx.shake(14, 0.35);
        const [mx, my] = muzzle(li); ctx.fx.burst(mx, my, { n: 40, colors: ['#FF4D4D', '#fff'], speed: 600 });
        say('MISFIRE!', 'misfire');
        later(500, () => ctx.banner(`${esc(P(r.lose)?.name || '')} FLINCHED<small>${esc(P(r.win)?.name || '')} TAKES IT · +${r.pts}</small>`, '#FF4D4D', { size: 96, top: 470 }));
        later(400, () => ctx.sound.play('crowd'));
      } else if (r.how === 'walkover') {
        say('WALKOVER', 'small', 1600); ctx.sound.play('nope');
      } else if (r.how === 'tie') {
        say('NOBODY DREW', 'small tie', 2000); ctx.sound.play('wind'); ctx.sound.play('nope');
      }
      return;
    }
    if (m.e === 'late') {
      const i = sideOf(m.id); if (i < 0) return;
      ctx.fx.text(`${m.ms} MS`, SPOT[i], 250, { color: '#ffffffcc', size: 40, life: 1.2 });
    }
  }
  function sound(what, v) { if (what === 'setMusic') ctx.sound.setMusic(v); }

  // ---- slow-mo replay: time runs at a fraction, the ms counters tick, each critter draws on its number
  function startReplay(g) {
    const r = g.result; if (!r || !duel) return;
    if (r.how === 'void' || r.how === 'walkover') return;
    replay = { r, t0: t, dur: (g.replay || 4.2) - 0.3 };
    cv.classList.add('slomo'); recEl.classList.add('on');
    for (const id of duel.ids) duel.pose[id] = { p: r.how === 'misfire' && id === r.lose ? 'hol' : 'hol', t0: t };
    replayEl.innerHTML = duel.ids.map((id, i) => `<div class="qd-ms s${i}" data-id="${esc(id)}" style="left:${SPOT[i] - 220}px;--c:${col(id)}"><b>0</b><small>MS</small><em></em></div>`).join('');
    if (r.how === 'misfire') { const i = sideOf(r.lose); const m = replayEl.querySelector(`.qd-ms.s${i}`); if (m) { m.querySelector('b').textContent = 'TOO'; m.querySelector('small').textContent = 'EARLY'; m.classList.add('bad'); } }
    if (r.how === 'tie') for (const m of replayEl.querySelectorAll('.qd-ms')) { m.querySelector('b').textContent = 'Z'; m.querySelector('small').textContent = 'ZZZ'; m.classList.add('bad'); }
    ctx.sound.play('whoosh');
  }
  function tickReplay() {
    if (!replay || !duel) return;
    const { r } = replay, k = t - replay.t0;
    if (r.how === 'tie') return;
    if (r.how === 'misfire') {
      if (k > 0.9 && !replay.mis) { replay.mis = true; pose(r.lose, 'mis'); ctx.sound.play('boing'); }
      if (k > 1.5 && !replay.win) { replay.win = true; pose(r.win, 'win'); }
      return;
    }
    // virtual milliseconds since DRAW: slow at first, then it catches up so it ends in time
    const vms = Math.max(0, (k - 0.5) * 190);
    for (const id of duel.ids) {
      const ms = r.ms[id], i = sideOf(id);
      const m = replayEl.querySelector(`.qd-ms.s${i}`); if (!m) continue;
      const shown = ms == null ? Math.min(vms, 999) : Math.min(vms, ms);
      m.querySelector('b').textContent = ms == null && vms > 900 ? '—' : Math.round(shown);
      if (ms != null && vms >= ms && !m.classList.contains('done')) {
        m.classList.add('done', id === r.win ? 'win' : 'lose');
        m.querySelector('em').textContent = id === r.win ? 'FASTEST' : r.cold?.[id] ? 'COLD HANDS +150' : 'TOO SLOW';
        if (id === r.win) { pose(id, 'draw'); ctx.sound.play('bang'); const [mx, my] = muzzle(i); ctx.fx.burst(mx, my, { n: 30, colors: ['#FFE600', '#fff'], speed: 600, shape: 'spark' }); }
        else pose(id, 'drawlate');
      }
      if (id === r.lose && !replay.hit && r.ms[r.win] != null && vms >= r.ms[r.win] + 60) { replay.hit = true; pose(id, 'hit'); ctx.sound.play('boing'); }
      if (ms == null && vms > 900 && !m.classList.contains('done')) { m.classList.add('done', 'lose'); m.querySelector('em').textContent = 'NO DRAW'; }
    }
  }

  // ---------------------------------------------------------------- drawing
  function duelist(id, i) {
    const p = P(id); if (!p) return;
    const img = avatarImage(p.avatar, COLORS[p.color % 16]);
    const ps = duel.pose[id] || { p: 'idle', t0: 0 }, k = t - ps.t0;
    const dir = i ? -1 : 1;
    let bx = SPOT[i], by = FY, rot = 0, sx = 1, sy = 1, gunA = Math.PI / 2, gunX = 0.34, gunY = -0.32, flag = 0, flagText = 'BANG!', hatTilt = -0.08, alpha = 1;
    const wt = duel.walk[id];
    if (wt != null) { const w = Math.min(1, (t - wt) / 0.9); bx = lerp(i ? W + 220 : -220, SPOT[i], ease(w)); by -= Math.abs(Math.sin(w * Math.PI * 4)) * 26 * (1 - w); if (w >= 1) delete duel.walk[id]; }
    const bob = Math.sin(t * 2.4 + i * 2) * 5;
    switch (ps.p) {
      case 'walk': case 'idle': by += bob; rot = Math.sin(t * 1.6 + i) * 0.03; break;
      case 'hol': { const tr = (st.sub === 'standoff' ? 1.6 : 0.6); sy = 0.95; sx = 1.04; by += Math.sin(t * 1.2 + i) * 2 + (Math.random() - 0.5) * tr; hatTilt = 0.1; rot = 0.04 * dir; gunA = Math.PI / 2 - 0.15 * dir; break; }
      case 'draw': case 'drawlate': { const e = back(k / 0.22); gunA = lerp(Math.PI / 2, 0, e) - (k < 0.12 ? 0.35 * (1 - k / 0.12) : 0); gunX = lerp(0.34, 0.46, e); gunY = lerp(-0.32, -0.5, e); sy = 1.04; flag = ps.p === 'draw' ? Math.min(1, k / 0.25) : 0; rot = -0.05 * dir; hatTilt = -0.18; break; }
      case 'hit': { const e = ease(k / 0.7); rot = -dir * e * 1.35; bx -= dir * e * 90; by -= Math.sin(Math.min(1, k / 0.7) * Math.PI) * 70; hatTilt = -(0.4 + e); gunA = Math.PI / 2 + e; break; }
      case 'mis': { const up = Math.min(1, k / 0.3); by -= Math.sin(up * Math.PI) * 120; flag = Math.min(1, k / 0.2); flagText = 'OOPS!'; gunA = Math.PI / 2 + 0.2 * dir; if (k > 0.5) { const e = ease((k - 0.5) / 0.6); rot = -dir * e * 1.35; bx -= dir * e * 60; } hatTilt = -(k > 0.3 ? 0.9 : 0.2); break; }
      case 'win': { const hop = Math.abs(Math.sin(k * 5)) * 26 * Math.max(0, 1 - k / 3); by -= hop; hatTilt = -0.3 + Math.sin(k * 6) * 0.15; gunA = -0.9; gunX = 0.4; gunY = -0.55; break; }
      case 'tie': rot = Math.sin(k * 2) * 0.06; by += bob; hatTilt = Math.sin(k * 3) * 0.2; break;
    }
    // shadow
    x.globalAlpha = 0.45; x.fillStyle = '#000'; x.beginPath(); x.ellipse(SPOT[i] + (bx - SPOT[i]) * 0.6, FY + 8, 120, 22, 0, 0, Math.PI * 2); x.fill(); x.globalAlpha = alpha;
    // the holster glow ring on the ground
    if (ps.p === 'hol' && (st.sub === 'bets' || st.sub === 'holster')) { x.strokeStyle = '#B6FF00'; x.lineWidth = 5; x.shadowColor = '#B6FF00'; x.shadowBlur = 20; x.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6); x.beginPath(); x.ellipse(bx, FY + 8, 140, 26, 0, 0, Math.PI * 2); x.stroke(); x.shadowBlur = 0; x.globalAlpha = 1; }
    x.save(); x.translate(bx, by); x.rotate(rot); x.scale(sx * dir, sy);
    // the gun behind/at the hip, then the critter, then the hat
    const gx = SZ * gunX, gy = SZ * gunY;
    const holstered = gunA > 1.2 && ps.p !== 'hit';
    if (holstered) { x.save(); x.translate(gx - 6, gy + 6); x.fillStyle = '#7a3b1e'; x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.roundRect(-30, -8, 56, 92, 14); x.fill(); x.stroke(); x.restore(); }
    if (img.complete && img.naturalWidth) x.drawImage(img, -SZ / 2, -SZ * 0.92, SZ, SZ);
    x.save(); x.translate(gx, gy); x.rotate(gunA); x.scale(0.9, 0.9); drawGun(x, flag, flagText, flagText === 'OOPS!' ? '#FF4D4D' : '#FF2E88'); x.restore();
    // a paw on the grip
    x.save(); x.translate(gx + Math.cos(gunA) * 14 - Math.sin(gunA) * 24, gy + Math.sin(gunA) * 14 + Math.cos(gunA) * 24); x.fillStyle = COLORS[p.color % 16]; x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 20, 0, Math.PI * 2); x.fill(); x.stroke(); x.restore();
    x.save(); x.translate(0, -SZ * 0.74); drawHat(x, SZ * 0.82, COLORS[p.color % 16], hatTilt); x.restore();
    if (st.king === id && ps.p !== 'hit' && ps.p !== 'mis') { x.save(); x.translate(0, -SZ * 1.06); x.rotate(-0.1); x.font = '30px Bungee'; x.textAlign = 'center'; x.fillStyle = '#FFE600'; x.shadowColor = '#FFE600'; x.shadowBlur = 14; { const m = x.getTransform(); if (m.a * m.d - m.b * m.c < 0) x.scale(-1, 1); } x.fillText('KING', 0, 0); x.restore(); } // un-mirror on the right-hand side
    x.restore(); x.globalAlpha = 1;
    // dizzy stars over a fallen duelist
    if (ps.p === 'hit' || (ps.p === 'mis' && k > 0.8)) {
      for (let s = 0; s < 3; s++) { const a = t * 4 + s * 2.1; const ox = bx - dir * 80 + Math.cos(a) * 60, oy = FY - 150 + Math.sin(a) * 16; x.fillStyle = s % 2 ? '#FFE600' : '#fff'; x.save(); x.translate(ox, oy); x.rotate(a); star(x, 14); x.restore(); }
    }
  }
  function star(x, r) { x.beginPath(); for (let j = 0; j < 10; j++) { const a = (j / 10) * Math.PI * 2 - Math.PI / 2, rr = j % 2 ? r * 0.45 : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); }
  function draw(dt) {
    t += dt;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
    x.drawImage(desert, 0, 0);
    // heat haze and drifting dust
    if (Math.random() < 0.3) dust.push({ x: -10, y: HY + Math.random() * 360, v: 60 + Math.random() * 120, s: 1 + Math.random() * 2.5 });
    x.fillStyle = '#ffcf8a';
    for (let i = dust.length - 1; i >= 0; i--) { const d = dust[i]; d.x += d.v * dt; if (d.x > W + 10) { dust.splice(i, 1); continue; } x.globalAlpha = 0.35; x.fillRect(d.x, d.y + Math.sin(t * 2 + i) * 4, d.s, d.s); }
    x.globalAlpha = 1;
    // small ambient tumbleweeds, now and then (never during the standoff: a real tumbleweed there is a fake-out)
    if (st.sub !== 'standoff' && Math.random() < dt / 9 && weeds.length < 2) weeds.push({ x: -60, y: HY + 40 + Math.random() * 40, r: 18 + Math.random() * 14, v: 160 + Math.random() * 120, seed: Math.random() * 9 });
    for (let i = weeds.length - 1; i >= 0; i--) { const w = weeds[i]; w.x += w.v * dt; if (w.x > W + 80) { weeds.splice(i, 1); continue; } x.save(); x.translate(w.x, w.y - Math.abs(Math.sin(w.x / 40)) * 14); drawWeed(x, w.r, w.x / w.r, w.seed); x.restore(); }
    if (duel) {
      const order = duel.ids.map((id, i) => [id, i]);
      for (const [id, i] of order) duelist(id, i);
    }
    // gun smoke
    for (let i = smoke.length - 1; i >= 0; i--) { const s = smoke[i], k = t - s.t0; if (k < 0) continue; if (k > 1.6) { smoke.splice(i, 1); continue; } x.globalAlpha = 0.5 * (1 - k / 1.6); x.fillStyle = '#f4e8ff'; x.beginPath(); x.arc(s.x + s.vx * k, s.y + s.vy * k, s.r * (1 + k), 0, Math.PI * 2); x.fill(); }
    x.globalAlpha = 1;
    // the fake-out tumbleweed: big, loud, right through the middle
    if (bigWeed) { const k = (t - bigWeed.t0) / 2.2; if (k > 1) bigWeed = null; else { const bxw = lerp(-200, W + 200, k); x.save(); x.translate(bxw, FY - 40 - Math.abs(Math.sin(k * Math.PI * 5)) * 90); drawWeed(x, 80, k * 18, bigWeed.seed); x.restore(); } }
    if (crow) { const k = (t - crow.t0) / 2.4; if (k > 1) crow = null; else { x.save(); x.translate(lerp(W + 120, -160, k), 200 + Math.sin(k * 9) * 30); x.scale(1.4, 1.4); drawCrow(x, Math.sin(t * 16) * 0.5 + 0.5); x.restore(); } }
    // standoff heartbeat
    if (st.sub === 'standoff' && heartAt && t >= heartAt) { heartAt = t + 1.05; ctx.sound.play('heart'); }
    tickReplay();
  }

  return {
    enter(root, s) {
      ctx.bg.on = false;
      el = document.createElement('div'); el.className = 'qd';
      el.innerHTML = `<canvas class="qd-cv" width="${W}" height="${H}"></canvas><div class="qd-lb"><i></i><i></i></div><div class="qd-top"></div><div class="qd-plates"></div>
        <div class="qd-replay"></div><div class="qd-rec"><i></i>SLOW-MO REPLAY</div><div class="qd-word"></div><div class="qd-flash"></div>`;
      root.appendChild(el);
      cv = el.querySelector('canvas'); x = cv.getContext('2d');
      wordEl = el.querySelector('.qd-word'); topEl = el.querySelector('.qd-top'); platesEl = el.querySelector('.qd-plates'); replayEl = el.querySelector('.qd-replay');
      lbEl = el.querySelector('.qd-lb'); flashEl = el.querySelector('.qd-flash'); recEl = el.querySelector('.qd-rec');
      desert = paintDesert();
      hud(s);
    },
    update(s) { hud(s); },
    event(m) { if (m.k === 'qd') onQd(m); },
    render(dt) { if (x) draw(dt); },
    exit() { for (const id of timers) clearTimeout(id); timers = []; ctx.bg.on = true; },
  };
}
