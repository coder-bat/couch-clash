'use strict';
// Bot players: used by `--bots N` (fill the room so you can test alone) and by the 14-phone simulation.
const { SCRIBBLE_WORDS, BOOK } = require('./content');
const BY_LABEL = {};
for (const k of Object.keys(BOOK)) BY_LABEL[BOOK[k].label] = BOOK[k];
const BOT_NAMES = ['BYTE', 'PIXEL', 'TURBO', 'NOVA', 'GLITCH', 'ZAPPY', 'COMET', 'DISCO', 'BLIP', 'ROCKET', 'FIZZ', 'NEON', 'ECHO', 'JOLT', 'SPARK', 'VOXEL'];
const r = (a, b) => a + Math.random() * (b - a);

class BotBrain {
  constructor(send, shared, opts = {}) {
    this.send = send; this.shared = shared; this.opts = opts;
    this.s = null; this.f = {};
    this.skill = opts.skill ?? r(0.55, 0.95);
    this.wait = 0; this.acc = 0;
    this.stroke = null; this.strokeN = 0; this.sid = 0; this.pen = [0.5, 0.5];
    this.holdKey = null; this.holdAt = 0;
    this.hostWait = 0;
    this.timer = setInterval(() => { try { this.step(); } catch (e) { console.error('bot error', e); } }, 100);
  }
  stop() { clearInterval(this.timer); }
  onMsg(m) {
    if (m.t === 'state') this.s = m.s;
    else if (m.t === 'g') this.f = m;
    else if (m.t === 'ev' && m.k === 'nope') this.wait = Date.now() + r(300, 900);
  }
  step() {
    const s = this.s; if (!s || !s.me) return;
    const now = Date.now();
    if (this.opts.autoHost && s.isHost) this.hostStep(s, now);
    if (Math.random() < (s.phase === 'play' ? 0.0015 : 0.004)) this.send({ t: 'emote', e: (Math.random() * 8) | 0 });
    if (s.phase !== 'play' || !s.game) return;
    const g = s.game;
    if (s.gameId === 'scribble') this.scribble(g, now);
    else if (s.gameId === 'tug') this.tug(g, now);
    else if (s.gameId === 'zoomies') this.zoom(g, now);
    else if (s.gameId === 'boom') this.boom(g, now);
  }
  tap(rate) {
    this.acc += rate * 0.1 * r(0.6, 1.4);
    const n = Math.floor(this.acc);
    if (n > 0) { this.acc -= n; this.send({ t: 'in', k: 'tap', n }); }
  }
  scribble(g, now) {
    if (g.fake) return this.fakeArtist(g, now);
    if (g.role === 'drawer') {
      if (g.sub === 'choose' && g.choices) {
        if (!this.wait) this.wait = now + r(1200, 3500);
        if (now >= this.wait) { this.wait = 0; this.send({ t: 'in', k: 'choose', i: (Math.random() * 3) | 0 }); }
      } else if (g.sub === 'draw' && g.word) {
        this.shared.word = g.word;
        if (!this.stroke || this.strokeN > 14 + Math.random() * 20) {
          this.stroke = 'b' + (++this.sid); this.strokeN = 0; this.pen = [r(0.15, 0.85), r(0.15, 0.85)];
          this.color = (Math.random() * 8) | 0; this.width = (Math.random() * 3) | 0;
        }
        const pts = [];
        for (let i = 0; i < 3; i++) {
          this.pen[0] = Math.max(0.03, Math.min(0.97, this.pen[0] + r(-0.035, 0.035)));
          this.pen[1] = Math.max(0.03, Math.min(0.97, this.pen[1] + r(-0.035, 0.035)));
          pts.push(+this.pen[0].toFixed(3), +this.pen[1].toFixed(3));
        }
        this.strokeN += 3;
        this.send({ t: 'in', k: 'pts', id: this.stroke, c: this.color, w: this.width, pts });
        if (Math.random() < 0.004) this.send({ t: 'in', k: 'undo' });
        // Shout it: now and then the bot "hears" someone say the word and taps their face.
        const strip = g.strip || [];
        if (strip.length && Math.random() < 0.006 * (1 - Math.max(0, g.ends - now) / 75000) * 3) {
          this.send({ t: 'in', k: 'call', id: strip[(Math.random() * strip.length) | 0].id });
        }
      } else { this.stroke = null; }
      return;
    }
    if (g.sub !== 'draw' || g.got) { this.wait = 0; return; }
    if (!this.wait) this.wait = now + r(2500, 6500);
    if (now < this.wait) return;
    this.wait = 0;
    const frac = 1 - Math.max(0, g.ends - now) / 75000;
    const known = this.shared.word;
    if (known && Math.random() < Math.min(0.9, frac * 1.4 * this.skill)) this.send({ t: 'in', k: 'guess', text: known });
    else this.send({ t: 'in', k: 'guess', text: SCRIBBLE_WORDS[(Math.random() * SCRIBBLE_WORDS.length) | 0] });
  }
  // Fake Artist: one squiggle per turn, a vote (mostly a hunch, sometimes right), and the faker's word pick.
  fakeArtist(g, now) {
    const sh = this.shared;
    if (g.role === 'faker') sh.faker = this.s.me.id; else if (g.word) sh.fakeWord = g.word;
    if (g.sub === 'strokes') {
      if (!g.myTurn || g.done) { this.fturn = null; return; }
      if (this.fturn !== g.vk) {
        this.fturn = g.vk; this.fat = now + r(700, 2600); this.fleft = (8 + Math.random() * 14) | 0; this.pen = [r(0.25, 0.75), r(0.25, 0.75)];
        this.fdir = r(0, Math.PI * 2); this.fskip = Math.random() < 0.04;
      }
      if (this.fskip || now < this.fat) return;
      if (this.fleft-- <= 0) { this.send({ t: 'in', k: 'fend' }); this.fat = now + 99999; return; }
      const pts = [];
      for (let i = 0; i < 3; i++) {
        this.fdir += r(-0.5, 0.5);
        this.pen[0] = Math.max(0.04, Math.min(0.96, this.pen[0] + Math.cos(this.fdir) * 0.025));
        this.pen[1] = Math.max(0.04, Math.min(0.96, this.pen[1] + Math.sin(this.fdir) * 0.025));
        pts.push(+this.pen[0].toFixed(3), +this.pen[1].toFixed(3));
      }
      this.send({ t: 'in', k: 'fpts', pts });
    } else if (g.sub === 'vote' && g.cands && g.cands.length && !g.myVote) {
      if (!this.voteAt) this.voteAt = now + r(1500, 9000);
      if (now < this.voteAt) return;
      this.voteAt = 0;
      const right = sh.faker && g.role !== 'faker' && g.cands.some((c) => c.id === sh.faker) && Math.random() < 0.3 + 0.25 * this.skill;
      this.send({ t: 'in', k: 'vote', id: right ? sh.faker : g.cands[(Math.random() * g.cands.length) | 0].id });
    } else if (g.sub === 'fakeReveal' && g.options) {
      if (!this.pickAt) this.pickAt = now + r(1500, 6000);
      if (now < this.pickAt) return;
      this.pickAt = 0;
      const known = sh.fakeWord ? g.options.indexOf(sh.fakeWord) : -1;
      this.send({ t: 'in', k: 'fpick', i: known >= 0 && Math.random() < 0.45 ? known : (Math.random() * g.options.length) | 0 });
    } else { this.voteAt = 0; }
  }
  tug(g, now) {
    if (g.sub === 'pull') return this.tap(5 + 4 * this.skill);
    const d = g.draft; if (g.sub !== 'draft' || !d) return;
    if (d.role === 'pool' && Math.random() < 0.02) this.send({ t: 'in', k: 'plea' });
    if (!d.myTurn || !d.pool.length) { this.pickAt = 0; return; }
    if (!this.pickAt) this.pickAt = now + r(900, 3200);
    if (now < this.pickAt) return;
    this.pickAt = 0;
    this.send({ t: 'in', k: 'draft', id: d.pool[(Math.random() * d.pool.length) | 0].id });
  }
  zoom(g, now) {
    if (g.sub !== 'race' || g.place) return;
    const f = this.f;
    // squirrel on the TV: good dogs freeze, the rest keep tapping and give chase
    // decided as soon as the warning shows (q 2), so good dogs stop before the freeze opens
    if (f && f.q) { if (this.freeze == null) this.freeze = Math.random() < 0.45 + 0.45 * this.skill; } else this.freeze = null;
    if (!this.freeze) this.tap(5 + 3.5 * this.skill);
    if (f && f.k === 'f' && !f.a && !f.s) {
      const reach = (f.v || 20) * 0.5 + 4;
      if (f.n > 0 && f.n < reach && f.n > 2 && now > (this.jumpAt || 0)) {
        this.jumpAt = now + 700;
        if (Math.random() < this.skill + 0.08) this.send({ t: 'in', k: 'jump' });
      } else if (f.nb > 0 && f.nb < (f.v || 20) * 0.3 && (f.n < 0 || f.n > reach + 10) && now > (this.jumpAt || 0)) {
        this.jumpAt = now + 700;
        if (Math.random() < this.skill * 0.6) this.send({ t: 'in', k: 'jump' });
      }
    }
  }
  boom(g, now) {
    if (!g.holding?.aim) this.aimAt = 0;
    if (!g.holding) { this.holdKey = null; if (Math.random() < 0.006) this.send({ t: 'in', k: 'react', r: (Math.random() * 6) | 0 }); return; }
    const aim = g.holding.aim;
    if (aim) {
      if (!this.aimAt) this.aimAt = now + r(500, 1800);
      if (now < this.aimAt) return;
      this.aimAt = 0;
      const pickOne = aim.back && Math.random() < 0.35 ? aim.back : Math.random() < 0.5 ? (aim.l || aim.r || {}).id : (aim.all[(Math.random() * aim.all.length) | 0] || {}).id;
      if (pickOne) this.send({ t: 'in', k: 'throw', to: pickOne });
      return;
    }
    const key = g.holding.label + g.round;
    if (this.holdKey !== key) { this.holdKey = key; this.holdAt = now + r(1300, 5200) / (0.6 + this.skill); }
    if (now < this.holdAt || now < this.wait) return;
    const cat = BY_LABEL[g.holding.label];
    if (Math.random() < 0.82 && cat) this.send({ t: 'in', k: 'answer', text: cat.words[(Math.random() * cat.words.length) | 0] });
    else if (!g.holding.swapped && Math.random() < 0.3) this.send({ t: 'in', k: 'swap' });
    else this.send({ t: 'in', k: 'answer', text: 'zzq' + ((Math.random() * 99) | 0) });
    this.holdAt = now + r(500, 1400);
  }
  hostStep(s, now) {
    const pace = this.opts.pace || 1;
    if (s.phase !== this.hostPhase) { this.hostPhase = s.phase; this.hostWait = now + ({ lobby: 800, select: 1500, results: 2500, scoreboard: 2500 }[s.phase] || 0) * pace; }
    if (now < this.hostWait) return;
    const want = this.opts.minPlayers || 2;
    const act = (o, d) => { this.send({ t: 'host', ...o }); this.hostWait = now + d; };
    if (s.phase === 'lobby' && s.count >= want) act({ a: 'start' }, 1500);
    else if (s.phase === 'select') {
      const order = this.opts.order || ['scribble', 'tug', 'zoomies', 'boom'];
      const next = order.find((g) => !s.played.includes(g));
      if (next) act({ a: 'pick', game: next }, 2000); else act({ a: 'final' }, 2000);
    } else if (s.phase === 'results') act({ a: 'next' }, 3000);
    else if (s.phase === 'scoreboard') act({ a: 'next' }, 3000);
    else if (s.phase === 'final') this.shared.finalReached = true;
  }
}
module.exports = { BotBrain, BOT_NAMES };
