// The highlight reel: a sixty-second sports-show recap between the last scoreboard and the final podium.
// The server plans it (segments with start offsets) and the TV plays it off the shared clock, so a TV
// that reloads mid-reel picks up where the room is. Segments: intro, moment cards, Scribble drawings
// redrawn stroke by stroke, the awards (trophy drop, then the winner), and an outro into the podium.
import { GAMES } from '../common/meta.js';
import { INK, BRUSH } from '../common/meta.js';
import { COLORS } from '../common/avatars.js';
import { trophySVG, AWARD_COL, REEL_SVG } from '../common/awards.js';

const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const THEME = { top: '#08021c', mid: '#30104f', hor: '#ffd400', grid: '#ff2e88', sun: ['#fff6a8', '#ff2e88'], mtn: '#160733' };
// How each kind of moment is dressed: colour and a fallback title.
const KIND = {
  comeback: ['#00E5FF', 'COMEBACK!'], photo: ['#FFE600', 'PHOTO FINISH!'], close: ['#FF8A00', 'CLOSE CALL!'], speed: ['#00E5FF', 'SPEED DEMON!'],
  revenge: ['#FF2E88', 'REVENGE!'], chain: ['#FF4D4D', 'BOMB CHAIN'], snipKill: ['#FF66F5', 'SNIPPED!'], moleFree: ['#B6FF00', 'THE MOLE GOT AWAY'],
  moleCaught: ['#FF8A00', 'MOLE CAUGHT'], fakeFree: ['#FF2E88', 'THE FAKE GOT AWAY'], fakeGuess: ['#FFE600', 'CAUGHT, BUT…'], fakeBust: ['#00FFA3', 'FAKE ARTIST BUSTED'],
  verdict: ['#FFB000', 'THE COURT RULES'], bounty: ['#FFD400', 'CROWN HEIST'], judgeNo: ['#A259FF', 'OVERRULED!'], win: ['#B6FF00', 'GAME WINNER'],
  qdFast: ['#FFE600', 'LIGHTNING HANDS'], qdWhisker: ['#FFB000', 'BY A WHISKER!'], qdMisfire: ['#FF4D4D', 'MISFIRE!'], qdUpset: ['#FF2E88', 'THE KING IS DEAD'], qdLegend: ['#FFB000', 'RODE OFF INTO THE SUNSET'],
  fzBusted: ['#7FF3FF', 'SNITCHED!'], fzSolid: ['#FF66F5', 'STATUES OF STEEL'], fzLast: ['#FFE600', 'BEST STATUE'],
  hsBull: ['#FF5FA8', 'DEAD ON!'], hsMystery: ['#A259FF', 'TOTAL MYSTERY'], hsKnown: ['#FFB000', 'OPEN BOOK'],
};
const BW = 880, BH = 660; // drawing board, 4:3 like the phone pad

