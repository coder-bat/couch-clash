// Couch Clash phone controller: join, lobby, host controls and the four game pads.
import { connect } from './common/net.js';
import { sound } from './common/audio.js';
import { avatarSVG, COLORS, CRITTERS } from './common/avatars.js';
import { GAMES, ORDER, ICON, INK, BRUSH, REACTS, DOGS, drawDog, EMOTES } from './common/meta.js';
import { fx, shake, countUp, speedo } from './phone-fx.js';
import { CROWN_SVG, CREST } from './common/crown.js';
import { eyesUpPad, cue } from './eyesup.js';
import { GAVEL_SVG, jarSVG, SLIP_SVG } from './common/court.js';
import { MOLE_SVG, SHADES_SVG } from './common/mole.js';
import { ACT as ARC_ACT, POWER as ARC_POWER, BURST_SVG, REMIX_SVG, ROCKET_SVG, PICKPOCKET_SVG, gameIcon } from './common/arc.js';
import { trophySVG, AWARD_COL, REEL_SVG } from './common/awards.js';
import { HS_REACTS, HS_HECKLES, chairBack, chairFront, PADLOCK, LAMP, hsStyles } from './common/hotseat.js';

const $ = (s, r = document) => r.querySelector(s);
const root = $('#root');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const qs = new URLSearchParams(location.search);
const store = { get(k) { try { return localStorage.getItem('cc_' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('cc_' + k, v); } catch {} } };
let pid = store.get('pid'); if (!pid) { pid = 'p' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36); store.set('pid', pid); }
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };

let S = null, joined = false, wantJoin = false, err = '', curKey = '', cur = null, menuOpen = false;
const prof = { code: (qs.get('c') || store.get('code') || '').toUpperCase().slice(0, 4), name: store.get('name') || '', avatar: +(store.get('avatar') ?? Math.floor(Math.random() * 16)) };
// Auto-rejoin when this phone was already in this room (e.g. after the screen locked).
if (prof.name && prof.code && (!qs.get('c') || qs.get('c').toUpperCase() === store.get('code'))) wantJoin = true;

const net = connect(onMsg, (st) => $('#pconn').classList.toggle('on', st !== 'open' && joined));
net.hello = () => (wantJoin ? { t: 'hello', role: 'phone', pid, code: prof.code, name: prof.name, avatar: prof.avatar, color: prof.avatar } : null);
const send = (o) => net.send(o);
const input = (o) => send({ t: 'in', ...o });
const host = (a, extra = {}) => { send({ t: 'host', a, ...extra }); sound.play('select'); };

function onMsg(m) {
  if (m.t === 'err') { joined = false; wantJoin = false; err = m.k === 'code' ? 'That code doesn’t match the TV. Check the letters on screen.' : m.k === 'full' ? 'This room is full (16 players).' : 'Couldn’t join.'; S = null; render(); return; }
  if (m.t === 'state') {
    const first = !joined; S = m.s; joined = true;
    if (S.phase !== 'play') scribbleTyping = false; // typing mode lasts one game
    if (first) { store.set('code', prof.code); store.set('name', S.me.name); store.set('avatar', S.me.avatar); if (S.phase === 'lobby') setTimeout(() => { fx.confetti(70); fx.pop('YOU’RE IN!', fx.w / 2, fx.h * 0.3, '#B6FF00', 44); sound.play('join'); buzz([30, 40, 30]); }, 60); }
    document.body.style.setProperty('--me', COLORS[S.me.color % 16]);
    document.body.style.setProperty('--me2', COLORS[S.me.color % 16] + '55');
    render(); return;
  }
  if (m.t === 'ev') globalEv(m);
  if (m.t === 'ev' || m.t === 'g') cur?.event?.(m);
}
const meCol = () => (S ? COLORS[S.me.color % 16] : COLORS[prof.avatar % 16]);
// Events that should land no matter which screen is up (the screen may already have moved on).
function globalEv(m) {
  if (betEv(m)) return;
  if (m.k === 'cue') cue(m.c, flash);
  else if (m.k === 'passed') {
    flash('#b6ff00', 420); fx.pop((m.answer || 'NAILED IT').toUpperCase(), fx.w / 2, fx.h * 0.2, '#B6FF00', 40);
    fx.burst(fx.w / 2, fx.h * 0.2, { n: 26, colors: ['#B6FF00', '#fff', '#00FFA3'], speed: 600 });
    sound.play('ding'); buzz(30);
  } else if (m.k === 'thrown') {
    const f = document.createElement('div'); f.className = 'fly'; f.innerHTML = BOMB; document.body.appendChild(f);
    f.animate([{ transform: 'translateY(0) scale(1) rotate(0)', opacity: 1 }, { transform: 'translateY(-70vh) scale(.4) rotate(540deg)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.5,0,.8,.4)' }).onfinish = () => f.remove();
    fx.pop(m.revenge ? 'REVENGE!' : `TO ${String(m.to || '').toUpperCase()}!`, fx.w / 2, fx.h * 0.42, m.revenge ? '#FF2E88' : '#B6FF00', m.revenge ? 58 : 36, 1.3);
    if (m.revenge) { fx.confetti(60, ['#FF2E88', '#FFE600', '#fff']); sound.play('stamp'); }
    sound.play('pass'); buzz(m.revenge ? [40, 30, 90] : 30);
  } else if (m.k === 'incoming') {
    flash('#ff4d4d', 500); shake(root, 14, 420); buzz([120, 40, 120]);
    if (m.from) setTimeout(() => fx.pop(m.revenge ? `${String(m.from).toUpperCase()}’S REVENGE` : `FROM ${String(m.from).toUpperCase()}`, fx.w / 2, fx.h * 0.16, '#FF8A00', 26, 1.4), 120);
  } else if (m.k === 'gotSnipped') {
    shake(root, 10, 300); buzz([30, 20, 30]); sound.play('trip');
    fx.pop(`SNIP! -1s`, fx.w / 2, fx.h * 0.1, '#E8F4FF', 30, 1.2); if (m.from) setTimeout(() => fx.pop(`FROM ${String(m.from).toUpperCase()}`, fx.w / 2, fx.h * 0.16, '#FF2E88', 18, 1.2), 100);
  } else if (m.k === 'picked') {
    const t = S?.game?.teams?.[m.team] || { name: m.team ? 'BLAZE' : 'VOLT', color: m.team ? '#FF2E88' : '#00E5FF' };
    flash(t.color, 600); buzz([60, 40, 160]); sound.play('fanfare'); fx.confetti(110, [t.color, '#fff', '#FFE600']);
    fx.pop(m.last ? 'LAST BUT NOT LEAST!' : 'PICKED!', fx.w / 2, fx.h * 0.25, t.color, m.last ? 34 : 64, 1.6);
  } else if (m.k === 'boom') {
    flash('#ffffff', 900); shake(root, 22, 700); buzz(600); sound.play('boom');
    fx.burst(fx.w / 2, fx.h * 0.35, { n: 60, colors: ['#FFE600', '#FF8A00', '#FF2020', '#fff'], speed: 900, size: 5, life: 0.9 });
    fx.burst(fx.w / 2, fx.h * 0.35, { n: 26, colors: ['#2a2238', '#3a3050', '#4a3a5a'], speed: 300, size: 14, life: 1.2, g: -80, k: 'dot' });
  } else if (m.k === 'trip') {
    flash('#ff4d4d'); shake(root, 12, 380); buzz(150); sound.play('trip'); fx.pop('OOF!', fx.w / 2, fx.h * 0.4, '#FF4D4D', 52);
  } else if (m.k === 'finish') {
    flash('#b6ff00'); sound.play(m.place === 1 ? 'fanfare' : 'finish'); buzz([60, 40, 120]);
    fx.confetti(m.place <= 3 ? 110 : 50); fx.pop(m.place === 1 ? 'WINNER!' : `${ord(m.place)}!`, fx.w / 2, fx.h * 0.32, m.place === 1 ? '#FFE600' : '#B6FF00', 60, 1.6);
  } else if (m.k === 'correct') {
    flash('#b6ff00'); sound.play('ding'); buzz([60, 40, 120]); fx.confetti(90);
    fx.pop(`+${m.pts || ''}`, fx.w / 2, fx.h * 0.36, '#B6FF00', 64, 1.5); fx.fountain(fx.w / 2, fx.h * 0.7, 50);
    if (m.called) setTimeout(() => { fx.pop(`${String(m.called).toUpperCase()} HEARD YOU!`, fx.w / 2, fx.h * 0.22, '#FFE600', 28, 1.6); sound.play('stamp'); }, 250);
  } else if (m.k === 'fline') {
    if (m.how === 'done') { fx.pop('NICE LINE!', fx.w / 2, fx.h * 0.3, meCol(), 44, 1.2); fx.burst(fx.w / 2, fx.h * 0.3, { n: 30, colors: [meCol(), '#fff'], speed: 600 }); sound.play('coin'); buzz([30, 30, 60]); }
    else { fx.pop('TOO SLOW!', fx.w / 2, fx.h * 0.3, '#FF4D4D', 44, 1.2); sound.play('nope'); buzz(150); }
  } else if (m.k === 'fwon') {
    flash('#ffe600', 500); fx.confetti(110, ['#FFE600', '#FF2E88', '#B6FF00', '#fff']); sound.play('fanfare'); buzz([60, 40, 60, 40, 160]);
    fx.pop(`+${m.pts || ''}`, fx.w / 2, fx.h * 0.3, '#FFE600', 70, 1.8);
  }
}
// Every button press gets a spark burst in the player's colour and a tiny buzz.
let unlocked = false;
document.addEventListener('pointerdown', (e) => {
  if (!unlocked) { unlocked = true; sound.unlock(); }
  const b = e.target.closest('.btn:not(.mash), .gcard, .avgrid button, .reacts button, .pal button, .emotes button, .choices button, .sz, .dots');
  if (!b || b.disabled) return;
  const c = getComputedStyle(b).getPropertyValue('--c').trim() || getComputedStyle(b).getPropertyValue('--bc').trim() || meCol();
  fx.burst(e.clientX, e.clientY, { n: 10, colors: [c, '#fff'], speed: 320, size: 2.5, life: 0.35 });
  buzz(8);
}, { capture: true, passive: true });
// Emotes: tap one and it pops up over your critter on the TV.
let emoteAt = 0;
document.addEventListener('click', (e) => {
  const b = e.target.closest('.emotes button'); if (!b) return;
  const now = Date.now(); if (now - emoteAt < 900) return; emoteAt = now;
  const i = +b.dataset.e; send({ t: 'emote', e: i }); sound.play('pop');
  const r = b.getBoundingClientRect(); fx.pop(EMOTES[i][0], r.left + r.width / 2, r.top - 10, EMOTES[i][1], 26, 0.9);
  const all = b.parentElement.querySelectorAll('button'); all.forEach((x) => x.classList.add('cool')); setTimeout(() => all.forEach((x) => x.classList.remove('cool')), 900);
});
const emoteBar = (label = 'SHOUT AT THE TV') => `<div class="elabel">${label}</div><div class="emotes">${EMOTES.map(([w, c], i) => `<button data-e="${i}" style="--c:${c}">${w}</button>`).join('')}</div>`;
// The night's leader wears the crown; everyone else sees what beating them is worth.
function crownCard(s) {
  const c = s.data?.crown; if (!c) return '';
  return c.me ? `<div class="crowncard mine"><i>${CROWN_SVG}</i><div><b>YOU WEAR THE CROWN</b><span>Whoever beats you in a game takes ${c.bounty} of your points.</span></div></div>`
    : `<div class="crowncard"><i>${CROWN_SVG}</i><div><b>${esc(c.name)} HAS THE CROWN</b><span>Win a game they play in and steal ${c.bounty} points.</span></div></div>`;
}
const stars = (n) => (n ? `<span class="stars">${'<i></i>'.repeat(Math.min(n, 6))}</span>` : '');
function nightLine(s) {
  if (!s.night || s.night < 2) return '';
  const champ = s.me.score === 0 && s.phase === 'lobby';
  return `<div class="nightline"><b>NIGHT ${s.night}</b>${stars(s.me.series)}<span>${s.me.series ? `${s.me.series} night${s.me.series > 1 ? 's' : ''} won` : 'No nights won yet'}${s.phase === 'lobby' ? (champ ? ' · champ starts from zero' : ' · head start +' + s.me.score) : ''}</span></div>`;
}
// Count-down timers go red and pulse for the last ten seconds.
function setTimer(el, secs) {
  if (!el) return; const t = String(secs);
  if (el.textContent !== t) { el.textContent = t; if (secs > 0 && secs <= 5 && el._last !== secs) buzz(12); el._last = secs; }
  el.classList.toggle('hot', secs > 0 && secs <= 10);
}

function flash(col, ms = 350) { const f = $('#flash'); f.style.background = col; f.animate([{ opacity: 0.7 }, { opacity: 0 }], { duration: ms }); }
const left = (ends) => (ends ? Math.max(0, Math.ceil((ends - net.now()) / 1000)) : 0);
const av = (i, c, size) => `<span class="av" style="width:${size}px;height:${size}px">${avatarSVG(i, COLORS[c % 16])}</span>`;

// ------------------------------------------------------------ views
function keyOf(s) {
  if (!joined || !s) return 'join';
  if (s.phase === 'play') {
    if (!s.inGame || !s.game) {
      // Not in this game's roster: Tug Wars gives the gallery a side to cheer for.
      if (s.gameId === 'tug' && s.gallery) { const gl = s.gallery; return ['moleVote', 'moleReveal'].includes(gl.sub) ? 'tugfan:mole' : `tugfan:${gl.fan}`; }
      if (s.gameId === 'quickdraw' && s.gallery) return qdKey(s.gallery);
      if (s.gameId === 'freeze' && s.gallery) return 'freeze:crew';
      if (s.gameId === 'hotseat' && s.gallery) return `hsfan:${s.gallery.turn}`;
      return 'spectate';
    }
    const g = s.game;
    if (s.gameId === 'scribble') return `scribble:${g.round}:${g.sub}:${g.role}:${g.got ? 1 : 0}${g.vk ? ':' + g.vk : ''}`;
    if (s.gameId === 'tug') return `tug:${g.round}:${g.sub}${g.draft ? `:${g.draft.role}:${g.draft.myTurn ? 1 : 0}:${g.team}` : ''}`;
    if (s.gameId === 'zoomies') return `zoomies:${g.race}:${g.sub}`;
    if (s.gameId === 'quickdraw') return qdKey(g);
    if (s.gameId === 'freeze') return g.alive ? (g.sub === 'done' ? 'freeze:win' : 'freeze:pad') : 'freeze:crew';
    if (s.gameId === 'hotseat') return hsKey(s);
    if (s.gameId === 'boom') return `boom:${g.round}:${g.sub}:${g.alive ? 1 : 0}:${g.holding ? 'h' + g.holding.label + g.holding.swapped + (g.holding.aim ? 'aim' : '') : ''}:${g.judge && !g.holding ? 'j' + g.judge.bomb + ':' + g.judge.win : ''}`;
  }
  if (s.phase === 'court') { const c = s.data.court || {}; return `court:${c.step}:${c.voted ? 1 : 0}:${s.isHost ? 'h' : ''}:${c.q}`; }
  if (s.phase === 'reel') return `reel:${s.isHost ? 'h' : ''}`;
  return `${s.phase}:${s.isHost ? 'h' : ''}:${s.phase === 'intro' || s.phase === 'results' ? s.data.game : ''}`;
}
function render() {
  const k = keyOf(S);
  if (k !== curKey) {
    try { cur?.exit?.(); } catch {}
    document.body.classList.remove('fast'); $('#vig').className = 'vig';
    curKey = k; menuOpen = false;
    root.innerHTML = '';
    const v = pickView(S);
    cur = v;
    const el = document.createElement('div'); el.className = 'scr' + (v.cls ? ' ' + v.cls : '');
    root.appendChild(el); v.build(el, S); arcDecor(el, S);
    const hm = !!(S && S.isHost && S.phase !== 'lobby');
    root.classList.toggle('hostm', hm);
    if (hm) addMenu();
  }
  cur?.update?.(S);
  arcLive(S);
  betLayer(S);
}
function addMenu() {
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<button class="dots">•••</button>`;
  m.firstChild.onclick = () => {
    const p = m.querySelector('.pop'); if (p) { p.remove(); return; }
    const pop = document.createElement('div'); pop.className = 'pop';
    pop.innerHTML = `${S.phase === 'play' ? '<button class="btn sm" data-a="end" style="--bc:#ff8a00">End this game</button>' : ''}<button class="btn sm ghost" data-a="lobby">Back to lobby</button>`;
    pop.onclick = (e) => { const a = e.target.dataset.a; if (!a) return; if (a === 'lobby' && !confirm('Go back to the lobby? Scores stay.')) return; host(a); pop.remove(); };
    m.appendChild(pop);
  };
  root.appendChild(m);
}
function pickView(s) {
  const k = keyOf(s);
  if (k === 'join') return viewJoin();
  if (k === 'spectate') return viewSpectate();
  if (k.startsWith('tugfan:')) return viewTugFan(s);
  if (k.startsWith('quickdraw:')) return viewQuickdraw(s);
  if (k.startsWith('freeze:')) return viewFreeze(s);
  if (k.startsWith('hsfan:')) return viewHsFan(s);
  if (s.phase === 'lobby') return viewLobby();
  if (s.phase === 'select') return s.data && s.data.vote ? viewVote() : viewSelect();
  if (s.phase === 'intro') return viewIntro();
  if (s.phase === 'results') return viewResults();
  if (s.phase === 'court') return viewCourt(s);
  if (s.phase === 'scoreboard') return viewBoard();
  if (s.phase === 'reel') return viewReel();
  if (s.phase === 'final') return viewFinal();
  if (s.phase === 'play') return ({ scribble: viewScribble, tug: viewTug, zoomies: viewZoomies, boom: viewBoom, quickdraw: viewQuickdraw, freeze: viewFreeze, hotseat: viewHotSeat })[s.gameId](s);
  return viewInfo('…', '');
}
// Late joiners are not stuck staring at a wait screen: they cheer the TV like everyone else.
function viewSpectate() {
  return { build(el) { el.classList.add('center'); el.innerHTML = `<div class="hx">WATCH THE TV</div><div class="sub">This game started before you joined. You’re in for the next one. Until then, make some noise:</div>${emoteBar('CHEER FROM THE COUCH')}`; } };
}
function viewInfo(title, text) { return { build(el) { el.classList.add('center'); el.innerHTML = `<div class="hx">${esc(title)}</div><div class="sub">${esc(text)}</div>`; } }; }

// ---- join
function viewJoin() {
  return {
    build(el) {
      el.style.overflowY = 'auto';
      el.innerHTML = `<div class="logo"><b>COUCH</b><i>CLASH</i></div>
        <div><label>ROOM CODE (ON THE TV)</label><input class="t code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(prof.code)}"></div>
        <div><label>YOUR NAME</label><input class="t name" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="NAME" value="${esc(prof.name)}"></div>
        <div><label>PICK YOUR CRITTER</label><div class="critname"></div><div class="avgrid">${CRITTERS.map((n, i) => `<button data-i="${i}" style="--c:${COLORS[i]}">${avatarSVG(i, COLORS[i])}</button>`).join('')}</div></div>
        <div class="sub err" style="color:#ff8080;min-height:20px">${esc(err)}</div>
        <button class="btn go">JOIN THE ARCADE</button>`;
      const pickAv = (i) => { prof.avatar = i; el.querySelector('.critname').textContent = CRITTERS[i]; el.querySelectorAll('.avgrid button').forEach((b) => b.classList.toggle('on', +b.dataset.i === i)); document.body.style.setProperty('--me', COLORS[i]); document.body.style.setProperty('--me2', COLORS[i] + '55'); };
      pickAv(prof.avatar);
      el.querySelector('.avgrid').onclick = (e) => { const b = e.target.closest('button'); if (b) { pickAv(+b.dataset.i); sound.unlock(); sound.play('tap'); const r = b.getBoundingClientRect(); fx.ring(r.left + r.width / 2, r.top + r.height / 2, COLORS[+b.dataset.i], 60); } };
      const code = el.querySelector('.code'), name = el.querySelector('.name');
      code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); };
      name.oninput = () => { name.value = name.value.toUpperCase().replace(/[^A-Z0-9 .'!?-]/g, '').slice(0, 12); };
      el.querySelector('.go').onclick = () => {
        sound.unlock();
        prof.code = code.value.trim(); prof.name = name.value.trim();
        if (prof.code.length !== 4) { err = 'Enter the 4-letter code from the TV.'; el.querySelector('.err').textContent = err; code.classList.add('shake'); setTimeout(() => code.classList.remove('shake'), 400); return; }
        if (!prof.name) { err = 'Pop your name in.'; el.querySelector('.err').textContent = err; name.focus(); return; }
        err = ''; wantJoin = true; store.set('name', prof.name); store.set('avatar', prof.avatar);
        el.querySelector('.go').textContent = 'JOINING…';
        send(net.hello()); sound.play('coin');
        setTimeout(() => { if (!joined && !err) { el.querySelector('.go').textContent = 'JOIN THE ARCADE'; el.querySelector('.err').textContent = net.open ? 'No answer from the TV. Try again?' : 'Can’t reach the arcade. Are you on the house Wi-Fi?'; } }, 4000);
      };
    },
  };
}

// ---- lobby
function viewLobby() {
  return {
    build(el, s) {
      el.classList.add('center');
      el.innerHTML = `<div class="sub" style="font-family:Bungee;letter-spacing:.15em;color:#b6ff00">YOU’RE IN!</div>
        <div class="me"><span class="av mine"></span><div class="nm"></div></div>
        <div class="sub">Look at the TV. Tap your critter to change it.</div>${nightLine(s)}
        <div class="avgrid" style="display:none;width:100%"></div>
        <div class="hostbox" style="width:100%"></div><div class="housebox" style="width:100%"></div>${emoteBar()}`;
      el.classList.add('lobbyv');
      this.house = housePanel(el.querySelector('.housebox'));
      el.querySelector('.mine').onclick = () => {
        const g = el.querySelector('.avgrid'); const open = g.style.display === 'none';
        g.style.display = open ? 'grid' : 'none';
        if (open) g.innerHTML = CRITTERS.map((n, i) => `<button data-i="${i}" class="${S.taken.avatar.includes(i) ? 'taken' : ''}${S.me.avatar === i ? ' on' : ''}" style="--c:${COLORS[S.me.color % 16]}">${avatarSVG(i, COLORS[S.me.color % 16])}</button>`).join('');
      };
      el.querySelector('.avgrid').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.classList.contains('taken')) return; send({ t: 'profile', avatar: +b.dataset.i }); store.set('avatar', +b.dataset.i); el.querySelector('.avgrid').style.display = 'none'; sound.play('pop'); const r = el.querySelector('.mine').getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 24, colors: [meCol(), '#fff'], speed: 500 }); };
      this.el = el;
    },
    event(m) { this.house?.event(m); },
    update(s) {
      this.house?.update(s);
      const el = this.el; const k = s.me.avatar + ':' + s.me.color + s.me.name;
      if (this.k !== k) { if (this.k) el.querySelector('.mine').animate([{ transform: 'scale(.6) rotate(-20deg)' }, { transform: 'scale(1.15) rotate(8deg)' }, { transform: 'none' }], { duration: 450, easing: 'ease-out' }); this.k = k; el.querySelector('.mine').innerHTML = avatarSVG(s.me.avatar, COLORS[s.me.color % 16]); el.querySelector('.nm').textContent = s.me.name; }
      const hb = el.querySelector('.hostbox');
      const hk = `${s.isHost}:${s.count}:${s.bots}`;
      if (this.hk === hk) return; this.hk = hk;
      if (!s.isHost) { hb.innerHTML = `<div class="card sub">${s.count} player${s.count === 1 ? '' : 's'} in. The host starts the games.</div>`; return; }
      hb.innerHTML = `<div class="card" style="display:grid;gap:12px">
        <div class="row"><span class="pill" style="background:#ffe600;color:#0b0620">YOU’RE THE HOST</span><span class="spacer"></span><span class="sub">${s.count} in</span></div>
        <button class="btn start" ${s.count < 2 ? 'disabled' : ''}>START THE GAMES</button>
        <div class="row"><span class="sub muted" style="font-size:14px">Practice bots</span><span class="spacer"></span><button class="btn sm ghost bm">−</button><span class="pill">${s.bots}</span><button class="btn sm ghost bp">+</button></div></div>`;
      hb.querySelector('.start').onclick = () => host('start');
      hb.querySelector('.bm').onclick = () => host('bots', { n: Math.max(0, s.bots - 1) });
      hb.querySelector('.bp').onclick = () => host('bots', { n: s.bots + 1 });
    },
  };
}

// ---- select
function viewSelect() {
  return {
    build(el, s) {
      if (!s.isHost) { el.classList.add('center'); el.innerHTML = `<div class="hx">PICKING A GAME</div><div class="sub">The host is choosing on their phone. Eyes on the TV!</div><div class="me"><span class="av">${avatarSVG(s.me.avatar, COLORS[s.me.color % 16])}</span></div><div class="pill">YOUR SCORE ${s.me.score}</div>${crownCard(s)}<div class="housebox" style="width:100%"></div>${emoteBar()}`; el.classList.add('lobbyv'); this.house = housePanel(el.querySelector('.housebox')); this.house.update(s); return; }
      el.style.overflowY = 'auto';
      el.innerHTML = `<div class="h">PICK THE NEXT GAME</div><div class="games">${ORDER.map((id) => { const g = GAMES[id]; return `<button class="gcard ${s.played.includes(id) ? 'done' : ''}" data-g="${id}" style="--c1:${g.c1}"><b>${g.name}</b><span>${esc(g.tag)}</span></button>`; }).join('')}</div>
        ${s.played.length ? '<button class="btn ghost fin">CROWN THE CHAMPION</button>' : ''}`;
      el.querySelector('.games').onclick = (e) => { const b = e.target.closest('.gcard'); if (b) host('pick', { game: b.dataset.g }); };
      const f = el.querySelector('.fin'); if (f) f.onclick = () => host('final');
    },
    update(s) { this.house?.update(s); },
    event(m) { this.house?.event(m); },
  };
}

// ------------------------------------------------------------ THE NIGHT'S ARC (drop 3)
// The room votes the next game: two huge buttons, the act marker, the finale power card and the host's
// override tools. arcDecor() adds the act pill / remix card / power card to intros, results and standings.
const arcPill = (a) => { if (!a) return ''; const A = ARC_ACT[a.act]; return `<div class="arcpill" style="--a1:${A.c1};--a2:${A.c2}"><i>${A.icon(A.c1)}</i><span><b>${A.name}</b><small>GAME ${a.slot + 1} OF ${a.len}</small></span>${a.mult > 1 ? `<em>${BURST_SVG('x' + a.mult)}</em>` : ''}</div>`; };
function powerCard(a) {
  const P = a && a.power ? ARC_POWER[a.power] : null; if (!P) return '';
  return `<div class="arcpow" style="--pc:${P.c}"><i>${P.icon(P.c)}</i><div><small>YOUR FINALE POWER</small><b>${P.name}</b><span>${esc(P.line(a.rules || {}, a.leader))}</span></div></div>`;
}
function remixCard(rx, c = '#FF2E88') {
  if (!rx) return '';
  return `<div class="arcrx"><i>${REMIX_SVG(c)}</i><div><small>REMIX</small><b>${esc(rx.name)}</b><span>${esc(rx.line)}</span></div></div>`;
}
function arcDecor(el, s) {
  const a = s && s.arc; if (!a || !el) return;
  if (!['intro', 'results', 'scoreboard'].includes(s.phase)) return;
  const box = document.createElement('div'); box.className = 'arcdeco';
  const rx = s.phase === 'intro' ? s.data.remix : s.phase === 'results' && s.data.arc ? s.data.arc.remix : null;
  let html = arcPill(a);
  if (s.phase === 'intro' && rx) html += remixCard(rx, (GAMES[s.data.game] || {}).c1);
  if (a.act === 'finale' && s.phase !== 'results') html += powerCard(a);
  if (s.phase === 'results' && s.data.arc && s.data.mine) {
    const d = s.data.arc, me = s.me.id;
    if ((d.rockets || []).includes(me)) html += `<div class="arcnote" style="--pc:#FF8A00"><i>${ROCKET_SVG()}</i>ROCKET! x${a.rules?.rocket || 3} points</div>`;
    for (const t of d.steals || []) { if (t.to === me) html += `<div class="arcnote" style="--pc:#B6FF00"><i>${PICKPOCKET_SVG()}</i>PICKPOCKET! +${t.pts}</div>`; if (t.from === me) html += `<div class="arcnote bad" style="--pc:#FF4D4D"><i>${PICKPOCKET_SVG('#FF4D4D')}</i>PICKPOCKETED! −${t.pts}</div>`; }
  }
  box.innerHTML = html; el.prepend(box);
}
// Scribble's ONE CRAYON remix: the artist gets black only (the server forces it too).
function remixDrawPad(el, g) {
  if (g.remix !== 'crayon') return;
  const b = el.querySelector('.pal button[data-c="0"]'); if (b) b.click();
  const pal = el.querySelector('.pal'); if (pal) pal.outerHTML = `<div class="crayon"><i></i>ONE CRAYON REMIX: BLACK ONLY</div>`;
}
// Tug Wars POWER SURGE remix: while lightning is on your team, the whole phone crackles (TAP NOW!).
function arcLive(s) {
  const on = !!(s && s.phase === 'play' && s.game && s.game.surge && s.game.surge > net.now());
  if (on === document.body.classList.contains('arcsurge')) return;
  document.body.classList.toggle('arcsurge', on);
  if (on) { buzz([50, 40, 50]); sound.play('power'); fx.pop('POWER SURGE! TAP!', fx.w / 2, fx.h * 0.16, '#FFE600', 34, 1.2); }
}
function viewVote() {
  let el, built = '', lastStep = '', mine = null, sentAt = 0, revT = 0, pickOpen = false;
  const v = () => S.data.vote;
  function optBtn(o, i) {
    const g = GAMES[o.game] || { name: o.game, c1: '#fff', c2: '#aaa', tag: '' };
    return `<button class="vbtn" data-i="${i}" style="--c1:${g.c1};--c2:${g.c2}">
      <span class="vic">${gameIcon(o.game, g.c1)}</span>
      <span class="vtx"><b>${esc(g.name)}</b>${o.remix ? `<em><i>${REMIX_SVG(g.c1)}</i>REMIX · ${esc(o.remix.name)}</em>` : `<span>${esc(g.tag)}</span>`}</span>
      <span class="vcnt">0</span><span class="vmine">MY VOTE</span><span class="vwin">PICKED!</span></button>`;
  }
  function hostTools(s) {
    if (!s.isHost) return '';
    return `<div class="vhost"><div class="row"><button class="btn sm vgo" style="--bc:#B6FF00">GO NOW</button><button class="btn sm ghost vpick">PICK MYSELF</button></div>
      <div class="games vlist" style="display:none">${ORDER.map((id) => { const g = GAMES[id]; return `<button class="gcard ${s.played.includes(id) ? 'done' : ''}" data-g="${id}" style="--c1:${g.c1}"><b>${g.name}</b><span>${esc(g.tag)}</span></button>`; }).join('')}</div>
      ${s.played.length ? '<button class="btn ghost sm vfin">CROWN THE CHAMPION NOW</button>' : ''}</div>`;
  }
  function build(s) {
    const vo = v(), a = s.arc, A = ARC_ACT[a.act], k = `${vo.opts.map((o) => o.game + (o.remix ? o.remix.id : '')).join('|')}:${s.isHost}`;
    built = k; lastStep = '';
    el.innerHTML = `${arcPill(a)}
      <div class="vsplash" style="--a1:${A.c1};--a2:${A.c2}"><i>${A.icon(A.c1)}</i><small>${A.n}</small><b>${A.name}</b><span>${esc(A.line)}</span></div>
      ${a.act === 'finale' ? powerCard(a) : ''}
      <div class="vhead"><span class="vq">${vo.opts.length > 1 ? 'VOTE THE NEXT GAME' : 'UP NEXT'}</span><span class="timer t"></span></div>
      <div class="vbtns${vo.opts.length < 2 ? ' one' : ''}">${vo.opts.map(optBtn).join('')}</div>
      <div class="vdrum"><i></i><b>DRUMROLL…</b><span>Eyes on the TV</span></div>
      ${hostTools(s)}`;
    el.querySelector('.vbtns').onclick = (e) => {
      const b = e.target.closest('.vbtn'); if (!b || v().step !== 'vote') return;
      const i = +b.dataset.i, now = Date.now(); if (i === mine || now - sentAt < 320) return;
      sentAt = now; mine = i; send({ t: 'vote', i }); paint(S);
      const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 30, colors: [getComputedStyle(b).getPropertyValue('--c1').trim(), '#fff'], speed: 600 });
      sound.play('coin'); buzz(30); b.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    };
    const q = (c) => el.querySelector(c);
    if (q('.vgo')) q('.vgo').onclick = () => host('next');
    if (q('.vpick')) q('.vpick').onclick = () => { pickOpen = !pickOpen; q('.vlist').style.display = pickOpen ? 'grid' : 'none'; q('.vpick').textContent = pickOpen ? 'CLOSE' : 'PICK MYSELF'; };
    if (q('.vlist')) q('.vlist').onclick = (e) => { const b = e.target.closest('.gcard'); if (b) host('pick', { game: b.dataset.g }); };
    if (q('.vfin')) q('.vfin').onclick = () => { if (confirm('End the night now and crown the champion?')) host('final'); };
  }
  function paint(s) {
    const vo = v(); if (!vo) return;
    if (vo.mine != null && Date.now() - sentAt > 1500) mine = vo.mine;
    el.dataset.step = vo.step;
    el.classList.toggle('actcard', vo.step === 'wait' && !!vo.actCard);
    const btns = el.querySelectorAll('.vbtn');
    btns.forEach((b, i) => {
      b.classList.toggle('mine', mine === i);
      b.classList.toggle('win', vo.step === 'reveal' && vo.winner === i && el.classList.contains('shown'));
      b.classList.toggle('lose', vo.step === 'reveal' && vo.winner !== i && el.classList.contains('shown'));
      const c = b.querySelector('.vcnt'), n = String(vo.counts[i] || 0); if (c.textContent !== n) { c.textContent = n; c.animate([{ transform: 'scale(1.6)' }, { transform: 'none' }], { duration: 300 }); }
    });
    const t = el.querySelector('.t');
    if (vo.step === 'wait') t.textContent = `OPENS IN ${left(vo.opens)}`;
    else if (vo.step === 'vote') setTimer(t, left(vo.ends));
    else t.textContent = '';
    el.querySelector('.vq').textContent = vo.step === 'wait' ? 'GET READY' : vo.step === 'reveal' ? (el.classList.contains('shown') ? 'THE ROOM PICKED' : 'AND THE ROOM PICKED…') : vo.opts.length > 1 ? (mine == null ? 'TAP ONE!' : 'CHANGE IT ANY TIME') : 'UP NEXT';
  }
  function step(s) {
    const vo = v(); if (!vo || vo.step === lastStep) return; const prev = lastStep; lastStep = vo.step;
    if (vo.step === 'wait' && vo.actCard) { sound.play('drumroll'); buzz([30, 60, 30]); }
    if (vo.step === 'vote' && prev) { sound.play('go'); buzz(60); el.querySelectorAll('.vbtn').forEach((b, i) => b.animate([{ transform: `translateX(${i ? 40 : -40}px) scale(.8)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 90, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards' })); }
    if (vo.step === 'reveal') {
      el.classList.remove('shown'); clearTimeout(revT);
      const hold = vo.opts.length > 1 ? 2300 : 300;
      revT = setTimeout(() => {
        el.classList.add('shown'); paint(S);
        const won = mine === vo.winner, w = el.querySelectorAll('.vbtn')[vo.winner];
        if (w) { const r = w.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 50, colors: [getComputedStyle(w).getPropertyValue('--c1').trim(), '#fff', '#FFE600'], speed: 800 }); }
        if (vo.opts.length > 1 && mine != null) { fx.pop(won ? 'YOUR PICK!' : 'OUTVOTED!', fx.w / 2, fx.h * 0.22, won ? '#B6FF00' : '#FF6B6B', 40, 1.2); sound.play(won ? 'cheer' : 'nope'); buzz(won ? [40, 30, 90] : 120); } else sound.play('ding');
      }, hold);
    }
  }
  return {
    cls: 'votev',
    build(e, s) { el = e; mine = null; build(s); step(s); paint(s); },
    update(s) {
      const vo = v(); if (!vo) return;
      const k = `${vo.opts.map((o) => o.game + (o.remix ? o.remix.id : '')).join('|')}:${s.isHost}`;
      if (k !== built) { build(s); const l = el.querySelector('.vlist'), pb = el.querySelector('.vpick'); if (pickOpen && l && pb) { l.style.display = 'grid'; pb.textContent = 'CLOSE'; } else pickOpen = false; }
      step(s); paint(s);
    },
    event(m) { if (m.k === 'avoteOpen') { mine = null; } },
    exit() { clearTimeout(revT); },
  };
}

