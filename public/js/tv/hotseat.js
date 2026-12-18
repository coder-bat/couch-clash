// Hot Seat on the TV: a spotlight roulette picks who sits in the glowing armchair, the room grills
// them while their reaction buttons pop as speech bubbles, then every critter slides onto a giant
// gauge and the needle hunts around before the real answer slams in.
import { THEMES } from './shell.js';
import { HS_REACTS, HS_HECKLES, chairBack, chairFront, PADLOCK, hsStyles } from '../common/hotseat.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
THEMES.hotseat = { top: '#12021a', mid: '#3d0a34', hor: '#ff5fa8', grid: '#ff5fa8', sun: ['#ffd36b', '#ff2e88'], mtn: '#22061f' };

const W = 1920, H = 1080;
const GX = 960, GY = 990, GR = 440; // the reveal gauge: centre and radius
const CHAIR = { x: 960, y: 548 }; // where the critter sits (centre of the avatar)
const CORNER = { dx: -640, dy: -205, s: 0.5 }; // the chair's spot during the reveal
const ROW_Y = 952;
const lerp = (a, b, k) => a + (b - a) * k;
const VERDICT = { bullseye: ['BULLSEYE!', '#FFE600'], known: ['THE ROOM KNOWS YOU', '#B6FF00'], mystery: ['NOBODY SAW THAT COMING', '#FF66F5'], mixed: ['SO CLOSE…', '#00E5FF'], nobody: ['NOBODY GUESSED', '#9d8fd6'] };

