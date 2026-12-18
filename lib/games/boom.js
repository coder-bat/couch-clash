'use strict';
const { BaseGame, shuffle, rand, pick } = require('./base');
const { BOOK, CATEGORY_KEYS, checkAnswer } = require('../content');
const REVENGE_MAX = 2; // revenge bonuses per player per game
const AIM_SECS = 4; // time to pick who gets the bomb after a right answer
const JUDGE_GUARD = 400; // ms a fresh judge card ignores taps, so a thumb already on the glass can't rule by accident
const NO_GUARD = 900; // after an OVERRULED the next window opens a little later, so a judge can't machine-gun NO
const SNIP_CD = 8000; // ms between fuse snips for each knocked-out player
const SNIP_SECS = 1; // seconds a snip takes off a fuse
const SNIP_FLOOR = 1.5; // a snip never leaves less than this on the fuse
const BOO_SECS = 7; // how long after a verdict the knocked-out crowd can boo the judge
const HOUSE_ODDS = 0.25; // share of prompts that come from the room's own house categories
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// Remix twists (a second Tick Tick Boom in one night).
const SHORT_FUSE = 0.55; // short fuse: every fuse this much of its normal length
class Boom extends BaseGame {
  static REMIXES = [
    { id: 'trio', name: 'THREE BOMBS', line: 'Three bombs at once. Nowhere is safe' },
    { id: 'short', name: 'SHORT FUSE', line: 'Every fuse is half as long. Talk fast' },
  ];
  constructor(room, roster, opts) {
    super(room, roster, opts);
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
    this.snipAt = {}; // knocked-out player -> when their next snip is allowed
    this.lastSnip = {};
    this.lastVerdictTap = {};
    this.lastShout = {};
    this.verdictSeq = 0;
    this.winSeq = 0;
    this.lastVerdict = null; // { seq, judge, holder, yes, at } for the boo-the-judge crowd
    this.booed = {};
    this.houseUsed = new Set();
    this.lastWasHouse = false;
    this.newRound();
  }
  // The room's own categories (Part D fills room.house.cats in the lobby). Read defensively: it may be
  // missing, and whatever is in it gets cleaned again here.
  houseCats() {
    const raw = (this.room.house && Array.isArray(this.room.house.cats)) ? this.room.house.cats : [];
    const seen = new Set(), out = [];
    for (const c of raw.slice(0, 40)) {
      const t = clean(c, 28); const k = t.toLowerCase();
      if (t.length < 2 || seen.has(k)) continue;
      seen.add(k); out.push(t);
    }
    return out;
  }
  newPrompt() {
    // About one prompt in four is a house category, never two in a row, and each one only once a game.
    const house = this.houseCats().filter((c) => !this.houseUsed.has(c.toLowerCase()));
    if (house.length && !this.lastWasHouse && Math.random() < HOUSE_ODDS) {
      const label = pick(house);
      this.houseUsed.add(label.toLowerCase()); this.lastWasHouse = true;
      return { cat: 'house:' + label.toLowerCase(), label, house: true };
    }
    this.lastWasHouse = false;
    const avail = CATEGORY_KEYS.filter((k) => !this.recentCats.includes(k));
    const key = pick(avail.length ? avail : CATEGORY_KEYS);
    this.recentCats.push(key);
    if (this.recentCats.length > 12) this.recentCats.shift();
    return { cat: key, label: BOOK[key].label };
  }
  newRound() {
    this.round++;
    const n = this.alive.length;
    // Three bombs remix: up to three at once, always leaving someone free to throw to.
    const nb = this.remix === 'trio' ? Math.max(1, Math.min(n >= 6 ? 3 : 2, n - 1)) : Math.min(n >= 9 ? 2 : 1, n - 1);
    const fk = this.remix === 'short' ? SHORT_FUSE : 1;
    const holders = shuffle(this.alive).slice(0, nb);
    let bid = 0;
    this.bombs = holders.map((h) => ({
      id: ++bid + this.round * 10, holder: h, from: null, prompt: this.newPrompt(), swapped: false,
      fuse: (n <= 4 ? rand(11, 19) : rand(14, 24)) * fk,
    }));
    this.setSub('ready', 4);
  }
  tick(dt) {
    const now = Date.now();
    if (this.sub === 'ready' && now >= this.subEnds) { this.setSub('live', 0); this.tv({ t: 'ev', k: 'go' }); for (const b of this.bombs) this.openJudge(b); return; }
    if (this.sub === 'roundEnd' && now >= this.subEnds) { if (this.alive.length <= 1) return this.end(); return this.newRound(); }
    if (this.sub !== 'live') return;
    this.checkJudges();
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
    b.judge = null;
    // The new holder can't keep judging the other bomb: hand that card on, keeping any answer that waits on it.
    for (const o of this.bombs) if (o !== b && o.judge && o.judge.id === to) {
      const keep = o.judge; o.judge = null; this.openJudge(o);
      if (o.judge) { o.judge.text = keep.text; o.judge.shout = keep.shout; if (keep.text || keep.shout) this.cue(o.judge.id, 'now'); this.tv({ t: 'ev', k: 'judge', bomb: o.id, id: o.judge.id, holder: o.holder }); }
      else if (keep.text || keep.shout) this.phone(o.holder, { t: 'ev', k: 'nojudge' });
    }
    this.openJudge(b);
    for (const o of this.bombs) if (o !== b && !o.judge && !o.aim) this.openJudge(o);
    this.tv({ t: 'ev', k: 'throw', from, to, bomb: b.id, revenge });
    this.phone(to, { t: 'ev', k: 'incoming', from: this.name(from), revenge });
    this.phone(from, { t: 'ev', k: 'thrown', to: this.name(to), revenge });
    this.room.dirty = true;
  }
  // ---------- judges ----------
  // Who rules on a shouted answer: the most recently knocked-out player still here; if nobody is out
  // yet, anyone else still in who isn't holding a bomb, and only if nobody is, whoever threw it over.
  // Nobody judges their own bomb or two bombs at once.
  pickJudge(b) {
    const busy = new Set(this.bombs.filter((o) => o !== b && o.judge).map((o) => o.judge.id));
    const holders = new Set(this.bombs.map((o) => o.holder));
    const ok = (id) => id && id !== b.holder && !busy.has(id) && !holders.has(id) && this.player(id) && this.player(id).connected;
    for (let i = this.out.length - 1; i >= 0; i--) if (ok(this.out[i])) return this.out[i];
    // The thrower gains if the holder blows up, so they judge only when nobody else is free.
    const rest = this.alive.filter((id) => ok(id) && id !== b.from);
    if (rest.length) return pick(rest);
    return this.alive.includes(b.from) && ok(b.from) ? b.from : null;
  }
  openJudge(b) {
    if (this.sub !== 'live' || b.aim) return;
    const id = this.pickJudge(b);
    const win = ++this.winSeq; // every answer window gets its own id, so a stale tap never lands on a new card
    b.judge = id ? { id, win, opens: Date.now() + JUDGE_GUARD, shout: false, text: null, at: Date.now() } : null;
    this.room.dirty = true;
    if (id) { this.cue(id, 'soon'); this.phone(id, { t: 'ev', k: 'judging', holder: this.name(b.holder) }); }
  }
  // A judge who left, or who now holds a bomb, hands the card on (keeping any typed answer waiting).
  checkJudges() {
    const holders = new Set(this.bombs.map((o) => o.holder));
    for (const b of this.bombs) {
      if (b.aim) { if (b.judge) { b.judge = null; this.room.dirty = true; } continue; }
      const j = b.judge;
      const bad = j && (!this.player(j.id) || !this.player(j.id).connected || holders.has(j.id));
      if (j && !bad) continue;
      const text = j && j.text, shout = j && j.shout;
      if (!j && Date.now() - (b.judgeTry || 0) < 1000) continue; // nobody free: look again once a second
      b.judgeTry = Date.now();
      const before = j ? j.id : null;
      this.openJudge(b);
      if (b.judge && j) { b.judge.text = text; b.judge.shout = shout; if (text || shout) this.cue(b.judge.id, 'now'); }
      if (!b.judge && before) this.phone(b.holder, { t: 'ev', k: 'nojudge' });
      if (b.judge && b.judge.id !== before) this.tv({ t: 'ev', k: 'judge', bomb: b.id, id: b.judge.id, holder: b.holder });
    }
  }
  // A right answer, typed and checked or ruled YES by the judge: count it, then aim or throw.
  accept(b, answer, how) {
    const id = b.holder;
    const cands = this.candidates(id);
    if (!cands.length) return false;
    b.judge = null;
    this.passes[id]++;
    this.tv({ t: 'ev', k: 'pass', from: id, answer, bomb: b.id, how });
    this.phone(id, { t: 'ev', k: 'passed', answer });
    // Right answer: now you choose who gets it. Only one option means no choice to make.
    if (cands.length === 1) { this.throwTo(b, cands[0]); return true; }
    b.aim = { ends: Date.now() + AIM_SECS * 1000 };
    this.tv({ t: 'ev', k: 'aim', id, bomb: b.id });
    this.room.dirty = true;
    return true;
  }
  verdict(p, m) {
    const id = p.id, now = Date.now();
    if (now - (this.lastVerdictTap[id] || 0) < 500) return;
    const b = this.bombs.find((x) => x.judge && x.judge.id === id && x.id === (m.bomb | 0));
    if (!b || b.aim || b.holder === id) return;
    const j = b.judge;
    if (now < j.opens || (m.win | 0) !== j.win) return;
    this.lastVerdictTap[id] = now;
    const yes = m.yes === true;
    this.lastVerdict = { seq: ++this.verdictSeq, judge: id, holder: b.holder, yes, at: now };
    this.tv({ t: 'ev', k: 'verdict', bomb: b.id, judge: id, holder: b.holder, yes, text: j.text || '', seq: this.verdictSeq });
    if (yes) {
      let answer = 'SHOUTED';
      if (j.text) {
        const used = (this.used[b.prompt.cat] = this.used[b.prompt.cat] || new Set());
        const k = j.text.toLowerCase();
        if (used.has(k)) { this.overrule(b, 'used'); return; }
        used.add(k); answer = j.text;
      }
      this.phone(b.holder, { t: 'ev', k: 'judged', yes: true, judge: this.name(id) });
      if (!this.accept(b, answer, j.text ? 'typed' : 'shout')) { b.judge = { ...j, win: ++this.winSeq, opens: now + NO_GUARD, shout: false, text: null }; this.room.dirty = true; }
      return;
    }
    this.overrule(b, 'no');
  }
  overrule(b, why) {
    const j = b.judge; const now = Date.now();
    this.phone(b.holder, { t: 'ev', k: 'judged', yes: false, why, judge: this.name(j.id) });
    this.cue(b.holder, 'bad');
    b.judge = { ...j, win: ++this.winSeq, opens: now + NO_GUARD, shout: false, text: null };
    this.room.dirty = true;
  }
  // The holder says "I said it!": the judge's phone buzzes and the TV does a JUDGE SAYS… beat.
  shout(b, id) {
    const now = Date.now();
    if (now - (this.lastShout[id] || 0) < 1200) return;
    this.lastShout[id] = now;
    if (!b.judge) { this.phone(id, { t: 'ev', k: 'nojudge' }); return; }
    if (b.judge.text) return; // a typed house answer is already waiting on the judge
    if (!b.judge.shout) { b.judge.shout = true; b.judge.opens = Math.max(b.judge.opens, now + JUDGE_GUARD); }
    this.room.dirty = true;
    this.cue(b.judge.id, 'now');
    this.tv({ t: 'ev', k: 'shout', bomb: b.id, id, judge: b.judge.id });
  }
  // House categories have no answer book: a typed answer goes to the judge, or, with nobody to ask,
  // anything not already said for that category goes through.
  houseAnswer(b, id, text) {
    const used = (this.used[b.prompt.cat] = this.used[b.prompt.cat] || new Set());
    const k = text.toLowerCase();
    if (used.has(k)) { this.phone(id, { t: 'ev', k: 'nope', why: 'used' }); return; }
    if (!b.judge) {
      if (!this.candidates(id).length) return;
      used.add(k); this.accept(b, text, 'typed'); return;
    }
    b.judge.text = text; b.judge.shout = false; b.judge.win = ++this.winSeq; b.judge.opens = Date.now() + JUDGE_GUARD;
    this.room.dirty = true;
    this.cue(b.judge.id, 'now');
    this.phone(id, { t: 'ev', k: 'toJudge', judge: this.name(b.judge.id) });
    this.tv({ t: 'ev', k: 'shout', bomb: b.id, id, judge: b.judge.id, text });
  }
  // ---------- the knocked-out crowd ----------
  snip(p, m) {
    const id = p.id, now = Date.now();
    if (!this.out.includes(id) || this.sub !== 'live') return;
    if (now - (this.lastSnip[id] || 0) < 250) return;
    this.lastSnip[id] = now;
    if (now < (this.snipAt[id] || 0)) return;
    const to = String(m.to || '').slice(0, 40);
    const b = this.bombs.find((x) => x.holder === to);
    if (!b) return;
    if (b.fuse <= SNIP_FLOOR) { this.phone(id, { t: 'ev', k: 'nope', why: 'snip' }); return; }
    b.fuse = Math.max(SNIP_FLOOR, b.fuse - SNIP_SECS);
    this.snipAt[id] = now + SNIP_CD;
    const danger = b.fuse < 4.5; if (danger !== !!b.danger) b.danger = danger;
    this.room.dirty = true;
    this.tv({ t: 'ev', k: 'snip', from: id, to, bomb: b.id });
    this.phone(id, { t: 'ev', k: 'snipped', to: this.name(to) });
    this.phone(to, { t: 'ev', k: 'gotSnipped', from: this.name(id) });
  }
  boo(p) {
    const id = p.id, v = this.lastVerdict, now = Date.now();
    if (!v || !this.out.includes(id) || id === v.judge || id === v.holder) return;
    if (now - v.at > BOO_SECS * 1000 || this.booed[id] === v.seq) return;
    this.booed[id] = v.seq;
    this.room.dirty = true;
    this.tv({ t: 'ev', k: 'boo', id, judge: v.judge, seq: v.seq });
  }
  input(p, m) {
    const id = p.id;
    if (!this.ids.has(id) || !m || typeof m.k !== 'string') return;
    const now = Date.now();
    if (m.k === 'react') {
      if (now - (this.lastReact[id] || 0) < 700) return;
      this.lastReact[id] = now;
      this.tv({ t: 'ev', k: 'react', id, r: Math.max(0, Math.min(5, m.r | 0)) });
      return;
    }
    if (m.k === 'boo') return this.boo(p);
    if (this.sub !== 'live') return;
    if (m.k === 'snip') return this.snip(p, m);
    if (m.k === 'verdict') return this.verdict(p, m);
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
      if (b.judge) { b.judge.win = ++this.winSeq; b.judge.opens = now + JUDGE_GUARD; b.judge.shout = false; b.judge.text = null; }
      this.tv({ t: 'ev', k: 'swap', id });
      return;
    }
    if (m.k === 'shout') return this.shout(b, id);
    if (m.k !== 'answer') return;
    if (now - (this.lastAns[id] || 0) < 350) return;
    this.lastAns[id] = now;
    const text = clean(m.text, 30);
    if (!text) return;
    if (b.prompt.house) return this.houseAnswer(b, id, text);
    const canon = checkAnswer(b.prompt.cat, text);
    if (!canon) { this.phone(id, { t: 'ev', k: 'nope', why: 'book' }); this.tv({ t: 'ev', k: 'nope', id }); return; }
    const used = (this.used[b.prompt.cat] = this.used[b.prompt.cat] || new Set());
    if (used.has(canon)) { this.phone(id, { t: 'ev', k: 'nope', why: 'used' }); return; }
    if (!this.candidates(id).length) return;
    used.add(canon);
    this.accept(b, canon, 'typed');
  }
  card(x) { const q = this.player(x) || {}; return x ? { id: x, name: q.name, avatar: q.avatar, color: q.color } : null; }
  tvState() {
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, alive: this.alive, out: this.out, seats: this.seats, last: this.lastBoom, remix: this.remix,
      bombs: this.bombs.map((b) => ({ id: b.id, holder: b.holder, label: b.prompt.label, house: !!b.prompt.house, danger: !!b.danger, aim: b.aim ? b.aim.ends : 0, from: b.from, judge: b.judge ? { id: b.judge.id, shout: b.judge.shout, text: b.judge.text, win: b.judge.win } : null })),
    };
  }
  phoneState(p) {
    const b = this.bombs.find((x) => x.holder === p.id);
    const alive = this.alive.includes(p.id);
    const now = Date.now();
    const s = {
      sub: this.sub, ends: this.subEnds, round: this.round, alive, aliveCount: this.alive.length, remix: this.remix,
      holding: b && this.sub === 'live' ? { label: b.prompt.label, house: !!b.prompt.house, swapped: b.swapped, danger: !!b.danger, aim: b.aim ? this.aimState(p.id, b) : null, judge: b.judge ? this.name(b.judge.id) : null, waiting: !!(b.judge && (b.judge.shout || b.judge.text)), typed: b.judge && b.judge.text ? b.judge.text : null } : null,
      holders: this.bombs.map((x) => this.name(x.holder)),
      place: alive ? 0 : this.roster.length - this.out.indexOf(p.id),
      winner: this.sub === 'roundEnd' && this.alive.length === 1 ? this.name(this.alive[0]) : null,
    };
    const jb = this.sub === 'live' && this.bombs.find((x) => x.judge && x.judge.id === p.id && !x.aim);
    if (jb) {
      const j = jb.judge;
      s.judge = { bomb: jb.id, win: j.win, opens: j.opens, holder: this.card(jb.holder), label: jb.prompt.label, house: !!jb.prompt.house, text: j.text, shout: j.shout };
    }
    if (!alive && this.sub === 'live') {
      s.snip = { ready: this.snipAt[p.id] || 0, cd: SNIP_CD, targets: this.bombs.map((x) => ({ ...this.card(x.holder), bomb: x.id, danger: !!x.danger })) };
    }
    const v = this.lastVerdict;
    if (!alive && v && v.judge !== p.id && v.holder !== p.id && now - v.at < BOO_SECS * 1000 && this.booed[p.id] !== v.seq) {
      s.boo = { seq: v.seq, judge: this.name(v.judge), yes: v.yes, until: v.at + BOO_SECS * 1000 };
    }
    return s;
  }
  aimState(id, b) {
    const n = this.neighbours(id);
    return { ends: b.aim.ends, l: this.card(n.l), r: this.card(n.r), all: this.seats.filter((x) => this.candidates(id).includes(x)).map((x) => this.card(x)), back: b.from && this.candidates(id).includes(b.from) ? b.from : null };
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