// ---- intro
function viewIntro() {
  return {
    build(el, s) {
      const g = GAMES[s.data.game]; el.classList.add('center');
      document.body.style.setProperty('--me2', g.c1 + '55');
      el.innerHTML = `<div class="hx" style="color:#fff;text-shadow:0 0 14px ${g.c1},0 0 30px ${g.c2}">${g.lines.join('<br>')}</div>
        <div class="how card">${g.how.map(([ic, t], i) => `<div><span class="ic">${ICON[ic](i % 2 ? g.c2 : g.c1)}</span>${esc(t)}</div>`).join('')}</div>
        <div class="timer"></div>${s.isHost ? '<button class="btn sm ghost skip">SKIP INTRO</button>' : ''}${emoteBar('HYPE IT UP')}`;
      const sk = el.querySelector('.skip'); if (sk) sk.onclick = () => host('skip');
      this.el = el; sound.play('whoosh');
    },
    update(s) { const l = left(s.ends); this.el.querySelector('.timer').textContent = `STARTS IN ${l}`; if (l <= 3 && l > 0 && this.l !== l) { this.l = l; fx.pop(String(l), fx.w / 2, fx.h * 0.5, GAMES[s.data.game].c1, 120, 0.8); sound.play('beep'); buzz(40); } },
    exit() { document.body.style.setProperty('--me2', COLORS[S?.me?.color % 16 || 0] + '55'); },
  };
}

