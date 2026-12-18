'use strict';
// FREEZE! Musical statues, for real. Music on: everyone gets up and dances, phones down. Music cuts: the TV
// shows a pose, everyone strikes it and freezes. Then the whole room snitches: every phone taps who it saw
// move. Get snitched by enough of the room and you turn to ice and join the ice judges. The last few on the
// floor go to a POSE-OFF, where the room votes for the best statue, and that statue is the champ.
//
// Nothing here is judged by the phone: people watch people. The phone is only the ballot (and a cheat sheet
// for the pose, for anyone who can't see the TV).
const { BaseGame, Limiter, rand, shuffle, pick } = require('./base');

// Front-on poses a person can hold for a few seconds. Level 2 poses come after the first two rounds.
// The art for each lives in public/js/common/poses.js under the same id.
const POSES = [
  { id: 'hero', name: 'SUPERHERO', hint: 'Fists on hips, chin up', lv: 1 },
  { id: 'liberty', name: 'STATUE OF LIBERTY', hint: 'One arm up high', lv: 1 },
  { id: 'flex', name: 'BODYBUILDER', hint: 'Flex both arms', lv: 1 },
  { id: 'shock', name: 'SHOCKED', hint: 'Hands on your cheeks', lv: 1 },
  { id: 'robot', name: 'ROBOT', hint: 'Elbows bent, stiff as a bot', lv: 1 },
  { id: 'star', name: 'STARFISH', hint: 'Arms and legs out wide', lv: 1 },
  { id: 'disco', name: 'DISCO POINT', hint: 'One finger to the sky', lv: 1 },
  { id: 'teapot', name: 'LITTLE TEAPOT', hint: 'One hand on hip, one a spout', lv: 1 },
  { id: 'dab', name: 'THE DAB', hint: 'Face in your elbow, other arm out', lv: 1 },
  { id: 'surf', name: 'SURFER', hint: 'Knees bent, arms out', lv: 1 },
  { id: 'flamingo', name: 'FLAMINGO', hint: 'One leg up, arms out', lv: 2 },
  { id: 'plane', name: 'AEROPLANE', hint: 'Arms out wide, one leg back', lv: 2 },
  { id: 'ballet', name: 'BALLERINA', hint: 'Arms over your head, one foot up', lv: 2 },
  { id: 'karate', name: 'KARATE KICK', hint: 'One knee up, hands ready', lv: 2 },
  { id: 'tree', name: 'YOGA TREE', hint: 'Foot on your knee, hands up', lv: 2 },
  { id: 'runner', name: 'SPRINTER', hint: 'Mid-stride, arms pumping', lv: 2 },
];
const POSE_OFF = { id: 'free', name: 'YOUR BEST STATUE', hint: 'Freestyle. Make it legendary', lv: 3 };

const READY_SECS = 14; // the three rule panels
const FINAL_SECS = 7; // the pose-off explainer
const FREEZE_SECS = 5; // how long everyone holds the pose
const VOTE_SECS = 10;
const REVEAL_SECS = 5;
const CHAMP_SECS = 6;
const DONE_SECS = 6.5;
const ALL_IN_SECS = 1.2; // once every phone has voted, wait this long and reveal
const SNITCH_PTS = 50;
const SNITCH_MAX = 4;
const STATUE_PTS = 30;

class Freeze extends BaseGame {
  constructor(room, roster, opts) {
    super(room, roster, opts);
    const n = this.roster.length;
    this.alive = shuffle(this.roster);
    this.spots = this.alive.slice(); // where each critter stands on the floor, fixed for the game
    this.out = []; // { id, round, votes }
    this.finalN = n >= 8 ? 3 : 2;
    this.maxRounds = n <= 3 ? 3 : n <= 5 ? 4 : n <= 8 ? 5 : 7;
    this.round = 0;
    this.bpm = 112; this.beat0 = 0; this.musicOn = false;
    this.pose = null; this.used = new Set();
    this.poseoff = false; this.finalists = []; this.champ = null;
    this.votes = {}; this.tally = {}; this.iced = []; this.allInAt = 0;
    this.lim = {};
    this.snitchHits = {}; this.gotVotes = {}; this.statueVotes = {};
    this.couch = new Set();
    this.t0 = Date.now();
    this.setSub('ready', READY_SECS);
  }
  card(id) { const q = this.player(id) || {}; return { id, name: q.name, avatar: q.avatar, color: q.color }; }
  // Who stands on the floor right now: the pose-off only has the finalists.
  floor() { return this.poseoff ? this.finalists.filter((id) => this.alive.includes(id)) : this.alive; }
  // Everyone who gets a ballot: the whole roster (on the floor or iced) plus the couch.
  voters() { return [...this.roster, ...this.couch].filter((id) => this.player(id)?.connected); }

