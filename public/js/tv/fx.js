// Particles, shockwaves, floating text and screen shake for the TV.
const W = 1920, H = 1080;
export class FX {
  constructor(canvas, shakeEl) {
    this.c = canvas; this.x = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
    this.p = []; this.rings = []; this.texts = []; this.shakeEl = shakeEl; this.sh = 0; this.shT = 0;
  }
  burst(x, y, o = {}) {
    const n = o.n || 40, cols = o.colors || ['#FF2E88', '#00E5FF', '#FFE600', '#B6FF00'];
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * Math.PI * 2;
      const sp = (o.speed || 500) * (0.3 + Math.random() * 0.9);
      this.p.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), g: o.gravity ?? 900, life: (o.life || 1.4) * (0.6 + Math.random() * 0.6), t: 0, s: (o.size || 10) * (0.5 + Math.random()), col: cols[(Math.random() * cols.length) | 0], shape: o.shape || 'confetti', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, drag: o.drag ?? 0.985 });
    }
  }
  confetti(n = 160) { for (let i = 0; i < 6; i++) this.burst(200 + i * 300, -20, { n: n / 6, angle: Math.PI / 2, spread: 1.4, speed: 300, gravity: 260, life: 4.2, size: 14, drag: 0.99 }); }
  cannon(x, y, dir) { this.burst(x, y, { n: 90, angle: dir, spread: 0.7, speed: 1500, gravity: 700, life: 3.5, size: 14, drag: 0.975 }); }
  ring(x, y, col = '#fff', max = 400, life = 0.6, w = 14) { this.rings.push({ x, y, col, max, life, t: 0, w }); }
  text(str, x, y, o = {}) { this.texts.push({ str, x, y, col: o.color || '#fff', size: o.size || 54, t: 0, life: o.life || 1.3, vy: o.vy ?? -90 }); }
  clear() { this.p.length = 0; this.rings.length = 0; this.texts.length = 0; }
  shake(amt = 20, dur = 0.5) { this.sh = Math.max(this.sh, amt); this.shT = dur; this.shD = dur; }
  render(dt) {
    const x = this.x; x.clearRect(0, 0, W, H);
    for (let i = this.p.length - 1; i >= 0; i--) {
      const p = this.p[i]; p.t += dt; if (p.t > p.life) { this.p.splice(i, 1); continue; }
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const a = 1 - Math.pow(p.t / p.life, 3);
      x.globalAlpha = a; x.fillStyle = p.col;
      if (p.shape === 'confetti') { x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.scale(1, Math.sin(p.rot * 2)); x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
      else if (p.shape === 'spark') { x.strokeStyle = p.col; x.lineWidth = p.s / 3; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); x.stroke(); }
      else { x.beginPath(); x.arc(p.x, p.y, p.s * (1 - p.t / p.life * 0.5), 0, 7); x.fill(); }
    }
    x.globalAlpha = 1;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt; if (r.t > r.life) { this.rings.splice(i, 1); continue; }
      const k = r.t / r.life, e = 1 - Math.pow(1 - k, 3);
      x.globalAlpha = 1 - k; x.strokeStyle = r.col; x.lineWidth = r.w * (1 - k) + 1; x.shadowColor = r.col; x.shadowBlur = 30;
      x.beginPath(); x.arc(r.x, r.y, r.max * e, 0, 7); x.stroke(); x.shadowBlur = 0;
    }
    x.globalAlpha = 1;
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i]; t.t += dt; if (t.t > t.life) { this.texts.splice(i, 1); continue; }
      const k = t.t / t.life, sc = k < 0.15 ? 0.4 + (k / 0.15) * 0.8 : 1.2 - Math.min(0.2, (k - 0.15));
      x.save(); x.translate(t.x, t.y + t.vy * t.t); x.scale(sc, sc); x.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      x.font = `${t.size}px Bungee`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = 10; x.strokeStyle = '#0b0620'; x.strokeText(t.str, 0, 0);
      x.shadowColor = t.col; x.shadowBlur = 24; x.fillStyle = t.col; x.fillText(t.str, 0, 0); x.restore();
    }
    if (this.shT > 0) {
      this.shT -= dt; const k = Math.max(0, this.shT / this.shD), a = this.sh * k;
      this.shakeEl.style.transform = `translate(${(Math.random() - 0.5) * a}px, ${(Math.random() - 0.5) * a}px) rotate(${(Math.random() - 0.5) * a * 0.02}deg)`;
      if (this.shT <= 0) { this.shakeEl.style.transform = ''; this.sh = 0; }
    }
  }
}