export default function hotseat(ctx) {
  hsStyles();
  let el, cv, x, st = null, t = 0, turnKey = '', lastSub = '', timers = [];
  let tokens = new Map(), sitter = null, q = null, motes = [];
  const beam = { x: CHAIR.x, y: CHAIR.y + 190, w: 300, tx: CHAIR.x, ty: CHAIR.y + 190, tw: 300, on: 1 };
  const needle = { a: 270, v: 0, target: 270, mode: 'idle' };
  let rv = { on: false, k: 0, flown: false, slammed: false, at: 0 }, roulette = null, rowKey = '', bubbleSide = 0, bubbles = 0, lastSec = -1;
  const later = (ms, fn) => timers.push(setTimeout(() => { if (el) fn(); }, Math.max(0, ms)));
  const P = (id) => ctx.P(id);
  const nm = (id) => (P(id)?.name || '???');

  // ---------------------------------------------------------------- tokens (the room's critters)
  function token(id) {
    let tk = tokens.get(id);
    const pl = P(id);
    if (!tk) {
      const d = document.createElement('div'); d.className = 'hs-tok'; d.dataset.id = id;
      d.innerHTML = `<div class="av"></div><b></b><i class="lk">${PADLOCK('#FFE600')}</i><span class="tag"></span>`;
      el.querySelector('.hs-toks').appendChild(d);
      tk = { id, el: d, x: W / 2, y: H + 120, s: 1, key: '' };
      tokens.set(id, tk); put(tk, tk.x, tk.y, 1, true);
    }
    const key = pl ? pl.avatar + ':' + pl.color + ':' + pl.name + ':' + (pl.on ? 1 : 0) : '';
    if (key !== tk.key && pl) { tk.key = key; tk.el.style.setProperty('--c', ctx.col(pl)); tk.el.querySelector('.av').innerHTML = ctx.av(pl); tk.el.querySelector('b').textContent = pl.name; tk.el.classList.toggle('gone', !pl.on); }
    return tk;
  }
  function put(tk, px, py, s = 1, instant = false) {
    tk.x = px; tk.y = py; tk.s = s;
    if (instant) tk.el.classList.add('snap');
    tk.el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${s})`;
    if (instant) { void tk.el.offsetWidth; tk.el.classList.remove('snap'); }
  }
  // An arcing flight (WAAPI), then the token rests at its new spot.
  function fly(tk, px, py, s, ms, delay = 0, hop = 220, onLand) {
    const from = `translate(${tk.x}px, ${tk.y}px) translate(-50%, -50%) scale(${tk.s})`;
    const mx = (tk.x + px) / 2, my = Math.min(tk.y, py) - hop;
    const mid = `translate(${mx}px, ${my}px) translate(-50%, -50%) scale(${Math.max(tk.s, s) * 1.15}) rotate(${px > tk.x ? 14 : -14}deg)`;
    const to = `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${s})`;
    tk.x = px; tk.y = py; tk.s = s;
    tk.el.classList.add('snap'); tk.el.style.transform = from;
    const a = tk.el.animate([{ transform: from }, { transform: mid, offset: 0.5 }, { transform: to }], { duration: ms, delay, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'backwards' });
    tk.el.style.transform = to;
    a.onfinish = () => { tk.el.classList.remove('snap'); onLand?.(); };
  }
  function rowLayout(ids, instant = false) {
    const n = ids.length, gap = Math.min(150, 1720 / Math.max(1, n));
    rowKey = ids.join(',');
    ids.forEach((id, i) => { const tk = token(id); if (tk.flying) return; tk.el.classList.remove('hide'); put(tk, W / 2 + (i - (n - 1) / 2) * gap, ROW_Y, n > 12 ? 0.86 : 1, instant); });
    for (const [id, tk] of tokens) if (!ids.includes(id) && !tk.flying) tk.el.classList.add('hide');
  }

  // ---------------------------------------------------------------- the gauge
  const frac = (v) => (q ? (v - q.min) / Math.max(1, q.max - q.min) : 0.5);
  const ang = (v) => 180 + frac(v) * 180; // degrees: 180 = min on the left, 360 = max on the right
  const pt = (deg, r) => { const a = (deg * Math.PI) / 180; return [GX + Math.cos(a) * r, GY + Math.sin(a) * r]; };
  function arc(r, a0, a1) { const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; }
  function buildGauge() {
    const g = el.querySelector('.hs-gauge');
    const steps = Math.round((q.max - q.min) / q.step), every = steps <= 12 ? 1 : steps <= 24 ? 2 : 5;
    let ticks = '';
    for (let i = 0; i <= steps; i++) {
      const v = q.min + i * q.step, a = ang(v), major = i % every === 0 || i === steps;
      const [x0, y0] = pt(a, GR - 46), [x1, y1] = pt(a, GR - (major ? 18 : 30));
      ticks += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" class="${major ? 'mj' : ''}"/>`;
      if (major) { const [lx, ly] = pt(a, GR - 86); ticks += `<text x="${lx.toFixed(1)}" y="${(ly + 12).toFixed(1)}" class="tl">${v}</text>`; }
    }
    g.innerHTML = `<defs><linearGradient id="hsband" x1="0" x2="1"><stop offset="0" stop-color="#00E5FF"/><stop offset=".35" stop-color="#A259FF"/><stop offset=".7" stop-color="#FF2E88"/><stop offset="1" stop-color="#FFB000"/></linearGradient>
      <radialGradient id="hsdisc" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#2a0c4d"/><stop offset=".8" stop-color="#14062b"/><stop offset="1" stop-color="#0b0420"/></radialGradient>
      <radialGradient id="hshub" cx=".35" cy=".35"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="#ffc21a"/><stop offset="1" stop-color="#a0520a"/></radialGradient>
      <filter id="hsglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter></defs>
      <g class="gin">
      <path d="${arc(GR + 70, 180, 360)} L${GX + GR + 70} ${GY + 40} L${GX - GR - 70} ${GY + 40} Z" fill="url(#hsdisc)" stroke="#ffffff22" stroke-width="3"/>
      <path d="${arc(GR, 180, 360)}" stroke="url(#hsband)" stroke-width="60" fill="none" opacity=".45" filter="url(#hsglow)"/>
      <path d="${arc(GR, 180, 360)}" stroke="#0b0420" stroke-width="44" fill="none"/>
      <path d="${arc(GR, 180, 360)}" stroke="url(#hsband)" stroke-width="30" fill="none" stroke-linecap="round"/>
      <path class="zone" d="" stroke="#fff" stroke-width="30" fill="none" stroke-linecap="round" opacity="0"/>
      <g class="ticks">${ticks}</g>
      <text x="${GX - GR}" y="${GY + 74}" class="end lo">${esc(q.lo)}</text><text x="${GX + GR}" y="${GY + 74}" class="end hi">${esc(q.hi)}</text>
      <g class="ndl" transform="rotate(270 ${GX} ${GY})"><path d="M${GX - 30} ${GY - 16} L${GX + GR - 20} ${GY - 3} L${GX + GR + 6} ${GY} L${GX + GR - 20} ${GY + 3} L${GX - 30} ${GY + 16} Z" fill="#fff" stroke="#140a2e" stroke-width="6" stroke-linejoin="round"/><path d="M${GX} ${GY} L${GX + GR - 30} ${GY}" stroke="#FF2E88" stroke-width="5"/></g>
      <circle cx="${GX}" cy="${GY}" r="44" fill="url(#hshub)" stroke="#140a2e" stroke-width="7"/><circle cx="${GX - 12}" cy="${GY - 14}" r="10" fill="#fff" opacity=".7"/>
      <g class="flag" opacity="0"></g></g>`;
  }
  // Park every guesser just outside the gauge at their value. Equal or close guesses never overlap:
  // each one takes the cheapest free spot, stacking outward first and only then shuffling sideways a little.
  function gaugeSpots(list) {
    const out = new Map(), placed = [], cands = [];
    for (let L = 0; L < 7; L++) for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) cands.push({ L, o, c: L + Math.abs(o) * 1.6 });
    cands.sort((a, b) => a.c - b.c);
    for (const f of list) {
      let best = null;
      for (const c of cands) {
        const r = GR + 96 + c.L * 84, a = Math.max(174, Math.min(366, ang(f.v) + (c.o * 104 * 180) / (Math.PI * r)));
        const [x, y] = pt(a, r);
        if (y < 250 || x < 70 || x > 1850 || (x < 500 && y < 660)) continue; // keep clear of the card and the chair in the corner
        if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < 102)) continue;
        best = [x, y]; break;
      }
      best = best || pt(ang(f.v), GR + 96);
      placed.push(best); out.set(f.id, best);
    }
    return out;
  }

  // ---------------------------------------------------------------- top card, chair, panels
  function setQuestion(g) {
    q = g.q;
    const card = el.querySelector('.hs-qcard');
    card.querySelector('.hs-q').textContent = q.text;
    card.querySelector('.hs-q').style.fontSize = q.text.length > 52 ? '42px' : q.text.length > 38 ? '48px' : '56px';
    card.querySelector('.lo').innerHTML = `<b>${q.min}</b>${esc(q.lo)}`;
    card.querySelector('.hi').innerHTML = `${esc(q.hi)}<b>${q.max}</b>`;
    buildGauge();
  }
  function seatOn(id, show = true) {
    const pl = P(id), s = el.querySelector('.hs-sitter');
    s.innerHTML = pl ? ctx.av(pl) : ''; s.style.setProperty('--c', ctx.col(pl));
    s.classList.toggle('on', show);
    el.querySelector('.hs-plate b').textContent = pl ? pl.name : '';
    el.querySelector('.hs-plate').style.setProperty('--c', ctx.col(pl));
    el.querySelector('.hs-stage').classList.toggle('seated', show);
  }
  function side(html, sub = '') { const p = el.querySelector('.hs-side'); p.innerHTML = `<h2>${html}</h2>${sub ? `<p>${sub}</p>` : ''}<div class="big"></div>`; p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); }
  function rightPanel(g) {
    const r = el.querySelector('.hs-right');
    if (g.sub === 'guess') {
      const n = g.guessers.filter((id) => P(id)?.on).length, k = g.locked.length;
      r.innerHTML = `<div class="lkm"><i>${PADLOCK('#FFE600')}</i><b>${k}<small>/${n}</small></b><span>LOCKED IN</span></div><div class="lbar"><i style="width:${n ? (100 * k) / n : 0}%"></i></div>`;
      r.className = 'hs-right on';
    } else if (g.sub === 'grill') {
      r.innerHTML = `<div class="ask"><b>ASK THEM ANYTHING</b><span>“Would you really…?”</span><span>“Prove it!”</span><span>“Higher or lower than…?”</span></div>`;
      r.className = 'hs-right on';
    } else r.className = 'hs-right';
    const fans = (g.fans || []).length;
    el.querySelector('.hs-fans').textContent = fans ? `${fans} IN THE GALLERY` : '';
  }

  // ---------------------------------------------------------------- turn flow
  function newTurn(g, fresh) {
    rv = { on: false, k: 0, flown: false, slammed: false, at: 0 };
    el.classList.remove('rv', 'slam');
    ctx.fx.clear(); el.querySelector('.hs-bubs').replaceChildren();
    needle.mode = 'idle'; needle.a = 270; needle.v = 0;
    setQuestion(g);
    el.querySelector('.hs-turn b').textContent = `${g.turn}/${g.turns}`;
    for (const tk of tokens.values()) tk.el.classList.remove('locked', 'exact', 'close', 'miss', 'nog', 'land');
    el.querySelectorAll('.hs-tok .tag').forEach((n) => { n.textContent = ''; });
    el.querySelector('.hs-qcard').classList.remove('in');
    const all = [...g.guessers, g.seat].filter((id) => P(id));
    for (const tk of tokens.values()) { tk.flying = false; tk.el.classList.remove('fly'); }
    if (fresh && g.sub === 'pick') {
      // spotlight roulette over the whole room, landing on the hot seat
      seatOn(g.seat, false);
      const order = [...g.guessers];
      order.splice(Math.floor(order.length / 2), 0, g.seat);
      rowLayout(order.filter((id) => P(id)));
      const ids = order.filter((id) => P(id)), land = ids.indexOf(g.seat);
      const hops = ids.length * 2 + land;
      roulette = { ids, land, hops, t0: performance.now(), dur: 2700, last: -1 };
      side('WHO’S IN<br>THE HOT SEAT?');
      ctx.sound.play('drumroll'); later(1300, () => ctx.sound.play('drumroll'));
    } else {
      roulette = null;
      seatOn(g.seat, true);
      rowLayout(g.guessers.filter((id) => P(id)), true);
      el.querySelector('.hs-qcard').classList.add('in');
      void all;
    }
  }
  function landRoulette(g) {
    const tk = tokens.get(g.seat); roulette = null;
    for (const t2 of tokens.values()) t2.el.classList.remove('lit');
    ctx.sound.play('stamp'); ctx.sound.play('cheer');
    ctx.fx.ring(tk ? tk.x : W / 2, ROW_Y, '#fff6c8', 260, 0.5, 12);
    if (tk) {
      tk.el.classList.add('lit', 'fly'); tk.flying = true;
      later(450, () => {
        ctx.sound.play('whoosh');
        fly(tk, CHAIR.x, CHAIR.y, 1.9, 700, 0, 260, () => {
          tk.flying = false; tk.el.classList.add('hide'); tk.el.classList.remove('lit', 'fly'); seatOn(g.seat, true);
          ctx.fx.burst(CHAIR.x, CHAIR.y + 60, { n: 70, colors: ['#FF5FA8', '#FFE600', '#fff'], speed: 700, shape: 'spark', size: 10 });
          ctx.fx.shake(10, 0.25); ctx.sound.play('pop');
          rowLayout((st?.guessers || []).filter((id) => P(id)));
        });
      });
    } else seatOn(g.seat, true);
    later(800, () => { el.querySelector('.hs-qcard').classList.add('in'); ctx.sound.play('coin'); });
    side(`${esc(nm(g.seat))}<br><span>TAKES THE SEAT</span>`);
  }
  function enterSub(g, prev) {
    const name = esc(nm(g.seat));
    if (g.sub === 'secret') { side(`SHHH…`, `${name} is setting their secret answer`); el.querySelector('.hs-status').textContent = 'ANSWERING IN SECRET'; }
    else if (g.sub === 'grill') {
      side('TALK IT<br>OUT!', `Grill ${name} out loud. They can only answer with buttons.`);
      el.querySelector('.hs-status').textContent = 'LOCKED IN · NOW GRILL THEM';
      if (prev === 'secret' || prev === 'pick') { ctx.banner('TALK IT OUT!', '#FF5FA8', { size: 150, top: 330 }); ctx.sound.play('go'); }
      el.classList.add('grill');
    } else if (g.sub === 'guess') {
      side('LOCK YOUR<br>GUESS!', 'Turn your dial. Closest scores, dead on scores big.');
      el.querySelector('.hs-status').textContent = 'THE ROOM IS LOCKING IN';
      ctx.sound.play('beep');
    } else if (g.sub === 'reveal') startReveal(g);
    if (g.sub !== 'grill') el.classList.remove('grill');
  }

  // ---------------------------------------------------------------- the reveal
  function startReveal(g) {
    const r = g.result; if (!r) return;
    rv.on = true; rv.at = g.revealAt || ctx.now();
    el.classList.add('rv');
    el.querySelector('.hs-side').classList.remove('pop');
    el.querySelector('.hs-right').className = 'hs-right';
    el.querySelector('.hs-status').textContent = '';
    const elapsed = (ctx.now() - rv.at) / 1000;
    // group the guesses by value so equal guesses stack outward
    const flights = Object.entries(r.guesses).map(([id, v]) => ({ id, v: +v }));
    // place guesses nearest the truth first so the interesting ones sit closest to the dial
    const spots = gaugeSpots([...flights].sort((a, b) => Math.abs(a.v - r.answer) - Math.abs(b.v - r.answer)));
    flights.forEach((f) => { f.spot = spots.get(f.id); });
    flights.sort((a, b) => a.v - b.v);
    const gap = Math.min(150, 2000 / Math.max(1, flights.length));
    const skip = elapsed > 2.4;
    flights.forEach((f, i) => {
      const tk = tokens.get(f.id); if (!tk) return;
      tk.el.classList.remove('hide');
      if (skip) { put(tk, f.spot[0], f.spot[1], 0.82, true); return; }
      fly(tk, f.spot[0], f.spot[1], 0.82, 650, 350 + i * gap, 160, () => { tk.el.classList.add('land'); ctx.sound.play('pop', {}); ctx.fx.ring(f.spot[0], f.spot[1], ctx.col(P(f.id)), 70, 0.35, 6); });
    });
    // no guess: they stay on the floor, greyed out
    for (const id of g.guessers) if (!(id in r.guesses)) { const tk = tokens.get(id); if (tk) { tk.el.classList.add('nog'); tk.el.querySelector('.tag').textContent = 'NO GUESS'; } }
    rv.flown = true;
    if (!skip) { ctx.sound.play('drumroll'); later(1200, () => ctx.sound.play('drumroll')); later(2400, () => ctx.sound.play('drumroll')); later(3600, () => ctx.sound.play('drumroll')); }
    needle.mode = 'search';
    if (g.slammed) slam(g, true);
  }
  function slam(g, instant = false) {
    if (rv.slammed || !g.result) return;
    rv.slammed = true;
    const r = g.result, a = ang(r.answer);
    needle.mode = 'slam'; needle.target = a;
    if (instant) { needle.a = a; needle.v = 0; }
    el.classList.add('slam');
    // the scoring zone glows around the answer
    const span = Math.max(1, q.max - q.min), w = 0.35 * span;
    const zone = el.querySelector('.hs-gauge .zone');
    zone.setAttribute('d', arc(GR, ang(Math.max(q.min, r.answer - w)), Math.max(ang(Math.max(q.min, r.answer - w)) + 0.5, ang(Math.min(q.max, r.answer + w)))));
    zone.animate([{ opacity: 0 }, { opacity: 0.55 }], { duration: 500, fill: 'forwards' });
    const [fx0, fy0] = pt(a, GR + 10);
    const flag = el.querySelector('.hs-gauge .flag');
    const [lx, ly] = pt(a, GR - 150);
    flag.innerHTML = `<rect x="${lx - 92}" y="${ly - 60}" width="184" height="104" rx="26" fill="#fff" stroke="#140a2e" stroke-width="7"/><text x="${lx}" y="${ly + 22}" class="ans">${r.answer}</text><text x="${lx}" y="${ly - 72}" class="anl">THE TRUTH</text>`;
    flag.animate([{ opacity: 0, transform: 'scale(2.4)' }, { opacity: 1, transform: 'scale(.92)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], { duration: instant ? 1 : 450, fill: 'forwards', easing: 'cubic-bezier(.2,1.3,.4,1)' });
    flag.style.transformOrigin = `${lx}px ${ly}px`; flag.style.transformBox = 'view-box';
    if (!instant) {
      ctx.sound.play('stamp'); ctx.sound.play('boom'); later(120, () => ctx.sound.play('ding'));
      ctx.fx.shake(30, 0.5);
      ctx.fx.ring(fx0, fy0, '#fff', 520, 0.6, 18); ctx.fx.ring(fx0, fy0, '#FF5FA8', 320, 0.5, 12);
      ctx.fx.burst(fx0, fy0, { n: 120, colors: ['#fff', '#FFE600', '#FF5FA8', '#00E5FF'], speed: 1100, shape: 'spark', size: 12, gravity: 500 });
      const f = el.querySelector('.hs-flash'); f.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 500 });
    }
    // points pop over each critter
    const ids = Object.keys(r.guesses);
    ids.forEach((id, i) => {
      const tk = tokens.get(id); if (!tk) return;
      const pts = r.pts[id] || 0, exact = r.exact.includes(id), close = r.closest.includes(id);
      tk.el.classList.add(exact ? 'exact' : pts > 0 ? 'close' : 'miss');
      if (exact || close) tk.el.querySelector('.tag').textContent = exact ? 'BULLSEYE' : 'CLOSEST';
      const fn = () => {
        ctx.fx.text(pts ? `+${pts}` : 'MISS', tk.x, tk.y - 70, { color: exact ? '#FFE600' : pts ? '#B6FF00' : '#8f86b8', size: exact ? 56 : pts ? 42 : 30, life: 1.6 });
        if (exact) { ctx.fx.burst(tk.x, tk.y, { n: 60, colors: ['#FFE600', '#fff', '#FF5FA8'], speed: 700, size: 12 }); ctx.fx.ring(tk.x, tk.y, '#FFE600', 160, 0.5, 10); }
        if (pts) ctx.sound.play('scorebar', { n: Math.min(14, (pts / 25) | 0) });
      };
      if (instant) return; later(500 + i * Math.min(90, 1500 / ids.length), fn);
    });
    const [vt, vc] = VERDICT[r.verdict] || VERDICT.mixed;
    const sp = el.querySelector('.hs-seatpts');
    sp.innerHTML = `<b>${r.seatPts ? '+' + r.seatPts : '+0'}</b><span>${r.auto ? 'THE DIAL PICKED FOR THEM' : r.verdict === 'mystery' ? 'A TOTAL MYSTERY' : r.verdict === 'nobody' ? 'NOBODY GUESSED' : 'FOR BEING READABLE'}</span>`;
    sp.classList.add('on');
    const vb = el.querySelector('.hs-verdict');
    vb.innerHTML = `<b style="color:${vc};text-shadow:0 0 18px ${vc},0 0 50px ${vc}">${r.verdict === 'known' ? `THE ROOM KNOWS ${esc(nm(g.seat))}` : r.verdict === 'mystery' ? `NOBODY KNOWS ${esc(nm(g.seat))}` : vt}</b>`;
    vb.classList.add('on');
    if (!instant) {
      if (r.exact.length) { later(700, () => { ctx.fx.confetti(140); ctx.sound.play('fanfare'); }); }
      else later(600, () => ctx.sound.play(r.verdict === 'mystery' ? 'crowd' : 'cheer'));
    }
  }

  // ---------------------------------------------------------------- bubbles
  function bubble(html, col, px, py, cls = '', life = 2300) {
    const b = document.createElement('div'); b.className = 'hs-bub ' + cls; b.style.setProperty('--bc', col);
    b.style.left = px + 'px'; b.style.top = py + 'px'; b.innerHTML = html;
    el.querySelector('.hs-bubs').appendChild(b);
    b.animate([{ transform: 'translate(-50%,-100%) scale(.2) rotate(-8deg)', opacity: 0 }, { transform: 'translate(-50%,-100%) scale(1.12) rotate(3deg)', opacity: 1, offset: 0.12 }, { transform: 'translate(-50%,-100%) scale(1) rotate(-2deg)', opacity: 1, offset: 0.22 }, { transform: 'translate(-50%,-118%) scale(1) rotate(1deg)', opacity: 1, offset: 0.85 }, { transform: 'translate(-50%,-130%) scale(.9)', opacity: 0 }], { duration: life, easing: 'ease-out' }).onfinish = () => b.remove();
    return b;
  }
  function react(m) {
    const [w, c] = HS_REACTS[m.r] || HS_REACTS[0];
    if (bubbles > 3) return;
    bubbles++; setTimeout(() => bubbles--, 2300);
    bubbleSide = 1 - bubbleSide;
    const px = bubbleSide ? CHAIR.x + 300 + Math.random() * 60 : CHAIR.x - 300 - Math.random() * 60, py = CHAIR.y - 70 - Math.random() * 90;
    const b = bubble(`<b>${w}</b>`, c, px, py, 'big ' + (bubbleSide ? 'r' : 'l'));
    b.style.setProperty('--tilt', bubbleSide ? '-1' : '1');
    const s = el.querySelector('.hs-sitter');
    s.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.12,.88)' }, { transform: 'translate(-50%,-50%) scale(.94,1.08)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 380, easing: 'ease-out' });
    ctx.sound.play('pop', { pitch: m.r }); ctx.sound.play('chat');
  }
  function heckle(m) {
    const [w, c] = HS_HECKLES[m.h] || HS_HECKLES[0];
    const tk = tokens.get(m.id);
    if (tk && !tk.el.classList.contains('hide') && !m.fan) {
      bubble(`<b>${w}</b>`, c, tk.x, tk.y - 64, 'sm', 1500);
      tk.el.animate([{ transform: tk.el.style.transform + ' translateY(0)' }, { transform: tk.el.style.transform + ' translateY(-18px)' }, { transform: tk.el.style.transform }], { duration: 300 });
    } else {
      const pl = P(m.id); if (!pl) return;
      const d = document.createElement('div'); d.className = 'hs-fan'; d.style.setProperty('--c', c);
      d.style.left = (140 + Math.random() * 1640) + 'px';
      d.innerHTML = `<span class="av">${ctx.av(pl)}</span><b>${w}</b>`;
      el.querySelector('.hs-bubs').appendChild(d);
      d.animate([{ transform: 'translate(-50%, 60px) scale(.5)', opacity: 0 }, { transform: 'translate(-50%, -30px) scale(1.05)', opacity: 1, offset: 0.18 }, { transform: 'translate(-50%, -200px) scale(1)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%, -260px) scale(.9)', opacity: 0 }], { duration: 2200, easing: 'ease-out' }).onfinish = () => d.remove();
    }
    ctx.sound.play('pop', { pitch: -4 });
  }

  // ---------------------------------------------------------------- canvas: spotlight, motes, dark room
  function draw(dt) {
    t += dt;
    const g = st; if (!g || !x) return;
    // beam target: the roulette's current token, the chair, or the chair in the corner
    if (roulette) {
      const k = Math.min(1, (performance.now() - roulette.t0) / roulette.dur), e = 1 - Math.pow(1 - k, 3);
      const idx = Math.min(roulette.hops, Math.floor(e * (roulette.hops + 0.999)));
      const cur = roulette.ids[idx % roulette.ids.length];
      if (idx !== roulette.last) {
        roulette.last = idx; for (const tk of tokens.values()) tk.el.classList.toggle('lit', tk.id === cur);
        ctx.sound.play('tick', { hi: idx % 2 });
      }
      const tk = tokens.get(cur); if (tk) { beam.tx = tk.x; beam.ty = tk.y + 50; beam.tw = 150; }
      if (k >= 1) landRoulette(g);
    } else if (rv.on) { beam.tx = CHAIR.x + CORNER.dx * 1; beam.ty = CHAIR.y + CORNER.dy + 190 * CORNER.s; beam.tw = 150; }
    else { beam.tx = CHAIR.x; beam.ty = CHAIR.y + 200; beam.tw = 330; }
    const kk = Math.min(1, dt * (roulette ? 16 : 5));
    beam.x = lerp(beam.x, beam.tx, kk); beam.y = lerp(beam.y, beam.ty, kk); beam.w = lerp(beam.w, beam.tw, kk);
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    // dim the room, cut a hole where the light lands
    x.fillStyle = rv.on ? 'rgba(6,0,16,.42)' : 'rgba(6,0,16,.6)'; x.fillRect(0, 0, W, H);
    const lampX = lerp(beam.x, W / 2, 0.55), lampY = -40, flick = 0.92 + Math.sin(t * 13) * 0.03 + Math.sin(t * 31) * 0.02;
    x.save(); x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.moveTo(lampX - 40, lampY); x.lineTo(lampX + 40, lampY); x.lineTo(beam.x + beam.w, beam.y); x.lineTo(beam.x - beam.w, beam.y); x.closePath();
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fill();
    x.beginPath(); x.ellipse(beam.x, beam.y, beam.w * 1.05, beam.w * 0.2, 0, 0, 7); x.fillStyle = 'rgba(0,0,0,.8)'; x.fill();
    x.restore();
    x.save(); x.globalCompositeOperation = 'lighter';
    const lg = x.createLinearGradient(0, lampY, 0, beam.y);
    lg.addColorStop(0, `rgba(255,240,205,${0.42 * flick})`); lg.addColorStop(1, `rgba(255,120,190,${0.1 * flick})`);
    x.fillStyle = lg;
    x.beginPath(); x.moveTo(lampX - 40, lampY); x.lineTo(lampX + 40, lampY); x.lineTo(beam.x + beam.w, beam.y); x.lineTo(beam.x - beam.w, beam.y); x.closePath(); x.fill();
    const pg = x.createRadialGradient(beam.x, beam.y, 10, beam.x, beam.y, beam.w * 1.1);
    pg.addColorStop(0, `rgba(255,236,200,${0.45 * flick})`); pg.addColorStop(1, 'rgba(255,90,170,0)');
    x.fillStyle = pg; x.beginPath(); x.ellipse(beam.x, beam.y, beam.w * 1.1, beam.w * 0.24, 0, 0, 7); x.fill();
    // dust motes drifting in the beam
    while (motes.length < 46) motes.push({ u: Math.random(), v: Math.random(), s: 1 + Math.random() * 2.6, sp: 0.02 + Math.random() * 0.05, ph: Math.random() * 6 });
    for (const m of motes) {
      m.v -= m.sp * dt; if (m.v < 0) { m.v = 1; m.u = Math.random(); }
      const yy = lerp(lampY, beam.y, m.v), half = lerp(40, beam.w, m.v), xx = lerp(lampX, beam.x, m.v) + (m.u - 0.5) * 2 * half * 0.9 + Math.sin(t + m.ph) * 8;
      x.fillStyle = `rgba(255,246,220,${0.25 + 0.35 * Math.sin(t * 2 + m.ph) ** 2})`; x.beginPath(); x.arc(xx, yy, m.s, 0, 7); x.fill();
    }
    x.restore();
    // the needle: idle sway, a frantic hunt, then a spring slam onto the answer
    if (rv.on && q) {
      const el2 = (ctx.now() - rv.at) / 1000;
      if (needle.mode === 'search') {
        const hunt = Math.max(0, el2 - 2.4), amp = Math.min(1, hunt / 0.8);
        needle.target = 270 + Math.sin(t * (4 + hunt * 2.2)) * 80 * amp * Math.cos(t * 1.3) + Math.sin(t * 9.7) * 6 * amp;
        if (el2 > (st.dur?.slam || 4.8) + 0.25 && g.result) slam(g);
      }
      const k2 = needle.mode === 'slam' ? 260 : 60, damp = needle.mode === 'slam' ? 13 : 9;
      needle.v += ((needle.target - needle.a) * k2 - needle.v * damp) * dt;
      needle.a += needle.v * dt;
      const n = el.querySelector('.hs-gauge .ndl');
      if (n) n.setAttribute('transform', `rotate(${needle.a.toFixed(2)} ${GX} ${GY})`);
      if (needle.mode === 'search' && Math.abs(needle.v) > 140 && Math.random() < 0.2) ctx.sound.play('creak');
    }
    // the countdown clock
    const ring = el.querySelector('.hs-clock .ring');
    const dur = g.dur ? g.dur[g.sub] : 10;
    if (['secret', 'grill', 'guess'].includes(g.sub)) { ctx.setRing(ring, g.ends, dur); el.querySelector('.hs-clock').classList.add('on'); }
    else el.querySelector('.hs-clock').classList.remove('on');
    const big = el.querySelector('.hs-side .big');
    if (big) {
      const sec = g.sub === 'grill' || g.sub === 'guess' ? Math.max(0, Math.ceil((g.ends - ctx.now()) / 1000)) : 0;
      const txt = sec ? String(sec) : '';
      if (big.textContent !== txt) { big.textContent = txt; if (sec && sec <= 3 && sec !== lastSec) { lastSec = sec; ctx.sound.play('beep'); } }
    }
  }

  return {
    enter(root, s) {
      ctx.bg.setTheme(THEMES.hotseat);
      el = document.createElement('div'); el.className = 'hs';
      el.innerHTML = `<canvas class="hs-cv" width="${W}" height="${H}"></canvas>
        <svg class="hs-gauge" viewBox="0 0 ${W} ${H}"></svg>
        <div class="hs-stage"><div class="hs-pool"></div><div class="hs-chair">${chairBack('hsa')}<div class="hs-sitter"></div><i class="hs-sweat"></i>${chairFront('hsa')}</div><div class="hs-plate"><b></b><small>IN THE HOT SEAT</small></div><div class="hs-seatpts"></div></div>
        <div class="hs-top"><div class="hs-turn"><small>TURN</small><b></b></div><div class="hs-qcard"><div class="hs-q"></div><div class="hs-scale"><span class="lo"></span><i></i><span class="hi"></span></div></div><div class="hs-clock">${ctx.ringHTML()}</div></div>
        <div class="hs-side"></div><div class="hs-right"></div><div class="hs-status"></div><div class="hs-verdict"></div><div class="hs-fans"></div>
        <div class="hs-toks"></div><div class="hs-bubs"></div><div class="hs-flash"></div>`;
      root.appendChild(el);
      cv = el.querySelector('.hs-cv'); x = cv.getContext('2d');
      this.update(s, true);
    },
    update(s, first) {
      const g = s.game; if (!g || !el) return;
      st = g;
      const key = g.turn + ':' + g.seat;
      if (key !== turnKey) { turnKey = key; lastSub = ''; newTurn(g, g.sub === 'pick'); }
      if (g.sub !== lastSub) {
        const prev = lastSub; lastSub = g.sub;
        if (!(g.sub === 'pick')) { if (roulette) landRoulette(g); enterSub(g, prev); }
        if (g.sub !== 'reveal') { el.querySelector('.hs-seatpts').classList.remove('on'); el.querySelector('.hs-verdict').classList.remove('on'); }
      }
      if (g.sub === 'reveal' && g.slammed && rv.on && !rv.slammed) slam(g);
      for (const id of g.locked || []) { const tk = tokens.get(id); if (tk && !tk.el.classList.contains('locked')) tk.el.classList.add('locked'); }
      // players who join or drop mid-turn
      for (const id of g.guessers) token(id);
      if (g.sub !== 'reveal' && !roulette) { const ids = g.guessers.filter((id) => P(id)); if (ids.join(',') !== rowKey) rowLayout(ids); }
      rightPanel(g);
    },
    event(m) {
      if (!el) return;
      if (m.k === 'hsReact') react(m);
      else if (m.k === 'hsHeckle') heckle(m);
      else if (m.k === 'hsLock') {
        const tk = tokens.get(m.id);
        if (tk) { tk.el.classList.add('locked'); ctx.fx.ring(tk.x, tk.y, '#FFE600', 90, 0.35, 6); }
        ctx.sound.play('tick', { hi: 1 }); ctx.sound.play('pop');
      } else if (m.k === 'hsGrill') {
        ctx.sound.play('stamp');
        const st2 = document.createElement('div'); st2.className = 'hs-stamp'; st2.textContent = m.auto ? 'DIAL SPUN ITSELF' : 'LOCKED IN';
        el.querySelector('.hs-stage').appendChild(st2);
        st2.animate([{ transform: 'translate(-50%,-50%) scale(3) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.95) rotate(-8deg)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(-8deg)', opacity: 0 }], { duration: 1500, easing: 'cubic-bezier(.2,.9,.3,1.2)' }).onfinish = () => st2.remove();
      } else if (m.k === 'hsSlam' && st && st.result) slam(st);
    },
    render(dt) { if (x) draw(dt); },
    exit() { for (const id of timers) clearTimeout(id); timers = []; el = null; x = null; tokens = new Map(); },
  };
}
