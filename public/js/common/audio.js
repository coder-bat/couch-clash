// Couch Clash sound: every effect and music loop is synthesized live with WebAudio.
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10] };

// Tracks: bpm, root midi, scale, chord degrees per bar, and 16-step patterns.
const TRACKS = {
  lobby:    { bpm: 100, root: 45, scale: 'minor', chords: [0, 5, 3, 4], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x..x..x.x..x..x.', arp: [0, 2, 4, 7, 4, 2], arpRate: 2, pad: 1, lead: 0.0 },
  select:   { bpm: 112, root: 48, scale: 'dorian', chords: [0, 3, 5, 4], kick: 'x.....x.x.......', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.xx..x.x.xx..x.', arp: [0, 4, 7, 9], arpRate: 2, pad: 1 },
  scribble: { bpm: 108, root: 50, scale: 'major', chords: [0, 4, 5, 3], kick: 'x...x...x...x...', snare: '....x..x....x...', hat: '..x.x.x...x.x.x.', bass: 'x...x.x.x...x.x.', arp: [0, 2, 4, 2, 7, 4], arpRate: 2, pad: 1, pluck: 1 },
  tug:      { bpm: 132, root: 43, scale: 'phryg', chords: [0, 1, 0, 6], kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', bass: 'xxx.xxx.xxx.xxx.', arp: [0, 7, 12, 7], arpRate: 4, pad: 0 },
  zoomies:  { bpm: 150, root: 52, scale: 'major', chords: [0, 3, 4, 4], kick: 'x...x...x...x...', snare: '....x.......x.xx', hat: '.x.x.x.x.x.x.x.x', bass: 'x.x.x.x.x.x.x.x.', arp: [0, 4, 7, 11, 12, 7], arpRate: 4, pad: 0 },
  boom:     { bpm: 120, root: 45, scale: 'phryg', chords: [0, 0, 1, 0], kick: 'x.......x..x....', snare: '........x.......', hat: '..x...x...x...x.', bass: 'x.......x..x....', arp: [0, 3, 7, 3], arpRate: 2, pad: 1 },
  quickdraw: { bpm: 96, root: 45, scale: 'phryg', chords: [0, 0, 6, 5], kick: 'x.....x.x.......', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x..x....x..x....', arp: [0, 7, 12, 10, 7, 3], arpRate: 2, pad: 1, pluck: 1 },
  // FREEZE!: four on the floor disco, played dry (no pads, no reverb) so the cut is dead silence
  freeze:   { bpm: 112, root: 50, scale: 'dorian', chords: [0, 3, 5, 4], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x.xxx.x.x.xxx.x.', arp: [0, 7, 12, 7, 4, 7, 9, 7], arpRate: 4, pad: 0, pluck: 1, clap: 1 },
  hotseat:  { bpm: 92, root: 50, scale: 'dorian', chords: [0, 3, 1, 4], kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x...x...x.x.x.', bass: 'x..x....x.x.....', arp: [0, 4, 7, 9, 7, 4], arpRate: 2, pad: 1, pluck: 1 },
  score:    { bpm: 118, root: 48, scale: 'major', chords: [0, 5, 3, 4], kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'x..x..x...x..x..', arp: [0, 4, 7, 12, 7, 4], arpRate: 4, pad: 1 },
};

class Sound {
  constructor() { this.ctx = null; this.muted = false; this.track = null; this.step = 0; this.nextT = 0; this.timer = null; this.musicVol = 0.22; }
  unlock() {
    if (/[?&]nosound/.test(location.search)) return;
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master = c.createGain(); this.master.gain.value = 0.8;
    this.comp.connect(this.master); this.master.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = this.musicVol; this.music.connect(this.comp);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.comp);
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // Small reverb for space
    this.verb = c.createConvolver();
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 2.6); }
    this.verb.buffer = ir;
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.22;
    this.verb.connect(this.verbGain); this.verbGain.connect(this.comp);
  }
  get ok() { return this.ctx && this.ctx.state === 'running' && !this.muted; }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.8; return this.muted; }
  // ---- voices ----
  osc(type, f, t, dur, vol, dest, { slide = 0, attack = 0.005, verb = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    if (verb) { const s = c.createGain(); s.gain.value = verb; g.connect(s); s.connect(this.verb); }
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  noiseHit(t, dur, vol, { type = 'bandpass', f = 1200, q = 1, dest, fEnd } = {}) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // ---- sound effects ----
  play(name, opt = {}) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.01;
    switch (name) {
      case 'coin': this.osc('square', 988, t, 0.08, 0.18); this.osc('square', 1319, t + 0.08, 0.35, 0.18, null, { verb: 0.4 }); break;
      case 'power': for (let i = 0; i < 6; i++) this.osc('sawtooth', 110 * Math.pow(1.5, i), t + i * 0.09, 0.5, 0.06, null, { verb: 0.5 }); this.noiseHit(t, 1.2, 0.12, { f: 300, fEnd: 6000, q: 0.7 }); break;
      case 'boot': this.osc('square', 220 + (opt.i || 0) * 40, t, 0.05, 0.05); break;
      case 'logo': this.osc('sawtooth', 55, t, 1.6, 0.25, null, { slide: 0.5, verb: 0.6 }); this.noiseHit(t, 0.8, 0.4, { type: 'lowpass', f: 900 }); [0, 4, 7, 12].forEach((n, i) => this.osc('square', NOTE(72 + n), t + 0.1 + i * 0.07, 0.6, 0.07, null, { verb: 0.6 })); break;
      case 'whoosh': this.noiseHit(t, 0.45, 0.35, { f: 400, fEnd: 5000, q: 0.8 }); break;
      case 'whooshOut': this.noiseHit(t, 0.4, 0.25, { f: 5000, fEnd: 300, q: 0.8 }); break;
      case 'join': [0, 7, 12].forEach((n, i) => this.osc('triangle', NOTE(76 + n + (opt.pitch || 0)), t + i * 0.06, 0.25, 0.2, null, { verb: 0.3 })); break;
      case 'leave': this.osc('triangle', 440, t, 0.3, 0.12, null, { slide: 0.5 }); break;
      case 'select': this.osc('square', 660, t, 0.06, 0.1); this.osc('square', 880, t + 0.05, 0.12, 0.1); break;
      case 'beep': this.osc('square', 880, t, 0.14, 0.16, null, { verb: 0.2 }); break;
      case 'go': this.osc('sawtooth', NOTE(72), t, 0.6, 0.18, null, { verb: 0.5 }); this.osc('sawtooth', NOTE(79), t, 0.6, 0.14, null, { verb: 0.5 }); this.osc('square', NOTE(84), t, 0.6, 0.1); this.noiseHit(t, 0.4, 0.3, { f: 2000, q: 0.5 }); break;
      case 'ding': this.osc('sine', 1568, t, 0.7, 0.25, null, { verb: 0.5 }); this.osc('sine', 2093, t + 0.07, 0.8, 0.2, null, { verb: 0.5 }); break;
      case 'buzz': this.osc('sawtooth', 120, t, 0.25, 0.12); this.osc('square', 123, t, 0.25, 0.08); break;
      case 'pop': this.osc('sine', 600 + Math.random() * 400, t, 0.12, 0.2, null, { slide: 2.2 }); break;
      case 'tap': this.osc('triangle', 300 + Math.random() * 120, t, 0.05, 0.06, null, { slide: 0.6 }); break;
      case 'tick': this.osc('square', opt.hi ? 2400 : 1800, t, 0.03, 0.12); this.noiseHit(t, 0.03, 0.1, { type: 'highpass', f: 5000 }); break;
      case 'heart': this.osc('sine', 60, t, 0.18, 0.5, null, { slide: 0.5 }); this.osc('sine', 55, t + 0.2, 0.18, 0.35, null, { slide: 0.5 }); break;
      case 'boom': this.osc('sine', 120, t, 1.4, 0.9, null, { slide: 0.15 }); this.noiseHit(t, 1.8, 0.9, { type: 'lowpass', f: 3000, fEnd: 100, q: 0.5 }); this.noiseHit(t, 0.25, 0.6, { f: 1500, q: 0.4 }); this.osc('sawtooth', 50, t, 1.2, 0.3, null, { slide: 0.4, verb: 0.8 }); break;
      case 'fuse': this.noiseHit(t, 0.12, 0.05, { type: 'highpass', f: 6000 }); break;
      case 'pass': this.osc('triangle', 400, t, 0.3, 0.18, null, { slide: 2.5 }); this.noiseHit(t, 0.3, 0.1, { f: 1000, fEnd: 4000 }); break;
      case 'nope': this.osc('square', 200, t, 0.12, 0.1); this.osc('square', 150, t + 0.12, 0.18, 0.1); break;
      case 'jump': this.osc('square', 300, t, 0.22, 0.07, null, { slide: 2.4 }); break;
      case 'trip': this.osc('sawtooth', 180, t, 0.35, 0.12, null, { slide: 0.3 }); this.noiseHit(t, 0.2, 0.2, { type: 'lowpass', f: 600 }); break;
      case 'bark': this.osc('sawtooth', 520 + Math.random() * 200, t, 0.09, 0.12, null, { slide: 0.6 }); this.osc('sawtooth', 480 + Math.random() * 200, t + 0.12, 0.08, 0.1, null, { slide: 0.6 }); break;
      case 'finish': [0, 4, 7, 12, 16].forEach((n, i) => this.osc('square', NOTE(72 + n), t + i * 0.06, 0.3, 0.08, null, { verb: 0.4 })); break;
      case 'cheer': for (let i = 0; i < 4; i++) this.noiseHit(t + i * 0.05, 1.4, 0.18, { f: 1600 + Math.random() * 1500, q: 0.6 }); break;
      case 'crowd': this.noiseHit(t, 2.5, 0.2, { f: 900, q: 0.4 }); this.noiseHit(t + 0.2, 2.2, 0.15, { f: 2400, q: 0.6 }); break;
      case 'creak': this.osc('sawtooth', 70 + Math.random() * 30, t, 0.25, 0.05, null, { slide: 1.3 }); break;
      case 'win': [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => this.osc('square', NOTE(67 + n), t + i * 0.1, 0.35, 0.08, null, { verb: 0.5 })); this.play('cheer'); break;
      case 'fanfare': [[0, 0], [4, 0.15], [7, 0.3], [12, 0.45], [7, 0.75], [12, 0.9]].forEach(([n, d]) => { this.osc('sawtooth', NOTE(60 + n), t + d, 0.5, 0.09, null, { verb: 0.6 }); this.osc('square', NOTE(72 + n), t + d, 0.5, 0.05); }); break;
      case 'scorebar': this.osc('triangle', NOTE(60 + (opt.n || 0)), t, 0.18, 0.12, null, { verb: 0.3 }); break;
      case 'drumroll': for (let i = 0; i < 24; i++) this.noiseHit(t + i * 0.05, 0.06, 0.1 + i * 0.01, { f: 2500, q: 0.5 }); break;
      case 'stamp': this.osc('sine', 90, t, 0.4, 0.7, null, { slide: 0.5 }); this.noiseHit(t, 0.3, 0.4, { type: 'lowpass', f: 1500 }); break;
      // Quick Draw: a cork-gun bang, the DRAW bell, a lonesome whistle, desert wind, a misfire boing, bet chips.
      case 'bang': this.noiseHit(t, 0.5, 0.9, { type: 'lowpass', f: 4200, fEnd: 300, q: 0.6 }); this.osc('sine', 160, t, 0.45, 0.8, null, { slide: 0.25, verb: 0.6 }); this.osc('square', 900, t, 0.06, 0.15, null, { slide: 0.3 }); break;
      case 'bell': [0, 7, 12].forEach((n, i) => this.osc('triangle', NOTE(81 + n), t + i * 0.012, 1.6, 0.16, null, { verb: 0.8 })); this.osc('sine', NOTE(57), t, 1.2, 0.35, null, { verb: 0.6 }); break;
      case 'whistle': { const o = this.osc('sine', NOTE(76), t, 1.5, 0.09, null, { attack: 0.08, verb: 0.9 }); o.frequency.setValueAtTime(NOTE(76), t); o.frequency.linearRampToValueAtTime(NOTE(83), t + 0.35); o.frequency.setValueAtTime(NOTE(83), t + 0.7); o.frequency.linearRampToValueAtTime(NOTE(79), t + 1.3); break; }
      case 'wind': this.noiseHit(t, 2.6, 0.16, { f: 380, fEnd: 900, q: 2.2 }); this.noiseHit(t + 0.8, 2.2, 0.1, { f: 900, fEnd: 420, q: 3 }); break;
      case 'boing': this.osc('triangle', 220, t, 0.5, 0.22, null, { slide: 3.2 }); this.osc('sine', 660, t + 0.12, 0.4, 0.1, null, { slide: 0.4 }); break;
      case 'chip': this.osc('square', 2200 + Math.random() * 500, t, 0.03, 0.06); this.osc('triangle', 1300 + Math.random() * 300, t + 0.025, 0.06, 0.08); break;
      case 'caw': this.osc('sawtooth', 760, t, 0.16, 0.12, null, { slide: 0.55 }); this.osc('sawtooth', 700, t + 0.22, 0.2, 0.12, null, { slide: 0.5, verb: 0.4 }); this.noiseHit(t, 0.16, 0.08, { f: 1800, q: 2 }); break;
      case 'click': this.osc('square', 1400, t, 0.02, 0.1); this.noiseHit(t, 0.04, 0.2, { type: 'highpass', f: 3000 }); break;
      case 'notch': this.osc('triangle', 700 + (opt.n || 0) * 45, t, 0.04, 0.1); this.noiseHit(t, 0.02, 0.06, { type: 'highpass', f: 4500 }); break;
      case 'clunk': this.osc('square', 150, t, 0.14, 0.2, null, { slide: 0.45 }); this.noiseHit(t, 0.09, 0.35, { type: 'lowpass', f: 1800 }); this.osc('sine', 1320, t + 0.09, 0.3, 0.12, null, { verb: 0.4 }); break;
      case 'chat': this.osc('sine', 900 + Math.random() * 300, t, 0.07, 0.06); break;
      // ---- FREEZE!
      case 'scratch': this.noiseHit(t, 0.22, 0.6, { f: 3200, fEnd: 260, q: 2.5 }); this.osc('sawtooth', 700, t, 0.2, 0.18, null, { slide: 0.12 }); this.osc('square', 300, t + 0.05, 0.12, 0.1, null, { slide: 0.3 }); break;
      case 'crash': this.noiseHit(t, 1.4, 0.32, { type: 'highpass', f: 4500 }); this.osc('sine', 110, t, 0.3, 0.5, null, { slide: 0.4 }); break;
      case 'zap': this.osc('sawtooth', 1400, t, 0.28, 0.16, null, { slide: 0.15 }); this.osc('square', 900, t + 0.03, 0.2, 0.08, null, { slide: 0.25 }); this.noiseHit(t, 0.3, 0.3, { f: 5000, fEnd: 800, q: 1.2 });
        [0, 4, 7, 11].forEach((n, i) => this.osc('triangle', NOTE(88 + n), t + 0.18 + i * 0.035, 0.5, 0.08, null, { verb: 0.6 })); break;
      case 'crack': for (let i = 0; i < 5; i++) this.noiseHit(t + i * 0.03 + Math.random() * 0.02, 0.05, 0.25, { type: 'highpass', f: 3000 + Math.random() * 3000 }); this.osc('sine', 1800, t, 0.4, 0.08, null, { slide: 1.5, verb: 0.5 }); break;
      case 'bee': { const c = this.ctx, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
        o.type = 'sawtooth'; o.frequency.value = 240; l.frequency.value = 28; lg.gain.value = 35; l.connect(lg); lg.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.05); g.gain.setValueAtTime(0.12, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
        o.frequency.linearRampToValueAtTime(320, t + 0.5); o.frequency.linearRampToValueAtTime(220, t + 0.95);
        o.connect(g); g.connect(this.sfx); o.start(t); l.start(t); o.stop(t + 1); l.stop(t + 1); break; }
      case 'horn': [0, 0.2, 0.36].forEach((d, i) => [466, 470, 587].forEach((f) => this.osc('sawtooth', f, t + d, i === 2 ? 0.55 : 0.14, 0.07, null, { slide: 0.94, attack: 0.01 }))); break;
      case 'drum': [0, 0.27].forEach((d) => { this.osc('sine', 150, t + d, 0.28, 0.85, null, { slide: 0.28 }); }); this.noiseHit(t + 0.54, 0.16, 0.3, { f: 1800, q: 0.7 }); break;
      case 'thaw': [0, 3, 7, 12].forEach((n, i) => this.osc('triangle', NOTE(74 + n), t + i * 0.05, 0.3, 0.1, null, { verb: 0.4 })); break;
    }
  }
  // ---- music ----
  setMusic(name) {
    if (!this.ctx) { this.track = name; return; }
    if (this.trackName === name) return;
    if (this.bus) { const b = this.bus; this.bus = null; b.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); setTimeout(() => { try { b.disconnect(); } catch {} }, 600); }
    this.trackName = name;
    this.track = name ? TRACKS[name] : null;
    this.step = 0; this.bar = 0;
    this.nextT = this.ctx.currentTime + 0.12;
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 25);
  }
  schedule() {
    const tr = this.track; if (!tr || !this.ctx || this.muted) return;
    const spb = 60 / tr.bpm / 4;
    while (this.nextT < this.ctx.currentTime + 0.12) {
      this.note(tr, this.step, this.nextT, spb);
      this.nextT += spb; this.step++;
      if (this.step % 16 === 0) this.bar++;
    }
  }
  // FREEZE!: a groove plays on its own bus so it can stop dead mid-bar (every scheduled note dies with
  // the bus) and restart from beat one at a new tempo. `at` is seconds from now to the first beat.
  groove(name, { bpm, at = 0 } = {}) {
    if (!this.ctx || !TRACKS[name]) return;
    this.cut();
    const c = this.ctx; this.bus = c.createGain(); this.bus.connect(this.music);
    this.trackName = name + ':groove'; this.track = { ...TRACKS[name], bpm: bpm || TRACKS[name].bpm };
    this.step = 0; this.bar = 0; this.nextT = c.currentTime + 0.03 + Math.max(0, Math.min(2, at));
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 25);
  }
  cut() {
    if (this.bus && this.ctx) { const b = this.bus; b.gain.cancelScheduledValues(0); b.gain.setValueAtTime(0, this.ctx.currentTime); setTimeout(() => { try { b.disconnect(); } catch {} }, 400); }
    this.bus = null; this.track = null; this.trackName = '(cut)';
  }
  // a fake-out: the needle skips and the groove drops out for a moment, then slams back in
  skip(ms = 420) { if (!this.bus || !this.ctx) return; const g = this.bus.gain, t = this.ctx.currentTime; g.cancelScheduledValues(0); g.setValueAtTime(0, t); g.setValueAtTime(1, t + ms / 1000); }
  get grooving() { return !!this.bus; }
  deg(tr, d, oct = 0) { const sc = SCALES[tr.scale]; const o = Math.floor(d / 7); return tr.root + sc[((d % 7) + 7) % 7] + 12 * (o + oct); }
  note(tr, step, t, spb) {
    const s = step % 16, ch = tr.chords[this.bar % tr.chords.length], M = this.bus || this.music, dry = !!this.bus;
    if (tr.kick[s] === 'x') { this.osc('sine', 150, t, 0.28, 0.9, M, { slide: 0.28 }); }
    if (tr.snare[s] === 'x') { this.noiseHit(t, 0.16, 0.35, { f: 1800, q: 0.7, dest: M }); this.osc('triangle', 190, t, 0.1, 0.2, M, { slide: 0.6 }); if (tr.clap) { this.noiseHit(t + 0.012, 0.1, 0.25, { f: 1200, q: 1.5, dest: M }); this.noiseHit(t + 0.025, 0.14, 0.2, { f: 2400, q: 1.2, dest: M }); } }
    if (tr.hat[s] === 'x') this.noiseHit(t, 0.04, s % 4 === 2 ? 0.14 : 0.08, { type: 'highpass', f: 7500, dest: M });
    if (tr.bass[s] === 'x') {
      const f = NOTE(this.deg(tr, ch) - 12);
      const c = this.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(180, t + spb * 1.8); fl.Q.value = 6;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 1.9);
      o.connect(fl); fl.connect(g); g.connect(M); o.start(t); o.stop(t + spb * 2);
    }
    if (tr.arp && step % (4 / tr.arpRate) === 0) {
      const i = Math.floor(step / (4 / tr.arpRate)) % tr.arp.length;
      const n = this.deg(tr, ch) + tr.arp[i] + 12;
      this.osc(tr.pluck ? 'triangle' : 'square', NOTE(n), t, spb * 1.6, tr.pluck ? 0.12 : 0.05, M, { verb: dry ? 0 : 0.35 });
    }
    if (tr.pad && s === 0) {
      [0, 2, 4].forEach((k) => {
        const f = NOTE(this.deg(tr, ch + k));
        for (const det of [-6, 6]) {
          const c = this.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
          o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; fl.type = 'lowpass'; fl.frequency.value = 1100;
          const len = spb * 16;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.025, t + len * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len);
          o.connect(fl); fl.connect(g); g.connect(M); const v = c.createGain(); v.gain.value = 0.5; g.connect(v); v.connect(this.verb);
          o.start(t); o.stop(t + len + 0.05);
        }
      });
    }
  }
}
export const sound = new Sound();
