// The night's arc on the TV (drop 3): the room vote for the next game, act cards, the act progress strip,
// finale catch-up powers, and the act / remix chips shown over intros, games and results.
import { GAMES } from '../common/meta.js';
import { ACT, POWER, REMIX_SVG, BURST_SVG, gameIcon, esc } from '../common/arc.js';
import { CROWN_SVG } from '../common/crown.js';
import * as shell from './shell.js';

const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
const stagePos = (node) => { const a = document.querySelector('#app').getBoundingClientRect(), k = 1920 / a.width, r = node.getBoundingClientRect(); return [(r.left + r.width / 2 - a.left) * k, (r.top + r.height / 2 - a.top) * k]; };
const actVars = (act) => { const A = ACT[act] || ACT.warm; return `--a1:${A.c1};--a2:${A.c2}`; };

// ---------------------------------------------------------------- ACT PROGRESS STRIP
// One slot per game tonight, grouped by act. Played slots show the game's pictogram (with a remix mark),
// the current one pulses, the rest wait their turn.
export function stripHTML(s, opts = {}) {
  const a = s.arc; if (!a || !a.len) return '';
  const live = ['select', 'intro', 'play'].includes(s.phase);
  const now = live ? a.log.length : -1, just = live ? -1 : a.log.length - 1;
  const groups = [];
  a.acts.forEach((act, i) => { const g = groups[groups.length - 1]; if (g && g.act === act) g.slots.push(i); else groups.push({ act, slots: [i] }); });
  const slot = (i) => {
    const e = a.log[i];
    if (e) { const g = GAMES[e.game] || { c1: '#fff' }; return `<div class="aslot done${i === just ? ' just' : ''}" style="--g:${g.c1}">${gameIcon(e.game, g.c1)}${e.remix ? `<i class="arxm">${REMIX_SVG('#FF2E88')}</i>` : ''}</div>`; }
    if (i === now) { const cur = s.phase !== 'select' && a.cur && a.cur.slot === i ? a.cur : null; const g = cur && GAMES[cur.game]; return `<div class="aslot now"${g ? ` style="--g:${g.c1}"` : ''}>${g ? gameIcon(cur.game, g.c1) : '<b>?</b>'}${cur && cur.remix ? `<i class="arxm">${REMIX_SVG('#FF2E88')}</i>` : ''}</div>`; }
    return `<div class="aslot next"><b>${i + 1}</b></div>`;
  };
  return `<div class="astrip${opts.compact ? ' compact' : ''}">${groups.map((g) => { const A = ACT[g.act]; const on = g.slots.includes(live ? now : just); return `<div class="aseg ${g.act}${on ? ' on' : ''}" style="${actVars(g.act)}"><label>${A.name}${g.act !== 'warm' ? '<b>x2</b>' : ''}</label><div class="aslots">${g.slots.map(slot).join('')}</div></div>`; }).join('')}</div>`;
}

