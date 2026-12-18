'use strict';
// HOT SEAT: one player sits in the spotlight and secretly sets a dial about themselves ("Rate pineapple
// on pizza"). The room grills them out loud while they can only answer with reaction buttons, then
// everyone locks a guess on their own dial. The TV slides every critter onto a giant gauge and the
// real answer slams in. Closest guesses score, dead-on scores big, and the hot-seat player scores when
// the room reads them well, so the truth stays worth telling.
const { BaseGame, shuffle, pick } = require('./base');
const { QUESTIONS } = require('../hotseat-qs');

const TURNS = 6;
const PICK_SECS = 4.2; // spotlight roulette lands on the hot-seat player
const SECRET_SECS = 15; // hot seat sets the dial (ends early when they lock)
const GRILL_SECS = 15; // "talk it out": the room interrogates, the seat answers with buttons
const GUESS_SECS = 12; // everyone locks a guess (ends early when all are in)
const REVEAL_SECS = 9.5; // critters slide onto the gauge, drumroll, the answer slams in
const SLAM_AT = 4.8; // seconds into the reveal when the needle lands (TV and phones agree)
const ALL_IN_GRACE = 1.2; // a beat after the last lock before the reveal starts
// Points. d = distance as a share of the dial's whole range.
const EXACT = 300; // dead on
const NEAR = 200; // the most a near miss can get...
const NEAR_FALLOFF = 0.35; // ...falling to nothing at a third of the dial away
const CLOSEST = 50; // the nearest guess(es) when nobody hit it exactly
const SEAT_SHARE = 0.8; // the seat earns this share of the room's average closeness...
const SEAT_BULLSEYE = 100; // ...plus this if anyone read them perfectly
// The hot seat's only way to talk back, and what everyone else can throw at the screen.
const REACTS = 6, HECKLES = 6;
const REACT_GAP = 650, HECKLE_GAP = 1100;
const r10 = (n) => Math.round(n / 10) * 10;

