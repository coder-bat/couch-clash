'use strict';
// QUICK DRAW: two critters, one sunset, one word. King of the hill: the winner stays on, the next
// challenger steps up, and everyone else bets chips on the duel (lib/bets.js) and heckles.
//
// The phone is a holster: thumb down on the pad = holstered. When the TV says DRAW, lift and slam
// the pad again. Lifting before DRAW is a flinch, and a flinch is a misfire: you lose the duel.
// The phone never shows when DRAW is coming. The TV does the fake-outs.
const { BaseGame, shuffle, rand, pick } = require('./base');

const BET_SECS = 5; // the walk-in doubles as the betting window
const WALK_SECS = 3; // walk-in when nobody is free to bet
const HOLSTER_SECS = 3.5; // extra wait for a duelist who hasn't holstered yet
const DRAW_WINDOW = 2.5; // after DRAW: draw within this or it's a no-show
const SHOT_SECS = 1.6; // the bang, the fall, the loser's time trickles in
const REPLAY_SECS = 4.2; // slow-mo replay with the reaction times and the bet payout
const COLD_MS = 150; // not holstered when DRAW hit: your draw is this much slower
const WIN_PTS = 80, STREAK_PTS = 20, WIN_CAP = 140; // a win, more for every win in a row as king
const RIDE_OFF = 4, LEGEND = 100; // win this many in a row and you ride off into the sunset: bonus, hill opens up
const MISFIRE_WIN = 0.6; // winning because the other one flinched is worth a bit less
const WALKOVER_PTS = 60;
const FASTEST = 100; // fastest draw of the game
const SHERIFF = 100; // whoever holds the hill at the end
const FAKES = ['DRAAAG…', 'DRAWER', 'DRAMA', 'DRAPES', 'DRAGON', 'DRIZZLE', 'DROOL', 'DRUMS', 'DR… DR…', 'BRAW', 'DRAWL', 'DRAFT', 'WARD', 'D-R-A…', 'DRAMATIC PAUSE', 'DRY'];