// ---------------------------------------------------------------- SELECT: THE ROOM VOTES
export function select(ctx) {
  let inner = null, el, cards = [], cvs = [], step = '', revealed = false, actEl = null, timers = [], lastSec = -1, single = false, spin = null, rootEl = null, seq = null;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function cardHTML(o, i, mult) {
    const g = GAMES[o.game] || { name: o.game, lines: [o.game], c1: '#fff', c2: '#fff', tag: '' };
    return `<div class="acard" data-i="${i}" style="--c1:${g.c1};--c2:${g.c2};animation-delay:${0.15 + i * 0.12}s">
      <div class="acin"><div class="amarq">${g.lines.map(esc).join('<br>')}</div>
        <div class="ascr"><canvas width="306" height="226"></canvas></div>
        ${o.remix ? `<div class="arx"><i>${REMIX_SVG(g.c1)}</i><div><b>REMIX · ${esc(o.remix.name)}</b><span>${esc(o.remix.line)}</span></div></div>` : `<div class="atag">${esc(g.tag)}</div>`}
        <div class="avotes"><b class="acnt">0</b><div class="afaces"></div></div>${o.remix ? '<div class="aribbon">REMIX</div>' : ''}</div>
      ${mult > 1 ? `<div class="ax2">${BURST_SVG('x2')}</div>` : ''}<div class="apick">PICKED!</div></div>`;
  }
  function faces(s) {
    const v = s.data.vote; if (!v || single) return;
    v.opts.forEach((o, i) => {
      const box = cards[i]?.querySelector('.afaces'); if (!box) return;
      const want = (v.by[i] || []).filter((id) => ctx.P(id)?.on); // a voter who drops out leaves the card (the server doesn't count them either)
      for (const f of [...box.children]) if (!want.includes(f.dataset.id) && !f.classList.contains('gone')) { f.classList.add('gone'); setTimeout(() => f.remove(), 300); }
      for (const id of want) if (!box.querySelector(`[data-id="${CSS.escape(id)}"]:not(.gone)`)) { const p = ctx.P(id); if (!p) continue; box.appendChild(h(`<i class="aface" data-id="${esc(id)}" style="--c:${ctx.col(p)}">${ctx.av(p)}</i>`)); }
      const cnt = cards[i].querySelector('.acnt'), n = String(want.length);
      if (cnt.textContent !== n) { cnt.textContent = n; cnt.animate([{ transform: 'scale(1.7)', color: '#fff' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.6,.4,1)' }); }
    });
  }
  function sub(s) {
    const v = s.data.vote, el2 = el.querySelector('.asub'); if (!v) return;
    const left = Math.max(0, Math.ceil(((v.step === 'wait' ? v.opens : v.ends) - ctx.now()) / 1000));
    el2.textContent = v.step === 'wait' ? (single ? 'EVERYBODY PLAYS THIS ONE' : `VOTING OPENS IN ${left}`) : v.step === 'vote' ? 'VOTE ON YOUR PHONE' : single ? 'LAST ONE LEFT · HERE WE GO' : 'THE ROOM HAS SPOKEN';
    el.classList.toggle('voting', v.step === 'vote');
  }
  // The act card: a big cute moment when a new act starts. In the finale it deals the catch-up powers.
  function actCard(s) {
    const v = s.data.vote, act = s.data.actCard; if (!act || !v || v.step !== 'wait') return;
    const left = v.opens - ctx.now(); if (left < 900) return;
    const A = ACT[act];
    const pw = act === 'finale' ? (s.arc.powers || []) : [];
    const lead = ctx.P(s.arc.leader);
    actEl = h(`<div class="aact ${act}" style="${actVars(act)}"><div class="aact-card"><div class="aact-ico">${A.icon(act === 'main' ? '#FF2E88' : '#FFE600')}</div><small>${A.n} OF 3</small><h1>${A.name}</h1><p>${esc(A.line)}</p>${act !== 'warm' ? `<div class="aact-x2">${BURST_SVG('x2')}</div>` : ''}</div>
      ${act === 'finale' ? `<div class="apowers"><h2>CATCH-UP POWERS</h2><div class="apw">${pw.length ? pw.map((q, i) => { const p = ctx.P(q.id), P = POWER[q.kind]; if (!p || !P) return ''; return `<div class="apc" style="--c:${ctx.col(p)};--pc:${P.c};--d:${i}"><div class="av">${ctx.av(p)}</div><b>${esc(p.name)}</b><div class="aflip"><div class="afront">?</div><div class="aback"><i>${P.icon(P.c)}</i><em>${P.name}</em><span>${esc(P.line(s.arc.rules || {}, lead ? lead.name : ''))}</span></div></div></div>`; }).join('') : '<p class="anone">Nobody is far enough behind. It’s anyone’s game!</p>'}</div></div>` : ''}</div>`);
    el.appendChild(actEl);
    ctx.sound.play('logo'); ctx.sound.play('whoosh');
    if (act !== 'warm') later(() => { ctx.sound.play('stamp'); ctx.fx.shake(16, 0.35); ctx.fx.burst(1180, 330, { n: 70, colors: ['#FFE600', '#FF2E88', '#fff'], speed: 800, shape: 'spark' }); }, 900);
    if (act === 'finale') {
      ctx.sound.play('drumroll');
      later(() => { actEl?.classList.add('deal'); ctx.sound.play('whoosh'); }, 2400);
      pw.forEach((q, i) => later(() => {
        const c = actEl?.querySelectorAll('.apc')[i]; if (!c) return; c.classList.add('flip'); ctx.sound.play('coin'); ctx.sound.play('pop', { pitch: 3 + i });
        const [x, y] = stagePos(c); ctx.fx.burst(x, y, { n: 40, colors: [POWER[q.kind]?.c || '#fff', '#fff', '#FFE600'], speed: 600 });
      }, 3300 + i * 420));
      later(() => ctx.sound.play('fanfare'), 3300 + pw.length * 420);
    } else later(() => ctx.fx.confetti(90), 500);
    later(() => { if (!actEl) return; actEl.classList.add('out'); ctx.sound.play('whooshOut'); const a = actEl; actEl = null; setTimeout(() => a.remove(), 600); }, Math.max(1200, left - 450));
  }
  function spotlight(winner, tie) {
    // Drumroll: the spotlight hops between the two cards, slowing down, and lands on the winner.
    revealed = true; el.classList.add('drum'); ctx.sound.play('drumroll'); later(() => ctx.sound.play('drumroll'), 1000);
    const hops = 10; let k = 0, at = winner ^ (hops & 1); // after `hops` hops the light rests on the winner
    const hop = () => {
      if (!el) return;
      at = 1 - at; cards.forEach((c, i) => c.classList.toggle('hi', i === at)); ctx.sound.play('tick');
      if (++k < hops) { spin = setTimeout(hop, 80 + k * k * 4); return; }
      land(winner, tie);
    };
    if (tie) later(() => { ctx.banner('TIE!<small>COIN FLIP</small>', '#FFE600', { size: 120, top: 380 }); ctx.sound.play('buzz'); }, 300);
    spin = setTimeout(hop, tie ? 900 : 200);
  }
  function land(winner, tie) {
    el.classList.remove('drum');
    cards.forEach((c, i) => { c.classList.remove('hi'); c.classList.add(i === winner ? 'win' : 'lose'); });
    const c = cards[winner]; if (!c) return;
    const [x, y] = stagePos(c), g = GAMES[c.dataset.g] || {};
    ctx.sound.play('stamp'); ctx.sound.play('fanfare'); setTimeout(() => ctx.sound.play('cheer'), 200);
    ctx.fx.burst(x, y, { n: 140, colors: [c.style.getPropertyValue('--c1'), c.style.getPropertyValue('--c2'), '#fff'], speed: 1000 }); ctx.fx.ring(x, y, '#fff', 520, 0.7, 16); ctx.fx.shake(14, 0.35);
    if (!tie) { ctx.fx.cannon(80, 1080, -Math.PI / 3); ctx.fx.cannon(1840, 1080, -Math.PI * 2 / 3); }
    ctx.banner(`${esc(g.name || '')}${tie ? '<small>WINS THE COIN FLIP</small>' : ''}`, c.style.getPropertyValue('--c1') || '#fff', { size: 96, top: 470 });
  }
  function revealNow(s, quick) {
    const v = s.data.vote; if (revealed || !v || v.step !== 'reveal') return;
    if (single || quick) { revealed = true; land(Math.max(0, v.winner), false); return; }
    spotlight(v.winner, v.tie);
  }
  return {
    enter(root, s) {
      const v = s.data.vote; rootEl = root; seq = v ? v.seq : null;
      if (!v) { inner = shell.select(ctx); return inner.enter(root, s); }
      ctx.bg.setTheme({ top: '#07021a', mid: '#2a0a52', hor: '#ff2e88', grid: '#ff2e88', sun: ['#ffe600', '#ff2e88'], mtn: '#12063a' });
      single = v.opts.length < 2;
      const act = s.arc.act, A = ACT[act];
      const host = s.players.find((p) => p.host && p.on), crown = s.players.find((p) => p.crown);
      el = h(`<div class="avote${single ? ' single' : ''}" style="${actVars(act)}">
        <div class="astripwrap">${stripHTML(s)}</div>
        <div class="ahead"><h1>${single ? 'UP NEXT' : 'WHAT’S NEXT?'}</h1><div class="aactpill"><i>${A.icon(act === 'main' ? '#FF2E88' : '#FFE600')}</i>${A.name}<b>${A.short}</b></div><p class="asub"></p></div>
        <div class="acards">${v.opts.map((o, i) => cardHTML(o, i, s.arc.mult)).join(single ? '' : `<div class="avs"><b>VS</b>${ctx.ringHTML()}</div>`)}</div>
        <div class="afoot">${crown ? `<span class="acrown" style="--c:${ctx.col(crown)}"><i>${CROWN_SVG}</i><b>${esc(crown.name)}</b> wears the crown · beat them to steal ${Math.min(s.bounty, crown.score)}</span>` : ''}<span>GAME ${s.arc.slot + 1} OF ${s.arc.len} · ${host ? esc(host.name) + ' can skip the vote' : 'SPACE skips the vote'}</span></div>
      </div>`);
      root.appendChild(el);
      cards = [...el.querySelectorAll('.acard')];
      cards.forEach((c, i) => { c.dataset.g = v.opts[i].game; });
      cvs = cards.map((c, i) => ({ id: v.opts[i].game, x: c.querySelector('canvas').getContext('2d') }));
      step = v.step; revealed = false; lastSec = -1;
      faces(s); sub(s); actCard(s);
      if (!s.data.actCard) ctx.sound.play('chat');
      if (v.step === 'reveal') revealNow(s, true);
    },
    update(s) {
      if (inner) return inner.update?.(s);
      if (!el || s.phase !== 'select') return;
      const v = s.data.vote; if (!v) return;
      // The server re-ran the vote in place (a player left and the winner can't start): new cards.
      if (v.seq !== seq) { clearTimeout(spin); for (const x of timers) clearTimeout(x); timers = []; el.remove(); el = null; actEl = null; cards = []; cvs = []; return this.enter(rootEl, s); }
      faces(s); sub(s);
      if (v.step !== step) {
        step = v.step;
        if (step === 'vote') { ctx.banner('VOTE NOW!', '#FFE600', { size: 130, top: 430 }); ctx.sound.play('go'); cards.forEach((c) => c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05) rotate(-1deg)' }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,1.6,.4,1)' })); }
        if (step === 'reveal') revealNow(s, false);
      }
    },
    event(m) {
      if (inner) return inner.event?.(m);
      if (m.k === 'avote' && el) {
        const c = cards[m.i]; const p = ctx.P(m.id); if (!c || !p) return;
        requestAnimationFrame(() => {
          const f = c.querySelector(`.aface[data-id="${CSS.escape(m.id)}"]:not(.gone)`); if (!f) return;
          const [x, y] = stagePos(f); ctx.fx.burst(x, y, { n: 18, colors: [ctx.col(p), '#fff'], speed: 380, size: 8 });
        });
        ctx.sound.play('pop', { pitch: 2 + ((Math.random() * 6) | 0) });
      }
      if (m.k === 'house') { ctx.toast(`A NEW HOUSE WORD IN THE JAR · ${m.n}`, 1800); ctx.sound.play('coin'); }
    },
    render(dt, t) {
      if (inner) return inner.render?.(dt, t);
      for (const c of cvs) shell.attract(c.id, c.x, t, 306, 226);
      const s = ctx.S; if (!el || !s || s.phase !== 'select' || !s.data.vote) return;
      const v = s.data.vote;
      ctx.setRing(el.querySelector('.avs .ring'), v.step === 'vote' ? v.ends : 0, v.dur || 12);
      const sec = Math.max(0, Math.ceil(((v.step === 'wait' ? v.opens : v.ends) - ctx.now()) / 1000));
      if (sec !== lastSec) { lastSec = sec; sub(s); if (v.step === 'vote' && sec > 0 && sec <= 3) ctx.sound.play('tick'); }
    },
    async leave(s) {
      if (inner) return inner.leave?.(s);
      if (s.phase !== 'intro' || !el) return;
      const w = cards.find((c) => c.dataset.g === s.data.game) || cards[0];
      if (w) { w.classList.add('go'); ctx.sound.play('select'); }
      await new Promise((r) => setTimeout(r, 650));
    },
    exit() { inner?.exit?.(); clearTimeout(spin); for (const x of timers) clearTimeout(x); timers = []; el = null; actEl = null; },
  };
}

