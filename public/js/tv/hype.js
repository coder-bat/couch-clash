// Crowd moments on the TV: phone emotes and "hype" callouts when something dramatic happens.
import { EMOTES } from '../common/meta.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let lastHype = 0, goAt = 0, tugMin = 0, tugMax = 0, finishes = [], live = 0;

function hype(ctx, html, color, delay = 450) {
  const now = Date.now(); if (now - lastHype < 2200) return; lastHype = now;
  setTimeout(() => {
    const b = ctx.banner(html, color, { size: 104, top: 640 }); b.classList.add('hype');
    ctx.sound.play('stamp'); ctx.sound.play('cheer'); ctx.fx.shake?.(8, 0.25);
  }, delay);
}

export function onEv(ctx, m) {
  const s = ctx.S; if (!s) return;
  if (m.k === 'emote') return emote(ctx, m);
  if (s.phase !== 'play') return;
  const id = s.gameId;
  if (m.k === 'go') { goAt = Date.now(); tugMin = tugMax = 0; finishes = []; }
  if (id === 'tug' && m.k === 'round') {
    const comeback = m.team === 0 ? tugMax >= 0.5 : tugMin <= -0.5;
    const tm = (s.game?.teams || [])[m.team];
    if (comeback) hype(ctx, `COMEBACK!<small>${esc(tm?.name || '')} FROM THE BRINK</small>`, tm?.color || '#ffe600', 900);
  } else if (id === 'zoomies' && m.k === 'finish') {
    finishes.push(m.time);
    if (m.place === 2 && finishes[0] != null && m.time - finishes[0] <= 0.3) hype(ctx, `PHOTO FINISH!<small>${(m.time - finishes[0]).toFixed(1)}s IN IT</small>`, '#ffe600', 700);
  } else if (id === 'boom' && m.k === 'pass') {
    const b = (s.game?.bombs || []).find((q) => q.id === m.bomb);
    if (b && b.danger) hype(ctx, `CLOSE CALL!<small>${esc(ctx.P(m.from)?.name || '')} SAID “${esc(String(m.answer || '').toUpperCase())}” JUST IN TIME</small>`, '#ff8a00', 150);
  } else if (id === 'scribble' && m.k === 'correct') {
    if (m.order === 0 && Date.now() - goAt < 8000) hype(ctx, `SPEED DEMON!<small>${esc(ctx.P(m.id)?.name || '')} IN ${Math.max(1, Math.round((Date.now() - goAt) / 1000))} SECONDS</small>`, '#00e5ff', 900);
  }
}

export function onFrame(ctx, m) {
  if (ctx.S?.phase === 'play' && ctx.S.gameId === 'tug' && m.k === 'f') { tugMin = Math.min(tugMin, m.p); tugMax = Math.max(tugMax, m.p); }
}

function emote(ctx, m) {
  const p = ctx.P(m.id); const e = EMOTES[m.e]; if (!p || !e) return;
  const [word, col] = e;
  ctx.sound.play('pop', { pitch: (m.e % 4) * 2 });
  if (ctx.S.phase === 'lobby') {
    const t = document.querySelector(`.tile[data-id="${CSS.escape(p.id)}"]`);
    if (t) {
      t.querySelector('.ebub')?.remove();
      const b = document.createElement('div'); b.className = 'ebub'; b.style.setProperty('--ec', col); b.textContent = word; t.appendChild(b);
      setTimeout(() => b.remove(), 1700);
      t.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14) rotate(-3deg)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
      if (word === 'DANCE') { const a = t.querySelector('.av'); a.classList.remove('dance'); void a.offsetWidth; a.classList.add('dance'); setTimeout(() => a.classList.remove('dance'), 2200); }
      return;
    }
  }
  if (live > 12) return;
  const app = document.querySelector('#app'); if (!app) return;
  const d = document.createElement('div'); d.className = 'emo' + (word === 'DANCE' ? ' dance' : '');
  d.style.setProperty('--ec', col); d.style.left = (90 + Math.random() * 1640) + 'px';
  d.innerHTML = `<span class="eav">${ctx.av(p)}</span><b>${word}</b><small>${esc(p.name)}</small>`;
  app.appendChild(d); live++;
  const drift = (Math.random() - 0.5) * 160;
  d.animate([{ transform: 'translate(0, 40px) scale(.4)', opacity: 0 }, { transform: 'translate(0, -40px) scale(1.1)', opacity: 1, offset: 0.15 }, { transform: `translate(${drift}px, -420px) scale(1)`, opacity: 1, offset: 0.75 }, { transform: `translate(${drift * 1.3}px, -540px) scale(.9)`, opacity: 0 }], { duration: 2600, easing: 'ease-out' }).onfinish = () => { d.remove(); live--; };
}
