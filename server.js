#!/usr/bin/env node
'use strict';
// COUCH CLASH — party arcade server. Zero dependencies: `node server.js`
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { handleUpgrade } = require('./lib/ws');
const { BotBrain, BOT_NAMES } = require('./lib/bots');
const { stem } = require('./lib/content');
const { Night } = require('./lib/moments');
const { Hall } = require('./lib/hall');
const GAMES = {
  scribble: require('./lib/games/scribble'),
  tug: require('./lib/games/tug'),
  zoomies: require('./lib/games/zoomies'),
  boom: require('./lib/games/boom'),
  quickdraw: require('./lib/games/quickdraw'),
  freeze: require('./lib/games/freeze'),
  hotseat: require('./lib/games/hotseat'),
};
const INTRO_SECS = 24; // the rules screen before each game (was 10: too fast to read)
const MIN_PLAYERS = { scribble: 2, tug: 2, zoomies: 1, boom: 2, quickdraw: 2, freeze: 3, hotseat: 3 };
const GAME_ORDER = ['scribble', 'tug', 'zoomies', 'boom', 'quickdraw', 'freeze', 'hotseat'];

const args = process.argv.slice(2);
const argVal = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const PORT = +(process.env.PORT || argVal('--port', 8080));
const START_BOTS = +argVal('--bots', 0);
const DEMO = process.argv.includes('--demo'); // bots run the whole show by themselves (for trying it solo)
const PUBLIC_URL = process.env.PUBLIC_URL || argVal('--url', '');
// Hall of fame file (champions, records, rivalries). Tests pass a temp path so they never write into the repo.
const HALL_FILE = path.resolve(argVal('--hall', path.join(__dirname, 'data', 'hall.json')));
const MAX_PLAYERS = 16;
const BOUNTY = 150; // what the night's leader loses to whoever beats them in a game
const HEAD_START = 100; // on a rematch, everyone but last night's champ starts with this
const NUM_AVATARS = 16;
const COURT_SECS = 20; // room court: how long the vote stays open
const COURT_REVEAL_SECS = 7.5; // drumroll, gavel, bonus
const COURT_BONUS = 50;
const COURT_MIN = 3; // a game needs at least this many players for a court session
// One funny question per game, picked for the game just played. Kind-funny: every verdict is a little trophy.
const COURT_QS = {
  scribble: [{ q: 'BEST DRAWING?', title: 'MASTERPIECE' }, { q: 'WORST DRAWING?', title: 'BEAUTIFULLY TERRIBLE' }, { q: 'WHO GUESSED THE WEIRDEST STUFF?', title: 'WILDEST GUESSER' }, { q: 'SECRET ART SCHOOL GRADUATE?', title: 'TOP OF THE CLASS' }],
  tug: [{ q: 'WHO PULLED HARDEST?', title: 'BICEPS OF STEEL' }, { q: 'WHO WAS ALL TALK?', title: 'ALL TALK' }, { q: 'WHO WOULD YOU WANT ON A REAL ROPE?', title: 'FIRST PICK FOREVER' }, { q: 'LOUDEST TRASH TALKER?', title: 'MOUTH OF THE COUCH' }],
  boom: [{ q: 'WHO\'S A MENACE?', title: 'CERTIFIED MENACE' }, { q: 'WHO CHOKED HARDEST?', title: 'CHOKED IT' }, { q: 'COOLEST UNDER PRESSURE?', title: 'ICE IN THE VEINS' }, { q: 'WHO SHOULD NEVER HOLD A REAL BOMB?', title: 'BUTTERFINGERS' }],
  quickdraw: [{ q: 'FASTEST HANDS IN THE WEST?', title: 'FASTEST HANDS' }, { q: 'WHO FLINCHED AT EVERYTHING?', title: 'TWITCHY' }, { q: 'BEST POKER FACE?', title: 'STONE COLD' }],
  freeze: [{ q: 'BEST DANCE MOVES?', title: 'DANCE MACHINE' }, { q: 'WHO WOULD WIN A REAL DANCE-OFF?', title: 'DANCE-OFF CHAMP' }, { q: 'BIGGEST SNITCH?', title: 'THE SNITCH' }],
  hotseat: [{ q: 'BEST POKER FACE?', title: 'POKER FACE' }, { q: 'WHO KNOWS THIS ROOM BEST?', title: 'MIND READER' }, { q: 'WHO GAVE THE WILDEST ANSWER?', title: 'FULL OF SURPRISES' }],
  zoomies: [{ q: 'GOODEST DOG?', title: 'GOODEST DOG' }, { q: 'WHO CHOKED HARDEST?', title: 'CHOKED IT' }, { q: 'WHO CHASED THE SQUIRREL?', title: 'SQUIRREL BRAIN' }, { q: 'ZOOMIEST ZOOMER?', title: 'MAXIMUM ZOOMIES' }],
};
// House words: the room's own secret words (Scribble) and bomb categories (Tick Tick Boom), added in the lobby.
const HOUSE = { word: { key: 'words', len: 24 }, cat: { key: 'cats', len: 28 } };
const HOUSE_MAX = 40; // per list, for the whole room
const HOUSE_PER_PLAYER = 5; // per list, per player
const PUB = path.join(__dirname, 'public');
// ---------- the night's arc (drop 3): three acts, the room votes the next game, finale catch-up powers ----------
// Warm-up (the first ARC.warm games, normal points), Main event (double points), Finale (the last game, double
// points plus catch-up powers for the players at the bottom). A night is ARC.min..ARC.max games long; once every
// game has been played the vote offers remixes (a game played again with a twist, see BaseGame.REMIXES).
// ARC_PACE (tests and screenshot runs only) stretches the vote and act-card timings so slow headless captures can catch them.
const PACE = Math.min(6, Math.max(1, +process.env.ARC_PACE || 1));
const ARC = { min: 6, max: 8, warm: 2, voteSecs: 12 * PACE, revealMs: 3800 * PACE, soloMs: 2600 * PACE, firstMs: 1500, actMs: { warm: 4300 * PACE, main: 4800 * PACE, finale: 8600 * PACE } };
const ACTS = { warm: { name: 'WARM-UP', mult: 1 }, main: { name: 'MAIN EVENT', mult: 2 }, finale: { name: 'FINALE', mult: 2 } };
// Catch-up powers, dealt from the bottom of the board up: last place gets the rocket.
const POWERS = { rocket: { mult: 3 }, pickpocket: { pts: 250 }, headstart: { pts: 200 } };
const POWER_DECK = ['rocket', 'pickpocket', 'headstart'];
const shuffleArr = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const remixesOf = (id) => (Object.hasOwn(GAMES, id) && Array.isArray(GAMES[id].REMIXES) ? GAMES[id].REMIXES : []);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon' };

