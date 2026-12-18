'use strict';
// Bot players: used by `--bots N` (fill the room so you can test alone) and by the 14-phone simulation.
const { SCRIBBLE_WORDS, BOOK } = require('./content');
const BY_LABEL = {};
for (const k of Object.keys(BOOK)) BY_LABEL[BOOK[k].label] = BOOK[k];
const BOT_NAMES = ['BYTE', 'PIXEL', 'TURBO', 'NOVA', 'GLITCH', 'ZAPPY', 'COMET', 'DISCO', 'BLIP', 'ROCKET', 'FIZZ', 'NEON', 'ECHO', 'JOLT', 'SPARK', 'VOXEL'];
const r = (a, b) => a + Math.random() * (b - a);
// Harmless house words, only used when the room lets bots add them (demo mode, or the simulation).
const BOT_HOUSE = { word: ['disco ball', 'garden gnome', 'rubber chicken', 'bouncy castle', 'lava lamp', 'pet rock'], cat: ['Things that squeak', 'Snacks for a road trip', 'Things in a junk drawer', 'Things a dog would steal'] };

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
    else if (m.t === 'ev' && (m.k === 'judged' || m.k === 'nojudge')) { this.wait = Date.now() + r(300, 1000); this.shoutAt = 0; }
  }
  step() {
    const s = this.s; if (!s || !s.me) return;
    const now = Date.now();
    if (this.opts.autoHost && s.isHost) this.hostStep(s, now);
    if (Math.random() < (s.phase === 'play' ? 0.0015 : 0.004)) this.send({ t: 'emote', e: (Math.random() * 8) | 0 });
    if (s.phase === 'court') return this.courtStep(s, now);
    this.courtAt = 0;
    if (s.phase === 'lobby') this.houseStep(s, now);
    if (s.phase !== 'play') return;
    if (!s.game) { if (s.gallery && s.gameId === 'tug') this.tugCheer(s.gallery, now); else if (s.gallery && s.gameId === 'freeze') this.freezeCrew(s.gallery, now); return; }
    const g = s.game;
    if (s.gameId === 'scribble') this.scribble(g, now);
    else if (s.gameId === 'tug') this.tug(g, now);
    else if (s.gameId === 'zoomies') this.zoom(g, now);
    else if (s.gameId === 'boom') this.boom(g, now);
    else if (s.gameId === 'freeze') this.freezeGame(g, now);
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
  // Not in the game: pick a side once, then cheer while the rope is live.
  tugCheer(g, now) {
    if (g.fan < 0) {
      if (g.sub === 'moleReveal') return;
      if (!this.sideAt) this.sideAt = now + r(800, 2500);
      if (now >= this.sideAt) { this.sideAt = 0; this.send({ t: 'in', k: 'side', team: Math.random() < 0.5 ? 0 : 1 }); }
      return;
    }
    if (g.sub === 'pull') {
      this.acc += (4 + 4 * this.skill) * 0.1 * r(0.6, 1.4);
      const n = Math.floor(this.acc);
      if (n > 0) { this.acc -= n; this.send({ t: 'in', k: 'cheer', n }); }
    }
  }
  // Fake Artist: one squiggle per turn, a vote (mostly a hunch, sometimes right), and the faker's word pick.
  fakeArtist(g, now) {
    const sh = this.shared;
    // A new round starts at the intro: forget the last round's faker and word (first bot to see it clears).
    if (g.sub === 'fakeIntro' && sh.fakeSub !== 'fakeIntro') { sh.faker = null; sh.fakeWord = null; }
    sh.fakeSub = g.sub;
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
    // A mole bot taps like anyone else: the server sends a mole's taps to the other team.
    if (g.sub === 'pull') return this.tap(5 + 4 * this.skill);
    if (g.sub === 'moleVote' && g.vote) {
      // Bots can't read faces, so they pick a teammate at random, and now and then switch at the last second.
      const mates = g.vote.mates; if (!mates.length) return;
      if (!g.vote.mine || (this.reVote && now >= this.reVote)) {
        if (!this.voteAt) this.voteAt = now + r(1500, 9000);
        if (now < this.voteAt) return;
        this.voteAt = 0; this.reVote = !g.vote.mine && Math.random() < 0.25 ? now + r(2000, 5000) : 0;
        this.send({ t: 'in', k: 'vote', id: mates[(Math.random() * mates.length) | 0].id });
      }
      return;
    }
    this.voteAt = 0; this.reVote = 0;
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
    if (g.judge) this.judgeBoom(g.judge, now); else this.judgeKey = null;
    if (g.snip && g.snip.targets.length && now >= g.snip.ready && Math.random() < 0.025) {
      const t = g.snip.targets[(Math.random() * g.snip.targets.length) | 0];
      this.send({ t: 'in', k: 'snip', to: t.id });
    }
    if (g.boo && g.boo.seq !== this.booSeq && Math.random() < 0.03) { this.booSeq = g.boo.seq; if (Math.random() < 0.6) this.send({ t: 'in', k: 'boo' }); }
    if (!g.holding?.aim) this.aimAt = 0;
    if (!g.holding) { this.holdKey = null; this.shoutAt = 0; if (Math.random() < 0.006) this.send({ t: 'in', k: 'react', r: (Math.random() * 6) | 0 }); return; }
    const h = g.holding, aim = h.aim;
    if (aim) {
      if (!this.aimAt) this.aimAt = now + r(500, 1800);
      if (now < this.aimAt) return;
      this.aimAt = 0;
      const pickOne = aim.back && Math.random() < 0.35 ? aim.back : Math.random() < 0.5 ? (aim.l || aim.r || {}).id : (aim.all[(Math.random() * aim.all.length) | 0] || {}).id;
      if (pickOne) this.send({ t: 'in', k: 'throw', to: pickOne });
      return;
    }
    const key = h.label + g.round;
    if (this.holdKey !== key) { this.holdKey = key; this.holdAt = now + r(1300, 5200) / (0.6 + this.skill); this.shoutAt = 0; }
    if (now < this.holdAt || now < this.wait) return;
    // Waiting on the judge: give them a few seconds, then try typing instead (book categories only).
    if (h.waiting) { if (!this.shoutAt) this.shoutAt = now; if (h.house || now - this.shoutAt < 4500) return; }
    this.holdAt = now + r(500, 1400);
    if (h.house) {
      if (h.judge && Math.random() < 0.5) { this.shoutAt = now; this.send({ t: 'in', k: 'shout' }); }
      else this.send({ t: 'in', k: 'answer', text: SCRIBBLE_WORDS[(Math.random() * SCRIBBLE_WORDS.length) | 0] });
      return;
    }
    const cat = BY_LABEL[h.label];
    if (h.judge && !h.waiting && Math.random() < 0.35) { this.shoutAt = now; this.send({ t: 'in', k: 'shout' }); }
    else if (Math.random() < 0.82 && cat) this.send({ t: 'in', k: 'answer', text: cat.words[(Math.random() * cat.words.length) | 0] });
    else if (!h.swapped && Math.random() < 0.3) this.send({ t: 'in', k: 'swap' });
    else this.send({ t: 'in', k: 'answer', text: 'zzq' + ((Math.random() * 99) | 0) });
  }
  // Judging someone else's bomb: wait for them to shout (or type a house answer), then rule after a
  // human-ish pause. Mostly YES, sometimes a cheeky NO.
  judgeBoom(j, now) {
    if (!j.shout && !j.text) { this.judgeKey = null; return; }
    const key = j.bomb + ':' + j.win;
    if (this.judgeKey !== key) { this.judgeKey = key; this.judgeAt = Math.max(now, j.opens) + r(600, 2200); this.judged = false; }
    if (this.judged || now < this.judgeAt) return;
    this.judged = true;
    this.send({ t: 'in', k: 'verdict', bomb: j.bomb, win: j.win, yes: Math.random() < 0.85 });
  }
  // FREEZE! Bots can't hear the TV, so they read the music flag the phone screen ignores and react a
  // human-ish beat later: tap along while it plays, thumb down when it cuts, and now and then they crack.
  freezeGame(g, now) {
    if (!g.alive) return this.freezeCrew(g, now);
    const q = (this.fzQ = this.fzQ || []);
    const fire = () => { while (q.length && q[0].at <= now) { const a = q.shift(); if (a.k === 'd') this.fzDown = true; if (a.k === 'u') this.fzDown = false; this.send({ t: 'in', k: a.k, ts: Date.now() }); } };
    const at = (ms, k) => { q.push({ at: now + ms, k }); q.sort((a, b) => a.at - b.at); };
    if (g.sub !== 'live') { q.length = 0; if (this.fzDown) { this.fzDown = false; this.send({ t: 'in', k: 'u', ts: Date.now() }); } return; }
    if (!g.m) {
      if (this.fzCut !== g.cut) {
        this.fzCut = g.cut; this.fzRes = 0; q.length = 0;
        const slow = Math.random() < 0.05 ? r(1300, 2200) : r(220, 950) * (1.35 - 0.6 * this.skill);
        if (!this.fzDown) q.push({ at: g.cut + slow, k: 'd' });
        const lock = g.cut + 1300;
        if (Math.random() < (0.025 + 0.01 * (g.round || 1)) * (1.3 - 0.6 * this.skill) && g.res > lock + 600) {
          const w = r(lock + 300, g.res - 300);
          q.push({ at: w, k: Math.random() < 0.7 ? 'u' : 's' }, { at: w + 350, k: 'd' });
        }
        q.sort((a, b) => a.at - b.at);
      }
      return fire();
    }
    // the music is back: let go, then keep dancing
    if (this.fzCut && !this.fzRes) { this.fzRes = now; q.length = 0; if (this.fzDown) at(r(150, 650), 'u'); }
    if (g.fk && now >= g.fk && this.fzFake !== g.fk) {
      this.fzFake = g.fk;
      if (Math.random() < 0.2 * (1.3 - 0.6 * this.skill)) { q.length = 0; if (!this.fzDown) at(r(250, 500), 'd'); at(1700, 'u'); this.fzBusy = now + 1800; }
    }
    if (!q.length && !this.fzDown && now >= (this.fzBusy || 0) && now >= (this.fzNext || 0)) {
      const period = 60000 / (g.bpm || 120) * (this.skill > 0.7 ? 1 : Math.random() < 0.7 ? 1 : 2);
      this.fzNext = now + period * r(0.94, 1.06);
      at(0, 'd'); at(r(80, 170), 'u');
    }
    fire();
  }
  // The DJ crew: hype while the music plays, tempt somebody while it's silent.
  freezeCrew(g, now) {
    if (g.sub === 'done' || g.sub === 'ready') return;
    if (g.music && Math.random() < 0.22) this.send({ t: 'in', k: 'hype' });
    if (!g.music && g.targets && g.targets.length && !g.tempted) {
      if (this.fzTemptRound !== g.round) { this.fzTemptRound = g.round; this.fzTemptAt = Math.random() < 0.8 ? now + r(300, 2600) : Infinity; }
      if (now >= this.fzTemptAt) { this.fzTemptAt = now + 600; this.send({ t: 'in', k: 'tempt', to: g.targets[(Math.random() * g.targets.length) | 0].id }); }
    }
  }
  // Room court: every bot votes for someone who played, after a little think.
  courtStep(s, now) {
    const c = s.data && s.data.court;
    if (!c || c.step !== 'vote' || c.voted || !c.cands || !c.cands.length) { this.courtAt = 0; return; }
    if (!this.courtAt) this.courtAt = now + r(1000, 6500);
    if (now < this.courtAt) return;
    this.courtAt = now + 3000; // retry later if the vote got lost
    this.send({ t: 'court', id: c.cands[(Math.random() * c.cands.length) | 0].id });
  }
  // House words: a couple of bots drop a harmless word in the jar, only when the room allows it.
  houseStep(s, now) {
    if (!this.shared.houseWords || this.houseDone) return;
    if (!this.houseAt) { this.houseAt = now + r(150, 900); this.houseTry = Math.random() < 0.5; }
    if (now < this.houseAt) return;
    this.houseDone = true;
    this.shared.houseN = this.shared.houseN || 0;
    if (!this.houseTry || this.shared.houseN >= 3) return;
    this.shared.houseN++;
    const kind = this.shared.houseN % 2 ? 'word' : 'cat', list = BOT_HOUSE[kind];
    this.send({ t: 'house', kind, text: list[(Math.random() * list.length) | 0] });
  }
  hostStep(s, now) {
    const pace = this.opts.pace || 1;
    if (s.phase !== this.hostPhase) { this.hostPhase = s.phase; this.hostWait = now + ({ lobby: 800, select: 1500, results: 2500, scoreboard: 2500 }[s.phase] || 0) * pace; }
    if (now < this.hostWait) return;
    const want = this.opts.minPlayers || 2;
    const act = (o, d) => { this.send({ t: 'host', ...o }); this.hostWait = now + d; };
    if (s.phase === 'lobby' && s.count >= want) act({ a: 'start' }, 1500);
    else if (s.phase === 'select') {
      // With no order given, 'next' plays every game in the server's GAME_ORDER, then the final.
      if (!this.opts.order) act({ a: 'next' }, 2000);
      else { const next = this.opts.order.find((g) => !s.played.includes(g)); if (next) act({ a: 'pick', game: next }, 2000); else act({ a: 'final' }, 2000); }
    } else if (s.phase === 'results') act({ a: 'next' }, 3000);
    else if (s.phase === 'scoreboard') act({ a: 'next' }, 3000);
    else if (s.phase === 'final') this.shared.finalReached = true;
  }
}
module.exports = { BotBrain, BOT_NAMES };