// ---- results / standings / final
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
const MEDAL = ['', '#FFE600', '#C9D6FF', '#FF9F5A'];
const medal = (r) => (r <= 3 ? `<span class="medal" style="background:${MEDAL[r]};box-shadow:0 0 18px ${MEDAL[r]}">${['', 'GOLD', 'SILVER', 'BRONZE'][r]}</span>` : '');
function rankIn(el) { el?.animate([{ transform: 'scale(2.6)', opacity: 0, filter: 'blur(8px)' }, { transform: 'scale(.92)', opacity: 1, filter: 'blur(0)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 650, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); setTimeout(() => sound.play('stamp'), 420); }
function celebrate(rank) {
  if (rank === 1) { sound.play('fanfare'); fx.confetti(140); setTimeout(() => fx.fountain(fx.w / 2, fx.h, 70), 500); }
  else if (rank <= 3) { sound.play('ding'); fx.confetti(70, [MEDAL[rank], '#fff', meCol()]); }
  else sound.play('ding');
}
function viewResults() {
  return {
    build(el, s) {
      el.classList.add('center'); const d = s.data, g = GAMES[d.game];
      el.innerHTML = `<div class="sub" style="font-family:Bungee;color:${g.c1}">${g.name}</div><div class="bigrank">${ord(d.rank)}</div><div class="sub">of ${d.of}</div>
        ${medal(d.rank)}<div class="hx" style="color:#b6ff00">+<span class="cu">0</span></div><div class="sub">${esc(d.mine?.note || '')}</div>
        ${d.bounty ? `<div class="bounty ${d.bounty.mine > 0 ? 'won' : d.bounty.mine < 0 ? 'lost' : ''}"><i>${CROWN_SVG}</i>${d.bounty.mine > 0 ? `BOUNTY! You took ${d.bounty.pts} off ${esc(d.bounty.from)}` : d.bounty.mine < 0 ? `${esc(d.bounty.to)} took ${d.bounty.pts} of your points` : `${esc(d.bounty.to)} stole ${d.bounty.pts} from ${esc(d.bounty.from)}`}</div>` : ''}
        ${s.isHost ? `<button class="btn next">${d.court ? 'TO THE COURT' : 'SHOW STANDINGS'}</button>` : `<div class="sub muted">${d.court ? 'Room court next: get ready to vote' : 'Standings coming up on the TV'}</div>`}${emoteBar()}`;
      const n = el.querySelector('.next'); if (n) n.onclick = () => host('next');
      rankIn(el.querySelector('.bigrank'));
      countUp(el.querySelector('.cu'), d.mine ? d.mine.pts : 0, 1100, 0, (k) => { if (k < 1 && Math.random() < 0.35) sound.play('tap'); });
      celebrate(d.rank);
      if (d.bounty?.mine > 0) setTimeout(() => { fx.pop('BOUNTY!', fx.w / 2, fx.h * 0.2, '#FFE600', 60, 1.6); sound.play('coin'); buzz([40, 40, 120]); }, 1300);
      if (d.bounty?.mine < 0) setTimeout(() => { shake(root, 10, 400); sound.play('nope'); buzz(200); }, 1300);
    },
  };
}
function viewBoard() {
  return {
    build(el, s) {
      el.classList.add('center'); const d = s.data;
      el.innerHTML = `<div class="sub" style="font-family:Bungee;letter-spacing:.15em">OVERALL</div><div class="bigrank">${ord(d.rank)}</div><div class="hx"><span class="cu">0</span> PTS</div>
        <div class="sub">${d.rank === 1 ? 'You’re leading. Don’t blow it.' : `${esc(d.leader)} is in front.`}</div>${d.courtWin ? `<div class="pill cwin"><i>${GAVEL_SVG}</i>+${d.courtWin} FROM THE ROOM COURT</div>` : ''}${crownCard(s)}
        ${s.isHost ? `<button class="btn next">${s.arc && s.arc.len ? (s.arc.slot + 1 >= s.arc.len ? 'CROWN THE CHAMPION' : 'NEXT GAME') : s.played.length >= ORDER.length ? 'CROWN THE CHAMPION' : 'NEXT GAME'}</button>` : ''}${emoteBar()}`;
      const n = el.querySelector('.next'); if (n) n.onclick = () => host('next');
      rankIn(el.querySelector('.bigrank')); countUp(el.querySelector('.cu'), s.me.score, 1300);
      if (d.rank === 1) { fx.confetti(60); buzz([40, 30, 40]); }
    },
  };
}
function viewFinal() {
  return {
    build(el, s) {
      el.classList.add('center'); const d = s.data;
      el.innerHTML = `${d.rank === 1 ? '<div class="hx" style="color:#ffe600;text-shadow:0 0 20px #ffe600">CHAMPION OF THE COUCH!</div>' : '<div class="sub" style="font-family:Bungee">FINAL STANDINGS</div>'}
        <div class="me"><span class="av">${avatarSVG(s.me.avatar, COLORS[s.me.color % 16])}</span></div>
        <div class="bigrank">${ord(d.rank)}</div>${medal(d.rank)}<div class="hx"><span class="cu">0</span> PTS</div>
        <div class="nightline"><b>NIGHT ${d.night || 1}</b>${stars(d.series)}<span>${d.series ? `${d.series} night${d.series > 1 ? 's' : ''} won` : 'No nights won yet'}</span></div>${myRecords(s)}
        ${s.isHost ? `<button class="btn again">RUN IT BACK</button><div class="sub muted" style="font-size:14px">Series wins are kept. Everyone but the champ starts the next night with a ${s.data.headStart || 100} point head start.</div><button class="btn ghost lob">BACK TO LOBBY</button>` : '<div class="sub muted">The host can run it back. Series wins carry over.</div>'}${emoteBar('SAY SOMETHING')}`;
      const a = el.querySelector('.again'); if (a) { a.onclick = () => host('again'); el.querySelector('.lob').onclick = () => host('lobby'); }
      rankIn(el.querySelector('.bigrank')); countUp(el.querySelector('.cu'), s.me.score, 1800);
      celebrate(d.rank);
      if ((d.records || []).length) setTimeout(() => { fx.pop('NEW RECORD!', fx.w / 2, fx.h * 0.18, '#FF2E88', 44, 1.8); sound.play('stamp'); buzz([40, 30, 40, 30, 120]); }, 2200);
      if (d.rank === 1) { buzz([80, 60, 80, 60, 200]); let n2 = 0; this.iv = setInterval(() => { fx.fountain(fx.w * (0.2 + Math.random() * 0.6), fx.h, 40); if (++n2 % 3 === 0) fx.confetti(40); if (n2 > 14) clearInterval(this.iv); }, 700); }
    },
    exit() { clearInterval(this.iv);
    },
  };
}

// ------------------------------------------------------------ HIGHLIGHT REEL + HALL OF FAME (drop 3)
// During the reel the phone stays quiet (eyes on the TV) until the TV hands you an award: then it flips
// into a shiny trophy card. The server says when each of your awards is revealed, on the shared clock.
function reelCard(a, big) {
  const c = AWARD_COL[a.key] || '#FFE600';
  return `<div class="pr-card${big ? ' big' : ''}" style="--k:${c}"><div class="pr-shine"></div><div class="pr-tro">${trophySVG(a.key)}</div><div class="pr-txt"><small>YOU WON</small><b>${esc(a.name)}</b><span>${esc(a.line)}</span></div></div>`;
}
function viewReel() {
  return {
    build(el, s) {
      el.classList.add('center', 'preel');
      el.innerHTML = `<div class="pr-bug"><i></i>HIGHLIGHT REEL</div><div class="pr-main"></div>
        ${s.isHost ? '<button class="btn sm ghost pr-skip">SKIP AHEAD</button>' : ''}${emoteBar('REACT TO THE REPLAY')}`;
      const sk = el.querySelector('.pr-skip'); if (sk) sk.onclick = () => host('next');
      this.el = el; this.shown = -1; this.wait = '';
      this.paint(s);
      this.iv = setInterval(() => this.paint(S), 250);
    },
    update(s) { this.paint(s); },
    paint(s) {
      if (!s || s.phase !== 'reel' || !this.el) return;
      const r = s.data.reel || {}, e = net.now() - (r.start || 0), mine = r.mine || [];
      const got = mine.filter((a) => e >= a.at), main = this.el.querySelector('.pr-main');
      if (!got.length) {
        const w = e < (r.awardsAt || 0) ? 'roll' : 'awards';
        if (w === this.wait && this.shown === 0) return;
        this.wait = w; this.shown = 0;
        main.innerHTML = `<div class="pr-wait"><div class="pr-reel">${REEL_SVG}</div><div class="hx">EYES ON<br>THE TV</div><div class="sub">${w === 'roll' ? 'The best bits of the night are rolling. Shout at the replays.' : 'The awards are on. Is one of them yours?'}</div></div>`;
        return;
      }
      if (got.length === this.shown) return;
      const fresh = this.shown >= 0;
      this.shown = got.length;
      main.innerHTML = `<div class="pr-cards">${got.slice().reverse().map((a, i) => reelCard(a, i === 0 && got.length === 1)).join('')}</div>`;
      if (fresh) {
        const c = AWARD_COL[got[got.length - 1].key] || '#FFE600';
        flash(c, 600); sound.play('fanfare'); buzz([60, 40, 60, 40, 200]);
        fx.confetti(130, [c, '#FFE600', '#FF2E88', '#fff']); setTimeout(() => fx.fountain(fx.w / 2, fx.h, 60), 300);
        main.querySelector('.pr-card')?.animate([{ transform: 'rotateY(180deg) scale(.4)', opacity: 0 }, { transform: 'rotateY(-12deg) scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.2,1.2,.4,1)' });
      }
    },
    exit() { clearInterval(this.iv); this.el = null; },
  };
}
// Final screen: a record you broke tonight goes into the hall of fame.
function myRecords(s) {
  const recs = s.data.records || []; if (!recs.length) return '';
  const val = (r, v) => (r.unit === 's' ? `${v}s` : `${v} ${String(r.unit || '').toUpperCase()}`);
  return recs.map((r) => `<div class="pr-rec"><small>NEW RECORD · HALL OF FAME</small><b>${esc(r.label)}</b><span>${esc(val(r, r.value))}${r.prev != null ? ` · beat ${esc(val(r, r.prev))}` : ''}</span></div>`).join('');
}

// ------------------------------------------------------------ SCRIBBLE
// Custom megaphone + eye marks for "shout it" (no emoji, no icon fonts).
const MEGA = (c = '#FFE600') => `<svg viewBox="0 0 100 80"><path d="M14 30 L44 30 L80 8 L80 72 L44 50 L14 50 Z" fill="${c}" stroke="#0b0620" stroke-width="6" stroke-linejoin="round"/><path d="M26 50 L32 72 L44 72 L40 50" fill="${c}" stroke="#0b0620" stroke-width="5" stroke-linejoin="round"/><path d="M88 26 Q96 40 88 54" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M92 14 Q106 40 92 66" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".6"/></svg>`;
const EYEMARK = '<svg viewBox="0 0 64 40"><path d="M4 20 Q32 -6 60 20 Q32 46 4 20 Z" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><circle cx="32" cy="20" r="9" fill="#fff"/></svg>';
const HOUSETAG = '<span class="htag">HOUSE WORD</span>';
let scribbleTyping = false; // a loud room can switch to typing once; it sticks for the game
function viewScribble(s) {
  const g = s.game;
  if (g.fake) return viewFake(s);
  if (g.role === 'drawer' && g.sub === 'choose') return {
    build(el) {
      el.innerHTML = `<div class="row"><div class="h">YOUR TURN TO DRAW</div><span class="spacer"></span><span class="timer t"></span></div><div class="sub">Pick a word. Only you can see it.</div>
        <div class="choices">${(g.choices || []).map((w, i) => `<button class="btn${i === g.houseIdx ? ' house' : ''}" data-i="${i}" style="--bc:${['#ffe600', '#00e5ff', '#ff2e88'][i]}">${esc(w.toUpperCase())}${i === g.houseIdx ? HOUSETAG : ''}</button>`).join('')}</div>`;
      el.querySelector('.choices').onclick = (e) => { const b = e.target.closest('button'); if (b) { input({ k: 'choose', i: +b.dataset.i }); sound.play('select'); } };
      this.el = el; buzz(80);
    },
    update(s) { setTimer(this.el.querySelector('.t'), left(s.game.ends)); },
  };
  if (g.role === 'drawer' && g.sub === 'draw') return drawPad(g);
  if (g.role === 'guesser' && g.sub === 'draw' && !g.got) return guessPad(g);
  if (g.sub === 'reveal') return { build(el) { el.classList.add('center'); el.innerHTML = `<div class="sub">THE WORD WAS</div><div class="hx" style="color:#ffe600;text-shadow:0 0 18px #ffe600">${esc((g.word || '').toUpperCase())}</div>${g.house ? HOUSETAG : ''}<div class="pill">YOUR POINTS THIS GAME ${g.pts}</div>`; rankIn(el.querySelector('.hx')); } };
  if (g.role === 'guesser' && g.got) return { build(el) { el.classList.add('center'); el.innerHTML = `<div class="hx" style="color:#b6ff00;text-shadow:0 0 18px #b6ff00">YOU GOT IT!</div><div class="sub">Sit back and watch the others sweat.</div><div class="pill">YOUR POINTS THIS GAME <span class="cu">0</span></div>${emoteBar('HECKLE THE ARTIST')}`; countUp(el.querySelector('.cu'), g.pts, 900); } };
  return { build(el) { el.classList.add('center'); el.innerHTML = `<div class="hx">${esc(g.drawerName)}</div><div class="sub">is picking a word to draw. Get ready to shout!</div><div class="pill">ROUND ${g.round + 1} OF ${g.rounds}</div>`; } };
}
function drawPad(g) {
  let cv, x, col = 0, w = 1, stroke = null, buf = [], timer = 0, sent = 0, strokes = [], armed = null, armT = 0, stripKey = '';
  const W = () => cv.width, H = () => cv.height;
  function flush() {
    if (!stroke || !buf.length) return;
    input({ k: 'pts', id: stroke.id, c: stroke.c, w: stroke.w, pts: buf.map((v) => Math.round(v * 1000) / 1000) }); buf = [];
  }
  function line(s, from) {
    const p = s.pts, lw = Math.max(2, BRUSH[s.w] * W());
    x.strokeStyle = x.fillStyle = INK[s.c]; x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round';
    if (p.length === 2) { x.beginPath(); x.arc(p[0] * W(), p[1] * H(), lw / 2, 0, 7); x.fill(); return; }
    const i0 = Math.max(0, from - 2); x.beginPath(); x.moveTo(p[i0] * W(), p[i0 + 1] * H());
    for (let i = i0 + 2; i < p.length; i += 2) x.lineTo(p[i] * W(), p[i + 1] * H()); x.stroke();
  }
  const redraw = () => { x.clearRect(0, 0, W(), H()); for (const s of strokes) line(s, 0); };
  // Shout it: one tap arms a face ("GOT IT?"), a second tap within 2s awards them. A stray brush of the
  // thumb while drawing only arms it, and it disarms by itself.
  function disarm(el) { armed = null; clearTimeout(armT); el.querySelectorAll('.callface.arm').forEach((b) => b.classList.remove('arm')); }
  function renderStrip(el, list) {
    const k = list.map((q) => q.id).join('|'); if (k === stripKey) return; stripKey = k;
    const box = el.querySelector('.cs-faces');
    if (!list.length) { box.innerHTML = '<div class="cs-none">EVERYONE GOT IT!</div>'; return; }
    box.innerHTML = list.map((q) => `<button class="callface${q.id === armed ? ' arm' : ''}" data-id="${esc(q.id)}" style="--c:${COLORS[q.color % 16]}"><span class="av">${avatarSVG(q.avatar, COLORS[q.color % 16])}</span><b>${esc(q.name)}</b><i>GOT IT?</i></button>`).join('');
    if (armed && !list.some((q) => q.id === armed)) armed = null;
  }
  return {
    build(el) {
      el.classList.add('drawscr');
      el.innerHTML = `<div class="row"><div><div class="sub" style="font-size:12px">DRAW THIS · NO LETTERS${g.house ? ' · ' + HOUSETAG : ''}</div><div class="h" style="color:#ffe600">${esc((g.word || '').toUpperCase())}</div></div><span class="spacer"></span><span class="pill got"></span><span class="timer t"></span></div>
        <div class="pad"><canvas></canvas></div>
        <div class="pal">${INK.map((c, i) => `<button data-c="${i}" style="background:${i === 9 ? 'repeating-linear-gradient(45deg,#fbf7ea 0 5px,#c9c3b0 5px 10px)' : c}"></button>`).join('')}</div>
        <div class="tools">${BRUSH.map((b, i) => `<button class="sz" data-w="${i}"><i style="width:${6 + i * 6}px;height:${6 + i * 6}px"></i></button>`).join('')}<span class="spacer"></span><button class="btn sm ghost undo">UNDO</button><button class="btn sm ghost clr">CLEAR</button></div>
        <div class="callstrip"><div class="cs-h"><i>${MEGA()}</i>HEARD IT? TAP WHO SAID IT</div><div class="cs-faces"></div></div>`;
      cv = el.querySelector('canvas'); x = cv.getContext('2d');
      const fit = () => { const r = cv.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); redraw(); };
      requestAnimationFrame(fit); addEventListener('resize', fit); this.fit = fit;
      const sel = () => { el.querySelectorAll('.pal button').forEach((b) => b.classList.toggle('on', +b.dataset.c === col)); el.querySelectorAll('.sz').forEach((b) => b.classList.toggle('on', +b.dataset.w === w)); };
      sel();
      el.querySelector('.pal').onclick = (e) => { const b = e.target.closest('button'); if (b) { col = +b.dataset.c; if (col === 9 && w < 2) w = 2; sel(); sound.play('tap'); } };
      el.querySelector('.tools').onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.w) { w = +b.dataset.w; sel(); }
        else if (b.classList.contains('undo')) { flush(); strokes.pop(); redraw(); input({ k: 'undo' }); }
        else if (b.classList.contains('clr')) { strokes = []; redraw(); input({ k: 'clear' }); }
      };
      el.querySelector('.cs-faces').onclick = (e) => {
        const b = e.target.closest('.callface'); if (!b || b.classList.contains('sent')) return;
        const id = b.dataset.id, r = b.getBoundingClientRect();
        if (armed === id) {
          disarm(el); b.classList.add('sent'); input({ k: 'call', id });
          fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 34, colors: [getComputedStyle(b).getPropertyValue('--c').trim() || '#B6FF00', '#B6FF00', '#fff'], speed: 650 });
          fx.pop('CALLED IT!', fx.w / 2, r.top - 30, '#B6FF00', 30, 1.1); sound.play('coin'); buzz([30, 30, 90]);
          return;
        }
        disarm(el); armed = id; b.classList.add('arm'); sound.play('pop'); buzz(15);
        armT = setTimeout(() => disarm(el), 2000);
      };
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault(); cv.setPointerCapture(e.pointerId);
        stroke = { id: Math.random().toString(36).slice(2, 10), c: col, w, pts: [] }; strokes.push(stroke);
        const [a, b] = pos(e); stroke.pts.push(a, b); buf.push(a, b); line(stroke, 0);
        clearInterval(timer); timer = setInterval(flush, 45);
      });
      cv.addEventListener('pointermove', (e) => {
        if (!stroke) return; e.preventDefault();
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        const from = stroke.pts.length;
        for (const ev of evs) { const [a, b] = pos(ev); const n = stroke.pts.length; if (n >= 2 && Math.hypot(a - stroke.pts[n - 2], b - stroke.pts[n - 1]) < 0.003) continue; stroke.pts.push(a, b); buf.push(a, b); }
        if (stroke.pts.length > from) line(stroke, from);
      });
      const up = () => { if (!stroke) return; flush(); clearInterval(timer); stroke = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
      remixDrawPad(el, g);
      this.el = el;
    },
    update(s) {
      setTimer(this.el.querySelector('.t'), left(s.game.ends)); this.el.querySelector('.got').textContent = `${s.game.got} GOT IT`;
      if (this.got != null && s.game.got > this.got) { const pill = this.el.querySelector('.got'); const r = pill.getBoundingClientRect(); fx.pop(`+${s.game.got - this.got} GOT IT!`, fx.w / 2, r.bottom + 40, '#B6FF00', 30); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 18, colors: ['#B6FF00', '#fff'] }); pill.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 400 }); sound.play('ding'); buzz(40); }
      this.got = s.game.got;
      renderStrip(this.el, s.game.strip || []);
    },
    exit() { clearInterval(timer); clearTimeout(armT); removeEventListener('resize', this.fit); },
  };
}
// Guessers: shout it at the room by default; typing is one tap away for loud rooms.
function guessPad(g) {
  let last = '';
  return {
    build(el) {
      el.classList.add('shoutscr');
      el.innerHTML = `<div class="row"><span class="pill">ROUND ${g.round + 1} OF ${g.rounds}</span><span class="spacer"></span><span class="timer t"></span></div>
        <div class="shout card"><div class="mega">${MEGA()}</div><div class="sh-t">SHOUT YOUR<br>GUESS!</div>
          <div class="sh-by"><span class="av">${avatarSVG(g.drawerAv | 0, COLORS[(g.drawerCol | 0) % 16])}</span><span><b>${esc(g.drawerName)}</b> is drawing and taps whoever says it first</span></div>
          <div class="lettertiles"></div><div class="sh-eye"><i>${EYEMARK}</i>EYES ON THE TV</div></div>
        <div class="typebox"><form class="row gf"><input class="t gi" maxlength="32" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="YOUR GUESS" enterkeyhint="send"><button class="btn sm" style="font-size:20px;padding:16px">GO</button></form>
          <div class="fb sub" style="text-align:center;min-height:24px"></div></div>
        <button class="btn sm ghost tswap"></button>`;
      const f = el.querySelector('.gf'), i = el.querySelector('.gi');
      f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (!v) return; last = v; input({ k: 'guess', text: v }); i.value = ''; sound.play('tap'); };
      const mode = (typing, focus) => {
        scribbleTyping = typing; el.classList.toggle('typing', typing);
        el.querySelector('.tswap').textContent = typing ? 'BACK TO SHOUTING' : 'TOO LOUD? TYPE INSTEAD';
        if (typing && focus) setTimeout(() => i.focus(), 60); else if (!typing) i.blur();
      };
      el.querySelector('.tswap').onclick = () => { mode(!scribbleTyping, true); sound.play('select'); };
      mode(scribbleTyping, false);
      el.querySelector('.mega').animate([{ transform: 'rotate(-14deg) scale(.6)' }, { transform: 'rotate(8deg) scale(1.15)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      buzz([40, 30, 40]);
      this.el = el;
    },
    update(s) {
      setTimer(this.el.querySelector('.t'), left(s.game.ends));
      const mk = s.game.mask || ''; if (mk === this.mk) return; const prev = this.mk || ''; this.mk = mk;
      const words = mk.split(' ');
      this.el.querySelector('.lettertiles').innerHTML = [...mk].map((ch, i) => (ch === ' ' ? '<i class="sp"></i>' : `<i class="${prev[i] && prev[i] !== ch ? 'new' : ''}">${ch === '_' ? '' : esc(ch)}</i>`)).join('');
      this.el.querySelector('.lettertiles').dataset.n = words.length;
      if (prev && prev !== mk) { sound.play('pop'); buzz(20); }
    },
    event(m) {
      const fb = this.el?.querySelector('.fb'); if (!fb) return;
      if (m.k === 'wrong') { fb.textContent = `Nope, not “${last.toUpperCase()}”`; fb.style.color = '#ff8080'; this.el.querySelector('.gf').classList.add('shake'); setTimeout(() => this.el.querySelector('.gf')?.classList.remove('shake'), 400); buzz(40); }
      else if (m.k === 'close') { fb.textContent = `“${last.toUpperCase()}” is SO close!`; fb.style.color = '#ffe600'; buzz([30, 30, 30]); sound.play('beep'); flash('#ffe600', 300); const f = this.el.querySelector('.gf').getBoundingClientRect(); fx.pop('SO CLOSE!', fx.w / 2, f.top - 24, '#FFE600', 30); }
    },
  };
}

// ---- Fake Artist (final Scribble round with 4+ players)
const tiles = (mask) => [...(mask || '')].map((ch) => (ch === ' ' ? '<i class="sp"></i>' : `<i>${ch === '_' ? '' : esc(ch)}</i>`)).join('');
const MASKSVG = '<svg viewBox="0 0 120 70"><path d="M8 14 Q60 -4 112 14 Q114 50 86 62 Q70 66 60 52 Q50 66 34 62 Q6 50 8 14 Z" fill="#FF2E88" stroke="#0b0620" stroke-width="5" stroke-linejoin="round"/><ellipse cx="38" cy="30" rx="13" ry="9" fill="#0b0620"/><ellipse cx="82" cy="30" rx="13" ry="9" fill="#0b0620"/><path d="M2 16 L-6 6 M118 16 L126 6" stroke="#FFE600" stroke-width="4" stroke-linecap="round"/></svg>';
function wordCard(g) {
  return g.role === 'faker'
    ? `<div class="fkword faker"><small>YOU DON’T KNOW THE WORD</small><div class="lettertiles">${tiles(g.mask)}</div></div>`
    : `<div class="fkword"><small>THE SECRET WORD</small><b>${esc((g.word || '').toUpperCase())}</b>${g.house ? HOUSETAG : ''}</div>`;
}
function viewFake(s) {
  const g = s.game, col = meCol();
  if (g.sub === 'fakeIntro') return {
    build(el) {
      el.classList.add('center', 'fkscr');
      if (g.role === 'faker') {
        el.classList.add('isfake');
        el.innerHTML = `<div class="fkmask">${MASKSVG}</div><div class="sub fk-k">SHHH… YOU ARE</div><div class="hx fk-big">THE FAKE<br>ARTIST</div>
          <div class="sub">Everyone else knows the word. You only know how long it is:</div><div class="lettertiles">${tiles(g.mask)}</div>
          <div class="sub muted">Watch their lines on the TV and blend in. Keep a straight face.</div>`;
        flash('#ff2e88', 700); shake(root, 12, 500); sound.play('boom');
      } else {
        el.innerHTML = `<div class="sub fk-k">FINAL ROUND · FAKE ARTIST</div>${wordCard(g)}
          <div class="inkdot" style="--c:${col}"></div><div class="sub">This is your ink. Everyone adds one line to the same drawing.</div>
          <div class="sub muted">One of you doesn’t know the word. Don’t make it too easy for them, and keep your screen to yourself.</div>`;
        sound.play('fanfare');
      }
      rankIn(el.querySelector('.fk-big, .fkword'));
    },
  };
  if (g.sub === 'strokes' && g.myTurn && !g.done) return fakePad(g);
  if (g.sub === 'strokes') return {
    build(el) {
      el.classList.add('center', 'fkscr');
      el.innerHTML = `<div class="sub fk-k">FAKE ARTIST</div><div class="hx fk-turn"></div><div class="sub fk-up"></div>${wordCard(g)}<div class="sh-eye"><i>${EYEMARK}</i>WATCH THE LINES ON THE TV</div>`;
      this.el = el;
    },
    update(s2) {
      const q = s2.game; const t = this.el.querySelector('.fk-turn');
      const txt = `${q.turnName} ${q.started ? 'IS DRAWING' : 'IS UP'}`;
      if (t.textContent !== txt) { t.textContent = txt; t.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,1.5,.4,1)' }); }
      this.el.querySelector('.fk-up').textContent = q.upIn === 1 ? 'YOU’RE NEXT! GET READY' : q.upIn > 1 ? `Your line in ${q.upIn} turns` : 'You’ve drawn all your lines';
      this.el.querySelector('.fk-up').classList.toggle('next', q.upIn === 1);
    },
  };
  if (g.sub === 'vote') return {
    build(el) {
      el.classList.add('fkscr');
      el.innerHTML = `<div class="row"><div class="h" style="color:#ff2e88;text-shadow:0 0 14px #ff2e88">WHO’S THE FAKE?</div><span class="spacer"></span><span class="timer t"></span></div>
        <div class="sub">Argue it out loud, then tap your suspect. You can change your mind.</div>
        <div class="dgrid fkvote">${(g.cands || []).map((c) => card(c)).join('')}</div>`;
      el.querySelector('.fkvote').onclick = (e) => {
        const b = e.target.closest('.dcard'); if (!b) return;
        input({ k: 'vote', id: b.dataset.id }); sound.play('stamp'); buzz([30, 30, 80]);
        el.querySelectorAll('.dcard').forEach((d) => d.classList.toggle('voted', d === b));
        const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 30, colors: ['#FF2E88', '#fff', '#FFE600'], speed: 600 });
      };
      el.querySelectorAll('.dcard').forEach((c, i) => c.animate([{ transform: 'scale(0) rotate(-12deg)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 400, delay: i * 40, easing: 'ease-out', fill: 'backwards' }));
      this.el = el; buzz([60, 40, 60]);
    },
    update(s2) {
      setTimer(this.el.querySelector('.t'), left(s2.game.ends));
      const v = s2.game.myVote; this.el.querySelectorAll('.dcard').forEach((d) => d.classList.toggle('voted', d.dataset.id === v));
    },
  };
  // fakeReveal stages
  const st = g.stage;
  if (st === 'guess' && g.role === 'faker' && g.options) return {
    build(el) {
      el.classList.add('fkscr', 'isfake');
      el.innerHTML = `<div class="row"><div class="h" style="color:#ffe600">CAUGHT! LAST CHANCE</div><span class="spacer"></span><span class="timer t"></span></div>
        <div class="sub">Pick the secret word and you still score.</div><div class="lettertiles">${tiles(g.mask)}</div>
        <div class="choices fkopts">${g.options.map((w, i) => `<button class="btn" data-i="${i}" style="--bc:${['#ffe600', '#00e5ff', '#ff2e88', '#b6ff00'][i]}">${esc(w.toUpperCase())}</button>`).join('')}</div>`;
      el.querySelector('.fkopts').onclick = (e) => { const b = e.target.closest('button'); if (!b || this.done) return; this.done = true; input({ k: 'fpick', i: +b.dataset.i }); b.classList.add('picked'); sound.play('stamp'); buzz(60); };
      this.el = el; flash('#ffe600', 500); buzz([100, 50, 100]);
    },
    update(s2) { setTimer(this.el.querySelector('.t'), left(s2.game.ends)); },
  };
  return {
    build(el) {
      el.classList.add('center', 'fkscr');
      let html = '';
      if (st === 'drum') html = `<div class="sub fk-k">THE ROOM HAS VOTED</div><div class="hx fk-drum">DRUMROLL…</div><div class="sh-eye"><i>${EYEMARK}</i>EYES ON THE TV</div>`;
      else if (st === 'accused') html = g.tie ? `<div class="sub fk-k">THE ROOM COULDN’T AGREE</div><div class="hx fk-big">IT’S A TIE!</div><div class="sub">A split vote catches nobody.</div>`
        : g.accused ? `<div class="sub fk-k">THE ROOM POINTS AT</div><div class="hx fk-big">${esc(g.accused)}</div>${g.accusedMe ? '<div class="pill fk-you">THAT’S YOU!</div>' : ''}` : `<div class="hx fk-big">NO VOTES!</div>`;
      else if (st === 'unmask' || st === 'guess') html = `<div class="sub fk-k">THE FAKE ARTIST WAS</div><div class="hx fk-big">${esc(g.fakerName)}</div><div class="pill ${g.caught ? 'fk-caught' : 'fk-free'}">${g.caught ? 'CAUGHT!' : 'GOT AWAY!'}</div>${st === 'guess' ? `<div class="sub">Can they guess the word? Watch the TV.</div>` : ''}`;
      else if (st === 'done') {
        const line = g.outcome === 'escaped' ? `${esc(g.fakerName)} fooled the room` : g.outcome === 'guessed' ? `${esc(g.fakerName)} guessed the word anyway` : `${esc(g.fakerName)} is busted`;
        html = `<div class="sub fk-k">THE WORD WAS</div><div class="hx" style="color:#ffe600;text-shadow:0 0 18px #ffe600">${esc((g.word || '').toUpperCase())}</div>${g.house ? HOUSETAG : ''}<div class="sub">${line}</div><div class="pill">${g.won ? `+${g.won} FOR YOU` : 'NO FAKE ARTIST POINTS FOR YOU'}</div>${emoteBar('REACT')}`;
      }
      el.innerHTML = html;
      const big = el.querySelector('.fk-big, .hx'); if (big) rankIn(big);
      if (st === 'unmask') { if (g.role === 'faker') { flash(g.caught ? '#ff4d4d' : '#b6ff00', 600); buzz(g.caught ? 300 : [50, 40, 50, 40, 120]); } }
    },
  };
}
// One continuous neon line on top of everyone else's: finger down, draw, lift. Eight seconds tops.
function fakePad(g) {
  let cv, x, strokes = [], mine = null, buf = [], timer = 0, stopT = 0, used = false, el;
  const ink = (c) => COLORS[(c | 0) % 16];
  const W = () => cv.width, H = () => cv.height;
  function line(s, from) {
    const p = s.pts, lw = Math.max(3, 0.016 * W());
    x.strokeStyle = x.fillStyle = ink(s.c); x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = ink(s.c); x.shadowBlur = lw * 1.2;
    if (p.length === 2) { x.beginPath(); x.arc(p[0] * W(), p[1] * H(), lw / 2, 0, 7); x.fill(); return; }
    const i0 = Math.max(0, from - 2); x.beginPath(); x.moveTo(p[i0] * W(), p[i0 + 1] * H());
    for (let i = i0 + 2; i < p.length; i += 2) x.lineTo(p[i] * W(), p[i + 1] * H()); x.stroke();
  }
  const redraw = () => { if (!x) return; x.clearRect(0, 0, W(), H()); for (const s of strokes) line(s, 0); if (mine) line(mine, 0); };
  function flush() { if (!buf.length) return; input({ k: 'fpts', pts: buf.map((v) => Math.round(v * 1000) / 1000) }); buf = []; }
  function finish() {
    if (!mine || el.classList.contains('lifted')) return;
    flush(); clearInterval(timer); clearTimeout(stopT); input({ k: 'fend' });
    el.classList.add('lifted'); el.querySelector('.fhint').textContent = 'LOCKED IN!';
  }
  return {
    build(e) {
      el = e; el.classList.add('fkscr', 'fkdraw');
      el.innerHTML = `<div class="row"><div><div class="sub" style="font-size:12px">YOUR LINE${g.role === 'faker' ? ' · BLUFF IT' : ''}</div><div class="h" style="color:${meCol()};text-shadow:0 0 12px ${meCol()}">${g.role === 'faker' ? 'FAKE IT!' : esc((g.word || '').toUpperCase())}</div></div><span class="spacer"></span><span class="timer t"></span></div>
        <div class="pad fpad"><canvas></canvas><div class="fhint">ONE LINE · FINGER DOWN, DRAW, LIFT</div></div>
        ${wordCard(g)}`;
      cv = el.querySelector('canvas'); x = cv.getContext('2d');
      const fit = () => { const r = cv.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); redraw(); };
      requestAnimationFrame(fit); addEventListener('resize', fit); this.fit = fit;
      input({ k: 'fsync' });
      const pos = (ev) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))]; };
      cv.addEventListener('pointerdown', (ev) => {
        ev.preventDefault(); if (used) return; used = true;
        cv.setPointerCapture(ev.pointerId);
        mine = { c: S.me.color, pts: [] };
        const [a, b] = pos(ev); mine.pts.push(a, b); buf.push(a, b); line(mine, 0);
        el.classList.add('drawing'); el.querySelector('.fhint').textContent = 'DRAWING… LIFT TO FINISH';
        timer = setInterval(flush, 45); stopT = setTimeout(finish, 7800); buzz(20);
      });
      cv.addEventListener('pointermove', (ev) => {
        if (!mine || el.classList.contains('lifted')) return; ev.preventDefault();
        const evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev];
        const from = mine.pts.length;
        for (const q of evs) { const [a, b] = pos(q); const n = mine.pts.length; if (n >= 2 && Math.hypot(a - mine.pts[n - 2], b - mine.pts[n - 1]) < 0.003) continue; if (mine.pts.length < 3800) { mine.pts.push(a, b); buf.push(a, b); } }
        if (mine.pts.length > from) line(mine, from);
      });
      cv.addEventListener('pointerup', finish); cv.addEventListener('pointercancel', finish); cv.addEventListener('lostpointercapture', finish);
      fx.pop('YOUR LINE!', fx.w / 2, fx.h * 0.3, meCol(), 48, 1.1); sound.play('go');
    },
    update(s2) { setTimer(el.querySelector('.t'), left(s2.game.ends)); },
    event(m) { if (m.t === 'g' && m.k === 'fsync' && Array.isArray(m.strokes)) { strokes = m.strokes.filter((q) => q && q.turn !== s2turn(g)); redraw(); } },
    exit() { clearInterval(timer); clearTimeout(stopT); removeEventListener('resize', this.fit); },
  };
}
const s2turn = (g) => +(String(g.vk || '').slice(2)) || 0;

