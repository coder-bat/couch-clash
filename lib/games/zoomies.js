'use strict';
const { BaseGame, Limiter, shuffle } = require('./base');

const LEN = 1000, IMP = 7.2, LAMBDA = 1.45, VMAX = 58, AIR = 0.62, STUN = 0.95, RACES = 2;

class Zoomies extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    this.lanes = shuffle(this.roster);
    this.breed = {};
    const breeds = shuffle([...Array(14).keys()]);
    this.lanes.forEach((id, i) => { this.breed[id] = breeds[i % 14]; });
    this.race = 0;
    this.lim = {};
    for (const id of this.roster) this.lim[id] = new Limiter(14, 5);
    this.places = {};
    this.newRace();
  }
  newRace() {
    this.race++;
    this.obstacles = [];
    let x = 140 + Math.random() * 60;
    while (x < 910) { this.obstacles.push({ x: Math.round(x), k: (Math.random() * 3) | 0 }); x += 105 + Math.random() * 85; }
    this.dogs = this.lanes.map((id) => ({ id, x: 0, v: 0, air: 0, stun: 0, fin: 0, pend: 0, trips: 0, jumps: 0 }));
    this.finishOrder = [];
    this.frameN = 0;
    this.results = null;
    this.setSub('ready', 5);
  }
  tick(dt) {
    const now = Date.now();
    if (this.sub === 'ready' && now >= this.subEnds) { this.raceStart = now; this.setSub('race', 80); this.tv({ t: 'ev', k: 'go' }); return; }
    if (this.sub === 'raceEnd' && now >= this.subEnds) { if (this.race >= RACES) return this.end(); return this.newRace(); }
    if (this.sub !== 'race') return;
    for (const d of this.dogs) {
      if (d.fin) continue;
      if (d.stun > 0) { d.stun -= dt; d.v = 0; d.pend = 0; } else { d.v = Math.min(VMAX, d.v + d.pend * IMP); d.pend = 0; }
      d.v *= Math.exp(-LAMBDA * dt);
      d.air = Math.max(0, d.air - dt);
      let nx = d.x + d.v * dt;
      for (const o of this.obstacles) {
        if (d.x < o.x && nx >= o.x && d.air <= 0) {
          nx = o.x - 4; d.v = 0; d.stun = STUN; d.trips++;
          this.tv({ t: 'ev', k: 'trip', id: d.id });
          this.phone(d.id, { t: 'ev', k: 'trip' });
          break;
        }
      }
      d.x = Math.min(LEN, nx);
      if (d.x >= LEN) {
        d.fin = (now - this.raceStart) / 1000;
        this.finishOrder.push(d.id);
        const place = this.finishOrder.length;
        if (place === 1) this.subEnds = Math.min(this.subEnds, now + 15000);
        this.tv({ t: 'ev', k: 'finish', id: d.id, place, time: Math.round(d.fin * 10) / 10 });
        this.phone(d.id, { t: 'ev', k: 'finish', place });
        this.room.dirty = true;
      }
    }
    this.frameN++;
    this.tv({ t: 'g', k: 'f', d: this.dogs.map((d) => [Math.round(d.x * 10) / 10, d.air > 0 ? Math.round(d.air * 100) / 100 : 0, d.stun > 0 ? 1 : 0, Math.round(d.v)]) });
    if (this.frameN % 3 === 0) {
      for (const d of this.dogs) {
        const nxt = this.obstacles.find((o) => o.x > d.x);
        this.phone(d.id, { t: 'g', k: 'f', x: Math.round(d.x), v: Math.round(d.v), n: nxt ? Math.round(nxt.x - d.x) : -1, a: d.air > 0 ? 1 : 0, s: d.stun > 0 ? 1 : 0 });
      }
    }
    const allDone = this.dogs.every((d) => d.fin || !(this.player(d.id) && this.player(d.id).connected));
    if ((allDone && this.finishOrder.length) || now >= this.subEnds) this.endRace();
  }
  endRace() {
    const rest = this.dogs.filter((d) => !d.fin).sort((a, b) => b.x - a.x).map((d) => d.id);
    const order = [...this.finishOrder, ...rest];
    const n = order.length;
    const res = order.map((id, r) => {
      const d = this.dogs.find((q) => q.id === id);
      const pts = Math.round(350 * (n > 1 ? (n - 1 - r) / (n - 1) : 1)) + (d.fin ? 50 : 0) + (r === 0 ? 100 : 0);
      this.add(id, pts);
      this.places[id] = (this.places[id] || []).concat(r + 1);
      return { id, place: r + 1, time: d.fin ? Math.round(d.fin * 10) / 10 : null, pts, trips: d.trips };
    });
    this.results = res;
    this.tv({ t: 'ev', k: 'raceEnd' });
    this.setSub('raceEnd', 7);
  }
  input(p, m) {
    if (this.sub !== 'race') return;
    const d = this.dogs.find((q) => q.id === p.id);
    if (!d || d.fin) return;
    if (m.k === 'tap') d.pend += this.lim[p.id].take(Math.max(0, Math.min(10, m.n | 0)));
    else if (m.k === 'jump' && d.air <= 0 && d.stun <= 0) { d.air = AIR; d.jumps++; this.tv({ t: 'ev', k: 'jump', id: d.id }); }
  }
  tvState() {
    return { sub: this.sub, ends: this.subEnds, race: this.race, races: RACES, lanes: this.lanes, breed: this.breed, obstacles: this.obstacles, len: LEN, started: this.raceStart || 0, results: this.results, finished: this.finishOrder };
  }
  phoneState(p) {
    const place = this.finishOrder.indexOf(p.id);
    const r = this.results && this.results.find((q) => q.id === p.id);
    return { sub: this.sub, ends: this.subEnds, race: this.race, races: RACES, breed: this.breed[p.id], lane: this.lanes.indexOf(p.id), place: place >= 0 ? place + 1 : 0, result: r || null, len: LEN, obs: this.obstacles.map((o) => o.x) };
  }
  end() {
    const rows = this.roster.map((id) => ({ id, pts: this.pts[id], note: (this.places[id] || []).map((x) => `#${x}`).join(' · ') }));
    const top = rows.slice().sort((a, b) => b.pts - a.pts)[0];
    this.finish(rows, { headline: top ? `${this.name(top.id)}'s pup is the zoomiest` : '' });
  }
}
module.exports = Zoomies;
