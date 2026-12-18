// Zoomies on the TV: a broadcast-style Grand Prix with a camera that follows the pack.
import { avatarImage, COLORS } from '../common/avatars.js';
import { THEMES } from './shell.js';
import { ZoomiesScene } from './zoomies-scene.js';

const W = 1920, H = 1080;
export default function zoomies(ctx) {
  let el, x, scene, st = {}, lastSub = '', lastJumpSnd = 0;
  // drumroll as the podium steps rise, then fanfare; holds off while a photo-finish replay plays
  function podiumSound(tries = 0) {
    if (lastSub !== 'raceEnd') return;
    if (scene.replay && tries < 70) { setTimeout(() => podiumSound(tries + 1), 150); return; }
    ctx.sound.play('drumroll');
    setTimeout(() => { if (lastSub === 'raceEnd') { ctx.sound.play('fanfare'); ctx.sound.play('cheer'); } }, 2000);
  }
  function hud(s) {
    st = s.game || {};
    scene.setState(st);
    if (st.sub !== lastSub) {
      lastSub = st.sub;
      if (st.sub === 'ready') { ctx.sound.play('whoosh'); ctx.sound.play('bark'); }
      // the podium is drawn by the scene; this times the sound to the steps rising
      if (st.sub === 'raceEnd') podiumSound();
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
      else if (m.k === 'squirrel') { ctx.sound.play('whoosh'); ctx.sound.play('pop'); setTimeout(() => ctx.sound.play('stamp'), (m.warn || 0.9) * 1000); }
      else if (m.k === 'chase') { ctx.sound.play('bark'); ctx.sound.play('nope'); }
      else if (m.k === 'goodDog') ctx.sound.play((m.ids || []).length ? 'ding' : 'buzz');
      else if (m.k === 'bone') ctx.sound.play('coin');
      else if (m.k === 'zoom') { ctx.sound.play('power'); ctx.sound.play('bark'); }
      else if (m.k === 'mud') { const now = performance.now(); if (now - lastJumpSnd > 120) { lastJumpSnd = now; ctx.sound.play('pop'); } }
      else if (m.k === 'finish') { if (m.place === 1) { ctx.sound.play('fanfare'); ctx.sound.play('bark'); } else ctx.sound.play('finish'); }
    },
    render(dt) { if (x && scene) scene.render(x, dt); },
    exit() { ctx.bg.speed = 1; lastSub = ''; },
  };
}