// ------------------------------------------------------------ mash juice (Tug + Zoomies)
const HEAT = [[0, 'COLD', '#7f8cff'], [4, 'WARM', '#00E5FF'], [7, 'HOT', '#FFE600'], [10, 'ON FIRE', '#FF8A00'], [13, 'NUCLEAR', '#FF2020']];
const MILES = { 25: 'NICE!', 50: 'HALF A TON!', 100: 'TAP MACHINE!', 150: 'UNSTOPPABLE!', 200: 'LEGENDARY!', 300: 'ARE YOU OK?!' };
function mashJuice(pad, heatEl, col) {
  const sp = speedo(); let n = 0, lvl = -1;
  const iv = setInterval(() => {
    const r = sp.rate, w = Math.min(100, r / 14 * 100);
    let L = 0; HEAT.forEach(([min], i) => { if (r >= min) L = i; });
    if (heatEl) { heatEl.querySelector('i').style.width = w + '%'; const b = heatEl.querySelector('b'); if (L !== lvl) { b.textContent = HEAT[L][1]; b.style.color = HEAT[L][2]; b.style.textShadow = `0 0 10px ${HEAT[L][2]}`; if (L > lvl && L >= 3) { b.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 300 }); buzz(30); } } }
    lvl = L; pad.classList.toggle('fire', L >= 3); document.body.classList.toggle('fast', L >= 2);
  }, 100);
  return {
    hit(e) {
      sp.hit(); n++;
      const hot = sp.rate >= 10;
      fx.ring(e.clientX, e.clientY, hot ? '#FF8A00' : col, hot ? 80 : 60, 0.35, hot ? 8 : 5);
      fx.burst(e.clientX, e.clientY, { n: hot ? 8 : 5, colors: hot ? ['#FFE600', '#FF8A00', '#fff'] : [col, '#fff'], speed: 380, size: 2.5, life: 0.3 });
      if (MILES[n]) { fx.pop(MILES[n], fx.w / 2, fx.h * 0.28, col, 34); sound.play('pop'); }
      if (n % 2 === 0) sound.play('tap');
      return n;
    },
    stop() { clearInterval(iv); document.body.classList.remove('fast'); },
  };
}
const heatBar = () => `<div class="heat"><span class="sub" style="font-size:12px;letter-spacing:.1em">SPEED</span><div class="bar"><i></i></div><b>COLD</b></div>`;

// ------------------------------------------------------------ TUG WARS
const card = (c, cls = '') => `<button class="dcard ${cls}" data-id="${esc(c.id)}" style="--c:${COLORS[c.color % 16]}"><span class="av">${avatarSVG(c.avatar, COLORS[c.color % 16])}</span><b>${esc(c.name)}</b></button>`;
function viewTugDraft(s) {
  const g = s.game, d = g.draft;
  return {
    build(el) {
      this.el = el;
      if (d.role === 'captain' && d.myTurn) {
        document.body.style.setProperty('--me2', g.color + '55');
        el.innerHTML = `<div class="row"><span class="pill" style="background:${g.color};color:#0b0620">CAPTAIN · TEAM ${g.teamName}</span><span class="spacer"></span><span class="timer"></span></div>
          <div class="hx" style="color:${g.color};text-shadow:0 0 18px ${g.color}">YOUR PICK!</div>
          <div class="sub">Tap who you want on your team. Everyone can see you choose.</div>
          <div class="dgrid">${d.pool.map((c) => card(c)).join('')}</div>`;
        el.querySelector('.dgrid').onclick = (e) => {
          const b = e.target.closest('.dcard'); if (!b || this.done) return; this.done = true;
          input({ k: 'draft', id: b.dataset.id }); b.classList.add('chosen'); sound.play('coin'); buzz([30, 30, 80]);
          const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 40, colors: [g.color, '#fff', '#FFE600'], speed: 700 });
        };
        fx.pop('YOUR PICK', fx.w / 2, fx.h * 0.3, g.color, 44); sound.play('select');
        el.querySelectorAll('.dcard').forEach((c, i) => c.animate([{ transform: 'scale(0) rotate(-12deg)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 400, delay: i * 40, easing: 'ease-out', fill: 'backwards' }));
      } else if (d.role === 'captain') {
        el.classList.add('center');
        el.innerHTML = `<div class="crest big">${CREST[g.team](g.color)}</div><div class="hx" style="color:${g.color}">CAPTAIN ${g.teamName}</div><div class="sub">${esc(d.captain)} is picking. Your turn is next.</div><div class="mates"></div>`;
      } else if (d.role === 'picked') {
        el.classList.add('center');
        document.body.style.setProperty('--me2', g.color + '55');
        el.innerHTML = `<div class="crest big pop">${CREST[g.team](g.color)}</div><div class="hx" style="color:${g.color};text-shadow:0 0 18px ${g.color}">TEAM ${g.teamName}</div><div class="mates"></div>${emoteBar('TRASH TALK THE OTHER TEAM')}`;
      } else {
        el.classList.add('center');
        el.innerHTML = `<div class="sub" style="font-family:Bungee;letter-spacing:.14em;color:#ffe600">SCHOOLYARD DRAFT</div><div class="hx">PICK ME!</div>
          <div class="sub">The captains are choosing teams on the TV. Beg.</div>
          <button class="btn plea"><span class="av">${avatarSVG(s.me.avatar, COLORS[s.me.color % 16])}</span>PICK ME! PICK ME!</button>
          <div class="sub muted left"></div>`;
        const b = el.querySelector('.plea');
        b.onclick = () => { input({ k: 'plea' }); sound.play('pop'); buzz(15); b.animate([{ transform: 'rotate(-6deg) scale(1.06)' }, { transform: 'rotate(6deg) scale(1.06)' }, { transform: 'none' }], { duration: 300 }); fx.burst(fx.w / 2, b.getBoundingClientRect().top, { n: 12, colors: [meCol(), '#fff', '#FFE600'], speed: 420 }); };
      }
      this.update(s);
    },
    update(s2) {
      const d2 = s2.game?.draft; if (!d2) return;
      const t = this.el.querySelector('.timer'); if (t) setTimer(t, left(d2.ends));
      const m = this.el.querySelector('.mates'); if (m) { const k = d2.mates.join('|'); if (m.dataset.k !== k) { m.dataset.k = k; m.innerHTML = d2.mates.map((n) => `<span class="pill">${esc(n)}</span>`).join(''); } }
      const l = this.el.querySelector('.left'); if (l) l.textContent = `${d2.left} still waiting to be picked`;
    },
  };
}
function viewTug(s) {
  const g = s.game, col = g.color;
  if (g.sub === 'draft' && g.draft) return viewTugDraft(s);
  if (g.sub === 'moleVote' && g.vote) return viewTugVote(s);
  if (g.sub === 'moleReveal' && g.reveal) return viewTugReveal(s);
  let pend = 0, timer = 0, taps = 0, lastP = 0, mood = '', pad = null;
  const sp = speedo();
  return {
    build(el) {
      document.body.style.setProperty('--me2', col + '55');
      if (g.sub === 'ready' || g.sub === 'pull') {
        el.classList.add('full');
        pad = eyesUpPad(el, {
          color: col, crest: CREST[g.team](col), disabled: g.sub === 'ready',
          title: g.sub === 'ready' ? 'GET READY' : 'PULL!', hint: `TEAM ${g.teamName} · watch the rope on the TV`,
          onTap(e) {
            if (S?.game?.sub !== 'pull') return;
            pend++; taps++; sp.hit(); buzz(8);
            if (taps % 2 === 0) sound.play('tap');
            if (MILES[taps]) { fx.pop(MILES[taps], fx.w / 2, fx.h * 0.2, col, 34); sound.play('pop'); }
            void e;
          },
        });
        pad.sub(g.sub === 'ready' ? 'Thumbs ready. Tap anywhere on the screen.' : '');
        // The mole's only reminder: a tiny pair of shades tucked in a corner, easy to miss at a glance.
        if (g.mole) pad.el.insertAdjacentHTML('beforeend', `<i class="molemark">${SHADES_SVG}</i>`);
        if (g.sub === 'ready' && g.round === 1 && g.moles) secretCard(el, g);
        timer = setInterval(() => {
          if (pend) { input({ k: 'tap', n: Math.min(12, pend) }); pend = 0; }
          const r = sp.rate; pad.heat(r / 14); document.body.classList.toggle('fast', r >= 7);
          pad.sub(S?.game?.sub === 'pull' ? (r >= 10 ? 'ON FIRE' : r >= 6 ? 'KEEP GOING' : 'FASTER!') : pad.el.querySelector('.ep-sub').textContent);
        }, 100);
      } else {
        const won = g.last === g.team; el.classList.add('center');
        el.innerHTML = `<div class="crest big">${CREST[g.team](col)}</div><div class="hx" style="color:${won ? '#b6ff00' : '#ff8080'}">${won ? 'ROUND WON!' : 'ROUND LOST'}</div><div class="sub">${g.wins[0]}–${g.wins[1]} · You tapped ${g.taps} times</div>`;
        if (won) { flash(col); fx.confetti(90, [col, '#fff', '#FFE600']); fx.pop('ROUND WON!', fx.w / 2, fx.h * 0.3, col, 46); sound.play('cheer'); }
        else shake(root, 10, 400);
        rankIn(el.querySelector('.hx'));
      }
      this.el = el;
    },
    update(s2) {
      const g2 = s2.game; if (!pad) return;
      if (g2.sub === 'pull' && pad.el.classList.contains('off')) { pad.enable(true); pad.title('PULL!'); pad.sub(''); buzz(200); fx.pop('PULL!', fx.w / 2, fx.h * 0.45, col, 80, 0.9); pad.el.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 300 }); }
      if (g2.sub === 'pull') pad.el.classList.toggle('fin', left(g2.ends) <= 5);
    },
    // No rope on the phone any more. You feel the match instead: the edges glow and the phone buzzes
    // when your team slips, so you look up at the TV to see how bad it is.
    event(m) {
      if (!(m.t === 'g' && m.k === 'f') || !this.el || !pad) return;
      const mine = g.team === 0 ? -m.p : m.p; // > 0 means my team is winning
      const trend = g.team === 0 ? lastP - m.p : m.p - lastP; lastP = m.p;
      const md = mine < -0.25 ? 'bad' : mine > 0.25 ? 'good' : '';
      if (md !== mood) {
        mood = md; $('#vig').className = 'vig' + (md ? ' ' + md : '');
        if (md === 'bad') { pad.title('HOLD ON!'); buzz([60, 30, 60]); } else if (md === 'good') { pad.title('KEEP PULLING!'); buzz(30); } else pad.title('PULL!');
      }
      if (mine < -0.6 && trend < 0) shake(pad.el, 4, 200);
    },
    exit() { clearInterval(timer); document.body.classList.remove('fast'); $('#vig').className = 'vig'; },
  };
}

// ---- Tug Wars: the Mole
// Right after the draft every player gets a secret card. Moles learn they pull for the other side;
// everyone else learns there is a mole among them. Same size and shape, so a glance gives little away.
function secretCard(el, g) {
  const other = g.teams[1 - g.team];
  const c = document.createElement('div'); c.className = 'secret' + (g.mole ? ' ismole' : '');
  c.style.setProperty('--tc', g.mole ? other.color : g.color);
  c.innerHTML = g.mole
    ? `<div class="sc-in"><div class="sc-tag">TOP SECRET · EYES ONLY</div><div class="sc-art mole">${MOLE_SVG(other.color)}</div><h2>YOU’RE THE MOLE</h2>
      <p>Your taps pull for <b style="color:${other.color}">TEAM ${esc(other.name)}</b>. Tap like you mean it, act loyal, and don’t get caught.</p><small>Keep this screen to yourself</small></div>`
    : `<div class="sc-in"><div class="sc-tag">CLASSIFIED</div><div class="sc-art">${CREST[g.team](g.color)}<i class="sc-q">${MOLE_SVG(g.color)}</i></div><h2>A MOLE IS ON YOUR TEAM</h2>
      <p>One of your teammates is secretly pulling for <b style="color:${other.color}">${esc(other.name)}</b>. Watch who’s faking it. You vote after the match.</p><small>Then get pulling</small></div>`;
  el.appendChild(c);
  // Same buzz and sounds for everyone, so the phone in the next seat can't be heard giving it away.
  buzz([40, 60, 40, 60, 160]);
  sound.play('whoosh');
  setTimeout(() => { if (c.isConnected) { fx.burst(fx.w / 2, fx.h * 0.36, { n: 30, colors: [g.mole ? other.color : g.color, '#fff', '#FFE600'], speed: 600 }); sound.play('stamp'); } }, 650);
  const hide = () => { if (!c.isConnected || c.classList.contains('out')) return; c.classList.add('out'); setTimeout(() => c.remove(), 450); };
  c.addEventListener('pointerdown', hide);
  // tuck it away just before the countdown hits zero
  const t = setInterval(() => { if (!c.isConnected) return clearInterval(t); if (S?.game?.sub !== 'ready' || left(S.game.ends) <= 2) { clearInterval(t); hide(); } }, 200);
}
// After the match: each team votes on who among them was the mole. Everyone votes, the moles too.
function viewTugVote(s) {
  const g = s.game;
  const card = (c) => `<button class="dcard vcard" data-id="${esc(c.id)}" style="--c:${COLORS[c.color % 16]}"><span class="av">${avatarSVG(c.avatar, COLORS[c.color % 16])}</span><b>${esc(c.name)}</b><i class="vx">${SHADES_SVG}</i></button>`;
  return {
    build(el) {
      this.el = el;
      document.body.style.setProperty('--me2', g.color + '55');
      el.innerHTML = `<div class="row"><span class="pill" style="background:${g.color};color:#0b0620">TEAM ${esc(g.teamName)}</span><span class="spacer"></span><span class="timer"></span></div>
        <div class="vhead"><i>${MOLE_SVG(g.color)}</i><div class="hx">WHO’S THE MOLE?</div></div>
        <div class="sub">Argue it out loud first. Then tap the teammate you think was pulling for the other side.</div>
        <div class="dgrid vgrid">${g.vote.mates.map(card).join('')}</div>
        <div class="vstat sub"></div>${g.mole ? `<i class="molemark inline">${SHADES_SVG}</i>` : ''}`;
      el.querySelector('.vgrid').onclick = (e) => {
        const b = e.target.closest('.vcard'); if (!b) return;
        input({ k: 'vote', id: b.dataset.id }); this.mine = b.dataset.id; this.paint();
        sound.play('stamp'); buzz([20, 30, 60]);
        const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 28, colors: [g.color, '#fff', '#FFE600'], speed: 560 });
        b.animate([{ transform: 'scale(.85) rotate(-4deg)' }, { transform: 'scale(1.12) rotate(3deg)' }, { transform: 'none' }], { duration: 360, easing: 'ease-out' });
      };
      el.querySelectorAll('.vcard').forEach((c, i) => c.animate([{ transform: 'scale(0) rotate(-10deg)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 420, delay: i * 50, easing: 'ease-out', fill: 'backwards' }));
      sound.play('drumroll'); buzz([60, 60, 140]);
      this.mine = g.vote.mine; this.srv = g.vote.mine; this.paint(); this.update(s);
    },
    paint() {
      this.el.querySelectorAll('.vcard').forEach((b) => b.classList.toggle('on', b.dataset.id === this.mine));
      const who = g.vote.mates.find((c) => c.id === this.mine);
      this.el.querySelector('.vstat').innerHTML = who ? `You’re pointing at <b style="color:${COLORS[who.color % 16]}">${esc(who.name)}</b>. Change your mind any time.` : 'No vote yet. Who looked too relaxed?';
    },
    update(s2) {
      const v = s2.game?.vote; if (!v) return;
      if (v.mine !== this.srv) { this.srv = v.mine; if (v.mine) { this.mine = v.mine; this.paint(); } } // e.g. after a reconnect
      setTimer(this.el.querySelector('.timer'), left(s2.game.ends));
    },
  };
}
// The reveal plays on the TV; the phone drums along and lands your own result as the cards flip.
function viewTugReveal(s) {
  const g = s.game, r = g.reveal;
  return {
    build(el) {
      el.classList.add('center');
      el.innerHTML = `<div class="revw"><i class="rmole">${MOLE_SVG(g.color)}</i><div class="hx">EYES ON THE TV</div><div class="sub">Unmasking the mole of TEAM ${esc(g.teamName)}…</div></div><div class="revout"></div>`;
      sound.play('drumroll'); buzz([30, 50, 30, 50, 30, 50, 30]);
      const start = g.ends - (r.dur || 7) * 1000;
      this.to = setTimeout(() => this.land(el), Math.max(0, start + 3200 - net.now()));
    },
    land(el) {
      const mc = COLORS[r.mole.color % 16];
      let head, line, cls, pts = 0;
      if (r.me) {
        if (r.caught) { head = 'BUSTED!'; line = 'Your team saw right through you.'; cls = 'bad'; }
        else { pts = 300 + (r.lost ? 200 : 0); head = 'GOT AWAY WITH IT!'; line = r.lost ? 'Clean getaway, and your team sank. Perfect sabotage.' : 'Nobody pinned it on you.'; cls = 'good'; }
      } else if (r.gotIt) { pts = 100; head = 'YOU SPOTTED IT!'; line = `It was ${esc(r.mole.name)}.`; cls = 'good'; }
      else { head = 'FOOLED!'; line = `It was <b style="color:${mc}">${esc(r.mole.name)}</b> all along.`; cls = 'bad'; }
      el.querySelector('.revw').classList.add('done');
      const out = el.querySelector('.revout');
      out.innerHTML = `<div class="revcard ${cls}"><span class="av">${avatarSVG(r.mole.avatar, mc)}<i>${SHADES_SVG}</i></span><div class="hx">${head}</div><div class="sub">${line}</div>${pts ? `<div class="pill">+${pts}</div>` : ''}</div>`;
      rankIn(out.querySelector('.hx'));
      if (cls === 'good') { flash('#b6ff00'); fx.confetti(100, [g.color, '#fff', '#FFE600', '#B6FF00']); sound.play('fanfare'); }
      else { flash('#ff4d4d'); shake(root, 14, 450); sound.play('nope'); }
    },
    exit() { clearTimeout(this.to); },
  };
}
// The gallery: joined late (or not in this game)? Pick a side and cheer. Cheers give your team a
// small push and light up the crowd meter on the TV.
function viewTugFan(s) {
  const gl = s.gallery, teams = gl.teams;
  if (['moleVote', 'moleReveal'].includes(gl.sub)) {
    return { build(el) { el.classList.add('center'); el.innerHTML = `<div class="vhead"><i>${MOLE_SVG('#FFE600')}</i></div><div class="hx">MOLE HUNT</div><div class="sub">Each team is voting on who pulled for the other side. You saw the whole thing from the couch. Tell them!</div>${emoteBar('POINT FINGERS')}`; } };
  }
  if (gl.fan < 0) {
    return {
      build(el) {
        el.classList.add('center');
        el.innerHTML = `<div class="sub" style="font-family:Bungee;letter-spacing:.14em;color:#ffe600">YOU’RE IN THE CROWD</div><div class="hx">PICK A SIDE</div>
          <div class="sub">This match started without you, but the crowd counts. Your cheers push the rope for your team.</div>
          <div class="fanpick">${[0, 1].map((t) => `<button class="fanbtn" data-t="${t}" style="--c:${teams[t].color}"><i>${CREST[t](teams[t].color)}</i><b>${esc(teams[t].name)}</b></button>`).join('')}</div>`;
        el.querySelector('.fanpick').onclick = (e) => {
          const b = e.target.closest('.fanbtn'); if (!b || this.done) return; this.done = true;
          const t = +b.dataset.t; input({ k: 'side', team: t });
          b.classList.add('chosen'); sound.play('fanfare'); buzz([40, 40, 120]); flash(teams[t].color, 500);
          fx.confetti(80, [teams[t].color, '#fff', '#FFE600']);
        };
      },
    };
  }
  const t = gl.fan, col = teams[t].color;
  let pend = 0, timer = 0, n = 0, pad = null;
  const sp = speedo();
  const live = (g) => g?.sub === 'pull';
  return {
    build(el) {
      document.body.style.setProperty('--me2', col + '55');
      el.classList.add('full');
      pad = eyesUpPad(el, {
        color: col, crest: CREST[t](col), disabled: !live(gl), title: live(gl) ? 'CHEER!' : 'GET LOUD',
        hint: `CROWD · TEAM ${teams[t].name} · watch the TV`,
        onTap() {
          if (!live(S?.gallery)) return;
          pend++; n++; sp.hit(); buzz(6);
          if (n % 3 === 0) sound.play('tap');
          if (n % 20 === 0) { fx.pop(['WOOO!', 'GO GO GO!', 'PULL!', 'YEAH!'][(n / 20) % 4 | 0], fx.w / 2, fx.h * 0.22, col, 34); sound.play('pop'); }
        },
      });
      pad.el.classList.add('fanpad');
      pad.sub(live(gl) ? 'Every cheer nudges the rope' : 'Cheers count while the rope is live');
      timer = setInterval(() => {
        if (pend) { input({ k: 'cheer', n: Math.min(10, pend) }); pend = 0; }
        pad.heat(sp.rate / 12);
      }, 150);
      this.live = live(gl);
    },
    update(s2) {
      const g2 = s2.gallery; if (!g2 || !pad) return;
      const on = live(g2);
      if (on !== this.live) {
        this.live = on; pad.enable(on); pad.title(on ? 'CHEER!' : 'GET LOUD');
        pad.sub(on ? 'Every cheer nudges the rope' : 'Cheers count while the rope is live');
        if (on) { buzz(120); fx.pop('CHEER!', fx.w / 2, fx.h * 0.45, col, 70, 0.9); }
      }
    },
    event(m) {
      if (!(m.t === 'g' && m.k === 'f') || !pad) return;
      const mine = t === 0 ? -m.p : m.p;
      $('#vig').className = 'vig' + (mine < -0.25 ? ' bad' : mine > 0.25 ? ' good' : '');
    },
    exit() { clearInterval(timer); $('#vig').className = 'vig'; },
  };
}

// ------------------------------------------------------------ ZOOMIES
function viewZoomies(s) {
  const g = s.game, dog = DOGS[g.breed];
  let pend = 0, timer = 0, sy = 0, sid = -1, raf = 0, cv, phase = 0, lastX = 0, stun = 0, juice = null;
  const LEN = g.len || 1000;
  if (g.sub === 'raceEnd') return { build(el) { const r = g.result; const extra = r ? [r.trips ? `tripped ${r.trips}×` : '', r.zooms ? `${r.zooms}× zoomies` : '', r.chases ? `chased ${r.chases} squirrel${r.chases > 1 ? 's' : ''}` : ''].filter(Boolean) : []; el.classList.add('center'); el.innerHTML = `<div class="sub">RACE ${g.race} OF ${g.races}</div><div class="bigrank">${r ? ord(r.place) : '—'}</div>${r ? medal(r.place) : ''}<div class="sub">${r && r.time ? `${r.time}s` : 'Didn’t finish'}${extra.length ? ' · ' + extra.join(' · ') : ''}</div><div class="hx" style="color:#b6ff00">+<span class="cu">0</span></div><div class="sub">Look at the TV for the podium</div>`; rankIn(el.querySelector('.bigrank')); countUp(el.querySelector('.cu'), r ? r.pts : 0, 900); } };
  return {
    build(el) {
      el.innerHTML = `<div class="row"><span class="pill" style="background:#b6ff00;color:#0b0620">LANE ${g.lane + 1} · ${dog[0]}</span><span class="spacer"></span><span class="zbones">${BONE.repeat(3)}</span><span class="pill">RACE ${g.race}/${g.races}</span></div>
        <div class="minitrack">${(g.mud || []).map(([o, w]) => `<span class="mud" style="left:${o / LEN * 100}%;width:${Math.max(2, w / LEN * 100)}%"></span>`).join('')}${(g.bones || []).map((o) => `<span class="bn" style="left:${o / LEN * 100}%"></span>`).join('')}${(g.obs || []).map((o) => `<span class="ob" style="left:${o / LEN * 100}%"></span>`).join('')}<span class="flag"></span><span class="me" style="left:0%">${avatarSVG(S.me.avatar, COLORS[S.me.color % 16])}</span></div><div class="warn"></div>
        <button class="mash" style="--bc:#b6ff00;flex:1"><canvas width="240" height="120" style="width:200px;height:100px;display:block;margin:0 auto"></canvas><span class="lbl">${g.sub === 'ready' ? 'ON YOUR MARKS' : 'TAP TO RUN'}<small class="n">${g.sub === 'ready' ? 'Tap fast · jump for bones · freeze for squirrels on the TV' : 'Swipe up to jump'}</small></span></button>
        <button class="btn mash jump" style="--bc:#ffe600">JUMP ⤒</button>${heatBar()}`;
      cv = el.querySelector('canvas'); const x = cv.getContext('2d');
      const pad = el.querySelectorAll('.mash')[0], jump = el.querySelector('.jump');
      juice = mashJuice(pad, el.querySelector('.heat'), '#B6FF00');
      pad.addEventListener('pointerdown', (e) => { e.preventDefault(); sy = e.clientY; sid = e.pointerId; if (S?.game?.sub !== 'race' || S.game.place) return; pend++; juice.hit(e); pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 50); });
      pad.addEventListener('pointerup', (e) => { if (e.pointerId === sid && sy - e.clientY > 45) doJump(); sid = -1; });
      pad.addEventListener('pointermove', (e) => { if (e.pointerId === sid && sy - e.clientY > 60) { doJump(); sid = -1; } });
      jump.addEventListener('pointerdown', (e) => { e.preventDefault(); doJump(); });
      function doJump() { if (S?.game?.sub !== 'race') return; input({ k: 'jump' }); buzz(20); sound.play('jump'); const r = jump.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top, { n: 14, colors: ['#FFE600', '#fff'], speed: 500, g: 1400 }); }
      timer = setInterval(() => { if (pend) { input({ k: 'tap', n: Math.min(10, pend) }); pend = 0; } }, 100);
      const loop = () => { x.clearRect(0, 0, 240, 120); x.save(); x.translate(100, 108); x.scale(1.6, 1.6); if (stun) x.rotate(Math.sin(performance.now() / 40) * 0.3); drawDog(x, dog, phase, { glow: '#b6ff00', tongue: true }); x.restore(); raf = requestAnimationFrame(loop); };
      loop();
      this.el = el;
    },
    update(s) {
      const g2 = s.game; const l = this.el.querySelector('.lbl');
      if (g2.sub === 'race' && l.firstChild.textContent !== 'TAP TO RUN' && !g2.place) { l.firstChild.textContent = 'TAP TO RUN'; buzz(200); fx.pop('GO!', fx.w / 2, fx.h * 0.45, '#B6FF00', 90, 0.9); }
      if (g2.place) { l.firstChild.textContent = `FINISHED ${ord(g2.place)}!`; l.querySelector('.n').textContent = 'Nice run'; }
    },
    event(m) {
      if (!this.el) return;
      if (m.t === 'g' && m.k === 'f') {
        this.el.querySelector('.minitrack .me').style.left = (m.x / LEN * 100) + '%';
        phase += (m.x - lastX) * 0.25; lastX = m.x; stun = m.s;
        const w = this.el.querySelector('.warn');
        const near = m.n >= 0 && m.n < 40 && !m.a;
        // m.q (squirrel on the TV) is left out on purpose: the warning only shows on the big screen
        w.classList.toggle('on', near || !!m.c);
        w.textContent = m.c ? 'SQUIRREL! WATCH THE TV' : m.s ? 'OOF! SHAKE IT OFF' : near ? 'JUMP!' : m.z ? 'ZOOMIES!!' : m.m ? 'MUD! JUMP OUT' : m.a ? 'WHEEE' : '';
        this.el.querySelectorAll('.zbones svg').forEach((b, i) => b.classList.toggle('got', i < (m.b || 0)));
        this.el.querySelector('.mash').classList.toggle('zoom', !!m.z);
        this.el.querySelector('.jump').classList.toggle('now', near);
        if (near && !this.warned) { this.warned = true; buzz(30); } if (!near) this.warned = false;
      } else if (m.t === 'ev') {
        if (m.k === 'chase') { buzz([200, 60, 200]); sound.play('nope'); fx.pop('SQUIRREL!', fx.w / 2, fx.h * 0.4, '#FF8A00', 52); }
        else if (m.k === 'goodDog') { buzz([30, 40, 30]); sound.play('ding'); fx.pop('GOOD DOG!', fx.w / 2, fx.h * 0.4, '#B6FF00', 52); fx.confetti(40); }
        else if (m.k === 'bone') { buzz(25); sound.play('coin'); fx.pop('BONE!', fx.w / 2, fx.h * 0.3, '#fff7d6', 40, 0.8); }
        else if (m.k === 'zoom') { buzz([60, 30, 60, 30, 120]); sound.play('power'); fx.pop('ZOOMIES!', fx.w / 2, fx.h * 0.35, '#FF66F5', 64, 1.3); fx.confetti(60); }
        else if (m.k === 'mud') buzz(60);
      }
    },
    exit() { clearInterval(timer); cancelAnimationFrame(raf); juice?.stop(); },
  };
}

