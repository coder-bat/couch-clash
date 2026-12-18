// Arcade shell scenes: lobby, game select, intro, results, standings, final.
import { GAMES, ORDER, ICON } from '../common/meta.js';
import { CRITTERS } from '../common/avatars.js';
import { CROWN_SVG } from '../common/crown.js';
import { GAVEL_SVG, BLOCK_SVG, BENCH_SVG, jarSVG, SLIP_SVG } from '../common/court.js';

const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const secsLeft = (ctx, s) => (s.ends ? Math.max(0, Math.ceil((s.ends - ctx.now()) / 1000)) : 0);
const HOSTPILL = '<span class="hostpill">HOST</span>';
const STARS = (n) => (n > 0 ? `<span class="sstars">${'★'.repeat(Math.min(n, 5))}${n > 5 ? '+' + (n - 5) : ''}</span>` : '');
const LEAD = (p) => (p.crown ? `<span class="lead">${CROWN_SVG}</span>` : '');
const nightTag = (s) => (s.night > 1 ? `<div class="nighttag">NIGHT ${s.night}<small>everyone but ${esc((s.players.find((p) => p.id === s.champ) || {}).name || 'last champ')} starts on ${s.headStart}</small></div>` : '');
const DEFAULT_THEME = { top: '#07021a', mid: '#2a0a52', hor: '#ff2e88', grid: '#ff2e88', sun: ['#ffe600', '#ff2e88'], mtn: '#12063a' };
export const THEMES = {
  scribble: { top: '#0b0420', mid: '#3a1060', hor: '#ffe600', grid: '#ffe600', sun: ['#fff59a', '#ff2e88'], mtn: '#1a0838' },
  tug: { top: '#020a1f', mid: '#0a2a5c', hor: '#00e5ff', grid: '#00e5ff', sun: ['#00e5ff', '#ff2e88'], mtn: '#06143a' },
  zoomies: { top: '#041409', mid: '#0f3d22', hor: '#b6ff00', grid: '#b6ff00', sun: ['#fff36b', '#ff8a00'], mtn: '#082414' },
  boom: { top: '#140303', mid: '#4a0b12', hor: '#ff4d4d', grid: '#ff4d4d', sun: ['#ffb000', '#ff2020'], mtn: '#250508' },
  freeze: { top: '#050414', mid: '#1a0b3d', hor: '#7ff3ff', grid: '#7ff3ff', sun: ['#ff66f5', '#7ff3ff'], mtn: '#0c0828' },
};
// Hall of fame bits on a lobby tile: the defending champ's crown and a title for returning names.
const isDefending = (s, p) => !!(s.hall && s.hall.champId && s.hall.champId === p.id);
function hallBits(s, p) {
  const hl = s.hall; if (!hl) return '';
  const champ = isDefending(s, p), t = (hl.titles || {})[p.id];
  return `${champ ? `<span class="defcrown">${CROWN_SVG}</span>` : ''}${champ || t ? `<span class="hallttl${champ ? ' champ' : ''}">${esc(champ ? 'DEFENDING CHAMP' : t)}</span>` : ''}`;
}
const recVal = (r, v) => (r.unit === 's' ? `${v}s` : `${v} ${String(r.unit || '').toUpperCase()}`);
function recordsHTML(recs) {
  if (!recs || !recs.length) return '';
  return `<div class="records"><h3>RECORDS BROKEN TONIGHT</h3>${recs.slice(0, 5).map((r, i) => `<div class="rec" style="animation-delay:${3.2 + i * 0.25}s"><small>${esc(r.label)}</small><b>${esc(r.name)} · <em>${esc(recVal(r, r.value))}</em></b><span>${r.prev != null ? `Old record: ${esc(recVal(r, r.prev))} by ${esc(r.prevName)}` : 'The first one in the hall of fame'}</span></div>`).join('')}</div>`;
}
function tileVars(ctx, p) { const c = ctx.col(p); return `--c:${c};--c2:${c}44;--c3:${c}66`; }

