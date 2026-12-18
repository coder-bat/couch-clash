'use strict';
const { BaseGame, Limiter, shuffle } = require('./base');

const TEAMS = [{ name: 'VOLT', color: '#00E5FF' }, { name: 'BLAZE', color: '#FF2E88' }];
const PULL_SECS = 30;
const PICK_SECS = 10; // each captain pick; runs out to a random pick
const UNDERDOG = 100; // last one picked gets this if their team takes the match

class Tug extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    this.team = {};
    this.members = [[], []];
    this.wins = [0, 0];
    this.round = 0;
    this.taps = {};
    this.lim = {};
    for (const id of this.roster) { this.taps[id] = 0; this.lim[id] = new Limiter(15, 6); }
    this.rate = [0, 0];
    this.frameN = 0;
    this.lastWinner = -1;
    this.pleas = {};
    this.lastPick = null;
    if (this.roster.length >= 4) this.startDraft();
    else { shuffle(this.roster).forEach((id, i) => this.join(id, i % 2)); this.newRound(); }
  }
  join(id, t) { this.team[id] = t; this.members[t].push(id); }
  // Schoolyard draft: the two players lowest on the night's scoreboard captain the teams and pick
  // everyone else live, one at a time, while the pool begs on the TV.
  startDraft() {
    // Last night's champ never captains on a head-start night: they'd always be lowest.
    const key = (id) => (id === this.room.lastChamp && this.room.night > 1 ? Infinity : this.player(id)?.score || 0);
    const byScore = shuffle(this.roster).sort((a, b) => key(a) - key(b));
    this.captains = [byScore[0], byScore[1]];
    this.join(this.captains[0], 0); this.join(this.captains[1], 1);
    this.pool = shuffle(this.roster.filter((id) => !this.captains.includes(id)));
    this.turn = 0;
    this.pickNo = 0;
    this.setSub('draft', 0);
    this.pickEnds = Date.now() + (PICK_SECS + 2) * 1000;
    this.tv({ t: 'ev', k: 'draft' });
    this.cue(this.captains[0], 'now');
  }
  draftPick(id) {
    if (!this.pool.includes(id)) return;
    const t = this.turn;
    this.pool = this.pool.filter((x) => x !== id);
    this.join(id, t);
    this.pickNo++;
    this.tv({ t: 'ev', k: 'picked', id, team: t, n: this.pickNo });
    this.phone(id, { t: 'ev', k: 'picked', team: t, by: this.name(this.captains[t]) });
    if (this.pool.length === 1) { // the last kid always goes to the smaller team, no pick needed
      const last = this.pool[0];
      const lt = this.members[0].length <= this.members[1].length ? 0 : 1;
      this.pool = []; this.join(last, lt); this.lastPick = last;
      this.tv({ t: 'ev', k: 'picked', id: last, team: lt, n: ++this.pickNo, last: true });
      this.phone(last, { t: 'ev', k: 'picked', team: lt, by: '', last: true });
    }
    if (!this.pool.length) { this.newRound(); return; }
    // keep teams within one of each other
    const next = 1 - t;
    this.turn = this.members[next].length <= this.members[t].length ? next : t;
    this.pickEnds = Date.now() + PICK_SECS * 1000;
    this.cue(this.captains[this.turn], 'now');
    this.room.dirty = true;
  }
  newRound() {
    this.round++;
    this.pos = 0; this.vel = 0; this.pend = [0, 0]; this.rate = [0, 0];
    this.roundTaps = {};
    this.extended = false;
    this.setSub('ready', 4);
  }
  tick(dt) {
    const now = Date.now();
    if (this.sub === 'draft') {
      // A captain who has left still gets a pick, but a quick one, so the draft never sits dead.
      if (!this.player(this.captains[this.turn])?.connected && this.pickEnds - now > 1200) { this.pickEnds = now + 1200; this.room.dirty = true; }
      if (now >= this.pickEnds) {
        const on = this.pool.filter((id) => this.player(id)?.connected);
        this.draftPick((on.length ? on : this.pool)[(Math.random() * (on.length || this.pool.length)) | 0]);
      }
      return;
    }
    if (this.sub === 'ready' && now >= this.subEnds) { this.pullStart = now; this.setSub('pull', PULL_SECS); this.tv({ t: 'ev', k: 'go' }); return; }
    if (this.sub === 'roundEnd' && now >= this.subEnds) {
      if (this.wins[0] >= 2 || this.wins[1] >= 2 || this.round >= 3) return this.end();
      return this.newRound();
    }
    if (this.sub !== 'pull') return;
    const f = [0, 1].map((t) => this.pend[t] / Math.max(1, this.members[t].length) / dt);
    for (const t of [0, 1]) this.rate[t] += (this.pend[t] / dt - this.rate[t]) * Math.min(1, dt * 4);
    this.pend = [0, 0];
    const el = (now - this.pullStart) / 1000;
    const K = 0.075 * (1 + el / 12);
    const target = (f[1] - f[0]) * K; // VOLT (0) pulls toward -1 (left)
    this.vel += (target - this.vel) * Math.min(1, dt * 5);
    this.pos = Math.max(-1, Math.min(1, this.pos + this.vel * dt));
    this.frameN++;
    this.tv({ t: 'g', k: 'f', p: Math.round(this.pos * 1000) / 1000, v: Math.round(this.vel * 1000) / 1000, r: this.rate.map((r) => Math.round(r)) });
    if (this.frameN % 3 === 0) this.phones({ t: 'g', k: 'f', p: Math.round(this.pos * 100) / 100 });
    if (this.pos <= -1) return this.roundWon(0);
    if (this.pos >= 1) return this.roundWon(1);
    if (now >= this.subEnds) {
      if (Math.abs(this.pos) > 0.03) return this.roundWon(this.pos < 0 ? 0 : 1);
      if (!this.extended) { this.extended = true; this.subEnds = now + 6000; this.room.dirty = true; this.tv({ t: 'ev', k: 'overtime' }); return; }
      const tot = [0, 1].map((t) => this.members[t].reduce((s, id) => s + (this.roundTaps[id] || 0), 0) / Math.max(1, this.members[t].length));
      return this.roundWon(tot[0] >= tot[1] ? 0 : 1);
    }
  }
  roundWon(t) {
    this.wins[t]++;
    this.lastWinner = t;
    for (const id of this.members[t]) this.add(id, 150);
    this.tv({ t: 'ev', k: 'round', team: t });
    this.cueAll(this.members[t], 'good'); this.cueAll(this.members[1 - t], 'bad');
    this.setSub('roundEnd', 4.5);
  }
  input(p, m) {
    if (this.sub === 'draft') {
      if (m.k === 'draft' && p.id === this.captains[this.turn]) this.draftPick(String(m.id || ''));
      else if (m.k === 'plea' && this.pool.includes(p.id)) {
        const now = Date.now(); if (now - (this.pleas[p.id] || 0) < 900) return; this.pleas[p.id] = now;
        this.tv({ t: 'ev', k: 'plea', id: p.id });
      }
      return;
    }
    if (m.k !== 'tap' || this.sub !== 'pull' || !(p.id in this.team)) return;
    const n = this.lim[p.id].take(Math.max(0, Math.min(12, m.n | 0)));
    if (!n) return;
    this.pend[this.team[p.id]] += n;
    this.taps[p.id] += n;
    this.roundTaps[p.id] = (this.roundTaps[p.id] || 0) + n;
  }
  draftState() {
    if (this.sub !== 'draft') return null;
    return { captains: this.captains, pool: this.pool, turn: this.turn, ends: this.pickEnds, dur: this.pickNo ? PICK_SECS : PICK_SECS + 2, n: this.pickNo };
  }
  tvState() {
    return { sub: this.sub, ends: this.subEnds, round: this.round, wins: this.wins, teams: TEAMS, members: this.members, last: this.lastWinner, pos: this.sub === 'pull' || this.sub === 'draft' ? undefined : Math.round(this.pos * 100) / 100, draft: this.draftState(), lastPick: this.lastPick };
  }
  phoneState(p) {
    const t = this.team[p.id];
    const base = { sub: this.sub, ends: this.subEnds, round: this.round, wins: this.wins, team: t ?? -1, teamName: t != null ? TEAMS[t].name : '', color: t != null ? TEAMS[t].color : '#ffffff', last: this.lastWinner, taps: this.taps[p.id], teams: TEAMS };
    if (this.sub === 'draft') {
      const cap = this.captains.indexOf(p.id);
      const card = (id) => { const q = this.player(id) || {}; return { id, name: q.name, avatar: q.avatar, color: q.color }; };
      base.draft = {
        role: cap >= 0 ? 'captain' : t != null ? 'picked' : 'pool', myTurn: cap >= 0 && cap === this.turn, ends: this.pickEnds,
        pool: cap === this.turn ? this.pool.map(card) : [], captain: this.name(this.captains[this.turn]), left: this.pool.length,
        mates: t != null ? this.members[t].map((id) => this.name(id)) : [],
      };
    }
    return base;
  }
  // Ending mid-draft (host pressed End): drop the rest of the pool onto the smaller team so every row has a team.
  finishDraft() {
    for (const id of this.pool) this.join(id, this.members[0].length <= this.members[1].length ? 0 : 1);
    this.pool = [];
  }
  end() {
    if (this.sub === 'draft') this.finishDraft();
    const champ = this.wins[0] > this.wins[1] ? 0 : this.wins[1] > this.wins[0] ? 1 : -1;
    const mvp = [0, 1].map((t) => this.members[t].slice().sort((a, b) => this.taps[b] - this.taps[a])[0]).map((id) => (id && this.taps[id] > 0 ? id : null));
    if (champ >= 0) for (const id of this.members[champ]) this.add(id, 500);
    for (const id of mvp) if (id) this.add(id, 150);
    const underdog = champ >= 0 && this.lastPick && this.team[this.lastPick] === champ ? this.lastPick : null;
    if (underdog) this.add(underdog, UNDERDOG);
    const rows = this.roster.map((id) => ({ id, pts: this.pts[id], note: `${TEAMS[this.team[id]].name} · ${this.taps[id]} taps${mvp.includes(id) ? ' · MVP' : ''}${id === underdog ? ' · UNDERDOG' : ''}${this.captains && this.captains.includes(id) ? ' · CAPTAIN' : ''}`, team: this.team[id] }));
    this.finish(rows, { headline: champ >= 0 ? `TEAM ${TEAMS[champ].name} WINS ${this.wins[champ]}–${this.wins[1 - champ]}` : 'A DEAD HEAT', teams: TEAMS });
  }
}
module.exports = Tug;
