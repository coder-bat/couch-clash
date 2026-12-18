#!/usr/bin/env node
'use strict';
// Plays a full arcade night with 14 simulated phones + 1 TV over real WebSockets.
// Usage: node test/sim.js [port] [players]
const { spawn } = require('child_process');
const path = require('path');
const { BotBrain } = require('../lib/bots');
const PORT = +(process.argv[2] || 8123);
const N = +(process.argv[3] || 14);
if (typeof WebSocket === 'undefined') { console.error('Needs Node 22+ (global WebSocket)'); process.exit(1); }

// The hall of fame goes to a temp file, so a test run never writes into the repo.
const HALL = path.join(require('os').tmpdir(), `cc-sim-hall-${process.pid}.json`);
const cleanHall = () => { for (const f of [HALL, HALL + '.broken']) { try { require('fs').unlinkSync(f); } catch {} } };
process.on('exit', cleanHall);
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js'), '--port', String(PORT), '--hall', HALL], { stdio: ['ignore', 'pipe', 'pipe'] });
let srvErr = '';
srv.stderr.on('data', (d) => { srvErr += d; process.stderr.write('[server] ' + d); });
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1).padStart(6)}s]`, ...a);
const shared = { houseWords: true }; // bots drop a few harmless house words in the lobby, to exercise that path
const stats = { tvMsgs: 0, tvBytes: 0, phoneMsgs: 0, ev: {}, phases: [], errors: [], maxTvGap: 0, results: {} };

function sock(onMsg, onOpen) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
  ws.onmessage = (e) => onMsg(JSON.parse(e.data), e.data.length);
  ws.onopen = () => onOpen(ws);
  ws.onerror = (e) => stats.errors.push('ws error ' + (e.message || ''));
  return ws;
}

setTimeout(async () => {
  let code = null, lastPhase = null, lastGame = null, lastTv = Date.now();
  sock((m, len) => {
    stats.tvMsgs++; stats.tvBytes += len;
    const now = Date.now(); stats.maxTvGap = Math.max(stats.maxTvGap, now - lastTv); lastTv = now;
    if (m.t === 'state') {
      code = m.s.code;
      const key = m.s.phase + (m.s.phase === 'play' ? ':' + m.s.gameId : '');
      if (key !== lastPhase) { lastPhase = key; stats.phases.push(key); log('PHASE', key, 'players', m.s.players.filter((p) => p.on).length); }
      if (m.s.phase === 'results' && m.s.data.game !== lastGame) {
        lastGame = m.s.data.game;
        const rows = m.s.data.rows;
        stats.results[lastGame] = rows;
        log('RESULTS', lastGame, '|', m.s.data.headline, '|', rows.map((r) => r.pts).join(','));
      }
      if (m.s.phase === 'final') {
        log('FINAL standings:', m.s.data.board.map((b) => b.score).join(','));
        finish();
      }
      if (m.s.game && m.s.gameId === 'boom' && m.s.game.sub === 'live') shared.boomAlive = m.s.game.alive.length;
    } else if (m.t === 'ev') stats.ev[m.k] = (stats.ev[m.k] || 0) + 1;
  }, (ws) => ws.send(JSON.stringify({ t: 'hello', role: 'tv' })));
  await new Promise((r) => setTimeout(r, 500));
  if (!code) { console.error('no code from tv'); process.exit(2); }
  const opts = { autoHost: true, minPlayers: N };
  for (let i = 0; i < N; i++) {
    let brain;
    sock((m) => { stats.phoneMsgs++; brain.onMsg(m); }, (ws) => {
      brain = brain || new BotBrain((o) => ws.readyState === 1 && ws.send(JSON.stringify(o)), shared, i === 0 ? opts : {});
      ws.send(JSON.stringify({ t: 'hello', role: 'phone', pid: 'sim' + i, code, name: 'Guest ' + (i + 1), avatar: i }));
    });
    brain = null;
    await new Promise((r) => setTimeout(r, 60));
  }
}, 700);

function finish() {
  log('Done. TV msgs', stats.tvMsgs, 'TV MB', (stats.tvBytes / 1e6).toFixed(2), 'phone msgs', stats.phoneMsgs, 'max TV gap ms', stats.maxTvGap);
  log('Events', JSON.stringify(stats.ev));
  const games = Object.keys(stats.results);
  let ok = games.length === 4;
  for (const g of games) { const rows = stats.results[g]; if (rows.length !== N) { ok = false; log('!! wrong row count', g, rows.length); } }
  if (!stats.phases.includes('reel')) { ok = false; log('!! the highlight reel never played'); }
  try { const h = JSON.parse(require('fs').readFileSync(HALL, 'utf8')); log('Hall of fame:', h.champs.length, 'champ(s),', Object.keys(h.records).join('/') || 'no records', ',', Object.keys(h.rivals).length, 'rivalries'); if (!h.champs.length) { ok = false; log('!! no champion saved to the hall'); } } catch (e) { ok = false; log('!! hall of fame not written', e.message); }
  if (srvErr) ok = false;
  log(ok ? 'PASS' : 'FAIL', 'games:', games.join(','), 'errors:', stats.errors.length);
  srv.kill(); process.exit(ok ? 0 : 1);
}
setTimeout(() => { log('TIMEOUT. phases:', stats.phases.join(' > ')); srv.kill(); process.exit(3); }, 30 * 60 * 1000);
