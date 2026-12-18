'use strict';
const { BaseGame, Limiter, shuffle } = require('./base');

const TEAMS = [{ name: 'VOLT', color: '#00E5FF' }, { name: 'BLAZE', color: '#FF2E88' }];
const PULL_SECS = 30;
const TUG_BET_SECS = 5, KO_SECS = 20; // Bets add-on: see tugBetsOpen()
const PICK_SECS = 10; // each captain pick; runs out to a random pick
const UNDERDOG = 100; // last one picked gets this if their team takes the match
// The Mole: with 6+ players each team gets one secret mole whose taps pull for the other side.
const MOLE_MIN = 6; // players in the room (so each team has at least 3)
const MOLE_ESCAPE = 300; // a mole who isn't the unique top vote on their own team
const MOLE_SABOTAGE = 200; // ...and more if their nominal team lost the match
const MOLE_SPOT = 100; // each player who voted for their team's real mole
const VOTE_SECS = 18;
const REVEAL_SECS = 7;
const FIRST_READY = 11; // round 1 "get ready" runs longer when there are moles: time to read the secret card
// The crowd: anyone not in the game picks a side and cheers. Each cheer is worth a third of a pull tap,
// and the whole crowd on one side adds at most CHEER_CAP pull taps a second.
const CHEER_VALUE = 1 / 3;
const CHEER_CAP = 6;
// Remix twists (a second Tug Wars in one night).
const SURGE_SECS = 3; // a power surge: one team's taps count SURGE_X for this long
const SURGE_X = 3;
const BUTTER_GRIP = 1.1; // butter rope: how fast the rope answers the pull (normal grip is 5), so it slides and keeps sliding

