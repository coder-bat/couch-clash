// Scribble Showdown on the TV: the live drawing board, the word mask and the guess race,
// shouted guesses the artist calls, and the Fake Artist finale.
import { INK, BRUSH } from '../common/meta.js';
import { COLORS } from '../common/avatars.js';
import { THEMES } from './shell.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BW = 1120, BH = 840;
const MEGA = (c = '#FFE600') => `<svg viewBox="0 0 100 80"><path d="M14 30 L44 30 L80 8 L80 72 L44 50 L14 50 Z" fill="${c}" stroke="#0b0620" stroke-width="6" stroke-linejoin="round"/><path d="M26 50 L32 72 L44 72 L40 50" fill="${c}" stroke="#0b0620" stroke-width="5" stroke-linejoin="round"/><path d="M88 26 Q96 40 88 54" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M92 14 Q106 40 92 66" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".6"/></svg>`;
const MASK = '<svg viewBox="0 0 120 70"><path d="M8 14 Q60 -4 112 14 Q114 50 86 62 Q70 66 60 52 Q50 66 34 62 Q6 50 8 14 Z" fill="#FF2E88" stroke="#0b0620" stroke-width="5" stroke-linejoin="round"/><ellipse cx="38" cy="30" rx="13" ry="9" fill="#0b0620"/><ellipse cx="82" cy="30" rx="13" ry="9" fill="#0b0620"/></svg>';
const TICK = '<svg viewBox="0 0 40 40"><path d="M8 21 L17 30 L33 10" fill="none" stroke="#0b0620" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const OPT_COLS = ['#ffe600', '#00e5ff', '#ff2e88', '#b6ff00'];
const FAKE_EVENTS = new Set(['fake', 'fturn', 'fstart', 'fskip', 'fvote', 'fvoted', 'fdrum', 'faccused', 'funmask', 'fguess', 'fpicked', 'fdone']);