class QuickDraw extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    this.queue = shuffle(this.roster);
    this.king = null; this.streak = 0;
    this.n = 0;
    this.target = Math.max(11, Math.min(15, this.roster.length - 1));
    this.stats = {};
    for (const id of this.roster) this.stats[id] = { w: 0, l: 0, mis: 0, best: null, duels: 0, streak: 0, legend: 0 };
    this.rideOff = false;
    this.best = null; // { id, ms }
    this.duel = null;
    this.lastWords = [];
    this.nextDuel();
  }
  on(id) { return !!this.player(id)?.connected; }
  // Next connected player in line (skips anyone who has left, keeping their place for later).
  takeNext(not) {
    for (let i = 0; i < this.queue.length; i++) {
      const id = this.queue[i];
      if (id !== not && this.on(id)) { this.queue.splice(i, 1); return id; }
    }
    return null;
  }
  nextDuel() {
    if (this.over) return;
    if (this.n >= this.target) return this.end();
    if (this.rideOff) { this.rideOff = false; if (this.king) this.queue.push(this.king); this.king = null; this.streak = 0; }
    let a = this.king && this.on(this.king) ? this.king : null;
    if (!a && this.king) { this.queue.push(this.king); this.king = null; this.streak = 0; }
    if (!a) a = this.takeNext();
    const b = a ? this.takeNext(a) : null;
    if (!a || !b) { if (a && a !== this.king) this.queue.unshift(a); return this.end(); }
    this.n++;
    const mk = () => ({ hol: false, lifted: false, drew: null, at: 0, mis: false, cold: false, late: false });
    this.duel = { n: this.n, a, b, final: this.n === this.target, d: { [a]: mk(), [b]: mk() }, fakes: [], fk: 0, drawAt: 0, result: null, seq: 0 };
    this.stats[a].duels++; this.stats[b].duels++;
    const bettors = this.room.roster().filter((p) => p.id !== a && p.id !== b);
    const face = (id) => ({ id, label: this.name(id), color: colorOf(this.player(id)), players: [id] });
    if (bettors.length) this.openBets({ options: [face(a), face(b)], secs: BET_SECS, sub: 'duel' + this.n });
    this.setSub('bets', bettors.length ? BET_SECS : WALK_SECS);
    this.tv({ t: 'ev', k: 'qd', e: 'duel', a, b, n: this.n, final: this.duel.final, king: this.king });
    this.cueAll([a, b], 'soon');
    const up = this.upNext();
    if (up) this.cue(up, 'soon');
  }
  upNext() { return this.queue.find((id) => this.on(id) && (!this.duel || (id !== this.duel.a && id !== this.duel.b))) || null; }
  other(id) { const d = this.duel; return id === d.a ? d.b : d.a; }
  startStandoff() {
    const d = this.duel, now = Date.now();
    const dur = rand(2.2, 6.2);
    d.drawAt = now + dur * 1000;
    // Fake-outs: a couple of near-miss words, a tumbleweed or a crow, never in the last 0.7s.
    const n = Math.random() < 0.15 ? 0 : Math.random() < 0.55 ? 1 : Math.random() < 0.75 ? 2 : 3;
    const times = [];
    for (let i = 0; i < 12 && times.length < n; i++) {
      const t = rand(0.8, dur - 0.7);
      if (t > 0.8 && times.every((x) => Math.abs(x - t) > 0.85)) times.push(t);
    }
    times.sort((x, y) => x - y);
    d.fakes = times.map((t) => {
      const r = Math.random();
      if (r < 0.16) return { at: now + t * 1000, kind: 'weed', w: '' };
      if (r < 0.26) return { at: now + t * 1000, kind: 'crow', w: 'CAW!' };
      let w = pick(FAKES); for (let j = 0; j < 4 && this.lastWords.includes(w); j++) w = pick(FAKES);
      this.lastWords = [w, ...this.lastWords].slice(0, 5);
      return { at: now + t * 1000, kind: 'word', w };
    });
    this.setSub('standoff', 0);
    this.tv({ t: 'ev', k: 'qd', e: 'standoff' });
  }
  tick() {
    const d = this.duel; if (!d || this.over) return;
    const now = Date.now();
    // A duelist who has left: a walkover before the shot, nothing to do after.
    if (['bets', 'holster', 'standoff', 'draw'].includes(this.sub)) {
      const gone = [d.a, d.b].filter((id) => !this.on(id));
      if (gone.length === 2) return this.resolve({ how: 'void' });
      if (gone.length === 1) return this.resolve({ how: 'walkover', win: this.other(gone[0]), lose: gone[0] });
    }
    if (this.sub === 'bets') {
      if (now >= this.subEnds) { if (d.d[d.a].hol && d.d[d.b].hol) this.startStandoff(); else { this.setSub('holster', HOLSTER_SECS); this.tv({ t: 'ev', k: 'qd', e: 'holster' }); } }
    } else if (this.sub === 'holster') {
      if ((d.d[d.a].hol && d.d[d.b].hol) || now >= this.subEnds) this.startStandoff();
    } else if (this.sub === 'standoff') {
      while (d.fk < d.fakes.length && now >= d.fakes[d.fk].at) {
        const f = d.fakes[d.fk++];
        this.tv({ t: 'ev', k: 'qd', e: 'fake', w: f.w, kind: f.kind, i: d.fk });
        this.room.dirty = true;
      }
      if (now >= d.drawAt) {
        for (const id of [d.a, d.b]) d.d[id].cold = !d.d[id].hol;
        d.drawAt = now; // measured from the moment the server says it
        this.setSub('draw', DRAW_WINDOW);
        this.tv({ t: 'ev', k: 'qd', e: 'draw' });
      }
    } else if (this.sub === 'draw') {
      const drawn = [d.a, d.b].filter((id) => d.d[id].drew != null);
      if (drawn.length) {
        const first = drawn.sort((x, y) => d.d[x].drew - d.d[y].drew || d.d[x].at - d.d[y].at)[0];
        // decide once real time has passed the best adjusted time (a cold draw can still be beaten)
        if (drawn.length === 2 || now - d.drawAt >= d.d[first].drew) return this.resolve({ how: 'draw', win: first, lose: this.other(first) });
      }
      if (now >= this.subEnds) return this.resolve({ how: 'tie' });
    } else if (this.sub === 'shot') {
      if (now >= this.subEnds) {
        this.setSub('replay', REPLAY_SECS);
        // payout lands on the TV during the slow-mo replay
        const r = d.result;
        if (this.bets && this.bets.win && this.bets.win.sub === 'duel' + d.n) this.settleBets(r.win && ['draw', 'misfire'].includes(r.how) ? r.win : null);
      }
    } else if (this.sub === 'replay') {
      if (now >= this.subEnds) this.nextDuel();
    }
  }
  input(p, m) {
    const d = this.duel; if (!d || this.over) return;
    if (p.id !== d.a && p.id !== d.b) return;
    const k = m.k, me = d.d[p.id], now = Date.now();
    if (k !== 'down' && k !== 'up' && k !== 'raise') return;
    const sub = this.sub;
    if (k === 'down' || k === 'raise') {
      if (['bets', 'holster', 'standoff'].includes(sub)) {
        if (k === 'down' && !me.hol && !me.mis) { me.hol = true; this.tv({ t: 'ev', k: 'qd', e: 'hol', id: p.id, on: 1 }); this.room.dirty = true; }
        return;
      }
      if (sub === 'draw' || sub === 'shot') {
        if (me.drew != null || me.hol) return; // still holding the holster: lift first
        if (sub === 'shot' && (!d.result || d.result.how !== 'draw')) return;
        me.drew = Math.max(1, Math.min(9999, now - d.drawAt + (me.cold ? COLD_MS : 0)));
        me.at = ++d.seq;
        if (sub === 'shot') { me.late = true; this.tv({ t: 'ev', k: 'qd', e: 'late', id: p.id, ms: me.drew }); this.room.dirty = true; }
        this.track(p.id, me.drew);
      }
      return;
    }
    // k === 'up'
    const cancel = !!m.c;
    if (sub === 'bets' || sub === 'holster') { if (me.hol) { me.hol = false; this.tv({ t: 'ev', k: 'qd', e: 'hol', id: p.id, on: 0 }); this.room.dirty = true; } return; }
    if (sub === 'standoff') {
      if (!me.hol) return;
      if (cancel) { me.hol = false; this.tv({ t: 'ev', k: 'qd', e: 'hol', id: p.id, on: 0 }); this.room.dirty = true; return; } // the phone took the touch away (a call, a swipe): not a flinch
      me.mis = true;
      return this.resolve({ how: 'misfire', win: this.other(p.id), lose: p.id });
    }
    if (sub === 'draw' || sub === 'shot') { me.hol = false; me.lifted = true; }
  }
  track(id, ms) {
    const s = this.stats[id]; if (!s) return;
    if (s.best == null || ms < s.best) s.best = ms;
    if (!this.best || ms < this.best.ms) this.best = { id, ms };
  }
  resolve(r) {
    const d = this.duel; if (!d || d.result) return;
    const ms = { [d.a]: d.d[d.a].drew, [d.b]: d.d[d.b].drew };
    let pts = 0;
    if (r.how === 'draw' || r.how === 'misfire' || r.how === 'walkover') {
      if (r.win === this.king) this.streak++; else { this.king = r.win; this.streak = 1; }
      const base = Math.min(WIN_CAP, WIN_PTS + STREAK_PTS * (this.streak - 1));
      pts = r.how === 'walkover' ? WALKOVER_PTS : r.how === 'misfire' ? Math.round((base * MISFIRE_WIN) / 10) * 10 : base;
      if (d.final) pts *= 2;
      this.add(r.win, pts);
      const sw = this.stats[r.win]; sw.w++; sw.streak = Math.max(sw.streak, this.streak);
      this.stats[r.lose].l++;
      if (r.how === 'misfire') this.stats[r.lose].mis++;
      this.queue.push(r.lose);
      this.cue(r.win, 'good'); this.cue(r.lose, 'bad');
      // a legend leaves on a high: the hill opens up and they go to the back of the line
      if (this.streak >= RIDE_OFF && !d.final) { this.rideOff = true; sw.legend++; this.add(r.win, LEGEND); }
    } else {
      // tie (nobody drew) or void: the king keeps the hill; challengers go to the back of the line
      for (const id of [d.a, d.b]) if (id !== this.king) this.queue.push(id);
      if (r.how === 'tie') this.cueAll([d.a, d.b], 'bad');
    }
    d.result = { ...r, ms, pts, streak: this.streak, king: this.king, rideOff: this.rideOff ? LEGEND : 0, cold: { [d.a]: d.d[d.a].cold, [d.b]: d.d[d.b].cold } };
    this.setSub('shot', r.how === 'void' ? 0.5 : SHOT_SECS);
    this.tv({ t: 'ev', k: 'qd', e: 'shot', ...d.result });
    for (const id of [d.a, d.b]) this.phone(id, { t: 'ev', k: 'qdres', won: r.win === id, how: r.how, ms: ms[id], opp: ms[this.other(id)], pts: r.win === id ? pts : 0 });
  }
  end() {
    if (this.over) return;
    if (this.duel && !this.duel.result && this.bets) this.bets.void();
    const fast = this.best && this.best.ms < 2000 ? this.best.id : null;
    if (fast) this.add(fast, FASTEST);
    const sheriff = this.king && this.ids.has(this.king) ? this.king : null;
    if (sheriff) this.add(sheriff, SHERIFF);
    const rows = this.roster.map((id) => {
      const s = this.stats[id];
      const bits = [`${s.w}W ${s.l}L`];
      if (s.best != null) bits.push(`best ${s.best}ms`);
      if (s.mis) bits.push(`${s.mis} misfire${s.mis > 1 ? 's' : ''}`);
      if (s.legend) bits.push(s.legend > 1 ? `LEGEND ×${s.legend}` : 'LEGEND');
      else if (s.streak >= 3) bits.push(`${s.streak} in a row`);
      if (id === fast) bits.push('FASTEST HAND');
      if (id === sheriff) bits.push('SHERIFF');
      return { id, pts: this.pts[id] || 0, note: bits.join(' · ') };
    });
    const head = [];
    if (sheriff) head.push(`SHERIFF ${this.name(sheriff)}`);
    if (fast) head.push(`FASTEST HAND ${this.name(fast)} ${this.best.ms}MS`);
    this.finish(rows, { headline: head.join(' · ') || 'NOBODY DREW' });
  }
  face(id) { const q = this.player(id) || {}; return { id, name: q.name || '???', avatar: q.avatar | 0, color: q.color | 0 }; }
  tvState() {
    const d = this.duel; if (!d) return { sub: this.sub };
    const rec = (id) => { const s = this.stats[id] || {}; return { w: s.w || 0, l: s.l || 0, best: s.best ?? null }; };
    return {
      sub: this.sub, ends: this.subEnds, n: d.n, of: this.target, a: d.a, b: d.b, final: d.final,
      hol: { [d.a]: d.d[d.a].hol, [d.b]: d.d[d.b].hol }, rec: { [d.a]: rec(d.a), [d.b]: rec(d.b) },
      king: this.king, streak: this.streak, queue: this.queue.filter((id) => this.on(id) && id !== d.a && id !== d.b).slice(0, 8),
      result: d.result, best: this.best, replay: REPLAY_SECS, shotDur: SHOT_SECS,
    };
  }
  phoneState(p) {
    const d = this.duel;
    const base = { sub: this.sub, ends: this.subEnds, n: d ? d.n : 0, of: this.target, king: this.king === p.id, streak: this.king === p.id ? this.streak : 0, w: this.stats[p.id]?.w || 0, l: this.stats[p.id]?.l || 0 };
    if (!d) return { ...base, role: 'wait' };
    if (p.id === d.a || p.id === d.b) {
      const me = d.d[p.id], opp = this.other(p.id);
      // `fk` (fake-outs so far) is for the bots only: the phone shows nothing about timing.
      return { ...base, role: 'duel', side: p.id === d.a ? 0 : 1, opp: this.face(opp), hol: me.hol, mis: me.mis, fk: d.fk, final: d.final, oppKing: this.king === opp,
        result: d.result ? { won: d.result.win === p.id, how: d.result.how, ms: d.result.ms[p.id], opp: d.result.ms[opp], pts: d.result.win === p.id ? d.result.pts : 0, cold: d.result.cold[p.id], legend: d.result.win === p.id ? d.result.rideOff : 0 } : null };
    }
    return { ...base, role: this.upNext() === p.id ? 'next' : 'wait', a: this.face(d.a), b: this.face(d.b), final: d.final, kingFace: this.king ? this.face(this.king) : null,
      result: d.result ? { win: d.result.win ? this.face(d.result.win) : null, how: d.result.how } : null };
  }
  // Late joiners watch, bet (bets are open to anyone not dueling) and heckle like everyone else.
  galleryState(p) { const s = this.phoneState(p); s.role = 'wait'; s.late = true; return s; }
}
const COLORS = ['#FF2E88', '#00E5FF', '#B6FF00', '#FF8A00', '#A259FF', '#FFE600', '#FF4D4D', '#00FFA3', '#3D7BFF', '#FF66F5', '#FFB27A', '#7FD4FF', '#FFD1F2', '#F2F2FF', '#D4A5FF', '#4DFFDF'];
function colorOf(p) { return COLORS[((p && p.color) | 0) % 16]; }
module.exports = QuickDraw;