  // ---------- the music ----------
  startDance() {
    const now = Date.now();
    this.round++;
    this.bpm = Math.min(140, 112 + (this.round - 1) * 6);
    this.beat0 = now + 150;
    this.musicOn = true;
    // nobody knows when it stops: that's the whole game
    const secs = this.poseoff ? rand(6, 9) : this.round === 1 ? rand(9, 12) : rand(6, 11.5);
    this.votes = {}; this.tally = {}; this.iced = []; this.allInAt = 0; this.pose = null;
    this.setSub('dance', secs);
    this.tv({ t: 'ev', k: 'music', bpm: this.bpm, beat0: this.beat0, round: this.round, poseoff: this.poseoff });
    this.cueAll(this.voters(), 'soon');
  }
  pickPose() {
    if (this.poseoff) return POSE_OFF;
    const lv = this.round <= 2 ? 1 : 2;
    let pool = POSES.filter((p) => !this.used.has(p.id) && (lv === 2 || p.lv === 1));
    if (!pool.length) { this.used.clear(); pool = POSES.slice(); }
    // from round 3 the harder poses come up more often
    const hard = pool.filter((p) => p.lv === 2);
    const p = lv === 2 && hard.length && Math.random() < 0.65 ? pick(hard) : pick(pool);
    this.used.add(p.id);
    return p;
  }
  cut() {
    this.musicOn = false;
    this.pose = this.pickPose();
    this.setSub('freeze', FREEZE_SECS);
    this.tv({ t: 'ev', k: 'cut', pose: this.pose, round: this.round, poseoff: this.poseoff });
    this.cueAll(this.voters(), 'now');
  }
  startVote() {
    this.votes = {}; this.allInAt = 0;
    this.setSub('vote', VOTE_SECS);
    this.tv({ t: 'ev', k: 'vote', poseoff: this.poseoff });
    this.cueAll(this.voters(), 'soon');
  }
  // ---------- the clock ----------
  tick() {
    if (this.over) return;
    const now = Date.now();
    if (this.sub === 'ready' || this.sub === 'final') { if (now >= this.subEnds) this.startDance(); return; }
    if (this.sub === 'dance') { if (now >= this.subEnds) this.cut(); return; }
    if (this.sub === 'freeze') { if (now >= this.subEnds) this.startVote(); return; }
    if (this.sub === 'vote') {
      if (!this.allInAt) { const vs = this.voters(); if (vs.length && vs.every((id) => this.votes[id] !== undefined || !this.canVote(id))) this.allInAt = now; }
      if (now >= this.subEnds || (this.allInAt && now - this.allInAt >= ALL_IN_SECS * 1000)) this.reveal();
      return;
    }
    if (this.sub === 'reveal') { if (now >= this.subEnds) this.next(); return; }
    if (this.sub === 'done') { if (now >= this.subEnds) this.end(); }
  }
  // Someone with nobody else on the floor to vote for is not waited on.
  canVote(id) { return this.floor().some((c) => c !== id && this.here(c)); }
  next() {
    if (this.poseoff) return this.done();
    const late = Date.now() - this.t0 > (90 + 14 * this.roster.length) * 1000;
    if (this.alive.length <= this.finalN || this.round >= this.maxRounds || late) return this.startFinal();
    this.startDance();
  }
  // Players gone for good (not just a locked phone in a pocket) leave the floor quietly: nobody can vote
  // them out, so they'd otherwise coast into the pose-off. A minute's grace covers a pocketed phone.
  here(id) { const p = this.player(id); return !!p && (p.connected || Date.now() - (p.leftAt || 0) < 60000); }
  dropGone() {
    for (const id of this.alive.filter((x) => !this.here(x))) {
      this.alive = this.alive.filter((x) => x !== id);
      this.out.push({ id, round: this.round, votes: 0, left: true });
      this.room.dirty = true;
    }
  }
  startFinal() {
    this.poseoff = true;
    this.dropGone();
    if (!this.alive.length) return this.done();
    this.finalists = this.alive.slice();
    this.setSub('final', FINAL_SECS);
    this.tv({ t: 'ev', k: 'final', ids: this.finalists });
    this.cueAll(this.finalists, 'good');
  }
  // ---------- the vote ----------
  reveal() {
    if (!this.poseoff) this.dropGone();
    const cands = this.floor();
    const tally = {}; for (const id of cands) tally[id] = 0;
    const by = {};
    let cast = 0;
    for (const [v, to] of Object.entries(this.votes)) {
      cast++;
      if (to && to !== 'none' && Object.hasOwn(tally, to)) { tally[to]++; (by[to] = by[to] || []).push(v); }
    }
    this.tally = tally;
    if (this.poseoff) return this.crown(tally, by);
    for (const id of cands) this.gotVotes[id] = (this.gotVotes[id] || 0) + tally[id];
    // Snitched out: at least two votes and a quarter of the ballots. Big floors lose up to two a round.
    const need = Math.max(2, Math.ceil(cast * 0.25));
    const order = cands.filter((id) => tally[id] >= need).sort((a, b) => tally[b] - tally[a]);
    const room = this.alive.length - 2; // the floor never drops below two
    let outs = order.slice(0, Math.max(0, Math.min(this.alive.length > 8 ? 2 : 1, room)));
    // a tie at the cut-off: the whole tied group goes, unless that would empty the floor, then none of them do
    if (outs.length) {
      const last = tally[outs[outs.length - 1]];
      const tied = order.filter((id) => tally[id] === last);
      const above = outs.filter((id) => tally[id] > last);
      outs = above.length + tied.length <= room ? [...above, ...tied] : above;
    }
    this.iced = outs.slice();
    this.setSub('reveal', REVEAL_SECS);
    this.tv({ t: 'ev', k: 'reveal', tally, iced: this.iced, need, cast });
    if (!outs.length) this.tv({ t: 'ev', k: 'solid' });
    for (const id of outs) this.zap(id, tally[id], by[id] || []);
    for (const id of cands) if (!outs.includes(id)) this.cue(id, 'good');
  }
  zap(id, votes, by) {
    if (!this.alive.includes(id) || this.over) return;
    this.alive = this.alive.filter((x) => x !== id);
    this.out.push({ id, round: this.round, votes });
    const snitches = by.filter((v) => v !== id);
    for (const v of snitches) {
      this.snitchHits[v] = (this.snitchHits[v] || 0) + 1;
      this.phone(v, { t: 'ev', k: 'fzGotEm', name: this.name(id) });
    }
    this.tv({ t: 'ev', k: 'zap', id, votes, by: snitches.slice(0, 12), left: this.alive.length });
    this.phone(id, { t: 'ev', k: 'fzIced', votes });
    this.cue(id, 'bad');
    this.room.dirty = true;
  }
  crown(tally, by) {
    const all = this.floor(), live = all.filter((id) => this.here(id));
    const cands = live.length ? live : all;
    for (const id of cands) this.statueVotes[id] = tally[id];
    // most votes wins; a tie goes to whoever the room snitched on least all game, then a coin flip
    const coin = new Map(cands.map((id) => [id, Math.random()]));
    const best = cands.slice().sort((a, b) => (tally[b] - tally[a]) || ((this.gotVotes[a] || 0) - (this.gotVotes[b] || 0)) || (coin.get(a) - coin.get(b)));
    this.champ = best[0] || null;
    this.setSub('reveal', CHAMP_SECS);
    this.tv({ t: 'ev', k: 'champ', id: this.champ, votes: this.champ ? tally[this.champ] : 0, tally, by: this.champ ? (by[this.champ] || []).slice(0, 12) : [] });
    if (this.champ) { this.cue(this.champ, 'good'); this.phone(this.champ, { t: 'ev', k: 'fzChamp' }); }
  }
  done() {
    this.musicOn = true; // the champ gets their song back
    this.beat0 = Date.now();
    this.setSub('done', DONE_SECS);
    this.tv({ t: 'ev', k: 'done', ids: this.champ ? [this.champ] : [], bpm: this.bpm, beat0: this.beat0 });
  }
  // ---------- input: one ballot each ----------
  vote(p, m) {
    const id = p.id;
    if (this.sub !== 'vote' || m.k !== 'vote') return;
    if (!this.lim[id]) this.lim[id] = new Limiter(4, 4);
    if (!this.lim[id].take(1)) return;
    const to = String(m.to || '').slice(0, 40);
    if (to === 'none') { if (this.poseoff) return; }
    else if (to === id || !this.floor().includes(to) || !this.here(to)) return;
    const first = this.votes[id] === undefined;
    this.votes[id] = to;
    this.allInAt = 0; // a changed vote restarts the short wait
    if (first) this.tv({ t: 'ev', k: 'voted', id });
    this.room.dirty = true;
  }
  input(p, m) { if (m && typeof m.k === 'string') this.vote(p, m); }
  gallery(p, m) {
    if (!m || typeof m.k !== 'string') return;
    if (!this.couch.has(p.id)) { if (this.couch.size >= 16) return; this.couch.add(p.id); this.room.dirty = true; }
    this.vote(p, m);
  }
  // ---------- snapshots ----------
  common() {
    const voters = this.voters();
    const showPose = this.sub === 'freeze' || this.sub === 'vote' || this.sub === 'reveal';
    return {
      sub: this.sub, ends: this.subEnds, round: this.round, maxRounds: this.maxRounds, poseoff: this.poseoff,
      pose: showPose ? this.pose : null,
      left: this.alive.length, music: this.musicOn ? 1 : 0, bpm: this.bpm, beat0: this.beat0,
      votedN: this.sub === 'vote' ? voters.filter((id) => this.votes[id] !== undefined).length : 0, voterN: voters.length,
      champ: this.champ && (this.sub === 'reveal' || this.sub === 'done') ? this.card(this.champ) : null,
    };
  }
  ballot(id) {
    const floorNow = this.floor();
    return {
      ...this.common(),
      onFloor: floorNow.includes(id), finalist: this.poseoff && this.finalists.includes(id),
      cands: this.sub === 'vote' ? this.spots.filter((x) => floorNow.includes(x) && x !== id && this.here(x)).map((x) => this.card(x)) : [],
      myVote: this.votes[id] === undefined ? null : this.votes[id],
      tally: this.sub === 'reveal' ? this.tally : null, iced: this.sub === 'reveal' ? this.iced : [],
    };
  }
  galleryState(p) {
    const b = { ...this.ballot(p.id), alive: false, couch: true };
    if (!this.couch.has(p.id) && this.couch.size >= 16) b.cands = []; // the judges' bench is full: watch only
    return b;
  }
  phoneState(p) {
    const id = p.id;
    const o = this.out.find((x) => x.id === id);
    return { ...this.ballot(id), alive: !o, outRound: o ? o.round : 0, outVotes: o ? o.votes : 0, outLeft: !!o?.left, place: this.placeOf(id) };
  }
  tvState() {
    return {
      ...this.common(), alive: this.alive, spots: this.spots, out: this.out, finalN: this.finalN, finalists: this.finalists,
      voted: this.sub === 'vote' ? Object.keys(this.votes) : [], tally: this.sub === 'reveal' ? this.tally : null, iced: this.sub === 'reveal' ? this.iced : [],
      crew: [...this.out.map((o) => o.id), ...[...this.couch].filter((id) => this.player(id)?.connected)],
    };
  }
  // Champ first, then the rest of the pose-off by statue votes, then the iced, last iced ranking highest.
  ranking() {
    const fin = this.finalists.length ? this.finalists.filter((id) => this.alive.includes(id)) : this.alive.slice();
    const top = fin.slice().sort((a, b) => (a === this.champ ? -1 : b === this.champ ? 1 : 0) || ((this.statueVotes[b] || 0) - (this.statueVotes[a] || 0)));
    const order = [...top, ...this.alive.filter((id) => !top.includes(id)), ...this.out.slice().reverse().map((o) => o.id)];
    for (const id of this.roster) if (!order.includes(id)) order.push(id);
    return order;
  }
  placeOf(id) { const i = this.ranking().indexOf(id); return i < 0 ? this.roster.length : i + 1; }
  end() {
    if (this.over) return;
    const n = this.roster.length;
    const order = this.ranking();
    const fin = new Set(this.finalists);
    order.forEach((id, r) => {
      this.add(id, Math.round(800 * (n > 1 ? (n - 1 - r) / (n - 1) : 1)) + (id === this.champ ? 250 : fin.has(id) ? 80 : 0));
      this.add(id, Math.min(SNITCH_MAX, this.snitchHits[id] || 0) * SNITCH_PTS + (this.statueVotes[id] || 0) * STATUE_PTS);
    });
    const rows = order.map((id) => {
      const o = this.out.find((x) => x.id === id);
      const bits = [id === this.champ ? 'Best statue in the house' : fin.has(id) ? 'Made the pose-off' : o ? (o.left ? `left in round ${o.round}` : `iced in round ${o.round}`) : 'Still standing'];
      if (fin.has(id) && this.statueVotes[id]) bits.push(`${this.statueVotes[id]} statue vote${this.statueVotes[id] === 1 ? '' : 's'}`);
      if (this.snitchHits[id]) bits.push(`spotted ${this.snitchHits[id]} mover${this.snitchHits[id] === 1 ? '' : 's'}`);
      return { id, pts: this.pts[id], note: bits.join(' · ') };
    });
    const headline = this.champ ? `${this.name(this.champ)} struck the best statue` : 'Nobody cracked';
    this.finish(rows, { headline });
  }
}
Freeze.POSES = POSES;
module.exports = Freeze;
