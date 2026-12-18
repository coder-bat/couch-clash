'use strict';
const { BaseGame, Limiter, shuffle } = require('./base');

const LEN = 1000, IMP = 7.2, LAMBDA = 1.45, VMAX = 58, AIR = 0.62, STUN = 0.95, RACES = 2;
// Squirrel: the TV shows it, then everyone has to stop tapping. Taps in the window send your dog after it.
const SQ_WARN = 0.9, SQ_DUR = 2.2, CHASE = 1.6;
// taps already in flight when FREEZE! shows don't count as a chase
const SQ_GRACE = 250;
// a photo finish is replayed on the TV at 0.3x; the podium waits for it
const PHOTO_GAP = 0.3, REPLAY_MS = 7000;
// Bones float over the track (jump to grab). Three of them set off the zoomies: faster, and hurdles are cleared for you.
const BONES_FOR_ZOOM = 3, ZOOM = 2.4, ZOOM_VMAX = 80, ZOOM_FLOOR = 40;
// Mud: a patch of track that holds your speed down unless you jump through it.
const MUD_W = 30, MUD_V = 17;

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
    this.bones = [];
    let x = 140 + Math.random() * 60, lastMud = false;
    while (x < 910) {
      const mud = !lastMud && x > 220 && x < 860 && Math.random() < 0.22;
      if (mud) this.obstacles.push({ x: Math.round(x), k: 3, w: MUD_W });
      else {
        this.obstacles.push({ x: Math.round(x), k: (Math.random() * 3) | 0 });
        if (Math.random() < 0.45) this.bones.push({ x: Math.round(x) });
      }
      lastMud = mud;
      const gap = 105 + Math.random() * 85;
      if (Math.random() < 0.5 && x + gap < 960) this.bones.push({ x: Math.round(x + gap * (0.4 + Math.random() * 0.2)) });
      x += gap;
    }
    this.bones.sort((a, b) => a.x - b.x);
    this.dogs = this.lanes.map((id) => ({ id, x: 0, v: 0, air: 0, stun: 0, chase: 0, zoom: 0, mud: false, bones: 0, got: new Set(), fin: 0, pend: 0, trips: 0, jumps: 0, chases: 0, zooms: 0, still: false, sqHit: 0 }));
    this.photoAt = 0;
    // one or two squirrels per race, at moments the pack doesn't know about
    this.squirrels = [6 + Math.random() * 3];
    if (Math.random() < 0.6) this.squirrels.push(14 + Math.random() * 3);
    this.sq = null;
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
    this.squirrelTick(now);
    for (const d of this.dogs) {
      if (d.fin) continue;
      if (d.chase > 0) { d.chase -= dt; d.v = 0; d.pend = 0; }
      else if (d.stun > 0) { d.stun -= dt; d.v = 0; d.pend = 0; }
      else {
        const zoom = d.zoom > 0;
        d.v = Math.min(zoom ? ZOOM_VMAX : VMAX, d.v + d.pend * IMP * (zoom ? 1.4 : 1)); d.pend = 0;
        if (zoom) d.v = Math.max(d.v, ZOOM_FLOOR);
      }
      d.v *= Math.exp(-LAMBDA * dt);
      d.zoom = Math.max(0, d.zoom - dt);
      d.air = Math.max(0, d.air - dt);
      const inMud = d.air <= 0 && this.obstacles.some((o) => o.k === 3 && d.x >= o.x && d.x < o.x + o.w);
      if (inMud) d.v = Math.min(d.v, d.zoom > 0 ? MUD_V * 1.8 : MUD_V);
      if (inMud && !d.mud) { this.tv({ t: 'ev', k: 'mud', id: d.id }); this.phone(d.id, { t: 'ev', k: 'mud' }); }
      d.mud = inMud;
      let nx = d.x + d.v * dt;
      for (const o of this.obstacles) {
        if (o.k === 3) continue;
        if (d.x < o.x && nx >= o.x && d.air <= 0) {
          if (d.zoom > 0) { d.air = AIR; this.tv({ t: 'ev', k: 'jump', id: d.id }); continue; }
          nx = o.x - 4; d.v = 0; d.stun = STUN; d.trips++;
          this.tv({ t: 'ev', k: 'trip', id: d.id });
          this.phone(d.id, { t: 'ev', k: 'trip' });
          break;
        }
      }
      this.bones.forEach((b, bi) => {
        if (d.got.has(bi) || d.air <= 0 || !(d.x < b.x && nx >= b.x)) return;
        d.got.add(bi); this.addBone(d, bi);
      });
      d.x = Math.min(LEN, nx);
      if (d.x >= LEN) {
        d.fin = (now - this.raceStart) / 1000;
        this.finishOrder.push(d.id);
        const place = this.finishOrder.length;
        if (place === 1) this.subEnds = Math.min(this.subEnds, now + 15000);
        const first = place === 2 && this.dogs.find((q) => q.id === this.finishOrder[0]);
        const photo = first && d.fin - first.fin <= PHOTO_GAP ? 1 : 0;
        if (photo) this.photoAt = now;
        this.tv({ t: 'ev', k: 'finish', id: d.id, place, time: Math.round(d.fin * 10) / 10, photo });
        this.phone(d.id, { t: 'ev', k: 'finish', place });
        this.room.dirty = true;
      }
    }
    this.frameN++;
    // [x, air, stunned, speed, flags]; flags: 1 chasing, 2 zoomies, 4 in mud, then bones held << 3
    this.tv({ t: 'g', k: 'f', d: this.dogs.map((d) => [Math.round(d.x * 10) / 10, d.air > 0 ? Math.round(d.air * 100) / 100 : 0, d.stun > 0 ? 1 : 0, Math.round(d.v), (d.chase > 0 ? 1 : 0) | (d.zoom > 0 ? 2 : 0) | (d.mud ? 4 : 0) | (d.bones << 3)]) });
    if (this.frameN % 3 === 0) {
      // q (for bots only): 2 while the squirrel warning shows, 1 during the freeze
      const q = !this.sq || now >= this.sq.until ? 0 : now >= this.sq.from ? 1 : 2;
      for (const d of this.dogs) {
        const nxt = this.obstacles.find((o) => o.x > d.x && o.k !== 3);
        const bone = this.bones.find((b, bi) => b.x > d.x && !d.got.has(bi));
        this.phone(d.id, { t: 'g', k: 'f', x: Math.round(d.x), v: Math.round(d.v), n: nxt ? Math.round(nxt.x - d.x) : -1, a: d.air > 0 ? 1 : 0, s: d.stun > 0 || d.chase > 0 ? 1 : 0, c: d.chase > 0 ? 1 : 0, b: d.bones, z: d.zoom > 0 ? 1 : 0, m: d.mud ? 1 : 0, nb: bone ? Math.round(bone.x - d.x) : -1, q });
      }
    }
    const allDone = this.dogs.every((d) => d.fin || !(this.player(d.id) && this.player(d.id).connected));
    if ((allDone && this.finishOrder.length) || now >= this.subEnds) this.endRace();
  }
  squirrelTick(now) {
    const t = (now - this.raceStart) / 1000;
    if (!this.sq && this.squirrels.length && t >= this.squirrels[0]) {
      this.squirrels.shift();
      const lead = Math.max(...this.dogs.map((d) => d.x));
      if (lead > LEN - 120) return;
      this.sq = { at: now, from: now + SQ_WARN * 1000, until: now + (SQ_WARN + SQ_DUR) * 1000, n: (this.sqN = (this.sqN || 0) + 1) };
      for (const d of this.dogs) d.still = !d.fin && d.chase <= 0;
      this.tv({ t: 'ev', k: 'squirrel', warn: SQ_WARN, dur: SQ_DUR, n: this.sq.n });
      this.room.dirty = true;
    } else if (this.sq && now >= this.sq.until) {
      const good = this.dogs.filter((d) => d.still && !d.fin && d.chase <= 0 && this.player(d.id) && this.player(d.id).connected).map((d) => d.id);
      this.sq = null;
      this.tv({ t: 'ev', k: 'goodDog', ids: good });
      for (const d of this.dogs) if (good.includes(d.id)) { this.phone(d.id, { t: 'ev', k: 'goodDog' }); this.addBone(d); }
      this.room.dirty = true;
    }
  }
  // bi: which bone on the track was grabbed (none for a good-dog treat)
  addBone(d, bi = -1) {
    d.bones++;
    if (d.bones >= BONES_FOR_ZOOM) {
      d.bones = 0; d.zoom = ZOOM; d.zooms++;
      this.tv({ t: 'ev', k: 'zoom', id: d.id, b: bi }); this.phone(d.id, { t: 'ev', k: 'zoom' });
    } else { this.tv({ t: 'ev', k: 'bone', id: d.id, n: d.bones, b: bi }); this.phone(d.id, { t: 'ev', k: 'bone', n: d.bones }); }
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
      return { id, place: r + 1, time: d.fin ? Math.round(d.fin * 10) / 10 : null, pts, trips: d.trips, chases: d.chases, zooms: d.zooms };
    });
    this.results = res;
    const replay = this.photoAt ? Math.max(0, this.photoAt + REPLAY_MS - Date.now()) / 1000 : 0;
    this.tv({ t: 'ev', k: 'raceEnd', replay });
    this.setSub('raceEnd', 7 + replay);
  }
  input(p, m) {
    if (this.sub !== 'race') return;
    const d = this.dogs.find((q) => q.id === p.id);
    if (!d || d.fin) return;
    if (m.k === 'tap') {
      const n = this.lim[p.id].take(Math.max(0, Math.min(10, m.n | 0)));
      const now = Date.now();
      if (n > 0 && this.sq && now >= this.sq.from + SQ_GRACE && now < this.sq.until && d.chase <= 0 && d.sqHit !== this.sq.n) {
        d.still = false; d.chase = CHASE; d.sqHit = this.sq.n; d.chases++; d.pend = 0; d.v = 0; d.zoom = 0;
        this.tv({ t: 'ev', k: 'chase', id: d.id }); this.phone(d.id, { t: 'ev', k: 'chase' });
        return;
      }
      d.pend += n;
    } else if (m.k === 'jump' && d.air <= 0 && d.stun <= 0 && d.chase <= 0) { d.air = AIR; d.jumps++; this.tv({ t: 'ev', k: 'jump', id: d.id }); }
  }
  tvState() {
    return { sub: this.sub, ends: this.subEnds, race: this.race, races: RACES, lanes: this.lanes, breed: this.breed, obstacles: this.obstacles, bones: this.bones, len: LEN, started: this.raceStart || 0, results: this.results, finished: this.finishOrder, sq: this.sq ? { at: this.sq.at, from: this.sq.from, until: this.sq.until, n: this.sq.n } : null };
  }
  phoneState(p) {
    const place = this.finishOrder.indexOf(p.id);
    const r = this.results && this.results.find((q) => q.id === p.id);
    return { sub: this.sub, ends: this.subEnds, race: this.race, races: RACES, breed: this.breed[p.id], lane: this.lanes.indexOf(p.id), place: place >= 0 ? place + 1 : 0, result: r || null, len: LEN, obs: this.obstacles.filter((o) => o.k !== 3).map((o) => o.x), mud: this.obstacles.filter((o) => o.k === 3).map((o) => [o.x, o.w]), bones: this.bones.map((b) => b.x) };
  }
  end() {
    const rows = this.roster.map((id) => ({ id, pts: this.pts[id], note: (this.places[id] || []).map((x) => `#${x}`).join(' · ') }));
    const top = rows.slice().sort((a, b) => b.pts - a.pts)[0];
    this.finish(rows, { headline: top ? `${this.name(top.id)}'s pup is the zoomiest` : '' });
  }
}
module.exports = Zoomies;
