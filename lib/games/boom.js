'use strict';
const { BaseGame, shuffle, rand, pick } = require('./base');
const { BOOK, CATEGORY_KEYS, checkAnswer } = require('../content');
const REVENGE_MAX = 2; // revenge bonuses per player per game
const AIM_SECS = 4; // time to pick who gets the bomb after a right answer

class Boom extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    this.alive = shuffle(this.roster);
    this.seats = this.alive.slice(); // ring order on the TV, so "pass left/right" means the same thing for everyone
    this.out = [];
    this.revenge = {};
    this.passes = {};
    for (const id of this.roster) { this.passes[id] = 0; this.revenge[id] = 0; }
    this.used = {};
    this.recentCats = [];
    this.round = 0;
    this.lastAns = {};
    this.lastReact = {};
    this.lastBoom = null;
    this.newRound();
  }
  newPrompt() {
    const avail = CATEGORY_KEYS.filter((k) => !this.recentCats.includes(k));
    const key = pick(avail.length ? avail : CATEGORY_KEYS);
    this.recentCats.push(key);
    if (this.recentCats.length > 12) this.recentCats.shift();
    return { cat: key, label: BOOK[key].label };
  }
  newRound() {
    this.round++;
    const n = this.alive.length;
    const nb = Math.min(n >= 9 ? 2 : 1, n - 1);
    const holders = shuffle(this.alive).slice(0, nb);
    let bid = 0;
    this.bombs = holders.map((h) => ({
      id: ++bid + this.round * 10, holder: h, from: null, prompt: this.newPrompt(), swapped: false,
      fuse: n <= 4 ? rand(11, 19) : rand(14, 24),
    }));
    this.setSub('ready', 4);
  }
  tick(dt) {
    const now = Date.now();
    if (this.sub === 'ready' && now >= this.subEnds) { this.setSub('live', 0); this.tv({ t: 'ev', k: 'go' }); return; }
    if (this.sub === 'roundEnd' && now >= this.subEnds) { if (this.alive.length <= 1) return this.end(); return this.newRound(); }
    if (this.sub !== 'live') return;
    for (const b of this.bombs.slice()) {
      if (b.aim) { if (now >= b.aim.ends) this.throwTo(b, this.target(b.holder, b)); continue; } // fuse holds while you aim
      b.fuse -= dt;
      const danger = b.fuse < 4.5;
      if (danger !== !!b.danger) { b.danger = danger; this.room.dirty = true; }
      if (b.fuse <= 0) this.explode(b);
    }
  }
  explode(b) {
    const v = b.holder;
    this.alive = this.alive.filter((id) => id !== v);
    this.out.push(v);
    this.bombs = this.bombs.filter((x) => x !== b);
    this.lastBoom = { id: v, label: b.prompt.label };
    this.tv({ t: 'ev', k: 'boom', id: v, bomb: b.id });
    this.phone(v, { t: 'ev', k: 'boom' });
    this.room.dirty = true;
    if (this.alive.length <= 1) { this.bombs = []; }
    if (!this.bombs.length) this.setSub('roundEnd', 4.5);
  }
  candidates(from) { return this.alive.filter((id) => id !== from && !this.bombs.some((x) => x.holder === id)); }
  // Used when the aim timer runs out: someone random, preferring not to bounce it straight back.
  target(from, b) {
    let c = this.candidates(from);
    if (c.length > 1 && b.from) c = c.filter((id) => id !== b.from);
    const conn = c.filter((id) => this.player(id) && this.player(id).connected);
    return pick(conn.length ? conn : c);
  }
  // Nearest live neighbours around the ring, either way, for the phone's left/right buttons.
  neighbours(id) {
    const ring = this.seats.filter((x) => this.alive.includes(x));
    const i = ring.indexOf(id), c = new Set(this.candidates(id));
    const walk = (dir) => { for (let k = 1; k < ring.length; k++) { const x = ring[(i + dir * k + ring.length * k) % ring.length]; if (c.has(x)) return x; } return null; };
    return { l: walk(-1), r: walk(1) };
  }
  throwTo(b, to) {
    const from = b.holder;
    b.aim = null;
    if (!to || !this.alive.includes(to) || to === from) return;
    // Throwing it straight back is revenge, but not a revenge of a revenge, and only twice a game, so
    // two players can't farm points by batting the bomb back and forth.
    const revenge = !!b.from && to === b.from && !b.rev && this.revenge[from] < REVENGE_MAX && this.candidates(from).length > 1;
    if (revenge) { this.revenge[from]++; this.add(from, 60); }
    b.rev = revenge; b.from = from; b.holder = to; b.prompt = this.newPrompt(); b.swapped = false;
    this.tv({ t: 'ev', k: 'throw', from, to, bomb: b.id, revenge });
    this.phone(to, { t: 'ev', k: 'incoming', from: this.name(from), revenge });
    this.phone(from, { t: 'ev', k: 'thrown', to: this.name(to), revenge });
    this.room.dirty = true;
  }
  input(p, m) {
    const id = p.id;
    if (!this.ids.has(id)) return;
    const now = Date.now();
    if (m.k === 'react') {
      if (now - (this.lastReact[id] || 0) < 700) return;
      this.lastReact[id] = now;
      this.tv({ t: 'ev', k: 'react', id, r: Math.max(0, Math.min(5, m.r | 0)) });
      return;
    }
    if (this.sub !== 'live') return;
    const b = this.bombs.find((x) => x.holder === id);
    if (!b) return;
    if (b.aim) {
      if (m.k !== 'throw') return;
      const to = String(m.to || '');
      if (this.candidates(id).includes(to)) this.throwTo(b, to);
      return;
    }
    if (m.k === 'swap') {
      if (b.swapped) return;
      b.swapped = true; b.prompt = this.newPrompt(); this.room.dirty = true;
      this.tv({ t: 'ev', k: 'swap', id });
      return;
    }
    if (m.k !== 'answer') return;
    if (now - (this.lastAns[id] || 0) < 350) return;
    this.lastAns[id] = now;
    const text = String(m.text || '').slice(0, 30).trim();
    if (!text) return;
    const canon = checkAnswer(b.prompt.cat, text);
    if (!canon) { this.phone(id, { t: 'ev', k: 'nope', why: 'book' }); this.tv({ t: 'ev', k: 'nope', id }); return; }
    const used = (this.used[b.prompt.cat] = this.used[b.prompt.cat] || new Set());
    if (used.has(canon)) { this.phone(id, { t: 'ev', k: 'nope', why: 'used' }); return; }
    used.add(canon);
    const cands = this.candidates(id);
    if (!cands.length) return;
    this.passes[id]++;
    this.tv({ t: 'ev', k: 'pass', from: id, answer: canon, bomb: b.id });
    this.phone(id, { t: 'ev', k: 'passed', answer: canon });
    // Right answer: now you choose who gets it. Only one option means no choice to make.
    if (cands.length === 1) { this.throwTo(b, cands[0]); return; }
    b.aim = { ends: now + AIM_SECS * 1000 };
    this.tv({ t: 'ev', k: 'aim', id, bomb: b.id });
    this.room.dirty = true;
  }
  tvState() {
    return { sub: this.sub, ends: this.subEnds, round: this.round, alive: this.alive, out: this.out, seats: this.seats, bombs: this.bombs.map((b) => ({ id: b.id, holder: b.holder, label: b.prompt.label, danger: !!b.danger, aim: b.aim ? b.aim.ends : 0, from: b.from })), last: this.lastBoom };
  }
  phoneState(p) {
    const b = this.bombs.find((x) => x.holder === p.id);
    const alive = this.alive.includes(p.id);
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, alive, aliveCount: this.alive.length,
      holding: b && this.sub === 'live' ? { label: b.prompt.label, swapped: b.swapped, danger: !!b.danger, aim: b.aim ? this.aimState(p.id, b) : null } : null,
      holders: this.bombs.map((x) => this.name(x.holder)),
      place: alive ? 0 : this.roster.length - this.out.indexOf(p.id),
      winner: this.sub === 'roundEnd' && this.alive.length === 1 ? this.name(this.alive[0]) : null,
    };
  }
  aimState(id, b) {
    const card = (x) => { const q = this.player(x) || {}; return x ? { id: x, name: q.name, avatar: q.avatar, color: q.color } : null; };
    const n = this.neighbours(id);
    return { ends: b.aim.ends, l: card(n.l), r: card(n.r), all: this.seats.filter((x) => this.candidates(id).includes(x)).map(card), back: b.from && this.candidates(id).includes(b.from) ? b.from : null };
  }
  end() {
    const order = [...this.alive, ...this.out.slice().reverse()];
    const n = order.length;
    order.forEach((id, r) => {
      this.add(id, Math.round(800 * (n > 1 ? (n - 1 - r) / (n - 1) : 1)) + (r === 0 ? 200 : 0) + Math.min(150, this.passes[id] * 15));
    });
    const rows = order.map((id, r) => ({ id, pts: this.pts[id], note: `${r === 0 ? 'Last one standing' : ordinal(r + 1) + ' place'} · ${this.passes[id]} passes${this.revenge[id] ? ` · ${this.revenge[id]} revenge` : ''}` }));
    this.finish(rows, { headline: order[0] ? `${this.name(order[0])} survived the blast` : '' });
  }
}
function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
module.exports = Boom;
