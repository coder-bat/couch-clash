'use strict';
const { BaseGame, Limiter, shuffle } = require('./base');

const TEAMS = [{ name: 'VOLT', color: '#00E5FF' }, { name: 'BLAZE', color: '#FF2E88' }];
const PULL_SECS = 30;

class Tug extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    const order = shuffle(this.roster);
    this.team = {};
    this.members = [[], []];
    order.forEach((id, i) => { this.team[id] = i % 2; this.members[i % 2].push(id); });
    this.wins = [0, 0];
    this.round = 0;
    this.taps = {};
    this.lim = {};
    for (const id of this.roster) { this.taps[id] = 0; this.lim[id] = new Limiter(15, 6); }
    this.rate = [0, 0];
    this.frameN = 0;
    this.lastWinner = -1;
    this.newRound();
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
    this.setSub('roundEnd', 4.5);
  }
  input(p, m) {
    if (m.k !== 'tap' || this.sub !== 'pull' || !(p.id in this.team)) return;
    const n = this.lim[p.id].take(Math.max(0, Math.min(12, m.n | 0)));
    if (!n) return;
    this.pend[this.team[p.id]] += n;
    this.taps[p.id] += n;
    this.roundTaps[p.id] = (this.roundTaps[p.id] || 0) + n;
  }
  tvState() {
    return { sub: this.sub, ends: this.subEnds, round: this.round, wins: this.wins, teams: TEAMS, members: this.members, last: this.lastWinner, pos: this.sub === 'pull' ? undefined : Math.round(this.pos * 100) / 100 };
  }
  phoneState(p) {
    const t = this.team[p.id];
    return { sub: this.sub, ends: this.subEnds, round: this.round, wins: this.wins, team: t, teamName: TEAMS[t].name, color: TEAMS[t].color, last: this.lastWinner, taps: this.taps[p.id] };
  }
  end() {
    const champ = this.wins[0] > this.wins[1] ? 0 : this.wins[1] > this.wins[0] ? 1 : -1;
    const mvp = [0, 1].map((t) => this.members[t].slice().sort((a, b) => this.taps[b] - this.taps[a])[0]);
    if (champ >= 0) for (const id of this.members[champ]) this.add(id, 500);
    for (const id of mvp) if (id) this.add(id, 150);
    const rows = this.roster.map((id) => ({ id, pts: this.pts[id], note: `${TEAMS[this.team[id]].name} · ${this.taps[id]} taps${mvp.includes(id) ? ' · MVP' : ''}`, team: this.team[id] }));
    this.finish(rows, { headline: champ >= 0 ? `TEAM ${TEAMS[champ].name} WINS ${this.wins[champ]}–${this.wins[1 - champ]}` : 'A DEAD HEAT', teams: TEAMS });
  }
}
module.exports = Tug;
