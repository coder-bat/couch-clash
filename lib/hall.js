'use strict';
// Hall of fame: champions, records and rivalries kept in a small JSON file so they outlive a restart.
// Players are matched by their cleaned name. Writes are atomic (temp file + rename); a missing or
// broken file just starts a fresh hall. Everything read back is cleaned again, and the file is capped.
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 200 * 1024;
const MAX_NAMES = 400;
const MAX_CHAMPS = 60;
const MAX_RIVALS = 300;
// Records the server can measure. lo: smaller is better.
const RECORDS = {
  survived: { label: 'MOST BOMBS SURVIVED', unit: 'bombs', title: 'BOMB SURVIVOR', min: 3 },
  fastest: { label: 'FASTEST SCRIBBLE GUESS', unit: 's', title: 'QUICKEST EYES', lo: true, max: 40 },
  pull: { label: 'BIGGEST TUG PULL', unit: 'taps', title: 'TAP TITAN', min: 60 },
  race: { label: 'FASTEST ZOOMIES RACE', unit: 's', title: 'TOP DOG', lo: true, max: 200 },
  // Reaction time from DRAW to the slam. Under 80ms isn't a human, so it never counts.
  draw: { label: 'QUICKEST DRAW', unit: 'ms', title: 'FASTEST HAND', lo: true, min: 80, max: 1500 },
  streak: { label: 'LONGEST WIN STREAK', unit: 'games', title: 'ON A ROLL', min: 2 },
};
const cleanName = (s) => String(s == null ? '' : s).replace(/[^\p{L}\p{N} '!?.\-_]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).toUpperCase();
const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : null);
const fresh = () => ({ v: 1, wins: {}, played: {}, champs: [], records: {}, rivals: {}, last: null });

class Hall {
  constructor(file) {
    this.file = file;
    this.data = this.load();
    this.rev = 0;
  }
  load() {
    let raw;
    try { raw = fs.readFileSync(this.file, 'utf8'); } catch { return fresh(); }
    try {
      if (raw.length > MAX_BYTES * 2) throw new Error('too big');
      return this.clean(JSON.parse(raw));
    } catch (e) {
      console.error(`hall of fame: ${this.file} could not be read (${e.message}), starting a fresh one`);
      try { fs.renameSync(this.file, this.file + '.broken'); } catch {}
      return fresh();
    }
  }
  // Rebuild from whatever was in the file, keeping only well-formed bits.
  clean(j) {
    const d = fresh();
    if (!j || typeof j !== 'object') return d;
    const counts = (o) => { const out = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o).slice(0, MAX_NAMES * 2)) { const n = cleanName(k), c = num(v, 0, 1e6); if (n && c) out[n] = Math.floor(c); } return out; };
    d.wins = counts(j.wins); d.played = counts(j.played);
    if (Array.isArray(j.champs)) for (const c of j.champs.slice(-MAX_CHAMPS)) { const n = cleanName(c && c.name); if (n) d.champs.push({ name: n, date: String((c && c.date) || '').slice(0, 10).replace(/[^0-9-]/g, ''), score: Math.floor(num(c.score, 0, 1e7) || 0), n: Math.floor(num(c.n, 0, 99) || 0) }); }
    if (j.records && typeof j.records === 'object') for (const k of Object.keys(RECORDS)) {
      const r = j.records[k], n = cleanName(r && r.name), v = num(r && r.value, 0, 1e7);
      if (n && v != null) d.records[k] = { name: n, value: v, date: String(r.date || '').slice(0, 10).replace(/[^0-9-]/g, '') };
    }
    if (j.rivals && typeof j.rivals === 'object') for (const [k, r] of Object.entries(j.rivals).slice(0, MAX_RIVALS * 2)) {
      const [a, b] = String(k).split('|').map(cleanName);
      if (a && b && a !== b && r) d.rivals[a + '|' + b] = { bombed: Math.floor(num(r.bombed, 0, 1e6) || 0), beat: Math.floor(num(r.beat, 0, 1e6) || 0) };
    }
    const L = j.last;
    if (L && typeof L === 'object' && typeof L.key === 'string') {
      const rv = {};
      if (L.rivals && typeof L.rivals === 'object') for (const [k, r] of Object.entries(L.rivals).slice(0, 300)) { const [a, b] = String(k).split('|').map(cleanName); if (a && b && r) rv[a + '|' + b] = { bombed: Math.floor(num(r.bombed, 0, 1e6) || 0), beat: Math.floor(num(r.beat, 0, 1e6) || 0) }; }
      d.last = { key: L.key.slice(0, 60), champ: cleanName(L.champ), names: (Array.isArray(L.names) ? L.names : []).slice(0, 16).map(cleanName).filter(Boolean), rivals: rv, before: L.before && typeof L.before === 'object' ? this.clean({ records: L.before }).records : {} };
    }
    return d;
  }
  save() {
    const d = this.data;
    this.trim();
    let json = JSON.stringify(d);
    while (json.length > MAX_BYTES && (d.champs.length > 5 || Object.keys(d.rivals).length > 10)) { d.champs.splice(0, 5); this.cap(d.rivals, Math.floor(Object.keys(d.rivals).length * 0.7), (r) => r.bombed + r.beat); json = JSON.stringify(d); }
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, json);
      fs.renameSync(tmp, this.file);
    } catch (e) { console.error('hall of fame: could not save', e.message); }
  }
  cap(obj, max, score) {
    const keys = Object.keys(obj);
    if (keys.length <= max) return;
    keys.sort((a, b) => score(obj[a]) - score(obj[b]));
    for (const k of keys.slice(0, keys.length - max)) delete obj[k];
  }
  trim() {
    const d = this.data;
    if (d.champs.length > MAX_CHAMPS) d.champs.splice(0, d.champs.length - MAX_CHAMPS);
    this.cap(d.wins, MAX_NAMES, (v) => v); this.cap(d.played, MAX_NAMES, (v) => v);
    this.cap(d.rivals, MAX_RIVALS, (r) => r.bombed + r.beat);
  }
  better(k, v, old) { const R = RECORDS[k]; return !old || (R.lo ? v < old.value : v > old.value); }
  // One finished night. Crowning the same night again (host went back to the lobby and crowned later)
  // first takes the earlier crowning back out, so a night only ever counts once.
  // night: { key, champ, score, names: [..], best: { k: { name, value } }, rivals: { 'A|B': {bombed, beat} } }
  recordNight(night) {
    const d = this.data;
    const date = new Date().toISOString().slice(0, 10);
    let before = { ...d.records };
    const L = d.last;
    if (L && L.key === night.key) {
      if (L.champ && d.wins[L.champ] && !--d.wins[L.champ]) delete d.wins[L.champ];
      if (L.champ && d.champs.length && d.champs[d.champs.length - 1].name === L.champ) d.champs.pop();
      for (const n of Array.isArray(L.names) ? L.names : []) { const c = cleanName(n); if (d.played[c] && !--d.played[c]) delete d.played[c]; }
      for (const [k, r] of Object.entries(L.rivals || {})) { const o = d.rivals[k]; if (o && r) { o.bombed = Math.max(0, o.bombed - (r.bombed | 0)); o.beat = Math.max(0, o.beat - (r.beat | 0)); } }
      if (L.before && typeof L.before === 'object') before = this.clean({ records: L.before }).records;
    }
    const champ = cleanName(night.champ);
    const names = [...new Set((night.names || []).map(cleanName).filter(Boolean))].slice(0, 16);
    for (const n of names) d.played[n] = (d.played[n] || 0) + 1;
    if (champ) { d.wins[champ] = (d.wins[champ] || 0) + 1; d.champs.push({ name: champ, date, score: Math.floor(num(night.score, 0, 1e7) || 0), n: names.length }); }
    const rv = {};
    for (const [k, r] of Object.entries(night.rivals || {})) {
      const [a, b] = k.split('|').map(cleanName); if (!a || !b || a === b) continue;
      const kk = a + '|' + b, o = d.rivals[kk] || (d.rivals[kk] = { bombed: 0, beat: 0 });
      o.bombed += r.bombed | 0; o.beat += r.beat | 0; rv[kk] = { bombed: r.bombed | 0, beat: r.beat | 0 };
    }
    // Records: tonight's best against the hall as it stood before tonight.
    const broken = [];
    for (const [k, R] of Object.entries(RECORDS)) {
      const b = night.best && night.best[k]; if (!b) continue;
      const n = cleanName(b.name), v = num(b.value, 0, 1e7);
      if (!n || v == null || (R.min && v < R.min) || (R.max && v > R.max)) continue;
      const old = before[k];
      if (this.better(k, v, old)) {
        broken.push({ key: k, label: R.label, unit: R.unit, name: n, value: v, prev: old ? old.value : null, prevName: old ? old.name : '' });
        if (this.better(k, v, d.records[k])) d.records[k] = { name: n, value: v, date };
      }
    }
    d.last = { key: String(night.key).slice(0, 60), champ, names, rivals: rv, before };
    this.rev++;
    this.save();
    return broken;
  }
  // What the lobby shows: the defending champ, a title for each returning name, and a few lines of lore.
  lobby(names) {
    const d = this.data;
    const here = new Set(names.map(cleanName));
    const last = d.champs[d.champs.length - 1];
    const champ = last ? last.name : null;
    const holds = {}; for (const [k, r] of Object.entries(d.records)) (holds[r.name] = holds[r.name] || []).push(k);
    const titles = {};
    for (const n of here) {
      const w = d.wins[n] || 0;
      let t = '';
      if (w >= 2) t = `${w}X CHAMP`;
      else if (w === 1 && n !== champ) t = 'EX CHAMP';
      else if (holds[n]) t = RECORDS[holds[n][0]].title;
      else if ((d.played[n] || 0) >= 3) t = 'REGULAR';
      else if (d.played[n]) t = 'BACK AGAIN';
      if (n === champ && !t) t = 'CHAMP';
      if (t) titles[n] = t;
    }
    const facts = [];
    if (champ) facts.push(`DEFENDING CHAMP: ${champ}`);
    const legend = Object.entries(d.wins).sort((a, b) => b[1] - a[1])[0];
    if (legend && legend[1] >= 2) facts.push(`HALL OF FAME: ${legend[0]} HAS WON ${legend[1]} NIGHTS`);
    for (const [k, r] of Object.entries(d.records)) facts.push(`RECORD · ${RECORDS[k].label}: ${r.name} · ${r.value}${RECORDS[k].unit === 's' ? 's' : ' ' + RECORDS[k].unit.toUpperCase()}`);
    // The fiercest rivalry between two people who are both here.
    let best = null;
    for (const [k, r] of Object.entries(d.rivals)) {
      const [a, b] = k.split('|'); if (!here.has(a) || !here.has(b)) continue;
      const v = r.bombed + r.beat; if (v >= 2 && (!best || v > best.v)) best = { a, b, r, v };
    }
    if (best) facts.push(best.r.bombed >= best.r.beat ? `RIVALRY: ${best.a} HAS BOMBED ${best.b} ${best.r.bombed} TIMES` : `RIVALRY: ${best.a} HAS BEATEN ${best.b} ${best.r.beat} TIMES`);
    return { champ, champHere: !!champ && here.has(champ), titles, facts: facts.slice(0, 8) };
  }
}

module.exports = { Hall, RECORDS, cleanName };
