import { connect } from '../common/net.js';
import { sound } from '../common/audio.js';
import { avatarSVG, COLORS, shade } from '../common/avatars.js';
import { GAMES, ORDER } from '../common/meta.js';
import { Backdrop } from './bg.js';
import { FX } from './fx.js';
import { runBoot } from './boot.js';
import * as shell from './shell.js';
import scribble from './scribble.js';
import tug from './tug.js';
import zoomies from './zoomies.js';
import boom from './boom.js';
import quickdraw from './quickdraw.js';
import { betsOverlay } from './bets.js';
import freeze from './freeze.js';
import hotseat from './hotseat.js';
import * as hype from './hype.js';
import * as arc from './arc.js';
import reel from './reel.js';

const $ = (s) => document.querySelector(s);
const app = $('#app'), sceneEl = $('#scene');
function fit() { const k = Math.min(innerWidth / 1920, innerHeight / 1080); app.style.transform = `scale(${k}) translate(-50%, -50%)`; }
addEventListener('resize', fit); fit();

const bg = new Backdrop($('#bg'));
const fx = new FX($('#fx'), sceneEl);
const svgCache = new Map();
const ctx = {
  S: null, bg, fx, sound, GAMES,
  players: new Map(),
  P(id) { return ctx.players.get(id); },
  col(p) { return p ? COLORS[p.color % 16] : '#fff'; },
  shade,
  av(p, opts = {}) {
    if (!p) return '';
    const key = p.avatar + ':' + p.color + ':' + (opts.dead ? 1 : 0) + (opts.flat ? 'f' : '');
    if (!svgCache.has(key)) svgCache.set(key, avatarSVG(p.avatar, COLORS[p.color % 16], opts));
    return svgCache.get(key);
  },
  now: () => net.now(),
  send: (o) => net.send(o), // e.g. a scene asking the server to resend its drawing after a reload
  host(a, extra = {}) { net.send({ t: 'host', a, ...extra }); },
  toast(text, ms = 2600) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(ctx._tt); ctx._tt = setTimeout(() => t.classList.remove('on'), ms); },
  banner(html, color = '#fff', opts = {}) {
    const b = document.createElement('div'); b.className = 'banner' + (opts.stay ? ' stay' : '');
    b.style.color = color; b.style.textShadow = `0 0 16px ${color}, 0 0 60px ${color}`;
    if (opts.top != null) b.style.top = opts.top + 'px';
    if (opts.size) b.style.fontSize = opts.size + 'px';
    b.innerHTML = html; sceneEl.appendChild(b);
    if (!opts.stay) setTimeout(() => b.remove(), 1700);
    return b;
  },
  ringHTML() { return '<div class="ring"><span></span></div>'; },
  setRing(el, ends, total) {
    if (!el) return; const left = Math.max(0, (ends - net.now()) / 1000);
    el.style.setProperty('--p', ends ? Math.min(1, left / total) : 0);
    el.firstChild.textContent = ends ? Math.ceil(left) : '';
    el.classList.toggle('hot', !!ends && left < 6);
  },
  joinBase() {
    const s = ctx.S; if (!s) return '';
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    return local ? s.join.base : location.origin;
  },
};
window.__cc = ctx;

const SCENES = { lobby: shell.lobby, select: arc.select, intro: shell.intro, results: shell.results, court: shell.court, reel, scoreboard: shell.scoreboard, final: shell.final, 'play:scribble': scribble, 'play:tug': tug, 'play:zoomies': zoomies, 'play:boom': boom, 'play:quickdraw': quickdraw, 'play:freeze': freeze, 'play:hotseat': hotseat };
const MUSIC = { lobby: 'lobby', select: 'select', intro: null, results: 'score', court: 'select', reel: 'score', scoreboard: 'score', final: 'score' };
let scene = null, sceneKey = null, booted = false, switching = false, pending = false;
const keyOf = (s) => (s.phase === 'play' ? 'play:' + s.gameId : s.phase);

const arcHud = ctx.arcHud = arc.overlay(ctx); // act / remix chips, the standings strip and Tug's power surges, over every scene
const bets = betsOverlay(ctx, $('#app')); // shared bet window overlay (lib/bets.js), on top of any game
const net = connect(onMsg, (st) => $('#conn').classList.toggle('on', st !== 'open'));
net.hello = () => ({ t: 'hello', role: 'tv' });