export default function scribble(ctx) {
  let el, cv, x, strokes = [], byId = new Map(), fstrokes = [], fById = new Map(), st = {}, gotShown = new Set(), feed = [], lastSub = '', lastDrawer = '', lastSec = -1;
  let mode = '', fkKey = '', orderKey = '', voteKey = '', tallyKey = '';
  const lw = (w) => Math.max(2, BRUSH[w] * BW);
  const FLW = 0.016 * BW;
  const inkOf = (c) => COLORS[(c | 0) % 16];
  function seg(s, from) {
    x.strokeStyle = INK[s.c]; x.fillStyle = INK[s.c]; x.lineWidth = lw(s.w); x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowBlur = 0;
    const p = s.pts;
    if (p.length === 2) { x.beginPath(); x.arc(p[0] * BW, p[1] * BH, lw(s.w) / 2, 0, 7); x.fill(); return; }
    x.beginPath();
    const i0 = Math.max(0, from - 2);
    x.moveTo(p[i0] * BW, p[i0 + 1] * BH);
    for (let i = i0 + 2; i < p.length; i += 2) x.lineTo(p[i] * BW, p[i + 1] * BH);
    x.stroke();
  }
  // Fake Artist lines: each player's own neon on a dark board.
  function fseg(s, from) {
    const c = inkOf(s.c);
    x.strokeStyle = c; x.fillStyle = c; x.lineWidth = FLW; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = c; x.shadowBlur = 22;
    const p = s.pts;
    if (p.length === 2) { x.beginPath(); x.arc(p[0] * BW, p[1] * BH, FLW / 2, 0, 7); x.fill(); x.shadowBlur = 0; return; }
    x.beginPath();
    const i0 = Math.max(0, from - 2);
    x.moveTo(p[i0] * BW, p[i0 + 1] * BH);
    for (let i = i0 + 2; i < p.length; i += 2) x.lineTo(p[i] * BW, p[i + 1] * BH);
    x.stroke(); x.shadowBlur = 0;
  }
  function redraw() { x.clearRect(0, 0, BW, BH); if (mode === 'fake') for (const s of fstrokes) fseg(s, 0); else for (const s of strokes) seg(s, 0); }
  function over(html) { const o = el.querySelector('.over'); if (html == null) o.classList.add('hide'); else { o.innerHTML = html; o.classList.remove('hide'); } }
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    el.classList.toggle('fake', m === 'fake');
    el.querySelector('.board').classList.toggle('neon', m === 'fake');
    lastSub = ''; lastDrawer = ''; fkKey = ''; orderKey = ''; voteKey = ''; tallyKey = '';
    redraw();
  }
  function render(s) {
    const g = s.game || {}; st = g;
    setMode(g.fake ? 'fake' : 'normal');
    if (g.fake) return renderFake(g, g.fake);
    const drawer = ctx.P(g.drawer);
    el.querySelector('.rnd').textContent = `ROUND ${Math.min(g.rounds, g.round + 1)} / ${g.rounds}`;
    const mk = el.querySelector('.mask');
    if (g.sub === 'draw' && g.mask) mk.innerHTML = `${esc(g.mask)}<small>${g.mask.replace(/[^_\p{L}\p{N}]/gu, '').length} letters</small>`;
    else if (g.sub === 'reveal') mk.innerHTML = esc((g.word || '').toUpperCase());
    else mk.innerHTML = '';
    if (g.drawer !== lastDrawer) {
      lastDrawer = g.drawer;
      const who = el.querySelector('.who');
      who.innerHTML = drawer ? `<span class="av">${ctx.av(drawer)}</span>${esc(drawer.name)} IS DRAWING` : '';
      who.style.cssText = '';
      el.querySelector('.shoutcall span').innerHTML = drawer ? `<b>${esc(drawer.name)}</b> TAPS WHOEVER SAYS IT FIRST` : '';
    }
    el.querySelector('.shoutcall').classList.toggle('on', g.sub === 'draw');
    if (g.sub !== lastSub) {
      lastSub = g.sub;
      if (g.sub === 'choose') {
        gotShown.clear(); el.querySelector('.got').innerHTML = ''; clearFeed();
        const finale = g.fakeNext && g.round === g.rounds - 2 ? '<div class="teaser">LAST ROUND BEFORE THE <b>FAKE ARTIST</b> FINALE</div>' : '';
        over(`<div><div class="av">${ctx.av(drawer)}</div><h2>${esc(drawer?.name)} IS UP</h2><p>Picking a secret word on their phone…</p>${finale}</div>`);
        ctx.sound.play('whoosh');
      } else if (g.sub === 'draw') over(null);
      else if (g.sub === 'reveal') {
        over(`<div><p>THE WORD WAS</p><div class="word">${esc((g.word || '').toUpperCase())}</div>${g.house ? '<div class="htag big">A HOUSE WORD!</div>' : ''}<p>${g.guessed.length ? `${g.guessed.length} ${g.guessed.length === 1 ? 'person' : 'people'} got it` : 'Nobody got it!'}</p></div>`);
        el.querySelector('.over').style.background = 'radial-gradient(circle, rgba(20,8,50,.55), rgba(10,4,30,.8))';
      }
      if (g.sub !== 'reveal') el.querySelector('.over').style.background = '';
    }
    const got = el.querySelector('.got');
    (g.guessed || []).forEach((id) => {
      if (gotShown.has(id)) return; gotShown.add(id);
      const p = ctx.P(id); const d = document.createElement('div');
      const called = (g.called || []).includes(id);
      d.className = 'g' + (called ? ' called' : '');
      d.innerHTML = `<span class="av">${ctx.av(p)}</span>${esc(p?.name)}${called ? `<i class="cmega">${MEGA('#b6ff00')}</i>` : '<b>✓</b>'}`;
      got.appendChild(d);
    });
    el.querySelector('.side h3 span').textContent = `${(g.guessed || []).length}/${Math.max(0, ctx.S.players.filter((p) => p.on).length - 1)}`;
  }
  // ---------------------------------------------------------------- FAKE ARTIST
  // Everything here is drawn from state, so a TV that reloads mid-round lands on the same picture.
  const chipOf = (id, extra = '') => { const p = ctx.P(id); return `<div class="fchip ${extra}" style="--c:${ctx.col(p)}"><span class="av">${ctx.av(p)}</span><b>${esc(p?.name || '???')}</b></div>`; };
  function renderFake(g, f) {
    const rnd = el.querySelector('.rnd');
    if (!rnd.querySelector('.fround')) rnd.innerHTML = '<span class="fround">FINAL ROUND</span>';
    const mk = el.querySelector('.mask');
    const word = f.word ? f.word.toUpperCase() : null;
    const mkKey = (word || f.mask || '') + (word ? 1 : 0);
    if (mk.dataset.k !== mkKey) { mk.dataset.k = mkKey; mk.innerHTML = word ? `<span class="fword">${esc(word)}</span>` : `${esc(f.mask || '')}<small>${(f.mask || '').replace(/[^_]/g, '').length} letters</small>`; }
    const who = el.querySelector('.who');
    const wk = g.sub === 'strokes' && f.turnId ? f.turnId : '';
    if (who.dataset.k !== wk) {
      who.dataset.k = wk;
      const p = wk ? ctx.P(wk) : null;
      if (p) { who.innerHTML = `<span class="av">${ctx.av(p)}</span>${esc(p.name)}’S LINE`; who.style.cssText = `background:${ctx.col(p)};box-shadow:0 0 30px ${ctx.col(p)}`; }
      else { who.innerHTML = ''; who.style.cssText = 'display:none'; }
    }
    const fs = el.querySelector('.fside');
    if (g.sub === 'fakeIntro' || g.sub === 'strokes') {
      const ok = f.turns.map((id, i) => id + (f.status[i] || '') + (i === f.turn ? '*' : '')).join('|') + f.started;
      if (ok !== orderKey) {
        orderKey = ok;
        const cur = f.turnId ? ctx.P(f.turnId) : null;
        const lap = f.turn >= 0 ? Math.floor(f.turn / f.drawers.length) + 1 : 1;
        fs.innerHTML = `<div class="fturn${cur ? '' : ' idle'}${f.started ? ' live' : ''}" style="--c:${cur ? ctx.col(cur) : '#ff2e88'}">
            <div class="ftav">${cur ? ctx.av(cur) : MASK}</div>
            <div class="ftx"><small>${cur ? (f.started ? 'DRAWING NOW' : 'GET READY') : 'EVERYONE DRAWS'}</small><b>${cur ? esc(cur.name) : 'ONE LINE EACH'}</b><span>${cur ? (f.started ? 'one line · lift to finish' : 'finger down on your phone') : 'in your own colour'}</span></div>
            <div class="ftring">${ctx.ringHTML()}</div></div>
          <h3>TURN ORDER <span>${f.laps > 1 ? `LAP ${Math.min(lap, f.laps)} / ${f.laps}` : 'ONE LAP'}</span></h3>
          <div class="forder">${f.turns.map((id, i) => chipOf(id, (i === f.turn ? 'cur ' : '') + (f.status[i] === 'done' ? 'done ' : '') + (f.status[i] === 'skip' ? 'skip ' : ''))).join('')}</div>`;
      }
    } else if (g.sub === 'vote') {
      // who has voted (never who for): faces light up one by one
      const vk = 'v' + f.voters.join('|');
      if (vk !== voteKey) {
        voteKey = vk;
        fs.innerHTML = `<h3 class="vh">WHO’S THE FAKE?</h3><p class="vsub">Talk it out, then vote on your phone</p><div class="ftring big">${ctx.ringHTML()}</div>
          <div class="fvoters">${f.voters.map((id) => { const p = ctx.P(id); return `<div class="fv" data-id="${esc(id)}" style="--c:${ctx.col(p)}"><span class="av">${ctx.av(p)}</span><b>${esc(p?.name)}</b><i>${TICK}</i></div>`; }).join('')}</div><p class="vsub vcount"></p>`;
      }
      fs.querySelectorAll('.fv').forEach((d) => d.classList.toggle('in', f.voted.includes(d.dataset.id)));
      const vc = fs.querySelector('.vcount'), vt = `${f.voted.filter((id) => f.voters.includes(id)).length} of ${f.voters.length} voted`;
      if (vc.textContent !== vt) vc.textContent = vt;
    } else if (g.sub === 'fakeReveal') {
      const tk = f.stage + (f.tally ? JSON.stringify(f.tally) : '') + (f.faker || '');
      if (tk !== tallyKey) {
        tallyKey = tk;
        if (!f.tally) fs.innerHTML = `<h3 class="vh">COUNTING VOTES</h3><div class="forder counting">${f.drawers.map((id) => chipOf(id)).join('')}</div>`;
        else {
          const max = Math.max(1, ...Object.values(f.tally));
          const rows = f.drawers.slice().sort((a, b) => (f.tally[b] || 0) - (f.tally[a] || 0));
          fs.innerHTML = `<h3 class="vh">THE VOTES</h3><div class="ftally">${rows.map((id, i) => {
            const p = ctx.P(id), n = f.tally[id] || 0;
            const by = Object.keys(f.votes || {}).filter((v) => f.votes[v] === id).map((v) => `<span class="av">${ctx.av(ctx.P(v))}</span>`).join('');
            return `<div class="frow${id === f.faker ? ' isfaker' : ''}${id === f.accused ? ' acc' : ''}" style="--c:${ctx.col(p)};--w:${(n / max) * 100}%;animation-delay:${i * 0.08}s"><span class="av">${ctx.av(p)}</span><div class="fbar"><b>${esc(p?.name)}</b><i></i><div class="fby">${by}</div></div><em>${n}</em>${id === f.faker ? `<span class="fmask">${MASK}</span>` : ''}</div>`;
          }).join('')}</div>`;
        }
      }
    }
    // the board overlay
    const key = g.sub + ':' + f.stage + ':' + f.pick + ':' + (f.outcome || '');
    if (key === fkKey) return;
    fkKey = key;
    const o = el.querySelector('.over');
    o.style.background = ''; o.classList.remove('thin');
    if (g.sub === 'fakeIntro') {
      over(`<div class="fintro"><div class="fmaskbig">${MASK}</div><div class="ftitle">FAKE ARTIST</div>
        <p class="fline1">Everyone adds <b>one line</b> to the same drawing, in their own colour</p>
        <div class="fcrew">${f.drawers.map((id, i) => { const p = ctx.P(id); return `<div class="fc" style="--c:${ctx.col(p)};animation-delay:${0.4 + i * 0.08}s"><span class="av">${ctx.av(p)}</span><i></i><b>${esc(p?.name)}</b></div>`; }).join('')}</div>
        <p class="fwarn">ONE OF YOU DOESN’T KNOW THE WORD</p></div>`);
      o.style.background = 'radial-gradient(circle, rgba(60,6,40,.86), rgba(10,4,30,.95))';
    } else if (g.sub === 'strokes') over(null);
    else if (g.sub === 'vote') { over(`<div class="fvoteban"><b>WHO’S THE FAKE?</b><span>VOTE ON YOUR PHONE</span></div>`); o.classList.add('thin'); }
    else if (g.sub === 'fakeReveal') {
      const acc = f.accused ? ctx.P(f.accused) : null, fk = f.faker ? ctx.P(f.faker) : null;
      o.style.background = 'radial-gradient(circle, rgba(20,8,50,.62), rgba(10,4,30,.9))';
      if (f.stage === 'drum') {
        over(`<div class="fdrum"><p>THE ROOM ACCUSES…</p><div class="fspin">${f.drawers.map((id, i) => `<span class="av" style="--i:${i};--n:${f.drawers.length}">${ctx.av(ctx.P(id))}</span>`).join('')}</div></div>`);
      } else if (f.stage === 'accused') {
        over(f.tie ? `<div class="facc"><div class="ftie">IT’S A TIE!</div><p>A split vote catches nobody…</p></div>`
          : acc ? `<div class="facc" style="--c:${ctx.col(acc)}"><p>THE ROOM POINTS AT</p><div class="av big">${ctx.av(acc)}</div><h2>${esc(acc.name)}</h2><p>${f.tally[f.accused]} ${f.tally[f.accused] === 1 ? 'VOTE' : 'VOTES'}</p></div>`
            : `<div class="facc"><div class="ftie">NO VOTES!</div><p>Nobody pointed a finger…</p></div>`);
      } else if (f.stage === 'unmask' || f.stage === 'guess') {
        const head = f.caught ? `<div class="fverdict good">CAUGHT!</div>` : acc ? `<div class="fverdict bad">WRONG ONE!</div><p class="fsmall">${esc(acc.name)} was innocent</p>` : `<div class="fverdict bad">THEY GOT AWAY!</div>`;
        const opts = f.stage === 'guess' && f.options ? `<p class="fq">CAN THEY GUESS THE WORD?</p><div class="fopts">${f.options.map((w, i) => `<div class="fo${f.pick === i ? ' picked' : ''}" style="--c:${OPT_COLS[i]};animation-delay:${i * 0.1}s">${esc(w.toUpperCase())}</div>`).join('')}</div>` : '';
        over(`<div class="funmask${f.caught ? ' caught' : ''}" style="--c:${ctx.col(fk)}">${f.stage === 'guess' ? '' : head}<div class="fwho"><div class="av big">${ctx.av(fk)}<span class="fmaskon">${MASK}</span></div><div><p>THE FAKE ARTIST WAS</p><h2>${esc(fk?.name)}</h2></div></div>${opts}</div>`);
      } else if (f.stage === 'done') {
        const nm = esc(fk?.name);
        const line = f.outcome === 'escaped' ? `${nm} FOOLED YOU ALL <b>+300</b>` : f.outcome === 'guessed' ? `${nm} GUESSED IT ANYWAY <b>+200</b>` : `${nm} IS BUSTED! <small>DETECTIVES +100 · ARTISTS +40</small>`;
        const right = (f.word || '').toUpperCase();
        const opts = f.options ? `<div class="fopts small">${f.options.map((w, i) => `<div class="fo${f.pick === i ? ' picked' : ''}${w.toUpperCase() === right ? ' right' : ' wrong'}" style="--c:${OPT_COLS[i]}">${esc(w.toUpperCase())}</div>`).join('')}</div>` : '';
        over(`<div class="fend ${esc(f.outcome)}"><p>THE WORD WAS</p><div class="word">${esc(right)}</div>${f.house ? '<div class="htag big">A HOUSE WORD!</div>' : ''}${opts}<div class="fout">${line}</div></div>`);
      }
    }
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
  function fakeEvent(m) {
    const f = st.fake || {}, S = ctx.sound;
    if (m.k === 'fake') { S.play('boom'); setTimeout(() => S.play('stamp'), 350); ctx.fx.shake?.(16, 0.5); ctx.fx.burst(630, 520, { n: 120, colors: ['#FF2E88', '#FFE600', '#fff', '#A259FF'], speed: 900 }); }
    else if (m.k === 'fturn') { S.play('whoosh'); ctx.fx.ring(1440, 290, ctx.col(ctx.P(m.id)), 260, 0.6, 12); }
    else if (m.k === 'fstart') S.play('go');
    else if (m.k === 'fskip') { S.play('nope'); ctx.fx.text(`${ctx.P(m.id)?.name || ''} TOO SLOW!`, 630, 520, { color: '#ff4d4d', size: 64 }); }
    else if (m.k === 'fvote') { S.play('stamp'); ctx.banner('VOTE!', '#ff2e88', { top: 440, size: 150 }); }
    else if (m.k === 'fvoted') S.play('pop', { pitch: (f.voted || []).length % 8 });
    else if (m.k === 'fdrum') S.play('drumroll');
    else if (m.k === 'faccused') { S.play('stamp'); if (m.id) { ctx.fx.burst(630, 520, { n: 60, colors: [ctx.col(ctx.P(m.id)), '#fff'], speed: 700 }); S.play('crowd'); } else S.play('nope'); }
    else if (m.k === 'funmask') {
      if (m.caught) { S.play('cheer'); ctx.fx.confetti(140); ctx.fx.shake?.(10, 0.3); }
      else { S.play('boom'); ctx.fx.shake?.(18, 0.5); ctx.fx.burst(630, 520, { n: 80, colors: ['#FF2E88', '#A259FF', '#fff'], speed: 800 }); }
    } else if (m.k === 'fguess') S.play('heart');
    else if (m.k === 'fpicked') { if (m.right) { S.play('fanfare'); ctx.fx.burst(630, 640, { n: 90, colors: ['#ffe600', '#fff'], speed: 800 }); } else S.play('buzz'); }
    else if (m.k === 'fdone') { S.play(m.outcome === 'busted' ? 'win' : 'fanfare'); ctx.fx.cannon(80, 1080, -Math.PI / 3); ctx.fx.cannon(1840, 1080, -Math.PI * 2 / 3); }
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(THEMES.scribble);
      el = document.createElement('div'); el.className = 'sb';
      el.innerHTML = `<div class="top"><div class="rnd"></div><div class="mask"></div><div class="tm">${ctx.ringHTML()}</div></div>
        <div class="board"><canvas width="${BW}" height="${BH}"></canvas><div class="chip who"></div><div class="over hide"></div></div>
        <div class="side panel"><div class="nside"><h3>GOT IT <span></span></h3><div class="shoutcall"><i>${MEGA()}</i><div><b>SHOUT YOUR GUESSES!</b><span></span></div></div><div class="got"></div><div class="feed"></div></div><div class="fside"></div></div>`;
      root.appendChild(el);
      cv = el.querySelector('canvas'); x = cv.getContext('2d');
      render(s);
      ctx.send?.({ t: 'resync' }); // a fresh TV missed the drawing so far: ask for it again
    },
    update(s) { render(s); },
    frame(m) {
      if (m.k === 'pts') {
        let s = byId.get(m.id);
        if (!s) { s = { id: m.id, c: m.c, w: m.w, pts: [] }; byId.set(m.id, s); strokes.push(s); }
        const from = s.pts.length; s.pts.push(...m.pts); if (mode !== 'fake') seg(s, from);
      } else if (m.k === 'undo') { const i = strokes.findIndex((q) => q.id === m.id); if (i >= 0) { byId.delete(m.id); strokes.splice(i, 1); redraw(); } }
      else if (m.k === 'clear') { strokes = []; byId.clear(); fstrokes = []; fById.clear(); x.clearRect(0, 0, BW, BH); }
      else if (m.k === 'sync') { strokes = (m.strokes || []).map((q) => ({ ...q, pts: q.pts.slice() })); byId = new Map(strokes.map((q) => [q.id, q])); redraw(); }
      else if (m.k === 'fpts') {
        let s = fById.get(m.id);
        if (!s) { s = { id: m.id, c: m.c, pts: [] }; fById.set(m.id, s); fstrokes.push(s); }
        const from = s.pts.length; s.pts.push(...m.pts); if (mode === 'fake') fseg(s, from);
      } else if (m.k === 'fsync') { fstrokes = (m.strokes || []).map((q) => ({ ...q, pts: q.pts.slice() })); fById = new Map(fstrokes.map((q) => [q.id, q])); redraw(); }
    },
    event(m) {
      if (FAKE_EVENTS.has(m.k)) return fakeEvent(m);
      if (m.k === 'guess') { addFeed(m.id, m.text); ctx.sound.play('chat'); }
      else if (m.k === 'correct') {
        const p = ctx.P(m.id), c = ctx.col(p);
        ctx.sound.play('ding', { i: m.order });
        ctx.fx.burst(1540, 230, { n: 50, colors: [c, '#b6ff00', '#fff'], speed: 600 });
        ctx.fx.text(`${p?.name || ''} +${m.pts}`, 1500 + ((m.order || 0) % 3) * 70, 620 + ((m.order || 0) % 4) * 70, { color: '#b6ff00', size: 42 });
        if (m.by) {
          // Shouted out loud and the artist heard it: make a noise about it.
          const d = ctx.P(m.by);
          ctx.sound.play('stamp'); setTimeout(() => ctx.sound.play('crowd'), 150);
          for (let i = 0; i < 3; i++) setTimeout(() => ctx.fx.ring(630, 580, i % 2 ? c : '#ffe600', 520, 0.7, 16), i * 140);
          const b = ctx.banner(`<span class="callmega">${MEGA()}</span>${esc(d?.name)} CALLED IT<small>FOR ${esc(p?.name)}!</small>`, '#ffe600', { size: m.order === 0 ? 92 : 74, top: 440 });
          b.classList.add('called');
        } else if (m.order === 0) ctx.banner(`${esc(p?.name)} GOT IT!`, '#b6ff00', { size: 96, top: 470 });
      } else if (m.k === 'reveal') {
        ctx.sound.play(m.got ? 'cheer' : 'nope'); ctx.fx.burst(630, 580, { n: 80, colors: ['#FFE600', '#FF2E88', '#fff'], speed: 700 });
        if (m.house) setTimeout(() => { ctx.sound.play('stamp'); ctx.fx.burst(630, 660, { n: 40, colors: ['#ffe600', '#fff'], speed: 500 }); }, 600);
      } else if (m.k === 'go') { ctx.sound.play('go'); ctx.banner('DRAW!', '#ffe600', { top: 440 }); }
    },
    render() {
      if (!el) return;
      const sub = st.sub, f = st.fake;
      const guessing = sub === 'fakeReveal' && f && f.stage === 'guess';
      const tot = sub === 'choose' ? (st.dur || 12) : sub === 'draw' ? (st.dur || 75) : sub === 'fakeIntro' ? 10 : sub === 'strokes' ? 8 : sub === 'vote' ? 20 : guessing ? 12 : 6;
      const ends = sub === 'fakeReveal' && !guessing ? 0 : st.ends;
      el.querySelectorAll('.ring').forEach((r) => ctx.setRing(r, ends, tot));
      if (!ends) return;
      const sec = Math.ceil((ends - ctx.now()) / 1000);
      if (sec === lastSec) return;
      lastSec = sec;
      if (sec <= 0) return;
      if (sub === 'vote') { ctx.sound.play(sec <= 5 ? 'heart' : 'tick'); el.querySelector('.fvoters')?.animate([{ transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 220 }); }
      else if ((sub === 'draw' || guessing) && sec <= 5) ctx.sound.play('tick');
      else if (sub === 'strokes' && sec <= 3) ctx.sound.play('tick');
    },
  };
}
