// Zoomies on the TV: a broadcast-style Grand Prix with a camera that follows the pack.
import { avatarImage, COLORS } from '../common/avatars.js';
import { THEMES } from './shell.js';
import { ZoomiesScene } from './zoomies-scene.js';

const W = 1920, H = 1080;
export default function zoomies(ctx) {
  let el, x, scene, st = {}, lastSub = '', lastJumpSnd = 0;
  function hud(s) {
    st = s.game || {};
    scene.setState(st);
    if (st.sub !== lastSub) {
      lastSub = st.sub;
      if (st.sub === 'ready') { ctx.sound.play('whoosh'); ctx.sound.play('bark'); }
      if (st.sub === 'raceEnd') {
        const top3 = (st.finished || []).slice(0, 3).map((id, i) => `${['1ST', '2ND', '3RD'][i]} ${ctx.P(id)?.name || ''}`).join('  ·  ');
        ctx.banner(`RACE ${st.race} DONE<small>${top3 || 'Nobody made it!'}</small>`, '#b6ff00', { size: 110, top: 380 });
      }
    }
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(THEMES.zoomies);
      el = document.createElement('div'); el.className = 'zm';
      el.innerHTML = `<canvas class="gcv" width="${W}" height="${H}"></canvas>`;
      root.appendChild(el); x = el.querySelector('canvas').getContext('2d');
      scene = new ZoomiesScene({
        P: (id) => ctx.P(id),
        col: (p) => (p ? COLORS[p.color % 16] : '#fff'),
        avatar: (p) => { if (!p) return null; const img = avatarImage(p.avatar, COLORS[p.color % 16]); return img.complete && img.naturalWidth ? img : null; },
        now: () => ctx.now(),
        perf: () => performance.now(),
        beep: () => ctx.sound.play('beep'),
      });
      hud(s);
    },
    update(s) { hud(s); },
    frame(m) { if (m.k === 'f') scene.frame(m.d); },
    event(m) {
      scene.event(m);
      if (m.k === 'go') ctx.sound.play('go');
      else if (m.k === 'trip') ctx.sound.play('trip');
      else if (m.k === 'jump') { const now = performance.now(); if (now - lastJumpSnd > 120) { lastJumpSnd = now; ctx.sound.play('jump'); } }
      else if (m.k === 'finish') { if (m.place === 1) { ctx.sound.play('fanfare'); ctx.sound.play('bark'); } else ctx.sound.play('finish'); }
    },
    render(dt) { if (x && scene) scene.render(x, dt); },
    exit() { ctx.bg.speed = 1; },
  };
}