function onMsg(m) {
  if (m.t === 'state') {
    const prev = ctx.S; ctx.S = m.s;
    const before = new Map(ctx.players);
    ctx.players = new Map(m.s.players.map((p) => [p.id, p]));
    if (booted) {
      for (const p of m.s.players) { const b = before.get(p.id); if (p.on && (!b || !b.on)) { scene?.joined?.(p); } }
    }
    hud();
    route();
    if (booted) arcHud.update(m.s);
    if (booted) { try { bets.update(m.s); } catch (e) { console.warn(e); } }
  } else if (m.t === 'ev') {
    if (m.k === 'toast') ctx.toast(m.text);
    if (m.k === 'bets') { try { bets.event(m); } catch (e) { console.warn(e); } }
    if (m.k !== 'emote') scene?.event?.(m);
    try { hype.onEv(ctx, m); } catch (e) { console.warn(e); }
    try { arcHud.onEv(m); } catch (e) { console.warn(e); }
  } else if (m.t === 'g') { scene?.frame?.(m); hype.onFrame(ctx, m); }
}

function hud() {
  const s = ctx.S; const h = $('#hud');
  const show = s && ['select', 'intro', 'play'].includes(s.phase);
  h.style.opacity = show ? 1 : 0;
  if (show) { const base = ctx.joinBase().replace(/^https?:\/\//, ''); h.innerHTML = `<div class="joinchip"><small>${base}</small>CODE <b>${s.code}</b></div>`; }
}

function route() {
  if (!booted || !ctx.S) return;
  const key = keyOf(ctx.S);
  if (key === sceneKey) { scene?.update?.(ctx.S); return; }
  if (switching) { pending = true; return; }
  switchTo(key);
}

const WIPE = ['#FF2E88', '#00E5FF', '#FFE600', '#A259FF', '#B6FF00'];
async function switchTo(key) {
  switching = true;
  const wipe = $('#wipe');
  const first = !sceneKey;
  if (scene?.leave) { try { await Promise.race([scene.leave(ctx.S), wait(1400)]); } catch (e) { console.error(e); } }
  if (!first) {
    sound.play('whoosh');
    wipe.innerHTML = WIPE.map((c, i) => `<i style="background:${c};left:${i * 22 - 10}%;box-shadow:0 0 60px ${c}"></i>`).join('');
    const bars = [...wipe.children];
    bars.forEach((b, i) => b.animate([{ transform: 'skewX(-18deg) translateX(-420%)' }, { transform: 'skewX(-18deg) translateX(0)' }], { duration: 380, delay: i * 45, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }));
    await wait(380 + 45 * 5);
  }
  try { scene?.exit?.(); } catch (e) { console.error(e); }
  fx.clear?.();
  sceneEl.innerHTML = ''; sceneEl.style.transform = '';
  bg.on = true; bg.speed = 1;
  key = keyOf(ctx.S); // the phase may have moved on during the wipe
  sceneKey = key;
  const make = SCENES[key];
  scene = make ? make(ctx) : null;
  const s = ctx.S;
  const music = key.startsWith('play:') ? GAMES[s.gameId].music : key === 'intro' ? GAMES[s.data.game]?.music : MUSIC[key];
  sound.setMusic(music);
  try { scene?.enter?.(sceneEl, s); } catch (e) { console.error(e); }
  if (!first) {
    sound.play('whooshOut');
    const bars = [...wipe.children];
    bars.forEach((b, i) => b.animate([{ transform: 'skewX(-18deg) translateX(0)' }, { transform: 'skewX(-18deg) translateX(420%)' }], { duration: 420, delay: i * 40, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }));
    await wait(420 + 40 * 5);
    wipe.innerHTML = '';
  }
  switching = false;
  if (pending) { pending = false; route(); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let last = performance.now();
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  bg.render(dt);
  try { scene?.render?.(dt, t / 1000); } catch (e) { console.error(e); }
  fx.render(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

addEventListener('keydown', (e) => {
  if (!booted) return;
  const s = ctx.S; if (!s) return;
  const k = e.key.toLowerCase();
  if (k === 'f') { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }
  else if (k === 'm') ctx.toast(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1200);
  else if (k === ' ' || k === 'enter') ctx.host(s.phase === 'lobby' ? 'start' : 'next');
  else if (/^[1-9]$/.test(k) && ORDER[+k - 1] && s.phase === 'select') ctx.host('pick', { game: ORDER[+k - 1] });
  else if (k === 'b') { const bots = s.players.filter((p) => p.bot).length; ctx.host('bots', { n: e.shiftKey ? 0 : Math.min(15, bots + (s.players.length < 16 ? 1 : 0)) }); }
  else if (k === 'e' && s.phase === 'play') ctx.host('end');
  else if (k === 'l') ctx.host('lobby');
});

runBoot($('#boot'), sound, () => { booted = true; route(); if (ctx.S) arcHud.update(ctx.S); });