export default function reel(ctx) {
  let el, stage, bar, segKey = '', seg = null, segEl = null, t0 = 0, cv = null, cx = null, drawn = 0, drawDone = false, typed = -1, revealed = false, rays = null, lastStart = 0;
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearT = () => { while (timers.length) clearTimeout(timers.pop()); };
  const P = (f) => f || {};
  const col = (f) => COLORS[(P(f).color | 0) % 16];
  const av = (f, size) => (f ? `<span class="av" style="width:${size}px;height:${size}px">${ctx.av(f)}</span>` : '');
  const elapsed = (s) => ctx.now() - (s.data.start || 0);

  function progress(s) {
    const segs = s.data.segs || [];
    bar.innerHTML = segs.map((g) => `<i class="pk-${g.k}" style="flex:${g.d}"><b></b></i>`).join('');
  }
  function current(s) {
    const e = elapsed(s), segs = s.data.segs || [];
    let i = segs.length - 1;
    while (i > 0 && segs[i].at > e) i--;
    return { i, g: segs[i], e: e - (segs[i] ? segs[i].at : 0) };
  }
  // ---------------------------------------------------------------- segments
  function build(g, i, s, late) {
    clearT(); cv = null; cx = null; drawn = 0; drawDone = false; typed = -1; revealed = false; rays = null;
    if (segEl) { const old = segEl; old.classList.add('out'); setTimeout(() => old.remove(), 450); }
    segEl = null;
    if (!g) return;
    const quick = late > 900; // joined mid-segment: skip the entrance
    const fn = { intro, moment, draw, awards, award, outro }[g.k];
    if (!fn) return;
    segEl = fn(g, s, quick);
    if (quick) segEl.classList.add('quick');
    stage.appendChild(segEl);
    bar.querySelectorAll('i').forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.toggle('on', k === i); if (k !== i) b.firstChild.style.width = ''; });
  }
  function intro(g, s) {
    const n = s.data.night || 1;
    const el2 = h(`<div class="rseg rintro"><div class="rspin">${REEL_SVG}</div><div class="rtitle"><span>THE NIGHT IN</span><b>60 SECONDS</b></div>
      <div class="rsub">NIGHT ${n} · ${g.n} HIGHLIGHT${g.n === 1 ? '' : 'S'}${g.a ? ` · ${g.a} AWARD${g.a === 1 ? '' : 'S'}` : ''}</div></div>`);
    ctx.sound.play('logo'); later(() => { ctx.sound.play('stamp'); ctx.fx.shake(14, 0.35); ctx.fx.burst(960, 470, { n: 90, colors: ['#FFE600', '#FF2E88', '#00E5FF', '#fff'], speed: 900, shape: 'spark' }); }, 520);
    later(() => ctx.sound.play('drumroll'), 1400);
    return el2;
  }
  function moment(g, s, quick) {
    const m = g.m, [c0, t0] = KIND[m.kind] || ['#FFE600', 'HIGHLIGHT'], c = m.c || c0, gm = GAMES[m.game];
    const faces = m.faces || [], n = faces.length;
    const size = n <= 1 ? 300 : n === 2 ? 250 : n <= 4 ? 190 : 140;
    const el2 = h(`<div class="rseg rmoment" style="--k:${c};--g1:${gm ? gm.c1 : c};--g2:${gm ? gm.c2 : '#fff'}"><div class="rays"></div>
      <div class="mcard"><div class="mtop"><span class="gchip">${esc(gm ? gm.name : 'COUCH CLASH')}</span><span class="replay"><i></i>INSTANT REPLAY</span></div>
        <div class="mtitle" style="font-size:${Math.min(104, Math.floor(1260 / (Math.max(1, [...(m.title || t0)].length) * 0.84)))}px">${esc(m.title || t0)}</div>
        <div class="mfaces">${faces.map((f, k) => `<div class="mf" style="--c:${col(f)};--d:${0.35 + k * 0.11}s">${av(f, size)}<b>${esc(P(f).name)}</b></div>`).join('')}</div>
        <div class="mline">${esc(m.line)}</div></div></div>`);
    ctx.sound.play('whoosh');
    if (!quick) later(() => { ctx.sound.play('stamp'); ctx.fx.shake(10, 0.25); ctx.fx.burst(960, 300, { n: 60, colors: [c, '#fff', '#FFE600'], speed: 800, shape: 'spark' }); }, 330);
    later(() => { ctx.sound.play(m.w >= 7 ? 'cheer' : 'crowd'); for (let k = 0; k < Math.min(n, 4); k++) ctx.fx.ring(960 + (k - (Math.min(n, 4) - 1) / 2) * (size + 40), 560, col(faces[k]), 220, 0.5, 10); }, 650);
    return el2;
  }
  function draw(g, s) {
    const d = g.draw, by = d.by || {};
    const fake = d.fake;
    const title = fake ? 'THE FAKE ARTIST’S MASTERPIECE' : 'MASTERPIECE';
    const sub = fake ? (d.outcome === 'escaped' ? 'drawn by the room, faked by one' : d.outcome === 'guessed' ? 'busted, then they guessed it' : 'and the room caught the faker') : `${d.got} got it`;
    const el2 = h(`<div class="rseg rdraw${fake ? ' fake' : ''}"><div class="frame"><canvas width="${BW}" height="${BH}"></canvas><div class="tape t1"></div><div class="tape t2"></div></div>
      <div class="dinfo"><div class="dlabel">${title}</div><div class="dby" style="--c:${col(by)}">${av(by, 170)}<div><small>${fake ? 'THE FAKER' : 'BY'}</small><b>${esc(by.name)}</b></div></div>
      <div class="dword"><small>THE WORD WAS</small><b>“${esc(String(d.word || '').toUpperCase())}”</b><span>${esc(sub)}</span></div></div></div>`);
    cv = el2.querySelector('canvas'); cx = cv.getContext('2d');
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    if (!fake) { cx.fillStyle = '#fbf7ea'; cx.fillRect(0, 0, BW, BH); }
    ctx.sound.play('whoosh'); later(() => ctx.sound.play('chat'), 300);
    return el2;
  }
  // Redraw the strokes in order, a little more each frame, over the first ~4.2 seconds.
  function paint(d, frac) {
    const strokes = d.s || [];
    let total = 0; for (const st of strokes) total += st[2].length / 2;
    const want = Math.floor(total * Math.min(1, frac));
    let k = 0;
    for (const [c, w, p] of strokes) {
      const n = p.length / 2;
      if (k + n <= drawn) { k += n; continue; }
      const from = Math.max(0, drawn - k), to = Math.min(n, want - k);
      if (to <= from) break;
      const ink = d.fake ? COLORS[(c | 0) % 16] : INK[(c | 0) % INK.length];
      const lw = d.fake ? 0.016 * BW : Math.max(2.5, (BRUSH[w] || BRUSH[1]) * BW);
      cx.strokeStyle = ink; cx.fillStyle = ink; cx.lineWidth = lw; cx.shadowColor = ink; cx.shadowBlur = d.fake ? 20 : 0;
      if (n === 1) { cx.beginPath(); cx.arc(p[0] / 1000 * BW, p[1] / 1000 * BH, lw / 2, 0, 7); cx.fill(); }
      else {
        cx.beginPath();
        const i0 = Math.max(0, from - 1);
        cx.moveTo(p[i0 * 2] / 1000 * BW, p[i0 * 2 + 1] / 1000 * BH);
        for (let i = i0 + 1; i < to; i++) cx.lineTo(p[i * 2] / 1000 * BW, p[i * 2 + 1] / 1000 * BH);
        cx.stroke();
      }
      k += n;
      if (k > want) break;
    }
    cx.shadowBlur = 0;
    drawn = Math.max(drawn, want);
    if (frac >= 1 && !drawDone) {
      drawDone = true;
      segEl?.classList.add('revealed');
      ctx.sound.play('stamp'); ctx.sound.play('ding');
      ctx.fx.burst(1460, 640, { n: 50, colors: ['#FFE600', '#FF2E88', '#fff'], speed: 700 });
    }
  }
  function awards(g) {
    const el2 = h(`<div class="rseg rawards"><div class="spots"><i></i><i></i></div><div class="atitle"><small>AND NOW</small><b>THE AWARDS</b></div><div class="acount">${g.n} TROPHIES TONIGHT</div></div>`);
    ctx.sound.play('drumroll'); later(() => { ctx.sound.play('stamp'); ctx.fx.shake(12, 0.3); }, 450);
    return el2;
  }
  function award(g, s, quick) {
    const a = g.a, f = a.face || {}, c = AWARD_COL[a.key] || '#FFE600';
    const el2 = h(`<div class="rseg raward" style="--k:${c};--c:${col(f)}"><div class="arays"></div>
      <div class="trophy">${trophySVG(a.key)}</div>
      <div class="aside"><div class="ano">AWARD ${g.i + 1} OF ${g.of}</div><div class="aname"></div>
        <div class="awin">${av(f, 230)}<div><b>${esc(f.name)}</b><span>${esc(a.line)}</span></div></div></div></div>`);
    typed = quick ? a.name.length : 0;
    el2.querySelector('.aname').textContent = quick ? a.name : '';
    ctx.sound.play('whoosh');
    if (!quick) later(() => { ctx.sound.play('stamp'); ctx.fx.shake(16, 0.3); ctx.fx.burst(560, 760, { n: 50, colors: ['#FFE600', '#fff', c], speed: 600, shape: 'spark' }); }, 520);
    return el2;
  }
  function revealWinner(g) {
    if (revealed || !segEl) return; revealed = true;
    segEl.classList.add('won');
    const c = col(g.a.face);
    ctx.sound.play('fanfare'); later(() => ctx.sound.play('cheer'), 120);
    ctx.fx.cannon(80, 1080, -Math.PI / 3); ctx.fx.cannon(1840, 1080, -Math.PI * 2 / 3);
    ctx.fx.burst(1240, 560, { n: 80, colors: [c, '#fff', '#FFE600'], speed: 900 });
    ctx.fx.ring(1240, 560, c, 360, 0.6, 16);
  }
  function outro() {
    const el2 = h(`<div class="rseg routro"><small>AND THE CHAMPION OF THE COUCH IS…</small><div class="dots"><i></i><i></i><i></i></div></div>`);
    ctx.sound.play('drumroll'); later(() => ctx.sound.play('drumroll'), 900);
    return el2;
  }
  // ---------------------------------------------------------------- scene
  function tick(s, force) {
    if (!el || !s || s.phase !== 'reel') return;
    if (s.data.start !== lastStart) { lastStart = s.data.start; force = true; }
    const { i, g, e } = current(s);
    const key = i + ':' + (g ? g.k : '');
    if (key !== segKey || force) { segKey = key; seg = g; t0 = performance.now() - Math.max(0, e); build(g, i, s, e); }
    const b = bar.querySelector('i.on b'); if (b && g) b.style.width = Math.min(100, (e / g.d) * 100) + '%';
    if (!seg || !segEl) return;
    if (seg.k === 'draw' && cx) paint(seg.draw, Math.max(0, (e - 500) / 4200));
    if (seg.k === 'award') {
      const name = seg.a.name, want = Math.min(name.length, Math.max(0, Math.floor((e - 650) / 38)));
      if (want !== typed) { typed = want; segEl.querySelector('.aname').textContent = name.slice(0, want); if (want > 0 && want < name.length && want % 2) ctx.sound.play('tap'); }
      if (e > 1300) revealWinner(seg);
    }
  }
  return {
    enter(root, s) {
      ctx.bg.setTheme(THEME); ctx.bg.speed = 1.6;
      el = h(`<div class="reel"><div class="film top"></div><div class="film bot"></div>
        <div class="bug"><i></i>HIGHLIGHTS<small>COUCH CLASH SPORTS</small></div><div class="nightbug">NIGHT ${s.data.night || 1}</div>
        <div class="rstage"></div><div class="rbar"></div><div class="rhint">${(s.players.find((p) => p.host && p.on) ? esc(s.players.find((p) => p.host && p.on).name) + ' can skip ahead' : 'Space to skip ahead')}</div></div>`);
      stage = el.querySelector('.rstage'); bar = el.querySelector('.rbar');
      root.appendChild(el);
      progress(s); lastStart = s.data.start; segKey = '';
      tick(s, true);
    },
    update(s) { tick(s); },
    event(m) { if (m.k === 'reelSkip') { ctx.sound.play('whoosh'); segKey = ''; } },
    render() { tick(ctx.S); },
    exit() { clearT(); el = null; segEl = null; ctx.bg.speed = 1; },
  };
}
