'use strict';
const { BaseGame, shuffle, pick } = require('./base');
const { SCRIBBLE_WORDS, stem, norm, lev } = require('../content');

const DRAW_SECS = 75, CHOOSE_SECS = 12, REVEAL_SECS = 6;

class Scribble extends BaseGame {
  constructor(room, roster) {
    super(room, roster);
    const n = this.roster.length;
    this.order = shuffle(this.roster).slice(0, n <= 6 ? n : 5);
    this.round = -1;
    this.used = new Set();
    this.strokes = [];
    this.lastGuess = {};
    this.drawCount = {};
    this.history = [];
    this.nextRound();
  }
  get rounds() { return this.order.length; }
  nextRound() {
    this.round++;
    if (this.round >= this.order.length) return this.end();
    this.drawer = this.order[this.round];
    const pool = shuffle(SCRIBBLE_WORDS.filter((w) => !this.used.has(w)));
    this.choices = pool.slice(0, 3);
    this.word = null;
    this.revealed = [];
    this.guessed = [];
    this.strokes = [];
    this.awayAt = 0;
    this.tv({ t: 'g', k: 'clear' });
    this.setSub('choose', CHOOSE_SECS);
  }
  choose(i) {
    if (this.sub !== 'choose') return;
    this.word = this.choices[Math.max(0, Math.min(2, i | 0))] || this.choices[0];
    this.used.add(this.word);
    this.wordStem = stem(this.word);
    this.drawStart = Date.now();
    this.setSub('draw', DRAW_SECS);
    this.tv({ t: 'ev', k: 'go' });
  }
  mask() {
    if (!this.word) return null;
    return [...this.word].map((ch, i) => (/[a-z]/i.test(ch) ? (this.revealed.includes(i) ? ch.toUpperCase() : '_') : ch)).join('');
  }
  revealLetter() {
    const idx = [...this.word].map((c, i) => (/[a-z]/i.test(c) && !this.revealed.includes(i) ? i : -1)).filter((i) => i >= 0);
    if (idx.length > 1) { this.revealed.push(pick(idx)); this.room.dirty = true; }
  }
  tick() {
    const now = Date.now();
    const drawer = this.player(this.drawer);
    if ((this.sub === 'choose' || this.sub === 'draw') && (!drawer || !drawer.connected)) {
      if (!this.awayAt) this.awayAt = now;
      if (now - this.awayAt > 8000) { this.skipped = true; return this.reveal(); }
    } else this.awayAt = 0;
    if (this.sub === 'choose' && now >= this.subEnds) this.choose((Math.random() * 3) | 0);
    else if (this.sub === 'draw') {
      const frac = (now - this.drawStart) / (DRAW_SECS * 1000);
      const letters = this.word.replace(/[^a-z]/gi, '').length;
      const want = letters <= 3 ? 0 : frac > 0.7 && letters >= 5 ? 2 : frac > 0.45 ? 1 : 0;
      while (this.revealed.length < want) { const before = this.revealed.length; this.revealLetter(); if (this.revealed.length === before) break; }
      if (now >= this.subEnds) this.reveal();
    } else if (this.sub === 'reveal' && now >= this.subEnds) this.nextRound();
  }
  reveal() {
    if (this.sub === 'reveal') return;
    if (!this.word) { this.word = this.choices[0]; this.used.add(this.word); }
    const guessers = this.roster.filter((id) => id !== this.drawer).length;
    if (!this.skipped && this.guessed.length && this.guessed.length >= guessers / 2) this.add(this.drawer, 60);
    this.history.push({ drawer: this.drawer, word: this.word, got: this.guessed.length });
    this.setSub('reveal', REVEAL_SECS);
    this.tv({ t: 'ev', k: 'reveal', word: this.word, got: this.guessed.length, skipped: !!this.skipped });
    this.skipped = false;
  }
  input(p, m) {
    const id = p.id;
    if (m.k === 'choose' && id === this.drawer) return this.choose(m.i);
    if (this.sub !== 'draw') return;
    if (id === this.drawer) {
      if (m.k === 'pts') {
        const sid = String(m.id).slice(0, 12);
        const c = Math.max(0, Math.min(9, m.c | 0));
        const w = Math.max(0, Math.min(3, m.w | 0));
        const raw = Array.isArray(m.pts) ? m.pts.slice(0, 400) : [];
        const pts = [];
        for (let i = 0; i + 1 < raw.length; i += 2) {
          const x = +raw[i], y = +raw[i + 1];
          if (Number.isFinite(x) && Number.isFinite(y)) pts.push(Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000, Math.round(Math.max(0, Math.min(1, y)) * 1000) / 1000);
        }
        if (!pts.length) return;
        let s = this.strokes.find((q) => q.id === sid);
        if (!s) { if (this.strokes.length > 2000) return; s = { id: sid, c, w, pts: [] }; this.strokes.push(s); }
        if (s.pts.length > 20000) return;
        s.pts.push(...pts);
        this.tv({ t: 'g', k: 'pts', id: sid, c: s.c, w: s.w, pts });
      } else if (m.k === 'undo') {
        const s = this.strokes.pop();
        if (s) this.tv({ t: 'g', k: 'undo', id: s.id });
      } else if (m.k === 'clear') {
        this.strokes = [];
        this.tv({ t: 'g', k: 'clear' });
      }
      return;
    }
    if (m.k !== 'guess' || this.guessed.includes(id) || !this.ids.has(id)) return;
    const now = Date.now();
    if (now - (this.lastGuess[id] || 0) < 500) return;
    this.lastGuess[id] = now;
    const text = String(m.text || '').slice(0, 32).trim();
    const n = norm(text);
    if (!n) return;
    const g = stem(text), w = this.wordStem;
    if (g === w) {
      const order = this.guessed.length;
      const frac = Math.max(0, (this.subEnds - now) / (DRAW_SECS * 1000));
      const pts = Math.round(20 + 130 * frac) + ([60, 40, 20][order] || 0);
      this.add(id, pts);
      this.add(this.drawer, 25);
      this.guessed.push(id);
      this.room.dirty = true;
      this.phone(id, { t: 'ev', k: 'correct', pts });
      this.tv({ t: 'ev', k: 'correct', id, pts, order });
      const guessers = this.roster.filter((x) => x !== this.drawer && this.player(x) && this.player(x).connected);
      if (guessers.every((x) => this.guessed.includes(x))) this.subEnds = Math.min(this.subEnds, now + 1500);
      return;
    }
    const allow = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0;
    const close = (allow && lev(g, w, allow) <= allow) || (g.length >= 3 && (w.includes(g) || g.includes(w)));
    if (close) { this.phone(id, { t: 'ev', k: 'close' }); return; }
    this.phone(id, { t: 'ev', k: 'wrong' });
    this.tv({ t: 'ev', k: 'guess', id, text });
  }
  tvSync() { return { t: 'g', k: 'sync', strokes: this.strokes }; }
  tvState() {
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, rounds: this.rounds, drawer: this.drawer,
      mask: this.sub === 'draw' ? this.mask() : null, len: this.word ? this.word.length : 0,
      guessed: this.guessed, word: this.sub === 'reveal' ? this.word : null, pts: this.pts,
    };
  }
  phoneState(p) {
    const base = { sub: this.sub, ends: this.subEnds, round: this.round, rounds: this.rounds, drawerName: this.name(this.drawer), pts: this.pts[p.id] || 0 };
    if (p.id === this.drawer) {
      return { ...base, role: 'drawer', choices: this.sub === 'choose' ? this.choices : null, word: this.word, got: this.guessed.length };
    }
    return { ...base, role: 'guesser', mask: this.sub === 'draw' ? this.mask() : null, got: this.guessed.includes(p.id), word: this.sub === 'reveal' ? this.word : null };
  }
  end() {
    const rows = this.roster.map((id) => {
      const drew = this.history.find((h) => h.drawer === id);
      return { id, pts: this.pts[id], note: drew ? `Drew "${drew.word}" · ${drew.got} got it` : '' };
    });
    const top = rows.slice().sort((a, b) => b.pts - a.pts)[0];
    this.finish(rows, { headline: top ? `${this.name(top.id)} has the sharpest eyes` : '' });
  }
}
module.exports = Scribble;