function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push({ name, ip: a.address });
  }
  const score = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3);
  return out.sort((a, b) => score(a.ip) - score(b.ip) || (a.name.startsWith('en') ? -1 : 1));
}
function makeCode() { const L = 'BCDFGHJKLMNPQRSTVWXZ'; let s = ''; for (let i = 0; i < 4; i++) s += L[(Math.random() * L.length) | 0]; return s; }
function cleanName(s) { return String(s || '').replace(/[^\p{L}\p{N} '!?.\-_]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).toUpperCase(); }
// Like cleanName, but keeps the case and allows a longer phrase ("things in Dave's car").
function cleanHouse(s, len) { return String(typeof s === 'string' ? s : '').slice(0, 200).replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N} '!?.\-_&,]/gu, '').replace(/\s+/g, ' ').trim().slice(0, len).trim(); }

class Room {
  constructor() {
    this.code = makeCode();
    this.players = new Map();
    this.tvs = new Set();
    this.conns = new Map(); // conn -> {role, pid}
    this.phase = 'lobby';
    this.phaseEnds = 0;
    this.phaseData = {};
    this.game = null; this.gameId = null;
    this.played = [];
    this.dirty = true;
    this.lastSent = new Map();
    this.bots = [];
    this.botShared = { autoHost: DEMO, houseWords: DEMO }; // bots only add house words in demo mode
    this.seq = 0;
    this.night = 1; // rematches keep counting nights; series wins live on each player
    this.lastChamp = null;
    // Part D: the room's house words live for the whole session, across nights. Parts A and B read these lists.
    this.house = { words: [], cats: [] };
    this.court = null; // { votes: Map(voterId -> targetId) } while a court phase is on
    this.courtUsed = new Set(); // court questions asked tonight
    this.arc = this.newArc();
    this.vote = null; // { votes: Map(playerId -> option index), at: Map } while the room votes the next game
    this.lastTick = Date.now();
    this.bootAt = Date.now();
    this.story = new Night(this); // the night's moments, for the highlight reel (wraps sendTv to listen)
    this.hall = new Hall(HALL_FILE);
    this.hallKey = ''; this.hallView = null;
    setInterval(() => this.tick(), 50);
    setInterval(() => this.sendAll({ t: 'time', now: Date.now() }), 5000);
  }
  // ---------- connections ----------
  attach(conn) {
    this.conns.set(conn, { role: null });
    conn.send(JSON.stringify({ t: 'time', now: Date.now() }));
    conn.on('message', (raw) => { let m; try { m = JSON.parse(raw); } catch { return; } this.handle(conn, m); });
    conn.on('close', () => this.detach(conn));
  }
  detach(conn) {
    const c = this.conns.get(conn); this.conns.delete(conn); this.lastSent.delete(conn);
    if (!c) return;
    if (c.role === 'tv') this.tvs.delete(conn);
    if (c.role === 'phone') {
      const p = this.players.get(c.pid);
      if (p && p.conn === conn) { p.conn = null; p.connected = false; p.leftAt = Date.now(); this.dirty = true; }
    }
  }
  handle(conn, m) {
    const c = this.conns.get(conn); if (!c) return;
    if (m.t === 'ping') return;
    if (m.t === 'hello') {
      if (m.role === 'tv') {
        c.role = 'tv'; this.tvs.add(conn); this.lastSent.delete(conn); this.dirty = true;
        if (this.game && this.phase === 'play') { const sync = this.game.tvSync(); if (sync) conn.send(JSON.stringify(sync)); }
        return;
      }
      return this.joinPhone(conn, c, m);
    }
    if (c.role === 'tv') { if (m.t === 'host') this.hostAction(null, m); else if (m.t === 'resync' && this.game && this.phase === 'play') { const sync = this.game.tvSync(); if (sync) this.send(conn, sync); } return; }
    if (c.role !== 'phone') return;
    const p = this.players.get(c.pid); if (!p) return;
    if (m.t === 'profile') return this.profile(p, m);
    if (m.t === 'host') return this.hostAction(p, m);
    if (m.t === 'emote') return this.emote(p, m);
    if (m.t === 'house') return this.houseAdd(p, m);
    if (m.t === 'court') return this.courtVote(p, m);
    if (m.t === 'vote') return this.arcVote(p, m);
    if (m.t === 'bet') { if (this.game && this.phase === 'play' && this.game.bets) this.game.bets.place(p, m); return; }
    if (m.t === 'in' && this.game && this.phase === 'play') {
      if (this.game.has(p.id)) this.game.input(p, m);
      // Not in this game's roster (joined late or sat it out): the game's gallery hook gives them a job.
      else if (p.connected) { try { this.game.gallery(p, m); } catch (e) { console.error('game gallery error', e); } }
    }
  }
  // Reactions: a bubble pops over the player's critter on the TV. Open in every phase, so whoever
  // is waiting (knocked out, picked last, finished first) can still shout at the screen.
  emote(p, m) {
    const now = Date.now();
    if (now - (p.lastEmote || 0) < (this.phase === 'play' ? 900 : 550)) return;
    p.lastEmote = now;
    this.sendTv({ t: 'ev', k: 'emote', id: p.id, e: Math.max(0, Math.min(7, m.e | 0)) });
  }
  joinPhone(conn, c, m) {
    const pid = String(m.pid || '').slice(0, 40);
    if (!pid) return;
    let p = this.players.get(pid);
    if (!p) {
      if (String(m.code || '').toUpperCase().trim() !== this.code) { conn.send(JSON.stringify({ t: 'err', k: 'code' })); return; }
      if (this.players.size >= MAX_PLAYERS) { this.prune(); }
      if (this.players.size >= MAX_PLAYERS) { conn.send(JSON.stringify({ t: 'err', k: 'full' })); return; }
      const name = cleanName(m.name) || 'PLAYER';
      p = { id: pid, name: this.uniqueName(name), avatar: this.freeSlot('avatar', m.avatar), color: this.freeSlot('color', m.color), score: this.night > 1 ? HEAD_START : 0, series: 0, connected: false, conn: null, joinedAt: ++this.seq, bot: !!m.bot };
      this.players.set(pid, p);
    } else if (m.name && this.phase === 'lobby') {
      const nm = cleanName(m.name); if (nm && nm !== p.name) p.name = this.uniqueName(nm, p.id);
    }
    if (p.conn && p.conn !== conn) { try { p.conn.close(); } catch {} }
    c.role = 'phone'; c.pid = pid;
    p.conn = conn; p.connected = true; p.leftAt = 0;
    this.lastSent.delete(conn);
    this.ensureHost();
    this.dirty = true;
  }
  prune() { // drop long-gone players while in lobby, to free seats
    if (this.phase !== 'lobby') return;
    for (const [id, p] of this.players) if (!p.connected && Date.now() - p.leftAt > 60000) this.players.delete(id);
  }
  uniqueName(name, selfId) {
    let n = name, i = 2;
    const taken = () => [...this.players.values()].some((q) => q.id !== selfId && q.name === n);
    while (taken()) n = name.slice(0, 10) + i++;
    return n;
  }
  freeSlot(kind, want) {
    const used = new Set([...this.players.values()].map((p) => p[kind]));
    want = want | 0;
    if (want >= 0 && want < NUM_AVATARS && !used.has(want) && Number.isInteger(+want)) return want;
    for (let i = 0; i < NUM_AVATARS; i++) if (!used.has(i)) return i;
    return 0;
  }
  profile(p, m) {
    if (m.avatar != null) { const a = m.avatar | 0; if (a >= 0 && a < NUM_AVATARS && ![...this.players.values()].some((q) => q !== p && q.avatar === a)) p.avatar = a; }
    if (m.color != null) { const a = m.color | 0; if (a >= 0 && a < NUM_AVATARS && ![...this.players.values()].some((q) => q !== p && q.color === a)) p.color = a; }
    if (m.name && this.phase === 'lobby') { const nm = cleanName(m.name); if (nm) p.name = this.uniqueName(nm, p.id); }
    this.dirty = true;
  }
  ensureHost() {
    const h = [...this.players.values()].find((p) => p.host);
    const humans = [...this.players.values()].filter((p) => p.connected && !p.bot).sort((a, b) => a.joinedAt - b.joinedAt);
    if (h && h.connected && !h.bot) return;
    if (h && !h.bot && Date.now() - (h.leftAt || 0) < 15000 && !h.connected) return; // grace for reconnect
    if (!humans.length) { if (h && h.bot) return; const b = [...this.players.values()].find((p) => p.connected && p.bot && this.botShared.autoHost); if (h) h.host = false; if (b) b.host = true; return; }
    if (h) h.host = false;
    humans[0].host = true;
    this.dirty = true;
  }
  // ---------- host flow ----------
  hostAction(p, m) {
    if (p && !p.host) return;
    const a = m.a;
    if (a === 'bots') return this.setBots(Math.max(0, Math.min(15, m.n | 0)));
    if (a === 'end' && this.phase === 'play' && this.game) { this.game.end ? this.game.end() : null; return; }
    if (a === 'lobby') { this.stopGame(); this.setPhase('lobby'); return; }
    switch (this.phase) {
      case 'lobby': if (a === 'start' || a === 'next') this.startSelect(); break;
      case 'select':
        if (a === 'pick' && typeof m.game === 'string' && Object.hasOwn(GAMES, m.game)) this.startIntro(m.game);
        else if (a === 'final') this.toFinal();
        else if (a === 'next') this.voteGo(true); // skip the vote: the leader (or the winner, once revealed) goes now
        break;
      case 'intro': if (a === 'next' || a === 'skip') this.startGame(); break;
      case 'results': if (a === 'next') this.afterResults(); break;
      case 'court': if (a === 'next' || a === 'skip') { if (this.phaseData.step === 'vote') this.courtReveal(); else this.toScoreboard(); } break;
      case 'scoreboard': if (a === 'next') this.afterBoard(); break;
      case 'reel': if (a === 'next') this.reelSkip(); else if (a === 'skip') this.toFinal(); break;
      case 'final': if (a === 'again' || a === 'next') this.rematch(); break;
    }
  }
  setPhase(phase, secs = 0, data = {}) {
    if (phase !== 'court') this.court = null;
    if (phase !== 'select') this.vote = null;
    this.phase = phase; this.phaseEnds = secs ? Date.now() + secs * 1000 : 0; this.phaseData = data; this.dirty = true;
    this.sendTv({ t: 'ev', k: 'phase', phase });
  }
  roster() { return [...this.players.values()].filter((p) => p.connected).sort((a, b) => a.joinedAt - b.joinedAt); }
  // remix: a twist object from the vote, or undefined to choose one (a game already played tonight gets a twist
  // if it has any; a game without remixes just plays again as normal).
  startIntro(id, remix) {
    if (typeof id !== 'string' || !Object.hasOwn(GAMES, id)) return false;
    if (this.roster().length < MIN_PLAYERS[id]) { this.sendTv({ t: 'ev', k: 'toast', text: `Need ${MIN_PLAYERS[id]}+ players for that one` }); return false; }
    if (!this.arc.len) this.arc.len = this.arcLen();
    if (remix === undefined) remix = this.arc.log.some((e) => e.game === id) ? this.pickTwist(id) : null;
    const slot = this.arc.log.length, act = this.actOf(slot);
    this.arc.cur = { game: id, remix: remix || null, slot, act };
    this.gameId = id;
    // Long enough for the whole room to read the rules aloud; a twist adds a card to read. The host can skip.
    this.setPhase('intro', remix ? INTRO_SECS + 6 : INTRO_SECS, { game: id, remix: remix || null, act, mult: ACTS[act].mult, slot });
    return true;
  }
  startGame() {
    const roster = this.roster();
    if (roster.length < MIN_PLAYERS[this.gameId]) { this.startSelect(); return; }
    this.phase = 'play'; this.phaseEnds = 0; this.phaseData = {};
    const cur = this.arc.cur && this.arc.cur.game === this.gameId ? this.arc.cur : null;
    this.game = new GAMES[this.gameId](this, roster, { remix: cur && cur.remix ? cur.remix.id : null });
    this.dirty = true;
    this.sendTv({ t: 'ev', k: 'phase', phase: 'play' });
  }
  stopGame() { if (this.game) this.game.over = true; this.game = null; }
  gameOver({ awards, rows, ...extra }) {
    const prev = {};
    for (const p of this.players.values()) prev[p.id] = p.score;
    const crowned = this.crownId();
    const arcRes = this.arcScore(awards, rows); // act multiplier and finale powers (scales awards and rows in place)
    for (const [id, pts] of Object.entries(awards)) { const p = this.players.get(id); if (p) p.score += pts; }
    if (!this.played.includes(this.gameId)) this.played.push(this.gameId);
    rows.sort((a, b) => b.pts - a.pts);
    if (arcRes) arcRes.steals = this.pickpockets(rows);
    const bounty = this.claimBounty(crowned, rows);
    const gid = this.gameId;
    try { this.story.gameOver(gid, this.game, rows, bounty, extra.headline); } catch (e) { console.error('moments gameOver error', e); }
    this.game = null;
    this.setPhase('results', 11, { game: gid, rows, prev, bounty, court: rows.length >= COURT_MIN && !!COURT_QS[gid], arc: arcRes, ...extra });
  }
  // The crown sits on the night's outright leader. Anyone who wins a game the crown holder played in
  // steals a bounty off them, so the leader always has a target on their back.
  crownId() {
    const b = this.board();
    if (!b.length || b[0].score <= 0 || (b[1] && b[1].score === b[0].score)) return null;
    return b[0].id;
  }
  claimBounty(crowned, rows) {
    if (!crowned || rows.length < 3 || !rows.some((r) => r.id === crowned)) return null;
    const top = rows[0], mine = rows.find((r) => r.id === crowned);
    if (top && mine && top.team != null && top.team === mine.team) return null; // no stealing from your own teammate
    if (!top || top.id === crowned || top.pts <= (rows.find((r) => r.id === crowned) || {}).pts) return null;
    const from = this.players.get(crowned), to = this.players.get(top.id);
    if (!from || !to) return null;
    const pts = Math.min(BOUNTY, Math.max(0, from.score));
    if (!pts) return null;
    from.score -= pts; to.score += pts;
    return { from: from.id, to: to.id, pts };
  }
  // Court runs between results and the scoreboard, so the scoreboard's prev (taken before the game) counts the court bonus as part of the gain.
  toScoreboard() { const v = this.phase === 'court' ? this.phaseData.verdict : null; this.court = null; this.setPhase('scoreboard', 16, { prev: this.phaseData.prev || {}, game: this.phaseData.game, board: this.board(), crown: this.crownId(), grudge: this.grudge(), bounty: this.phaseData.bounty || null, court: v && v.ids.length ? { ids: v.ids, pts: v.pts } : null }); }
  afterResults() {
    const d = this.phaseData;
    const cands = (d.rows || []).map((r) => r.id).filter((id) => this.players.has(id));
    if (!d.court || cands.length < COURT_MIN) return this.toScoreboard();
    this.courtStart(d, cands);
  }
  // ---------- room court ----------
  // Everyone votes on their phone for someone who played the game just gone. Votes are secret; the TV only
  // shows who has voted. The verdict gets a small bonus that lands before the scoreboard.
  courtStart(d, cands) {
    const pool = COURT_QS[d.game] || [];
    let fresh = pool.filter((q) => !this.courtUsed.has(d.game + q.q));
    if (!fresh.length) { for (const q of pool) this.courtUsed.delete(d.game + q.q); fresh = pool; }
    const q = fresh[(Math.random() * fresh.length) | 0];
    this.courtUsed.add(d.game + q.q);
    this.court = { votes: new Map() };
    this.setPhase('court', COURT_SECS, { game: d.game, prev: d.prev || {}, bounty: d.bounty || null, q: q.q, title: q.title, cands, voted: [], step: 'vote', bonus: COURT_BONUS, total: COURT_SECS });
    this.sendAll({ t: 'ev', k: 'court', step: 'vote' });
  }
  courtVoters() { // connected players who have someone (other than themselves) to vote for
    const c = this.phaseData.cands || [];
    return this.roster().filter((p) => c.some((id) => id !== p.id));
  }
  courtVote(p, m) {
    if (this.phase !== 'court' || this.phaseData.step !== 'vote' || !this.court || !p.connected) return;
    if (this.court.votes.has(p.id)) return;
    const to = typeof m.id === 'string' ? m.id : '';
    if (!to || to === p.id || !(this.phaseData.cands || []).includes(to)) return;
    this.court.votes.set(p.id, to);
    this.phaseData.voted = [...this.court.votes.keys()];
    this.dirty = true;
    this.sendTv({ t: 'ev', k: 'voted', id: p.id });
    this.courtCheck();
  }
  courtCheck() {
    if (this.phase !== 'court' || this.phaseData.step !== 'vote' || !this.court) return;
    const voters = this.courtVoters();
    if (voters.length && voters.every((p) => this.court.votes.has(p.id))) this.courtReveal();
  }
  courtReveal() {
    if (this.phase !== 'court' || this.phaseData.step !== 'vote') return;
    const votes = {};
    for (const [voter, to] of (this.court ? this.court.votes : new Map())) if (this.players.has(voter) && this.players.has(to)) votes[to] = (votes[to] || 0) + 1;
    const top = Math.max(0, ...Object.values(votes));
    const ids = top > 0 ? Object.keys(votes).filter((id) => votes[id] === top) : [];
    for (const id of ids) { const p = this.players.get(id); if (p) p.score += COURT_BONUS; }
    try { this.story.verdict(this.phaseData.game, this.phaseData.title, ids); } catch (e) { console.error('moments verdict error', e); }
    const verdict = { ids, pts: ids.length ? COURT_BONUS : 0, top, votes, hung: !ids.length || ids.length > 3, none: !ids.length, n: this.court ? this.court.votes.size : 0 };
    this.phaseData = { ...this.phaseData, step: 'reveal', verdict };
    this.phaseEnds = Date.now() + COURT_REVEAL_SECS * 1000;
    this.dirty = true;
    this.sendAll({ t: 'ev', k: 'court', step: 'reveal' });
    for (const id of ids) this.sendPhone(id, { t: 'ev', k: 'verdict', pts: COURT_BONUS, title: this.phaseData.title });
  }
  // ---------- house words ----------
  houseAdd(p, m) {
    const kind = m.kind === 'cat' ? 'cat' : m.kind === 'word' ? 'word' : null;
    if (!kind) return;
    const reply = (ok, why) => this.sendPhone(p.id, { t: 'ev', k: 'house', ok, why: why || '', kind, mine: (p.house || {})[kind] || 0, max: HOUSE_PER_PLAYER });
    if (this.phase !== 'lobby' && this.phase !== 'select') return reply(false, 'closed');
    const now = Date.now();
    if (now - (p.lastHouse || 0) < 700) return reply(false, 'slow');
    p.lastHouse = now;
    const { key, len } = HOUSE[kind];
    let text = cleanHouse(m.text, len);
    if (kind === 'word') text = text.toLowerCase();
    if (text.replace(/[^\p{L}\p{N}]/gu, '').length < 2) return reply(false, 'short');
    if (kind === 'word' && stem(text).length < 2) return reply(false, 'letters'); // Scribble matches guesses on a to z and digits
    p.house = p.house || { word: 0, cat: 0 };
    if (p.house[kind] >= HOUSE_PER_PLAYER) return reply(false, 'mine');
    const list = this.house[key];
    if (list.length >= HOUSE_MAX) return reply(false, 'full');
    if (list.some((w) => w.toLowerCase() === text.toLowerCase())) return reply(false, 'dupe');
    list.push(text); p.house[kind]++;
    this.dirty = true;
    reply(true);
    this.sendTv({ t: 'ev', k: 'house', kind, id: p.id, n: this.house.words.length + this.house.cats.length });
  }
  // Two people at the top within a whisker of each other: the TV calls it out.
  grudge() {
    const b = this.board().filter((r) => (this.players.get(r.id) || {}).connected);
    if (b.length < 3 || b[0].score <= 0) return null;
    const gap = b[0].score - b[1].score;
    return gap <= Math.max(80, b[0].score * 0.12) ? [b[0].id, b[1].id] : null;
  }
  afterBoard() { if (this.arc.len && this.arc.log.length >= this.arc.len) this.toFinal(); else this.startSelect(); }
  // The single way to end a night: the highlight reel first (if there is anything to show), then the final.
  toFinal() {
    if (this.phase !== 'reel') {
      let plan = null;
      try { plan = this.story.plan(); } catch (e) { console.error('reel plan error', e); }
      if (plan) {
        this.setPhase('reel', plan.total / 1000, { start: Date.now(), total: plan.total, awardsAt: plan.awardsAt, segs: plan.segs, night: this.night });
        this.reelMine = plan.mine;
        return;
      }
    }
    this.reelMine = null;
    this.crownNight();
  }
  // Host taps NEXT during the reel: jump to the awards, or if they're already on, to the final.
  reelSkip() {
    const d = this.phaseData, now = Date.now();
    if (now - d.start + 1500 < d.awardsAt && d.awardsAt < d.total) {
      d.start = now - d.awardsAt;
      this.phaseEnds = d.start + d.total; this.phaseData = { ...d }; this.dirty = true;
      this.sendAll({ t: 'ev', k: 'reelSkip' });
    } else this.toFinal();
  }
  crownNight() {
    const board = this.board();
    const champ = board[0] && board[0].score > 0 ? this.players.get(board[0].id) : null;
    // Count each night's win once, even if the host goes back to the lobby and crowns again.
    // If the host crowns again later the same night with a new leader, the star moves to them.
    if (this.crownedNight === this.night && this.lastChamp !== (champ ? champ.id : null)) { const old = this.players.get(this.lastChamp); if (old && old.series) old.series--; this.crownedNight = null; }
    if (this.crownedNight !== this.night) { this.crownedNight = this.night; if (champ) champ.series = (champ.series || 0) + 1; this.lastChamp = champ ? champ.id : null; }
    let records = [];
    try { records = this.recordHall(champ, board); } catch (e) { console.error('hall of fame error', e); }
    this.setPhase('final', 0, { board, night: this.night, champ: champ ? champ.id : null, records });
  }
  // Save tonight to the hall of fame. Bots never make the hall. Returns the records broken tonight.
  recordHall(champ, board) {
    const human = (id) => { const p = this.players.get(id); return p && !p.bot ? p : null; };
    const st = this.story;
    const names = board.map((b) => human(b.id)).filter((p) => p && (p.connected || st.tally[p.id])).map((p) => p.name);
    const best = {};
    const pickBest = (key, vals, lo) => {
      let top = null;
      for (const [id, v] of Object.entries(vals)) { const p = human(id); if (p && (!top || (lo ? v < top.value : v > top.value))) top = { name: p.name, value: v }; }
      if (top) best[key] = top;
    };
    pickBest('survived', st.best.survived); pickBest('fastest', st.best.fastest, true); pickBest('pull', st.best.pull); pickBest('race', st.best.race, true); pickBest('streak', st.streaks());
    // Quick Draw reaction times start on the phones: only whole, human-possible milliseconds count.
    const draws = {}; for (const [id, v] of Object.entries(st.best.quickdraw || {})) { const ms = Math.round(+v); if (Number.isFinite(ms) && ms >= 80 && ms <= 1500) draws[id] = ms; }
    pickBest('draw', draws, true);
    const rivals = {};
    for (const [k, r] of Object.entries(st.rivals)) { const [a, b] = k.split('|').map(human); if (a && b) rivals[a.name + '|' + b.name] = r; }
    const c = champ && !champ.bot ? champ : null;
    const broken = this.hall.recordNight({ key: `${this.code}:${this.bootAt}:${this.night}`, champ: c ? c.name : '', score: c ? c.score : 0, names, best, rivals });
    this.hallKey = '';
    return broken;
  }
  // Lobby view of the hall, cached until the room or the hall changes.
  hallFor() {
    const here = this.roster().filter((p) => !p.bot);
    const key = this.hall.rev + ':' + here.map((p) => p.id + p.name).join('|');
    if (key !== this.hallKey) {
      this.hallKey = key;
      const v = this.hall.lobby(here.map((p) => p.name));
      const titles = {}; let champId = null;
      for (const p of here) { if (v.titles[p.name]) titles[p.id] = v.titles[p.name]; if (v.champ && p.name === v.champ) champId = p.id; }
      this.hallView = { champ: v.champ, champId, titles, facts: v.facts };
    }
    return this.hallView;
  }
  // Run it back: a new night with the series tally kept and a head start for everyone but the champ.
  rematch() {
    this.night++;
    for (const q of this.players.values()) q.score = q.id === this.lastChamp ? 0 : HEAD_START;
    this.played = [];
    this.courtUsed.clear();
    this.arc = this.newArc(); // a fresh arc: warm-up again, new powers, nothing remixed yet
    this.story.reset();
    this.setPhase('lobby');
  }
  board() { return [...this.players.values()].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt).map((p) => ({ id: p.id, score: p.score })); }
  // ---------- the night's arc ----------
  newArc() { return { len: 0, log: [], cur: null, powers: null, leader: null }; }
  // Every game once, plus one spare slot so a remix can win a vote somewhere in the night.
  arcLen() { return Math.min(ARC.max, Math.max(ARC.min, GAME_ORDER.length + 1)); }
  actOf(i, len = this.arc.len || this.arcLen()) { return i >= len - 1 ? 'finale' : i < ARC.warm ? 'warm' : 'main'; }
  // A twist for a game played again tonight: one it hasn't had yet if it can, else any of its twists.
  pickTwist(id) {
    const list = remixesOf(id); if (!list.length) return null;
    const used = this.arc.log.filter((e) => e.game === id && e.remix).map((e) => e.remix.id);
    const fresh = list.filter((r) => !used.includes(r.id));
    const r = (fresh.length ? fresh : list)[(Math.random() * (fresh.length || list.length)) | 0];
    return { id: String(r.id), name: String(r.name), line: String(r.line || '') };
  }
  // Two games for the room to vote on. Unplayed games first (and only unplayed ones while there are just
  // enough slots left for them, so every game gets its turn); after that, remixes of games played tonight.
  voteOptions() {
    const n = this.roster().length;
    const ok = GAME_ORDER.filter((id) => GAMES[id] && n >= (MIN_PLAYERS[id] || 1));
    const tonight = new Set(this.arc.log.map((e) => e.game));
    const fresh = shuffleArr(ok.filter((id) => !tonight.has(id)));
    const last = this.arc.log.length ? this.arc.log[this.arc.log.length - 1].game : null;
    const rem = shuffleArr(ok.filter((id) => tonight.has(id) && remixesOf(id).length));
    rem.sort((a, b) => (a === last) - (b === last)); // the game just played goes to the back of the queue
    const slots = this.arc.len - this.arc.log.length;
    const ids = fresh.slice(0, 2);
    if (fresh.length < slots && rem.length) {
      // A spare slot: put a remix up against a fresh game now and then, so the twist can land anywhere.
      if (ids.length === 2 && this.arc.log.length >= 1 && Math.random() < 0.45) ids[1] = rem.shift();
      while (ids.length < 2 && rem.length) ids.push(rem.shift());
    }
    return ids.map((id) => ({ game: id, remix: tonight.has(id) ? this.pickTwist(id) : null }));
  }
  startSelect() {
    if (!this.arc.len) this.arc.len = this.arcLen();
    if (this.arc.log.length >= this.arc.len) return this.toFinal();
    const slot = this.arc.log.length, act = this.actOf(slot);
    const opts = this.voteOptions();
    if (!opts.length) return this.toFinal(); // nothing this room can play (too few players): end the night
    const actCard = slot === 0 || this.actOf(slot - 1) !== act ? act : null;
    if (act === 'finale' && !this.arc.powers) this.dealPowers();
    const opens = Date.now() + (actCard ? ARC.actMs[act] : ARC.firstMs);
    const ends = opens + ARC.voteSecs * 1000;
    this.setPhase('select', 0, { vote: { seq: (this.voteSeq = (this.voteSeq || 0) + 1), opts, step: 'wait', opens, ends, dur: ARC.voteSecs, by: opts.map(() => []), winner: -1, tie: false, revealEnds: 0 }, actCard, slot, act });
    this.phaseEnds = ends;
    this.vote = { votes: new Map(), at: new Map() };
  }
  // Catch-up powers for the finale: the bottom third of the room (at least one player, never anyone level
  // with the leader). Head start lands right away; the rocket and the pickpocket fire when the finale ends.
  dealPowers() {
    const ps = this.roster();
    this.arc.powers = {};
    if (ps.length < 2) return;
    const top = Math.max(...ps.map((p) => p.score));
    const lowFirst = ps.slice().sort((a, b) => a.score - b.score || b.joinedAt - a.joinedAt);
    const k = Math.max(1, Math.floor(ps.length / 3));
    lowFirst.filter((p) => p.score < top).slice(0, k).forEach((p, i) => {
      const kind = POWER_DECK[i % POWER_DECK.length];
      this.arc.powers[p.id] = kind;
      if (kind === 'headstart') p.score += POWERS.headstart.pts;
    });
    this.arc.leader = lowFirst[lowFirst.length - 1].id;
    this.dirty = true;
  }
  // Scales one game's awards (and its result rows) by the act's multiplier and the rocket power. Returns
  // what the results screens show, or null outside an arc slot.
  arcScore(awards, rows) {
    const cur = this.arc.cur && this.arc.cur.game === this.gameId ? this.arc.cur : null;
    this.arc.log.push({ game: this.gameId, remix: cur ? cur.remix : null });
    if (!cur) return null;
    const act = cur.act, base = ACTS[act].mult;
    const powers = act === 'finale' ? this.arc.powers || {} : {};
    const rockets = [];
    for (const id of Object.keys(awards)) {
      const m = powers[id] === 'rocket' ? POWERS.rocket.mult : base;
      if (powers[id] === 'rocket' && awards[id] > 0) rockets.push(id);
      awards[id] = Math.round((awards[id] || 0) * m);
    }
    for (const r of rows) {
      if (r.id in awards) r.pts = awards[r.id];
      const tag = powers[r.id] === 'rocket' ? `ROCKET x${POWERS.rocket.mult}` : base > 1 ? `x${base}` : '';
      if (tag) r.note = (r.note ? r.note + ' · ' : '') + tag;
    }
    return { act, mult: base, slot: cur.slot, len: this.arc.len, remix: cur.remix, rockets, steals: [] };
  }
  // Pickpocket: beat the leader (as they were when the powers were dealt) in the finale and take a slice of their points.
  pickpockets(rows) {
    const cur = this.arc.cur; if (!cur || cur.act !== 'finale' || !this.arc.powers) return [];
    const lead = this.players.get(this.arc.leader), lr = rows.find((r) => r.id === this.arc.leader);
    if (!lead || !lr) return [];
    const out = [];
    for (const r of rows) {
      if (this.arc.powers[r.id] !== 'pickpocket' || r.pts <= lr.pts || (r.team != null && r.team === lr.team)) continue;
      const p = this.players.get(r.id); const pts = Math.min(POWERS.pickpocket.pts, Math.max(0, lead.score));
      if (!p || !pts) continue;
      lead.score -= pts; p.score += pts;
      r.note = (r.note ? r.note + ' · ' : '') + `PICKPOCKET +${pts}`;
      out.push({ from: lead.id, to: p.id, pts });
    }
    return out;
  }
  // ---------- the room vote ----------
  arcVote(p, m) {
    const v = this.phaseData.vote;
    if (this.phase !== 'select' || !v || v.step !== 'vote' || !this.vote || !p.connected) return;
    const i = m.i === 0 || m.i === 1 ? m.i : -1;
    if (i < 0 || i >= v.opts.length) return;
    const now = Date.now(), had = this.vote.votes.get(p.id);
    if (had === i || now - (this.vote.at.get(p.id) || 0) < 300) return;
    this.vote.at.set(p.id, now);
    this.vote.votes.set(p.id, i);
    v.by = v.opts.map((o, k) => [...this.vote.votes].filter(([, x]) => x === k).map(([id]) => id));
    this.dirty = true;
    this.sendTv({ t: 'ev', k: 'avote', id: p.id, i, first: had == null });
  }
  voteTick(now) {
    const v = this.phaseData.vote; if (!v) return;
    if (v.step === 'wait') {
      if (now < v.opens) return;
      if (v.opts.length < 2) return this.voteReveal();
      v.step = 'vote'; this.dirty = true;
      this.sendAll({ t: 'ev', k: 'avoteOpen' });
      for (const p of this.roster()) this.sendPhone(p.id, { t: 'ev', k: 'cue', c: 'now' });
    } else if (v.step === 'vote') {
      const voters = this.roster();
      if (voters.length && this.vote && voters.every((p) => this.vote.votes.has(p.id)) && v.ends - now > 1600) { v.ends = now + 1600; this.phaseEnds = v.ends; this.dirty = true; }
      if (now >= v.ends) this.voteReveal();
    } else if (v.step === 'reveal' && now >= v.revealEnds) this.voteGo(false);
  }
  // Counts the votes (only from players still here); a tie is a coin flip.
  voteLeader() {
    const v = this.phaseData.vote, n = v.opts.map(() => 0);
    for (const [id, i] of this.vote ? this.vote.votes : []) if (this.players.get(id)?.connected && i < n.length) n[i]++;
    const top = Math.max(...n), tops = n.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
    return { counts: n, winner: tops[(Math.random() * tops.length) | 0], tie: tops.length > 1 && v.opts.length > 1 };
  }
  voteReveal() {
    const v = this.phaseData.vote; if (!v || v.step === 'reveal') return;
    const r = this.voteLeader();
    Object.assign(v, { step: 'reveal', winner: r.winner, tie: r.tie, counts: r.counts, revealEnds: Date.now() + (v.opts.length > 1 ? ARC.revealMs : ARC.soloMs) });
    this.phaseEnds = v.revealEnds;
    this.dirty = true;
    this.sendAll({ t: 'ev', k: 'avoteReveal', winner: r.winner, tie: r.tie });
  }
  // Start the chosen game. now=true is the host skipping ahead: the vote's leader (or winner) goes at once.
  voteGo(now) {
    const v = this.phaseData.vote;
    if (!v) return this.toFinal();
    if (v.step !== 'reveal') { const r = this.voteLeader(); v.winner = r.winner; }
    const o = v.opts[v.winner] || v.opts[0];
    if (this.startIntro(o.game, o.remix)) return;
    // Couldn't start it (players left mid-vote): vote again on what this room can still play.
    if (!now || this.phase === 'select') this.startSelect();
  }
  votePhone(p) {
    const v = this.phaseData.vote; if (!v) return null;
    return { opts: v.opts, step: v.step, opens: v.opens, ends: v.ends, dur: v.dur, winner: v.step === 'reveal' ? v.winner : -1, tie: v.tie, counts: v.by.map((l) => l.length), mine: this.vote && this.vote.votes.has(p.id) ? this.vote.votes.get(p.id) : null, actCard: this.phaseData.actCard || null };
  }
  arcSlot() {
    const n = this.arc.log.length;
    return ['results', 'court', 'scoreboard', 'final'].includes(this.phase) ? Math.max(0, n - 1) : n;
  }
  arcOut() {
    const len = this.arc.len || this.arcLen(), slot = Math.min(len - 1, this.arcSlot()), act = this.actOf(slot, len);
    return {
      len, slot, act, mult: ACTS[act].mult, acts: Array.from({ length: len }, (_, i) => this.actOf(i, len)), log: this.arc.log, cur: this.arc.cur,
      powers: Object.entries(this.arc.powers || {}).map(([id, kind]) => ({ id, kind })), leader: this.arc.leader, order: GAME_ORDER,
      rules: { rocket: POWERS.rocket.mult, pickpocket: POWERS.pickpocket.pts, headstart: POWERS.headstart.pts },
    };
  }
  arcPhone(p) {
    const len = this.arc.len || this.arcLen(), slot = Math.min(len - 1, this.arcSlot()), act = this.actOf(slot, len);
    const kind = this.arc.powers ? this.arc.powers[p.id] || null : null;
    const lead = this.players.get(this.arc.leader);
    return { len, slot, act, mult: ACTS[act].mult, power: kind, leader: lead ? lead.name : '', rules: { rocket: POWERS.rocket.mult, pickpocket: POWERS.pickpocket.pts, headstart: POWERS.headstart.pts }, remix: this.arc.cur && ['intro', 'play'].includes(this.phase) ? this.arc.cur.remix : null };
  }
  // ---------- bots ----------
  setBots(n) {
    while (this.bots.length > n) { const b = this.bots.pop(); b.brain.stop(); this.detach(b.conn); this.players.delete(b.pid); this.dirty = true; }
    while (this.bots.length < n && this.players.size < MAX_PLAYERS) this.addBot(DEMO && !this.bots.length ? { autoHost: true, minPlayers: Math.min(n, START_BOTS || n), pace: 3 } : {});
    this.ensureHost();
  }
  addBot(opts = {}) {
    const idx = this.bots.length;
    const pid = 'bot-' + Math.random().toString(36).slice(2, 10);
    const handlers = { message: [], close: [] };
    const room = this;
    let brain;
    const conn = {
      send(str) { if (brain) brain.onMsg(JSON.parse(str)); },
      on(ev, fn) { handlers[ev].push(fn); },
      close() {},
    };
    brain = new BotBrain((o) => { if (room.conns.has(conn)) room.handle(conn, o); }, this.botShared, opts);
    this.conns.set(conn, { role: null });
    this.handle(conn, { t: 'hello', role: 'phone', pid, code: this.code, name: BOT_NAMES[idx % BOT_NAMES.length] + ' BOT', bot: true });
    this.bots.push({ pid, conn, brain });
  }
  // ---------- sending ----------
  send(conn, obj) { try { conn.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch {} }
  sendTv(obj) { const s = JSON.stringify(obj); for (const c of this.tvs) this.send(c, s); }
  sendPhone(id, obj) { const p = this.players.get(id); if (p && p.conn) this.send(p.conn, obj); }
  sendAll(obj) { const s = JSON.stringify(obj); for (const c of this.conns.keys()) this.send(c, s); }
  joinInfo() {
    const lan = lanAddresses();
    const base = PUBLIC_URL || (lan[0] ? `http://${lan[0].ip}${PORT === 80 ? '' : ':' + PORT}` : `http://localhost:${PORT}`);
    return { base, url: base.replace(/\/$/, '') + '/?c=' + this.code, lan: lan.map((a) => a.ip), port: PORT, public: !!PUBLIC_URL };
  }
  playersOut() {
    return [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, on: p.connected, host: !!p.host, bot: !!p.bot, series: p.series || 0, crown: p.id === this._crown }));
  }
  tvSnap() {
    return { t: 'state', s: { code: this.code, join: this.join, night: this.night, champ: this.lastChamp, headStart: HEAD_START, bounty: BOUNTY, phase: this.phase, ends: this.phaseEnds, data: this.phaseData, players: this.playersOut(), gameId: this.gameId, played: this.played, house: { words: this.house.words.length, cats: this.house.cats.length }, hall: this.phase === 'lobby' || this.phase === 'select' ? this.hallFor() : null, game: this.phase === 'play' && this.game ? this.game.tvState() : null, arc: this.arcOut(), bets: this.phase === 'play' && this.game && this.game.bets ? this.game.bets.tvState() : null } };
  }
  phoneSnap(p) {
    const inGame = !!(this.game && this.phase === 'play' && this.game.has(p.id));
    const data = {};
    if (this.phase === 'intro') { data.game = this.phaseData.game; data.remix = this.phaseData.remix || null; }
    if (this.phase === 'select') data.vote = this.votePhone(p);
    if (this.phase === 'results' && this.phaseData.arc) data.arc = this.phaseData.arc;
    if (this.phase === 'results') { const rows = this.phaseData.rows || []; const i = rows.findIndex((r) => r.id === p.id); data.game = this.phaseData.game; data.mine = rows[i] || null; data.rank = i + 1; data.of = rows.length; data.headline = this.phaseData.headline || ''; }
    if (this.phase === 'results' && this.phaseData.bounty) { const bt = this.phaseData.bounty; data.bounty = { pts: bt.pts, mine: bt.to === p.id ? 1 : bt.from === p.id ? -1 : 0, from: (this.players.get(bt.from) || {}).name, to: (this.players.get(bt.to) || {}).name }; }
    if (this.phase === 'scoreboard' || this.phase === 'final') { const b = this.phaseData.board || this.board(); data.rank = b.findIndex((r) => r.id === p.id) + 1; data.of = b.length; data.leader = b[0] ? (this.players.get(b[0].id) || {}).name : ''; }
    if (this.phase === 'final') { data.headStart = HEAD_START; data.night = this.night; data.series = p.series || 0; data.champ = this.phaseData.champ === p.id; data.records = (this.phaseData.records || []).filter((r) => r.name === p.name && !p.bot); }
    if (this.phase === 'reel') { const d = this.phaseData; data.reel = { start: d.start, total: d.total, awardsAt: d.awardsAt, mine: (this.reelMine && this.reelMine[p.id]) || [] }; }
    if (this.phase === 'results') data.court = !!this.phaseData.court;
    if (this.phase === 'court') {
      const d = this.phaseData, v = d.verdict;
      const mineV = this.court ? this.court.votes.get(p.id) : null;
      const voters = this.courtVoters();
      const face = (id) => { const q = this.players.get(id); return q ? { id: q.id, name: q.name, avatar: q.avatar, color: q.color } : null; };
      data.court = {
        q: d.q, title: d.title, step: d.step, game: d.game, bonus: d.bonus,
        cands: (d.cands || []).filter((id) => id !== p.id).map(face).filter(Boolean),
        voted: mineV || null, votedN: (d.voted || []).filter((id) => voters.some((q) => q.id === id)).length, of: voters.length,
        verdict: v ? { mine: v.ids.includes(p.id), who: v.ids.map(face).filter(Boolean), pts: v.pts, hung: v.hung, none: v.none, myVotes: v.votes[p.id] || 0 } : null,
      };
    }
    if (this.phase === 'scoreboard' && this.phaseData.court) data.courtWin = this.phaseData.court.ids.includes(p.id) ? this.phaseData.court.pts : 0;
    if (this.phase === 'lobby' || this.phase === 'select') data.house = { word: (p.house || {}).word || 0, cat: (p.house || {}).cat || 0, max: HOUSE_PER_PLAYER, words: this.house.words.length, cats: this.house.cats.length, cap: HOUSE_MAX };
    const crown = this._crown ? this.players.get(this._crown) : null;
    data.crown = crown ? { me: crown.id === p.id, name: crown.name, bounty: Math.min(BOUNTY, crown.score) } : null;
    return {
      t: 'state', s: {
        phase: this.phase, ends: this.phaseEnds, gameId: this.gameId, played: this.played, isHost: !!p.host,
        me: { id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, series: p.series || 0 }, night: this.night,
        count: this.roster().length, taken: { avatar: [...this.players.values()].filter((q) => q !== p).map((q) => q.avatar), color: [...this.players.values()].filter((q) => q !== p).map((q) => q.color) },
        bots: this.bots.length, data, inGame, game: inGame ? this.game.phoneState(p) : null, gallery: this.galleryFor(p, inGame), arc: this.arcPhone(p),
        bets: this.phase === 'play' && this.game && this.game.bets ? this.game.bets.phoneState(p) : null,
      },
    };
  }
  // What a player outside the current game's roster sees on their phone (see BaseGame.gallery).
  galleryFor(p, inGame) {
    if (inGame || !this.game || this.phase !== 'play') return null;
    try { return this.game.galleryState(p) || null; } catch (e) { console.error('game galleryState error', e); return null; }
  }
  flush() {
    this.join = this.join || this.joinInfo();
    this._crown = this.crownId();
    const tv = JSON.stringify(this.tvSnap());
    for (const c of this.tvs) if (this.lastSent.get(c) !== tv) { this.lastSent.set(c, tv); this.send(c, tv); }
    for (const p of this.players.values()) {
      if (!p.conn) continue;
      const s = JSON.stringify(this.phoneSnap(p));
      if (this.lastSent.get(p.conn) !== s) { this.lastSent.set(p.conn, s); this.send(p.conn, s); }
    }
  }
  tick() {
    const now = Date.now();
    const dt = Math.min(0.2, (now - this.lastTick) / 1000);
    this.lastTick = now;
    if (this.phaseEnds && now >= this.phaseEnds) {
      if (this.phase === 'intro') this.startGame();
      else if (this.phase === 'results') this.afterResults();
      else if (this.phase === 'court') { if (this.phaseData.step === 'vote') this.courtReveal(); else this.toScoreboard(); }
      else if (this.phase === 'scoreboard') { this.phaseEnds = 0; this.dirty = true; }
      else if (this.phase === 'reel') this.toFinal();
    }
    if (this.phase === 'select') this.voteTick(now);
    if (this.game && this.phase === 'play') { try { this.game.tick(dt); } catch (e) { console.error('game tick error', e); } }
    if (now - (this._hostCheck || 0) > 1000) { this._hostCheck = now; this.ensureHost(); this.courtCheck(); }
    if (this.dirty) { this.dirty = false; this.flush(); }
  }
}

const room = new Room();

const server = http.createServer((req, res) => {
  let u;
  try { u = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end(); }
  let p = decodeURIComponent(u.pathname);
  if (p === '/api/info') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify({ code: room.code, ...room.joinInfo() })); }
  if (p === '/' || p === '/play') p = '/play.html';
  if (p === '/tv' || p === '/tv/') p = '/tv.html';
  const file = path.normalize(path.join(PUB, p));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
});
server.on('upgrade', (req, socket) => {
  if (!req.url.startsWith('/ws')) { socket.destroy(); return; }
  handleUpgrade(req, socket, (conn) => room.attach(conn));
});
setInterval(() => { for (const c of room.conns.keys()) if (c.ping) { if (!c.alive) { c.close(); continue; } c.alive = false; c.ping(); } }, 15000);

server.listen(PORT, '0.0.0.0', () => {
  const j = room.joinInfo();
  const line = '─'.repeat(58);
  console.log(`\n  ${line}\n   C O U C H   C L A S H   ·   party arcade\n  ${line}`);
  console.log(`   TV screen   →  http://localhost:${PORT}/tv`);
  console.log(`   Phones      →  ${j.url}`);
  console.log(`   Room code   →  ${room.code}`);
  if (j.lan.length > 1) console.log(`   Other addresses on this computer: ${j.lan.slice(1).join(', ')}`);
  console.log(`  ${line}\n   Guests must be on the same Wi-Fi as this computer.\n   Ctrl+C to stop.\n`);
  if (START_BOTS) room.setBots(START_BOTS);
});
module.exports = { room, server };
