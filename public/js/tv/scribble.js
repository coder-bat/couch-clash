// Scribble Showdown on the TV: the live drawing board, the word mask and the guess race.
import { INK, BRUSH } from '../common/meta.js';
import { THEMES } from './shell.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BW = 1120, BH = 840;

export default function scribble(ctx) {
  let el, cv, x, strokes = [], byId = new Map(), st = {}, gotShown = new Set(), feed = [], lastSub = '', lastDrawer = '', lastSec = -1;
  const lw = (w) => Math.max(2, BRUSH[w] * BW);
  function seg(s, from) {
    x.strokeStyle = INK[s.c]; x.fillStyle = INK[s.c]; x.lineWidth = lw(s.w); x.lineCap = 'round'; x.lineJoin = 'round';
    const p = s.pts;
    if (p.length === 2) { x.beginPath(); x.arc(p[0] * BW, p[1] * BH, lw(s.w) / 2, 0, 7); x.fill(); return; }
    x.beginPath();
    const i0 = Math.max(0, from - 2);
    x.moveTo(p[i0] * BW, p[i0 + 1] * BH);
    for (let i = i0 + 2; i < p.length; i += 2) x.lineTo(p[i] * BW, p[i + 1] * BH);
    x.stroke();
  }
  function redraw() { x.clearRect(0, 0, BW, BH); for (const s of strokes) seg(s, 0); }
  function over(html) { const o = el.querySelector('.over'); if (html == null) o.classList.add('hide'); else { o.innerHTML = html; o.classList.remove('hide'); } }
  function render(s) {
    const g = s.game || {}; st = g;
    const drawer = ctx.P(g.drawer);
    el.querySelector('.rnd').textContent = `ROUND ${Math.min(g.rounds, g.round + 1)} / ${g.rounds}`;
    const mk = el.querySelector('.mask');
    if (g.sub === 'draw' && g.mask) mk.innerHTML = `${esc(g.mask)}<small>${g.mask.replace(/[^_A-Z]/gi, '').length} letters</small>`;
    else if (g.sub === 'reveal') mk.innerHTML = esc((g.word || '').toUpperCase());
    else mk.innerHTML = '';
    if (g.drawer !== lastDrawer) {
      lastDrawer = g.drawer;
      el.querySelector('.who').innerHTML = drawer ? `<span class="av">${ctx.av(drawer)}</span>${esc(drawer.name)} IS DRAWING` : '';
    }
    if (g.sub !== lastSub) {
      lastSub = g.sub;
      if (g.sub === 'choose') {
        gotShown.clear(); el.querySelector('.got').innerHTML = ''; clearFeed();
        over(`<div><div class="av">${ctx.av(drawer)}</div><h2>${esc(drawer?.name)} IS UP</h2><p>Picking a secret word on their phone…</p></div>`);
        ctx.sound.play('whoosh');
      } else if (g.sub === 'draw') over(null);
      else if (g.sub === 'reveal') {
        over(`<div><p>THE WORD WAS</p><div class="word">${esc((g.word || '').toUpperCase())}</div><p>${g.guessed.length ? `${g.guessed.length} ${g.guessed.length === 1 ? 'person' : 'people'} got it` : 'Nobody got it!'}</p></div>`);
        el.querySelector('.over').style.background = 'radial-gradient(circle, rgba(20,8,50,.55), rgba(10,4,30,.8))';
      }
      if (g.sub !== 'reveal') el.querySelector('.over').style.background = '';
    }
    const got = el.querySelector('.got');
    (g.guessed || []).forEach((id) => {
      if (gotShown.has(id)) return; gotShown.add(id);
      const p = ctx.P(id); const d = document.createElement('div'); d.className = 'g';
      d.innerHTML = `<span class="av">${ctx.av(p)}</span>${esc(p?.name)}<b>✓</b>`;
      got.appendChild(d);
    });
    el.querySelector('.side h3 span').textContent = `${(g.guessed || []).length}/${Math.max(0, ctx.S.players.filter((p) => p.on).length - 1)}`;
  }
  function clearFeed() { for (const f of feed) f.el.remove(); feed = []; }
  function addFeed(id, text) {
    const p = ctx.P(id); const box = el.querySelector('.feed');
    const d = document.createElement('div'); d.className = 'q'; d.style.setProperty('--c', ctx.col(p));
    d.innerHTML = `<span class="av">${ctx.av(p)}</span>${esc(text)}`;
    d.style.transform = 'translateY(520px)'; d.style.opacity = 0;
    box.appendChild(d); feed.unshift({ el: d });
    while (feed.length > 9) feed.pop().el.remove();
    requestAnimationFrame(() => feed.forEach((f, i) => { f.el.style.transform = `translateY(${i * 62}px)`; f.el.style.opacity = Math.max(0.15, 1 - i * 0.1); }));
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(THEMES.scribble);
      el = document.createElement('div'); el.className = 'sb';
      el.innerHTML = `<div class="top"><div class="rnd"></div><div class="mask"></div><div class="tm">${ctx.ringHTML()}</div></div>
        <div class="board"><canvas width="${BW}" height="${BH}"></canvas><div class="chip who"></div><div class="over hide"></div></div>
        <div class="side panel"><h3>GOT IT <span></span></h3><div class="got"></div><div class="feed"></div></div>`;
      root.appendChild(el);
      cv = el.querySelector('canvas'); x = cv.getContext('2d');
      render(s);
    },
    update(s) { render(s); },
    frame(m) {
      if (m.k === 'pts') {
        let s = byId.get(m.id);
        if (!s) { s = { id: m.id, c: m.c, w: m.w, pts: [] }; byId.set(m.id, s); strokes.push(s); }
        const from = s.pts.length; s.pts.push(...m.pts); seg(s, from);
      } else if (m.k === 'undo') { const i = strokes.findIndex((q) => q.id === m.id); if (i >= 0) { byId.delete(m.id); strokes.splice(i, 1); redraw(); } }
      else if (m.k === 'clear') { strokes = []; byId.clear(); x.clearRect(0, 0, BW, BH); }
      else if (m.k === 'sync') { strokes = (m.strokes || []).map((q) => ({ ...q, pts: q.pts.slice() })); byId = new Map(strokes.map((q) => [q.id, q])); redraw(); }
    },
    event(m) {
      if (m.k === 'guess') { addFeed(m.id, m.text); ctx.sound.play('chat'); }
      else if (m.k === 'correct') {
        const p = ctx.P(m.id), c = ctx.col(p);
        ctx.sound.play('ding', { i: m.order });
        ctx.fx.burst(1540, 230, { n: 50, colors: [c, '#b6ff00', '#fff'], speed: 600 });
        ctx.fx.text(`${p?.name || ''} +${m.pts}`, 1500 + ((m.order || 0) % 3) * 70, 620 + ((m.order || 0) % 4) * 70, { color: '#b6ff00', size: 42 });
        if (m.order === 0) ctx.banner(`${esc(p?.name)} GOT IT!`, '#b6ff00', { size: 96, top: 470 });
      } else if (m.k === 'reveal') { ctx.sound.play(m.got ? 'cheer' : 'nope'); ctx.fx.burst(630, 580, { n: 80, colors: ['#FFE600', '#FF2E88', '#fff'], speed: 700 }); }
      else if (m.k === 'go') { ctx.sound.play('go'); ctx.banner('DRAW!', '#ffe600', { top: 440 }); }
    },
    render() {
      if (!el) return;
      const tot = st.sub === 'choose' ? 12 : st.sub === 'draw' ? 75 : 6;
      ctx.setRing(el.querySelector('.ring'), st.ends, tot);
      if (st.sub === 'draw' && st.ends) { const sec = Math.ceil((st.ends - ctx.now()) / 1000); if (sec !== lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) ctx.sound.play('tick'); } }
    },
  };
}
