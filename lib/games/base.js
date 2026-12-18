'use strict';
const { Bets } = require('../bets');
const rand = (a, b) => a + Math.random() * (b - a);
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class BaseGame {
  // Remix rules (drop 3): a game played a second time in one night can get a twist. A game lists the twists it
  // supports here as [{ id, name, line }]; the room picks one and passes its id in as opts.remix (this.remix).
  // A game that lists none is never offered as a remix.
  static REMIXES = [];
  constructor(room, roster, opts = {}) {
    this.room = room;
    const want = opts && typeof opts.remix === 'string' ? opts.remix : null;
    this.remix = want && (this.constructor.REMIXES || []).some((r) => r.id === want) ? want : null;
    this.roster = roster.map((p) => p.id);
    this.ids = new Set(this.roster);
    this.sub = 'ready';
    this.subEnds = 0;
    this.pts = {};
    for (const id of this.roster) this.pts[id] = 0;
    this.over = false;
  }
  has(id) { return this.ids.has(id); }
  now() { return Date.now(); }
  setSub(name, secs) { this.sub = name; this.subEnds = secs ? Date.now() + secs * 1000 : 0; this.room.dirty = true; }
  player(id) { return this.room.players.get(id); }
  name(id) { const p = this.player(id); return p ? p.name : '???'; }
  tv(msg) { this.room.sendTv(msg); }
  phone(id, msg) { this.room.sendPhone(id, msg); }
  phones(msg) { for (const id of this.roster) this.room.sendPhone(id, msg); }
  add(id, n) { if (id in this.pts) this.pts[id] += Math.round(n); }
  // Eyes-up cue: a buzz pattern and an edge flash on one phone, so a player can keep watching the TV
  // and still feel what is coming. kind: 'soon' (get ready), 'now' (act), 'good', 'bad'.
  cue(id, kind, extra = {}) { this.room.sendPhone(id, { t: 'ev', k: 'cue', c: kind, ...extra }); }
  cueAll(ids, kind, extra = {}) { for (const id of ids) this.cue(id, kind, extra); }
  finish(rows, extra = {}) {
    if (this.over) return;
    if (this.bets) { this.bets.void(); for (const r of rows) { const n = this.bets.note(r.id); if (n) r.note = r.note ? `${r.note} · ${n}` : n; } }
    this.over = true;
    this.room.gameOver({ awards: this.pts, rows, ...extra });
  }
  // Bets (lib/bets.js): a short window where the players NOT on any side back one with chips.
  // openBets({ options: [{ id, label, color, players }], secs }) -> window key; settleBets(optionId)
  // pays out (null calls it off and returns every chip). server.js routes {t:'bet'} here and puts
  // bets.tvState() / bets.phoneState(p) into the snapshots, and the TV draws a shared overlay.
  openBets(opts) { if (!this.bets) this.bets = new Bets(this); return this.bets.open(opts); }
  settleBets(winner) { return this.bets ? this.bets.settle(winner) : null; }
  betsOpen() { return !!this.bets && this.bets.isOpen(); }
  // Bet winnings land in this game's points, also for players outside the roster (late joiners).
  betAward(id, n) { this.pts[id] = (this.pts[id] || 0) + Math.round(n); }
  tvSync() { return null; }
  tick() {}
  input() {}
  // The gallery: anyone connected who is NOT in this game's roster (joined late, or sat this one out).
  // server.js routes their {t:'in'} messages here during play, so a game can give them a job that
  // shows on the TV (Tug Wars: pick a side and cheer). galleryState(p) is what their phone gets as
  // `s.gallery` (null = the plain "watch the TV" screen). Phone input: validate everything.
  gallery(p, m) {}
  galleryState() { return null; }
  tvState() { return {}; }
  phoneState() { return {}; }
}

class Limiter {
  constructor(rate, burst) { this.rate = rate; this.burst = burst; this.tok = burst; this.t = Date.now(); }
  take(n) {
    const now = Date.now();
    this.tok = Math.min(this.burst, this.tok + ((now - this.t) / 1000) * this.rate);
    this.t = now;
    const got = Math.max(0, Math.min(n, Math.floor(this.tok)));
    this.tok -= got;
    return got;
  }
}

module.exports = { BaseGame, Limiter, rand, shuffle, pick };
