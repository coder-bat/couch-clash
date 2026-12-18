// Bets on the TV: a shared overlay any game gets by opening a bet window on the server (lib/bets.js).
// Open: two (to four) sides, the faces of whoever backs each one pop in with their chips, a countdown.
// Locked: a slim strip while the action plays. Settled: the losing chips slide into the pot and coins
// fly to the winners' faces with their points. Then it tucks itself away until the next window.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const CHIP = (c) => `<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="${c}" stroke="#140a2e" stroke-width="5"/><circle cx="30" cy="30" r="17" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="7 6.4"/><circle cx="30" cy="30" r="10" fill="#140a2e" opacity=".35"/><path d="M16 18 Q22 12 30 11" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".8"/></svg>`;
export const COIN = `<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="#FFD400" stroke="#140a2e" stroke-width="5"/><circle cx="30" cy="30" r="18" fill="none" stroke="#FF9F1A" stroke-width="4"/><path d="M30 18 L30 42 M24 24 Q30 18 36 24 Q30 30 24 36 Q30 42 36 36" stroke="#140a2e" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M14 22 Q18 14 26 11" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;

export function betsOverlay(ctx, host) {
  let el = null, key = 0, done = 0, faceKey = '', timer = 0, hideT = 0, wasOpen = false, B = null;
  const stage = (node) => { const a = document.querySelector('#app').getBoundingClientRect(), k = 1920 / a.width, r = node.getBoundingClientRect(); return [(r.left + r.width / 2 - a.left) * k, (r.top + r.height / 2 - a.top) * k]; };
  function kill() { clearInterval(timer); timer = 0; clearTimeout(hideT); if (el) { const e = el; e.classList.add('gone'); setTimeout(() => e.remove(), 500); } el = null; key = 0; faceKey = ''; }
  function build(b) {
    kill();
    key = b.key; done = 0; wasOpen = b.open;
    el = document.createElement('div');
    const many = b.options.length > 2;
    el.className = 'bets' + (many ? ' many' : '');
    const opt = (o) => `<div class="bt-opt" data-o="${esc(o.id)}" style="--c:${o.color}"><div class="bt-head"><span class="bt-chip">${CHIP(o.color)}</span><b${o.label.length > 10 ? ' class="long"' : ''}>${esc(o.label)}</b></div><div class="bt-faces"></div><div class="bt-n"></div><div class="bt-tag"></div></div>`;
    const pot = `<div class="bt-pot"><div class="bt-title">PLACE YOUR BETS</div>${ctx.ringHTML()}<div class="bt-sum"></div><div class="bt-rule">Winners split the losers’ chips · 1 chip = ${b.chipPts} pts</div></div>`;
    el.innerHTML = many ? b.options.map(opt).join('') + pot : opt(b.options[0]) + pot + opt(b.options[1]);
    host.insertBefore(el, host.querySelector('#fx'));
    el.animate([{ transform: 'translateY(240px)', opacity: 0 }, { transform: 'translateY(-14px)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,1.2,.4,1)' });
    ctx.sound.play('chip'); setTimeout(() => ctx.sound.play('chip'), 90); setTimeout(() => ctx.sound.play('coin'), 200);
    timer = setInterval(() => {
      if (!el || !B) return;
      ctx.setRing(el.querySelector('.bt-pot .ring'), B.open && !B.void && !B.result ? B.ends : 0, B.secs || 5);
      const open = !!B.open && ctx.now() < B.ends && !B.result && !B.void;
      if (!open && wasOpen) { wasOpen = false; lock(); }
    }, 100);
  }
  function lock() {
    if (!el || el.classList.contains('settled')) return;
    el.classList.add('locked');
    el.querySelector('.bt-title').textContent = 'BETS ARE IN';
    ctx.sound.play('stamp');
  }
  function faces(b) {
    const k = JSON.stringify(b.options.map((o) => o.backers)) + b.pot + b.rollover;
    if (k === faceKey) return; faceKey = k;
    for (const o of b.options) {
      const box = el.querySelector(`.bt-opt[data-o="${CSS.escape(o.id)}"]`); if (!box) continue;
      const fb = box.querySelector('.bt-faces');
      const have = new Map([...fb.children].map((c) => [c.dataset.id, c]));
      for (const bk of o.backers) {
        let f = have.get(bk.id);
        const p = ctx.P(bk.id); if (!p) continue;
        if (!f) {
          f = document.createElement('div'); f.className = 'bf'; f.dataset.id = bk.id; f.style.setProperty('--fc', ctx.col(p));
          f.innerHTML = `<span class="av">${ctx.av(p)}</span><i></i>`; fb.appendChild(f);
          f.animate([{ transform: 'scale(0) rotate(-20deg)' }, { transform: 'scale(1.3) rotate(6deg)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
        }
        const ic = f.querySelector('i'); if (ic.textContent !== String(bk.n)) { ic.textContent = bk.n; ic.animate([{ transform: 'scale(1.8)' }, { transform: 'none' }], { duration: 260 }); }
        have.delete(bk.id);
      }
      for (const f of have.values()) f.remove(); // moved to the other side
      fb.classList.toggle('packed', o.backers.length > 6);
      const n = o.backers.reduce((s, x) => s + x.n, 0);
      box.querySelector('.bt-n').innerHTML = n ? `<b>${n}</b> chip${n > 1 ? 's' : ''}` : '<span class="none">no backers yet</span>';
    }
    const all = b.options.reduce((s, o) => s + o.backers.reduce((q, x) => q + x.n, 0), 0);
    const sum = el.querySelector('.bt-sum');
    sum.innerHTML = `<b>${all}</b> CHIPS DOWN${b.rollover ? `<small>+${b.rollover} ROLLOVER</small>` : ''}`;
  }
  // The payout: losing stacks tip into the pot, coins fly to every winning face, points pop.
  function settle(b) {
    if (done === b.key) return; done = b.key;
    el.classList.remove('locked'); el.classList.add('settled');
    clearTimeout(hideT);
    const title = el.querySelector('.bt-title'), sum = el.querySelector('.bt-sum');
    if (b.void) {
      title.textContent = 'BETS OFF';
      sum.innerHTML = '<b>CHIPS</b> GO BACK';
      ctx.sound.play('nope');
      hideT = setTimeout(kill, 2600);
      return;
    }
    const r = b.result, win = b.options.find((o) => o.id === r.win);
    for (const box of el.querySelectorAll('.bt-opt')) {
      const w = box.dataset.o === r.win;
      box.classList.add(w ? 'win' : 'lose');
      box.querySelector('.bt-tag').textContent = w ? 'WINNER' : '';
    }
    title.textContent = r.pays.length ? 'PAYOUT!' : r.pot ? 'NOBODY CALLED IT' : 'NO BETS';
    sum.innerHTML = r.pays.length ? (r.potPts ? `<b>${r.potPts}</b> PTS SPLIT` : '<b>EVERYONE</b> CALLED IT') : r.roll ? `<b>${r.roll}</b> PTS ROLL OVER` : '<b>—</b>';
    const potEl = el.querySelector('.bt-pot');
    const [px, py] = stage(potEl);
    // losing chips slide into the pot
    for (const box of el.querySelectorAll('.bt-opt.lose')) {
      const [lx, ly] = stage(box.querySelector('.bt-faces'));
      const n = Math.min(8, [...box.querySelectorAll('.bf i')].reduce((s, i) => s + (+i.textContent || 0), 0));
      for (let i = 0; i < n; i++) fly(CHIP(box.style.getPropertyValue('--c') || '#fff'), lx + (Math.random() - 0.5) * 120, ly, px, py, i * 70, 520, 'chip');
    }
    ctx.fx.burst(px, py, { n: 40, colors: ['#FFD400', '#fff', win?.color || '#FFE600'], speed: 700 });
    // coins to every winner, then their points
    r.pays.forEach((pay, i) => {
      const f = el.querySelector(`.bt-opt.win .bf[data-id="${CSS.escape(pay.id)}"]`); if (!f) return;
      const [fx2, fy2] = stage(f);
      const coins = Math.max(2, Math.min(7, Math.round(pay.pts / 25) + 1));
      for (let c = 0; c < coins; c++) fly(COIN, px, py, fx2 + (Math.random() - 0.5) * 30, fy2, 600 + i * 140 + c * 60, 620, c === 0 ? 'coin' : 'chip');
      setTimeout(() => {
        if (!f.isConnected) return;
        f.classList.add('paid');
        if (pay.pts) ctx.fx.text(`+${pay.pts}`, fx2, fy2 - 70 - (i % 3) * 44, { color: '#FFD400', size: 44, life: 1.6 });
        ctx.fx.burst(fx2, fy2, { n: 16, colors: ['#FFD400', '#fff'], speed: 420 });
      }, 600 + i * 140 + coins * 60 + 500);
    });
    if (r.pays.length) { setTimeout(() => ctx.sound.play('crowd'), 700); }
    else if (r.roll) { setTimeout(() => { ctx.sound.play('nope'); ctx.fx.text('ROLLOVER!', px, py - 120, { color: '#FF2E88', size: 60, life: 1.8 }); }, 500); }
    hideT = setTimeout(kill, 4800);
  }
  function fly(svg, x0, y0, x1, y1, delay, dur, snd) {
    const c = document.createElement('div'); c.className = 'bt-fly'; c.innerHTML = svg;
    c.style.left = x0 - 22 + 'px'; c.style.top = y0 - 22 + 'px';
    const app = document.querySelector('#app'); app.insertBefore(c, app.querySelector('#hud'));
    const mid = [(x1 - x0) * 0.5, Math.min(y0, y1) - y0 - 160 - Math.random() * 80];
    const a = c.animate([{ transform: 'translate(0,0) scale(.6) rotate(0)', opacity: 0 }, { transform: `translate(${mid[0]}px,${mid[1]}px) scale(1.25) rotate(220deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x1 - x0}px,${y1 - y0}px) scale(.8) rotate(420deg)`, opacity: 1 }], { duration: dur, delay, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' });
    setTimeout(() => ctx.sound.play(snd), delay + dur * 0.9);
    a.onfinish = () => c.remove();
  }
  return {
    update(s) {
      const b = s && s.phase === 'play' ? s.bets : null;
      B = b;
      if (!b) { if (el) kill(); done = 0; return; }
      if (b.key !== key) { if (done === b.key) return; build(b); }
      if (!el) return;
      el.classList.toggle('top', b.pos === 'top');
      faces(b);
      if (!b.open && !b.result && !b.void) { if (wasOpen) { wasOpen = false; lock(); } else if (!el.classList.contains('locked')) lock(); }
      if (b.result || b.void) settle(b);
    },
    event(m) {
      if (m.k !== 'bets') return;
      if (m.e === 'bet') { ctx.sound.play('chip'); if (m.moved) ctx.sound.play('pop'); }
    },
  };
}
