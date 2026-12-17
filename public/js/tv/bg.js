// Synthwave backdrop: sky, striped sun, mountains and a racing neon grid.
const W = 1920, H = 1080;
export class Backdrop {
  constructor(canvas) {
    this.c = canvas; this.x = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
    this.t = 0; this.on = true; this.speed = 1;
    this.theme = { top: '#07021a', mid: '#2a0a52', hor: '#ff2e88', grid: '#ff2e88', sun: ['#ffe600', '#ff2e88'], mtn: '#12063a' };
    this.stars = Array.from({ length: 160 }, () => [Math.random() * W, Math.random() * H * 0.55, Math.random() * 1.8 + 0.3, Math.random() * 6]);
    this.mtns = [0, 1].map((layer) => { const pts = []; let y = 0; for (let x = -40; x <= W + 40; x += 40) { y = Math.max(-1, Math.min(1, y + (Math.random() - 0.5) * 0.9)); pts.push([x, y]); } return pts; });
  }
  setTheme(t) { Object.assign(this.theme, t); }
  render(dt) {
    if (!this.on) return;
    this.t += dt * this.speed;
    const x = this.x, th = this.theme, hor = H * 0.62;
    const g = x.createLinearGradient(0, 0, 0, hor);
    g.addColorStop(0, th.top); g.addColorStop(0.7, th.mid); g.addColorStop(1, th.hor);
    x.fillStyle = g; x.fillRect(0, 0, W, hor);
    for (const s of this.stars) { x.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(this.t * 0.8 + s[3])); x.fillStyle = '#fff'; x.fillRect(s[0], s[1], s[2], s[2]); }
    x.globalAlpha = 1;
    // sun
    const sx = W / 2, sy = hor - 30, r = 230;
    x.save(); x.beginPath(); x.arc(sx, sy, r, Math.PI, 0); x.closePath(); x.clip();
    const sg = x.createLinearGradient(0, sy - r, 0, sy); sg.addColorStop(0, th.sun[0]); sg.addColorStop(1, th.sun[1]);
    x.fillStyle = sg; x.shadowColor = th.sun[1]; x.shadowBlur = 80; x.fillRect(sx - r, sy - r, r * 2, r);
    x.shadowBlur = 0; x.fillStyle = th.mid;
    for (let i = 0; i < 8; i++) { const yy = sy - 10 - i * 22 + ((this.t * 14) % 22); const hgt = 3 + (7 - i) * 1.6; x.fillRect(sx - r, yy, r * 2, hgt); }
    x.restore();
    // mountains
    this.mtns.forEach((pts, li) => {
      x.beginPath(); x.moveTo(0, hor);
      for (const [px, py] of pts) x.lineTo(px, hor - 40 - li * 30 - (py + 1) * (li ? 55 : 90));
      x.lineTo(W, hor); x.closePath();
      x.fillStyle = li ? th.mtn : '#0c0428'; x.fill();
      x.strokeStyle = th.grid; x.globalAlpha = 0.5; x.lineWidth = 2; x.stroke(); x.globalAlpha = 1;
    });
    // floor
    const fg = x.createLinearGradient(0, hor, 0, H); fg.addColorStop(0, '#12052e'); fg.addColorStop(1, '#05010f');
    x.fillStyle = fg; x.fillRect(0, hor, W, H - hor);
    x.strokeStyle = th.grid; x.lineWidth = 2; x.shadowColor = th.grid; x.shadowBlur = 10;
    x.beginPath();
    for (let i = -24; i <= 24; i++) { x.moveTo(W / 2 + i * 40, hor); x.lineTo(W / 2 + i * 260, H); }
    const off = (this.t * 0.9) % 1;
    for (let i = 0; i < 14; i++) { const z = (i + off) / 14; const yy = hor + (H - hor) * z * z; x.moveTo(0, yy); x.lineTo(W, yy); }
    x.stroke(); x.shadowBlur = 0;
    const hg = x.createLinearGradient(0, hor - 6, 0, hor + 30); hg.addColorStop(0, th.hor); hg.addColorStop(1, 'transparent');
    x.fillStyle = hg; x.globalAlpha = 0.6; x.fillRect(0, hor - 2, W, 32); x.globalAlpha = 1;
  }
}