// ---------------------------------------------------------------- LOBBY
export function lobby(ctx) {
  let el, key = '', qrUrl = '', tiles = [], factKey = '';
  const jar = houseJar(ctx);
  const TIPS = [ORDER.length + ' GAMES', 'UP TO 16 PLAYERS', 'NO APP TO INSTALL', 'SCRIBBLE SHOWDOWN', 'TUG WARS', 'ZOOMIES', 'TICK TICK BOOM', 'QUICK DRAW', 'FREEZE!', 'HOT SEAT', 'PHONES AT THE READY', 'TRASH TALK ENCOURAGED', 'WINNER GETS BRAGGING RIGHTS'];
  function drawQR(url) {
    if (url === qrUrl) return; qrUrl = url;
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    const n = qr.getModuleCount(), cv = el.querySelector('.qr canvas'), S = 720, pad = 4, cell = S / (n + pad * 2);
    cv.width = cv.height = S; const x = cv.getContext('2d');
    x.fillStyle = '#f4f0ff'; x.beginPath(); x.roundRect(0, 0, S, S, 36); x.fill();
    x.fillStyle = '#12062e';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) { x.beginPath(); x.roundRect((c + pad) * cell + 0.6, (r + pad) * cell + 0.6, cell - 1.2, cell - 1.2, cell * 0.28); x.fill(); }
  }
  function render(s) {
    const base = ctx.joinBase(); const url = base.replace(/\/$/, '') + '/?c=' + s.code;
    drawQR(url);
    el.querySelector('.url').textContent = base.replace(/^https?:\/\//, '');
    el.querySelector('.letters').innerHTML = [...s.code].map((c, i) => `<span style="animation:popIn .5s ${i * 0.08}s both">${c}</span>`).join('');
    const ps = s.players.filter((p) => p.on);
    el.querySelector('.roster h2 span').textContent = `${ps.length}/16`;
    const k = ps.map((p) => p.id + p.name + p.avatar + p.color + (p.host ? 'h' : '') + (p.crown ? 'c' : '') + p.series).join('|') + s.night + (s.hall ? JSON.stringify([s.hall.champId, s.hall.titles]) : '');
    const facts = (s.hall && s.hall.facts) || [], fk = facts.join('|');
    if (fk !== factKey) { factKey = fk; el.querySelector('.ticker').textContent = ([...facts, ...TIPS].join('  ✦  ') + '  ✦  ').repeat(2); }
    if (k !== key) {
      key = k;
      const grid = el.querySelector('.grid'); grid.innerHTML = '';
      tiles = [];
      for (let i = 0; i < 16; i++) {
        const p = ps[i];
        const t = p ? h(`<div class="tile full${isDefending(s, p) ? ' defending' : ''}${s.hall && (isDefending(s, p) || (s.hall.titles || {})[p.id]) ? ' titled' : ''}" style="${tileVars(ctx, p)};animation-delay:0s"><div class="av" style="animation-delay:${-i * 0.37}s">${ctx.av(p)}</div><div class="nm">${esc(p.name)}</div>${p.host ? HOSTPILL : ''}${isDefending(s, p) ? '' : LEAD(p)}${STARS(p.series)}${hallBits(s, p)}</div>`) : h(`<div class="tile empty"></div>`);
        if (p) t.dataset.id = p.id;
        grid.appendChild(t); tiles.push(t);
      }
      const nt = el.querySelector('.nighttag'); if (nt) nt.remove();
      if (s.night > 1) el.querySelector('.roster').insertAdjacentHTML('beforeend', nightTag(s));
    }
    const hint = el.querySelector('.hosthint');
    const host = ps.find((p) => p.host);
    hint.textContent = ps.length < 2 ? 'WAITING FOR PLAYERS…' : host ? `${host.name}, PRESS START ON YOUR PHONE` : 'PRESS SPACE TO START';
    jar.set(s.house);
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(DEFAULT_THEME);
      el = h(`<div class="lobby">
        <div class="logo logo-font"><span class="l1">COUCH</span><span class="l2">CLASH</span></div>
        <div class="sub">THE PARTY ARCADE · ${ORDER.length} GAMES</div>
        <div class="join panel">
          <div class="qr"><canvas></canvas><div class="scan"></div></div>
          <div class="steps">
            <div class="s"><b>1</b>Join the house Wi-Fi</div>
            <div class="s"><b>2</b>Scan the code with your camera, or open</div>
            <div class="url"></div>
            <div class="code"><small>ROOM CODE</small><div class="letters"></div></div>
          </div>
        </div>
        <div class="roster panel"><h2>PLAYERS <span></span></h2><div class="grid"></div><div class="hosthint" style="bottom:26px"></div></div>
        <div class="foot"><div class="ticker">${(TIPS.join('  ✦  ') + '  ✦  ').repeat(2)}</div></div>
      </div>`);
      jar.mount(el.querySelector('.roster'));
      root.appendChild(el); render(s);
    },
    update(s) { render(s); },
    event(m) { if (m.k === 'house') jar.added(m); },
    joined(p) {
      ctx.sound.play('join');
      requestAnimationFrame(() => {
        const t = el?.querySelector(`.tile[data-id="${CSS.escape(p.id)}"]`); if (!t) return;
        const r = t.getBoundingClientRect(), a = document.querySelector('#app').getBoundingClientRect(), k = 1920 / a.width;
        const x = (r.left + r.width / 2 - a.left) * k, y = (r.top + r.height / 2 - a.top) * k, c = ctx.col(p);
        ctx.fx.burst(x, y, { n: 50, colors: [c, '#fff', c], speed: 600, size: 12 }); ctx.fx.ring(x, y, c, 200, 0.5, 10);
      });
    },
  };
}

