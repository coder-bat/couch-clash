'use strict';
const { BaseGame, shuffle, pick } = require('./base');
const { SCRIBBLE_WORDS, stem, norm, lev } = require('../content');

const DRAW_SECS = 75, CHOOSE_SECS = 12, REVEAL_SECS = 6;
// Fake Artist final round (4+ players): everyone adds one line to a shared drawing, one of them
// doesn't know the word, then the room votes on who was faking it.
const FAKE_INTRO_SECS = 10, TURN_WAIT_SECS = 8, STROKE_SECS = 8, VOTE_SECS = 20, GUESS_SECS = 12;
const FAKE_DRUM_MS = 3200, FAKE_ACCUSE_MS = 2800, FAKE_UNMASK_MS = 3200, FAKE_DONE_MS = 6000;
const FAKE_MAX_DRAWERS = 10;
const FAKE_PTS = { escaped: 300, guessed: 200, spotted: 100, drew: 40 };
const STAGES = ['drum', 'accused', 'unmask', 'guess', 'done'];
const LETTER = /[\p{L}\p{N}]/u;

// Phone stroke points arrive as a flat [x, y, x, y, ...] list. Keep only finite pairs, clamped to 0..1.
function cleanPts(m, max = 400) {
  const raw = Array.isArray(m.pts) ? m.pts.slice(0, max) : [];
  const pts = [];
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const x = +raw[i], y = +raw[i + 1];
    if (Number.isFinite(x) && Number.isFinite(y)) pts.push(Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000, Math.round(Math.max(0, Math.min(1, y)) * 1000) / 1000);
  }
  return pts;
}
const idOf = (v) => String(v == null ? '' : v).slice(0, 40);

