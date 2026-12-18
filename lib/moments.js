'use strict';
// The night's story. A capped log of moments plus per-player tallies, fed by what the games already
// send the TV (the Night wraps room.sendTv and listens), so no game has to know about it. Other code can
// add a moment directly with room.moment(kind, { ids, line, title, c, w }).
// At the end of the night it plans the highlight reel: montage cards, Scribble drawings and awards.

const MAX_MOMENTS = 160; // whole night
const MAX_KIND = 14; // per kind, so judge calls can't push out the good stuff
const MAX_DRAWINGS = 10;
const DRAW_PTS = 420; // points kept per drawing (strokes are thinned evenly to fit)
const REEL_MAX = 64; // seconds
const SEG = { intro: 3.6, moment: 3.8, draw: 6.2, awards: 2.4, award: 4.2, outro: 2.6 };
// How much a kind of moment is worth to the montage.
const WEIGHT = {
  comeback: 9, moleFree: 9, fakeFree: 9, photo: 8, snipKill: 8, fakeGuess: 8, close: 7, bounty: 7, fakeBust: 7, chain: 6, speed: 6, moleCaught: 6, revenge: 5, verdict: 5, zoomies: 3, judgeNo: 3, win: 2,
  qdLegend: 9, qdUpset: 8, qdWhisker: 8, qdFast: 7, qdMisfire: 6, fzBusted: 8, fzLast: 7, fzSolid: 5, hsBull: 9, hsMystery: 6, hsKnown: 5,
};
const up = (s) => String(s == null ? '' : s).toUpperCase();

// Awards: each is earned from tonight's tallies. `min` is the least that counts; anything less is skipped.
const AWARDS = [
  { key: 'hurdle', name: 'HURDLE MAGNET', stat: 'trips', min: 2, line: (n) => `${n} faceplants on the hurdles` },
  { key: 'bombMagnet', name: 'BOMB MAGNET', stat: 'bombsIn', min: 3, line: (n) => `caught ${n} bombs tonight` },
  { key: 'betrayed', name: 'MOST BETRAYED', stat: 'betrayed', min: 2, line: (n) => `stabbed in the back ${n} times` },
  { key: 'picasso', name: 'PICASSO OF THE COUCH', stat: 'drawGot', min: 2, line: (n) => `${n} right guesses on their drawings` },
  { key: 'snake', name: 'SNAKE OF THE NIGHT', stat: 'sneaky', min: 1, line: (n) => (n > 1 ? `got away with it ${n} times` : 'got away with it') },
  { key: 'clutch', name: 'CLUTCH KING', stat: 'clutch', min: 2, line: (n) => `${n} saves at the very last second` },
  { key: 'speed', name: 'SPEED DEMON', stat: 'firsts', min: 2, line: (n) => `first to guess ${n} times` },
  { key: 'squirrel', name: 'SQUIRREL BRAIN', stat: 'chases', min: 2, line: (n) => `chased ${n} squirrels` },
  { key: 'judge', name: 'HANGING JUDGE', stat: 'judgeNo', min: 2, line: (n) => `said NO ${n} times` },
  { key: 'snipper', name: 'FUSE SNIPPER', stat: 'snips', min: 3, line: (n) => `snipped ${n} fuses` },
  { key: 'menace', name: 'DEMOLITION EXPERT', stat: 'kills', min: 2, line: (n) => `blew up ${n} friends` },
  { key: 'goodDog', name: 'GOODEST DOG', stat: 'goodDog', min: 2, line: (n) => `froze for ${n} squirrels` },
  { key: 'thief', name: 'CROWN THIEF', stat: 'stolen', min: 1, line: (n) => `stole ${n} points off the leader` },
  { key: 'people', name: 'PEOPLE’S CHAMP', stat: 'courtWins', min: 2, line: (n) => `won the room court ${n} times` },
  { key: 'taps', name: 'TAP MACHINE', stat: 'taps', min: 120, line: (n) => `${n} taps on the rope` },
  { key: 'spotter', name: 'HUMAN LIE DETECTOR', stat: 'spotted', min: 2, line: (n) => `spotted the faker ${n} times` },
  { key: 'gunslinger', name: 'FASTEST GUN IN THE WEST', stat: 'duelWins', min: 3, line: (n) => `won ${n} duels at sundown` },
  { key: 'trigger', name: 'TRIGGER HAPPY', stat: 'misfires', min: 2, line: (n) => `${n} misfires. Wait for DRAW!` },
  { key: 'eagle', name: 'EAGLE EYE', stat: 'snitches', min: 2, line: (n) => `spotted ${n} wobblers mid-freeze` },
  { key: 'dancer', name: 'STRIKE A POSE', stat: 'statueVotes', min: 3, line: (n) => `${n} votes for best statue` },
  { key: 'mind', name: 'MIND READER', stat: 'bullseyes', min: 2, line: (n) => `${n} dead-on guesses in the hot seat` },
];