// ---------------------------------------------------------------- OVERLAY: act and remix chips, strip, surges
// Lives outside the scene so every game view gets it for free: the act chip on intros, games and results,
// the remix sticker on intros, the compact strip on the standings, and Tug's power surges.
export function overlay(ctx) {
  const root = h('<div id="arcHud"></div>');
  document.querySelector('#app').appendChild(root);
  let key = '', surge = null;
  function chip(s, big) {
    const a = s.arc; if (!a || !a.len) return '';
    const A = ACT[a.act], cur = ['intro', 'play'].includes(s.phase) ? a.cur : (s.data && s.data.arc ? { remix: s.data.arc.remix } : null);
    const rx = cur && cur.remix;
    const pw = a.act === 'finale' && (a.powers || []).length ? `<div class="achp">${a.powers.map((q) => { const p = ctx.P(q.id), P = POWER[q.kind]; return p && P ? `<span style="--c:${ctx.col(p)};--pc:${P.c}"><i class="av">${ctx.av(p)}</i><i class="pi">${P.icon(P.c)}</i></span>` : ''; }).join('')}</div>` : '';
    return `<div class="achip${big ? ' big' : ''}" style="${actVars(a.act)}"><i class="ai">${A.icon(a.act === 'main' ? '#FF2E88' : '#FFE600')}</i><div class="at"><b>${A.name}</b><small>GAME ${a.slot + 1} OF ${a.len}${a.mult > 1 ? ' · DOUBLE POINTS' : ''}</small>${rx ? `<em><i>${REMIX_SVG('#FF2E88')}</i>REMIX · ${esc(rx.name)}</em>` : ''}</div>${a.mult > 1 ? `<div class="ax">${BURST_SVG('x' + a.mult)}</div>` : ''}${pw}</div>`;
  }
  function build(s) {
    const ph = s.phase, a = s.arc;
    if (!a || !a.len) { root.innerHTML = ''; return; }
    const game = ph === 'play' ? s.gameId : '';
    const k = `${ph}:${game}:${a.slot}:${a.act}:${JSON.stringify(a.cur || {})}:${(a.powers || []).length}:${a.log.length}`;
    if (k === key) return; key = k;
    root.className = `p-${ph}${game ? ' g-' + game : ''}`;
    if (ph === 'intro') {
      const rx = s.data.remix;
      root.innerHTML = chip(s, true) + (rx ? `<div class="astamp"><i>${REMIX_SVG('#FF2E88')}</i><small>REMIX!</small><b>${esc(rx.name)}</b><span>${esc(rx.line)}</span></div>` : '');
      if (rx) setTimeout(() => { ctx.sound.play('stamp'); ctx.fx.burst(1660, 230, { n: 60, colors: ['#FF2E88', '#FFE600', '#fff'], speed: 700, shape: 'spark' }); }, 1300);
    } else if (ph === 'play') root.innerHTML = chip(s, false);
    else if (ph === 'results') root.innerHTML = chip(s, false);
    else if (ph === 'scoreboard') root.innerHTML = `<div class="astripwrap sb">${stripHTML(s, { compact: true })}</div>`;
    else root.innerHTML = '';
  }
  function showSurge(m) {
    if (surge && surge._ends === m.ends) return; // the event and the state both announce the same surge
    const st = ctx.S?.game || {}, tm = (st.teams || [])[m.team] || { name: m.team ? 'BLAZE' : 'VOLT', color: m.team ? '#FF2E88' : '#00E5FF' };
    clearSurge();
    surge = h(`<div class="asurge s${m.team}" style="--tc:${tm.color}"><svg viewBox="0 0 60 100"><path d="M38 2 L8 56 L28 56 L18 98 L54 38 L32 38 L44 2 Z" fill="#FFE600" stroke="#140a2e" stroke-width="5" stroke-linejoin="round"/></svg><div><small>POWER SURGE</small><b>${esc(tm.name)} x${m.x || 3}</b><i class="bar"><u></u></i></div></div>`);
    surge._ends = m.ends; root.appendChild(surge);
    const dur = Math.max(300, (m.ends || 0) - ctx.now());
    surge.querySelector('.bar u').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: dur, fill: 'forwards' });
    ctx.sound.play('power'); ctx.sound.play('buzz'); ctx.fx.shake(10, 0.3);
    const x = m.team ? 1440 : 480; ctx.fx.burst(x, 300, { n: 60, colors: ['#FFE600', tm.color, '#fff'], speed: 800, shape: 'spark' }); ctx.fx.ring(x, 300, tm.color, 380, 0.6, 12);
    surge._t = setTimeout(clearSurge, dur + 200);
  }
  function clearSurge() { if (!surge) return; clearTimeout(surge._t); const s2 = surge; surge = null; s2.classList.add('out'); setTimeout(() => s2.remove(), 400); }
  return {
    update(s) {
      try { build(s); } catch (e) { console.error(e); }
      // The state carries the surge too, so a TV that reloads (or misses the event) still shows it.
      const sg = s.phase === 'play' && s.game && s.game.surge;
      if (sg && sg.ends - ctx.now() > 300) showSurge({ team: sg.team, ends: sg.ends, x: s.game.surgeX || 3 });
      else if (surge) clearSurge();
    },
    onEv(m) { if (m.k === 'surge') showSurge(m); else if (m.k === 'surgeEnd' || m.k === 'round') clearSurge(); },
  };
}