const BONE = '<svg viewBox="0 0 40 20"><path d="M8 4a4 4 0 0 1 7 2h10a4 4 0 1 1 7 4 4 4 0 1 1-7 4H15a4 4 0 1 1-7-4 4 4 0 0 1 0-6z"/></svg>';
// ------------------------------------------------------------ TICK TICK BOOM
const BOMB = `<svg class="bombimg" viewBox="0 0 100 100"><defs><radialGradient id="bg1" cx=".35" cy=".35"><stop offset="0" stop-color="#ff8080"/><stop offset="1" stop-color="#3a0000"/></radialGradient></defs><circle cx="46" cy="58" r="34" fill="url(#bg1)" stroke="#ff4d4d" stroke-width="3" style="filter:drop-shadow(0 0 10px #ff2020)"/><rect x="38" y="18" width="16" height="10" rx="2" fill="#2a2a36"/><path d="M46 18 Q56 4 72 10" stroke="#c8a878" stroke-width="4" fill="none"/><circle cx="74" cy="9" r="6" fill="#ffe600"><animate attributeName="r" values="4;8;4" dur=".25s" repeatCount="indefinite"/></circle></svg>`;
// Right answer: you choose who gets the bomb. Left and right mean your neighbours around the ring on
// the TV, so you can throw it without looking down; the faces below let you pick anyone (or get revenge).
function viewBoomAim(s) {
  const a = s.game.holding.aim;
  const face = (c, cls) => (c ? `<button class="thr ${cls}" data-id="${esc(c.id)}" style="--c:${COLORS[c.color % 16]}"><span class="av">${avatarSVG(c.avatar, COLORS[c.color % 16])}</span><b>${esc(c.name)}</b></button>` : '<span></span>');
  return {
    build(el) {
      el.innerHTML = `<div class="row"><span class="pill" style="background:#b6ff00;color:#0b0620">NAILED IT</span><span class="spacer"></span><span class="timer"></span></div>
        <div class="hx aimh">WHO GETS IT?</div>
        <div class="lr">${face(a.l, 'side l')}${face(a.r, 'side r')}</div>
        <div class="elabel">OR THROW IT AT ANYONE</div>
        <div class="anyone">${a.all.map((c) => face(c, 'mini' + (c.id === a.back ? ' back' : ''))).join('')}</div>`;
      el.style.justifyContent = 'center';
      el.onclick = (e) => {
        const b = e.target.closest('.thr'); if (!b || this.done) return; this.done = true;
        setTimeout(() => { if (this.el?.isConnected) { this.done = false; this.el.querySelectorAll('.chosen').forEach((c) => c.classList.remove('chosen')); } }, 700); // throw refused (target just got the other bomb): let them pick again
        input({ k: 'throw', to: b.dataset.id }); b.classList.add('chosen'); buzz(40);
        const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 30, colors: ['#FFB000', '#FF2E88', '#fff'], speed: 700 });
      };
      el.querySelectorAll('.thr').forEach((c, i) => c.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 300, delay: i * 30, fill: 'backwards' }));
      sound.play('select'); buzz([30, 30, 30]);
      this.el = el;
    },
    update(s2) { const t = this.el.querySelector('.timer'); const ends = s2.game?.holding?.aim?.ends; if (t && ends) setTimer(t, left(ends)); },
  };
}
// Drop 2 "Talk": shout it, a judge rules on it, and the knocked-out crowd snips fuses.
const GAVEL = '<svg class="gavel" viewBox="0 0 100 100"><rect x="10" y="80" width="50" height="13" rx="6" fill="#A259FF" stroke="#140a2e" stroke-width="5"/><g transform="rotate(-38 50 46)"><rect x="45" y="44" width="11" height="48" rx="5" fill="#C8874A" stroke="#140a2e" stroke-width="5"/><rect x="20" y="20" width="60" height="28" rx="9" fill="#FFB000" stroke="#140a2e" stroke-width="5"/><rect x="13" y="15" width="13" height="38" rx="6" fill="#FFE08A" stroke="#140a2e" stroke-width="5"/><rect x="74" y="15" width="13" height="38" rx="6" fill="#FFE08A" stroke="#140a2e" stroke-width="5"/><path d="M32 27 L58 27" stroke="#fff6" stroke-width="5" stroke-linecap="round"/></g></svg>';
const SCISSORS = '<svg class="scis" viewBox="0 0 100 100" fill="none" stroke-linecap="round"><path d="M48 46 L95 20" stroke="#140a2e" stroke-width="15"/><path d="M48 54 L95 80" stroke="#140a2e" stroke-width="15"/><path d="M48 46 L95 20" stroke="#E8F4FF" stroke-width="8"/><path d="M48 54 L95 80" stroke="#E8F4FF" stroke-width="8"/><path d="M33 38 L55 57 M33 62 L55 43" stroke="#FF2E88" stroke-width="9"/><circle cx="22" cy="29" r="14" stroke="#FF2E88" stroke-width="9"/><circle cx="22" cy="71" r="14" stroke="#FF2E88" stroke-width="9"/><circle cx="50" cy="50" r="5" fill="#FFE600"/></svg>';
const BOOM_MEGA = '<svg class="mega" viewBox="0 0 100 100"><path d="M14 40 L46 26 L46 74 L14 60 Z" fill="#FFE600" stroke="#140a2e" stroke-width="6" stroke-linejoin="round"/><path d="M46 26 L82 10 L82 90 L46 74 Z" fill="#FF8A00" stroke="#140a2e" stroke-width="6" stroke-linejoin="round"/><path d="M22 62 L28 84 L40 84 L36 66" fill="#FFE600" stroke="#140a2e" stroke-width="6" stroke-linejoin="round"/><path d="M90 30 Q98 50 90 70" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"><animate attributeName="opacity" values="1;.2;1" dur=".6s" repeatCount="indefinite"/></path></svg>';
const htag = (on) => (on ? '<span class="bhtag">HOUSE</span>' : '');
function stampPhone(text, col, sub = '') {
  const d = document.createElement('div'); d.className = 'pstamp'; d.style.setProperty('--sc', col);
  d.innerHTML = `${sub ? `<small>${esc(sub)}</small>` : ''}${esc(text)}`;
  document.body.appendChild(d);
  d.animate([{ transform: 'translate(-50%,-50%) scale(3) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.92) rotate(-8deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(-8deg)', opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.2,.9,.3,1.2)' }).onfinish = () => d.remove();
}
// You've got the bomb: shout something that fits, out loud. The judge rules on it. Typing still works.
function viewBoomHold(s) {
  const g = s.game, h = g.holding;
  return {
    build(el) {
      el.innerHTML = `<div class="bshout">
        <div class="row bjrow">${htag(h.house)}<span class="spacer"></span><span class="jpill">${GAVEL}<b class="jn"></b></span></div>
        <div class="bombscr bshead">${BOMB}<div class="prompt"><small>YOU’VE GOT THE BOMB! NAME…</small>${esc(h.label.toUpperCase())}</div></div>
        <button class="shoutpad">${BOOM_MEGA}<b>SHOUT IT!</b><small class="sp2"></small></button>
        <form class="row bf"><input class="t bi" maxlength="30" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="TYPE IT FAST" enterkeyhint="send"><button class="btn sm" style="font-size:20px;padding:16px;--bc:#ffb000">PASS</button></form>
        <div class="fb sub" style="text-align:center;min-height:22px"></div>
        <div class="row bacts"><button class="btn ghost sm typei">TYPE INSTEAD</button><span class="spacer"></span>${h.swapped ? '' : '<button class="btn ghost sm swap">SWAP (ONCE)</button>'}</div>
      </div>`;
      this.el = el; this.typing = false;
      const f = el.querySelector('.bf'), i = el.querySelector('.bi');
      f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (!v) return; this.last = v; input({ k: 'answer', text: v }); i.value = ''; };
      const sw = el.querySelector('.swap'); if (sw) sw.onclick = () => { input({ k: 'swap' }); if (this.typing) i.focus(); };
      el.querySelector('.typei').onclick = () => { this.chose = !this.typing; this.setTyping(!this.typing, true); };
      const pad = el.querySelector('.shoutpad');
      pad.onclick = (e) => {
        const now = Date.now(); if (now - (this.shoutAt || 0) < 1200 || pad.classList.contains('wait')) return; this.shoutAt = now;
        if (this.nojudge) { pad.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 220 }); buzz(60); this.setTyping(true, true); return; }
        input({ k: 'shout' }); buzz([30, 30, 60]); sound.play('stamp');
        fx.ring(e.clientX || fx.w / 2, e.clientY || fx.h / 2, '#FFE600', 160, 0.5, 10);
        fx.burst(e.clientX || fx.w / 2, e.clientY || fx.h / 2, { n: 30, colors: ['#FFE600', '#FF8A00', '#fff'], speed: 700 });
        pad.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 260 });
      };
      buzz([100, 50, 100]); sound.play('fuse');
      el.querySelector('.bombimg').animate([{ transform: 'scale(0) rotate(-200deg)' }, { transform: 'scale(1.2) rotate(10deg)' }, { transform: 'none' }], { duration: 450, easing: 'ease-out' });
      pad.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.06)' }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 120, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' });
      const beat = () => { if (!this.el) return; const d = this.d; sound.play('tick'); buzz(d ? 25 : 12); this.el.querySelector('.prompt')?.animate([{ transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 160 }); this.hb = setTimeout(beat, d ? 300 : 800); };
      this.hb = setTimeout(beat, 500);
      this.sp = setInterval(() => { const b = this.el?.querySelector('.bombimg'); if (!b) return; const r = b.getBoundingClientRect(); fx.burst(r.left + r.width * 0.74, r.top + r.height * 0.09, { n: this.d ? 5 : 2, colors: ['#FFE600', '#FF8A00', '#fff'], speed: 240, size: 2, life: 0.4, g: 500 }); }, 110);
      this.update(s);
    },
    setTyping(on, focus) {
      this.typing = on; const el = this.el; if (!el) return;
      el.querySelector('.bshout').classList.toggle('typing', on);
      el.querySelector('.typei').textContent = on ? (this.nojudge ? 'NO JUDGE FREE' : 'BACK TO SHOUTING') : 'TYPE INSTEAD';
      el.querySelector('.typei').disabled = on && this.nojudge;
      if (on && focus) { const i = el.querySelector('.bi'); i.focus(); setTimeout(() => i.focus(), 100); }
    },
    update(s2) {
      const h2 = s2.game?.holding; if (!h2 || !this.el) return;
      const d = !!h2.danger; this.el.classList.toggle('danger-scr', d); $('#vig').className = 'vig' + (d ? ' bad' : '');
      if (d && !this.d) { buzz([40, 40, 40, 40, 40]); fx.pop('HURRY!', fx.w / 2, fx.h * 0.12, '#FF4D4D', 34); }
      this.d = d;
      const nj = !h2.judge;
      if (nj !== this.nojudge) {
        this.nojudge = nj;
        this.el.querySelector('.jpill').classList.toggle('none', nj);
        this.el.querySelector('.shoutpad').classList.toggle('off', nj);
        if (nj) { this.setTyping(true, true); const fb = this.el.querySelector('.fb'); fb.textContent = 'No judge free right now: type it!'; fb.style.color = '#ffb000'; }
        else if (this.typing && !this.chose) this.setTyping(false);
      }
      const jn = this.el.querySelector('.jn'); const jt = nj ? 'NO JUDGE' : 'JUDGE ' + h2.judge; if (jn.textContent !== jt) jn.textContent = jt;
      const pad = this.el.querySelector('.shoutpad'), sp2 = this.el.querySelector('.sp2');
      const setT = (e, t) => { if (e.textContent !== t) e.textContent = t; };
      if (h2.waiting && !pad.classList.contains('wait')) sound.play('drumroll');
      pad.classList.toggle('wait', !!h2.waiting);
      setT(pad.querySelector('b'), h2.waiting ? 'JUDGE SAYS…' : 'SHOUT IT!');
      setT(sp2, h2.waiting ? (h2.typed ? `“${h2.typed.toUpperCase()}” is with ${h2.judge}` : `${h2.judge} is deciding. Keep shouting!`) : (h2.house ? `Say it out loud, then tap. ${h2.judge || 'The judge'} decides.` : `Say it out loud, then tap so ${h2.judge || 'the judge'} rules`));
    },
    event(m) {
      const fb = this.el?.querySelector('.fb'); if (!fb) return;
      if (m.k === 'nope') {
        fb.textContent = m.why === 'used' ? 'Already said! Try another' : `Hmm, “${(this.last || '').toUpperCase()}” doesn’t count`; fb.style.color = '#ff8080';
        this.el.querySelector('.bf').classList.add('shake'); setTimeout(() => this.el?.querySelector('.bf')?.classList.remove('shake'), 400); buzz(60); sound.play('nope');
      } else if (m.k === 'toJudge') { fb.textContent = `Sent to ${m.judge || 'the judge'}. Fingers crossed…`; fb.style.color = '#ffe600'; sound.play('pop'); }
      else if (m.k === 'nojudge') { this.chose = true; this.setTyping(true, true); fb.textContent = 'No judge free right now: type it!'; fb.style.color = '#ffb000'; }
      else if (m.k === 'judged' && !m.yes) {
        stampPhone(m.why === 'used' ? 'ALREADY SAID!' : 'OVERRULED!', '#FF4D4D', `${m.judge || 'THE JUDGE'} SAYS NO`);
        shake(root, 16, 450); buzz([200, 60, 200]); sound.play('nope'); setTimeout(() => sound.play('stamp'), 120);
        fb.textContent = 'Overruled! Try another one'; fb.style.color = '#ff8080';
      }
    },
    exit() { clearTimeout(this.hb); clearInterval(this.sp); this.el = null; $('#vig').className = 'vig'; },
  };
}
// You're the judge: did they name a thing that fits? Big YES / NO, taps ignored for a beat so a thumb
// already on the glass can't rule by accident.
function viewBoomJudge(s) {
  const j = s.game.judge, c = j.holder || {}, col = COLORS[(c.color || 0) % 16];
  return {
    build(el) {
      el.innerHTML = `<div class="jcard" style="--hc:${col}">
        <div class="jhead">${GAVEL}<span>YOU’RE THE JUDGE</span></div>
        <div class="jface"><span class="av">${avatarSVG(c.avatar || 0, col)}</span>${BOMB}</div>
        <div class="jq">DID <b>${esc(c.name || '')}</b> NAME<span class="jcat">${htag(j.house)}${esc(j.label.toUpperCase())}?</span></div>
        ${j.text ? `<div class="jtext"><small>THEY TYPED</small>“${esc(j.text.toUpperCase())}”</div>` : '<div class="jshout"><b>THEY SAY THEY SAID IT!</b><span>Listen up: only you decide.</span></div>'}
        <div class="jbtns"><button class="jb yes" data-y="1">YES</button><button class="jb no" data-y="0">NO</button></div>
      </div>`;
      this.el = el; this.armAt = Date.now() + 400; this.sent = false;
      el.querySelector('.jbtns').onclick = (e) => {
        const b = e.target.closest('.jb'); if (!b || b.disabled || this.sent) return;
        const j2 = S?.game?.judge; if (!j2 || Date.now() < this.armAt || net.now() < j2.opens) return;
        this.sent = true; const yes = b.dataset.y === '1';
        input({ k: 'verdict', bomb: j2.bomb, win: j2.win, yes });
        el.querySelectorAll('.jb').forEach((x) => (x.disabled = true)); b.classList.add('picked');
        const r = b.getBoundingClientRect();
        fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 40, colors: yes ? ['#B6FF00', '#fff', '#00FFA3'] : ['#FF4D4D', '#fff', '#FF8A00'], speed: 800 });
        stampPhone(yes ? 'YES!' : 'OVERRULED!', yes ? '#B6FF00' : '#FF4D4D', 'THE JUDGE SAYS'); sound.play('stamp'); buzz(yes ? [40, 30, 80] : [160]);
        el.querySelector('.gavel')?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-40deg)' }, { transform: 'rotate(12deg)' }, { transform: 'none' }], { duration: 380 });
        setTimeout(() => { if (this.el) { this.sent = false; } }, 1500); // the card normally closes or moves on; if not, let them rule again
      };
      el.querySelector('.jcard').animate([{ transform: 'scale(.4) rotate(-6deg)', opacity: 0 }, { transform: 'scale(1.05) rotate(1deg)', opacity: 1 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      sound.play('creak'); buzz([40, 40, 40]);
      this.update(s);
    },
    update(s2) {
      const j2 = s2.game?.judge; if (!j2 || !this.el) return;
      const armed = Date.now() >= this.armAt && net.now() >= j2.opens;
      this.el.querySelectorAll('.jb').forEach((x) => { if (!this.sent) x.disabled = !armed; });
      const sh = this.el.querySelector('.jshout');
      if (sh) { const on = !!j2.shout; if (on && !sh.classList.contains('on')) { buzz([80, 40, 80]); sound.play('drumroll'); } sh.classList.toggle('on', on); }
      if (!armed && !this.rearm) this.rearm = setTimeout(() => { this.rearm = null; if (this.el) this.update(S); }, 120);
    },
    exit() { clearTimeout(this.rearm); this.el = null; },
  };
}
// Knocked out, still in it: snip the fuses, boo the judge, heckle.
function viewBoomOut(s) {
  const g = s.game;
  return {
    build(el) {
      el.classList.add('center', 'bout');
      el.innerHTML = `<div class="hx" style="color:#ff4d4d">BOOM.</div><div class="sub">You’re out${g.place ? ` in ${ord(g.place)} place` : ''}. You’ve still got a job:</div>
        <div class="snipbox"><div class="sniph">${SCISSORS}<b>SNIP THE FUSE</b></div><div class="snips"></div><div class="snipnote sub"></div></div>
        <button class="btn sm boob" style="--bc:#FF8A00">BOO THE JUDGE</button>
        <div class="reacts" style="width:100%">${REACTS.map(([w, c], i) => `<button data-r="${i}" style="--c:${c}">${w}</button>`).join('')}</div>${emoteBar('OR SHOUT SOMETHING')}`;
      this.el = el;
      el.querySelector('.reacts').onclick = (e) => { const b = e.target.closest('button'); if (b) { input({ k: 'react', r: +b.dataset.r }); buzz(10); const r = b.getBoundingClientRect(); fx.pop(REACTS[+b.dataset.r][0], r.left + r.width / 2, r.top - 8, REACTS[+b.dataset.r][1], 24, 0.8); } };
      el.querySelector('.snips').onclick = (e) => {
        const b = e.target.closest('.snipbtn'); const sn = S?.game?.snip; if (!b || !sn) return;
        if (net.now() < sn.ready || Date.now() - (this.tapAt || 0) < 500) { b.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 200 }); buzz(20); return; }
        this.tapAt = Date.now(); input({ k: 'snip', to: b.dataset.id });
        const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height * 0.3, { n: 30, colors: ['#E8F4FF', '#FF2E88', '#FFE600'], speed: 600 });
        b.querySelector('.scis')?.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-25deg) scale(1.4)' }, { transform: 'rotate(10deg) scale(1.2)' }, { transform: 'none' }], { duration: 400 });
      };
      el.querySelector('.boob').onclick = () => {
        const bo = S?.game?.boo; if (!bo || this.booSeq === bo.seq) return; this.booSeq = bo.seq;
        input({ k: 'boo' }); sound.play('nope'); buzz([30, 30, 30]); fx.pop('BOOOO!', fx.w / 2, fx.h * 0.5, '#FF8A00', 40);
      };
      const seen = `${g.round}:${g.place}`; if (g.sub !== 'ready' && viewBoomOut.seen !== seen) buzz(300); viewBoomOut.seen = seen; // once, not every time a judge card closes
      const loop = () => { this.ring(); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop);
      this.update(s);
    },
    ring() {
      const sn = S?.game?.snip; if (!sn || !this.el) return;
      const p = Math.max(0, Math.min(1, 1 - (sn.ready - net.now()) / sn.cd)), ready = p >= 1;
      this.el.querySelectorAll('.snipbtn').forEach((b) => { b.style.setProperty('--p', p.toFixed(3)); b.classList.toggle('ready', ready); });
      if (ready && this.wasReady === false) { buzz(25); sound.play('pop'); }
      this.wasReady = ready;
      const note = this.el.querySelector('.snipnote'); const t = ready ? 'Tap a face: -1 second off their fuse' : `Sharpening… ${Math.ceil((sn.ready - net.now()) / 1000)}s`;
      if (note.textContent !== t) note.textContent = t;
    },
    update(s2) {
      const g2 = s2.game; if (!g2 || !this.el) return;
      const sn = g2.snip, box = this.el.querySelector('.snipbox');
      box.classList.toggle('off', !sn || !sn.targets.length);
      const key = sn ? sn.targets.map((t) => t.id + (t.danger ? '!' : '')).join('|') : '';
      if (key !== this.key) {
        this.key = key;
        const wrap = this.el.querySelector('.snips');
        wrap.innerHTML = sn ? sn.targets.map((t) => `<button class="snipbtn${t.danger ? ' hot' : ''}" data-id="${esc(t.id)}" style="--c:${COLORS[(t.color || 0) % 16]}"><span class="av">${avatarSVG(t.avatar || 0, COLORS[(t.color || 0) % 16])}</span>${SCISSORS}<b>${esc(t.name || '')}</b></button>`).join('') : '';
        if (!sn) this.el.querySelector('.snipnote').textContent = g2.sub === 'ready' ? 'Next round: get your scissors ready' : '';
        wrap.querySelectorAll('.snipbtn').forEach((b, i) => b.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 300, delay: i * 40, fill: 'backwards' }));
      }
      const bo = g2.boo, boob = this.el.querySelector('.boob');
      const show = !!bo && this.booSeq !== bo.seq && net.now() < bo.until;
      if (show && !boob.classList.contains('on')) { boob.textContent = `BOO ${bo.judge.slice(0, 12)}!`; boob.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 300 }); }
      boob.classList.toggle('on', show);
    },
    event(m) {
      if (m.k === 'snipped') { fx.pop(`SNIP! ${String(m.to || '').toUpperCase()} -1s`, fx.w / 2, fx.h * 0.3, '#E8F4FF', 30, 1.2); sound.play('trip'); buzz([20, 20, 60]); }
      else if (m.k === 'nope' && m.why === 'snip') fx.pop('TOO SHORT TO SNIP!', fx.w / 2, fx.h * 0.3, '#FF8A00', 26, 1);
    },
    exit() { cancelAnimationFrame(this.raf); this.el = null; },
  };
}
function viewBoom(s) {
  const g = s.game;
  if (g.holding && g.holding.aim) return viewBoomAim(s);
  if (g.holding) return viewBoomHold(s);
  if (g.judge) return viewBoomJudge(s);
  if (!g.alive) return viewBoomOut(s);
  return {
    build(el) {
      el.classList.add('center');
      const status = g.sub === 'ready' ? `<div class="hx">ROUND ${g.round}</div><div class="sub">${g.aliveCount} left. If the bomb lands on you, shout a thing that fits, fast.</div>`
        : g.sub === 'roundEnd' ? `<div class="hx" style="color:#b6ff00">${g.winner ? (g.winner === S.me.name ? 'YOU WIN!' : esc(g.winner) + ' WINS') : 'SURVIVED!'}</div><div class="sub">${g.aliveCount} still standing</div>`
        : `<div class="hx" style="color:#b6ff00">SAFE…</div><div class="sub">for now. The bomb is with ${esc((g.holders || []).join(' and '))}.</div>`;
      el.innerHTML = `${status}<div class="reacts" style="width:100%">${REACTS.map(([w, c], i) => `<button data-r="${i}" style="--c:${c}">${w}</button>`).join('')}</div>`;
      el.querySelector('.reacts').onclick = (e) => { const b = e.target.closest('button'); if (b) { input({ k: 'react', r: +b.dataset.r }); buzz(10); const r = b.getBoundingClientRect(); fx.pop(REACTS[+b.dataset.r][0], r.left + r.width / 2, r.top - 8, REACTS[+b.dataset.r][1], 24, 0.8); } };
      this.el = el;
    },
    update(s) { /* holders text refreshes via key when bombs move */ const sub = this.el.querySelector('.sub'); if (s.game.alive && s.game.sub === 'live' && sub) sub.textContent = `for now. The bomb is with ${(s.game.holders || []).join(' and ')}.`; },
  };
}