class Tug extends BaseGame {
  static REMIXES = [
    { id: 'surge', name: 'POWER SURGE', line: 'Lightning hits one team at a time. Their taps count triple' },
    { id: 'butter', name: 'BUTTER ROPE', line: 'The rope is slippery. Once it slides, it keeps sliding' },
  ];
  constructor(room, roster, opts) {
    super(room, roster, opts);
    this.surge = null; this.nextSurge = 0;
    this.team = {};
    this.members = [[], []];
    this.wins = [0, 0];
    this.round = 0;
    this.taps = {};
    this.lim = {};
    for (const id of this.roster) { this.taps[id] = 0; this.lim[id] = new Limiter(15, 6); }
    this.rate = [0, 0];
    this.frameN = 0;
    this.lastWinner = -1;
    this.pleas = {};
    this.lastPick = null;
    this.moles = null; // [voltMole, blazeMole] once the draft is done, if the room is big enough
    this.votes = {}; this.voteAt = {};
    this.reveal = null;
    this.fans = {}; this.fanLim = {}; this.fanAt = {}; this.cheers = {};
    this.cheerPend = [0, 0]; this.cheerLvl = [0, 0];
    if (this.roster.length >= 4) this.startDraft();
    else { shuffle(this.roster).forEach((id, i) => this.join(id, i % 2)); this.newRound(); }
  }
  join(id, t) { this.team[id] = t; this.members[t].push(id); }
  // Schoolyard draft: the two players lowest on the night's scoreboard captain the teams and pick
  // everyone else live, one at a time, while the pool begs on the TV.
  startDraft() {
    // Last night's champ never captains on a head-start night: they'd always be lowest.
    const key = (id) => (id === this.room.lastChamp && this.room.night > 1 ? Infinity : this.player(id)?.score || 0);
    const byScore = shuffle(this.roster).sort((a, b) => key(a) - key(b));
    this.captains = [byScore[0], byScore[1]];
    this.join(this.captains[0], 0); this.join(this.captains[1], 1);
    this.pool = shuffle(this.roster.filter((id) => !this.captains.includes(id)));
    this.turn = 0;
    this.pickNo = 0;
    this.setSub('draft', 0);
    this.pickEnds = Date.now() + (PICK_SECS + 2) * 1000;
    this.tv({ t: 'ev', k: 'draft' });
    this.cue(this.captains[0], 'now');
  }
  draftPick(id) {
    if (!this.pool.includes(id)) return;
    const t = this.turn;
    this.pool = this.pool.filter((x) => x !== id);
    this.join(id, t);
    this.pickNo++;
    this.tv({ t: 'ev', k: 'picked', id, team: t, n: this.pickNo });
    this.phone(id, { t: 'ev', k: 'picked', team: t, by: this.name(this.captains[t]) });
    if (this.pool.length === 1) { // the last kid always goes to the smaller team, no pick needed
      const last = this.pool[0];
      const lt = this.members[0].length <= this.members[1].length ? 0 : 1;
      this.pool = []; this.join(last, lt); this.lastPick = last;
      this.tv({ t: 'ev', k: 'picked', id: last, team: lt, n: ++this.pickNo, last: true });
      this.phone(last, { t: 'ev', k: 'picked', team: lt, by: '', last: true });
    }
    if (!this.pool.length) { this.pickMoles(); this.newRound(); return; }
    // keep teams within one of each other
    const next = 1 - t;
    this.turn = this.members[next].length <= this.members[t].length ? next : t;
    this.pickEnds = Date.now() + PICK_SECS * 1000;
    this.cue(this.captains[this.turn], 'now');
    this.room.dirty = true;
  }
  // One secret mole per team, never a captain (the draft already happened in the open). Only the mole's
  // own phone is told; their taps quietly count for the other side.
  pickMoles() {
    if (this.roster.length < MOLE_MIN || this.members.some((m) => m.length < 3)) return;
    this.moles = [0, 1].map((t) => { const c = this.members[t].filter((id) => !(this.captains || []).includes(id)); return c[(Math.random() * c.length) | 0]; });
    if (this.moles.some((id) => !id)) { this.moles = null; return; }
    this.tv({ t: 'ev', k: 'moles' }); // no buzz cue for the moles: a buzz in the next seat would give them away
  }
  isMole(id) { return !!this.moles && this.moles.includes(id); }
  // Which way a player's taps actually pull: a mole pulls for the other team.
  side(id) { const t = this.team[id]; return this.isMole(id) ? 1 - t : t; }
  newRound() {
    this.round++;
    this.pos = 0; this.vel = 0; this.pend = [0, 0]; this.rate = [0, 0];
    this.cheerPend = [0, 0]; this.cheerLvl = [0, 0];
    this.roundTaps = {};
    this.extended = false;
    this.surge = null; this.nextSurge = 0;
    this.setSub('ready', this.round === 1 && this.moles ? FIRST_READY : 4);
    this.tugBetsOpen(); // Bets add-on, see the bottom of this class
  }
  tick(dt) {
    const now = Date.now();
    if (this.sub === 'draft') {
      // A captain who has left still gets a pick, but a quick one, so the draft never sits dead.
      if (!this.player(this.captains[this.turn])?.connected && this.pickEnds - now > 1200) { this.pickEnds = now + 1200; this.room.dirty = true; }
      if (now >= this.pickEnds) {
        const on = this.pool.filter((id) => this.player(id)?.connected);
        this.draftPick((on.length ? on : this.pool)[(Math.random() * (on.length || this.pool.length)) | 0]);
      }
      return;
    }
    if (this.sub === 'ready' && now >= this.subEnds) { this.pullStart = now; this.nextSurge = now + 3500 + Math.random() * 2500; this.setSub('pull', PULL_SECS); this.tv({ t: 'ev', k: 'go' }); return; }
    if (this.sub === 'roundEnd' && now >= this.subEnds) {
      if (this.wins[0] >= 2 || this.wins[1] >= 2 || this.round >= 3) return this.moles ? this.startVote() : this.end();
      return this.newRound();
    }
    if (this.sub === 'moleVote') {
      const voters = this.roster.filter((id) => this.player(id)?.connected && id in this.team);
      const all = voters.length > 0 && voters.every((id) => this.votes[id]);
      // everyone's in: cut the wait short, but leave a beat for a last-second change of heart
      if (all && this.subEnds - now > 2500) { this.subEnds = now + 2500; this.room.dirty = true; }
      if (now >= this.subEnds) this.startReveal();
      return;
    }
    if (this.sub === 'moleReveal') { if (now >= this.subEnds) this.end(); return; }
    if (this.sub !== 'pull') return;
    if (this.remix === 'surge') this.surgeTick(now);
    // The crowd's cheers: a third of a tap each, capped per side.
    for (const t of [0, 1]) {
      const push = Math.min(this.cheerPend[t] * CHEER_VALUE, CHEER_CAP * dt);
      this.cheerPend[t] = 0;
      this.pend[t] += push;
      this.cheerLvl[t] += (push / (CHEER_CAP * dt) - this.cheerLvl[t]) * Math.min(1, dt * 3);
    }
    const f = [0, 1].map((t) => this.pend[t] / Math.max(1, this.members[t].length) / dt);
    for (const t of [0, 1]) this.rate[t] += (this.pend[t] / dt - this.rate[t]) * Math.min(1, dt * 4);
    this.pend = [0, 0];
    const el = (now - this.pullStart) / 1000;
    const K = 0.075 * (1 + el / 12);
    const target = (f[1] - f[0]) * K; // VOLT (0) pulls toward -1 (left)
    this.vel += (target - this.vel) * Math.min(1, dt * (this.remix === 'butter' ? BUTTER_GRIP : 5));
    this.pos = Math.max(-1, Math.min(1, this.pos + this.vel * dt));
    this.frameN++;
    this.tv({ t: 'g', k: 'f', p: Math.round(this.pos * 1000) / 1000, v: Math.round(this.vel * 1000) / 1000, r: this.rate.map((r) => Math.round(r)), c: this.cheerLvl.map((c) => Math.round(c * 100) / 100) });
    if (this.frameN % 3 === 0) {
      const fr = { t: 'g', k: 'f', p: Math.round(this.pos * 100) / 100 };
      this.phones(fr);
      for (const id in this.fans) this.phone(id, fr);
    }
    if (this.pos <= -1) return this.roundWon(0);
    if (this.pos >= 1) return this.roundWon(1);
    if (now >= this.subEnds) {
      if (Math.abs(this.pos) > 0.03) return this.roundWon(this.pos < 0 ? 0 : 1);
      if (!this.extended) { this.extended = true; this.subEnds = now + 6000; this.room.dirty = true; this.tv({ t: 'ev', k: 'overtime' }); return; }
      const tot = [0, 1].map((t) => Object.keys(this.roundTaps).reduce((s, id) => s + (this.side(id) === t ? this.roundTaps[id] : 0), 0) / Math.max(1, this.members[t].length));
      return this.roundWon(tot[0] >= tot[1] ? 0 : 1);
    }
  }
  // Power surge remix: every few seconds lightning hits one team (usually the one losing the rope) and
  // their taps count triple for a few seconds. The TV shows it; that team's phones buzz.
  surgeTick(now) {
    if (this.surge && now >= this.surge.ends) { this.surge = null; this.nextSurge = now + 3000 + Math.random() * 3000; this.room.dirty = true; this.tv({ t: 'ev', k: 'surgeEnd' }); }
    if (this.surge || now < this.nextSurge || this.subEnds - now < 2500) return;
    const losing = this.pos > 0.04 ? 0 : this.pos < -0.04 ? 1 : (Math.random() < 0.5 ? 0 : 1);
    const team = Math.random() < 0.7 ? losing : 1 - losing;
    this.surge = { team, ends: now + SURGE_SECS * 1000 };
    this.room.dirty = true;
    this.tv({ t: 'ev', k: 'surge', team, ends: this.surge.ends, x: SURGE_X });
    this.cueAll(this.members[team], 'now');
  }
  roundWon(t) {
    this.surge = null;
    this.wins[t]++;
    this.lastWinner = t;
    for (const id of this.members[t]) if (!this.isMole(id)) this.add(id, 150);
    this.tv({ t: 'ev', k: 'round', team: t });
    this.tugBetsSettle(); // Bets add-on
    this.cueAll(this.members[t], 'good'); this.cueAll(this.members[1 - t], 'bad');
    this.setSub('roundEnd', 4.5);
  }
  input(p, m) {
    if (this.sub === 'draft') {
      if (m.k === 'draft' && p.id === this.captains[this.turn]) this.draftPick(String(m.id || ''));
      else if (m.k === 'plea' && this.pool.includes(p.id)) {
        const now = Date.now(); if (now - (this.pleas[p.id] || 0) < 900) return; this.pleas[p.id] = now;
        this.tv({ t: 'ev', k: 'plea', id: p.id });
      }
      return;
    }
    if (m.k === 'vote') return this.vote(p, m);
    if (m.k !== 'tap' || this.sub !== 'pull' || !(p.id in this.team)) return;
    const n = this.lim[p.id].take(Math.max(0, Math.min(12, m.n | 0)));
    if (!n) return;
    const side = this.side(p.id);
    this.pend[side] += n * (this.surge && this.surge.team === side ? SURGE_X : 1);
    this.taps[p.id] += n;
    this.roundTaps[p.id] = (this.roundTaps[p.id] || 0) + n;
  }
  // ---- mole hunt: after the match, each team votes on who among them was the mole
  startVote() {
    this.votes = {};
    this.setSub('moleVote', VOTE_SECS);
    this.tv({ t: 'ev', k: 'moleVote' });
    this.cueAll(this.roster.filter((id) => id in this.team), 'now');
  }
  vote(p, m) {
    if (this.sub !== 'moleVote' || !(p.id in this.team)) return;
    const id = String(m.id || '').slice(0, 40);
    if (id === p.id || this.team[id] !== this.team[p.id]) return;
    if (this.votes[p.id] === id) return;
    const first = !this.votes[p.id];
    this.votes[p.id] = id;
    const now = Date.now(); // the vote always counts; the TV pop is throttled so flip-flopping can't spam it
    if (first || now - (this.voteAt[p.id] || 0) > 600) { this.voteAt[p.id] = now; this.tv({ t: 'ev', k: 'voted', id: p.id, team: this.team[p.id], first }); }
    this.room.dirty = true;
  }
  // Tally one team's votes (only teammates' votes count) and decide whether their mole was caught:
  // caught means the mole is the unique top vote.
  tally(t) {
    const mole = this.moles[t], counts = {};
    for (const id of this.members[t]) counts[id] = 0;
    for (const [voter, id] of Object.entries(this.votes)) if (this.team[voter] === t && id in counts) counts[id]++;
    const top = Math.max(0, ...Object.values(counts));
    const tops = Object.keys(counts).filter((id) => counts[id] === top);
    const accused = top > 0 && tops.length === 1 ? tops[0] : null;
    return { mole, counts, top, accused, caught: accused === mole, voters: Object.keys(this.votes).filter((v) => this.team[v] === t).length };
  }
  startReveal() {
    this.reveal = [this.tally(0), this.tally(1)];
    this.setSub('moleReveal', REVEAL_SECS);
    this.tv({ t: 'ev', k: 'moleReveal' });
    // the phones buzz as the TV flips the cards over
    setTimeout(() => {
      if (this.over || !this.reveal || this.room.game !== this) return;
      for (const t of [0, 1]) {
        const r = this.reveal[t];
        for (const id of this.members[t]) this.cue(id, id === r.mole ? (r.caught ? 'bad' : 'good') : this.votes[id] === r.mole ? 'good' : 'bad');
      }
    }, 3200);
  }
  // ---- the crowd: players who aren't in this game (joined late) pick a side and cheer
  gallery(p, m) {
    if (this.sub === 'moleReveal' || this.over) return;
    if (m.k === 'side') {
      const t = m.team === 1 ? 1 : m.team === 0 ? 0 : -1;
      if (t < 0 || p.id in this.fans || Object.keys(this.fans).length >= 16) return;
      this.fans[p.id] = t; this.cheers[p.id] = 0; this.fanLim[p.id] = new Limiter(10, 5);
      this.tv({ t: 'ev', k: 'fan', id: p.id, team: t });
      this.room.dirty = true;
      return;
    }
    if (m.k !== 'cheer' || this.sub !== 'pull' || !(p.id in this.fans)) return;
    const n = this.fanLim[p.id].take(Math.max(0, Math.min(10, m.n | 0)));
    if (!n) return;
    const t = this.fans[p.id];
    this.cheerPend[t] += n;
    this.cheers[p.id] += n;
    const now = Date.now();
    if (now - (this.fanAt[p.id] || 0) > 650) { this.fanAt[p.id] = now; this.tv({ t: 'ev', k: 'cheer', id: p.id, team: t }); }
  }
  galleryState(p) {
    return { sub: this.sub, ends: this.subEnds, round: this.round, wins: this.wins, teams: TEAMS, last: this.lastWinner, fan: p.id in this.fans ? this.fans[p.id] : -1, cheers: this.cheers[p.id] || 0, moles: !!this.moles };
  }
  card(id) { const q = this.player(id) || {}; return { id, name: q.name, avatar: q.avatar, color: q.color }; }
  draftState() {
    if (this.sub !== 'draft') return null;
    return { captains: this.captains, pool: this.pool, turn: this.turn, ends: this.pickEnds, dur: this.pickNo ? PICK_SECS : PICK_SECS + 2, n: this.pickNo };
  }
  tvState() {
    const fans = [[], []];
    for (const [id, t] of Object.entries(this.fans)) fans[t].push(id);
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, wins: this.wins, teams: TEAMS, members: this.members, last: this.lastWinner, pos: this.sub === 'pull' || this.sub === 'draft' ? undefined : Math.round(this.pos * 100) / 100, draft: this.draftState(), lastPick: this.lastPick,
      // the TV never learns who the moles are until the reveal; during the vote it only sees who has voted
      moles: !!this.moles, voted: this.sub === 'moleVote' ? Object.keys(this.votes) : undefined, voteDur: VOTE_SECS, revealDur: REVEAL_SECS,
      reveal: this.sub === 'moleReveal' ? this.reveal : undefined, fans,
      remix: this.remix, surge: this.surge,
    };
  }
  phoneState(p) {
    const t = this.team[p.id];
    const base = { remix: this.remix, surge: this.surge && t != null && this.surge.team === t ? this.surge.ends : 0, sub: this.sub, ends: this.subEnds, round: this.round, wins: this.wins, team: t ?? -1, teamName: t != null ? TEAMS[t].name : '', color: t != null ? TEAMS[t].color : '#ffffff', last: this.lastWinner, taps: this.taps[p.id], teams: TEAMS, moles: !!this.moles };
    if (this.isMole(p.id)) base.mole = true; // only ever sent to the mole's own phone
    if (this.sub === 'moleVote' && t != null) base.vote = { mates: this.members[t].filter((id) => id !== p.id).map((id) => this.card(id)), mine: this.votes[p.id] || null, dur: VOTE_SECS };
    if (this.sub === 'moleReveal' && t != null && this.reveal) {
      const r = this.reveal[t];
      base.reveal = { mole: this.card(r.mole), caught: r.caught, accused: r.accused ? this.card(r.accused) : null, me: r.mole === p.id, gotIt: this.votes[p.id] === r.mole, lost: this.wins[t] < this.wins[1 - t], dur: REVEAL_SECS };
    }
    if (this.sub === 'draft') {
      const cap = this.captains.indexOf(p.id);
      const card = (id) => { const q = this.player(id) || {}; return { id, name: q.name, avatar: q.avatar, color: q.color }; };
      base.draft = {
        role: cap >= 0 ? 'captain' : t != null ? 'picked' : 'pool', myTurn: cap >= 0 && cap === this.turn, ends: this.pickEnds,
        pool: cap === this.turn ? this.pool.map(card) : [], captain: this.name(this.captains[this.turn]), left: this.pool.length,
        mates: t != null ? this.members[t].map((id) => this.name(id)) : [],
      };
    }
    return base;
  }
  // Ending mid-draft (host pressed End): drop the rest of the pool onto the smaller team so every row has a team.
  finishDraft() {
    for (const id of this.pool) this.join(id, this.members[0].length <= this.members[1].length ? 0 : 1);
    this.pool = [];
  }
  // ---- Bets add-on (lib/bets.js). Everyone is on a team, so nobody may back a team. Instead, before each
  // pull the whole room calls the shape of the round: KO IN 20S (rope dragged all the way over in under
  // KO_SECS) or NAIL-BITER (anything longer, a time-out or overtime). Round 1 with moles is skipped: the
  // secret mole card owns the phone then. The ready beat stretches to fit the 5 second window.
  tugBetsOpen() {
    if (this.round === 1 && this.moles) return;
    this.subEnds = Math.max(this.subEnds, Date.now() + TUG_BET_SECS * 1000 + 600);
    this.openBets({ secs: TUG_BET_SECS, sub: 'round' + this.round, pos: 'top', options: [
      { id: 'ko', label: 'KO IN ' + KO_SECS + 'S', color: '#FF2E88', players: [] },
      { id: 'nail', label: 'NAIL-BITER', color: '#00E5FF', players: [] }] });
  }
  tugBetsSettle() {
    const secs = (Date.now() - (this.pullStart || Date.now())) / 1000;
    this.settleBets(Math.abs(this.pos) >= 1 && secs < KO_SECS ? 'ko' : 'nail');
  }
  end() {
    if (this.over) return;
    if (this.sub === 'draft') this.finishDraft();
    // Host pressed End mid-vote: count whatever votes are in.
    if (this.sub === 'moleVote' && this.moles) this.reveal = [this.tally(0), this.tally(1)];
    const champ = this.wins[0] > this.wins[1] ? 0 : this.wins[1] > this.wins[0] ? 1 : -1;
    // A mole never gets the team's win points, the MVP or the underdog bonus.
    const mvp = [0, 1].map((t) => this.members[t].filter((id) => !this.isMole(id)).sort((a, b) => this.taps[b] - this.taps[a])[0]).map((id) => (id && this.taps[id] > 0 ? id : null));
    if (champ >= 0) for (const id of this.members[champ]) if (!this.isMole(id)) this.add(id, 500);
    for (const id of mvp) if (id) this.add(id, 150);
    const underdog = champ >= 0 && this.lastPick && this.team[this.lastPick] === champ && !this.isMole(this.lastPick) ? this.lastPick : null;
    if (underdog) this.add(underdog, UNDERDOG);
    const moleNote = {};
    if (this.moles && this.reveal) {
      for (const t of [0, 1]) {
        const r = this.reveal[t];
        if (!r.caught) { this.add(r.mole, MOLE_ESCAPE + (champ === 1 - t ? MOLE_SABOTAGE : 0)); moleNote[r.mole] = ` · MOLE · got away with it${champ === 1 - t ? ' (and sank the team)' : ''}`; }
        else moleNote[r.mole] = ' · MOLE · caught red-handed';
        for (const id of this.members[t]) if (id !== r.mole && this.votes[id] === r.mole) { this.add(id, MOLE_SPOT); moleNote[id] = ' · SPOTTED THE MOLE'; }
      }
    } else if (this.moles) for (const id of this.moles) moleNote[id] = ' · MOLE · game ended before the vote';
    const rows = this.roster.map((id) => ({ id, pts: this.pts[id], note: `${TEAMS[this.team[id]].name} · ${this.taps[id]} taps${mvp.includes(id) ? ' · MVP' : ''}${id === underdog ? ' · UNDERDOG' : ''}${this.captains && this.captains.includes(id) ? ' · CAPTAIN' : ''}${moleNote[id] || ''}`, team: this.team[id] }));
    let headline = champ >= 0 ? `TEAM ${TEAMS[champ].name} WINS ${this.wins[champ]}–${this.wins[1 - champ]}` : 'A DEAD HEAT';
    if (this.moles && this.reveal) { const c = this.reveal.filter((r) => r.caught).length; headline += c === 2 ? ' · BOTH MOLES CAUGHT' : c === 1 ? ' · ONE MOLE GOT AWAY' : ' · BOTH MOLES GOT AWAY'; }
    this.finish(rows, { headline, teams: TEAMS });
  }
}
module.exports = Tug;
