'use strict';
// FREEZE! Music plays on the TV and everyone dances by tapping their phone to the beat. When the music
// cuts, everyone puts a thumb down on the pad and holds it dead still until the music comes back.
// Late, lifting or sliding = wobble = zapped into an ice cube. Out players join the DJ crew: they hype the
// floor while the music plays and drop distractions on the dancers while it's silent.
//
// Fairness: the server decides everything from timestamps. A phone stamps each touch with its synced clock;
// the server only accepts a stamp a little before the moment the message arrived (else it uses the arrival
// time), never lets a player's stamps run backwards, and judges each freeze against its own cut times.
const { BaseGame, Limiter, rand, shuffle, pick } = require('./base');

const READY_SECS = 5;
const DONE_SECS = 6.5;
const LOCK_SLACK = 260; // ms after the lock before judging it, so touches already in flight still count
const STAMP_BACK = 400; // a phone's stamp may be at most this far before its message arrived
const STAMP_AHEAD = 60;
const CAMP_MS = 1700; // holding still while the music plays this long = snoozing on the dance floor
const RELEASE_TOL = 60; // lifting within this of the music's return still counts as with the music
const FAKE_HOLD = [450, 1150]; // a fake-out catches a thumb that sits still across this whole window
const TEMPT_KINDS = ['bee', 'horn', 'drum'];
const TEMPT_GAP = 350; // ms between distractions on the TV, room-wide
const HYPE_CAP = 60;
const TEMPT_HIT = 100;
const TEMPT_HITS_MAX = 3;
const WHY = { late: 'TOO LATE', slow: 'SLOWEST', wobble: 'WOBBLED', slide: 'SLID', shake: 'SHOOK', fooled: 'FOOLED', snooze: 'SNOOZED', gone: 'WANDERED OFF' };