// Remix twists (a second Scribble Showdown in one night).
const SPEED_DRAW_SECS = 40, SPEED_CHOOSE_SECS = 8;
const CRAYON = 0; // one crayon: every line comes out in the first ink (black)
class Scribble extends BaseGame {
  static REMIXES = [
    { id: 'speed', name: 'SPEED ROUND', line: '40 seconds a drawing. Scribble fast, shout faster' },
    { id: 'crayon', name: 'ONE CRAYON', line: 'Artists get one black crayon. No colours, no excuses' },
  ];
  constructor(room, roster, opts) {
    super(room, roster, opts);
    this.drawSecs = this.remix === 'speed' ? SPEED_DRAW_SECS : DRAW_SECS;
    this.chooseSecs = this.remix === 'speed' ? SPEED_CHOOSE_SECS : CHOOSE_SECS;
    const n = this.roster.length;
    this.fakeOn = n >= 4;
    // With a Fake Artist finale one normal round makes way for it, so the game stays about as long.
    const normal = this.fakeOn ? (n <= 6 ? n - 1 : 4) : n <= 6 ? n : 5;
    this.order = shuffle(this.roster).slice(0, normal);
    this.round = -1;
    this.used = new Set();
    this.strokes = [];
    this.lastGuess = {};
    this.drawCount = {};
    this.history = [];
    this.called = [];
    this.fk = null;
    this.nextRound();
  }
  get rounds() { return this.order.length + (this.fakeOn ? 1 : 0); }
  // House words come from the lobby (Part D fills room.house). Read defensively: any junk is dropped.
  houseWords() {
    const list = (this.room.house && Array.isArray(this.room.house.words) && this.room.house.words) || [];
    const seen = new Set([...this.used].map((w) => stem(w)));
    const out = [];
    for (const raw of list.slice(0, 80)) {
      if (typeof raw !== 'string') continue;
      const w = raw.replace(/\s+/g, ' ').trim().slice(0, 24).trim();
      const st = stem(w);
      if (!st || !LETTER.test(w) || seen.has(st)) continue;
      seen.add(st); out.push(w);
    }
    return out;
  }
  builtinPool() {
    const usedStems = new Set([...this.used].map((w) => stem(w)));
    return shuffle(SCRIBBLE_WORDS.filter((w) => !usedStems.has(stem(w))));
  }
  nextRound() {
    this.round++;
    if (this.round >= this.order.length) return this.fakeOn ? this.startFake() : this.end();
    this.drawer = this.order[this.round];
    const pool = this.builtinPool();
    this.choices = pool.slice(0, 3);
    this.houseIdx = -1;
    const house = this.houseWords();
    if (house.length) {
      // One of the three is a word the room typed in the lobby.
      const hw = pick(house), hs = stem(hw);
      const rest = pool.filter((w) => stem(w) !== hs).slice(0, 2);
      this.houseIdx = (Math.random() * 3) | 0;
      rest.splice(this.houseIdx, 0, hw);
      this.choices = rest;
    }
    this.word = null;
    this.wordHouse = false;
    this.revealed = [];
    this.guessed = [];
    this.called = [];
    this.strokes = [];
    this.awayAt = 0;
    this.tv({ t: 'g', k: 'clear' });
    this.setSub('choose', this.chooseSecs);
  }
  choose(i) {
    if (this.sub !== 'choose') return;
    const idx = Math.max(0, Math.min(this.choices.length - 1, i | 0));
    this.word = this.choices[idx] || this.choices[0];
    this.wordHouse = idx === this.houseIdx;
    this.used.add(this.word);
    this.wordStem = stem(this.word);
    this.drawStart = Date.now();
    this.setSub('draw', this.drawSecs);
    this.tv({ t: 'ev', k: 'go' });
  }
  maskOf(word, revealed = []) {
    if (!word) return null;
    return [...word].map((ch, i) => (LETTER.test(ch) ? (revealed.includes(i) ? ch.toUpperCase() : '_') : ch)).join('');
  }
  mask() { return this.maskOf(this.word, this.revealed); }
  revealLetter() {
    const idx = [...this.word].map((c, i) => (LETTER.test(c) && !this.revealed.includes(i) ? i : -1)).filter((i) => i >= 0);
    if (idx.length > 1) { this.revealed.push(pick(idx)); this.room.dirty = true; }
  }
  tick() {
    if (this.fk) return this.fakeTick();
    const now = Date.now();
    const drawer = this.player(this.drawer);
    if ((this.sub === 'choose' || this.sub === 'draw') && (!drawer || !drawer.connected)) {
      if (!this.awayAt) this.awayAt = now;
      if (now - this.awayAt > 8000) { this.skipped = true; return this.reveal(); }
    } else this.awayAt = 0;
    if (this.sub === 'choose' && now >= this.subEnds) this.choose((Math.random() * 3) | 0);
    else if (this.sub === 'draw') {
      const frac = (now - this.drawStart) / (this.drawSecs * 1000);
      const letters = [...this.word].filter((c) => LETTER.test(c)).length;
      const want = letters <= 3 ? 0 : frac > 0.7 && letters >= 5 ? 2 : frac > 0.45 ? 1 : 0;
      while (this.revealed.length < want) { const before = this.revealed.length; this.revealLetter(); if (this.revealed.length === before) break; }
      if (now >= this.subEnds) this.reveal();
    } else if (this.sub === 'reveal' && now >= this.subEnds) this.nextRound();
  }
  reveal() {
    if (this.sub === 'reveal') return;
    if (!this.word) { this.word = this.choices[0]; this.wordHouse = this.houseIdx === 0; this.used.add(this.word); }
    const guessers = this.roster.filter((id) => id !== this.drawer).length;
    if (!this.skipped && this.guessed.length && this.guessed.length >= guessers / 2) this.add(this.drawer, 60);
    this.history.push({ drawer: this.drawer, word: this.word, got: this.guessed.length });
    this.setSub('reveal', REVEAL_SECS);
    this.tv({ t: 'ev', k: 'reveal', word: this.word, got: this.guessed.length, skipped: !!this.skipped, house: this.wordHouse });
    this.skipped = false;
  }
  // A correct guess, typed or shouted. `by` is the drawer's id when they heard it and tapped the guesser.
  award(id, by) {
    const now = Date.now();
    const order = this.guessed.length;
    const frac = Math.max(0, (this.subEnds - now) / (this.drawSecs * 1000));
    const pts = Math.round(20 + 130 * frac) + ([60, 40, 20][order] || 0);
    this.add(id, pts);
    this.add(this.drawer, 25);
    this.guessed.push(id);
    if (by) this.called.push(id);
    this.room.dirty = true;
    this.phone(id, { t: 'ev', k: 'correct', pts, ...(by ? { called: this.name(by) } : {}) });
    this.tv({ t: 'ev', k: 'correct', id, pts, order, ...(by ? { by } : {}) });
    const guessers = this.roster.filter((x) => x !== this.drawer && this.player(x) && this.player(x).connected);
    if (guessers.every((x) => this.guessed.includes(x))) this.subEnds = Math.min(this.subEnds, now + 1500);
  }
  input(p, m) {
    const id = p.id;
    if (!m || typeof m !== 'object') return;
    if (this.fk) return this.fakeInput(p, m);
    if (m.k === 'choose' && id === this.drawer) return this.choose(m.i);
    if (this.sub !== 'draw') return;
    if (id === this.drawer) {
      if (m.k === 'pts') {
        const sid = String(m.id).slice(0, 12);
        const c = this.remix === 'crayon' ? CRAYON : Math.max(0, Math.min(9, m.c | 0));
        const w = Math.max(0, Math.min(3, m.w | 0));
        const pts = cleanPts(m);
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
      } else if (m.k === 'call') {
        // Shout it: the drawer heard someone say the word out loud and taps their face.
        const who = idOf(m.id);
        if (who === this.drawer || !this.ids.has(who) || this.guessed.includes(who)) return;
        this.award(who, id);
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
    if (g === w) return this.award(id);
    const allow = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0;
    const close = (allow && lev(g, w, allow) <= allow) || (g.length >= 3 && (w.includes(g) || g.includes(w)));
    if (close) { this.phone(id, { t: 'ev', k: 'close' }); return; }
    this.phone(id, { t: 'ev', k: 'wrong' });
    this.tv({ t: 'ev', k: 'guess', id, text });
  }

  // ---------------------------------------------------------------- FAKE ARTIST
  startFake() {
    const live = this.roster.filter((id) => this.player(id) && this.player(id).connected);
    if (live.length < 3) return this.end();
    const faker = pick(live);
    // Up to 10 drawers, the faker always among them. Two laps for small rooms, one for big ones.
    const others = shuffle(live.filter((id) => id !== faker)).slice(0, FAKE_MAX_DRAWERS - 1);
    const drawers = shuffle([faker, ...others]);
    if (drawers[0] === faker) drawers.push(drawers.shift()); // the faker never has to go first
    const laps = live.length > 6 ? 1 : 2;
    const turns = [];
    for (let l = 0; l < laps; l++) turns.push(...drawers);
    const house = this.houseWords();
    let word, isHouse = false;
    if (house.length && Math.random() < 0.4) { word = pick(house); isHouse = true; }
    else word = this.builtinPool()[0] || pick(SCRIBBLE_WORDS);
    this.used.add(word);
    const ws = stem(word);
    // Decoys share the word's letter pattern where possible (then its length), so the mask on the faker's
    // guess screen can't give the answer away. House words join only when the word is one, so a house word doesn't stand out
    // and an unused house word isn't spoiled for a later Scribble.
    const mk = this.maskOf(word), len = mk.replace(/[^_]/g, '').length;
    const seenD = new Set([ws]), cands = [];
    for (const w of [...(isHouse ? house : []), ...this.builtinPool(), ...SCRIBBLE_WORDS]) { const st = stem(w); if (st && !seenD.has(st)) { seenD.add(st); cands.push(w); } }
    const score = (w) => { const m = this.maskOf(w); if (m === mk) return 0; const l = m.replace(/[^_]/g, '').length; return l === len ? 1 : 2 + Math.abs(l - len); };
    const decoys = cands.map((w) => [score(w), Math.random(), w]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 3).map((x) => x[2]);
    this.drawer = null;
    this.word = null;
    this.strokes = [];
    this.fk = {
      faker, drawers, turns, laps, word, house: isHouse, mask: this.maskOf(word), options: shuffle([word, ...decoys]),
      turn: -1, turnId: null, started: 0, status: [], strokes: [], votes: {}, stage: '', stageEnds: 0,
      accused: null, tie: false, caught: false, tally: {}, pick: -1, right: false, outcome: '', awards: null, why: {}, lastSync: {}, goneAt: 0,
    };
    this.tv({ t: 'g', k: 'clear' });
    this.setSub('fakeIntro', FAKE_INTRO_SECS);
    this.tv({ t: 'ev', k: 'fake' });
    for (const id of this.roster) this.cue(id, id === faker ? 'bad' : 'soon');
  }
  nextTurn() {
    const f = this.fk;
    f.turn++;
    if (f.turn >= f.turns.length) return this.startVote();
    f.turnId = f.turns[f.turn];
    f.started = 0;
    const p = this.player(f.turnId);
    if (!p || !p.connected) { f.status[f.turn] = 'skip'; return this.nextTurn(); }
    this.setSub('strokes', TURN_WAIT_SECS);
    this.cue(f.turnId, 'now');
    const next = f.turns[f.turn + 1];
    if (next && next !== f.turnId) this.cue(next, 'soon');
    this.tv({ t: 'ev', k: 'fturn', id: f.turnId, turn: f.turn });
  }
  endTurn(how) {
    const f = this.fk;
    if (this.sub !== 'strokes' || f.status[f.turn]) return;
    f.status[f.turn] = how;
    if (how === 'skip') this.tv({ t: 'ev', k: 'fskip', id: f.turnId });
    this.phone(f.turnId, { t: 'ev', k: 'fline', how });
    this.nextTurn();
  }
  startVote() {
    this.fk.turnId = null;
    this.setSub('vote', VOTE_SECS);
    this.tv({ t: 'ev', k: 'fvote' });
    this.cueAll(this.voters(), 'now');
  }
  voters() { return this.roster.filter((id) => this.player(id) && this.player(id).connected); }
  startReveal() {
    const f = this.fk;
    const tally = {};
    for (const to of Object.values(f.votes)) tally[to] = (tally[to] || 0) + 1;
    f.tally = tally;
    const max = Math.max(0, ...Object.values(tally));
    const top = Object.keys(tally).filter((id) => tally[id] === max);
    f.tie = max > 0 && top.length > 1;
    f.accused = max > 0 && top.length === 1 ? top[0] : null;
    f.caught = f.accused === f.faker; // only the unique top vote counts as caught
    this.sub = 'fakeReveal';
    this.stage('drum', FAKE_DRUM_MS);
    this.tv({ t: 'ev', k: 'fdrum' });
  }
  stage(name, ms) {
    const f = this.fk;
    f.stage = name; f.stageEnds = Date.now() + ms;
    this.subEnds = f.stageEnds;
    this.room.dirty = true;
  }
  fakeTick() {
    const f = this.fk, now = Date.now();
    if (this.sub === 'fakeIntro') { if (now >= this.subEnds) this.nextTurn(); return; }
    if (this.sub === 'strokes') {
      const p = this.player(f.turnId);
      if (!p || !p.connected || now >= this.subEnds) this.endTurn(f.started ? 'done' : 'skip'); // a leaver keeps the line they drew
      return;
    }
    if (this.sub === 'vote') {
      const vs = this.voters();
      if (vs.length && vs.every((id) => f.votes[id]) && this.subEnds - now > 1500) { this.subEnds = now + 1500; this.room.dirty = true; }
      if (now >= this.subEnds) this.startReveal();
      return;
    }
    if (this.sub !== 'fakeReveal') return;
    if (f.stage === 'guess') {
      const fp = this.player(f.faker);
      if (!fp || !fp.connected) { if (!f.goneAt) f.goneAt = now; if (now - f.goneAt > 2000) return this.fakeGuess(-1); } else f.goneAt = 0;
    }
    if (now < f.stageEnds) return;
    if (f.stage === 'drum') { this.stage('accused', FAKE_ACCUSE_MS); this.tv({ t: 'ev', k: 'faccused', id: f.accused, tie: f.tie }); }
    else if (f.stage === 'accused') { this.stage('unmask', FAKE_UNMASK_MS); this.tv({ t: 'ev', k: 'funmask', id: f.faker, caught: f.caught }); this.cue(f.faker, f.caught ? 'bad' : 'good'); }
    else if (f.stage === 'unmask') {
      if (f.caught) { this.stage('guess', GUESS_SECS * 1000); this.cue(f.faker, 'now'); this.tv({ t: 'ev', k: 'fguess' }); }
      else this.fakeScore();
    } else if (f.stage === 'guess') this.fakeGuess(-1);
    else if (f.stage === 'done') this.end();
  }
  fakeGuess(i) {
    const f = this.fk;
    if (this.sub !== 'fakeReveal' || f.stage !== 'guess') return;
    f.pick = i >= 0 && i < f.options.length ? i : -1;
    f.right = f.pick >= 0 && f.options[f.pick] === f.word;
    this.tv({ t: 'ev', k: 'fpicked', i: f.pick, right: f.right });
    this.fakeScore();
  }
  fakeScore() {
    const f = this.fk;
    f.awards = {};
    const give = (id, n, why) => { this.add(id, n); f.awards[id] = (f.awards[id] || 0) + n; if (why) f.why[id] = why; };
    if (!f.caught) { f.outcome = 'escaped'; give(f.faker, FAKE_PTS.escaped, 'escaped'); }
    else if (f.right) { f.outcome = 'guessed'; give(f.faker, FAKE_PTS.guessed, 'guessed'); }
    else {
      f.outcome = 'busted';
      for (const [voter, to] of Object.entries(f.votes)) if (to === f.faker && voter !== f.faker) give(voter, FAKE_PTS.spotted, 'spotted');
      const drew = new Set(f.turns.filter((id, i) => f.status[i] === 'done' && id !== f.faker));
      for (const id of drew) give(id, FAKE_PTS.drew);
    }
    this.stage('done', FAKE_DONE_MS);
    this.tv({ t: 'ev', k: 'fdone', outcome: f.outcome });
    for (const id of Object.keys(f.awards)) this.phone(id, { t: 'ev', k: 'fwon', pts: f.awards[id] });
  }
  fakeInput(p, m) {
    const f = this.fk, id = p.id;
    if (m.k === 'fpts' || m.k === 'fend') {
      if (this.sub !== 'strokes' || id !== f.turnId || f.status[f.turn]) return;
      if (m.k === 'fend') { if (f.started) this.endTurn('done'); return; }
      const pts = cleanPts(m);
      if (!pts.length) return;
      let s = f.strokes[f.strokes.length - 1];
      if (!f.started || !s || s.turn !== f.turn) {
        f.started = Date.now();
        this.subEnds = f.started + STROKE_SECS * 1000; // one stroke, at most 8 seconds of it
        this.room.dirty = true;
        s = { id: 'f' + f.turn, turn: f.turn, by: id, c: (this.player(id) || {}).color | 0, pts: [] };
        f.strokes.push(s);
        this.tv({ t: 'ev', k: 'fstart', id });
      }
      if (s.pts.length > 4000) return;
      s.pts.push(...pts);
      this.tv({ t: 'g', k: 'fpts', id: s.id, c: s.c, pts });
    } else if (m.k === 'fsync') {
      const now = Date.now();
      if (now - (f.lastSync[id] || 0) < 500) return;
      f.lastSync[id] = now;
      this.phone(id, { t: 'g', k: 'fsync', strokes: f.strokes });
    } else if (m.k === 'vote') {
      if (this.sub !== 'vote') return;
      const to = idOf(m.id);
      if (to === id || !f.drawers.includes(to)) return;
      const first = !f.votes[id];
      f.votes[id] = to;
      this.room.dirty = true;
      if (first) this.tv({ t: 'ev', k: 'fvoted', id });
    } else if (m.k === 'fpick') {
      if (id !== f.faker || this.sub !== 'fakeReveal' || f.stage !== 'guess') return;
      this.fakeGuess(Math.max(0, Math.min(f.options.length - 1, m.i | 0)));
    }
  }
  fakeTv() {
    const f = this.fk, shown = this.sub === 'fakeReveal';
    const at = shown ? STAGES.indexOf(f.stage) : -1, after = (s) => at >= STAGES.indexOf(s);
    return {
      drawers: f.drawers, turns: f.turns, laps: f.laps, turn: f.turn, turnId: f.turnId, started: !!f.started, status: f.status,
      mask: f.mask, voters: this.voters(), voted: Object.keys(f.votes), stage: shown ? f.stage : '',
      accused: after('accused') ? f.accused : null, tie: after('accused') ? f.tie : false,
      tally: after('accused') ? f.tally : null, votes: after('accused') ? f.votes : null,
      faker: after('unmask') ? f.faker : null, caught: after('unmask') ? f.caught : null,
      options: after('guess') && f.caught ? f.options : null, pick: f.pick, right: f.right,
      word: after('done') ? f.word : null, house: after('done') ? f.house : false,
      outcome: after('done') ? f.outcome : '', awards: after('done') ? f.awards : null,
    };
  }
  fakePhone(p) {
    const f = this.fk, id = p.id;
    const faker = id === f.faker, shown = this.sub === 'fakeReveal';
    const from = Math.max(0, f.turn), mine = f.turns.indexOf(id, from);
    const s = {
      fake: true, role: faker ? 'faker' : 'artist', word: faker ? null : f.word, mask: f.mask, house: faker ? false : f.house,
      drew: f.drawers.includes(id), myTurn: this.sub === 'strokes' && f.turnId === id, done: !!f.status[f.turn], started: !!f.started,
      turnName: f.turnId ? this.name(f.turnId) : '', upIn: mine >= 0 && this.sub === 'strokes' ? mine - from : -1,
      vk: this.sub === 'strokes' ? (f.turnId === id ? 'me' + f.turn : 'w') : shown ? f.stage : '',
    };
    if (this.sub === 'vote') {
      s.cands = f.drawers.filter((d) => d !== id).map((d) => { const q = this.player(d) || {}; return { id: d, name: q.name || '???', avatar: q.avatar | 0, color: q.color | 0 }; });
      s.myVote = f.votes[id] || null;
    }
    if (shown) {
      s.stage = f.stage;
      if (f.stage !== 'drum') { s.accused = f.accused ? this.name(f.accused) : null; s.tie = f.tie; s.accusedMe = f.accused === id; }
      if (['unmask', 'guess', 'done'].includes(f.stage)) { s.fakerName = this.name(f.faker); s.caught = f.caught; }
      if (f.stage === 'guess' && faker) s.options = f.options;
      if (f.stage === 'done') { s.outcome = f.outcome; s.won = (f.awards && f.awards[id]) || 0; s.word = f.word; s.house = f.house; s.right = f.right; }
    }
    return s;
  }
  tvSync() { return this.fk ? { t: 'g', k: 'fsync', strokes: this.fk.strokes } : { t: 'g', k: 'sync', strokes: this.strokes }; }
  tvState() {
    if (this.fk) return { sub: this.sub, ends: this.subEnds, round: this.round, rounds: this.rounds, drawer: null, fake: this.fakeTv(), pts: this.pts };
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, rounds: this.rounds, drawer: this.drawer, fakeNext: this.fakeOn, remix: this.remix, dur: this.sub === 'choose' ? this.chooseSecs : this.drawSecs,
      mask: this.sub === 'draw' ? this.mask() : null, len: this.word ? this.word.length : 0,
      guessed: this.guessed, called: this.called, word: this.sub === 'reveal' ? this.word : null, house: this.sub === 'reveal' ? this.wordHouse : false, pts: this.pts,
    };
  }
  phoneState(p) {
    const base = { sub: this.sub, ends: this.subEnds, round: this.round, rounds: this.rounds, drawerName: this.drawer ? this.name(this.drawer) : '', pts: this.pts[p.id] || 0, remix: this.remix };
    if (this.fk) return { ...base, ...this.fakePhone(p) };
    if (p.id === this.drawer) {
      // Shout it: everyone who still hasn't got it, as faces the drawer can tap when they hear the word.
      const strip = this.sub === 'draw' ? this.roster.filter((id) => id !== this.drawer && !this.guessed.includes(id) && this.player(id) && this.player(id).connected)
        .map((id) => { const q = this.player(id); return { id, name: q.name, avatar: q.avatar, color: q.color }; }) : null;
      return { ...base, role: 'drawer', choices: this.sub === 'choose' ? this.choices : null, houseIdx: this.sub === 'choose' ? this.houseIdx : -1, word: this.word, house: this.wordHouse, got: this.guessed.length, strip };
    }
    const d = this.player(this.drawer);
    return { ...base, role: 'guesser', drawerAv: d ? d.avatar : 0, drawerCol: d ? d.color : 0, mask: this.sub === 'draw' ? this.mask() : null, got: this.guessed.includes(p.id), word: this.sub === 'reveal' ? this.word : null, house: this.sub === 'reveal' ? this.wordHouse : false };
  }
  end() {
    const f = this.fk && this.fk.outcome ? this.fk : null;
    const rows = this.roster.map((id) => {
      const drew = this.history.find((h) => h.drawer === id);
      const notes = [];
      if (f) {
        if (id === f.faker) notes.push(f.outcome === 'escaped' ? `Fake Artist, got away +${FAKE_PTS.escaped}` : f.outcome === 'guessed' ? `Fake Artist, caught but guessed it +${FAKE_PTS.guessed}` : 'Fake Artist, busted');
        else if (f.outcome === 'busted') {
          const bits = [];
          if (f.why[id] === 'spotted') bits.push(`spotted +${FAKE_PTS.spotted}`);
          if (f.turns.some((t, i) => t === id && f.status[i] === 'done')) bits.push(`line +${FAKE_PTS.drew}`);
          if (bits.length) notes.push('Fake round: ' + bits.join(', '));
        }
      }
      if (drew) notes.push(`Drew "${drew.word}" · ${drew.got} got it`);
      return { id, pts: this.pts[id], note: notes.join(' · ') };
    });
    let headline;
    if (f) {
      const n = this.name(f.faker);
      headline = f.outcome === 'escaped' ? `${n} faked it and got away with it` : f.outcome === 'guessed' ? `${n} got caught faking, then guessed "${f.word}"` : `The room unmasked ${n}, the Fake Artist`;
    } else {
      const top = rows.slice().sort((a, b) => b.pts - a.pts)[0];
      headline = top ? `${this.name(top.id)} has the sharpest eyes` : '';
    }
    this.finish(rows, { headline });
  }
}
module.exports = Scribble;