class Night {
  constructor(room) {
    this.room = room;
    this.reset();
    const send = room.sendTv.bind(room);
    room.sendTv = (obj) => { try { this.observe(obj); } catch (e) { console.error('moments observe error', e); } send(obj); };
    room.moment = (kind, data) => { try { return this.add(kind, data); } catch (e) { console.error('moment error', e); return null; } };
  }
  reset() {
    this.t0 = Date.now();
    this.list = []; this.drawings = []; this.tally = {}; this.seq = 0;
    this.best = { survived: {}, fastest: {}, pull: {}, race: {}, quickdraw: {} }; // tonight's record attempts, by player id
    this.rivals = {}; // 'idA|idB' -> { bombed, beat }: A did it to B
    this.wins = []; // each game's outright winner (or null), in order, for streaks
    this.gObj = null; this.g = {};
  }
  face(id) { const p = this.room.players.get(id); return p ? { id, name: p.name, avatar: p.avatar, color: p.color } : null; }
  name(id) { const p = this.room.players.get(id); return p ? p.name : '???'; }
  bump(id, key, n = 1) { if (typeof id !== 'string' || !this.room.players.has(id)) return; const t = this.tally[id] || (this.tally[id] = {}); t[key] = (t[key] || 0) + n; }
  rival(a, b, key) { if (!a || !b || a === b) return; const k = a + '|' + b; const r = this.rivals[k] || (this.rivals[k] = { bombed: 0, beat: 0 }); r[key]++; }
  bestHi(key, id, v) { if (this.room.players.has(id) && Number.isFinite(v) && v > (this.best[key][id] ?? -Infinity)) this.best[key][id] = v; }
  bestLo(key, id, v) { if (this.room.players.has(id) && Number.isFinite(v) && v > 0 && v < (this.best[key][id] ?? Infinity)) this.best[key][id] = v; }
  add(kind, data = {}) {
    if (typeof kind !== 'string' || !kind) return null;
    kind = kind.slice(0, 20);
    if (this.list.filter((m) => m.kind === kind).length >= MAX_KIND) return null;
    const ids = (Array.isArray(data.ids) ? data.ids : []).filter((id) => typeof id === 'string' && this.room.players.has(id));
    const m = {
      n: ++this.seq, kind, game: String(data.game || this.room.gameId || '').slice(0, 16), at: Date.now() - this.t0,
      w: WEIGHT[kind] || Math.max(1, Math.min(10, +data.w || 3)), faces: [...new Set(ids)].slice(0, 8).map((id) => this.face(id)),
      title: String(data.title || '').slice(0, 28), line: String(data.line || '').slice(0, 90), c: /^#[0-9a-f]{6}$/i.test(data.c || '') ? data.c : '',
    };
    this.list.push(m);
    if (this.list.length > MAX_MOMENTS) { let lo = 0; for (let i = 1; i < this.list.length; i++) if (this.list[i].w < this.list[lo].w) lo = i; this.list.splice(lo, 1); }
    return m;
  }
  // Keep a drawing compact: whole numbers 0..1000, thinned evenly to DRAW_PTS points in all.
  addDrawing({ by, word, got = 0, strokes, fake = false, outcome = '' }) {
    if (!Array.isArray(strokes) || !strokes.length) return;
    const list = strokes.slice(0, 400);
    let total = 0; for (const s of list) total += ((s && s.pts) || []).length / 2;
    if (total < 6) return;
    const step = Math.max(1, Math.ceil(total / DRAW_PTS));
    const out = [];
    for (const s of list) {
      const p = (s && Array.isArray(s.pts)) ? s.pts : [], n = Math.floor(p.length / 2), q = [];
      const put = (i) => q.push(Math.round(Math.max(0, Math.min(1, +p[2 * i] || 0)) * 1000), Math.round(Math.max(0, Math.min(1, +p[2 * i + 1] || 0)) * 1000));
      for (let i = 0; i < n; i += step) put(i);
      if (n > 1 && (n - 1) % step) put(n - 1);
      if (q.length) out.push([s.c | 0, s.w | 0, q]);
    }
    const d = { n: ++this.seq, at: Date.now() - this.t0, by: this.face(by), word: String(word || '').slice(0, 24), got: got | 0, fake: !!fake, outcome: String(outcome).slice(0, 10), s: out };
    if (this.drawings.length >= MAX_DRAWINGS) {
      let lo = -1; for (let i = 0; i < this.drawings.length; i++) if (!this.drawings[i].fake && (lo < 0 || this.drawings[i].got < this.drawings[lo].got)) lo = i;
      if (lo < 0 || (!fake && this.drawings[lo].got >= d.got)) return;
      this.drawings.splice(lo, 1);
    }
    this.drawings.push(d);
  }
  // ---------------------------------------------------------------- listening
  observe(m) {
    if (!m || this.room.phase !== 'play') return;
    const gid = this.room.gameId, game = this.room.game;
    if (game && game !== this.gObj) { this.gObj = game; this.g = { tugMin: 0, tugMax: 0, bombFrom: {}, chain: {}, chainIds: {}, snip: {}, first: null, goAt: Date.now() }; }
    const g = this.g;
    if (m.t === 'g') { if (gid === 'tug' && m.k === 'f' && typeof m.p === 'number') { g.tugMin = Math.min(g.tugMin, m.p); g.tugMax = Math.max(g.tugMax, m.p); } return; }
    if (m.t !== 'ev' || !game) return;
    if (gid === 'tug') this.onTug(m, game, g);
    else if (gid === 'boom') this.onBoom(m, game, g);
    else if (gid === 'scribble') this.onScribble(m, game, g);
    else if (gid === 'zoomies') this.onZoomies(m, game, g);
    else if (gid === 'quickdraw') this.onQuickdraw(m, game, g);
    else if (gid === 'freeze') this.onFreeze(m, game, g);
    else if (gid === 'hotseat') this.onHotseat(m, game, g);
  }
  onTug(m, game, g) {
    if (m.k === 'go') { g.tugMin = 0; g.tugMax = 0; return; }
    if (m.k === 'round') {
      const t = m.team === 1 ? 1 : 0;
      const comeback = t === 0 ? g.tugMax >= 0.5 : g.tugMin <= -0.5;
      if (!comeback) return;
      const team = (game.members && game.members[t]) || [], tm = ['VOLT', 'BLAZE'][t];
      const ids = team.filter((id) => !(game.isMole && game.isMole(id)));
      for (const id of ids) this.bump(id, 'clutch');
      this.add('comeback', { ids, title: 'COMEBACK!', line: `Team ${tm} dragged it back from the brink`, c: t ? '#FF2E88' : '#00E5FF' });
    } else if (m.k === 'moleReveal' && Array.isArray(game.reveal)) {
      game.reveal.forEach((r, t) => {
        if (!r || !r.mole) return;
        const mates = ((game.members && game.members[t]) || []).filter((id) => id !== r.mole);
        if (!r.caught) {
          this.bump(r.mole, 'sneaky');
          for (const id of mates) this.bump(id, 'betrayed');
          this.add('moleFree', { ids: [r.mole], title: 'THE MOLE GOT AWAY', line: `${this.name(r.mole)} pulled for the other team all game. Nobody noticed.` });
        } else {
          const spot = mates.filter((id) => game.votes && game.votes[id] === r.mole);
          for (const id of spot) this.bump(id, 'spotted');
          this.add('moleCaught', { ids: [r.mole, ...spot.slice(0, 5)], title: 'MOLE CAUGHT', line: `${this.name(r.mole)}, caught red-handed by their own team` });
        }
      });
    }
  }
  onBoom(m, game, g) {
    const now = Date.now();
    if (m.k === 'pass') {
      this.bump(m.from, 'passes');
      const b = (game.bombs || []).find((x) => x.id === m.bomb);
      if (b && b.danger) {
        this.bump(m.from, 'clutch');
        const left = Math.max(0.1, b.fuse || 0).toFixed(1);
        this.add('close', { ids: [m.from], title: 'CLOSE CALL!', line: `${this.name(m.from)} said “${up(m.answer).slice(0, 24)}” with ${left}s left` });
      }
    } else if (m.k === 'throw') {
      this.bump(m.to, 'bombsIn');
      g.bombFrom[m.bomb] = m.from;
      g.chain[m.bomb] = (g.chain[m.bomb] || 0) + 1;
      const c = g.chainIds[m.bomb] || (g.chainIds[m.bomb] = []);
      if (!c.length) c.push(m.from);
      c.push(m.to); if (c.length > 8) c.shift();
      if (m.revenge) {
        this.bump(m.to, 'betrayed');
        this.add('revenge', { ids: [m.from, m.to], title: 'REVENGE!', line: `${this.name(m.from)} threw it straight back at ${this.name(m.to)}` });
      }
    } else if (m.k === 'snip') {
      this.bump(m.from, 'snips');
      g.snip[m.to] = { from: m.from, at: now };
    } else if (m.k === 'boom') {
      const v = m.id, killer = g.bombFrom[m.bomb];
      this.bump(v, 'boomed');
      if (killer && killer !== v) { this.bump(killer, 'kills'); this.rival(killer, v, 'bombed'); }
      const n = g.chain[m.bomb] || 0;
      if (n >= 5) this.add('chain', { ids: (g.chainIds[m.bomb] || []).slice(-6), title: `${n}-PASS BOMB CHAIN`, line: `Round and round it went, then BOOM on ${this.name(v)}` });
      const sn = g.snip[v];
      if (sn && now - sn.at < 4000 && sn.from !== v) this.add('snipKill', { ids: [sn.from, v], title: 'SNIPPED!', line: `${this.name(sn.from)} cut ${this.name(v)}’s fuse short. Ice cold.` });
    } else if (m.k === 'verdict') {
      if (!m.yes) {
        this.bump(m.judge, 'judgeNo');
        this.add('judgeNo', { ids: [m.judge, m.holder], title: 'OVERRULED!', line: `Judge ${this.name(m.judge)} said NO to ${this.name(m.holder)}` });
      }
    }
  }
  onScribble(m, game, g) {
    const now = Date.now();
    if (m.k === 'go') { g.goAt = now; return; }
    if (m.k === 'correct') {
      const secs = (now - (game.drawStart || g.goAt)) / 1000;
      this.bump(m.id, 'guessed');
      if (game.drawer) this.bump(game.drawer, 'drawGot');
      if (m.order === 0) {
        this.bump(m.id, 'firsts');
        this.bestLo('fastest', m.id, Math.round(secs * 10) / 10);
        if (secs < 8) this.add('speed', { ids: [m.id], title: 'SPEED DEMON!', line: `${this.name(m.id)} got it in ${Math.max(1, Math.round(secs))} seconds flat` });
      }
    } else if (m.k === 'reveal') {
      if (!m.skipped && game.drawer) this.addDrawing({ by: game.drawer, word: m.word, got: m.got, strokes: game.strokes });
    } else if (m.k === 'fdone' && game.fk) {
      const f = game.fk, faker = f.faker;
      if (f.outcome === 'escaped') { this.bump(faker, 'sneaky'); this.add('fakeFree', { ids: [faker], title: 'THE FAKE GOT AWAY', line: `${this.name(faker)} never knew the word and nobody could tell` }); }
      else if (f.outcome === 'guessed') { this.bump(faker, 'sneaky'); this.add('fakeGuess', { ids: [faker], title: 'CAUGHT, BUT…', line: `${this.name(faker)} got busted, then guessed “${up(f.word)}”` }); }
      else {
        const spot = Object.keys(f.votes || {}).filter((v) => v !== faker && f.votes[v] === faker);
        for (const id of spot) this.bump(id, 'spotted');
        this.add('fakeBust', { ids: [faker, ...spot.slice(0, 5)], title: 'FAKE ARTIST BUSTED', line: `The room unmasked ${this.name(faker)}` });
      }
      this.addDrawing({ by: faker, word: f.word, strokes: f.strokes, fake: true, outcome: f.outcome });
    }
  }
  // Zoomies: watched from the outside only (its files are off limits). It sends go/trip/chase/goodDog/zoom/finish.
  onZoomies(m, game, g) {
    if (m.k === 'go') { g.first = null; return; }
    if (m.k === 'trip') this.bump(m.id, 'trips');
    else if (m.k === 'chase') this.bump(m.id, 'chases');
    else if (m.k === 'zoom') this.bump(m.id, 'zooms');
    else if (m.k === 'goodDog' && Array.isArray(m.ids)) for (const id of m.ids.slice(0, 16)) this.bump(id, 'goodDog');
    else if (m.k === 'finish') {
      const t = +m.time;
      if (m.place === 1) { g.first = { id: m.id, time: t }; this.bestLo('race', m.id, t); }
      else if (m.place === 2 && m.photo && g.first) {
        this.bump(g.first.id, 'clutch');
        this.add('photo', { ids: [g.first.id, m.id], title: 'PHOTO FINISH!', line: `${this.name(g.first.id)} by ${Math.max(0, t - g.first.time).toFixed(1)}s over ${this.name(m.id)}` });
      }
    }
  }
  // Quick Draw sends every beat of a duel as { k: 'qd', e }. The reaction times are measured on the server
  // (DRAW to the slam, plus a penalty for drawing cold), but they're clamped again here before they count.
  onQuickdraw(m, game, g) {
    if (m.k !== 'qd') return;
    if (m.e === 'duel') { g.qdFake = ''; g.qdReign = m.king && m.king === g.qdKing ? g.qdStreak || 0 : 0; g.qdHill = m.king || null; return; }
    if (m.e === 'fake') { g.qdFake = m.kind === 'weed' ? 'a tumbleweed' : m.kind === 'crow' ? 'a crow' : `“${up(m.w).slice(0, 16)}”`; return; }
    if (m.e !== 'shot' || !m.win || !m.lose) return;
    const win = m.win, lose = m.lose, ms = m.ms || {};
    const t = (id) => { const v = +ms[id]; return Number.isFinite(v) && v >= 1 && v <= 9999 ? Math.round(v) : null; };
    const prevKing = g.qdHill, prevStreak = g.qdReign || 0;
    g.qdKing = m.rideOff ? null : m.king || null; g.qdStreak = m.streak | 0; g.qdHill = null;
    if (m.how === 'walkover' || !this.room.players.has(win) || !this.room.players.has(lose)) return;
    this.bump(win, 'duelWins');
    this.rival(win, lose, 'beat');
    if (m.how === 'misfire') {
      this.bump(lose, 'misfires');
      this.add('qdMisfire', { ids: [lose, win], title: 'MISFIRE!', line: g.qdFake ? `${this.name(lose)} flinched at ${g.qdFake} and shot the dirt` : `${this.name(lose)} drew on nothing at all. Twitchy!` });
    } else if (m.how === 'draw') {
      const a = t(win), b = t(lose);
      if (a != null) this.bestLo('quickdraw', win, a);
      if (b != null) this.bestLo('quickdraw', lose, b);
      const fastest = a != null && Object.values(this.best.quickdraw).every((v) => a <= v);
      if (a != null && b != null && b - a <= 30) this.add('qdWhisker', { ids: [win, lose], title: 'BY A WHISKER!', line: `${this.name(win)} beat ${this.name(lose)} by ${Math.max(1, b - a)}ms` });
      else if (a != null && a < 320 && fastest) this.add('qdFast', { ids: [win, lose], title: 'LIGHTNING HANDS', line: `${this.name(win)} drew in ${a}ms. ${this.name(lose)} never saw it.` });
    }
    if (prevKing === lose && prevStreak >= 2) this.add('qdUpset', { ids: [win, lose], title: 'THE KING IS DEAD', line: `${this.name(win)} ended ${this.name(lose)}’s ${prevStreak}-duel reign` });
    if (m.rideOff) this.add('qdLegend', { ids: [win], title: 'RODE OFF INTO THE SUNSET', line: `${this.name(win)} won ${m.streak | 0} duels in a row and walked away a legend`, c: '#FFB000' });
  }
  // FREEZE! The room snitches: a zap says who got iced and who saw them move. The pose-off crowns a statue.
  onFreeze(m, game, g) {
    if (m.k === 'zap') {
      const by = (Array.isArray(m.by) ? m.by : []).filter((id) => typeof id === 'string' && id !== m.id).slice(0, 12);
      for (const id of by) { this.bump(id, 'snitches'); this.rival(id, m.id, 'beat'); }
      const n = Math.max(0, Math.min(99, m.votes | 0));
      if (n >= 4) this.add('fzBusted', { ids: [m.id, ...by.slice(0, 3)], title: 'THE ROOM SAW EVERYTHING', line: `${n} people watched ${this.name(m.id)} wobble` });
      return;
    }
    if (m.k === 'solid' && game.round >= 3) {
      this.add('fzSolid', { ids: (game.alive || []).slice(0, 4), title: 'STATUES OF STEEL', line: `Round ${game.round | 0}: not one wobble on the whole floor` });
      return;
    }
    if (m.k === 'champ' && typeof m.id === 'string') {
      const tally = m.tally && typeof m.tally === 'object' ? m.tally : {};
      for (const id of Object.keys(tally)) { const v = tally[id]; if (Number.isFinite(v) && v > 0) this.bump(id, 'statueVotes', Math.min(30, v)); }
      this.bump(m.id, 'floorWins');
      const v = Math.max(0, Math.min(99, m.votes | 0));
      this.add('fzLast', { ids: [m.id], title: 'BEST STATUE IN THE HOUSE', line: `${this.name(m.id)} won the pose-off${v ? ` with ${v} vote${v === 1 ? '' : 's'}` : ''}` });
    }
  }
  // Hot Seat: the needle slams in. The result is already on the game by then.
  onHotseat(m, game, g) {
    if (m.k !== 'hsSlam' || !game.result || !game.seat) return;
    const r = game.result, seat = game.seat, unit = game.q && game.q.unit ? ' ' + String(game.q.unit).toUpperCase().slice(0, 10) : '';
    const exact = (r.exact || []).filter((id) => id !== seat).slice(0, 4);
    for (const id of exact) this.bump(id, 'bullseyes');
    if (exact.length) {
      this.add('hsBull', { ids: [...exact, seat], title: 'DEAD ON!', line: `${exact.length > 2 ? exact.length + ' of them' : exact.map((id) => this.name(id)).join(' & ')} read ${this.name(seat)}’s mind: ${r.answer}${unit}` });
    } else if (r.verdict === 'mystery') {
      this.add('hsMystery', { ids: [seat], title: 'TOTAL MYSTERY', line: `Nobody had a clue about ${this.name(seat)}. It was ${r.answer}${unit}!` });
    } else if (r.verdict === 'known') {
      this.bump(seat, 'openBook');
      this.add('hsKnown', { ids: [seat], title: 'OPEN BOOK', line: `The whole room read ${this.name(seat)} like a book` });
    }
  }
  // ---------------------------------------------------------------- hooks from server.js
  gameOver(gid, game, rows, bounty, headline) {
    const sorted = rows.slice().sort((a, b) => b.pts - a.pts);
    const top = sorted[0];
    const outright = top && (!sorted[1] || top.pts > sorted[1].pts);
    this.wins.push(outright ? top.id : null);
    if (top) {
      const second = sorted.find((r) => r.id !== top.id && (top.team == null || r.team !== top.team));
      if (second) this.rival(top.id, second.id, 'beat');
      if (outright) this.add('win', { game: gid, ids: [top.id], title: 'GAME WINNER', line: String(headline || '').slice(0, 90) });
    }
    if (gid === 'tug' && game && game.taps) for (const [id, n] of Object.entries(game.taps)) { this.bump(id, 'taps', n | 0); this.bestHi('pull', id, n | 0); }
    if (gid === 'boom' && game && game.passes) for (const [id, n] of Object.entries(game.passes)) this.bestHi('survived', id, (this.tally[id] || {}).passes || n | 0);
    if (bounty && bounty.to && bounty.from) {
      this.bump(bounty.to, 'stolen', bounty.pts | 0);
      this.rival(bounty.to, bounty.from, 'beat');
      this.add('bounty', { game: gid, ids: [bounty.to, bounty.from], title: 'CROWN HEIST', line: `${this.name(bounty.to)} stole ${bounty.pts} off ${this.name(bounty.from)}` });
    }
  }
  verdict(game, title, ids) {
    if (!ids || !ids.length || ids.length > 3) return;
    for (const id of ids) this.bump(id, 'courtWins');
    this.add('verdict', { game, ids, title: 'THE COURT RULES', line: `${ids.map((id) => this.name(id)).join(' & ')}: ${up(title)}` });
  }
  streaks() { // longest run of outright game wins tonight, per player
    const out = {}; let cur = null, n = 0;
    for (const id of this.wins) { if (id && id === cur) n++; else { cur = id; n = id ? 1 : 0; } if (cur) out[cur] = Math.max(out[cur] || 0, n); }
    return out;
  }
  // ---------------------------------------------------------------- awards and the reel
  awards() {
    const ids = Object.keys(this.tally).filter((id) => this.room.players.has(id));
    const cands = [];
    for (const a of AWARDS) {
      const vals = ids.map((id) => [id, this.tally[id][a.stat] || 0]).filter(([, v]) => v >= a.min);
      if (!vals.length) continue;
      const top = Math.max(...vals.map(([, v]) => v));
      cands.push({ a, top, tied: vals.filter(([, v]) => v === top).map(([id]) => id), strength: top / a.min });
    }
    cands.sort((x, y) => y.strength - x.strength || Math.random() - 0.5);
    const got = {}, out = [];
    for (const c of cands) {
      if (out.length >= 8) break;
      const pick = c.tied.slice().sort((x, y) => (got[x] || 0) - (got[y] || 0))[0];
      if ((got[pick] || 0) >= 2 || ((got[pick] || 0) >= 1 && out.length >= 5)) continue; // spread the love
      got[pick] = (got[pick] || 0) + 1;
      out.push({ key: c.a.key, name: c.a.name, line: c.a.line(c.top), value: c.top, face: this.face(pick) });
    }
    // Build to a crescendo: the most lopsided award goes last.
    return out.reverse();
  }
  plan() {
    const awards = this.awards();
    // Montage: the best moments, at most two of a kind, then the best drawings (the Fake Artist piece first).
    const perKind = {};
    const moments = this.list.slice().sort((a, b) => b.w - a.w || b.at - a.at).filter((m) => m.faces.length && (perKind[m.kind] = (perKind[m.kind] || 0) + 1) <= 2).slice(0, 6);
    const draws = this.drawings.slice().sort((a, b) => (b.fake - a.fake) || b.got - a.got).slice(0, 2);
    const dur = () => SEG.intro + SEG.outro + moments.length * SEG.moment + draws.length * SEG.draw + (awards.length ? SEG.awards + awards.length * SEG.award : 0);
    while (dur() > REEL_MAX) {
      if (moments.length > 3) moments.pop();
      else if (draws.length > 1) draws.pop();
      else if (awards.length > 5) awards.shift();
      else if (moments.length) moments.pop();
      else break;
    }
    if (!moments.length && !draws.length && !awards.length) return null;
    const segs = [];
    let at = 0;
    const push = (seg, d) => { segs.push({ ...seg, at: Math.round(at * 1000), d: Math.round(d * 1000) }); at += d; };
    push({ k: 'intro', n: moments.length + draws.length, a: awards.length }, SEG.intro);
    const reel = [...moments.map((m) => ({ k: 'moment', m })), ...draws.map((d) => ({ k: 'draw', draw: d }))].sort((a, b) => (a.m || a.draw).at - (b.m || b.draw).at);
    for (const r of reel) push(r, r.k === 'draw' ? SEG.draw : SEG.moment);
    const awardsAt = Math.round(at * 1000);
    if (awards.length) { push({ k: 'awards', n: awards.length }, SEG.awards); awards.forEach((a, i) => push({ k: 'award', a, i, of: awards.length }, SEG.award)); }
    push({ k: 'outro' }, SEG.outro);
    const total = Math.round(at * 1000);
    // What each phone gets: its own awards, and when the TV reveals them.
    const mine = {};
    for (const s of segs) if (s.k === 'award' && s.a.face) (mine[s.a.face.id] = mine[s.a.face.id] || []).push({ key: s.a.key, name: s.a.name, line: s.a.line, at: s.at + 1300 });
    return { segs, total, awardsAt, mine };
  }
}

module.exports = { Night, AWARDS };
