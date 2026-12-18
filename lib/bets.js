'use strict';
// Bets: a short window where players back a side with chips, then a payout that lands on the TV.
// Generic: any game opens a window with game.openBets({ options, secs }) and settles it with
// game.settleBets(winnerOptionId) (null = called off, chips go back). See BaseGame.
//
// The rule, in plain words:
// - Everyone starts each game with 3 chips. Tap a side to put a chip on it (up to 3 a window).
//   Tap the other side to move your chips there. Broke? The house spots you one chip.
// - You can't bet on a window you're playing in (a duelist, a racer): no betting on yourself, no throwing.
// - Back the winner: your chips come home, and the winners split the losing side's chips (by chips
//   staked), each one worth 25 points. Back the loser: those chips are gone. So an upset pays big and
//   a side everyone backed pays nothing. Nobody backed the winner? The pot rolls over to the next window.
const START_CHIPS = 3;
const MAX_STAKE = 3; // per window
const CHIP_PTS = 25;
const MAX_OPTS = 4;

class Bets {
  constructor(game) {
    this.game = game;
    this.chips = {}; // player id -> chips in hand
    this.stats = {}; // player id -> { won, lost, pts }
    this.win = null; // the current (or last) window
    this.seq = 0;
    this.rollover = 0; // points carried from a pot nobody won
  }
  now() { return Date.now(); }
  // options: [{ id, label, color, players: [ids who play on this side] }]; pos: where the TV puts it ('bottom' or 'top')
  open({ options, secs = 5, sub = '', pos = 'bottom' }) {
    if (this.win && !this.win.result && !this.win.void) this.void(); // an unsettled window is called off
    const opts = (options || []).slice(0, MAX_OPTS).map((o) => ({ id: String(o.id), label: String(o.label || o.id).slice(0, 24), color: /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color : '#FFE600', players: (o.players || []).filter((id) => typeof id === 'string') }));
    if (opts.length < 2) return null;
    const ends = this.now() + Math.max(2, Math.min(15, secs)) * 1000;
    this.win = { key: ++this.seq, options: opts, ends, secs: Math.max(2, Math.min(15, secs)), stakes: {}, result: null, void: false, sub, pos: pos === 'top' ? 'top' : 'bottom', playing: new Set(opts.flatMap((o) => o.players)) };
    this.game.room.dirty = true;
    this.game.tv({ t: 'ev', k: 'bets', e: 'open', key: this.win.key });
    return this.win.key;
  }
  isOpen() { return !!this.win && !this.win.result && !this.win.void && this.now() < this.win.ends; }
  canBet(id) { const p = this.game.room.players.get(id); return !!p && p.connected && !!this.win && !this.win.playing.has(id); }
  hand(id) { if (!(id in this.chips)) this.chips[id] = START_CHIPS; return this.chips[id]; }
  // Phone input {t:'bet', o: optionId}. One chip per tap; a tap on another side moves your stake.
  place(p, m) {
    if (!this.isOpen() || !this.canBet(p.id)) return;
    const w = this.win, opt = w.options.find((o) => o.id === String(m && m.o));
    if (!opt) return;
    const now = this.now();
    if (now - (p.lastBet || 0) < 120) return; // a double-fire guard, not a real limit
    p.lastBet = now;
    const st = w.stakes[p.id];
    if (st && st.o !== opt.id) { // change of heart: the chips walk over
      st.o = opt.id;
      this.game.tv({ t: 'ev', k: 'bets', e: 'bet', id: p.id, o: opt.id, n: st.n, moved: 1 });
    } else {
      const have = this.hand(p.id);
      const n = st ? st.n : 0;
      if (n >= MAX_STAKE) return;
      if (have <= 0 && n > 0) return;
      if (have <= 0) { this.chips[p.id] = 1; this.game.phone(p.id, { t: 'ev', k: 'betspot' }); } // the house spots a broke player one chip
      this.chips[p.id]--;
      w.stakes[p.id] = { o: opt.id, n: n + 1 };
      this.game.tv({ t: 'ev', k: 'bets', e: 'bet', id: p.id, o: opt.id, n: n + 1 });
    }
    this.game.room.dirty = true;
  }
  pot() { return this.win ? Object.values(this.win.stakes).reduce((s, x) => s + x.n, 0) : 0; }
  // Settle the window: winner is an option id. Points go through the game's own award path.
  settle(winner) {
    const w = this.win;
    if (!w || w.result || w.void) return null;
    if (winner == null || !w.options.some((o) => o.id === String(winner))) return this.void();
    winner = String(winner);
    const pot = this.pot();
    const stakes = Object.entries(w.stakes);
    const backers = stakes.filter(([, st]) => st.o === winner);
    const winChips = backers.reduce((s, [, st]) => s + st.n, 0);
    const lostChips = pot - winChips;
    const potPts = lostChips * CHIP_PTS + this.rollover;
    const pays = [];
    if (winChips > 0) {
      let left = potPts, leftChips = lostChips;
      backers.sort((a, b) => b[1].n - a[1].n).forEach(([id, st], i) => {
        const last = i === backers.length - 1;
        const pts = last ? left : Math.floor((potPts * st.n) / winChips / 5) * 5;
        const chips = last ? leftChips : Math.floor((lostChips * st.n) / winChips);
        left -= pts; leftChips -= chips;
        this.chips[id] = this.hand(id) + st.n + chips; // your chips come home, with some of theirs
        this.award(id, pts);
        const s = (this.stats[id] = this.stats[id] || { won: 0, lost: 0, pts: 0 }); s.won++; s.pts += pts;
        pays.push({ id, pts, n: st.n, chips });
      });
      this.rollover = 0;
    } else this.rollover = potPts; // nobody backed the winner: the pot waits for the next window
    for (const [id, st] of stakes) if (st.o !== winner) (this.stats[id] = this.stats[id] || { won: 0, lost: 0, pts: 0 }).lost++;
    w.result = { win: winner, pot, lost: lostChips, potPts, pays, roll: winChips > 0 ? 0 : this.rollover, sweep: lostChips === 0 && winChips > 0 };
    this.game.room.dirty = true;
    this.game.tv({ t: 'ev', k: 'bets', e: 'settle', key: w.key });
    const label = (w.options.find((o) => o.id === winner) || {}).label || '';
    for (const [id, st] of stakes) {
      const pay = pays.find((x) => x.id === id);
      this.game.phone(id, { t: 'ev', k: 'betres', won: st.o === winner, pts: pay ? pay.pts : 0, n: st.n, label });
    }
    return w.result;
  }
  // Called off (the duel never happened, the host ended the game): every chip goes back.
  void() {
    const w = this.win;
    if (!w || w.result || w.void) return null;
    for (const [id, st] of Object.entries(w.stakes)) this.chips[id] = this.hand(id) + st.n;
    w.void = true; w.ends = Math.min(w.ends, this.now());
    this.game.room.dirty = true;
    this.game.tv({ t: 'ev', k: 'bets', e: 'void', key: w.key });
    return null;
  }
  award(id, pts) {
    if (!pts) return;
    if (typeof this.game.betAward === 'function') this.game.betAward(id, pts);
    else this.game.pts[id] = (this.game.pts[id] || 0) + pts;
  }
  tvState() {
    const w = this.win; if (!w) return null;
    return {
      key: w.key, open: this.isOpen(), ends: w.ends, secs: w.secs, void: w.void, sub: w.sub, pos: w.pos,
      options: w.options.map((o) => ({ id: o.id, label: o.label, color: o.color, players: o.players, backers: Object.entries(w.stakes).filter(([, st]) => st.o === o.id).map(([id, st]) => ({ id, n: st.n })) })),
      pot: this.pot(), rollover: this.rollover, chipPts: CHIP_PTS, result: w.result,
    };
  }
  phoneState(p) {
    const w = this.win; if (!w || !this.isOpen()) return null;
    const can = this.canBet(p.id);
    const st = w.stakes[p.id];
    return { key: w.key, ends: w.ends, secs: w.secs, can, chips: this.hand(p.id), stake: st ? { o: st.o, n: st.n } : null, max: MAX_STAKE, chipPts: CHIP_PTS, rollover: this.rollover, pot: this.pot(),
      options: w.options.map((o) => ({ id: o.id, label: o.label, color: o.color, faces: o.players.map((id) => { const q = this.game.room.players.get(id); return q ? { avatar: q.avatar, color: q.color } : null; }).filter(Boolean) })) };
  }
  note(id) { const s = this.stats[id]; return s && (s.won || s.lost) ? `bets ${s.won}/${s.won + s.lost}${s.pts ? ' +' + s.pts : ''}` : ''; }
}
module.exports = { Bets, START_CHIPS, MAX_STAKE, CHIP_PTS };