// ---------------------------------------------------------------- SELECT (attract-mode cabinets)
export function attract(id, x, t, W, H) {
  x.fillStyle = '#05010f'; x.fillRect(0, 0, W, H);
  const g = GAMES[id];
  if (id === 'scribble') {
    x.fillStyle = '#fbf7ea'; x.fillRect(16, 16, W - 32, H - 52);
    const k = (t * 0.35) % 1.25;
    x.lineCap = 'round'; x.lineJoin = 'round';
    const draw = (pts, c, w, frac) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); const n = Math.floor(pts.length * Math.min(1, frac)); pts.slice(0, Math.max(1, n)).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
    const cat = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; cat.push([W / 2 + Math.cos(a) * 60, 110 + Math.sin(a) * 52]); }
    draw(cat, '#1b1b2e', 6, k * 2);
    draw([[W / 2 - 50, 72], [W / 2 - 40, 30], [W / 2 - 18, 62]], '#1b1b2e', 6, k * 2 - 1);
    draw([[W / 2 + 18, 62], [W / 2 + 40, 30], [W / 2 + 50, 72]], '#1b1b2e', 6, k * 2 - 1.1);
    if (k > 0.75) { x.fillStyle = '#ff2e88'; x.beginPath(); x.arc(W / 2 - 22, 104, 7, 0, 7); x.arc(W / 2 + 22, 104, 7, 0, 7); x.fill(); }
    x.font = '700 15px Rubik'; x.fillStyle = g.c1; x.textAlign = 'center';
    x.fillText(k > 0.9 ? 'CAT! +150' : '_ _ _', W / 2, H - 14);
  } else if (id === 'tug') {
    const p = Math.sin(t * 1.3) * 30 + Math.sin(t * 4.1) * 6;
    x.fillStyle = '#00e5ff22'; x.fillRect(0, 0, W / 2, H); x.fillStyle = '#ff2e8822'; x.fillRect(W / 2, 0, W / 2, H);
    x.strokeStyle = '#fff'; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(W / 2, 20); x.lineTo(W / 2, H - 20); x.stroke(); x.setLineDash([]);
    x.strokeStyle = '#ffe9a8'; x.lineWidth = 7; x.shadowColor = '#ffe600'; x.shadowBlur = 16;
    x.beginPath(); x.moveTo(20, H / 2 + 10); x.quadraticCurveTo(W / 2 + p, H / 2 + 22, W - 20, H / 2 + 10); x.stroke(); x.shadowBlur = 0;
    x.fillStyle = '#ffe600'; x.beginPath(); x.arc(W / 2 + p, H / 2 + 16, 9, 0, 7); x.fill();
    for (let i = 0; i < 3; i++) { const j = Math.sin(t * 12 + i) * 3; x.fillStyle = '#00e5ff'; x.beginPath(); x.arc(40 + i * 26 + p * 0.5, H / 2 + j, 12, 0, 7); x.fill(); x.fillStyle = '#ff2e88'; x.beginPath(); x.arc(W - 40 - i * 26 + p * 0.5, H / 2 - j, 12, 0, 7); x.fill(); }
  } else if (id === 'zoomies') {
    for (let l = 0; l < 5; l++) { x.fillStyle = l % 2 ? '#0c2b16' : '#0f3a1d'; x.fillRect(0, 20 + l * 40, W, 40); }
    for (let l = 0; l < 5; l++) {
      const off = ((t * (60 + l * 13) + l * 50) % (W + 60)) - 30, y = 40 + l * 40, b = Math.abs(Math.sin(t * 14 + l)) * 6;
      x.fillStyle = ['#ff8a00', '#b6ff00', '#ff2e88', '#00e5ff', '#ffe600'][l];
      x.beginPath(); x.ellipse(off, y - b, 16, 9, 0, 0, 7); x.fill(); x.beginPath(); x.arc(off + 15, y - 6 - b, 7, 0, 7); x.fill();
    }
    x.fillStyle = '#fff'; for (let i = 0; i < 10; i++) x.fillRect(W - 30, 20 + i * 20, 10, 10), x.fillRect(W - 20, 30 + i * 20, 10, 10);
  } else if (id === 'quickdraw') {
    // two little critters at sunset; every few seconds DRAW! flashes and one of them flops over
    const sky = x.createLinearGradient(0, 0, 0, H * 0.7); sky.addColorStop(0, '#2a0844'); sky.addColorStop(1, '#ff6a3c');
    x.fillStyle = sky; x.fillRect(0, 0, W, H * 0.7); x.fillStyle = '#ffb000'; x.beginPath(); x.arc(W / 2, H * 0.7, 54, Math.PI, 0); x.fill();
    x.fillStyle = '#2a0a36'; x.fillRect(0, H * 0.7, W, H * 0.3);
    const k = (t * 0.45) % 1, drawn = k > 0.55, fall = Math.max(0, Math.min(1, (k - 0.62) * 6));
    for (const [i, cx, c] of [[0, 80, '#00E5FF'], [1, W - 80, '#FF2E88']]) {
      x.save(); x.translate(cx, H * 0.72); if (i === 1) x.rotate(fall * 1.3);
      x.fillStyle = c; x.beginPath(); x.arc(0, -28, 26, 0, 7); x.fill();
      x.fillStyle = '#b5673a'; x.fillRect(-26, -58, 52, 7); x.fillRect(-14, -76, 28, 20);
      x.fillStyle = '#FFE600'; if (drawn && i === 0) x.fillRect(22, -34, 30, 10); else x.fillRect(i ? -30 : 22, -10, 10, 22);
      x.restore();
    }
    if (drawn && k < 0.8) { x.font = '44px Bungee'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.shadowColor = '#FFE600'; x.shadowBlur = 20; x.fillText('DRAW!', W / 2, 70); x.shadowBlur = 0; }
    else if (k > 0.25 && k < 0.4) { x.font = '34px Bungee'; x.textAlign = 'center'; x.fillStyle = '#FFE600'; x.fillText('DRAMA', W / 2, 66); }
  } else if (id === 'freeze') {
    // FREEZE! attract: critters bop on a disco floor, then the lights cut and everyone turns to ice
    const cyc = t % 4, cold = cyc > 2.6, b = t * 2;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { x.fillStyle = cold ? '#0a1a3a' : ['#FF2E88', '#00E5FF', '#FFE600', '#A259FF'][(r + c + Math.floor(b)) % 4]; x.globalAlpha = cold ? 1 : ((r + c + Math.floor(b)) % 2 ? 0.55 : 0.18); x.fillRect(c * (W / 8) + 2, H * 0.5 + r * (H * 0.125) + 2, W / 8 - 4, H * 0.125 - 4); }
    x.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      const px = 40 + i * (W - 80) / 4, hop = cold ? 0 : Math.abs(Math.sin(Math.PI * (b + i * 0.25))) * 18, py = H * 0.62 - hop;
      x.fillStyle = cold ? '#bff4ff' : ['#FF2E88', '#00E5FF', '#B6FF00', '#FF8A00', '#FF66F5'][i]; x.beginPath(); x.ellipse(px, py, 22, 24, cold ? 0 : Math.sin(b * 3 + i) * 0.3, 0, 7); x.fill();
      x.fillStyle = '#140a2e'; x.beginPath(); x.arc(px - 7, py - 4, 3.5, 0, 7); x.arc(px + 7, py - 4, 3.5, 0, 7); x.fill();
      if (cold) { x.strokeStyle = '#e8fbff'; x.lineWidth = 3; x.strokeRect(px - 30, py - 32, 60, 62); }
    }
    x.font = '34px Bungee'; x.textAlign = 'center'; x.fillStyle = cold ? '#7ff3ff' : '#ff66f5'; x.fillText(cold ? 'FREEZE!' : 'DANCE!', W / 2, 50);
  } else {
    const n = 7, cx = W / 2, cy = H / 2, R = 82, hold = Math.floor(t * 1.6) % n, f = (t * 1.6) % 1;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 - Math.PI / 2; x.fillStyle = i === hold ? '#ffb000' : '#ffffff55'; x.beginPath(); x.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.75, 12, 0, 7); x.fill(); }
    const a0 = (hold / n) * Math.PI * 2 - Math.PI / 2, a1 = ((hold + 1) / n) * Math.PI * 2 - Math.PI / 2, e = f < 0.6 ? 0 : (f - 0.6) / 0.4;
    const a = a0 + (a1 - a0) * e, bx = cx + Math.cos(a) * R * 0.55, by = cy + Math.sin(a) * R * 0.42 - Math.sin(e * Math.PI) * 30;
    x.fillStyle = '#111'; x.strokeStyle = '#ff4d4d'; x.lineWidth = 3; x.beginPath(); x.arc(bx, by, 20, 0, 7); x.fill(); x.stroke();
    x.fillStyle = Math.random() > 0.5 ? '#ffe600' : '#ff8a00'; x.beginPath(); x.arc(bx + 14, by - 22, 4 + Math.random() * 4, 0, 7); x.fill();
  }
  // scanlines
  x.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1);
}
export function select(ctx) {
  let el, cvs = [];
  return {
    enter(root, s) {
      ctx.bg.setTheme(DEFAULT_THEME);
      const host = s.players.find((p) => p.host && p.on);
      el = h(`<div class="select"><h1>CHOOSE YOUR GAME</h1><div class="cabs">${ORDER.map((id, i) => {
        const g = GAMES[id], done = s.played.includes(id);
        return `<div class="cab${done ? ' cleared' : ''}" data-g="${id}" style="--c1:${g.c1};--c2:${g.c2};animation-delay:${i * 0.09}s"><div class="body"></div><div class="rim"></div><div class="marquee">${g.lines.join('<br>')}</div><div class="scr"><canvas width="306" height="226"></canvas></div><div class="deck"><div class="stick"></div><div class="btns"><i></i><i></i></div></div><div class="tagline">${esc(g.tag)}</div><div class="num">${done ? 'PLAYED' : 'PRESS ' + (i + 1)}</div></div>`;
      }).join('')}</div><div class="foot-hint">${host ? esc(host.name) + ' picks on their phone' : `Press 1–${Math.min(9, ORDER.length)} to pick`} · ${s.played.length}/${ORDER.length} played${s.night > 1 ? ' · NIGHT ' + s.night : ''}</div>${(() => { const c = s.players.find((p) => p.crown); return c ? `<div class="crowntag" style="--c:${ctx.col(c)}"><span class="lead">${CROWN_SVG}</span><div><b>${esc(c.name)}</b> wears the crown<small>Beat them in the next game to steal ${Math.min(s.bounty, c.score)}</small></div></div>` : ''; })()}</div>`);
      root.appendChild(el);
      // more cabinets than fit across the TV: shrink the row to fit
      if (ORDER.length > 4) { const k = Math.min(1, 1860 / (ORDER.length * 436 - 46)); const row = el.querySelector('.cabs'); row.style.transform = `scale(${k})`; row.style.transformOrigin = '50% 0'; }
      cvs = [...el.querySelectorAll('.cab')].map((c) => ({ id: c.dataset.g, x: c.querySelector('canvas').getContext('2d') }));
      ctx.sound.play('chat');
    },
    event(m) { if (m.k === 'house') { ctx.toast(`A NEW HOUSE WORD IN THE JAR · ${m.n}`, 1800); ctx.sound.play('coin'); } },
    render(dt, t) { for (const c of cvs) attract(c.id, c.x, t, 306, 226); },
    async leave(s) {
      if (s.phase !== 'intro') return;
      const id = s.data.game;
      el.querySelectorAll('.cab').forEach((c) => c.classList.add(c.dataset.g === id ? 'picked' : 'dim'));
      ctx.sound.play('select'); ctx.sound.play('coin');
      const c = el.querySelector(`.cab[data-g="${id}"]`);
      if (c) { const a = document.querySelector('#app').getBoundingClientRect(), r = c.getBoundingClientRect(), x = (r.left + r.width / 2 - a.left) * (1920 / a.width); ctx.fx.burst(x, 520, { n: 120, colors: [GAMES[id].c1, GAMES[id].c2, '#fff'], speed: 900 }); ctx.fx.ring(x, 520, GAMES[id].c1, 500, 0.7, 16); }
      await new Promise((r) => setTimeout(r, 1000));
    },
  };
}

