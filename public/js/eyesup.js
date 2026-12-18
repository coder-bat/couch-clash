// Eyes-up controls: the whole phone becomes one big pad in your colour, so nobody has to look down
// to aim a thumb. Anything a player needs to know lives on the TV; the phone only answers with feel
// (buzz patterns and edge flashes, see cue()). Any game can use this: Tug Wars does, and a racing
// game can hand it onTap / onSwipe and send `cue` events from the server before each obstacle.
import { fx } from './phone-fx.js';

const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const EYE = (c) => `<svg viewBox="0 0 64 40"><path d="M4 20 Q32 -6 60 20 Q32 46 4 20 Z" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round"/><circle cx="32" cy="20" r="9" fill="${c}"/><circle cx="35" cy="17" r="3" fill="#fff"/></svg>`;

// kind: 'soon' = something is coming, 'now' = act now, 'good' / 'bad' = how it went.
export const CUES = {
  soon: { buzz: [40, 70, 40], col: '#FFE600' },
  now: { buzz: [140], col: '#FF2E88' },
  good: { buzz: [50, 40, 50, 40, 120], col: '#B6FF00' },
  bad: { buzz: [220], col: '#FF4D4D' },
};
export function cue(kind, flash) {
  const c = CUES[kind]; if (!c) return;
  buzz(c.buzz);
  const v = document.getElementById('vig');
  if (v) v.animate([{ boxShadow: `inset 0 0 0 ${c.col}` }, { boxShadow: `inset 0 0 90px ${c.col}` }, { boxShadow: `inset 0 0 0 ${c.col}` }], { duration: 420 });
  else flash?.(c.col, 300);
}

export function eyesUpPad(el, { color = '#FF2E88', crest = '', title = 'TAP ANYWHERE', hint = 'Eyes on the TV', disabled = false, onTap, onSwipe } = {}) {
  const pad = document.createElement('div');
  pad.className = 'eyespad' + (disabled ? ' off' : '');
  pad.style.setProperty('--pc', color);
  pad.innerHTML = `<div class="ep-hint"><i>${EYE('#fff')}</i><span>${hint}</span></div>
    <div class="ep-crest">${crest}</div>
    <div class="ep-title">${title}</div>
    <div class="ep-sub"></div>`;
  el.appendChild(pad);
  let sx = 0, sy = 0, st = 0;
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sx = e.clientX; sy = e.clientY; st = performance.now();
    if (pad.classList.contains('off')) return;
    fx.ring(e.clientX, e.clientY, '#fff', 70, 0.35, 6);
    fx.burst(e.clientX, e.clientY, { n: 6, colors: [color, '#fff'], speed: 380, size: 2.5, life: 0.3 });
    const cr = pad.querySelector('.ep-crest');
    cr.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 160 });
    onTap?.(e);
  }, { passive: false });
  pad.addEventListener('pointerup', (e) => {
    if (!onSwipe || pad.classList.contains('off')) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (performance.now() - st < 450 && Math.hypot(dx, dy) > 50) onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), e);
  });
  return {
    el: pad,
    title(t) { pad.querySelector('.ep-title').textContent = t; },
    sub(t) { pad.querySelector('.ep-sub').textContent = t; },
    enable(on = true) { pad.classList.toggle('off', !on); },
    heat(level) { pad.style.setProperty('--heat', String(Math.max(0, Math.min(1, level)))); pad.classList.toggle('fire', level > 0.7); },
  };
}