class HotSeat extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    this.turn = 0;
    this.turns = TURNS;
    this.sat = []; // hot-seat players so far this game, in order
    this.bull = {}; this.closest = {}; this.seatPts = {};
    for (const id of this.roster) { this.bull[id] = 0; this.closest[id] = 0; this.seatPts[id] = 0; }
    this.reactAt = {}; this.heckleAt = {};
    this.fans = new Set(); // gallery players who have heckled (shown as a count on the TV)
    // Questions are never repeated in a night (rematch nights start fresh).
    if (!room.hotSeatUsed || room.hotSeatUsed.night !== room.night) room.hotSeatUsed = { night: room.night, set: new Set() };
    // Who has sat in the seat, kept across games and nights so it spreads around the room.
    room.hotSeatSat = room.hotSeatSat || {};
    this.newTurn();
  }
  connected(id) { const p = this.player(id); return !!(p && p.connected); }
  // Fair pick: connected players who have sat the fewest times (across the whole session), never the
  // same player twice in a row when anyone else is free, ties broken at random. Bots count like anyone.
  pickSeat() {
    const counts = this.room.hotSeatSat;
    let pool = this.roster.filter((id) => this.connected(id));
    if (!pool.length) pool = this.roster.slice();
    const last = this.sat[this.sat.length - 1];
    if (pool.length > 1) pool = pool.filter((id) => id !== last);
    const thisGame = (id) => this.sat.filter((x) => x === id).length;
    const key = (id) => thisGame(id) * 1000 + (counts[id] || 0);
    const low = Math.min(...pool.map(key));
    return pick(shuffle(pool.filter((id) => key(id) === low)));
  }
  pickQuestion() {
    const used = this.room.hotSeatUsed.set;
    let fresh = QUESTIONS.filter((q) => !used.has(q.q));
    if (!fresh.length) { used.clear(); fresh = QUESTIONS; }
    const q = pick(fresh);
    used.add(q.q);
    return q;
  }
  newTurn() {
    this.turn++;
    this.seat = this.pickSeat();
    this.sat.push(this.seat);
    this.room.hotSeatSat[this.seat] = (this.room.hotSeatSat[this.seat] || 0) + 1;
    this.q = this.pickQuestion();
    this.answer = null; this.answerAuto = false; this.seatDial = null;
    this.guess = {}; this.dial = {}; this.locked = new Set();
    this.result = null; this.slammed = false; this.allInAt = 0;
    this.setSub('pick', PICK_SECS);
    this.tv({ t: 'ev', k: 'hsPick', id: this.seat, turn: this.turn });
    this.cue(this.seat, 'now');
  }
  guessers() { return this.roster.filter((id) => id !== this.seat); }
  liveGuessers() { return this.guessers().filter((id) => this.connected(id)); }
  // Snap a phone's number onto the dial: finite, on a step, inside the range.
  clampV(v) {
    const q = this.q; v = Number(v);
    if (!Number.isFinite(v)) return null;
    v = q.min + Math.round((v - q.min) / q.step) * q.step;
    return Math.max(q.min, Math.min(q.max, v));
  }
  randomV() { const q = this.q; const n = Math.round((q.max - q.min) / q.step); return q.min + Math.round(((Math.random() + Math.random()) / 2) * n) * q.step; }
  tick() {
    if (this.over) return;
    const now = Date.now();
    if (this.sub === 'pick' && now >= this.subEnds) return this.startSecret();
    if (this.sub === 'secret') {
      // A hot seat whose phone has gone quiet gets a short leash, so the room isn't left waiting.
      if (!this.connected(this.seat) && this.subEnds - now > 3000) { this.subEnds = now + 3000; this.room.dirty = true; }
      if (now >= this.subEnds) this.lockSeat(this.seatDial == null ? this.randomV() : this.seatDial, this.seatDial == null);
      return;
    }
    if (this.sub === 'grill' && now >= this.subEnds) return this.startGuess();
    if (this.sub === 'guess') {
      const live = this.liveGuessers();
      const all = live.length > 0 && live.every((id) => this.locked.has(id));
      if (all && this.subEnds - now > ALL_IN_GRACE * 1000) { this.subEnds = now + ALL_IN_GRACE * 1000; this.room.dirty = true; }
      if (!live.length && this.subEnds - now > 2000) { this.subEnds = now + 2000; this.room.dirty = true; }
      if (now >= this.subEnds) this.startReveal();
      return;
    }
    if (this.sub === 'reveal') {
      if (!this.slammed && now >= this.revealAt + SLAM_AT * 1000) this.slam();
      if (now >= this.subEnds) { if (this.turn >= this.turns) this.end(); else this.newTurn(); }
    }
  }
  startSecret() {
    this.setSub('secret', SECRET_SECS);
    this.tv({ t: 'ev', k: 'hsSecret', id: this.seat });
  }
  lockSeat(v, auto = false) {
    if (this.sub !== 'secret') return;
    this.answer = this.clampV(v); this.answerAuto = auto;
    if (this.answer == null) this.answer = this.randomV();
    this.setSub('grill', GRILL_SECS);
    this.tv({ t: 'ev', k: 'hsGrill', id: this.seat, auto });
    this.phone(this.seat, { t: 'ev', k: 'hsLocked', v: this.answer, auto });
    this.cueAll(this.guessers(), 'soon');
  }
  startGuess() {
    this.setSub('guess', GUESS_SECS);
    this.tv({ t: 'ev', k: 'hsGuess' });
    this.cueAll(this.guessers(), 'now');
  }
  startReveal() {
    // Anyone who dialled but never pressed lock still counts, at wherever they left it.
    for (const id of this.guessers()) if (!(id in this.guess) && this.dial[id] != null) this.guess[id] = this.dial[id];
    const q = this.q, span = Math.max(1, q.max - q.min), a = this.answer;
    const pts = {}, off = {}, exact = [];
    for (const [id, g] of Object.entries(this.guess)) {
      const d = Math.abs(g - a) / span;
      off[id] = Math.abs(g - a);
      if (g === a) { pts[id] = EXACT; exact.push(id); } else pts[id] = Math.max(0, r10(NEAR * (1 - d / NEAR_FALLOFF)));
    }
    let closest = [];
    if (!exact.length) {
      const ids = Object.keys(off);
      const best = Math.min(Infinity, ...ids.map((id) => off[id]));
      closest = ids.filter((id) => off[id] === best && pts[id] > 0);
      for (const id of closest) pts[id] += CLOSEST;
    }
    const near = Object.keys(this.guess).map((id) => (exact.includes(id) ? NEAR : pts[id] - (closest.includes(id) ? CLOSEST : 0)));
    const avg = near.length ? near.reduce((s, n) => s + n, 0) / near.length : 0;
    const seatPts = r10(avg * SEAT_SHARE) + (exact.length ? SEAT_BULLSEYE : 0);
    const avgOff = near.length ? Object.values(off).reduce((s, n) => s + n, 0) / near.length / span : 1;
    this.result = { answer: a, auto: this.answerAuto, guesses: { ...this.guess }, pts, off, exact, closest, seatPts, avgOff, verdict: !near.length ? 'nobody' : exact.length ? 'bullseye' : avgOff <= 0.12 ? 'known' : avgOff >= 0.3 ? 'mystery' : 'mixed' };
    this.revealAt = Date.now();
    this.setSub('reveal', REVEAL_SECS);
    this.tv({ t: 'ev', k: 'hsReveal' });
  }
  slam() {
    this.slammed = true;
    const r = this.result; if (!r) return;
    for (const [id, n] of Object.entries(r.pts)) this.add(id, n);
    for (const id of r.exact) this.bull[id]++;
    for (const id of r.closest) this.closest[id]++;
    this.add(this.seat, r.seatPts); this.seatPts[this.seat] += r.seatPts;
    this.room.dirty = true;
    this.tv({ t: 'ev', k: 'hsSlam', answer: r.answer });
    for (const id of this.roster) {
      if (id === this.seat) this.phone(id, { t: 'ev', k: 'hsSlam', seat: true, pts: r.seatPts, verdict: r.verdict });
      else this.phone(id, { t: 'ev', k: 'hsSlam', pts: r.pts[id] || 0, exact: r.exact.includes(id), closest: r.closest.includes(id), guessed: id in r.guesses });
      if (id === this.seat || id in r.guesses) this.cue(id, (id === this.seat ? r.seatPts : r.pts[id] || 0) > 0 ? 'good' : 'bad');
    }
  }
  input(p, m) {
    if (this.over) return;
    const id = p.id;
    if (m.k === 'dial') {
      const v = this.clampV(m.v); if (v == null) return;
      if (id === this.seat && this.sub === 'secret') this.seatDial = v;
      else if (id !== this.seat && (this.sub === 'grill' || this.sub === 'guess') && !this.locked.has(id)) this.dial[id] = v;
      return;
    }
    if (m.k === 'lock') {
      const v = this.clampV(m.v); if (v == null) return;
      if (id === this.seat) { if (this.sub === 'secret') this.lockSeat(v); return; }
      if (this.sub !== 'guess' || this.locked.has(id)) return;
      this.guess[id] = v; this.dial[id] = v; this.locked.add(id);
      this.room.dirty = true;
      this.tv({ t: 'ev', k: 'hsLock', id });
      return;
    }
    if (m.k === 'react') { // the hot seat answers back
      if (id !== this.seat || !['grill', 'guess'].includes(this.sub)) return;
      const r = m.r | 0; if (r < 0 || r >= REACTS) return;
      const now = Date.now(); if (now - (this.reactAt[id] || 0) < REACT_GAP) return; this.reactAt[id] = now;
      this.tv({ t: 'ev', k: 'hsReact', id, r });
      return;
    }
    if (m.k === 'heckle') this.heckle(p, m, false);
  }
  // Everyone off the seat (and the gallery) can throw a little heckle at the TV while the room grills.
  heckle(p, m, fan) {
    if (!['grill', 'guess', 'secret'].includes(this.sub) || p.id === this.seat) return;
    const h = m.h | 0; if (h < 0 || h >= HECKLES) return;
    const now = Date.now(); if (now - (this.heckleAt[p.id] || 0) < HECKLE_GAP) return; this.heckleAt[p.id] = now;
    if (fan && !this.fans.has(p.id) && this.fans.size < 16) { this.fans.add(p.id); this.room.dirty = true; }
    this.tv({ t: 'ev', k: 'hsHeckle', id: p.id, h, fan });
  }
  gallery(p, m) { if (!this.over && m.k === 'heckle') this.heckle(p, m, true); }
  galleryState() {
    return { sub: this.sub, ends: this.subEnds, turn: this.turn, turns: this.turns, seat: this.card(this.seat) };
  }
  card(id) { const q = this.player(id) || {}; return { id, name: q.name || '???', avatar: q.avatar | 0, color: q.color | 0 }; }
  dialCfg() { const q = this.q; return { min: q.min, max: q.max, step: q.step, lo: q.lo, hi: q.hi, unit: q.unit }; }
  tvState() {
    const q = this.q;
    return {
      sub: this.sub, ends: this.subEnds, turn: this.turn, turns: this.turns, seat: this.seat, sat: this.sat,
      q: { text: q.q, ...this.dialCfg() }, guessers: this.guessers(), locked: [...this.locked], seatLocked: this.answer != null, fans: [...this.fans],
      dur: { pick: PICK_SECS, secret: SECRET_SECS, grill: GRILL_SECS, guess: GUESS_SECS, reveal: REVEAL_SECS, slam: SLAM_AT },
      revealAt: this.sub === 'reveal' ? this.revealAt : 0,
      // nothing about the answer or the guesses leaves the server until the reveal
      result: this.sub === 'reveal' && this.result ? { answer: this.result.answer, auto: this.result.auto, guesses: this.result.guesses, pts: this.result.pts, exact: this.result.exact, closest: this.result.closest, seatPts: this.result.seatPts, verdict: this.result.verdict } : null,
      slammed: this.slammed,
    };
  }
  phoneState(p) {
    const seat = p.id === this.seat;
    const s = {
      sub: this.sub, ends: this.subEnds, turn: this.turn, turns: this.turns, role: seat ? 'seat' : 'guess', seat: this.card(this.seat),
      dial: this.dialCfg(), lockedN: this.liveGuessers().filter((id) => this.locked.has(id)).length, of: this.liveGuessers().length,
      score: this.pts[p.id] || 0,
    };
    if (seat) { s.mine = this.answer != null ? this.answer : this.seatDial; s.locked = this.answer != null; s.auto = this.answerAuto; }
    else { s.mine = this.guess[p.id] ?? this.dial[p.id] ?? null; s.locked = this.locked.has(p.id); }
    if (this.sub === 'reveal' && this.result && this.slammed) {
      const r = this.result;
      s.result = seat ? { answer: r.answer, pts: r.seatPts, verdict: r.verdict, exact: r.exact.length, n: Object.keys(r.guesses).length }
        : { answer: r.answer, pts: r.pts[p.id] || 0, guess: r.guesses[p.id] ?? null, exact: r.exact.includes(p.id), closest: r.closest.includes(p.id), off: r.off[p.id] ?? null };
    }
    return s;
  }
  end() {
    if (this.over) return;
    // Host pressed End during a reveal before the needle landed: still pay out the turn on screen.
    if (this.sub === 'reveal' && !this.slammed && this.result) this.slam();
    const rows = this.roster.map((id) => {
      const bits = [];
      if (this.bull[id]) bits.push(`${this.bull[id]} bullseye${this.bull[id] > 1 ? 's' : ''}`);
      if (this.closest[id]) bits.push(`closest ${this.closest[id]}×`);
      const sat = this.sat.filter((x) => x === id).length;
      if (sat) bits.push(`hot seat${sat > 1 ? ' ×' + sat : ''} +${this.seatPts[id]}`);
      return { id, pts: this.pts[id], note: bits.join(' · ') || 'kept guessing' };
    });
    const best = rows.slice().sort((a, b) => b.pts - a.pts)[0];
    const bulls = Object.values(this.bull).reduce((s, n) => s + n, 0);
    const headline = best && best.pts > 0 ? `${this.name(best.id)} READS MINDS${bulls ? ` · ${bulls} BULLSEYE${bulls > 1 ? 'S' : ''}` : ''}` : 'NOBODY SAW ANY OF THAT COMING';
    this.finish(rows, { headline });
  }
}
module.exports = HotSeat;