// ------------------------------------------------------------ HOUSE WORDS (lobby panel, drop 2 part D)
// Players drop secret words into the room's jar: things to draw (Scribble) or bomb categories (Tick Tick Boom).
// Collapsed by default so it never gets in the way of joining or the host's start button.
let houseOpen = false, houseKind = 'word';
const HOUSE_WHY = { dupe: 'Someone already put that one in!', mine: 'That’s your five. Legend.', full: 'The jar is full to the brim!', slow: 'Easy! One at a time.', short: 'A little longer?', letters: 'Secret words need A to Z letters so guesses can match.', closed: 'The jar closes once the games start.' };
const HOUSE_KIND = {
  word: { label: 'A THING TO DRAW', len: 24, ph: 'E.G. NAN’S CAT', note: 'Secret! It might turn up in Scribble.' },
  cat: { label: 'A BOMB CATEGORY', len: 28, ph: 'E.G. THINGS IN DAVE’S CAR', note: 'Secret! It might turn up in Tick Tick Boom.' },
};
function housePanel(box) {
  if (!box) return null;
  box.innerHTML = `<div class="hpanel${houseOpen ? ' open' : ''}">
    <button class="hhead" type="button"><span class="hjar"></span><b>ADD A HOUSE WORD</b><span class="hcount"></span><i class="chev"></i></button>
    <div class="hbody">
      <div class="htabs">${Object.entries(HOUSE_KIND).map(([k, v]) => `<button type="button" data-k="${k}" class="${k === houseKind ? 'on' : ''}">${v.label}</button>`).join('')}</div>
      <form class="hform"><input class="t hin" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><button class="btn sm hadd">ADD</button></form>
      <div class="hnote"></div>
    </div></div>`;
  const root2 = box.firstChild, inp = box.querySelector('.hin'), note = box.querySelector('.hnote');
  let st = null, jarN = -1, busy = 0, noteUntil = 0;
  const setKind = (k) => {
    houseKind = k; const v = HOUSE_KIND[k];
    inp.maxLength = v.len; inp.placeholder = v.ph; inp.value = inp.value.slice(0, v.len);
    box.querySelectorAll('.htabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    paint();
  };
  const paint = () => {
    const h = st?.data?.house; if (!h) return;
    const mine = h[houseKind] || 0, full = mine >= h.max;
    box.querySelector('.hadd').disabled = full;
    inp.disabled = full;
    if (Date.now() < noteUntil) return; // keep a "that didn't go in" message up for a moment
    note.classList.remove('bad');
    note.textContent = full ? `You’ve added all ${h.max}. The jar thanks you.` : `${HOUSE_KIND[houseKind].note} You’ve added ${mine}/${h.max}.`;
  };
  box.querySelector('.hhead').onclick = () => {
    houseOpen = !houseOpen; root2.classList.toggle('open', houseOpen); sound.play(houseOpen ? 'pop' : 'tap'); buzz(10);
    if (houseOpen) setTimeout(() => inp.focus(), 160);
  };
  box.querySelector('.htabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { setKind(b.dataset.k); sound.play('tap'); inp.focus(); } };
  box.querySelector('.hform').onsubmit = (e) => {
    e.preventDefault();
    const v = inp.value.replace(/\s+/g, ' ').trim();
    if (v.length < 2) { shake(box.querySelector('.hform'), 8, 300); buzz(40); return; }
    if (Date.now() - busy < 900) return;
    busy = Date.now();
    send({ t: 'house', kind: houseKind, text: v });
  };
  setKind(houseKind);
  return {
    update(s) {
      st = s; const h = s.data?.house; if (!h) return;
      const n = h.words + h.cats;
      if (n !== jarN) { if (jarN >= 0 && n > jarN) box.querySelector('.hjar').animate([{ transform: 'scale(1.4) rotate(-10deg)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.6,.4,1)' }); jarN = n; box.querySelector('.hjar').innerHTML = jarSVG(n); }
      box.querySelector('.hcount').textContent = `${(h.word || 0) + (h.cat || 0)}/${h.max * 2}`;
      paint();
    },
    event(m) {
      if (m.k !== 'house') return;
      busy = 0;
      if (m.ok) {
        inp.value = ''; noteUntil = 0;
        const r = inp.getBoundingClientRect(), j = box.querySelector('.hjar').getBoundingClientRect();
        const f = document.createElement('div'); f.className = 'hslip'; f.innerHTML = SLIP_SVG(meCol()); document.body.appendChild(f);
        f.style.left = r.left + r.width / 2 - 24 + 'px'; f.style.top = r.top + 'px';
        f.animate([{ transform: 'translate(0,0) rotate(0) scale(1)' }, { transform: `translate(${j.left - r.left - r.width / 2 + 34}px, ${j.top - r.top - 30}px) rotate(-340deg) scale(.5)`, offset: 0.8 }, { transform: `translate(${j.left - r.left - r.width / 2 + 34}px, ${j.top - r.top + 6}px) rotate(-360deg) scale(.3)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.4,0,.6,1)' }).onfinish = () => f.remove();
        setTimeout(() => { fx.pop('IN THE JAR!', fx.w / 2, j.top + 10, '#B6FF00', 30, 1); fx.burst(j.left + j.width / 2, j.top + j.height / 2, { n: 22, colors: [meCol(), '#fff', '#FFE600'], speed: 380 }); sound.play('coin'); buzz([20, 30, 40]); }, 520);
      } else {
        note.textContent = HOUSE_WHY[m.why] || 'Hmm, that didn’t go in.'; note.classList.add('bad'); noteUntil = Date.now() + 2600;
        shake(box.querySelector('.hform'), 8, 320); sound.play('nope'); buzz(60);
      }
    },
  };
}

// ------------------------------------------------------------ ROOM COURT (drop 2 part D)
// After a game, the TV asks the room a question; everyone taps a critter on their phone. Votes are secret.
function courtHead(c, tag = 'ROOM COURT') { return `<div class="row chead"><span class="cgavel">${GAVEL_SVG}</span><span class="pill cpill">${tag}</span><span class="spacer"></span><span class="timer t"></span></div>`; }
function viewCourt(s) {
  const c = s.data.court || { cands: [], step: 'vote' };
  const skipBtn = (label) => (s.isHost ? `<button class="btn sm ghost cskip">${label}</button>` : '');
  const wireSkip = (el) => { const b = el.querySelector('.cskip'); if (b) b.onclick = () => host('next'); };
  if (c.step === 'vote' && !c.voted) return {
    cls: 'courtv',
    build(el) {
      el.innerHTML = `${courtHead(c)}<div class="cq">${esc(c.q)}</div><div class="sub csub">Look at the TV, argue it out, then tap someone. It’s secret.</div>
        <div class="cfaces">${c.cands.map((p, i) => `<button class="cface" data-id="${esc(p.id)}" style="--c:${COLORS[p.color % 16]};animation-delay:${i * 0.04}s">${avatarSVG(p.avatar, COLORS[p.color % 16])}<b>${esc(p.name)}</b></button>`).join('')}</div>${skipBtn('SKIP TO THE VERDICT')}`;
      el.querySelector('.cfaces').onclick = (e) => {
        const b = e.target.closest('.cface'); if (!b || this.done) return; this.done = true;
        send({ t: 'court', id: b.dataset.id }); b.classList.add('chosen'); el.querySelector('.cfaces').classList.add('locked');
        const r = b.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 30, colors: [b.style.getPropertyValue('--c'), '#fff', '#FFD400'], speed: 600 }); sound.play('select'); buzz([30, 30, 60]);
        setTimeout(() => { if (this.el?.isConnected) { this.done = false; b.classList.remove('chosen'); this.el.querySelector('.cfaces')?.classList.remove('locked'); } }, 2500); // vote lost: let them tap again
      };
      wireSkip(el); this.el = el; sound.play('stamp'); buzz([60, 40, 60]);
    },
    update(s2) { setTimer(this.el.querySelector('.t'), left(s2.ends)); },
  };
  if (c.step === 'vote') return {
    cls: 'center',
    build(el) {
      const p = c.cands.find((q) => q.id === c.voted);
      el.innerHTML = `${courtHead(c)}<div class="stampgav">${GAVEL_SVG}</div><div class="hx" style="color:#ffd400;text-shadow:0 0 18px #ff8a00">VOTE LOCKED</div>
        ${p ? `<div class="myvote" style="--c:${COLORS[p.color % 16]}"><span class="av">${avatarSVG(p.avatar, COLORS[p.color % 16])}</span><span>You picked <b>${esc(p.name)}</b>. Shh.</span></div>` : ''}
        <div class="sub cwait"></div>${emoteBar('PLEAD YOUR CASE')}${skipBtn('SKIP TO THE VERDICT')}`;
      el.querySelector('.stampgav').animate([{ transform: 'rotate(40deg) scale(1.6)', opacity: 0 }, { transform: 'rotate(-60deg) scale(1)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-40deg)' }], { duration: 420, easing: 'cubic-bezier(.5,0,.6,1.4)', fill: 'both' });
      setTimeout(() => { shake(root, 8, 260); sound.play('stamp'); }, 250);
      wireSkip(el); this.el = el;
    },
    update(s2) {
      const c2 = s2.data.court; if (!c2) return; setTimer(this.el.querySelector('.t'), left(s2.ends));
      this.el.querySelector('.cwait').textContent = c2.votedN >= c2.of ? 'Everyone’s in. Verdict incoming!' : `${c2.votedN} of ${c2.of} have voted. Eyes on the TV.`;
    },
  };
  // reveal: the drumroll lines up with the TV, then the verdict lands
  return {
    cls: 'center',
    build(el) {
      el.innerHTML = `${courtHead(c, 'THE VERDICT')}<div class="cdrum"><span class="stampgav">${GAVEL_SVG}</span><div class="hx">ORDER!</div><div class="sub">The court has reached a verdict… look at the TV!</div><div class="dots3"><i></i><i></i><i></i></div></div><div class="cres"></div>${s.isHost ? '<button class="btn next cnext" style="display:none">SHOW STANDINGS</button>' : ''}`;
      const nx = el.querySelector('.cnext'); if (nx) nx.onclick = () => host('next');
      el.querySelector('.t').textContent = '';
      buzz([40, 80, 40, 80, 40, 80]);
      this.el = el;
      this.tm = setTimeout(() => this.land(), 2500);
    },
    land() {
      const el = this.el; if (!el?.isConnected) return;
      const v = c.verdict || { who: [], none: true };
      el.querySelector('.cdrum').remove();
      const nx = el.querySelector('.cnext'); if (nx) nx.style.display = '';
      const box = el.querySelector('.cres');
      const faces = (v.who || []).map((p) => `<span class="av" style="--c:${COLORS[p.color % 16]}">${avatarSVG(p.avatar, COLORS[p.color % 16])}</span>`).join('');
      if (v.mine) {
        box.innerHTML = `<div class="sub" style="font-family:Bungee;letter-spacing:.12em;color:#ffb000">THE COURT FINDS YOU</div><div class="vtitle">${esc(c.title)}</div><div class="hx" style="color:#b6ff00;text-shadow:0 0 20px #b6ff00">+<span class="cu">0</span></div>
          ${v.who.length > 1 ? `<div class="sub">Shared with ${esc(v.who.filter((p) => p.id !== S.me.id).map((p) => p.name).join(', '))}${v.hung ? '. Hung jury!' : ''}</div>` : '<div class="sub">The room has spoken. Wear it with pride.</div>'}`;
        countUp(box.querySelector('.cu'), v.pts, 900);
        flash('#ffd400', 700); shake(root, 14, 420); sound.play('stamp'); sound.play('fanfare'); buzz([80, 40, 80, 40, 240]);
        fx.confetti(140, ['#FFD400', '#FF8A00', '#fff', meCol()]); setTimeout(() => fx.fountain(fx.w / 2, fx.h, 70), 400);
      } else if (!v.who.length) {
        box.innerHTML = `<div class="hx" style="color:#ff66f5;text-shadow:0 0 20px #ff66f5">HUNG JURY</div><div class="sub">Nobody voted, so nobody scores. Next time, speak up!</div>`;
        sound.play('nope'); buzz(120);
      } else {
        box.innerHTML = `<div class="sub" style="font-family:Bungee;letter-spacing:.12em;color:#ffb000">THE COURT FINDS</div><div class="cwin">${faces}</div><div class="h" style="color:#fff">${esc(v.who.map((p) => p.name).join(' & '))}</div><div class="vtitle">${esc(c.title)}</div>
          <div class="sub">${v.hung ? 'Hung jury! Everyone tied gets ' : ''}+${v.pts} to the verdict.${v.myVotes ? ` You got ${v.myVotes} vote${v.myVotes > 1 ? 's' : ''} yourself.` : ''}</div>`;
        sound.play('stamp'); setTimeout(() => sound.play('ding'), 200); buzz(60); shake(root, 8, 260);
      }
      box.firstElementChild?.animate([{ transform: 'scale(2)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 400, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    },
    exit() { clearTimeout(this.tm); this.el = null; },
  };
}

// ------------------------------------------------------------ QUICK DRAW
// Your duel: the whole phone is a holster. Thumb down = holstered. On DRAW (on the TV, never here):
// lift and slam. Lifting early is a flinch, and a flinch is a misfire. The phone gives nothing away
// about timing; it only says what your thumb is doing and, after the shot, how it went.
const QD_GUN = (c = '#FFE600') => `<svg viewBox="0 0 200 120"><path d="M30 60 L120 60" stroke="#140a2e" stroke-width="0"/><rect x="20" y="30" width="110" height="40" rx="14" fill="${c}" stroke="#140a2e" stroke-width="7"/><rect x="124" y="37" width="40" height="26" rx="6" fill="#FF8A00" stroke="#140a2e" stroke-width="7"/><path d="M32 64 L66 64 L56 112 L24 112 Z" fill="#FF2E88" stroke="#140a2e" stroke-width="7" stroke-linejoin="round"/><path d="M70 70 A14 14 0 0 0 98 70" fill="none" stroke="#140a2e" stroke-width="7"/><rect x="34" y="38" width="56" height="7" rx="3" fill="#fff9"/></svg>`;
const QD_HOLSTER = '<svg viewBox="0 0 120 170"><path d="M14 20 Q60 4 106 20 L96 150 Q60 172 24 150 Z" fill="#9a5230" stroke="#140a2e" stroke-width="8" stroke-linejoin="round"/><path d="M26 40 Q60 28 94 40" fill="none" stroke="#e8a070" stroke-width="6" stroke-dasharray="8 8" stroke-linecap="round"/><circle cx="60" cy="96" r="18" fill="#FFE600" stroke="#140a2e" stroke-width="6"/><path d="M60 84 L64 93 L73 94 L66 100 L68 109 L60 104 L52 109 L54 100 L47 94 L56 93 Z" fill="#FF8A00"/></svg>';
function qdKey(g) {
  if (g.role === 'duel') return `quickdraw:${g.n}:duel:${g.sub === 'replay' ? 'after' : 'live'}`;
  return `quickdraw:${g.n}:${g.role}:${g.late ? 'late' : ''}`;
}
function viewQuickdraw(s) {
  const g = s.game || s.gallery;
  if (g.role === 'duel') return g.sub === 'replay' ? viewQdAfter(g) : viewQdDuel(g);
  return viewQdWatch(g);
}
function viewQdDuel(g0) {
  const col = meCol();
  let el, pad, ptrs = new Set(), state = 'idle', over = false, motion = null;
  const T = (t, sub) => { el.querySelector('.qdt').textContent = t; if (sub != null) el.querySelector('.qds').textContent = sub; };
  const paint = () => {
    pad.className = 'qdpad ' + state;
    if (over) return;
    if (state === 'idle') T('THUMB HERE', 'Hold it down. That’s your holster.');
    else if (state === 'hol') T('HOLSTERED', 'Phone by your side. Eyes on the TV.');
    else if (state === 'lifted') T('SLAM IT!', motion?.ok ? 'Tap the screen, or whip the phone up' : 'Tap anywhere');
    else if (state === 'fired') T('BANG!', '');
  };
  const down = (e) => {
    e.preventDefault();
    if (!unlocked) { unlocked = true; sound.unlock(); }
    if (motion && !motion.asked) motion.ask();
    const fresh = ptrs.size === 0; ptrs.add(e.pointerId);
    if (!fresh || over) return; // a second finger while holding does nothing
    input({ k: 'down' });
    const live = ['draw', 'shot'].includes(S?.game?.sub);
    if (state === 'lifted' || (state === 'idle' && live)) { state = 'fired'; buzz(70); sound.play('bang'); flash('#FFE600', 300); shake(root, 12, 300); fx.burst(e.clientX, e.clientY, { n: 30, colors: ['#FFE600', '#FF8A00', '#fff'], speed: 700 }); fx.pop('BANG!', fx.w / 2, fx.h * 0.3, '#FFE600', 70, 0.9); }
    else if (state === 'idle') { state = 'hol'; buzz(25); sound.play('click'); fx.ring(e.clientX, e.clientY, '#B6FF00', 120, 0.45, 8); }
    paint();
  };
  const up = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size || over) return;
    const cancel = e.type === 'pointercancel';
    input({ k: 'up', c: cancel ? 1 : 0 });
    if (state === 'hol') { const live = ['standoff', 'draw', 'shot'].includes(S?.game?.sub); state = live && !cancel ? 'lifted' : 'idle'; }
    paint();
  };
  const vis = () => { if (document.hidden && ptrs.size) { ptrs.clear(); input({ k: 'up', c: 1 }); if (state === 'hol') state = 'idle'; paint(); } };
  return {
    cls: 'qdscr',
    build(root2) {
      el = root2; el.classList.add('full');
      document.body.style.setProperty('--me2', col + '55');
      el.innerHTML = `<div class="qdpad idle" style="--pc:${col}">
        <div class="qdhint"><span class="pill">${g0.final ? 'FINAL SHOWDOWN' : `DUEL ${g0.n}`}</span><span class="vsl">VS <b style="color:${COLORS[g0.opp.color % 16]}">${esc(g0.opp.name)}</b>${g0.oppKing ? ' · THE KING' : g0.king ? ' · DEFEND THE HILL' : ''}</span></div>
        <div class="qdholster"><i class="hol">${QD_HOLSTER}</i><i class="gun">${QD_GUN()}</i><i class="thumb"></i></div>
        <div class="qdt"></div><div class="qds"></div>
        <div class="qdrule">Lift before DRAW = misfire</div>
        <div class="qdres"></div></div>`;
      pad = el.querySelector('.qdpad');
      pad.addEventListener('pointerdown', down, { passive: false });
      addEventListener('pointerup', up); addEventListener('pointercancel', up);
      document.addEventListener('visibilitychange', vis);
      pad.addEventListener('contextmenu', (e) => e.preventDefault());
      motion = qdMotion(() => { if (state === 'lifted' && !over) { input({ k: 'raise' }); state = 'fired'; buzz(70); sound.play('bang'); flash('#FFE600', 300); fx.pop('BANG!', fx.w / 2, fx.h * 0.3, '#FFE600', 70, 0.9); paint(); } });
      buzz([60, 60, 60]);
      // fresh screen (or a reconnect) with no thumb down: make sure the server agrees we're not holstered
      if (g0.hol && !g0.result) input({ k: 'up', c: 1 });
      paint();
      this.update(S);
    },
    update(s2) {
      const g = s2?.game; if (!g || g.role !== 'duel' || !pad) return;
      if (g.result && !over) this.result(g.result);
      if (g.sub === 'holster' && state === 'idle' && !this.nag) { this.nag = true; buzz([100, 60, 100]); fx.pop('THUMB DOWN!', fx.w / 2, fx.h * 0.25, '#FFB000', 40); }
    },
    event(m) { if (m.t === 'ev' && m.k === 'qdres' && !over) this.result({ won: m.won, how: m.how, ms: m.ms, opp: m.opp, pts: m.pts }); },
    result(r) {
      over = true;
      const box = el.querySelector('.qdres');
      let head, line, cls;
      if (r.how === 'tie') { head = 'NOBODY DREW'; line = 'The king keeps the hill. Wake up!'; cls = 'meh'; }
      else if (r.how === 'void') { head = 'CALLED OFF'; line = ''; cls = 'meh'; }
      else if (r.won) { head = r.how === 'misfire' ? 'THEY FLINCHED!' : r.how === 'walkover' ? 'WALKOVER' : 'YOU WIN!'; line = r.ms != null ? `${r.ms} MS · +${r.pts}` : `+${r.pts}`; cls = 'good'; }
      else if (r.how === 'misfire') { head = 'MISFIRE!'; line = 'You lifted before DRAW'; cls = 'bad'; }
      else { head = 'TOO SLOW'; line = r.ms != null ? `${r.ms} MS vs ${r.opp} MS` : `They drew in ${r.opp} MS`; cls = 'bad'; }
      box.innerHTML = `<b>${head}</b><span>${line}</span>`; box.className = 'qdres on ' + cls;
      pad.classList.add('over');
      T('', '');
      if (cls === 'good') { flash('#b6ff00', 500); fx.confetti(110, [col, '#FFE600', '#fff', '#B6FF00']); sound.play('fanfare'); buzz([50, 40, 50, 40, 160]); }
      else if (cls === 'bad') { flash('#ff4d4d', 500); shake(root, 16, 500); sound.play(r.how === 'misfire' ? 'boing' : 'nope'); buzz(300); }
      else { sound.play('nope'); }
      rankIn(box.querySelector('b'));
    },
    exit() { removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.removeEventListener('visibilitychange', vis); motion?.stop(); },
  };
}
// The extra: on a secure page (https) with a motion sensor that really reports, whipping the phone up
// after lifting your thumb also counts as the draw. On a plain-http LAN page this never switches on.
function qdMotion(onRaise) {
  if (!window.isSecureContext || typeof DeviceMotionEvent === 'undefined') return { ok: false, asked: true, ask() {}, stop() {} };
  const m = { ok: false, asked: false, last: 0 };
  const h = (e) => {
    const a = e.accelerationIncludingGravity, r = e.rotationRate;
    if (!a || a.x == null) return;
    m.ok = true;
    const now = performance.now();
    const spin = r && r.beta != null ? Math.abs(r.beta) + Math.abs(r.gamma || 0) : 0;
    const jerk = Math.hypot(a.x, a.y, a.z) - 9.8;
    if ((spin > 260 || jerk > 9) && now - m.last > 600) { m.last = now; onRaise(); }
  };
  m.ask = () => {
    m.asked = true;
    try { if (typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then((v) => { if (v === 'granted') addEventListener('devicemotion', h); }).catch(() => {}); else addEventListener('devicemotion', h); } catch {}
  };
  m.stop = () => removeEventListener('devicemotion', h);
  if (typeof DeviceMotionEvent.requestPermission !== 'function') m.ask();
  return m;
}
function viewQdAfter(g) {
  const r = g.result || {};
  return {
    build(el) {
      el.classList.add('center');
      const good = r.won, how = r.how;
      const head = how === 'tie' ? 'NOBODY DREW' : how === 'void' ? 'CALLED OFF' : good ? (how === 'misfire' ? 'THEY FLINCHED' : 'YOU WIN') : how === 'misfire' ? 'MISFIRE' : 'TOO SLOW';
      el.innerHTML = `<div class="qdafter ${good ? 'good' : how === 'tie' ? '' : 'bad'}"><i class="gun">${QD_GUN(good ? '#FFE600' : '#9d8fd6')}</i>
        <div class="hx">${head}</div>
        ${r.ms != null ? `<div class="qdms"><b>${r.ms}</b><small>MS</small></div>` : ''}
        ${r.opp != null ? `<div class="sub">They drew in ${r.opp} ms</div>` : ''}
        ${r.cold ? '<div class="sub">You weren’t holstered at DRAW: +150 ms</div>' : ''}
        ${good && r.pts ? `<div class="pill qdpts">+${r.pts}${g.king && g.streak > 1 ? ` · ${g.streak} IN A ROW` : ''}</div>` : ''}
        <div class="sub">${r.legend ? `${g.streak} in a row: you ride off into the sunset a LEGEND. +${r.legend}` : good ? 'You hold the hill. Next challenger incoming.' : 'Back of the line. Bet on the next one!'}</div>
        <div class="sub dim">Slow-mo replay on the TV</div></div>`;
    },
  };
}
function viewQdWatch(g) {
  const face = (f, cls = '') => (f ? `<span class="qdface ${cls}" style="--c:${COLORS[f.color % 16]}">${avatarSVG(f.avatar, COLORS[f.color % 16])}</span>` : '');
  return {
    build(el) {
      el.classList.add('center');
      const next = g.role === 'next';
      el.innerHTML = `<div class="row" style="width:100%"><span class="pill">${g.final ? 'FINAL SHOWDOWN' : `DUEL ${g.n} OF ${g.of}`}</span><span class="spacer"></span><span class="pill">${g.w}W ${g.l}L</span></div>
        ${next ? '<div class="qdnext">YOU’RE UP NEXT<small>Get your thumb ready</small></div>' : ''}
        <div class="qdvs">${face(g.a, g.kingFace && g.kingFace.id === g.a.id ? 'king' : '')}<b>VS</b>${face(g.b, g.kingFace && g.kingFace.id === g.b.id ? 'king' : '')}</div>
        <div class="qdnames"><span style="color:${COLORS[g.a.color % 16]}">${esc(g.a.name)}</span><span style="color:${COLORS[g.b.color % 16]}">${esc(g.b.name)}</span></div>
        <div class="sub qdwin"></div>
        <div class="sub">${g.late ? 'You joined mid-showdown: bet and heckle, you’re in the next game.' : 'Watch the TV. Bet when the window opens. Then make some noise.'}</div>
        ${emoteBar('HECKLE THE DUELISTS')}`;
      if (next) { buzz([60, 40, 60]); sound.play('beep'); }
      this.el = el; this.update(S);
    },
    update(s2) {
      const g2 = s2?.game || s2?.gallery; if (!g2 || !this.el) return;
      const w = this.el.querySelector('.qdwin'); if (!w) return;
      const r = g2.result;
      const t = r ? (r.win ? `${r.win.name} WINS` : r.how === 'tie' ? 'NOBODY DREW' : '') : '';
      if (w.textContent !== t) { w.textContent = t; if (t) { w.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.2,1.4,.4,1)' }); } }
    },
  };
}

// ------------------------------------------------------------ FREEZE! (drop 3)
// Alive: the whole phone is one pad in your colour. Tap to the beat while the music plays; when it cuts,
// thumb down and hold dead still. The pad looks the same whether the music is on or off: you have to hear it.
// Out (or watching from the couch): the DJ crew. HYPE while it plays, tempt a dancer while it's silent.
const FZ_ICE = '#7FF3FF', FZ_PINK = '#FF66F5';
const FZ_CUBE = '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="20" fill="#7FF3FF33" stroke="#E8FBFF" stroke-width="6"/><rect x="18" y="16" width="26" height="8" rx="4" fill="#fff" opacity=".8"/><rect x="16" y="30" width="8" height="18" rx="4" fill="#fff" opacity=".6"/><path d="M70 80 L80 70 M76 86 L88 74" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/></svg>';
const FZ_FLAKE = (c = '#fff') => `<svg viewBox="0 0 100 100" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round">${[0, 60, 120].map((a) => `<g transform="rotate(${a} 50 50)"><path d="M50 8 L50 92"/><path d="M38 18 L50 30 L62 18 M38 82 L50 70 L62 82"/></g>`).join('')}</svg>`;
const FZ_EQ = '<svg viewBox="0 0 100 70"><g fill="#0b0620">' + [10, 26, 42, 58, 74].map((xx, i) => `<rect x="${xx}" y="${[30, 10, 22, 4, 26][i]}" width="12" height="${70 - [30, 10, 22, 4, 26][i]}" rx="5"><animate attributeName="y" values="${[30, 10, 22, 4, 26][i]};${[12, 34, 6, 28, 8][i]};${[30, 10, 22, 4, 26][i]}" dur="${0.5 + i * 0.07}s" repeatCount="indefinite"/><animate attributeName="height" values="${70 - [30, 10, 22, 4, 26][i]};${70 - [12, 34, 6, 28, 8][i]};${70 - [30, 10, 22, 4, 26][i]}" dur="${0.5 + i * 0.07}s" repeatCount="indefinite"/></rect>`).join('') + '</g></svg>';
const FZ_SENSOR = '<svg viewBox="0 0 60 60" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><rect x="20" y="8" width="20" height="40" rx="5"/><path d="M8 20 Q4 28 8 36 M52 20 Q56 28 52 36"/></svg>';
function viewFreeze(s) {
  const k = keyOf(s);
  if (k === 'freeze:pad') return viewFreezePad(s);
  if (k === 'freeze:win') return viewFreezeWin(s);
  return viewFreezeCrew(s);
}
// The real motion sensor only works on a secure page (https), so it's an extra: when it reports data,
// moving the phone while your thumb is down counts as a wobble too.
const fzMotion = { asked: false, on: false, told: false, last: null, hot: 0 };
function fzMotionStart() {
  if (fzMotion.asked) return; fzMotion.asked = true;
  if (!window.isSecureContext || typeof DeviceMotionEvent === 'undefined') return;
  const listen = () => addEventListener('devicemotion', (e) => {
    const r = e.rotationRate || {}, a = e.acceleration || {};
    const rot = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0), acc = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    if (r.alpha == null && a.x == null) return;
    if (!fzMotion.on) { fzMotion.on = true; if (!fzMotion.told) { fzMotion.told = true; input({ k: 'mo' }); } }
    fzMotion.hot = Math.max(rot / 80, acc / 2.4);
  });
  try {
    if (typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then((r) => { if (r === 'granted') listen(); }).catch(() => {});
    else listen();
  } catch {}
}
function viewFreezePad(s) {
  const col = meCol();
  let pad = null, ptr = null, sx = 0, sy = 0, t0 = 0, slid = false, shook = false, raf = 0, frost = null;
  const send = (kk) => input({ k: kk, ts: net.now() });
  return {
    build(el) {
      el.classList.add('full');
      pad = document.createElement('div'); pad.className = 'fzpad'; pad.style.setProperty('--pc', col);
      pad.innerHTML = `<div class="fz-rays"></div><div class="fz-frost"></div>
        <div class="fz-me"><span class="fz-av">${avatarSVG(S.me.avatar, col)}</span><i class="fz-flake">${FZ_FLAKE()}</i></div>
        <div class="fz-ready"><div class="fz-t">GET READY</div><div class="fz-s">TAP TO THE BEAT<br>MUSIC STOPS? <b>THUMB DOWN, HOLD STILL</b></div></div>
        <div class="fz-hint"><i>${EYEMARK}</i>EARS ON THE MUSIC</div><i class="fz-sensor">${FZ_SENSOR}</i>`;
      el.appendChild(pad);
      frost = pad.querySelector('.fz-frost');
      const me = pad.querySelector('.fz-me');
      const down = (e) => {
        e.preventDefault();
        fzMotionStart();
        if (ptr != null) return; // one thumb at a time
        ptr = e.pointerId; sx = e.clientX; sy = e.clientY; t0 = performance.now(); slid = false; shook = false;
        try { pad.setPointerCapture(ptr); } catch {}
        send('d'); buzz(8);
        pad.classList.add('dn');
        frost.style.left = sx + 'px'; frost.style.top = sy + 'px';
        fx.ring(sx, sy, '#fff', 80, 0.35, 6);
        fx.burst(sx, sy, { n: 8, colors: [col, '#fff', FZ_ICE], speed: 380, size: 2.5, life: 0.3 });
        me.animate([{ transform: 'scale(1.12, .86)' }, { transform: 'scale(.95, 1.06)' }, { transform: 'none' }], { duration: 220 });
      };
      const up = (e) => {
        if (e.pointerId !== ptr) return;
        ptr = null; send('u');
        pad.classList.remove('dn', 'held');
      };
      pad.addEventListener('pointerdown', down, { passive: false });
      pad.addEventListener('pointermove', (e) => {
        if (e.pointerId !== ptr || slid) return;
        if (Math.hypot(e.clientX - sx, e.clientY - sy) > 26) { slid = true; send('s'); pad.classList.add('slid'); setTimeout(() => pad?.classList.remove('slid'), 400); }
      });
      pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('lostpointercapture', up);
      pad.addEventListener('contextmenu', (e) => e.preventDefault());
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (ptr == null) return;
        const held = performance.now() - t0;
        if (held > 260) pad.classList.add('held');
        if (fzMotion.on && !shook && held > 220 && fzMotion.hot > 1) { shook = true; send('m'); }
        fzMotion.hot *= 0.9;
      };
      raf = requestAnimationFrame(loop);
      this.update(s);
    },
    update(s2) {
      const g = s2.game; if (!g || !pad) return;
      pad.classList.toggle('ready', g.sub === 'ready');
      pad.classList.toggle('motion', fzMotion.on);
    },
    event(m) {
      if (m.k === 'fzTempt') { buzz([60, 40, 60, 40, 90]); pad?.querySelector('.fz-av')?.animate([{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], { duration: 300 }); }
      else if (m.k === 'fzZapped') {
        flash('#bff4ff', 900); shake(root, 18, 600); buzz(600); sound.play('zap');
        fx.burst(fx.w / 2, fx.h * 0.45, { n: 60, colors: [FZ_ICE, '#fff', '#9fd8ff'], speed: 900, size: 5, life: 0.9 });
        fx.pop(m.why || 'ZAPPED', fx.w / 2, fx.h * 0.3, FZ_ICE, 52, 1.6);
      }
    },
    exit() { cancelAnimationFrame(raf); if (ptr != null) { ptr = null; send('u'); } pad = null; },
  };
}
function viewFreezeWin(s) {
  return {
    build(el) {
      const g = s.game, col = meCol();
      el.classList.add('center', 'fzwin');
      el.innerHTML = `<div class="fz-crown">${CROWN_SVG}</div><div class="fz-me big"><span class="fz-av">${avatarSVG(S.me.avatar, col)}</span></div>
        <div class="hx" style="color:#FFE600;text-shadow:0 0 22px #FFE600">NEVER<br>WOBBLED!</div>
        <div class="sub">${(g.winners || []).length > 1 ? `Last ones standing: ${esc(g.winners.join(', '))}` : 'Last one standing on the floor'}</div>`;
      fx.confetti(140); sound.play('fanfare'); buzz([60, 40, 60, 40, 160]);
      rankIn(el.querySelector('.hx'));
    },
  };
}
function viewFreezeCrew(s) {
  let mode = '', el = null;
  const g0 = s.game || s.gallery || {};
  return {
    build(e) {
      el = e; el.classList.add('fzcrew');
      const out = s.game && s.game.alive === false;
      el.innerHTML = `<div class="fz-head">${out ? `<div class="fz-cube"><span class="fz-av">${avatarSVG(S.me.avatar, meCol())}</span><i>${FZ_CUBE}</i></div>` : `<div class="fz-cube couch"><span class="fz-av">${avatarSVG(S.me.avatar, meCol())}</span></div>`}
        <div><div class="fz-h">${out ? esc(g0.why || 'ZAPPED') : 'JOIN THE CROWD'}</div><div class="fz-sh">${out ? 'You’re on the <b>DJ crew</b> now' : 'You’re on the <b>DJ crew</b>'}</div></div><b class="fz-hits"></b></div>
        <div class="fz-body"></div>`;
      if (out && viewFreezeCrew.seen !== S.me.id + ':' + g0.outRound) { viewFreezeCrew.seen = S.me.id + ':' + g0.outRound; el.querySelector('.fz-cube').animate([{ transform: 'scale(2) rotate(-12deg)', opacity: 0 }, { transform: 'scale(.9) rotate(4deg)', opacity: 1 }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,1.4,.4,1)' }); sound.play('crack'); }
      el.querySelector('.fz-body').addEventListener('pointerdown', (ev) => {
        const g = S?.game?.crew ? S.game : S?.gallery; if (!g) return;
        const hb = ev.target.closest('.fz-hype');
        if (hb) {
          input({ k: 'hype' }); buzz(10); sound.play('tap');
          fx.burst(ev.clientX, ev.clientY, { n: 12, colors: [FZ_PINK, '#FFE600', '#fff'], speed: 500, size: 3, life: 0.4 });
          hb.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 180 });
          const n = hb.querySelector('.fz-n'); if (n) n.textContent = String((+n.textContent || 0) + 1);
          return;
        }
        const tb = ev.target.closest('.fz-target');
        if (tb && !g.tempted && !this.sent) {
          this.sent = tb.dataset.id; input({ k: 'tempt', to: tb.dataset.id }); buzz([20, 30, 60]); sound.play('pop');
          const r = tb.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 30, colors: [FZ_PINK, '#FFE600', FZ_ICE], speed: 600 });
          fx.pop('SENT!', r.left + r.width / 2, r.top + r.height * 0.55, FZ_PINK, 30, 1);
          el.querySelectorAll('.fz-target').forEach((b) => b.classList.toggle('picked', b === tb));
          el.querySelector('.fz-body').classList.add('sent');
        }
      });
      this.update(s);
    },
    update(s2) {
      const g = s2.game && s2.game.crew ? s2.game : s2.gallery; if (!g || !el) return;
      const hits = el.querySelector('.fz-hits'); const ht = g.hits ? `GOT ’EM ×${g.hits}` : ''; if (hits.textContent !== ht) hits.textContent = ht;
      const md = g.sub === 'done' ? 'done' : g.sub === 'ready' ? 'ready' : g.music ? 'hype' : `tempt:${g.round}:${(g.targets || []).map((c) => c.id).join(',')}`;
      if (md === mode) return;
      const wasTempt = mode.startsWith('tempt:') && md.startsWith('tempt:') && mode.split(':')[1] === md.split(':')[1];
      mode = md;
      const body = el.querySelector('.fz-body');
      if (!wasTempt) { this.sent = null; body.classList.remove('sent'); }
      if (md === 'done') body.innerHTML = `<div class="fz-done"><div class="fz-t2">LAST ${(g.winners || []).length > 1 ? 'ONES' : 'ONE'} STANDING</div><div class="fz-names">${(g.winners || []).map((n) => `<b>${esc(n)}</b>`).join('')}</div></div>`;
      else if (md === 'ready') body.innerHTML = `<div class="fz-wait"><div class="fz-t2">GET READY</div><div class="sub">Music on: hammer HYPE. Music off: tempt a dancer to crack.</div></div>`;
      else if (md === 'hype') {
        body.innerHTML = `<button class="fz-hype"><span class="fz-eq">${FZ_EQ}</span><b>HYPE!</b><small>tap to the beat · <span class="fz-n">${g.hype || 0}</span></small></button>`;
        body.firstChild.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.04)' }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      } else {
        const ts = g.targets || [];
        body.innerHTML = `<div class="fz-t2 tempt">MAKE ONE CRACK</div><div class="fz-grid n${Math.min(ts.length, 9)}">${ts.map((c) => `<button class="fz-target${(g.tempted || this.sent) === c.id ? ' picked' : ''}" data-id="${esc(c.id)}" style="--c:${COLORS[(c.color || 0) % 16]}"><span class="av">${avatarSVG(c.avatar || 0, COLORS[(c.color || 0) % 16])}</span><b>${esc(c.name || '')}</b></button>`).join('')}</div>`;
        if (g.tempted || this.sent) body.classList.add('sent');
        body.querySelectorAll('.fz-target').forEach((b, i) => b.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 260, delay: i * 30, fill: 'backwards' }));
        if (!wasTempt) { buzz([40, 30, 40]); }
      }
    },
    event(m) {
      if (m.k === 'fzGotEm') { fx.confetti(90, [FZ_PINK, FZ_ICE, '#FFE600', '#fff']); fx.pop('GOT ’EM!', fx.w / 2, fx.h * 0.3, FZ_PINK, 54, 1.5); if (m.name) setTimeout(() => fx.pop(`${String(m.name).toUpperCase()} CRACKED`, fx.w / 2, fx.h * 0.38, FZ_ICE, 24, 1.4), 150); sound.play('fanfare'); }
    },
  };
}

// ============================================================ HOT SEAT (drop 3)
// One player secretly sets a dial about themselves; the rest grill them out loud, then lock a guess.
// The phone is just the dial (and the seat's reaction buttons): the question lives on the TV.
hsStyles();
const HS_EYE = '<svg viewBox="0 0 64 40"><path d="M4 20 Q32 -6 60 20 Q32 46 4 20 Z" fill="none" stroke="#ffb3d6" stroke-width="5" stroke-linejoin="round"/><circle cx="32" cy="20" r="9" fill="#ffb3d6"/></svg>';
function hsKey(s) {
  const g = s.game;
  if (g.role === 'seat') return `hs:${g.turn}:seat:${g.sub === 'pick' ? 'pick' : g.sub === 'secret' ? 'secret' : g.sub === 'reveal' ? 'reveal' : 'talk'}`;
  return `hs:${g.turn}:guess:${g.sub === 'pick' ? 'pick' : g.sub === 'secret' ? 'wait' : g.sub === 'reveal' ? 'reveal' : g.locked ? 'locked' : 'dial'}`;
}
function viewHotSeat(s) {
  const g = s.game;
  if (g.sub === 'pick') return viewHsPick(s);
  if (g.sub === 'reveal') return viewHsReveal(s);
  if (g.role === 'seat') return g.sub === 'secret' ? viewHsSecret(s) : viewHsTalk(s);
  if (g.sub === 'secret') return viewHsWait(s);
  return g.locked ? viewHsLocked(s) : viewHsDial(s);
}
// The armchair with someone's critter in it, under a little spotlight.
const hsSeatArt = (c, lamp = true) => `<div class="hsp-seatart">${lamp ? `<i class="lamp">${LAMP}</i>` : ''}${chairBack('hsp')}<span class="sit">${avatarSVG(c.avatar, COLORS[c.color % 16])}</span>${chairFront('hsp')}</div>`;
// A few heckles anyone off the seat can throw at the TV (rate-limited here and on the server).
function hsHeckles(box) {
  box.innerHTML = `<div class="elabel">HECKLE FROM THE COUCH</div><div class="hsp-heck">${HS_HECKLES.map(([w, c], i) => `<button data-h="${i}" style="--c:${c}">${w}</button>`).join('')}</div>`;
  let at = 0;
  box.querySelector('.hsp-heck').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const now = Date.now(); if (now - at < 1100) { buzz(15); return; } at = now;
    input({ k: 'heckle', h: +b.dataset.h }); buzz(12); sound.play('pop');
    const r = b.getBoundingClientRect(); fx.pop(HS_HECKLES[+b.dataset.h][0], r.left + r.width / 2, r.top - 8, HS_HECKLES[+b.dataset.h][1], 24, 0.8);
    const row = box.querySelector('.hsp-heck'); row.classList.add('cool'); setTimeout(() => row.classList.remove('cool'), 1100);
  };
}
// The dial: a big chunky knob. Drag around it (or tap the ring) and it clicks from notch to notch with a
// buzz on every one, a heavier thunk at either end. Values snap to the question's step.
function hsDial(box, d, { value = null, color = meCol(), onChange } = {}) {
  const steps = Math.max(1, Math.round((d.max - d.min) / d.step));
  let pos = value == null ? Math.round(steps / 2) : Math.max(0, Math.min(steps, Math.round((value - d.min) / d.step))), idx = pos, on = true;
  const A0 = 135, SW = 270, rad = (a) => (a * Math.PI) / 180, P = (a, r) => [Math.cos(rad(a)) * r, Math.sin(rad(a)) * r];
  const angOf = (i) => A0 + (i / steps) * SW;
  const arcD = (r, a0, a1) => { const [x0, y0] = P(a0, r), [x1, y1] = P(Math.max(a0 + 0.01, a1), r); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  const every = steps > 40 ? 2 : 1;
  let ticks = '';
  for (let i = 0; i <= steps; i += every) { const [x0, y0] = P(angOf(i), 142), [x1, y1] = P(angOf(i), i === 0 || i === steps ? 160 : 154); ticks += `<line class="tk" data-i="${i}" x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"/>`; }
  let grips = '';
  for (let i = 0; i < 18; i++) { const a = i * 20; grips += `<rect x="-6" y="-104" width="12" height="20" rx="6" fill="#ffffff22" transform="rotate(${a})"/>`; }
  box.innerHTML = `<div class="hsd" style="--dc:${color}"><svg viewBox="-172 -172 344 344">
    <defs><radialGradient id="hsdk" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#6b3fb0"/><stop offset=".55" stop-color="#2a1260"/><stop offset="1" stop-color="#120630"/></radialGradient>
    <radialGradient id="hsdb" cx=".5" cy=".5" r=".5"><stop offset=".8" stop-color="#1a0b40"/><stop offset="1" stop-color="#0b0420"/></radialGradient>
    <filter id="hsdg" filterUnits="userSpaceOnUse" x="-190" y="-190" width="380" height="380"><feGaussianBlur stdDeviation="7"/></filter></defs>
    <circle r="166" fill="url(#hsdb)" stroke="${color}" stroke-width="3" opacity=".95"/>
    <circle r="166" fill="none" stroke="${color}" stroke-width="10" opacity=".25" filter="url(#hsdg)"/>
    ${ticks}
    <path d="${arcD(124, A0, A0 + SW)}" stroke="#ffffff16" stroke-width="18" fill="none" stroke-linecap="round"/>
    <path class="glow" d="" stroke="${color}" stroke-width="22" fill="none" stroke-linecap="round" opacity=".55" filter="url(#hsdg)"/>
    <path class="fill" d="" stroke="${color}" stroke-width="16" fill="none" stroke-linecap="round"/>
    <g class="knob"><circle r="104" fill="#0b0420" transform="translate(0 7)"/><circle r="104" fill="url(#hsdk)" stroke="#140a2e" stroke-width="6"/>${grips}
      <rect x="-9" y="-98" width="18" height="40" rx="9" fill="${color}" stroke="#140a2e" stroke-width="4"/><circle r="104" fill="none" stroke="#ffffff30" stroke-width="3" stroke-dasharray="120 600" transform="rotate(200)"/></g>
    <circle r="62" fill="#0b0420" stroke="#ffffff22" stroke-width="3"/>
    <text class="val" y="${d.unit ? 18 : 26}">0</text>${d.unit ? `<text class="unit" y="46">${esc(d.unit)}</text>` : ''}
  </svg><div class="grab"></div></div>
  <div class="hsd-ends"><span class="lo">${esc(d.lo)}</span><span class="hi">${esc(d.hi)}</span></div>`;
  const root2 = box.querySelector('.hsd'), svgEl = root2.querySelector('svg'), val = root2.querySelector('.val');
  val.style.transformBox = 'fill-box'; val.style.transformOrigin = 'center';
  const draw = () => {
    const a = angOf(idx);
    root2.querySelector('.fill').setAttribute('d', arcD(124, A0, a));
    root2.querySelector('.glow').setAttribute('d', arcD(124, A0, a));
    root2.querySelector('.knob').setAttribute('transform', `rotate(${(a - 270).toFixed(1)})`);
    val.textContent = String(d.min + idx * d.step);
    root2.querySelectorAll('.tk').forEach((t) => { const i = +t.dataset.i; t.classList.toggle('on', i < idx); t.classList.toggle('cur', i === idx || (every > 1 && Math.abs(i - idx) < every && i <= idx && i + every > idx)); });
  };
  const tipXY = () => { const r = svgEl.getBoundingClientRect(), k = r.width / 344, [px, py] = P(angOf(idx), 124); return [r.left + r.width / 2 + px * k, r.top + r.height / 2 + py * k]; };
  const changed = (prev) => {
    draw();
    const end = idx === 0 || idx === steps;
    buzz(end ? 28 : 8); sound.play(end ? 'clunk' : 'notch', { n: Math.min(30, idx) });
    val.animate([{ transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    const [tx, ty] = tipXY(); fx.burst(tx, ty, { n: end ? 14 : 5, colors: [color, '#fff'], speed: end ? 420 : 260, size: 2.5, life: 0.3 });
    if (end) shake(root2, 4, 160);
    void prev; onChange?.(d.min + idx * d.step);
  };
  const angleAt = (e) => { const r = svgEl.getBoundingClientRect(); return [Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI, Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) / (r.width / 2)]; };
  let last = null;
  const grab = root2.querySelector('.grab');
  grab.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (!on) return;
    try { grab.setPointerCapture(e.pointerId); } catch {}
    const [a, dist] = angleAt(e); last = a;
    // a tap out on the ring jumps straight there
    const rel = ((a - A0) % 360 + 360) % 360;
    if (dist > 0.6 && rel <= SW) { const ni = Math.round((rel / SW) * steps); if (ni !== idx) { const p = idx; idx = ni; pos = ni; changed(p); } }
  }, { passive: false });
  grab.addEventListener('pointermove', (e) => {
    if (last == null || !on) return;
    const [a] = angleAt(e); let da = a - last; last = a;
    if (da > 180) da -= 360; if (da < -180) da += 360;
    pos = Math.max(0, Math.min(steps, pos + (da / SW) * steps * 1.1));
    const ni = Math.round(pos); if (ni !== idx) { const p = idx; idx = ni; changed(p); }
  });
  const up = () => { last = null; pos = idx; };
  grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up);
  draw();
  return {
    get value() { return d.min + idx * d.step; },
    nudge(k) { if (!on) return; const ni = Math.max(0, Math.min(steps, idx + k)); if (ni === idx) { buzz(30); shake(root2, 5, 160); return; } const p = idx; idx = ni; pos = ni; changed(p); },
    enable(v) { on = v; root2.classList.toggle('off', !v); },
  };
}
// Dial + nudges + lock: the whole job for the seat (secret answer) and for every guesser.
function hsDialPanel(el, g, { lockLabel, onLock, live = true }) {
  const box = document.createElement('div'); el.appendChild(box);
  let pend = null, tm = 0;
  const dial = hsDial(box, g.dial, { value: g.mine, onChange: (v) => { pend = v; if (!tm) tm = setTimeout(() => { tm = 0; if (pend != null) input({ k: 'dial', v: pend }); }, 250); } });
  const row = document.createElement('div'); row.className = 'hsd-row';
  row.innerHTML = `<button class="hsd-nudge" data-k="-1" style="--dc:${meCol()}">−</button><button class="btn hsp-lock"><i>${PADLOCK('#140a2e')}</i><span>${lockLabel}</span></button><button class="hsd-nudge" data-k="1" style="--dc:${meCol()}">+</button>`;
  el.appendChild(row);
  row.querySelectorAll('.hsd-nudge').forEach((b) => { b.onclick = () => dial.nudge(+b.dataset.k); });
  const lock = row.querySelector('.hsp-lock');
  lock.onclick = () => {
    if (lock.disabled) { buzz(20); return; }
    lock.disabled = true; dial.enable(false);
    input({ k: 'lock', v: dial.value });
    sound.play('clunk'); buzz([30, 40, 120]); flash('#FFE600', 300);
    const r = lock.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top, { n: 30, colors: ['#FFE600', '#fff', meCol()], speed: 600 });
    fx.pop('LOCKED!', fx.w / 2, r.top - 30, '#FFE600', 44, 0.9);
    onLock?.(dial.value);
  };
  if (!live) { lock.disabled = true; }
  return { dial, lock, setLive(v, label) { lock.disabled = !v; if (label) lock.querySelector('span').textContent = label; }, exit() { clearTimeout(tm); } };
}
function viewHsPick(s) {
  const g = s.game, mine = g.role === 'seat';
  let tm = 0;
  return {
    build(el) {
      el.classList.add('center', 'hsp');
      el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>TURN ${g.turn} OF ${g.turns}</div><div class="hsp-big">WHO’S GOING IN<br>THE HOT SEAT?</div><div class="hsp-seatart"><i class="lamp">${LAMP}</i>${chairBack('hsq')}${chairFront('hsq')}</div><div class="hsp-sub">Eyes on the TV…</div>`;
      // hold the news until the TV's spotlight lands
      tm = setTimeout(() => {
        if (!el.isConnected) return;
        if (mine) {
          el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>TURN ${g.turn} OF ${g.turns}</div><div class="hsp-big" style="color:#FFE600">YOU’RE IN<br>THE HOT SEAT!</div>${hsSeatArt(s.me)}<div class="hsp-sub">Answer about yourself, in secret.<br>Be honest. They’ll know.</div>`;
          flash('#FF5FA8', 600); shake(root, 12, 420); buzz([80, 40, 80, 40, 220]); sound.play('fanfare'); fx.confetti(110, ['#FF5FA8', '#FFE600', '#fff', meCol()]);
        } else {
          el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>TURN ${g.turn} OF ${g.turns}</div><div class="hsp-big">${esc(g.seat.name)}<br><span style="font-size:24px;color:#FFE600">TAKES THE SEAT</span></div>${hsSeatArt(g.seat)}<div class="hsp-sub">Get ready to grill them.</div>`;
          sound.play('pop'); buzz(30);
        }
        el.firstElementChild?.nextElementSibling?.animate([{ transform: 'scale(2)', opacity: 0 }, { transform: 'scale(.95)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      }, Math.max(0, Math.min(3200, g.ends - net.now() - 1400)));
    },
    exit() { clearTimeout(tm); },
  };
}
function viewHsSecret(s) {
  const g = s.game; let panel;
  return {
    build(el) {
      el.classList.add('hsp');
      el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>ONLY YOU CAN SEE THIS<span class="spacer"></span><span class="timer t"></span></div><div class="hsp-big" style="font-size:30px">SET YOUR SECRET ANSWER</div><div class="hsp-sub" style="font-size:15px">The question is on the TV. Be honest!</div>`;
      panel = hsDialPanel(el, g, { lockLabel: 'LOCK IT' });
      this.el = el;
    },
    update(s2) { setTimer(this.el?.querySelector('.timer'), left(s2.game?.ends)); },
    exit() { panel?.exit(); },
  };
}
function viewHsTalk(s) {
  const g = s.game;
  return {
    build(el) {
      el.classList.add('hsp');
      el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>YOU’RE IN THE HOT SEAT<span class="spacer"></span><span class="timer t"></span></div><div class="hsp-big" style="font-size:28px">ANSWER BACK<br><span style="font-size:16px;color:#ffb3d6;font-family:Rubik;font-weight:800">Your only words. They pop on the TV.</span></div>
        <div class="hsp-reacts">${HS_REACTS.map(([w, c], i) => `<button data-r="${i}" style="--c:${c}">${w}</button>`).join('')}</div>
        <button class="hsp-peek"><span>HOLD TO PEEK</span><b>${g.mine ?? ''}</b></button><div class="hsp-sub st" style="font-size:15px"></div>`;
      let at = 0;
      el.querySelector('.hsp-reacts').onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        const now = Date.now(); if (now - at < 650) { buzz(15); return; } at = now;
        input({ k: 'react', r: +b.dataset.r }); buzz([12, 20, 12]); sound.play('pop');
        const r = b.getBoundingClientRect(); fx.pop(HS_REACTS[+b.dataset.r][0], r.left + r.width / 2, r.top + r.height / 2, '#fff', 26, 0.8);
        fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 16, colors: [HS_REACTS[+b.dataset.r][1], '#fff'], speed: 500 });
        const all = el.querySelectorAll('.hsp-reacts button'); all.forEach((x) => x.classList.add('cool')); setTimeout(() => all.forEach((x) => x.classList.remove('cool')), 650);
      };
      const pk = el.querySelector('.hsp-peek');
      const peek = (v) => (e) => { e.preventDefault(); pk.classList.toggle('on', v); if (v) buzz(10); };
      pk.addEventListener('pointerdown', peek(true)); ['pointerup', 'pointerleave', 'pointercancel'].forEach((k) => pk.addEventListener(k, peek(false)));
      if (g.sub === 'grill' && this.first !== false) { sound.play('go'); buzz([60, 30, 60]); }
      this.el = el; this.update(s);
    },
    update(s2) {
      const g2 = s2.game; if (!g2 || !this.el) return;
      setTimer(this.el.querySelector('.timer'), left(g2.ends));
      const t = g2.sub === 'grill' ? 'They’re grilling you. Keep your poker face!' : `They’re locking in their guesses · ${g2.lockedN}/${g2.of}`;
      const st = this.el.querySelector('.st'); if (st.textContent !== t) st.textContent = t;
      if (g2.auto && !this.autoSaid) { this.autoSaid = true; fx.pop('THE DIAL PICKED FOR YOU!', fx.w / 2, fx.h * 0.3, '#FFE600', 24, 1.6); }
    },
  };
}
function viewHsWait(s) {
  const g = s.game;
  return {
    build(el) {
      el.classList.add('center', 'hsp');
      el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>TURN ${g.turn} OF ${g.turns}</div>${hsSeatArt(g.seat)}<div class="hsp-big" style="font-size:30px">${esc(g.seat.name)} IS ANSWERING<br>IN SECRET</div><div class="hsp-sub">Read the question on the TV.<br>What would they really say?</div><div class="hbox" style="width:100%"></div>`;
      hsHeckles(el.querySelector('.hbox'));
    },
  };
}
function viewHsDial(s) {
  const g = s.game; let panel;
  return {
    build(el) {
      el.classList.add('hsp');
      el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i><span class="hd"></span><span class="spacer"></span><span class="timer t"></span></div><div class="hsp-big tt" style="font-size:28px"></div>`;
      panel = hsDialPanel(el, g, { lockLabel: 'LOCK IT', live: g.sub === 'guess' });
      const hb = document.createElement('div'); hb.className = 'hbox'; el.appendChild(hb); hsHeckles(hb);
      this.el = el; this.sub = ''; this.update(s);
    },
    update(s2) {
      const g2 = s2.game; if (!g2 || !this.el) return;
      setTimer(this.el.querySelector('.timer'), left(g2.ends));
      if (g2.sub !== this.sub) {
        const was = this.sub; this.sub = g2.sub;
        const grill = g2.sub === 'grill';
        this.el.querySelector('.hd').textContent = grill ? `GRILL ${g2.seat.name} OUT LOUD` : `${g2.lockedN}/${g2.of} LOCKED IN`;
        this.el.querySelector('.tt').innerHTML = grill ? `WHAT DID<br>${esc(g2.seat.name)} SAY?` : 'LOCK YOUR GUESS!';
        this.el.querySelector('.hbox').style.display = grill ? '' : 'none';
        panel.setLive(!grill, grill ? 'TALK FIRST' : 'LOCK IT');
        if (!grill && was === 'grill') { buzz([140]); sound.play('beep'); fx.pop('LOCK IT IN!', fx.w / 2, fx.h * 0.25, '#FFE600', 44, 1); panel.lock.animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,1.6,.4,1)' }); }
      }
      if (g2.sub === 'guess') { const t = `${g2.lockedN}/${g2.of} LOCKED IN`; const hd = this.el.querySelector('.hd'); if (hd.textContent !== t) hd.textContent = t; }
    },
    exit() { panel?.exit(); },
  };
}
function viewHsLocked(s) {
  return {
    build(el) {
      el.classList.add('center', 'hsp');
      el.innerHTML = `<div class="hsp-locked"><i class="pl">${PADLOCK('#FFE600')}</i><div class="hsp-head">YOUR GUESS</div><div class="num">${s.game.mine ?? '?'}</div><div class="hsp-big" style="font-size:28px">LOCKED IN</div><div class="hsp-sub st"></div></div>`;
      el.querySelector('.num').animate([{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      this.el = el; this.update(s);
    },
    update(s2) { const g2 = s2.game; if (!g2 || !this.el) return; const t = `${g2.lockedN}/${g2.of} locked · eyes on the TV for the reveal`; const st = this.el.querySelector('.st'); if (st.textContent !== t) st.textContent = t; },
  };
}
function viewHsReveal(s) {
  const g = s.game, seat = g.role === 'seat';
  return {
    build(el) {
      el.classList.add('center', 'hsp');
      el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>THE TRUTH IS COMING</div><div class="hsp-drum">DRUMROLL…</div><div class="hsp-sub">${seat ? 'Let’s see how well they know you.' : g.mine != null ? `You said <b style="color:#fff;font-family:Bungee">${g.mine}</b>. Watch the needle!` : 'You didn’t guess this one. Watch the needle!'}</div>`;
      this.el = el;
      if (g.result) this.land(g.result, true);
    },
    update(s2) { const r = s2.game?.result; if (r && !this.done) this.land(r); },
    event(m) { if (m.k === 'hsSlam' && !this.done) { const r = S?.game?.result; if (r) this.land(r); else this.pending = m; } },
    land(r, quiet = false) {
      if (!this.el || this.done) return; this.done = true;
      const el = this.el;
      if (seat) {
        const vt = { bullseye: 'SOMEONE NAILED IT!', known: 'THE ROOM KNOWS YOU', mystery: 'TOTAL MYSTERY', mixed: 'SO CLOSE', nobody: 'NOBODY GUESSED' }[r.verdict] || '';
        el.innerHTML = `<div class="hsp-res"><div class="hsp-head">THE TRUTH WAS</div><div class="cmp"><div class="truth"><small>YOUR ANSWER</small><b>${r.answer}</b></div></div><div class="hx" style="color:#FF5FA8;text-shadow:0 0 20px #FF5FA8">${vt}</div><div class="pts${r.pts ? '' : ' zero'}">+<span class="cu">0</span></div><div class="hsp-sub">${r.exact ? `${r.exact} bullseye${r.exact > 1 ? 's' : ''}! You’re an open book.` : 'You score when the room reads you well.'}</div></div>`;
      } else {
        const label = r.guess == null ? 'NO GUESS' : r.exact ? 'BULLSEYE!' : r.closest ? 'CLOSEST!' : r.pts ? `OFF BY ${r.off}` : `OFF BY ${r.off}`;
        const col = r.exact ? '#FFE600' : r.pts ? '#B6FF00' : '#ff8080';
        el.innerHTML = `<div class="hsp-res"><div class="hx" style="color:${col};text-shadow:0 0 20px ${col}">${label}</div><div class="cmp"><div><small>YOU SAID</small><b>${r.guess ?? '–'}</b></div><div class="truth"><small>THE TRUTH</small><b>${r.answer}</b></div></div><div class="pts${r.pts ? '' : ' zero'}">${r.pts ? '+<span class="cu">0</span>' : 'NO POINTS'}</div><div class="hsp-sub">${r.exact ? 'Dead on. Mind reader!' : r.pts ? 'Close enough to count.' : r.guess == null ? 'Turn the dial next time!' : 'They fooled you this time.'}</div></div>`;
      }
      const cu = el.querySelector('.cu'); if (cu) countUp(cu, r.pts, 900);
      el.firstElementChild.firstElementChild.animate([{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      if (quiet) return;
      const good = seat ? r.pts > 0 : r.pts > 0;
      if ((!seat && r.exact) || (seat && r.exact)) { flash('#FFE600', 600); fx.confetti(140, ['#FFE600', '#FF5FA8', '#fff', meCol()]); sound.play('fanfare'); buzz([80, 40, 80, 40, 240]); shake(root, 12, 400); }
      else if (good) { flash('#B6FF00', 350); sound.play('ding'); buzz([40, 30, 80]); fx.fountain(fx.w / 2, fx.h * 0.8, 40); }
      else { sound.play('nope'); buzz(180); shake(root, 8, 300); }
    },
  };
}
// Joined mid-game: you can't guess this one, but you can heckle the hot seat from the couch.
function viewHsFan(s) {
  const gl = s.gallery;
  return {
    build(el) {
      el.classList.add('center', 'hsp');
      el.innerHTML = `<div class="hsp-head"><i>${HS_EYE}</i>HOT SEAT · TURN ${gl.turn} OF ${gl.turns}</div>${hsSeatArt(gl.seat)}<div class="hsp-big" style="font-size:28px">${esc(gl.seat.name)} IS IN<br>THE HOT SEAT</div><div class="hsp-sub">You joined mid-game, so you’re in the gallery. Heckle away. It pops on the TV.</div><div class="hbox" style="width:100%"></div>`;
      hsHeckles(el.querySelector('.hbox'));
    },
  };
}

// ------------------------------------------------------------ BETS (any game that opens a window)
// A layer over whatever screen is up: two big sides, your chips, a countdown. Tap a side to put a chip
// on it, tap again for more, tap the other side to switch. It closes itself when the window does.
let betEl = null, betKey = 0, betTimer = 0;
function betLayer(s) {
  const b = s && s.phase === 'play' ? s.bets : null;
  const on = !!(b && b.can && b.ends > net.now());
  if (!on) { if (betEl) { const e = betEl; betEl = null; betKey = 0; clearInterval(betTimer); e.classList.add('out'); setTimeout(() => e.remove(), 300); } return; }
  if (!betEl || betKey !== b.key) {
    if (betEl) betEl.remove();
    betKey = b.key;
    betEl = document.createElement('div'); betEl.className = 'betlayer';
    const opt = (o) => `<button class="blopt" data-o="${esc(o.id)}" style="--c:${o.color}"><span class="blfaces">${o.faces.slice(0, 4).map((f) => `<span class="av">${avatarSVG(f.avatar, COLORS[f.color % 16])}</span>`).join('')}</span><b>${esc(o.label)}</b><span class="blstake"></span></button>`;
    betEl.innerHTML = `<div class="blin"><div class="row"><span class="bltitle">PLACE YOUR BETS</span><span class="spacer"></span><span class="timer"></span></div>
      <div class="blopts${b.options.length > 2 ? ' many' : ''}">${b.options.map(opt).join('')}</div>
      <div class="blhand"></div><div class="sub blrule">Tap a side to bet a chip. Tap again for more, up to ${b.max}. Winners split the losers’ chips.</div></div>`;
    document.body.appendChild(betEl);
    betEl.querySelector('.blopts').onclick = (e) => {
      const btn = e.target.closest('.blopt'); if (!btn) return;
      send({ t: 'bet', o: btn.dataset.o });
      sound.play('chip'); buzz(20);
      const r = btn.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 18, colors: [btn.style.getPropertyValue('--c'), '#FFD400', '#fff'], speed: 520 });
      btn.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 260 });
    };
    betEl.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,1.2,.4,1)' });
    buzz([30, 40, 30]); sound.play('coin');
    clearInterval(betTimer);
    betTimer = setInterval(() => { if (!betEl) return clearInterval(betTimer); const sb = S?.bets; if (!sb || sb.ends <= net.now()) return betLayer(S); setTimer(betEl.querySelector('.timer'), left(sb.ends)); }, 200);
  }
  setTimer(betEl.querySelector('.timer'), left(b.ends));
  for (const btn of betEl.querySelectorAll('.blopt')) {
    const mine = b.stake && b.stake.o === btn.dataset.o;
    btn.classList.toggle('on', !!mine);
    btn.querySelector('.blstake').innerHTML = mine ? `<i class="chips">${'<i></i>'.repeat(b.stake.n)}</i>${b.stake.n} ON IT` : '';
  }
  const inHand = b.chips;
  betEl.querySelector('.blhand').innerHTML = `<span>YOUR CHIPS</span><i class="chips big">${'<i></i>'.repeat(Math.min(8, Math.max(0, inHand)))}</i><b>${inHand}</b>${inHand <= 0 && !b.stake ? '<small>Broke? Tap a side. The house spots you one.</small>' : ''}${b.rollover ? `<small>+${b.rollover} pts rolled into this pot</small>` : ''}`;
}
function betEv(m) {
  if (m.k === 'betres') {
    if (m.won) { flash('#FFD400', 500); fx.confetti(90, ['#FFD400', '#FF9F1A', '#fff']); fx.pop(m.pts ? `+${m.pts} CALLED IT!` : 'CALLED IT!', fx.w / 2, fx.h * 0.3, '#FFD400', 38, 1.6); sound.play('coin'); setTimeout(() => sound.play('coin'), 150); buzz([40, 30, 40, 30, 120]); }
    else { fx.pop(`${m.n} CHIP${m.n > 1 ? 'S' : ''} GONE`, fx.w / 2, fx.h * 0.3, '#FF4D4D', 34, 1.4); sound.play('nope'); buzz(140); }
    return true;
  }
  if (m.k === 'betspot') { fx.pop('THE HOUSE SPOTS YOU ONE', fx.w / 2, fx.h * 0.2, '#FFD400', 24, 1.4); sound.play('coin'); return true; }
  return false;
}

setInterval(() => cur?.update?.(S), 250);
render();