// ---------------------------------------------------------------- INTRO
export function intro(ctx) {
  let el, last = -1, g, total = 10;
  return {
    enter(root, s) {
      const id = s.data.game; g = GAMES[id];
      ctx.bg.setTheme(THEMES[id] || DEFAULT_THEME); ctx.bg.speed = 2.2;
      total = Math.max(1, (s.ends - ctx.now()) / 1000);
      let n = 0;
      const big = g.lines.map((line) => [...line].map((ch) => `<span style="animation-delay:${0.05 * n++}s;color:${n % 2 ? g.c1 : '#fff'};text-shadow:0 0 12px ${g.c1},0 0 40px ${g.c2}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')).join('<br>');
      el = h(`<div class="intro"><div class="big" style="${g.lines.length > 1 ? 'font-size:132px' : 'font-size:190px;top:170px'}">${big}</div><div class="tagl" style="${g.lines.length > 1 ? '' : 'top:400px'}">${esc(g.tag)}</div>
        <div class="how">${g.how.map(([ico, txt], i) => `<div class="card panel" style="animation-delay:${1 + i * 0.25}s;border-color:${i % 2 ? g.c2 : g.c1}66"><div class="ico">${ICON[ico](i % 2 ? g.c2 : g.c1)}</div><p>${esc(txt)}</p></div>`).join('')}</div>
        <div class="cd"></div><div class="bar"><i style="background:linear-gradient(90deg,${g.c1},${g.c2});box-shadow:0 0 14px ${g.c1}"></i></div></div>`);
      root.appendChild(el);
      ctx.sound.play('logo'); setTimeout(() => ctx.sound.play('drumroll'), 400);
      ctx.fx.burst(960, 260, { n: 80, colors: [g.c1, g.c2, '#fff'], speed: 800, shape: 'spark' });
    },
    render() {
      if (!el) return; const s = ctx.S; if (!s || s.phase !== 'intro') return;
      const left = Math.max(0, (s.ends - ctx.now()) / 1000);
      el.querySelector('.bar i').style.transform = `scaleX(${Math.min(1, left / total)})`;
      const sec = Math.ceil(left);
      if (sec !== last) { last = sec; el.querySelector('.cd').textContent = sec > 0 ? `GET YOUR PHONES READY · ${sec}` : 'GO!'; if (sec <= 3 && sec > 0) ctx.sound.play('beep'); }
    },
    exit() { ctx.bg.speed = 1; },
  };
}

// ---------------------------------------------------------------- RESULTS
function podiumHTML(ctx, top) {
  const slots = [{ r: 1, x: 0, hgt: 230 }, { r: 0, x: 285, hgt: 330 }, { r: 2, x: 570, hgt: 160 }];
  return slots.map(({ r, x, hgt }) => {
    const row = top[r]; if (!row) return '';
    const p = ctx.P(row.id), c = ctx.col(p), d = 0.4 + (2 - r) * 0.5;
    return `<div class="pod" style="left:${x}px;--c:${c}"><div class="av" style="animation-delay:${d + 0.5}s;${r === 0 ? 'width:220px;height:220px' : ''}">${ctx.av(p)}</div><div class="nm" style="color:${c};text-shadow:0 0 14px ${c}">${esc(p?.name)}</div><div class="pts">${row.pts ?? row.score}</div><div class="block" style="height:${hgt}px;animation-delay:${d}s">${r + 1}</div></div>`;
  }).join('');
}
export function results(ctx) {
  let el;
  return {
    enter(root, s) {
      const id = s.data.game, g = GAMES[id], rows = s.data.rows || [];
      ctx.bg.setTheme(THEMES[id] || DEFAULT_THEME);
      el = h(`<div class="res"><h1 style="color:#fff;text-shadow:0 0 14px ${g.c1},0 0 40px ${g.c2}">${g.name}</h1><div class="headline">${esc(s.data.headline || '')}</div>
        <div class="podium">${podiumHTML(ctx, rows)}</div>
        <div class="restlist">${rows.slice(3, 14).map((r, i) => { const p = ctx.P(r.id); return `<div class="rrow" style="--c:${ctx.col(p)};animation-delay:${1.6 + i * 0.07}s"><div class="rk">${i + 4}</div><div class="av">${ctx.av(p)}</div><div><div class="nm" style="color:${ctx.col(p)}">${esc(p?.name)}</div><div class="nt">${esc(r.note || '')}</div></div><div class="pt">+${r.pts}</div></div>`; }).join('')}</div>
        <div class="foot-hint" style="left:auto;right:40px;width:auto">${s.data.court ? 'Room court next' : 'Standings next'}</div></div>`);
      if (rows.length <= 3) el.querySelector('.podium').style.left = '550px';
      const bt = s.data.bounty;
      if (bt) {
        const a = ctx.P(bt.from), b = ctx.P(bt.to);
        el.insertAdjacentHTML('beforeend', `<div class="bountybar"><div class="who" style="--c:${ctx.col(b)}"><div class="av">${ctx.av(b)}</div><b>${esc(b?.name)}</b></div><div class="mid"><span class="lead">${CROWN_SVG}</span><h3>BOUNTY CLAIMED</h3><p>+${bt.pts} stolen</p><div class="coins">${'<i></i>'.repeat(6)}</div></div><div class="who loser" style="--c:${ctx.col(a)}"><div class="av">${ctx.av(a)}</div><b>${esc(a?.name)}</b></div></div>`);
        setTimeout(() => { ctx.sound.play('coin'); setTimeout(() => ctx.sound.play('coin'), 140); setTimeout(() => ctx.sound.play('crowd'), 300); }, 2600);
      }
      root.appendChild(el);
      ctx.sound.play('drumroll');
      setTimeout(() => { ctx.sound.play('fanfare'); ctx.fx.cannon(80, 1080, -Math.PI / 3); ctx.fx.cannon(1840, 1080, -Math.PI * 2 / 3); }, 1500);
      setTimeout(() => ctx.sound.play('cheer'), 1700);
    },
  };
}

// ---------------------------------------------------------------- STANDINGS
export function scoreboard(ctx) {
  let el, rows = [], t0 = 0, phase = 0, last = -1;
  return {
    enter(root, s) {
      ctx.bg.setTheme(DEFAULT_THEME);
      const board = s.data.board || []; const prev = s.data.prev || {};
      const before = [...board].sort((a, b) => (prev[b.id] ?? 0) - (prev[a.id] ?? 0));
      const max = Math.max(1, ...board.map((b) => b.score));
      const n = board.length, step = Math.min(64, 860 / Math.max(1, n));
      el = h(`<div class="board"><h1 style="color:#fff;text-shadow:var(--glow-cyan)">STANDINGS</h1><div class="rows"></div><div class="foot-hint"></div></div>`);
      const box = el.querySelector('.rows');
      rows = board.map((b) => {
        const p = ctx.P(b.id), c = ctx.col(p), from = prev[b.id] ?? 0;
        const r = h(`<div class="brow" style="--c:${c};--c2:${c}55"><div class="rk"></div><div class="av">${ctx.av(p)}${b.id === s.data.crown ? `<span class="lead">${CROWN_SVG}</span>` : ''}</div><div class="nm">${esc(p?.name)}${(p?.series || 0) ? STARS(p.series) : ''}${s.data.court && s.data.court.ids.includes(b.id) ? `<span class="cgav" title="court">${GAVEL_SVG}</span>` : ''}</div><div class="trk"><div class="fill"></div></div><div class="sc">${from}</div><div class="gain">${b.score - from < 0 ? '−' + (from - b.score) : '+' + (b.score - from)}</div></div>`);
        box.appendChild(r);
        return { el: r, from, to: b.score, max, oldRank: before.findIndex((x) => x.id === b.id), newRank: board.indexOf(b), step };
      });
      for (const r of rows) { r.el.style.transform = `translateY(${r.oldRank * step}px)`; r.el.querySelector('.rk').textContent = r.oldRank + 1; r.el.querySelector('.fill').style.width = (r.from / max) * 100 + '%'; r.el.style.animation = `browIn .5s ${r.oldRank * 0.04}s both`; }
      const gr = s.data.grudge;
      if (gr && gr.length === 2) {
        const [a, b] = gr.map((id) => ctx.P(id));
        el.classList.add('hasgrudge'); // rows slide left so the card never covers the scores
        el.insertAdjacentHTML('beforeend', `<div class="grudge"><h3>GRUDGE MATCH</h3><div class="vs"><span style="--c:${ctx.col(a)}"><i>${ctx.av(a)}</i>${esc(a?.name)}</span><b>VS</b><span style="--c:${ctx.col(b)}"><i>${ctx.av(b)}</i>${esc(b?.name)}</span></div><p>Only ${Math.abs((a?.score || 0) - (b?.score || 0))} points apart</p></div>`);
        setTimeout(() => ctx.sound.play('stamp'), 4200);
      }
      root.appendChild(el); t0 = performance.now(); phase = 0;
    },
    render() {
      if (!el) return;
      const e = (performance.now() - t0) / 1000;
      if (phase === 0 && e > 1.1) {
        phase = 1; ctx.sound.play('scorebar');
        for (const r of rows) { r.el.querySelector('.fill').style.width = (r.to / r.max) * 100 + '%'; if (r.to > r.from) r.el.querySelector('.gain').style.opacity = 1; }
      }
      if (phase >= 1 && phase < 3) {
        const k = Math.min(1, (e - 1.1) / 1.4), ease = 1 - Math.pow(1 - k, 3);
        for (const r of rows) r.el.querySelector('.sc').textContent = Math.round(r.from + (r.to - r.from) * ease);
        if (k >= 1 && phase === 1) phase = 2;
      }
      if (phase === 2 && e > 3) {
        phase = 3; ctx.sound.play('whoosh');
        for (const r of rows) { r.el.style.transform = `translateY(${r.newRank * r.step}px)`; r.el.querySelector('.rk').textContent = r.newRank + 1; r.el.classList.toggle('r1', r.newRank === 0); }
        setTimeout(() => { ctx.sound.play('stamp'); const top = rows.find((r) => r.newRank === 0); if (top) ctx.fx.burst(560, 170 + 27, { n: 60, colors: ['#FFE600', '#fff'], speed: 500 }); }, 900);
      }
      const s = ctx.S; if (s && s.phase === 'scoreboard') {
        const sec = secsLeft(ctx, s);
        if (sec !== last) { last = sec; const host = s.players.find((p) => p.host && p.on); const more = s.arc && s.arc.len ? s.arc.log.length < s.arc.len : (s.played || []).length < ORDER.length; el.querySelector('.foot-hint').textContent = sec ? `${more ? (s.arc && s.arc.len ? 'Next vote' : 'Next pick') : 'The final'} in ${sec}` : `Waiting for ${host ? host.name : 'the host'} to tap NEXT`; }
      }
    },
  };
}

// ---------------------------------------------------------------- FINAL
export function final(ctx) {
  let el, nextFw = 0, t = 0;
  return {
    enter(root, s) {
      ctx.bg.setTheme({ ...DEFAULT_THEME, hor: '#ffe600', grid: '#ffe600' });
      const board = (s.data.board || []).map((b) => ({ ...b, pts: b.score }));
      const champ = ctx.P(board[0]?.id);
      el = h(`<div class="final"><h1 style="color:#fff;text-shadow:0 0 14px #ffe600,0 0 50px #ff2e88">CHAMPION OF THE COUCH</h1>
        <div class="champ">${esc(champ?.name || '')}${champ && champ.series > 1 ? `<small>${champ.series} NIGHTS WON ${STARS(champ.series)}</small>` : ''}</div>
        <div class="podium" style="left:550px;top:230px;height:640px">${podiumHTML(ctx, board)}</div>
        <div class="others">${board.slice(3).map((b, i) => { const p = ctx.P(b.id); return `<div style="animation:slideUp .5s ${2.4 + i * 0.06}s both"><span style="color:#8f7fd0">${i + 4}</span><span class="av">${ctx.av(p)}</span>${esc(p?.name)} <span style="color:var(--yellow)">${b.score}</span></div>`; }).join('')}</div>
        ${recordsHTML(s.data.records)}
        <div class="foot-hint" style="bottom:112px;font-size:22px;opacity:.85">Host can tap RUN IT BACK · night ${(s.night || 1) + 1} gives everyone else a ${s.headStart || 100} point head start</div></div>`);
      root.appendChild(el);
      ctx.sound.play('drumroll');
      setTimeout(() => { ctx.sound.play('fanfare'); ctx.sound.play('cheer'); ctx.fx.confetti(240); ctx.fx.shake(14, 0.5); }, 1800);
      if ((s.data.records || []).length) setTimeout(() => { ctx.sound.play('stamp'); ctx.sound.play('coin'); ctx.fx.burst(1660, 300, { n: 60, colors: ['#FFE600', '#FF2E88', '#fff'], speed: 700, shape: 'spark' }); }, 3300);
      t = 0; nextFw = 2.4;
    },
    render(dt) {
      t += dt;
      if (t > nextFw) {
        nextFw = t + 0.7 + Math.random() * 0.9;
        const x = 200 + Math.random() * 1520, y = 120 + Math.random() * 360, c = ['#FF2E88', '#00E5FF', '#FFE600', '#B6FF00', '#A259FF'][(Math.random() * 5) | 0];
        ctx.fx.burst(x, y, { n: 70, colors: [c, '#fff'], speed: 520, gravity: 220, shape: 'spark', size: 12, life: 1.6 });
        ctx.fx.ring(x, y, c, 160, 0.5, 6);
        if (Math.random() < 0.5) ctx.sound.play('pop');
      }
    },
  };
}

// ---------------------------------------------------------------- ROOM COURT (drop 2, part D)
// After a game with 3+ players, the TV asks the room one funny question and everyone votes on their phone.
// The TV shows who has voted (never who for), then a drumroll, a gavel bang and the verdict.
const COURT_THEME = { top: '#0a0318', mid: '#3b0f3f', hor: '#ffb000', grid: '#ffb000', sun: ['#ffe600', '#ff8a00'], mtn: '#1a0828' };
export function court(ctx) {
  let el, revealed = false, lastSec = -1, timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const facePx = (n) => (n <= 4 ? 210 : n <= 6 ? 170 : n <= 8 ? 150 : n <= 10 ? 124 : n <= 12 ? 104 : 86);
  function center(node) {
    const r = node.getBoundingClientRect(), a = document.querySelector('#app').getBoundingClientRect(), k = 1920 / a.width;
    return [(r.left + r.width / 2 - a.left) * k, (r.top + r.height / 2 - a.top) * k];
  }
  function markVoted(id, juice) {
    const j = el?.querySelector(`.juror[data-id="${CSS.escape(id)}"]`); if (!j || j.classList.contains('in')) return;
    j.classList.add('in');
    if (!juice) return;
    const p = ctx.P(id), c = ctx.col(p), [x, y] = center(j);
    ctx.fx.burst(x, y, { n: 26, colors: [c, '#fff', '#ffd400'], speed: 420, size: 9 }); ctx.fx.ring(x, y, c, 90, 0.45, 8);
    ctx.sound.play('pop', { pitch: 4 + ((Math.random() * 5) | 0) });
    el.querySelector('.gav')?.animate([{ transform: 'rotate(-10deg)' }, { transform: 'rotate(-48deg)' }, { transform: 'rotate(-10deg)' }], { duration: 260, easing: 'ease-in-out' });
  }
  function counter(s) {
    const d = s.data, of = el.querySelectorAll('.juror').length, n = (d.voted || []).filter((id) => el.querySelector(`.juror[data-id="${CSS.escape(id)}"]`)).length;
    el.querySelector('.jcount').textContent = `${n}/${of} VOTED`;
  }
  function reveal(s, quick) {
    if (revealed) return; revealed = true;
    const v = s.data.verdict || { ids: [], votes: {}, pts: 0, hung: true, none: true };
    el.classList.add('deliberate');
    el.querySelector('.ring')?.remove();
    el.querySelector('.qlabel').textContent = 'THE COURT HAS REACHED A VERDICT';
    const wait = quick ? 300 : 2500;
    if (!quick) { ctx.sound.play('drumroll'); setTimeout(() => ctx.sound.play('drumroll'), 900); }
    later(() => {
      // the gavel comes down
      el.classList.add('bang');
      ctx.sound.play('stamp'); ctx.sound.play('boom'); ctx.fx.shake(22, 0.45);
      const g = el.querySelector('.gavelwrap'); if (g) { const [x, y] = center(g.querySelector('.blk')); ctx.fx.ring(x, y, '#ffd400', 320, 0.5, 16); ctx.fx.burst(x, y, { n: 50, colors: ['#ffd400', '#fff', '#ff8a00'], speed: 700, shape: 'spark' }); }
      for (const d of el.querySelectorAll('.dock')) d.classList.toggle('win', v.ids.includes(d.dataset.id));
      // the tally: how many votes each got (counts only, never who voted for whom)
      const tally = Object.entries(v.votes || {}).filter(([id, n]) => n > 0 && ctx.P(id)).sort((a, b) => b[1] - a[1]).slice(0, 7);
      const tallyHTML = tally.length ? `<div class="tally">${tally.map(([id, n]) => { const p = ctx.P(id); return `<span style="--c:${ctx.col(p)}"><i>${ctx.av(p)}</i>${n}</span>`; }).join('')}</div>` : '';
      const box = el.querySelector('.verdict');
      if (!v.ids.length) {
        box.innerHTML = `<div class="vcard"><div class="hung"><b>HUNG JURY</b><small>Nobody voted. No points for anyone.</small></div></div>`;
        ctx.sound.play('nope');
      } else {
        const big = v.ids.length === 1 ? 250 : v.ids.length <= 3 ? 190 : v.ids.length <= 6 ? 130 : 96;
        box.innerHTML = `<div class="vcard"><div class="vlabel">THE COURT FINDS</div><div class="vwho">${v.ids.map((id, i) => { const p = ctx.P(id); return `<div class="vp" style="--c:${ctx.col(p)};--d:${i * 0.12}s"><div class="av" style="width:${big}px;height:${big}px">${ctx.av(p)}</div><b>${esc(p?.name)}</b><em>+${v.pts}</em></div>`; }).join('')}</div>
          <div class="vtitle">${esc(s.data.title || '')}</div>${v.hung ? '<div class="hungtag">HUNG JURY · EVERYONE TIED GETS IT</div>' : ''}${tallyHTML}</div>`;
        later(() => {
          ctx.sound.play('fanfare'); ctx.sound.play('cheer');
          ctx.fx.cannon(80, 1080, -Math.PI / 3); ctx.fx.cannon(1840, 1080, -Math.PI * 2 / 3);
          for (const vp of box.querySelectorAll('.vp')) { const [x, y] = center(vp.querySelector('.av')); ctx.fx.text(`+${v.pts}`, x, y - 40, { color: '#b6ff00', size: 84 }); ctx.fx.burst(x, y, { n: 70, colors: [vp.style.getPropertyValue('--c'), '#fff', '#ffe600'], speed: 800 }); }
        }, 260);
        later(() => ctx.sound.play('coin'), 700);
      }
      box.classList.add('on');
    }, wait);
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(COURT_THEME);
      const d = s.data, g = GAMES[d.game] || { c1: '#ffe600', c2: '#ff2e88', name: '' };
      const cands = (d.cands || []).map((id) => ctx.P(id)).filter(Boolean);
      const jurors = s.players.filter((p) => p.on && (d.cands || []).some((id) => id !== p.id));
      const fp = facePx(cands.length);
      el = h(`<div class="court" style="--g1:${g.c1};--g2:${g.c2}">
        <div class="ctop"><span class="seal"></span>ROOM COURT<small>${esc(g.name || '')} · IN SESSION</small><i class="rec"></i></div>
        <div class="qlabel">THE COURT ASKS</div>
        <div class="q">${esc(d.q || '')}</div>
        <div class="docks" style="--fp:${fp}px">${cands.map((p, i) => `<div class="dock" data-id="${esc(p.id)}" style="--c:${ctx.col(p)};animation-delay:${0.25 + i * 0.06}s"><div class="av" style="animation-delay:${-i * 0.31}s">${ctx.av(p)}</div><b>${esc(p.name)}</b></div>`).join('')}</div>
        <div class="jury"><div class="jlabel">THE JURY <span class="jcount"></span></div><div class="jurors">${jurors.map((p) => `<div class="juror" data-id="${esc(p.id)}" style="--c:${ctx.col(p)}"><div class="av">${ctx.av(p)}</div><i class="tick"></i></div>`).join('')}</div></div>
        <div class="bench">${BENCH_SVG}</div>
        <div class="gavelwrap"><div class="blk">${BLOCK_SVG}</div><div class="gav">${GAVEL_SVG}</div></div>
        <div class="ctimer">${ctx.ringHTML()}</div>
        <div class="verdict"></div>
        <div class="foot-hint">Vote on your phone · it’s secret · +${d.bonus || 50} to the verdict</div>
      </div>`);
      root.appendChild(el);
      for (const id of d.voted || []) markVoted(id, false);
      counter(s);
      revealed = false; lastSec = -1;
      ctx.sound.play('stamp'); setTimeout(() => ctx.sound.play('chat'), 250);
      el.querySelector('.q').animate([{ transform: 'scale(2.2) rotate(-4deg)', opacity: 0, filter: 'blur(10px)' }, { transform: 'scale(.95) rotate(-1deg)', opacity: 1, filter: 'blur(0)', offset: 0.7 }, { transform: 'none' }], { duration: 650, delay: 150, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' });
      if (d.step === 'reveal') reveal(s, true);
    },
    update(s) {
      if (!el || s.phase !== 'court') return;
      for (const id of s.data.voted || []) markVoted(id, true);
      counter(s);
      if (s.data.step === 'reveal') reveal(s, false);
    },
    event(m) { if (m.k === 'voted' && el && !revealed) { markVoted(m.id, true); } },
    render() {
      const s = ctx.S; if (!el || !s || s.phase !== 'court' || revealed) return;
      ctx.setRing(el.querySelector('.ring'), s.ends, s.data.total || 20);
      const sec = secsLeft(ctx, s);
      if (sec !== lastSec) { lastSec = sec; if (sec > 0 && sec <= 5) ctx.sound.play('tick'); }
    },
    exit() { for (const t of timers) clearTimeout(t); timers = []; el = null; },
  };
}

// ---------------------------------------------------------------- HOUSE WORDS JAR (lobby sticker)
// Shows how many secret house words are in the jar (never the words: they're for Scribble and Boom).
export function houseJar(ctx) {
  let node, last = -1;
  return {
    mount(parent) {
      node = h(`<div class="housejar"><div class="jar"></div><div class="jcap"><b></b><small></small></div></div>`);
      parent.appendChild(node);
    },
    set(house) {
      if (!node) return;
      const w = house?.words || 0, c = house?.cats || 0, n = w + c;
      if (n === last) return; last = n;
      node.querySelector('.jar').innerHTML = jarSVG(n);
      node.querySelector('.jcap b').textContent = n ? `HOUSE WORDS: ${n}` : 'HOUSE WORDS';
      node.querySelector('.jcap small').textContent = n ? `${w} to draw · ${c} bomb · all secret` : 'Add yours on your phone';
      node.classList.toggle('empty', !n);
    },
    added(m) {
      if (!node) return;
      const col = ['#FF2E88', '#00E5FF', '#FFE600', '#B6FF00', '#A259FF', '#FF8A00'][(m.n || 0) % 6];
      const slip = h(`<div class="flyslip">${SLIP_SVG(col)}</div>`);
      node.appendChild(slip);
      slip.animate([{ transform: 'translate(-160px,-260px) rotate(-200deg) scale(1.3)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'translate(0,-40px) rotate(20deg) scale(1)', offset: 0.75 }, { transform: 'translate(0,30px) rotate(0) scale(.6)', opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.4,0,.6,1)' }).onfinish = () => slip.remove();
      setTimeout(() => {
        node.querySelector('.jar').animate([{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(1.25,.85) rotate(-8deg)' }, { transform: 'scale(.92,1.1) rotate(6deg)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,1.6,.4,1)' });
        node.querySelector('.jcap b').animate([{ transform: 'scale(1.5)', color: '#b6ff00' }, { transform: 'none' }], { duration: 500, easing: 'ease-out' });
        ctx.sound.play('coin');
        const r = node.querySelector('.jar').getBoundingClientRect(), a = document.querySelector('#app').getBoundingClientRect(), k = 1920 / a.width;
        const x = (r.left + r.width / 2 - a.left) * k, y = (r.top + r.height * 0.3 - a.top) * k;
        ctx.fx.burst(x, y, { n: 30, colors: [col, '#fff', '#ffe600'], speed: 420, size: 9 });
      }, 560);
    },
  };
}
