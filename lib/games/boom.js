'use strict';
const { BaseGame, shuffle, rand, pick } = require('./base');
const { BOOK, CATEGORY_KEYS, checkAnswer } = require('../content');

class Boom extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    this.alive = shuffle(this.roster);
    this.out = [];
    this.passes = {};
    for (const id of this.roster) this.passes[id] = 0;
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
  target(from, b) {
    let c = this.alive.filter((id) => id !== from && !this.bombs.some((x) => x.holder === id));
    if (c.length > 1 && b.from) c = c.filter((id) => id !== b.from) ;
    const conn = c.filter((id) => this.player(id) && this.player(id).connected);
    return pick(conn.length ? conn : c);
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
    const to = this.target(id, b);
    if (!to) return;
    this.passes[id]++;
    b.from = id; b.holder = to; b.prompt = this.newPrompt(); b.swapped = false;
    this.tv({ t: 'ev', k: 'pass', from: id, to, answer: canon, bomb: b.id });
    this.phone(id, { t: 'ev', k: 'passed', answer: canon });
    this.phone(to, { t: 'ev', k: 'incoming', from: this.name(id) });
    this.room.dirty = true;
  }
  tvState() {
    return { sub: this.sub, ends: this.subEnds, round: this.round, alive: this.alive, out: this.out, bombs: this.bombs.map((b) => ({ id: b.id, holder: b.holder, label: b.prompt.label, danger: !!b.danger })), last: this.lastBoom };
  }
  phoneState(p) {
    const b = this.bombs.find((x) => x.holder === p.id);
    const alive = this.alive.includes(p.id);
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, alive, aliveCount: this.alive.length,
      holding: b && this.sub === 'live' ? { label: b.prompt.label, swapped: b.swapped, danger: !!b.danger } : null,
      holders: this.bombs.map((x) => this.name(x.holder)),
      place: alive ? 0 : this.roster.length - this.out.indexOf(p.id),
      winner: this.sub === 'roundEnd' && this.alive.length === 1 ? this.name(this.alive[0]) : null,
    };
  }
  end() {
    const order = [...this.alive, ...this.out.slice().reverse()];
    const n = order.length;
    order.forEach((id, r) => {
      this.add(id, Math.round(800 * (n > 1 ? (n - 1 - r) / (n - 1) : 1)) + (r === 0 ? 200 : 0) + Math.min(150, this.passes[id] * 15));
    });
    const rows = order.map((id, r) => ({ id, pts: this.pts[id], note: `${r === 0 ? 'Last one standing' : ordinal(r + 1) + ' place'} · ${this.passes[id]} passes` }));
    this.finish(rows, { headline: order[0] ? `${this.name(order[0])} survived the blast` : '' });
  }
}
function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
module.exports = Boom;