class Freeze extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    const n = this.roster.length;
    this.alive = shuffle(this.roster);
    this.spots = this.alive.slice(); // where each critter stands on the floor, fixed for the game
    this.out = []; // { id, why, round }
    this.winN = n >= 12 ? 3 : n >= 6 ? 2 : 1;
    this.budget = (60 + 8 * n) * 1000; // the night's clock: ~3 minutes for 14 players
    this.round = 0;
    this.bpm = 112;
    this.beat0 = 0; this.musicOn = false;
    this.cutAt = 0; this.lockAt = 0; this.resAt = 0; this.fakeAt = 0; this.fakeDone = true;
    this.hold = null; // the last freeze's window, kept so a slow message can still be judged against it
    this.down = {}; this.downT = {}; this.lastT = {}; this.atCut = {}; this.log = {};
    this.lim = {}; this.lastTap = {}; this.streak = {}; this.style = {}; this.roundStyle = {}; this.grAt = {}; this.gr = {};
    this.motion = {}; this.react = {};
    for (const id of this.roster) { this.down[id] = false; this.downT[id] = 0; this.lastT[id] = 0; this.lim[id] = new Limiter(14, 8); this.style[id] = 0; this.streak[id] = 0; this.gr[id] = 0; }
    // the DJ crew: anyone out, plus anyone watching from the couch who joins in
    this.crewLim = {}; this.hype = {}; this.hits = {}; this.tempted = {}; this.tempts = []; this.lastTempt = 0; this.hypeAt = {}; this.couch = new Set();
    this.t0 = Date.now();
    this.setSub('ready', READY_SECS);
  }
  // ---------- the music ----------
  // Time to get your thumb down. It tightens with the clock, not the round count, so a room that
  // loses people fast early still gets a fair few rounds before the window is tight.
  grace() {
    const frac = Math.min(1, (Date.now() - this.t0) / this.budget);
    return Math.round(Math.max(780, Math.min(1350 - 550 * frac, 1300 - (this.round - 1) * 45)));
  }
  startDance(first) {
    const now = Date.now();
    this.round++;
    // speed-ups: the tempo climbs every few rounds
    const nb = Math.min(152, 112 + Math.floor((this.round - 1) / 2) * 8);
    const speedUp = !first && nb > this.bpm;
    this.bpm = nb;
    this.beat0 = now + (first ? 150 : 0);
    this.musicOn = true;
    const late = this.round > 2;
    const secs = late ? rand(4.5, 9) : rand(6.5, 10);
    this.danceEnds = now + secs * 1000;
    // fake-outs from round 3: the needle skips, the room flinches, the music slams back in
    this.fakeAt = 0; this.fakeDone = true; this.fakeJudged = false;
    if (this.round >= 3 && secs > 5.5 && Math.random() < 0.45) { this.fakeAt = now + rand(2000, secs * 1000 - 2600); this.fakeDone = false; }
    this.roundStyle = {};
    this.tempts = []; this.tempted = {};
    this.setSub('dance', 0);
    this.tv({ t: 'ev', k: first ? 'music' : 'resume', bpm: this.bpm, beat0: this.beat0, speedUp, round: this.round });
  }
  cut() {
    const now = Date.now();
    this.musicOn = false;
    this.cutAt = now; this.lockAt = now + this.grace();
    this.resAt = this.lockAt + rand(Math.min(5200, 2600 + this.round * 300), Math.min(6800, 3800 + this.round * 320));
    this.hold = { C: this.cutAt, L: this.lockAt, R: this.resAt, frozen: new Set(), judged: false };
    for (const id of this.alive) { this.atCut[id] = { down: this.down[id], t: this.downT[id] }; this.log[id] = []; }
    this.tempts = []; this.tempted = {};
    this.setSub('cut', 0);
    // the TV shows each critter freeze the moment its player's thumb lands (mid-tap thumbs count now)
    this.setSent = {};
    this.tv({ t: 'ev', k: 'cut', round: this.round, set: this.alive.filter((id) => this.down[id]) });
    for (const id of this.alive) if (this.down[id]) this.setSent[id] = 1;
  }
  // ---------- the clock ----------
  tick() {
    if (this.over) return;
    const now = Date.now();
    if (this.sub === 'ready') { if (now >= this.subEnds) this.startDance(true); return; }
    if (this.sub === 'done') { if (now >= this.subEnds) this.end(); return; }
    if (this.sub === 'dance') {
      if (!this.fakeDone && now >= this.fakeAt) { this.fakeDone = true; this.room.dirty = true; this.tv({ t: 'ev', k: 'fake' }); }
      if (this.fakeAt && this.fakeDone && !this.fakeJudged && now >= this.fakeAt + FAKE_HOLD[1] + 150) this.judgeFake();
      this.campCheck(now);
      if (now >= this.danceEnds && (!this.fakeAt || this.fakeJudged)) this.cut();
      return;
    }
    if (this.sub === 'cut') { if (now >= this.lockAt + LOCK_SLACK) this.judgeLock(); return; }
    if (this.sub === 'hold' && now >= this.resAt) {
      if (this.alive.length <= this.winN || now - this.t0 > this.budget + 45000 || this.round >= 24) return this.done();
      this.cueAll(this.alive, 'good');
      this.startDance(false);
    }
  }
  // Holding still while the music plays: anyone camping on the pad gets caught snoozing.
  campCheck(now) {
    for (const id of this.alive.slice()) {
      if (!this.down[id]) continue;
      if (!this.player(id)?.connected) { this.down[id] = false; continue; }
      const from = Math.max(this.downT[id], this.beat0);
      if (now - from > CAMP_MS && this.alive.length > 1) this.zap(id, 'snooze');
    }
  }
  // A fake-out: the needle skips for a beat. Anyone whose thumb sat still through the whole window bit.
  judgeFake() {
    this.fakeJudged = true;
    const a = this.fakeAt + FAKE_HOLD[0], b = this.fakeAt + FAKE_HOLD[1];
    for (const id of this.alive.slice()) {
      if (this.alive.length <= 1) break;
      if (this.down[id] && this.downT[id] <= a && Date.now() >= b) this.zap(id, 'fooled');
    }
  }
  // Was this player's thumb down at time t (replaying their touches since the cut)?
  stateAt(id, t) {
    let st = { ...(this.atCut[id] || { down: false, t: 0 }) };
    for (const e of this.log[id] || []) {
      if (e.t > t) break;
      if (e.k === 'd') st = { down: true, t: e.t };
      else if (e.k === 'u') st = { down: false, t: st.t };
    }
    return st;
  }
  quota() {
    if (this.round <= 1) return 0;
    const need = this.alive.length - this.winN;
    if (need <= 0) return 0;
    const now = Date.now(), leftMs = this.budget - (now - this.t0);
    if (leftMs <= 0) return need; // sudden death: only the fastest survive
    const per = Math.max(1, leftMs / 13500); // rounds we can still fit
    const rate = need / per;
    let q = Math.floor(rate) + (Math.random() < rate - Math.floor(rate) ? 1 : 0);
    if (this.alive.length > 9) q = Math.max(q, 1);
    return Math.min(q, Math.ceil(this.alive.length / 3));
  }
  judgeLock() {
    const h = this.hold, C = h.C, L = h.L;
    h.judged = true;
    const late = [], frozen = [];
    for (const id of this.alive) {
      const st = this.stateAt(id, L);
      if (!st.down || !this.player(id)?.connected) late.push(id);
      else { frozen.push(id); this.react[id] = Math.max(0, st.t - C); }
    }
    const zaps = [];
    // Nobody froze at all? Probably the sound is off: nobody goes out for that.
    if (frozen.length) {
      for (const id of late) zaps.push([id, this.player(id)?.connected ? 'late' : 'gone']);
      // the slowest to freeze go too, so the floor keeps shrinking
      const need = Math.min(this.quota() - late.length, frozen.length - this.winN);
      if (need > 0) {
        const order = frozen.slice().sort((a, b) => (this.react[b] - this.react[a]) || ((this.roundStyle[a] || 0) - (this.roundStyle[b] || 0)));
        for (const id of order.slice(0, need)) zaps.push([id, 'slow']);
      }
    } else this.tv({ t: 'ev', k: 'nobody' });
    for (const [id, why] of zaps) this.zap(id, why);
    for (const id of frozen) if (this.alive.includes(id)) h.frozen.add(id);
    this.setSub('hold', 0);
    this.tv({ t: 'ev', k: 'lock' });
    // touches that already arrived after the lock
    for (const id of this.alive.slice()) {
      const w = (this.log[id] || []).find((e) => e.t > L && e.k !== 'd' && e.t < h.R - RELEASE_TOL);
      if (w) this.wobble(id, w.k);
    }
    // the hold gets cut short when the floor is already down to its winners
    if (this.alive.length <= this.winN) this.resAt = Math.min(this.resAt, Date.now() + 1800);
    h.R = this.resAt;
  }
  wobble(id, k) {
    if (!this.alive.includes(id) || !this.hold || !this.hold.frozen.has(id)) return;
    this.hold.frozen.delete(id);
    this.zap(id, k === 'm' ? 'shake' : k === 's' ? 'slide' : 'wobble');
  }
  zap(id, why) {
    if (!this.alive.includes(id) || this.over) return;
    if (this.alive.length <= 1) return; // the last one on the floor can't be zapped
    this.alive = this.alive.filter((x) => x !== id);
    this.down[id] = false;
    this.out.push({ id, why, round: this.round });
    if (this.hold) this.hold.frozen.delete(id);
    // tempters who picked this dancer get the credit
    const now = Date.now(), by = [];
    for (const t of this.tempts) {
      if (t.to !== id || t.hit || t.at > now) continue;
      t.hit = true;
      if ((this.hits[t.from] || 0) < TEMPT_HITS_MAX) { this.hits[t.from] = (this.hits[t.from] || 0) + 1; by.push(t.from); this.phone(t.from, { t: 'ev', k: 'fzGotEm', name: this.name(id) }); this.cue(t.from, 'good'); }
    }
    this.tv({ t: 'ev', k: 'zap', id, why, by, left: this.alive.length });
    this.phone(id, { t: 'ev', k: 'fzZapped', why: WHY[why] || 'OUT' });
    this.cue(id, 'bad');
    this.room.dirty = true;
  }
  done() {
    this.musicOn = true; // the winners get their song back
    this.beat0 = Date.now();
    this.setSub('done', DONE_SECS);
    this.tv({ t: 'ev', k: 'done', ids: this.alive, bpm: this.bpm, beat0: this.beat0 });
    this.cueAll(this.alive, 'good');
  }
  // ---------- input ----------
  stamp(id, m) {
    const now = Date.now(), c = +m.ts;
    let t = Number.isFinite(c) && c >= now - STAMP_BACK && c <= now + STAMP_AHEAD ? Math.min(c, now) : now;
    t = Math.max(t, this.lastT[id] || 0);
    this.lastT[id] = t;
    return t;
  }
  input(p, m) {
    const id = p.id;
    if (!m || typeof m.k !== 'string') return;
    if (!this.alive.includes(id)) return this.crew(p, m);
    if (m.k === 'mo') { if (!this.motion[id]) { this.motion[id] = true; this.room.dirty = true; } return; }
    if (!['d', 'u', 's', 'm'].includes(m.k)) return;
    if (m.k === 'd' && !this.lim[id].take(1)) return;
    const t = this.stamp(id, m);
    const live = this.sub === 'cut' || this.sub === 'hold';
    if (live && this.log[id]) { this.log[id].push({ k: m.k, t }); if (this.log[id].length > 200) this.log[id].shift(); }
    if (m.k === 'd') { this.down[id] = true; this.downT[id] = t; if (this.sub === 'cut' && !this.setSent[id]) { this.setSent[id] = 1; this.tv({ t: 'ev', k: 'fzSet', id }); } }
    else if (m.k === 'u') this.down[id] = false;
    if (this.sub === 'dance' && m.k === 'd') this.groove(id, t);
    // a wobble during the hold (or a slow message about one) zaps right away
    const h = this.hold;
    if (m.k !== 'd' && h && h.judged && t > h.L && t < h.R - RELEASE_TOL && h.frozen.has(id)) this.wobble(id, m.k);
  }
  // Style: taps that keep time with the music (latency doesn't matter: only the gaps between taps count).
  groove(id, t) {
    const prev = this.lastTap[id] || 0; this.lastTap[id] = t;
    const period = 60000 / this.bpm, gap = t - prev;
    const on = [0.5, 1, 2].some((k) => Math.abs(gap / (period * k) - 1) < 0.16);
    if (!on) { if (this.streak[id] >= 4) this.setGr(id, 0); this.streak[id] = 0; return; }
    this.streak[id]++;
    const pts = this.streak[id] >= 8 ? 2 : 1;
    if ((this.roundStyle[id] || 0) < 60) { this.style[id] += pts; this.roundStyle[id] = (this.roundStyle[id] || 0) + pts; }
    const lvl = this.streak[id] >= 16 ? 3 : this.streak[id] >= 8 ? 2 : this.streak[id] >= 4 ? 1 : 0;
    if (lvl !== this.gr[id]) this.setGr(id, lvl);
  }
  setGr(id, lvl) {
    if (this.gr[id] === lvl) return;
    this.gr[id] = lvl; this.room.dirty = true;
    if (lvl > 0) this.tv({ t: 'ev', k: 'groove', id, lvl });
  }
  // ---------- the DJ crew ----------
  crew(p, m) {
    const id = p.id, now = Date.now();
    if (this.over || this.sub === 'done' || this.sub === 'ready') return;
    if (!this.crewLim[id]) this.crewLim[id] = new Limiter(5, 4);
    if (m.k === 'hype') {
      if (!this.musicOn || !this.crewLim[id].take(1)) return;
      if ((this.hype[id] || 0) < HYPE_CAP) this.hype[id] = (this.hype[id] || 0) + 1;
      if (now - (this.hypeAt[id] || 0) > 280) { this.hypeAt[id] = now; this.tv({ t: 'ev', k: 'hype', id }); }
      return;
    }
    if (m.k === 'tempt') {
      if (this.sub !== 'cut' && this.sub !== 'hold') return;
      if (this.tempted[id] || now - this.lastTempt < TEMPT_GAP) return;
      const to = String(m.to || '').slice(0, 40);
      if (!this.alive.includes(to) || to === id) return;
      this.tempted[id] = to; this.lastTempt = now;
      const kind = pick(TEMPT_KINDS);
      this.tempts.push({ from: id, to, at: now, kind });
      this.tv({ t: 'ev', k: 'tempt', from: id, to, kind });
      this.phone(to, { t: 'ev', k: 'fzTempt' }); // a sneaky buzz in their hand, mid-freeze
      this.room.dirty = true;
    }
  }
  gallery(p, m) {
    if (!m || typeof m.k !== 'string') return;
    if (!this.couch.has(p.id)) { if (this.couch.size >= 16) return; this.couch.add(p.id); this.room.dirty = true; }
    this.crew(p, m);
  }
  card(id) { const q = this.player(id) || {}; return { id, name: q.name, avatar: q.avatar, color: q.color }; }
  crewState(p) {
    const freezing = this.sub === 'cut' || this.sub === 'hold';
    return {
      sub: this.sub, crew: true, round: this.round, left: this.alive.length, music: this.musicOn ? 1 : 0, bpm: this.bpm, beat0: this.beat0,
      targets: freezing ? this.spots.filter((id) => this.alive.includes(id)).map((id) => this.card(id)) : [],
      tempted: this.tempted[p.id] || null, hype: this.hype[p.id] || 0, hits: this.hits[p.id] || 0,
      winners: this.sub === 'done' ? this.alive.map((id) => this.name(id)) : null,
    };
  }
  galleryState(p) { return this.crewState(p); }
  tvState() {
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, alive: this.alive, spots: this.spots, out: this.out, winN: this.winN,
      bpm: this.bpm, beat0: this.beat0, music: this.musicOn ? 1 : 0, cutAt: this.cutAt, lockAt: this.lockAt, resAt: this.resAt,
      crew: [...this.out.map((o) => o.id), ...[...this.couch].filter((id) => this.player(id)?.connected)], gr: this.gr, motion: Object.keys(this.motion),
    };
  }
  phoneState(p) {
    const id = p.id;
    if (!this.alive.includes(id)) {
      const o = this.out.find((x) => x.id === id);
      return { ...this.crewState(p), alive: false, why: o ? WHY[o.why] : '', outRound: o ? o.round : 0, place: this.placeOf(id) };
    }
    // The pad never changes when the music cuts: you have to hear it. `m`, `cut` and `res` are there for
    // bots (who can't hear the TV); the phone screen ignores them.
    return {
      sub: this.sub === 'done' ? 'done' : this.sub === 'ready' ? 'ready' : 'live', alive: true, round: this.round, left: this.alive.length,
      m: this.musicOn ? 1 : 0, bpm: this.bpm, cut: this.musicOn ? 0 : this.cutAt, res: this.musicOn ? 0 : this.resAt, fk: this.fakeAt && !this.fakeJudged ? this.fakeAt : 0,
      motion: !!this.motion[id], winners: this.sub === 'done' ? this.alive.map((x) => this.name(x)) : null,
    };
  }
  placeOf(id) { const i = this.out.findIndex((o) => o.id === id); return i < 0 ? 1 : this.roster.length - i; }
  end() {
    if (this.over) return;
    const n = this.roster.length;
    // winners first, then the out players, last out ranks highest
    const order = [...this.alive, ...this.out.slice().reverse().map((o) => o.id)];
    for (const id of this.roster) if (!order.includes(id)) order.push(id);
    const champs = new Set(this.alive);
    order.forEach((id, r) => {
      const place = champs.has(id) ? 0 : r;
      this.add(id, Math.round(800 * (n > 1 ? (n - 1 - place) / (n - 1) : 1)) + (champs.has(id) ? 200 : 0));
      this.add(id, Math.min(200, this.style[id] * 2) + Math.min(HYPE_CAP, this.hype[id] || 0) + (this.hits[id] || 0) * TEMPT_HIT);
    });
    const many = champs.size > 1;
    const rows = order.map((id) => {
      const o = this.out.find((x) => x.id === id);
      const bits = [champs.has(id) || !o ? (many ? 'Last ones standing' : 'Last one standing') : `${WHY[o.why].toLowerCase()} in round ${o.round}`];
      if (this.style[id]) bits.push(`${this.style[id]} groove`);
      if (this.hits[id]) bits.push(`tempted ${this.hits[id]} to crack`);
      return { id, pts: this.pts[id], note: bits.join(' · ') };
    });
    const names = this.alive.map((id) => this.name(id));
    const headline = names.length ? `${names.length > 1 ? names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1] : names[0]} never wobbled` : '';
    this.finish(rows, { headline });
  }
}
module.exports = Freeze;
